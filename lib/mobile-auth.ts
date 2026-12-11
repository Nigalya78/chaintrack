import crypto from "crypto"
import { auth } from "./auth"

const TOKEN_TTL_SECONDS = 365 * 24 * 60 * 60 // 1 year

function getSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET or AUTH_SECRET is required")
  }
  return secret
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "")
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (input.length % 4)) % 4)
  return Buffer.from(padded, "base64").toString("utf8")
}

export function signMobileToken(payload: { userId: string; email: string }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const now = Math.floor(Date.now() / 1000)
  const body = base64UrlEncode(
    JSON.stringify({
      sub: payload.userId,
      email: payload.email,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  )
  const signature = crypto
    .createHmac("sha256", getSecret())
    .update(`${header}.${body}`)
    .digest()
  return `${header}.${body}.${base64UrlEncode(signature)}`
}

export function verifyMobileToken(token: string): { userId: string; email: string } | null {
  try {
    const parts = token.split(".")
    if (parts.length !== 3) return null
    const [header, body, sig] = parts
    const expectedSig = base64UrlEncode(
      crypto.createHmac("sha256", getSecret()).update(`${header}.${body}`).digest()
    )

    const sigBuf = Buffer.from(sig)
    const expBuf = Buffer.from(expectedSig)
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null
    }

    const decoded = JSON.parse(base64UrlDecode(body)) as {
      sub?: string
      email?: string
      exp?: number
    }
    if (!decoded.sub || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return { userId: decoded.sub, email: decoded.email || "" }
  } catch {
    return null
  }
}

export async function getAuthUserId(request?: Request): Promise<string | null> {
  if (request) {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization")
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim()
      const verified = verifyMobileToken(token)
      if (verified?.userId) return verified.userId
    }
  }

  const session = await auth()
  return session?.user?.id ?? null
}
