import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"
import { registerSchema } from "@/lib/validations"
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
    const businessName = parsed.data.businessName.trim()
    const ownerName = parsed.data.ownerName.trim()
    const phone = parsed.data.phone.trim()

    const existingUser = await prisma.user.findUnique({
      where: { email }
    })

    if (existingUser) {
      return NextResponse.json(
        { error: "Email already registered. Please login instead." },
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
            name: businessName,
            ownerName,
            phone,
            chainTypes: {
              create: DEFAULT_CHAIN_TYPES.map((t) => ({
                code: t.code,
                name: t.name,
                chainsPerKg: t.chainsPerKg,
              })),
            },
          }
        }
      },
      include: {
        business: true
      }
    })

    return NextResponse.json({
      success: true,
      userId: user.id,
      businessId: user.business?.id
    })
  } catch (error) {
    console.error("Registration error:", error)
    return NextResponse.json(
      { error: "Registration failed" },
      { status: 500 }
    )
  }
}
