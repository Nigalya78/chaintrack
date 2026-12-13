export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { loginSchema } from "@/lib/validations"
import { signMobileToken } from "@/lib/mobile-auth"
import { clearAttempts, LOCKED_MESSAGE, noteFailure, recordFailedLogin, startSession, takeAttempt } from "@/lib/security"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = loginSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email or password" },
        { status: 400 }
      )
    }

    const email = parsed.data.email.trim().toLowerCase()
    if (!(await takeAttempt("login", email))) {
      return NextResponse.json({ error: LOCKED_MESSAGE }, { status: 429 })
    }

    const user = await prisma.user.findUnique({
      where: { email },
      include: { business: true },
    })

    const valid = !!user?.password && (await bcrypt.compare(parsed.data.password, user.password))
    if (!user || !valid) {
      if (user) await recordFailedLogin(user.id, request)
      if (await noteFailure("login", email)) {
        return NextResponse.json({ error: LOCKED_MESSAGE }, { status: 429 })
      }
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    await clearAttempts("login", email)
    const sessionId = await startSession(user.id, request)
    const token = signMobileToken({ userId: user.id, email: user.email, sessionId })

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.business?.ownerName || "",
      },
      business: user.business
        ? {
            id: user.business.id,
            name: user.business.name,
            ownerName: user.business.ownerName,
            setupCompleted: user.business.setupCompleted,
          }
        : null,
    })
  } catch (error) {
    console.error("Mobile login error:", error)
    return NextResponse.json({ error: "Login failed" }, { status: 500 })
  }
}
