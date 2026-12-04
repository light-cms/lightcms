import { createOpenAI } from "@ai-sdk/openai";
import { transcribe } from "ai";
import { flushAiObservability } from "#lib/server/ai-observability";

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

function getUnsupportedSpeechEndpointMessage(baseURL: string): string | null {
  const hostname = parseHostname(baseURL);
  if (!hostname) {
    return null;
  }

  if (isHostOrSubdomain(hostname, "assemblyai.com")) {
    return (
      "AssemblyAI is not compatible with the OpenAI-compatible speech provider. " +
      "Configure an OpenAI-compatible transcription endpoint, or use Wit.ai by setting WIT_AI_TOKEN."
    );
  }

  return null;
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

async function readDeepgramErrorMessage(response: Response): Promise<string> {
  const rawBody = await response.text().catch(() => "");
  const trimmedBody = rawBody.trim();

  if (trimmedBody.length === 0) {
    return `Deepgram transcription failed with HTTP ${response.status}`;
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
      return `Deepgram transcription failed (${response.status}): ${detail}`;
    }
  } catch {
    return `Deepgram transcription failed (${response.status}): ${trimmedBody}`;
  }

  return `Deepgram transcription failed (${response.status}): ${trimmedBody}`;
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
        const errorMessage = await readDeepgramErrorMessage(response);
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

  if (config.baseURL) {
    const unsupportedMessage = getUnsupportedSpeechEndpointMessage(config.baseURL);
    if (unsupportedMessage) {
      throw new Error(unsupportedMessage);
    }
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
