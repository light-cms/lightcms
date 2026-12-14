import { createOpenAI } from "@ai-sdk/openai";
import { transcribe } from "ai";
import { flushAiObservability } from "#lib/server/ai-observability";
import { SPEECH_PROVIDERS, type SpeechProvider } from "#lib/speech-providers";

export interface TranscribeAiSdkOptions {
  endpoint?: string;
  apiKey?: string;
  model?: string;
  contentType?: string;
  language?: string;
  prompt?: string;
  temperature?: number;
  observability?: {
    distinctId?: string;
    sessionId?: string;
    traceName?: string;
  };
}

export interface AiSdkTranscriptionResult {
  text: string;
  model: string;
  isFinal: boolean;
  language?: string;
  durationInSeconds?: number;
}

export interface ResolvedSpeechConfig {
  apiKey: string;
  baseURL?: string;
  model: string;
}

function firstNonEmptyValue(...values: Array<string | undefined>): string | undefined {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }

  return undefined;
}

export function resolveSpeechConfig(options?: TranscribeAiSdkOptions): ResolvedSpeechConfig | null {
  const apiKey = firstNonEmptyValue(
    options?.apiKey,
    process.env.SPEECH_API_KEY,
    process.env.OPEN_AI_APIKEY,
    process.env.ASSEMBLY_AI_API,
    process.env.DEEPGRAM_API_KEY,
  );
  if (!apiKey) {
    return null;
  }

  const model = firstNonEmptyValue(options?.model, process.env.SPEECH_MODEL);
  if (!model) {
    return null;
  }

  let baseURL = firstNonEmptyValue(
    options?.endpoint,
    process.env.SPEECH_ENDPOINT,
    process.env.OPEN_AI_ENDPOINT,
    process.env.ASSEMBLY_AI_ENDPOINT,
    process.env.DEEPGRAM_ENDPOINT,
  );
  if (baseURL) {
    baseURL = baseURL.replace(/\/audio\/transcriptions\/?$/i, "").replace(/\/+$/, "");
    if (baseURL.length === 0) {
      baseURL = undefined;
    }
  }

  return {
    apiKey,
    baseURL,
    model,
  };
}

export function isAiSdkSpeechConfigured(options?: TranscribeAiSdkOptions): boolean {
  return resolveSpeechConfig(options) !== null;
}

type SdkTranscriptionModel = Extract<
  Parameters<typeof transcribe>[0]["model"],
  { specificationVersion: "v4" }
>;

interface DeepgramWord {
  word?: string;
  punctuated_word?: string;
  start?: number;
  end?: number;
}

interface DeepgramListenResponse {
  metadata?: {
    duration?: number;
  };
  results?: {
    channels?: Array<{
      detected_language?: string;
      alternatives?: Array<{
        transcript?: string;
        languages?: string[];
        words?: DeepgramWord[];
      }>;
    }>;
  };
}

interface AssemblyAiUploadResponse {
  upload_url?: string;
}

interface AssemblyAiWord {
  text?: string;
  start?: number;
  end?: number;
}

interface AssemblyAiTranscriptResponse {
  id?: string;
  status?: "queued" | "processing" | "completed" | "error";
  text?: string | null;
  error?: string | null;
  language_code?: string | null;
  audio_duration?: number | null;
  words?: AssemblyAiWord[] | null;
}

function parseHostname(baseURL: string): string | null {
  try {
    return new URL(baseURL).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isHostOrSubdomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

export function isAssemblyAiEndpoint(baseURL: string): boolean {
  const hostname = parseHostname(baseURL);
  if (!hostname) {
    return false;
  }
  return isHostOrSubdomain(hostname, "assemblyai.com");
}

/**
 * Normalizes an AssemblyAI base URL (e.g. `https://api.assemblyai.com` or
 * `https://api.eu.assemblyai.com/v2`) to its `/v2` API root without a trailing slash.
 */
export function resolveAssemblyAiBaseUrl(baseURL: string): string {
  const url = new URL(baseURL);
  const trimmedPath = url.pathname.replace(/\/+$/, "").replace(/\/(upload|transcript)$/i, "");

  if (trimmedPath.length === 0) {
    url.pathname = "/v2";
  } else {
    url.pathname = trimmedPath;
  }

  return url.toString().replace(/\/+$/, "");
}

export function isDeepgramEndpoint(baseURL: string): boolean {
  const hostname = parseHostname(baseURL);
  if (!hostname) {
    return false;
  }
  return isHostOrSubdomain(hostname, "deepgram.com");
}

/**
 * Resolves a Deepgram base endpoint (e.g. `https://api.deepgram.com/v1`)
 * into a full `/v1/listen` URL with model and language query parameters.
 */
export function resolveDeepgramListenUrl(
  baseURL: string,
  model: string,
  language?: string,
): string {
  const url = new URL(baseURL);
  const trimmedPath = url.pathname.replace(/\/+$/, "");

  if (trimmedPath.endsWith("/listen")) {
    url.pathname = trimmedPath;
  } else if (trimmedPath.length === 0) {
    url.pathname = "/v1/listen";
  } else {
    url.pathname = `${trimmedPath}/listen`;
  }

  if (!url.searchParams.has("model")) {
    url.searchParams.set("model", model);
  }
  if (language && !url.searchParams.has("language")) {
    url.searchParams.set("language", language);
  }
  if (!url.searchParams.has("smart_format")) {
    url.searchParams.set("smart_format", "true");
  }

  return url.toString();
}

export function resolveAiSdkSpeechProvider(baseURL?: string): SpeechProvider {
  if (baseURL && isDeepgramEndpoint(baseURL)) {
    return SPEECH_PROVIDERS.deepgram;
  }
  if (baseURL && isAssemblyAiEndpoint(baseURL)) {
    return SPEECH_PROVIDERS.assemblyai;
  }
  return SPEECH_PROVIDERS.openaiCompatible;
}

function cleanMediaType(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const baseType = value.split(";")[0]?.trim().toLowerCase();
  if (!baseType) {
    return undefined;
  }
  return baseType;
}

function toAudioBytes(audio: Uint8Array | string): Uint8Array<ArrayBuffer> {
  if (typeof audio === "string") {
    const decoded = Buffer.from(audio, "base64");
    const bytes = new Uint8Array(decoded.byteLength);
    bytes.set(decoded);
    return bytes;
  }

  const bytes = new Uint8Array(audio.byteLength);
  bytes.set(audio);
  return bytes;
}

async function readSpeechErrorMessage(response: Response, providerLabel: string): Promise<string> {
  const rawBody = await response.text().catch(() => "");
  const trimmedBody = rawBody.trim();

  if (trimmedBody.length === 0) {
    return `${providerLabel} transcription failed with HTTP ${response.status}`;
  }

  try {
    const parsed = JSON.parse(trimmedBody) as {
      err_msg?: unknown;
      message?: unknown;
      error?: unknown;
    };
    const detail = firstNonEmptyValue(
      typeof parsed.err_msg === "string" ? parsed.err_msg : undefined,
      typeof parsed.message === "string" ? parsed.message : undefined,
      typeof parsed.error === "string" ? parsed.error : undefined,
    );
    if (detail) {
      return `${providerLabel} transcription failed (${response.status}): ${detail}`;
    }
  } catch {
    return `${providerLabel} transcription failed (${response.status}): ${trimmedBody}`;
  }

  return `${providerLabel} transcription failed (${response.status}): ${trimmedBody}`;
}

function parseDeepgramListenResponse(
  payload: DeepgramListenResponse,
  context: {
    modelId: string;
    headers: Record<string, string>;
    fallbackLanguage?: string;
  },
) {
  const channel = payload.results?.channels?.[0];
  const alternative = channel?.alternatives?.[0];
  const text = typeof alternative?.transcript === "string" ? alternative.transcript : "";

  let language = context.fallbackLanguage;
  if (typeof channel?.detected_language === "string" && channel.detected_language.length > 0) {
    language = channel.detected_language;
  } else if (
    Array.isArray(alternative?.languages) &&
    alternative.languages.length === 1 &&
    typeof alternative.languages[0] === "string" &&
    alternative.languages[0].length > 0
  ) {
    language = alternative.languages[0];
  }

  const durationInSeconds =
    typeof payload.metadata?.duration === "number" ? payload.metadata.duration : undefined;

  const words = Array.isArray(alternative?.words)
    ? alternative.words.flatMap((entry) => {
        if (typeof entry.start !== "number" || typeof entry.end !== "number") {
          return [];
        }
        let wordText = "";
        if (typeof entry.punctuated_word === "string") {
          wordText = entry.punctuated_word;
        } else if (typeof entry.word === "string") {
          wordText = entry.word;
        }
        return [{ text: wordText, startSecond: entry.start, endSecond: entry.end }];
      })
    : undefined;

  return {
    text,
    segments: [],
    ...(words !== undefined ? { words } : {}),
    language,
    durationInSeconds,
    warnings: [],
    response: {
      timestamp: new Date(),
      modelId: context.modelId,
      headers: context.headers,
      body: payload,
    },
  };
}

/**
 * Creates a `TranscriptionModelV4` adapter targeting Deepgram's `/v1/listen`
 * pre-recorded transcription endpoint.
 */
export function createDeepgramTranscriptionModel(config: {
  apiKey: string;
  baseURL: string;
  model: string;
  language?: string;
  contentType?: string;
}): SdkTranscriptionModel {
  return {
    specificationVersion: "v4",
    provider: "deepgram",
    modelId: config.model,
    async doGenerate(options) {
      const listenUrl = resolveDeepgramListenUrl(config.baseURL, config.model, config.language);
      const mediaType =
        cleanMediaType(config.contentType) ?? cleanMediaType(options.mediaType) ?? "audio/wav";
      const audioBytes = toAudioBytes(options.audio);

      const requestHeaders: Record<string, string> = {};
      if (options.headers) {
        for (const [key, value] of Object.entries(options.headers)) {
          if (typeof value === "string") {
            requestHeaders[key] = value;
          }
        }
      }
      requestHeaders.Authorization = `Token ${config.apiKey}`;
      requestHeaders["Content-Type"] = mediaType;

      const response = await fetch(listenUrl, {
        method: "POST",
        headers: requestHeaders,
        body: audioBytes,
        signal: options.abortSignal,
      });

      const responseHeaders = Object.fromEntries(response.headers.entries());
      if (!response.ok) {
        const errorMessage = await readSpeechErrorMessage(response, "Deepgram");
        throw new Error(errorMessage);
      }

      const payload = (await response.json()) as DeepgramListenResponse;
      return parseDeepgramListenResponse(payload, {
        modelId: config.model,
        headers: responseHeaders,
        fallbackLanguage: config.language,
      });
    },
  };
}

function parseAssemblyAiModels(model: string): string[] {
  return model
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function parseAssemblyAiTranscriptResponse(
  payload: AssemblyAiTranscriptResponse,
  context: {
    modelId: string;
    headers: Record<string, string>;
    fallbackLanguage?: string;
  },
) {
  const text = typeof payload.text === "string" ? payload.text : "";
  const language =
    typeof payload.language_code === "string" && payload.language_code.length > 0
      ? payload.language_code
      : context.fallbackLanguage;
  const durationInSeconds =
    typeof payload.audio_duration === "number" ? payload.audio_duration : undefined;

  const words = Array.isArray(payload.words)
    ? payload.words.flatMap((entry) => {
        if (
          typeof entry.start !== "number" ||
          typeof entry.end !== "number" ||
          typeof entry.text !== "string"
        ) {
          return [];
        }
        return [
          {
            text: entry.text,
            startSecond: entry.start / 1000,
            endSecond: entry.end / 1000,
          },
        ];
      })
    : undefined;

  return {
    text,
    segments: [],
    ...(words !== undefined ? { words } : {}),
    language,
    durationInSeconds,
    warnings: [],
    response: {
      timestamp: new Date(),
      modelId: context.modelId,
      headers: context.headers,
      body: payload,
    },
  };
}

async function waitForPollDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return;
  }
  await new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Transcription aborted"));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Transcription aborted"));
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Creates a `TranscriptionModelV4` adapter targeting AssemblyAI's `/v2/upload`
 * and `/v2/transcript` pre-recorded transcription endpoints.
 */
export function createAssemblyAiTranscriptionModel(config: {
  apiKey: string;
  baseURL: string;
  model: string;
  language?: string;
  contentType?: string;
  pollIntervalMs?: number;
  maxPollAttempts?: number;
}): SdkTranscriptionModel {
  const pollIntervalMs = config.pollIntervalMs ?? 500;
  const maxPollAttempts = config.maxPollAttempts ?? 120;

  return {
    specificationVersion: "v4",
    provider: "assemblyai",
    modelId: config.model,
    async doGenerate(options) {
      const v2BaseUrl = resolveAssemblyAiBaseUrl(config.baseURL);
      const mediaType =
        cleanMediaType(config.contentType) ??
        cleanMediaType(options.mediaType) ??
        "application/octet-stream";
      const audioBytes = toAudioBytes(options.audio);

      const uploadResponse = await fetch(`${v2BaseUrl}/upload`, {
        method: "POST",
        headers: {
          Authorization: config.apiKey,
          "Content-Type": mediaType,
        },
        body: audioBytes,
        signal: options.abortSignal,
      });

      if (!uploadResponse.ok) {
        const errorMessage = await readSpeechErrorMessage(uploadResponse, "AssemblyAI upload");
        throw new Error(errorMessage);
      }

      const uploadData = (await uploadResponse.json()) as AssemblyAiUploadResponse;
      if (!uploadData.upload_url) {
        throw new Error("AssemblyAI upload succeeded without returning upload_url.");
      }

      const transcriptRequest: Record<string, unknown> = {
        audio_url: uploadData.upload_url,
      };
      const speechModels = parseAssemblyAiModels(config.model);
      if (speechModels.length > 0) {
        transcriptRequest.speech_models = speechModels;
      }
      if (config.language) {
        if (config.language.toLowerCase() === "auto") {
          transcriptRequest.language_detection = true;
        } else {
          transcriptRequest.language_code = config.language;
        }
      }

      const createResponse = await fetch(`${v2BaseUrl}/transcript`, {
        method: "POST",
        headers: {
          Authorization: config.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(transcriptRequest),
        signal: options.abortSignal,
      });

      if (!createResponse.ok) {
        const errorMessage = await readSpeechErrorMessage(createResponse, "AssemblyAI");
        throw new Error(errorMessage);
      }

      let transcript = (await createResponse.json()) as AssemblyAiTranscriptResponse;
      let responseHeaders = Object.fromEntries(createResponse.headers.entries());

      if (!transcript.id) {
        throw new Error("AssemblyAI transcript creation failed without returning an id.");
      }

      for (
        let attempt = 0;
        attempt < maxPollAttempts &&
        transcript.status !== "completed" &&
        transcript.status !== "error";
        attempt += 1
      ) {
        await waitForPollDelay(pollIntervalMs, options.abortSignal);
        const pollResponse = await fetch(`${v2BaseUrl}/transcript/${transcript.id}`, {
          method: "GET",
          headers: {
            Authorization: config.apiKey,
          },
          signal: options.abortSignal,
        });

        responseHeaders = Object.fromEntries(pollResponse.headers.entries());
        if (!pollResponse.ok) {
          const errorMessage = await readSpeechErrorMessage(pollResponse, "AssemblyAI");
          throw new Error(errorMessage);
        }
        transcript = (await pollResponse.json()) as AssemblyAiTranscriptResponse;
      }

      if (transcript.status === "error") {
        throw new Error(`AssemblyAI transcription failed: ${transcript.error ?? "unknown error"}`);
      }

      if (transcript.status !== "completed") {
        throw new Error("AssemblyAI transcription timed out before completing.");
      }

      return parseAssemblyAiTranscriptResponse(transcript, {
        modelId: config.model,
        headers: responseHeaders,
        fallbackLanguage: config.language,
      });
    },
  };
}

export async function transcribeWithAiSdk(
  audio: Uint8Array | Buffer | ArrayBuffer,
  options?: TranscribeAiSdkOptions,
): Promise<AiSdkTranscriptionResult> {
  const config = resolveSpeechConfig(options);
  if (!config) {
    throw new Error(
      "OpenAI-compatible speech is not configured. Please set SPEECH_API_KEY and SPEECH_MODEL.",
    );
  }

  const byteLength = audio instanceof ArrayBuffer ? audio.byteLength : audio.length;
  if (byteLength === 0) {
    return {
      text: "",
      model: config.model,
      isFinal: true,
    };
  }

  const useDeepgram = config.baseURL !== undefined && isDeepgramEndpoint(config.baseURL);
  const useAssemblyAi = config.baseURL !== undefined && isAssemblyAiEndpoint(config.baseURL);
  const audioPayload = audio instanceof ArrayBuffer ? new Uint8Array(audio) : audio;

  let transcriptionModel: Parameters<typeof transcribe>[0]["model"];
  let providerOptions: Parameters<typeof transcribe>[0]["providerOptions"];

  if (useDeepgram && config.baseURL) {
    transcriptionModel = createDeepgramTranscriptionModel({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      model: config.model,
      language: options?.language,
      contentType: options?.contentType,
    });
  } else if (useAssemblyAi && config.baseURL) {
    transcriptionModel = createAssemblyAiTranscriptionModel({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
      model: config.model,
      language: options?.language,
      contentType: options?.contentType,
    });
  } else {
    const openai = createOpenAI({
      apiKey: config.apiKey,
      ...(config.baseURL ? { baseURL: config.baseURL } : {}),
    });
    transcriptionModel = openai.transcription(config.model);

    const openaiOptions: Record<string, string | number> = {};
    if (options?.language) {
      openaiOptions.language = options.language;
    }
    if (options?.prompt) {
      openaiOptions.prompt = options.prompt;
    }
    if (typeof options?.temperature === "number") {
      openaiOptions.temperature = options.temperature;
    }
    providerOptions = { openai: openaiOptions };
  }

  try {
    const result = await transcribe({
      model: transcriptionModel,
      audio: audioPayload,
      ...(providerOptions ? { providerOptions } : {}),
      telemetry: {
        functionId: "cms_speech_transcription",
        recordInputs: true,
        recordOutputs: true,
      },
    });

    return {
      text: result.text.trim(),
      model: config.model,
      isFinal: true,
      language: result.language,
      durationInSeconds: result.durationInSeconds,
    };
  } finally {
    await flushAiObservability();
  }
}
