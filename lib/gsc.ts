import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "indexingo_gsc";
const STATE_COOKIE = "indexingo_gsc_state";

function secret() {
  const value = process.env.INDEXINGO_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("INDEXINGO_SESSION_SECRET must be set to a random value of at least 32 characters.");
  return value;
}

function encryptionKey() {
  return createHash("sha256").update(secret()).digest();
}

export function makeOAuthState() {
  const nonce = randomBytes(24).toString("hex");
  const signature = createHmac("sha256", secret()).update(nonce).digest("hex");
  return { nonce, cookieValue: nonce + "." + signature };
}

export function verifyOAuthState(queryState: string, cookieValue: string | undefined) {
  if (!cookieValue) return false;
  const [nonce, signature] = cookieValue.split(".");
  if (!nonce || !signature || queryState !== nonce) return false;
  const expected = createHmac("sha256", secret()).update(nonce).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(signature, "hex"); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function encryptRefreshToken(token: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function decryptRefreshToken(value: string) {
  const data = Buffer.from(value, "base64url");
  if (data.length < 29) throw new Error("Invalid Google connection session.");
  const iv = data.subarray(0, 12);
  const tag = data.subarray(12, 28);
  const encrypted = data.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}

export async function getRefreshToken() {
  const jar = await cookies();
  const value = jar.get(COOKIE_NAME)?.value;
  return value ? decryptRefreshToken(value) : null;
}

export async function getGoogleAccessToken() {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) throw new Error("Google Search Console is not connected.");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth environment variables are missing.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    }),
    cache: "no-store"
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || "Unable to refresh Google access token.");
  return data.access_token as string;
}

export async function googleApi(path: string, init: RequestInit = {}) {
  const token = await getGoogleAccessToken();
  const apiHost = path.startsWith("/v1/urlInspection/") ? "https://searchconsole.googleapis.com" : "https://www.googleapis.com";
  const response = await fetch(apiHost + path, {
    ...init,
    headers: { ...(init.headers || {}), Authorization: "Bearer " + token, "Content-Type": "application/json" },
    cache: "no-store"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.error_description || "Google Search Console API request failed.";
    throw new Error(message);
  }
  return data;
}

export async function getSearchConsoleSites() {
  const data = await googleApi("/webmasters/v3/sites");
  return (data.siteEntry || []) as Array<{ siteUrl: string; permissionLevel: string }>;
}

export const gscCookieName = COOKIE_NAME;
export const gscStateCookieName = STATE_COOKIE;
