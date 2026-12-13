import "next-auth"

declare module "next-auth" {
  interface User {
    sessionId?: string
  }
  interface Session {
    user: { id: string; sessionId?: string; name?: string | null; email?: string | null }
  }
}
