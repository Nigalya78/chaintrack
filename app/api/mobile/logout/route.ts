export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { getAuthSession } from "@/lib/mobile-auth"
import { revokeSessions } from "@/lib/security"

export async function POST(request: Request) {
  try {
    const current = await getAuthSession(request)
    if (current) await revokeSessions(current.userId, current.sessionId)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Logout error:", error)
    return NextResponse.json({ error: "Logout failed" }, { status: 500 })
  }
}
