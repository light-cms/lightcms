import { SPEECH_PROVIDERS, type SpeechProvider } from "#lib/speech-providers";
import { isAiSdkSpeechConfigured, transcribeWithAiSdk } from "./speech-ai-sdk";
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
  return provider === SPEECH_PROVIDERS.wit ? isWitAiConfigured() : isAiSdkSpeechConfigured();
}

/**
 * Wit.ai is chosen by default when configured, falling back to the
 * OpenAI-compatible backend when both its API key and speech model are set.
 */
export function getDefaultSpeechProvider(): SpeechProvider | null {
  if (isWitAiConfigured()) return SPEECH_PROVIDERS.wit;
  if (isAiSdkSpeechConfigured()) return SPEECH_PROVIDERS.openaiCompatible;
  return null;
}

export function isSpeechTranscriptionConfigured(): {
  configured: boolean;
  openaiCompatible: boolean;
  wit: boolean;
  defaultProvider: SpeechProvider | null;
} {
  const wit = isWitAiConfigured();
  const openaiCompatible = isAiSdkSpeechConfigured();
  const defaultProvider = wit
    ? SPEECH_PROVIDERS.wit
    : openaiCompatible
      ? SPEECH_PROVIDERS.openaiCompatible
      : null;

  return {
    configured: defaultProvider !== null,
    openaiCompatible,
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

  return {
    text,
    provider: SPEECH_PROVIDERS.openaiCompatible,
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
  if (requested === SPEECH_PROVIDERS.openaiCompatible && aiSdkConfigured) {
    return SPEECH_PROVIDERS.openaiCompatible;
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
