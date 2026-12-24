export function sanitizeCollectionName(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "").toLowerCase();
}

export function resolveCollectionPath(name: string): string {
  const clean = sanitizeCollectionName(name);
  if (!clean) {
    throw new Error(`Invalid collection name: ${name}`);
  }
  return clean;
}

export function isValidCollectionName(name: string): boolean {
  return sanitizeCollectionName(name) === name.toLowerCase() && name.length > 0;
}

export function assertCollectionName(name: string): string {
  const clean = sanitizeCollectionName(name);
  if (!clean) {
    throw new Error("Collection name must contain alphanumeric characters.");
  }
  return clean;
}
