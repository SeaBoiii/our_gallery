import type { Env } from '../env'
import { HttpError } from '../lib/http'
import { base64url, fromBase64url, hmac, textEncoder } from './hash'

/**
 * A short-lived proof that this browser session opened the photo booth. It is signed with a
 * key derived from RATE_LIMIT_SECRET (so no new secret is needed) and bound to the session,
 * so it cannot be reused from another browser. It does not prove what the pixels are; the
 * exact print size, read from the file itself, and moderation do that work.
 */
export const BOOTH_TOKEN_TTL_MS = 3 * 60 * 60 * 1000
const SERIAL_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

type BoothTokenPayload = { v: 1; sid: string; exp: number; serial: string }

async function signingKey(env: Env) {
  return base64url(await hmac(env.RATE_LIMIT_SECRET || env.ADMIN_SESSION_SECRET, 'booth-token/v1'))
}

export function newSerial() {
  return `AN-${Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => SERIAL_ALPHABET[byte % SERIAL_ALPHABET.length]).join('')}`
}

export async function signBoothToken(env: Env, sessionHash: string, now = Date.now()) {
  const payload: BoothTokenPayload = { v: 1, sid: sessionHash, exp: now + BOOTH_TOKEN_TTL_MS, serial: newSerial() }
  const body = base64url(textEncoder.encode(JSON.stringify(payload)))
  const signature = base64url(await hmac(await signingKey(env), body))
  return { token: `${body}.${signature}`, serial: payload.serial, expiresAt: new Date(payload.exp).toISOString() }
}

function timingSafeEqual(left: string, right: string) {
  if (left.length !== right.length) return false
  let difference = 0
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  return difference === 0
}

/** Returns the token's serial, or throws BOOTH_TOKEN_INVALID / BOOTH_TOKEN_EXPIRED. */
export async function verifyBoothToken(env: Env, token: unknown, sessionHash: string, now = Date.now()) {
  const invalid = () => new HttpError(403, 'BOOTH_TOKEN_INVALID', 'Please reopen the photo booth and send your print again.')
  if (typeof token !== 'string' || token.length > 600 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw invalid()
  const [body, signature] = token.split('.')
  const expected = base64url(await hmac(await signingKey(env), body))
  if (!timingSafeEqual(signature, expected)) throw invalid()
  let payload: BoothTokenPayload
  try { payload = JSON.parse(new TextDecoder().decode(fromBase64url(body))) as BoothTokenPayload } catch { throw invalid() }
  if (payload.v !== 1 || payload.sid !== sessionHash || typeof payload.serial !== 'string') throw invalid()
  if (!Number.isFinite(payload.exp) || payload.exp < now) throw new HttpError(403, 'BOOTH_TOKEN_EXPIRED', 'Your booth session timed out. Please send your print again.', true)
  return payload.serial
}
