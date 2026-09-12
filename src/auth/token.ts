import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

/** Gera um token aleatório url-safe (base64url) de N bytes de entropia. */
export function gerarToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** SHA-256 do token, em hex. É isto que persistimos — nunca o token em claro. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Compara dois hashes hex em tempo constante. */
export function compararHash(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
