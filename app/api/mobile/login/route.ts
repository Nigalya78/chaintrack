export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { loginSchema } from "@/lib/validations"
import { signMobileToken } from "@/lib/mobile-auth"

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
    const user = await prisma.user.findUnique({
      where: { email },
      include: { business: true },
    })

    if (!user || !user.password) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    const valid = await bcrypt.compare(parsed.data.password, user.password)
    if (!valid) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
    }

    const token = signMobileToken({ userId: user.id, email: user.email })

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
