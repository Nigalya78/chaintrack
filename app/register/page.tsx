"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import Link from "next/link"
import { Button } from "@/components/ui/Button"
import { Input } from "@/components/ui/Input"
import { PasswordInput } from "@/components/ui/PasswordInput"
import { registerSchema, type RegisterInput } from "@/lib/validations"
import { useWebLanguage, WebLanguageToggle } from "@/lib/i18n"

export default function RegisterPage() {
  const { t } = useWebLanguage()
  const [formData, setFormData] = useState<RegisterInput>({
    businessName: "", ownerName: "", email: "", phone: "", password: "", confirmPassword: "",
  })
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterInput, string>>>({})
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
      const parsed = registerSchema.safeParse(formData)
      if (!parsed.success) {
        const fieldErrors: Partial<Record<keyof RegisterInput, string>> = {}
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof RegisterInput
          if (field && !fieldErrors[field]) fieldErrors[field] = issue.message
        }
        setErrors(fieldErrors)
        setIsLoading(false)
        return
      }

      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      })

      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setGlobalError(data?.error || t("regFailed"))
        setIsLoading(false)
        return
      }

      // Sign in immediately so the user has an authenticated session for /setup
      const signInResult = await signIn("credentials", {
        email: parsed.data.email.trim().toLowerCase(),
        password: parsed.data.password,
        redirect: false,
      })

      localStorage.setItem("fromRegistration", "true")
      if (signInResult?.ok && !signInResult?.error) {
        window.location.href = "/setup"
      } else {
        window.location.href = "/login"
      }
    } catch (error) {
      setGlobalError(error instanceof Error ? error.message : t("regFailed"))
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
            <h2 className="text-[15px] font-semibold text-white">{t("createAccountHeading")}</h2>
            <p className="text-[11px] text-[hsl(214,15%,60%)] mt-0.5">{t("brandSub")}</p>
          </div>

          <div className="px-5 py-5">
            <form onSubmit={handleSubmit} className="space-y-3">
              {globalError && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2.5 text-sm text-red-700">{globalError}</div>
              )}

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("businessNameLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <Input type="text" name="businessName" value={formData.businessName} onChange={handleChange} disabled={isLoading} placeholder={t("businessNameLabel")} autoComplete="organization" />
                {errors.businessName && <p className="text-xs text-destructive">{errors.businessName}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("ownerNameLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <Input type="text" name="ownerName" value={formData.ownerName} onChange={handleChange} disabled={isLoading} placeholder={t("ownerNameLabel")} autoComplete="name" />
                {errors.ownerName && <p className="text-xs text-destructive">{errors.ownerName}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">{t("emailLabel")}<span className="text-destructive ml-0.5">*</span></label>
                  <Input type="email" name="email" value={formData.email} onChange={handleChange} disabled={isLoading} placeholder="you@example.com" autoComplete="email" />
                  {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                </div>
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">{t("phoneLabel")}<span className="text-destructive ml-0.5">*</span></label>
                  <Input type="tel" name="phone" value={formData.phone} onChange={handleChange} disabled={isLoading} placeholder="+91 98765 43210" autoComplete="tel" />
                  {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("passwordLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <PasswordInput name="password" value={formData.password} onChange={handleChange} disabled={isLoading} placeholder="Min. 8 characters" autoComplete="new-password" />
                {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium">{t("confirmPasswordLabel")}<span className="text-destructive ml-0.5">*</span></label>
                <PasswordInput name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} disabled={isLoading} placeholder="••••••••" autoComplete="new-password" />
                {errors.confirmPassword && <p className="text-xs text-destructive">{errors.confirmPassword}</p>}
              </div>

              <Button type="submit" variant="gold" className="w-full !mt-4" disabled={isLoading}>
                {isLoading ? t("creatingAccount") : t("createAccountBtn")}
              </Button>
            </form>
          </div>
        </div>

        <p className="text-center text-sm text-[hsl(214,18%,46%)]">
          {t("alreadyAccount")}{" "}
          <Link href="/login" className="font-semibold text-[hsl(214,32%,17%)] hover:underline underline-offset-2">
            {t("signInBtn")}
          </Link>
        </p>
      </div>
    </div>
  )
}
