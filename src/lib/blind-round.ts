import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

function sign(key: string, values: string[]) {
  return createHmac("sha256", key).update(JSON.stringify(values)).digest();
}

export function issueRound(
  key: string,
  user: string,
  topic: string,
  target: string,
) {
  const nonce = randomUUID();
  const expiry = String(Date.now() + 15 * 60_000);
  const signature = sign(key, [user, topic, target, nonce, expiry]);
  return [nonce, expiry, signature.toString("base64url")].join(".");
}

export function verifyRound(
  key: string,
  user: string,
  topic: string,
  choice: string,
  token: string,
) {
  const [nonce, expiry, signature, extra] = token.split(".");
  if (
    !nonce ||
    !signature ||
    extra !== undefined ||
    !(Number(expiry) > Date.now())
  )
    return null;
  const expected = sign(key, [user, topic, choice, nonce, expiry]);
  const actual = Buffer.from(signature, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected)
    ? "blind-" + nonce
    : null;
}
