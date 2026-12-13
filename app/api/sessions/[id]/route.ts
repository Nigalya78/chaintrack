export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import { getAuthSession } from "@/lib/mobile-auth"
import { revokeSessions } from "@/lib/security"

// Log out one device
export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const current = await getAuthSession(request)
    if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    await revokeSessions(current.userId, params.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Device logout error:", error)
    return NextResponse.json({ error: "Failed to log out device" }, { status: 500 })
  }
}
