import crypto from "crypto"
import { auth } from "./auth"
import { isSessionActive } from "./security"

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

export function signMobileToken(payload: { userId: string; email: string; sessionId: string }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const now = Math.floor(Date.now() / 1000)
  const body = base64UrlEncode(
    JSON.stringify({
      sub: payload.userId,
      email: payload.email,
      sid: payload.sessionId,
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

export function verifyMobileToken(token: string): { userId: string; email: string; sessionId: string } | null {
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
      sid?: string
      exp?: number
    }
    if (!decoded.sub || !decoded.sid || !decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return { userId: decoded.sub, email: decoded.email || "", sessionId: decoded.sid }
  } catch {
    return null
  }
}

// Who is calling, and from which device session. Null when signed out or logged out remotely.
export async function getAuthSession(request?: Request): Promise<{ userId: string; sessionId: string } | null> {
  if (request) {
    const authHeader = request.headers.get("authorization") || request.headers.get("Authorization")
    if (authHeader?.startsWith("Bearer ")) {
      const verified = verifyMobileToken(authHeader.slice(7).trim())
      if (verified && (await isSessionActive(verified.sessionId, verified.userId))) {
        return { userId: verified.userId, sessionId: verified.sessionId }
      }
    }
  }

  // The website's cookie is checked against its session inside auth()
  const session = await auth()
  const user = session?.user
  return user?.id && user.sessionId ? { userId: user.id, sessionId: user.sessionId } : null
}

export async function getAuthUserId(request?: Request): Promise<string | null> {
  return (await getAuthSession(request))?.userId ?? null
}
