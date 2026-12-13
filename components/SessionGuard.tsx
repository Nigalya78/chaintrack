"use client"

import { useEffect } from "react"
import { useSession } from "next-auth/react"

export function SessionGuard() {
  const { status } = useSession()
  useEffect(() => {
    if (status === "unauthenticated") window.location.href = "/login"
  }, [status])
  return null
}
