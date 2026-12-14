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
  const apiKey = firstNonEmptyValue(process.env.AI_API_KEY, process.env.OPEN_AI_APIKEY);
  if (!apiKey) {
    return null;
  }

  const model = firstNonEmptyValue(process.env.AI_MODEL, process.env.OPEN_AI_MODEL);
  if (!model) {
    return null;
  }

  let baseURL = firstNonEmptyValue(process.env.AI_ENDPOINT, process.env.OPEN_AI_ENDPOINT);
  if (baseURL) {
    baseURL = baseURL.replace(/\/+$/, "");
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

export function isAiConfigured(): boolean {
  return resolveAiConfig() !== null;
}
