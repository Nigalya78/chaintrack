import NextAuth, { CredentialsSignin } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "./prisma"
import { authConfig } from "./auth.config"
import {
  clearAttempts,
  isSessionActive,
  noteFailure,
  recordFailedLogin,
  revokeSessions,
  startSession,
  takeAttempt,
} from "./security"

class LockedError extends CredentialsSignin {
  code = "locked"
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    // Runs on the server with the database (middleware uses authConfig alone).
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.sid = user.sessionId
        return token
      }
      if (!token.sid || !token.id) return null
      return (await isSessionActive(token.sid as string, token.id as string)) ? token : null
    },
  },
  events: {
    async signOut(message) {
      const token = "token" in message ? message.token : null
      if (token?.id && token.sid) await revokeSessions(token.id as string, token.sid as string)
    },
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const email = typeof credentials?.email === "string"
          ? credentials.email.trim().toLowerCase()
          : ""
        const password = typeof credentials?.password === "string"
          ? credentials.password
          : ""

        if (!email || !password) {
          return null
        }

        if (!(await takeAttempt("login", email))) throw new LockedError()

        const user = await prisma.user.findUnique({
          where: { email },
          include: { business: true },
        })

        const isPasswordValid = !!user?.password && (await bcrypt.compare(password, user.password))
        if (!user || !isPasswordValid) {
          if (user) await recordFailedLogin(user.id, request)
          if (await noteFailure("login", email)) throw new LockedError()
          return null
        }

        await clearAttempts("login", email)

        return {
          id: user.id,
          email: user.email,
          name: user.business?.ownerName || "",
          sessionId: await startSession(user.id, request),
        }
      },
    }),
  ],
})
