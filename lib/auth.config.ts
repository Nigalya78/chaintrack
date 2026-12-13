import type { NextAuthConfig } from "next-auth"

export const authConfig: NextAuthConfig = {
  providers: [],
  session: {
    strategy: "jwt",
    maxAge: 365 * 24 * 60 * 60, // 1 year — effectively "stay logged in until logout"
    updateAge: 24 * 60 * 60,    // refresh the token once per day on activity
  },
  // Explicitly set cookie maxAge so the cookie is PERSISTENT (survives browser close).
  // Without this, NextAuth issues a session cookie with no expiry, which browsers
  // delete when the window is closed — causing the "logout on close" symptom.
  cookies: {
    sessionToken: {
      name: "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 365 * 24 * 60 * 60, // must match session.maxAge
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async authorized({ auth: session, request }) {
      const { pathname } = request.nextUrl
      const isLoggedIn = !!session?.user

      // Public pages — always allow
      const publicPages = ["/login", "/register", "/forgot-password"]
      if (publicPages.some((p) => pathname.startsWith(p))) {
        // If already logged in, bounce away from login/register to dashboard
        if (isLoggedIn && (pathname.startsWith("/login") || pathname.startsWith("/register"))) {
          return Response.redirect(new URL("/dashboard", request.nextUrl))
        }
        return true
      }

      // Everything else requires a session
      if (!isLoggedIn) {
        return false // NextAuth will redirect to the signIn page (/login)
      }

      return true
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.sid = user.sessionId
      }
      return token
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string
        session.user.sessionId = token.sid as string
      }
      return session
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
  trustHost: true,
}
