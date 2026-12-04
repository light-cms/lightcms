import { afterEach, describe, expect, it, vi } from "vite-plus/test";

const transcribeMock = vi.fn(async (_options?: unknown) => ({
  text: "hello",
  language: "en",
  durationInSeconds: 1,
}));

const createOpenAIMock = vi.fn(() => ({
  transcription: vi.fn((model: string) => ({ model })),
}));

vi.mock("@ai-sdk/openai", () => ({
  createOpenAI: createOpenAIMock,
}));

vi.mock("ai", () => ({
  transcribe: transcribeMock,
}));

vi.mock("#lib/server/ai-observability", () => ({
  flushAiObservability: vi.fn(async () => {}),
}));

const ORIGINAL_ENV = {
  SPEECH_API_KEY: process.env.SPEECH_API_KEY,
  SPEECH_MODEL: process.env.SPEECH_MODEL,
  SPEECH_ENDPOINT: process.env.SPEECH_ENDPOINT,
  OPEN_AI_APIKEY: process.env.OPEN_AI_APIKEY,
  OPEN_AI_ENDPOINT: process.env.OPEN_AI_ENDPOINT,
};

function restoreEnv() {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

describe("transcribeWithAiSdk", () => {
  afterEach(() => {
    restoreEnv();
    vi.clearAllMocks();
  });

  it("throws a clear error when configured endpoint is AssemblyAI", async () => {
    process.env.SPEECH_API_KEY = "test-key";
    process.env.SPEECH_MODEL = "assemblyai-stt-3-7";
    process.env.SPEECH_ENDPOINT = "https://sync.assemblyai.com";

    const { transcribeWithAiSdk } = await import("./speech-ai-sdk");

    await expect(transcribeWithAiSdk(new Uint8Array([1, 2, 3]))).rejects.toThrow(
      "AssemblyAI is not compatible with the OpenAI-compatible speech provider",
    );
    expect(transcribeMock).not.toHaveBeenCalled();
  });

  it("throws a clear error for any AssemblyAI host", async () => {
    process.env.SPEECH_API_KEY = "test-key";
    process.env.SPEECH_MODEL = "universal";
    process.env.SPEECH_ENDPOINT = "https://api.assemblyai.com/v2";

    const { transcribeWithAiSdk } = await import("./speech-ai-sdk");

    await expect(transcribeWithAiSdk(new Uint8Array([1, 2, 3]))).rejects.toThrow(
      "AssemblyAI is not compatible with the OpenAI-compatible speech provider",
    );
    expect(transcribeMock).not.toHaveBeenCalled();
  });

  it("uses Deepgram transcription model instead of OpenAI when SPEECH_ENDPOINT is Deepgram", async () => {
    process.env.SPEECH_API_KEY = "dg-key";
    process.env.SPEECH_MODEL = "nova-3";
    process.env.SPEECH_ENDPOINT = "https://api.deepgram.com/v1";

    const { transcribeWithAiSdk } = await import("./speech-ai-sdk");

    const result = await transcribeWithAiSdk(new Uint8Array([1, 2, 3]), {
      language: "en",
      contentType: "audio/wav",
    });

    expect(createOpenAIMock).not.toHaveBeenCalled();
    expect(transcribeMock).toHaveBeenCalledOnce();
    const callArg = transcribeMock.mock.calls[0]?.[0] as {
      model: { provider: string; modelId: string; specificationVersion: string };
      providerOptions?: Record<string, unknown>;
    };
    expect(callArg.model.provider).toBe("deepgram");
    expect(callArg.model.modelId).toBe("nova-3");
    expect(callArg.model.specificationVersion).toBe("v4");
    expect(callArg.providerOptions).toBeUndefined();
    expect(result).toEqual({
      text: "hello",
      model: "nova-3",
      isFinal: true,
      language: "en",
      durationInSeconds: 1,
    });
  });

  it("resolves Deepgram /v1/listen URLs across base endpoint variants", async () => {
    const { resolveDeepgramListenUrl } = await import("./speech-ai-sdk");

    expect(resolveDeepgramListenUrl("https://api.deepgram.com", "nova-3")).toBe(
      "https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true",
    );
    expect(resolveDeepgramListenUrl("https://api.deepgram.com/v1", "nova-3", "en")).toBe(
      "https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true",
    );
    expect(resolveDeepgramListenUrl("https://api.deepgram.com/v1/listen", "nova-3")).toBe(
      "https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true",
    );
  });

  it("posts binary audio to Deepgram /v1/listen and parses transcript metadata", async () => {
    const { createDeepgramTranscriptionModel } = await import("./speech-ai-sdk");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          metadata: { duration: 2.4 },
          results: {
            channels: [
              {
                detected_language: "en",
                alternatives: [
                  {
                    transcript: "Hello Deepgram!",
                    words: [{ word: "hello", punctuated_word: "Hello", start: 0.1, end: 0.5 }],
                  },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    try {
      const model = createDeepgramTranscriptionModel({
        apiKey: "dg-secret",
        baseURL: "https://api.deepgram.com/v1",
        model: "nova-3",
        language: "en",
        contentType: "audio/wav",
      });

      const generated = await model.doGenerate({
        audio: new Uint8Array([9, 8, 7]),
        mediaType: "audio/wav",
        headers: { "user-agent": "ai/test" },
      });

      expect(fetchSpy).toHaveBeenCalledOnce();
      const [calledUrl, init] = fetchSpy.mock.calls[0]!;
      expect(calledUrl).toBe(
        "https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true",
      );
      expect(init?.method).toBe("POST");
      expect(init?.headers).toEqual({
        "user-agent": "ai/test",
        Authorization: "Token dg-secret",
        "Content-Type": "audio/wav",
      });
      expect(generated.text).toBe("Hello Deepgram!");
      expect(generated.language).toBe("en");
      expect(generated.durationInSeconds).toBe(2.4);
      expect(generated.words).toEqual([{ text: "Hello", startSecond: 0.1, endSecond: 0.5 }]);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("surfaces Deepgram API error details on non-OK responses", async () => {
    const { createDeepgramTranscriptionModel } = await import("./speech-ai-sdk");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          err_code: "INVALID_AUTH",
          err_msg: "Invalid credentials.",
        }),
        { status: 401, headers: { "content-type": "application/json" } },
      ),
    );

    try {
      const model = createDeepgramTranscriptionModel({
        apiKey: "bad-key",
        baseURL: "https://api.deepgram.com/v1",
        model: "nova-3",
      });

      await expect(
        model.doGenerate({
          audio: new Uint8Array([1, 2, 3]),
          mediaType: "audio/wav",
        }),
      ).rejects.toThrow("Deepgram transcription failed (401): Invalid credentials.");
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
