import { SPEECH_PROVIDERS, type SpeechProvider } from "#lib/speech-providers";
import {
  isAiSdkSpeechConfigured,
  isAssemblyAiEndpoint,
  isDeepgramEndpoint,
  resolveAiSdkSpeechProvider,
  resolveSpeechConfig,
  transcribeWithAiSdk,
} from "./speech-ai-sdk";
import { isWitAiConfigured, transcribeAudioWithWitAi } from "./wit-ai";

export type { SpeechProvider };

export interface TranscribeSpeechOptions {
  provider?: SpeechProvider;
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
    traceId?: string;
  };
}

export interface SpeechTranscriptionResult {
  text: string;
  provider: SpeechProvider;
  model?: string;
  isFinal: boolean;
  language?: string;
  durationInSeconds?: number;
}

const NOT_CONFIGURED_MESSAGE =
  "No speech transcription provider is configured. Please set SPEECH_API_KEY and SPEECH_MODEL (OpenAI-compatible), or WIT_AI_TOKEN (Wit.ai).";

export function isSpeechProviderConfigured(provider: SpeechProvider): boolean {
  if (provider === SPEECH_PROVIDERS.wit) {
    return isWitAiConfigured();
  }
  return isAiSdkSpeechConfigured();
}

/**
 * Wit.ai is chosen by default when configured, falling back to the
 * OpenAI-compatible backend when both its API key and speech model are set.
 */
const DEFAULT_SPEECH_PROVIDER_PRIORITY = "wit,openai-compatible";

export function getDefaultSpeechProvider(): SpeechProvider | null {
  const priority = (process.env.SPEECH_PROVIDER_PRIORITY ?? DEFAULT_SPEECH_PROVIDER_PRIORITY)
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);

  for (const preferred of priority) {
    if (preferred === SPEECH_PROVIDERS.wit && isWitAiConfigured()) {
      return SPEECH_PROVIDERS.wit;
    }
    if (
      (preferred === SPEECH_PROVIDERS.openaiCompatible ||
        preferred === SPEECH_PROVIDERS.deepgram ||
        preferred === SPEECH_PROVIDERS.assemblyai ||
        preferred === "deepgram" ||
        preferred === "assemblyai" ||
        preferred === "openai") &&
      isAiSdkSpeechConfigured()
    ) {
      const config = resolveSpeechConfig();
      return resolveAiSdkSpeechProvider(config?.baseURL);
    }
  }

  if (isWitAiConfigured()) return SPEECH_PROVIDERS.wit;
  if (isAiSdkSpeechConfigured()) {
    const config = resolveSpeechConfig();
    return resolveAiSdkSpeechProvider(config?.baseURL);
  }
  return null;
}

export function isSpeechTranscriptionConfigured(): {
  configured: boolean;
  openaiCompatible: boolean;
  deepgram: boolean;
  assemblyai: boolean;
  wit: boolean;
  defaultProvider: SpeechProvider | null;
} {
  const wit = isWitAiConfigured();
  const openaiCompatible = isAiSdkSpeechConfigured();
  const config = openaiCompatible ? resolveSpeechConfig() : null;
  const deepgram = config?.baseURL ? isDeepgramEndpoint(config.baseURL) : false;
  const assemblyai = config?.baseURL ? isAssemblyAiEndpoint(config.baseURL) : false;
  const defaultProvider = getDefaultSpeechProvider();

  return {
    configured: defaultProvider !== null,
    openaiCompatible,
    deepgram,
    assemblyai,
    wit,
    defaultProvider,
  };
}

export async function transcribeAudio(
  audio: Uint8Array | Buffer | ArrayBuffer,
  options: TranscribeSpeechOptions = {},
): Promise<SpeechTranscriptionResult> {
  const witConfigured = isWitAiConfigured();
  const aiSdkConfigured = isAiSdkSpeechConfigured(options);
  const provider = selectProvider(options.provider, witConfigured, aiSdkConfigured);

  if (!provider) {
    throw new Error(NOT_CONFIGURED_MESSAGE);
  }

  if (provider === SPEECH_PROVIDERS.wit) {
    const { text, isFinal } = await transcribeAudioWithWitAi(audio, {
      contentType: options.contentType,
      language: options.language,
      prompt: options.prompt,
      temperature: options.temperature,
      observability: options.observability,
    });
    return { text, provider: SPEECH_PROVIDERS.wit, isFinal };
  }

  const { text, model, isFinal, language, durationInSeconds } = await transcribeWithAiSdk(audio, {
    endpoint: options.endpoint,
    apiKey: options.apiKey,
    model: options.model,
    contentType: options.contentType,
    language: options.language,
    prompt: options.prompt,
    temperature: options.temperature,
    observability: toAiSdkObservability(options.observability),
  });

  const resolvedConfig = resolveSpeechConfig(options);
  const resolvedProvider = resolveAiSdkSpeechProvider(resolvedConfig?.baseURL ?? options.endpoint);

  return {
    text,
    provider: resolvedProvider,
    model,
    isFinal,
    language,
    durationInSeconds,
  };
}

function selectProvider(
  requested: SpeechProvider | undefined,
  witConfigured: boolean,
  aiSdkConfigured: boolean,
): SpeechProvider | null {
  if (requested === SPEECH_PROVIDERS.wit && witConfigured) return SPEECH_PROVIDERS.wit;
  if (
    (requested === SPEECH_PROVIDERS.openaiCompatible ||
      requested === SPEECH_PROVIDERS.deepgram ||
      requested === SPEECH_PROVIDERS.assemblyai) &&
    aiSdkConfigured
  ) {
    return requested;
  }
  if (witConfigured) return SPEECH_PROVIDERS.wit;
  if (aiSdkConfigured) return SPEECH_PROVIDERS.openaiCompatible;
  return null;
}

function toAiSdkObservability(observability: TranscribeSpeechOptions["observability"]) {
  if (!observability) return undefined;
  return {
    distinctId: observability.distinctId,
    sessionId: observability.sessionId,
    traceName: "cms_speech_transcription",
  };
}
