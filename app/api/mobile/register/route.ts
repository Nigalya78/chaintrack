export const dynamic = "force-dynamic"

import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"
import { registerSchema } from "@/lib/validations"
import { signMobileToken } from "@/lib/mobile-auth"
import { startSession } from "@/lib/security"
import { DEFAULT_CHAIN_TYPES } from "@/lib/chain-types"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = registerSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      )
    }

    const email = parsed.data.email.trim().toLowerCase()
    const existing = await prisma.user.findUnique({ where: { email } })

    if (existing) {
      return NextResponse.json(
        { error: "Email already registered. Please sign in instead." },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(parsed.data.password, 10)

    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        business: {
          create: {
            name: parsed.data.businessName.trim(),
            ownerName: parsed.data.ownerName.trim(),
            phone: parsed.data.phone.trim(),
            chainTypes: {
              create: DEFAULT_CHAIN_TYPES.map((t) => ({
                code: t.code,
                name: t.name,
                chainsPerKg: t.chainsPerKg,
              })),
            },
          },
        },
      },
      include: { business: true },
    })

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
    console.error("Mobile register error:", error)
    return NextResponse.json({ error: "Registration failed" }, { status: 500 })
  }
}
