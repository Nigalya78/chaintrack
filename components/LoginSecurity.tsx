"use client"

import { useEffect, useState } from "react"
import { Card } from "@/components/ui/Card"
import { Button } from "@/components/ui/Button"
import { Dialog } from "@/components/ui/Dialog"
import { useWebLanguage } from "@/lib/i18n"
import { LogOut } from "lucide-react"

type Device = { id: string; device: string; lastSeenAt: string; current: boolean }
type Activity = { id: string; device: string; success: boolean; createdAt: string }
type Target = Device | "all"

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })

export function LoginSecurity({ onSignOut }: Readonly<{ onSignOut: () => Promise<void> }>) {
  const { t } = useWebLanguage()
  const [devices, setDevices] = useState<Device[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [target, setTarget] = useState<Target | null>(null)
  const [error, setError] = useState("")

  async function load() {
    const res = await fetch("/api/sessions")
    if (!res.ok) return
    const data = await res.json()
    setDevices(data.devices)
    setActivity(data.activity)
  }

  useEffect(() => {
    void load()
  }, [])

  async function confirm() {
    if (!target) return
    setTarget(null)
    setError("")
    if (target !== "all" && target.current) return onSignOut()
    const res = await fetch(target === "all" ? "/api/sessions" : `/api/sessions/${target.id}`, { method: "DELETE" })
    if (!res.ok) return setError((await res.json().catch(() => null))?.error || "Failed to log out")
    if (target === "all") return onSignOut()
    void load()
  }

  // This browser can always log out, even if the list failed to load
  const rows = devices.length ? devices : [{ id: "current", device: "", lastSeenAt: "", current: true }]

  return (
    <>
      <Card title={t("devicesTitle")} subtitle={t("devicesSub")}>
        {error && <p className="text-sm text-red-700 pb-2">{error}</p>}
        {rows.map((d) => (
          <div key={d.id} className="flex items-center justify-between gap-3 py-2.5 border-b border-border/50 last:border-0">
            <div className="min-w-0">
              <p className="text-sm font-semibold break-words">{d.device || t("thisDevice")}</p>
              <p className="text-xs text-[hsl(var(--foreground-muted))]">
                {d.current ? t("thisDevice") : `${t("lastActive")}: ${when(d.lastSeenAt)}`}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => setTarget(d)}>
              {t("logOutBtn")}
            </Button>
          </div>
        ))}
      </Card>

      <Card title={t("activityTitle")} subtitle={t("activitySub")}>
        {activity.length === 0 && <p className="text-sm text-[hsl(var(--foreground-muted))]">{t("noActivity")}</p>}
        {activity.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3 py-2 border-b border-border/50 last:border-0">
            <div className="min-w-0">
              <p className="text-sm font-medium break-words">{a.device}</p>
              <p className="text-xs text-[hsl(var(--foreground-muted))]">{when(a.createdAt)}</p>
            </div>
            <span className={`text-xs font-semibold ${a.success ? "text-emerald-600" : "text-red-600"}`}>
              {a.success ? t("loginOk") : t("loginFail")}
            </span>
          </div>
        ))}
      </Card>

      <Button variant="danger" className="w-full" onClick={() => setTarget("all")}>
        <LogOut className="h-4 w-4" />
        {t("logOutAllBtn")}
      </Button>

      <Dialog open={target !== null} onClose={() => setTarget(null)} title={target === "all" ? t("logOutAllBtn") : t("logOutBtn")}>
        <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">
          {target === "all" ? t("logOutAllMsg") : t("logOutDeviceMsg")}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setTarget(null)}>
            {t("cancel")}
          </Button>
          <Button variant="danger" size="sm" onClick={() => void confirm()}>
            {t("logOutBtn")}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
