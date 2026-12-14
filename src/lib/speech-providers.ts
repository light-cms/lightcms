/**
 * Single source of truth for speech transcription provider ids.
 *
 * Ordered so that AssemblyAI is the 3rd provider: Wit.ai, Deepgram,
 * AssemblyAI, then the generic OpenAI-compatible endpoint.
 */
export const SPEECH_PROVIDERS = {
  wit: "wit",
  deepgram: "deepgram",
  assemblyai: "assemblyai",
  openaiCompatible: "openai-compatible",
} as const;

export type SpeechProvider = (typeof SPEECH_PROVIDERS)[keyof typeof SPEECH_PROVIDERS];
