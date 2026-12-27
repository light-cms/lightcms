export interface ResolvedAiConfig {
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

export function resolveAiConfig(): ResolvedAiConfig | null {
  const apiKey = firstNonEmptyValue(process.env.OPEN_AI_APIKEY);
  const model = firstNonEmptyValue(process.env.OPEN_AI_MODEL);
  if (!apiKey || !model) {
    return null;
  }
  let baseURL = firstNonEmptyValue(process.env.OPEN_AI_ENDPOINT!);
  if (baseURL) {
    baseURL = baseURL.replace(/\/+$/, "");
  }

  return {
    apiKey,
    baseURL,
    model,
  };
}

export function isAiConfigured(): boolean {
  return resolveAiConfig() !== null;
}
