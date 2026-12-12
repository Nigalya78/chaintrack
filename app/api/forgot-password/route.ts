import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import bcrypt from "bcryptjs"

const digits = (v: unknown) => (typeof v === "string" ? v.replace(/\D/g, "") : "")

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : ""
    const phone = digits(body?.phone).slice(-10)

    if (!email || !newPassword || phone.length < 10) {
      return NextResponse.json({ error: "Email, registered phone number and new password are required" }, { status: 400 })
    }

    if (newPassword.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 })
    }

    // Anyone who knows an email must NOT be able to take over the account, so the
    // registered business phone number must match as well.
    const user = await prisma.user.findUnique({ where: { email }, include: { business: true } })
    const registeredPhone = digits(user?.business?.phone).slice(-10)

    if (!user || !registeredPhone || registeredPhone !== phone) {
      return NextResponse.json(
        { error: "Email and registered phone number do not match our records" },
        { status: 400 }
      )
    }

    const hashed = await bcrypt.hash(newPassword, 12)

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Password reset error:", error)
    return NextResponse.json({ error: "Failed to reset password" }, { status: 500 })
  }
}
