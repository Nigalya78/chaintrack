"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { PasswordInput } from "@/components/ui/PasswordInput"
import { loginSchema, type LoginInput } from "@/lib/validations"
import { useWebLanguage, WebLanguageToggle } from "@/lib/i18n"

export default function LoginPage() {
  const { t } = useWebLanguage()
  const [formData, setFormData] = useState<LoginInput>({ email: "", password: "" })
  const [errors, setErrors] = useState<Partial<Record<keyof LoginInput, string>>>({})
  const [globalError, setGlobalError] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target
    setFormData(p => ({ ...p, [name]: value }))
    setErrors(p => ({ ...p, [name]: "" }))
    setGlobalError("")
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsLoading(true)
    setErrors({})
    setGlobalError("")
    try {
      const parsed = loginSchema.safeParse(formData)
      if (!parsed.success) {
        const fieldErrors: Partial<Record<keyof LoginInput, string>> = {}
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof LoginInput
          if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
        }
        setErrors(fieldErrors)
        setIsLoading(false)
        return
      }

      const result = await signIn("credentials", {
        email: parsed.data.email.trim().toLowerCase(),
        password: parsed.data.password,
        redirect: false,
      })
      if (result?.error || !result?.ok) {
        setGlobalError(t(result?.code === "locked" ? "tooManyTries" : "invalidCreds"))
        setIsLoading(false)
        return
      }
      localStorage.removeItem("businessName")
      window.location.href = "/dashboard"
    } catch (err) {
      console.error("Login error:", err)
      setGlobalError(t("invalidCreds"))
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[hsl(var(--background))] px-4 py-8">
      <div className="w-full max-w-sm space-y-6">

        <div className="flex justify-end">
          <WebLanguageToggle compact />
        </div>

        {/* Brand heading */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-[hsl(214,32%,17%)]">
            Chain<span className="text-[#C9922A]">Track</span>
          </h1>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-border shadow-[var(--shadow-lg)] overflow-hidden">
          <div className="px-5 pt-4 pb-3.5 bg-[hsl(214,32%,17%)]">
            <h2 className="text-[15px] font-semibold text-white">{t("signInHeading")}</h2>
          </div>

          <div className="px-5 py-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              {globalError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">
                  {globalError}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium" htmlFor="email">{t("emailLabel")}</label>
                <Input id="email" type="email" name="email" value={formData.email}
                  onChange={handleChange} disabled={isLoading} placeholder="you@example.com" autoComplete="email" />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium" htmlFor="password">{t("passwordLabel")}</label>
                  <Link href="/forgot-password" className="text-xs text-[#C9922A] hover:underline underline-offset-2">
                    {t("forgotPassword")}
                  </Link>
                </div>
                <PasswordInput id="password" name="password" value={formData.password}
                  onChange={handleChange} disabled={isLoading} placeholder="••••••••" autoComplete="current-password" />
                {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
              </div>

              <Button type="submit" variant="gold" className="w-full" disabled={isLoading}>
                {isLoading ? t("signingIn") : t("signInBtn")}
              </Button>
            </form>
          </div>
        </div>

        <p className="text-center text-sm text-[hsl(214,18%,46%)]">
          {t("noAccount")}{" "}
          <Link href="/register" className="font-semibold text-[hsl(214,32%,17%)] hover:underline underline-offset-2">
            {t("createOne")}
          </Link>
        </p>
      </div>
    </div>
  )
}
