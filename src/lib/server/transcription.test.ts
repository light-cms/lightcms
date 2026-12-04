import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { SPEECH_PROVIDERS } from "#lib/speech-providers";

const transcribeAudioWithWitAiMock = vi.fn(async () => ({
  text: "wit transcript",
  isFinal: true,
}));
const transcribeWithAiSdkMock = vi.fn(async () => ({
  text: "openai transcript",
  model: "whisper-1",
  isFinal: true,
}));

vi.mock("./wit-ai", () => ({
  isWitAiConfigured: () => Boolean(process.env.WIT_AI_TOKEN?.trim()),
  transcribeAudioWithWitAi: transcribeAudioWithWitAiMock,
}));

vi.mock("./speech-ai-sdk", () => ({
  isAiSdkSpeechConfigured: (options?: { apiKey?: string; model?: string }) =>
    Boolean(
      (options?.apiKey?.trim() || process.env.SPEECH_API_KEY?.trim()) &&
      (options?.model?.trim() || process.env.SPEECH_MODEL?.trim()),
    ),
  transcribeWithAiSdk: transcribeWithAiSdkMock,
}));

const ORIGINAL_ENV = {
  WIT_AI_TOKEN: process.env.WIT_AI_TOKEN,
  SPEECH_API_KEY: process.env.SPEECH_API_KEY,
  SPEECH_MODEL: process.env.SPEECH_MODEL,
};

function restoreEnv() {
  if (ORIGINAL_ENV.WIT_AI_TOKEN === undefined) {
    delete process.env.WIT_AI_TOKEN;
  } else {
    process.env.WIT_AI_TOKEN = ORIGINAL_ENV.WIT_AI_TOKEN;
  }

  if (ORIGINAL_ENV.SPEECH_API_KEY === undefined) {
    delete process.env.SPEECH_API_KEY;
  } else {
    process.env.SPEECH_API_KEY = ORIGINAL_ENV.SPEECH_API_KEY;
  }

  if (ORIGINAL_ENV.SPEECH_MODEL === undefined) {
    delete process.env.SPEECH_MODEL;
  } else {
    process.env.SPEECH_MODEL = ORIGINAL_ENV.SPEECH_MODEL;
  }
}

describe("speech transcription provider selection", () => {
  afterEach(() => {
    restoreEnv();
    vi.clearAllMocks();
  });

  it("defaults to Wit.ai when both Wit.ai and OpenAI-compatible are configured", async () => {
    process.env.WIT_AI_TOKEN = "wit-token";
    process.env.SPEECH_API_KEY = "openai-key";
    process.env.SPEECH_MODEL = "whisper-1";

    const { getDefaultSpeechProvider, isSpeechTranscriptionConfigured, transcribeAudio } =
      await import("./transcription");

    expect(getDefaultSpeechProvider()).toBe(SPEECH_PROVIDERS.wit);
    expect(isSpeechTranscriptionConfigured()).toEqual({
      configured: true,
      openaiCompatible: true,
      wit: true,
      defaultProvider: SPEECH_PROVIDERS.wit,
    });

    const result = await transcribeAudio(new Uint8Array([1, 2, 3]));
    expect(result.provider).toBe(SPEECH_PROVIDERS.wit);
    expect(transcribeAudioWithWitAiMock).toHaveBeenCalledOnce();
    expect(transcribeWithAiSdkMock).not.toHaveBeenCalled();
  });

  it("falls back to OpenAI-compatible when only OpenAI-compatible is configured", async () => {
    delete process.env.WIT_AI_TOKEN;
    process.env.SPEECH_API_KEY = "openai-key";
    process.env.SPEECH_MODEL = "whisper-1";

    const { getDefaultSpeechProvider, transcribeAudio } = await import("./transcription");

    expect(getDefaultSpeechProvider()).toBe(SPEECH_PROVIDERS.openaiCompatible);

    const result = await transcribeAudio(new Uint8Array([1, 2, 3]));
    expect(result.provider).toBe(SPEECH_PROVIDERS.openaiCompatible);
    expect(transcribeWithAiSdkMock).toHaveBeenCalledOnce();
  });

  it("uses OpenAI-compatible when explicitly requested", async () => {
    process.env.WIT_AI_TOKEN = "wit-token";
    process.env.SPEECH_API_KEY = "openai-key";
    process.env.SPEECH_MODEL = "whisper-1";

    const { transcribeAudio } = await import("./transcription");

    const result = await transcribeAudio(new Uint8Array([1, 2, 3]), {
      provider: SPEECH_PROVIDERS.openaiCompatible,
    });
    expect(result.provider).toBe(SPEECH_PROVIDERS.openaiCompatible);
    expect(transcribeWithAiSdkMock).toHaveBeenCalledOnce();
    expect(transcribeAudioWithWitAiMock).not.toHaveBeenCalled();
  });
});
