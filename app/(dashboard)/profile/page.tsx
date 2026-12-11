"use client"

import { useEffect, useState } from "react"
import { signOut, useSession } from "next-auth/react"
import { Card } from "@/components/ui/Card"
import { Button } from "@/components/ui/Button"
import { Dialog } from "@/components/ui/Dialog"
import { Input } from "@/components/ui/Input"
import { useWebLanguage, WebLanguageToggle } from "@/lib/i18n"
import {
  AlertCircle,
  ArrowRight,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Upload,
} from "lucide-react"

type Business = {
  name: string
  ownerName: string
  phone: string
  logo: string | null
  address: string | null
  setupCompleted: boolean
}
type Profile = { email: string; business: Business | null }

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 py-3 border-b border-border/50 last:border-0">
      <div className="shrink-0 p-2 rounded-lg bg-[hsl(38,22%,94%)] border border-border text-[hsl(214,32%,17%)] mt-0.5">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] text-[hsl(var(--foreground-muted))] font-semibold uppercase tracking-wide">
          {label}
        </p>
        <p className="text-sm font-medium text-foreground mt-0.5 break-words">{value}</p>
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { data: session } = useSession()
  const { t } = useWebLanguage()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)
  const [ef, setEf] = useState({
    name: "",
    ownerName: "",
    phone: "",
    logo: "",
    address: "",
  })

  useEffect(() => {
    if (session?.user) load()
  }, [session])

  async function load() {
    const res = await fetch("/api/profile")
    if (res.ok) {
      const d: Profile = await res.json()
      setProfile(d)
      if (d.business) {
        setEf({
          name: d.business.name,
          ownerName: d.business.ownerName,
          phone: d.business.phone || "",
          logo: d.business.logo || "",
          address: d.business.address || "",
        })
      }
    }
    setLoading(false)
  }

  function openEditDialog() {
    setError("")
    if (profile?.business) {
      setEf({
        name: profile.business.name,
        ownerName: profile.business.ownerName,
        phone: profile.business.phone || "",
        logo: profile.business.logo || "",
        address: profile.business.address || "",
      })
    }
    setEditing(true)
  }

  function closeEditDialog() {
    if (saving || uploading) return
    setError("")
    setEditing(false)
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError("")
    setSaving(true)
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ business: ef }),
      })
      const d = await res.json().catch(() => null)
      if (!res.ok) {
        setError(d?.error || "Failed to update profile")
      } else {
        setProfile((p) => (p ? { ...p, business: d.business } : p))
        if (d.business?.name) localStorage.setItem("businessName", d.business.name)
        setEditing(false)
      }
    } catch {
      setError("Failed to update profile")
    } finally {
      setSaving(false)
    }
  }

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError("")
    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch("/api/upload", { method: "POST", body: form })
      const d = await res.json().catch(() => null)
      if (!res.ok) setError(d?.error || "Failed to upload image")
      else setEf((p) => ({ ...p, logo: d.url }))
    } catch {
      setError("Failed to upload image")
    } finally {
      setUploading(false)
    }
  }

  async function handleSignOut() {
    localStorage.removeItem("businessName")
    try {
      await signOut({ callbackUrl: "/login" })
    } catch {
      window.location.href = "/login"
    }
  }

  if (loading) {
    return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))] animate-pulse">{t("loading")}</div>
  }
  if (!profile) {
    return <div className="p-6 text-sm text-[hsl(var(--foreground-muted))]">Failed to load profile.</div>
  }

  const business = profile.business
  const businessInitial = (business?.name || profile.email || "B").trim().charAt(0).toUpperCase()

  return (
    <div className="space-y-4 max-w-2xl">
      {/* Show Setup Pending box at top ONLY when setup is pending */}
      {(!business || !business.setupCompleted) && (
        <div className="rounded-xl border border-[hsl(38,65%,78%)] bg-[hsl(38,80%,96%)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="shrink-0 p-2 rounded-lg bg-white border border-[hsl(38,65%,78%)] text-[#C9922A]">
              <AlertCircle className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-[hsl(214,32%,17%)]">{t("setupPendingBannerTitle")}</p>
              <p className="text-xs text-[hsl(var(--foreground-muted))] mt-0.5">{t("setupPendingSub")}</p>
            </div>
          </div>
          <Button
            variant="gold"
            size="sm"
            onClick={() => {
              localStorage.setItem("fromRegistration", "false")
              localStorage.setItem("previousPage", "/profile")
              window.location.href = "/setup"
            }}
          >
            {t("completeSetup")}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Business Details with nearby Edit option */}
      <Card
        title={t("businessDetailsTitle")}
        subtitle={t("businessDetailsSub")}
        action={
          business ? (
            <Button variant="gold" size="sm" onClick={openEditDialog}>
              <Pencil className="h-3.5 w-3.5" />
              {t("edit")}
            </Button>
          ) : undefined
        }
      >
        <div className="flex items-center gap-3 pb-3.5 mb-1 border-b border-border/60">
          {business?.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={business.logo}
              alt={business.name}
              className="h-13 w-13 rounded-xl object-cover border-2 border-[#C9922A] bg-white shrink-0"
            />
          ) : (
            <div className="h-12 w-12 rounded-xl bg-[hsl(214,32%,17%)] text-[#C9922A] font-extrabold text-xl flex items-center justify-center shrink-0">
              {businessInitial}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-base font-bold text-[hsl(214,32%,17%)] truncate">
              {business?.name || t("notSet")}
            </p>
            <p className="text-xs font-medium text-[hsl(var(--foreground-muted))] truncate">
              {t("ownerPrefix")}: {business?.ownerName || "-"}
            </p>
          </div>
        </div>

        <InfoRow
          icon={<Phone className="h-3.5 w-3.5" />}
          label={t("phoneLabel")}
          value={business?.phone || t("notSet")}
        />
        <InfoRow
          icon={<MapPin className="h-3.5 w-3.5" />}
          label={t("addressLabel")}
          value={business?.address || t("notSet")}
        />
        <InfoRow
          icon={<Mail className="h-3.5 w-3.5" />}
          label={t("accountEmailLabel")}
          value={profile.email}
        />
      </Card>

      {/* App Language */}
      <Card title={t("languageTitle")} subtitle={t("languageSubtitle")}>
        <WebLanguageToggle />
      </Card>

      {/* Sign Out */}
      <div>
        <Button
          variant="danger"
          className="w-full"
          onClick={() => setShowSignOutConfirm(true)}
        >
          <LogOut className="h-4 w-4" />
          {t("signOut")}
        </Button>
      </div>

      {/* Branded Edit Business Dialog */}
      <Dialog
        open={editing}
        onClose={closeEditDialog}
        title={t("editBusinessTitle")}
        description={t("editBusinessSub")}
      >
        <form onSubmit={save} className="space-y-3.5">
          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="flex items-center gap-3 p-3 rounded-xl bg-[hsl(38,22%,95%)] border border-border">
            {ef.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={ef.logo}
                alt="Business"
                className="h-12 w-12 rounded-xl object-cover border border-[#C9922A] bg-white shrink-0"
              />
            ) : (
              <div className="h-12 w-12 rounded-xl bg-[hsl(214,32%,17%)] text-[#C9922A] font-extrabold text-lg flex items-center justify-center shrink-0">
                {(ef.name || businessInitial).trim().charAt(0).toUpperCase() || "B"}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-white text-xs font-semibold cursor-pointer hover:bg-muted transition-colors w-fit">
                <Upload className="h-3.5 w-3.5" />
                {uploading ? t("uploading") : t("uploadBusinessImg")}
                <input
                  type="file"
                  accept="image/*"
                  onChange={upload}
                  className="hidden"
                  disabled={uploading}
                />
              </label>
              {ef.logo && (
                <button
                  type="button"
                  onClick={() => setEf((p) => ({ ...p, logo: "" }))}
                  className="text-xs font-semibold text-red-600 text-left hover:underline w-fit"
                >
                  {t("removeImage")}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium">
              {t("businessNameLabel")}
              <span className="text-destructive ml-0.5">*</span>
            </label>
            <Input
              required
              value={ef.name}
              onChange={(e) => setEf((p) => ({ ...p, name: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium">
              {t("ownerNameLabel")}
              <span className="text-destructive ml-0.5">*</span>
            </label>
            <Input
              required
              value={ef.ownerName}
              onChange={(e) => setEf((p) => ({ ...p, ownerName: e.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium">{t("phoneLabel")}</label>
            <Input
              type="tel"
              value={ef.phone}
              onChange={(e) => setEf((p) => ({ ...p, phone: e.target.value }))}
              placeholder={t("optional")}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium">{t("addressLabel")}</label>
            <textarea
              rows={2}
              value={ef.address}
              onChange={(e) => setEf((p) => ({ ...p, address: e.target.value }))}
              placeholder={t("addressLabel")}
              className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#C9922A]/40 focus:border-[#C9922A]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={closeEditDialog}
              disabled={saving || uploading}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" variant="gold" size="sm" disabled={saving || uploading}>
              {saving ? t("saving") : t("saveChanges")}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Branded Sign Out Confirmation Dialog */}
      <Dialog
        open={showSignOutConfirm}
        onClose={() => setShowSignOutConfirm(false)}
        title={t("signOut")}
      >
        <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">
          {t("signOutConfirmMsg")}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowSignOutConfirm(false)}>
            {t("cancel")}
          </Button>
          <Button variant="danger" size="sm" onClick={() => void handleSignOut()}>
            {t("signOut")}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
