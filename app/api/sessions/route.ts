export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { getAuthSession } from "@/lib/mobile-auth"
import { revokeSessions } from "@/lib/security"

// Signed-in devices and recent login activity
export async function GET(request: Request) {
  try {
    const current = await getAuthSession(request)
    if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const [devices, activity] = await Promise.all([
      prisma.deviceSession.findMany({
        where: { userId: current.userId, revokedAt: null },
        orderBy: { lastSeenAt: "desc" },
        select: { id: true, device: true, lastSeenAt: true },
      }),
      prisma.loginActivity.findMany({
        where: { userId: current.userId },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, device: true, success: true, createdAt: true },
      }),
    ])

    return NextResponse.json({
      devices: devices
        .map((d) => ({ ...d, current: d.id === current.sessionId }))
        .sort((a, b) => Number(b.current) - Number(a.current)),
      activity,
    })
  } catch (error) {
    console.error("Sessions fetch error:", error)
    return NextResponse.json({ error: "Failed to fetch login activity" }, { status: 500 })
  }
}

// Log out of all devices, including this one
export async function DELETE(request: Request) {
  try {
    const current = await getAuthSession(request)
    if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    await revokeSessions(current.userId)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Logout all error:", error)
    return NextResponse.json({ error: "Failed to log out" }, { status: 500 })
  }
}
