import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
  createAssemblyAiTranscriptionModel,
  isAssemblyAiEndpoint,
  isDeepgramEndpoint,
  resolveAssemblyAiBaseUrl,
  resolveDeepgramListenUrl,
} from "./speech-ai-sdk";

describe("speech-ai-sdk endpoint helpers", () => {
  it("detects AssemblyAI US and EU endpoints", () => {
    expect(isAssemblyAiEndpoint("https://api.assemblyai.com/v2")).toBe(true);
    expect(isAssemblyAiEndpoint("https://api.eu.assemblyai.com/v2")).toBe(true);
    expect(isAssemblyAiEndpoint("https://api.deepgram.com/v1")).toBe(false);
    expect(isAssemblyAiEndpoint("https://api.openai.com/v1")).toBe(false);
    expect(isAssemblyAiEndpoint("not-a-url")).toBe(false);
  });

  it("normalizes AssemblyAI base URLs to the v2 root", () => {
    expect(resolveAssemblyAiBaseUrl("https://api.assemblyai.com")).toBe(
      "https://api.assemblyai.com/v2",
    );
    expect(resolveAssemblyAiBaseUrl("https://api.assemblyai.com/v2/")).toBe(
      "https://api.assemblyai.com/v2",
    );
    expect(resolveAssemblyAiBaseUrl("https://api.eu.assemblyai.com/v2/transcript")).toBe(
      "https://api.eu.assemblyai.com/v2",
    );
    expect(resolveAssemblyAiBaseUrl("https://api.assemblyai.com/v2/upload")).toBe(
      "https://api.assemblyai.com/v2",
    );
  });

  it("detects Deepgram endpoints and builds listen URLs", () => {
    expect(isDeepgramEndpoint("https://api.deepgram.com/v1")).toBe(true);
    expect(isDeepgramEndpoint("https://api.assemblyai.com/v2")).toBe(false);
    expect(resolveDeepgramListenUrl("https://api.deepgram.com", "nova-3", "en")).toBe(
      "https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true",
    );
  });
});

describe("createAssemblyAiTranscriptionModel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uploads audio, submits speech_models, polls until completed, and maps words", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload_url: "https://cdn.assemblyai.com/upload/123",
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "tx-1", status: "queued" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: "tx-1", status: "processing" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "tx-1",
            status: "completed",
            text: "Hello LightCMS",
            language_code: "en",
            audio_duration: 1.5,
            words: [
              { text: "Hello", start: 100, end: 500 },
              { text: "LightCMS", start: 600, end: 1200 },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    const model = createAssemblyAiTranscriptionModel({
      apiKey: "aai-test-key",
      baseURL: "https://api.assemblyai.com",
      model: "assemblyai-stt-3-7, universal-2",
      language: "en",
      pollIntervalMs: 0,
      maxPollAttempts: 5,
    });

    const result = await model.doGenerate({
      audio: new Uint8Array([1, 2, 3, 4]),
      mediaType: "audio/webm",
    });

    expect(result.text).toBe("Hello LightCMS");
    expect(result.language).toBe("en");
    expect(result.durationInSeconds).toBe(1.5);
    expect(result.words).toEqual([
      { text: "Hello", startSecond: 0.1, endSecond: 0.5 },
      { text: "LightCMS", startSecond: 0.6, endSecond: 1.2 },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.assemblyai.com/v2/upload");
    expect(fetchMock.mock.calls[0]?.[1]?.headers).toEqual({
      Authorization: "aai-test-key",
      "Content-Type": "audio/webm",
    });

    expect(fetchMock.mock.calls[1]?.[0]).toBe("https://api.assemblyai.com/v2/transcript");
    const createBody = JSON.parse(fetchMock.mock.calls[1]?.[1]?.body as string);
    expect(createBody).toEqual({
      audio_url: "https://cdn.assemblyai.com/upload/123",
      speech_models: ["assemblyai-stt-3-7", "universal-2"],
      language_code: "en",
    });

    expect(fetchMock.mock.calls[2]?.[0]).toBe("https://api.assemblyai.com/v2/transcript/tx-1");
    expect(fetchMock.mock.calls[3]?.[0]).toBe("https://api.assemblyai.com/v2/transcript/tx-1");
  });

  it("throws a readable error when AssemblyAI returns transcript status error", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            upload_url: "https://cdn.assemblyai.com/upload/999",
          }),
          {
            status: 200,
          },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "tx-err",
            status: "error",
            error: "Unsupported audio codec",
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    const model = createAssemblyAiTranscriptionModel({
      apiKey: "aai-test-key",
      baseURL: "https://api.assemblyai.com/v2",
      model: "universal-2",
      pollIntervalMs: 0,
    });

    await expect(
      model.doGenerate({
        audio: new Uint8Array([1, 2, 3]),
        mediaType: "audio/wav",
      }),
    ).rejects.toThrow("AssemblyAI transcription failed: Unsupported audio codec");
  });
});
