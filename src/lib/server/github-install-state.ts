const STATE_SEPARATOR = ".";
const NONCE_BYTE_LENGTH = 32;

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder("utf-8", { fatal: true });

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(encoded: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return null;

  const base64 = encoded.replaceAll("-", "+").replaceAll("_", "/");
  const paddingLength = (4 - (base64.length % 4)) % 4;
  const padded = base64.padEnd(base64.length + paddingLength, "=");

  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;

  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    textEncoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage],
  );
}

export async function createGitHubInstallState(userId: string, secret: string): Promise<string> {
  if (!secret) {
    throw new Error("GitHub webhook secret is required to create install state.");
  }

  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(NONCE_BYTE_LENGTH)));
  const encodedUserId = toBase64Url(textEncoder.encode(userId));
  const payload = `${nonce}${STATE_SEPARATOR}${encodedUserId}`;

  const key = await importHmacKey(secret, "sign");
  const signatureBytes = await crypto.subtle.sign("HMAC", key, textEncoder.encode(payload));
  const signature = toBase64Url(new Uint8Array(signatureBytes));

  return `${payload}${STATE_SEPARATOR}${signature}`;
}

export async function verifyGitHubInstallState(
  expectedState: string,
  receivedState: string,
  userId: string,
  secret: string,
): Promise<boolean> {
  if (!expectedState || !receivedState || !userId || !secret) return false;
  if (!constantTimeEqual(expectedState, receivedState)) return false;

  const parts = expectedState.split(STATE_SEPARATOR);
  if (parts.length !== 3) return false;

  const [nonce, encodedUserId, signature] = parts;
  if (!nonce || !encodedUserId || !signature) return false;

  const userIdBytes = fromBase64Url(encodedUserId);
  if (userIdBytes === null) return false;

  let stateUserId: string;
  try {
    stateUserId = textDecoder.decode(userIdBytes);
  } catch {
    return false;
  }
  if (stateUserId !== userId) return false;

  const signatureBytes = fromBase64Url(signature);
  if (signatureBytes === null) return false;

  const key = await importHmacKey(secret, "verify");
  const payload = `${nonce}${STATE_SEPARATOR}${encodedUserId}`;
  return crypto.subtle.verify("HMAC", key, signatureBytes, textEncoder.encode(payload));
}
