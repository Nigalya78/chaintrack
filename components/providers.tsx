"use client"

import { SessionProvider } from "next-auth/react"
import { WebLanguageProvider } from "@/lib/i18n"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <WebLanguageProvider>{children}</WebLanguageProvider>
    </SessionProvider>
  )
}
