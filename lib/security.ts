import { prisma } from "./prisma"

const MAX_TRIES = 5
const LOCK_MINUTES = 15
const SEEN_EVERY_MS = 10 * 60 * 1000

export const LOCKED_MESSAGE = `Too many wrong tries. Try again after ${LOCK_MINUTES} minutes.`

type Action = "login" | "reset"

const throttleKey = (action: Action, email: string) => `${action}:${email}`

async function lock(key: string) {
  await prisma.authThrottle.update({
    where: { key },
    data: { lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) },
  })
}

// Call before checking a password. The try is counted first, so parallel guesses can't slip past.
export async function takeAttempt(action: Action, email: string): Promise<boolean> {
  const key = throttleKey(action, email)
  const current = await prisma.authThrottle.findUnique({ where: { key } })
  if (current?.lockedUntil) {
    if (current.lockedUntil > new Date()) return false
    await prisma.authThrottle.deleteMany({ where: { key } })
  }
  const row = await prisma.authThrottle.upsert({
    where: { key },
    create: { key, failures: 1 },
    update: { failures: { increment: 1 } },
  })
  if (row.failures > MAX_TRIES) {
    await lock(key)
    return false
  }
  return true
}

// Call after a wrong try. Returns true when this one locked the account.
export async function noteFailure(action: Action, email: string): Promise<boolean> {
  const key = throttleKey(action, email)
  const row = await prisma.authThrottle.findUnique({ where: { key } })
  if (!row || row.failures < MAX_TRIES) return false
  await lock(key)
  return true
}

export async function clearAttempts(action: Action, email: string) {
  await prisma.authThrottle.deleteMany({ where: { key: throttleKey(action, email) } })
}

// A short readable name such as "Chrome on Windows". The app sends its own in X-Device.
export function describeDevice(request?: Request): string {
  const fromApp = request?.headers.get("x-device")?.trim()
  if (fromApp) return fromApp.slice(0, 80)

  const ua = request?.headers.get("user-agent") || ""
  const browser = /Edg/.test(ua) ? "Edge"
    : /OPR/.test(ua) ? "Opera"
    : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome"
    : /Safari/.test(ua) ? "Safari"
    : ""
  const os = /Android/.test(ua) ? "Android"
    : /iPhone|iPad/.test(ua) ? "iPhone"
    : /Windows/.test(ua) ? "Windows"
    : /Mac OS/.test(ua) ? "Mac"
    : /Linux/.test(ua) ? "Linux"
    : ""
  if (browser && os) return `${browser} on ${os}`
  if (/okhttp/.test(ua)) return "ForgeOS app"
  return browser || os || "Unknown device"
}

// Records a successful login and opens a session for this device.
export async function startSession(userId: string, request?: Request): Promise<string> {
  const device = describeDevice(request)
  const [session] = await prisma.$transaction([
    prisma.deviceSession.create({ data: { userId, device } }),
    prisma.loginActivity.create({ data: { userId, device, success: true } }),
  ])
  return session.id
}

export async function recordFailedLogin(userId: string, request?: Request) {
  await prisma.loginActivity.create({ data: { userId, device: describeDevice(request), success: false } })
}

export async function isSessionActive(sessionId: string, userId: string): Promise<boolean> {
  const session = await prisma.deviceSession.findFirst({ where: { id: sessionId, userId, revokedAt: null } })
  if (!session) return false
  if (Date.now() - session.lastSeenAt.getTime() > SEEN_EVERY_MS) {
    await prisma.deviceSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } })
  }
  return true
}

export async function revokeSessions(userId: string, sessionId?: string) {
  await prisma.deviceSession.updateMany({
    where: { userId, revokedAt: null, ...(sessionId ? { id: sessionId } : {}) },
    data: { revokedAt: new Date() },
  })
}
