import { createOpenAI } from "@ai-sdk/openai";
import { ORPCError, os, type } from "@orpc/server";
import { streamText } from "ai";
import { resolveAiConfig } from "#lib/server/ai";
import { emitPostHogLog, flushAiObservability } from "#lib/server/ai-observability";
import { getUserGitHubAvatar } from "#lib/server/github-user-access";
import { posthog } from "#lib/server/posthog";
import {
  isSpeechTranscriptionConfigured,
  type SpeechProvider,
  transcribeAudio,
} from "#lib/server/transcription";
import { cmsRouter } from "./cms-router";
import { authedProcedure, publicProcedure } from "./context";

function resolveObservabilitySessionId(fallbackSessionId: string): string {
  return posthog.getContext()?.sessionId ?? fallbackSessionId;
}

const generateContent = publicProcedure
  .input(type<{ prompt: string }>())
  .handler(async ({ input, signal, context }) => {
    const prompt = input.prompt?.trim();
    if (!prompt) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Enter a prompt before generating content.",
      });
    }

    const aiConfig = resolveAiConfig();
    if (!aiConfig) {
      throw new ORPCError("BAD_REQUEST", {
        message:
          "AI provider is not configured. Set AI_API_KEY and AI_MODEL (or OPEN_AI_APIKEY and OPEN_AI_MODEL).",
      });
    }

    const openai = createOpenAI({
      apiKey: aiConfig.apiKey,
      ...(aiConfig.baseURL ? { baseURL: aiConfig.baseURL } : {}),
    });
    const modelName = aiConfig.model;

    const result = streamText({
      model: openai(modelName),
      prompt,
      abortSignal: signal,
      runtimeContext: context.session
        ? {
            distinctId: context.session.userId,
            sessionId: resolveObservabilitySessionId(context.session.id),
            traceName: "cms_editor_content_generation",
          }
        : undefined,
      telemetry: {
        functionId: "cms_editor_content_generation",
        includeRuntimeContext: {
          distinctId: true,
          sessionId: true,
          traceName: true,
        },
        recordInputs: true,
        recordOutputs: true,
      },
    });

    return (async function* () {
      let completed = false;
      emitPostHogLog("CMS AI content generation started", {
        log_event: "cms_ai_content_generation",
        outcome: "started",
      });

      try {
        for await (const chunk of result.textStream) yield chunk;
        completed = true;
      } finally {
        emitPostHogLog("CMS AI content generation finished", {
          log_event: "cms_ai_content_generation",
          outcome: completed ? "completed" : "interrupted",
        });
        await flushAiObservability();
      }
    })();
  });

const transcribeSpeech = publicProcedure
  .input(
    type<{
      audio: string;
      contentType?: string;
      language?: string;
      prompt?: string;
      provider?: SpeechProvider;
      endpoint?: string;
      apiKey?: string;
      model?: string;
      temperature?: number;
    }>(),
  )
  .handler(async ({ input, context }) => {
    const { audio, contentType, language, prompt, provider, endpoint, apiKey, model, temperature } =
      input;
    if (!audio) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Audio data is required for transcription.",
      });
    }

    const binary = atob(audio);
    const audioBuffer = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      audioBuffer[i] = binary.charCodeAt(i);
    }
    if (audioBuffer.length === 0) {
      throw new ORPCError("BAD_REQUEST", {
        message: "Audio data is empty.",
      });
    }

    try {
      const result = await transcribeAudio(audioBuffer, {
        contentType,
        language,
        prompt,
        provider,
        endpoint,
        apiKey,
        model,
        temperature,
        observability: context.session
          ? {
              distinctId: context.session.userId,
              sessionId: resolveObservabilitySessionId(context.session.id),
              traceId: crypto.randomUUID(),
            }
          : undefined,
      });
      return result;
    } catch (err) {
      console.error(err);
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: "Audio transcription failed.",
      });
    }
  });

export const router = {
  ai: {
    generateContent,
  },
  speech: {
    transcribe: transcribeSpeech,
    isConfigured: os.handler(async () => {
      return isSpeechTranscriptionConfigured();
    }),
  },
  user: {
    getAvatar: authedProcedure.handler(async ({ context }) => {
      const avatarUrl = await getUserGitHubAvatar(context.session.userId);
      return { avatarUrl };
    }),
  },
  cms: cmsRouter,
};
