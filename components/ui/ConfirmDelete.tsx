"use client"

import { Dialog } from "@/components/ui/Dialog"
import { Button } from "@/components/ui/Button"
import { useWebLanguage } from "@/lib/i18n"

type Props = {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  busy?: boolean
  error?: string
  message?: string
}

export function ConfirmDelete({ open, onClose, onConfirm, busy, error, message }: Readonly<Props>) {
  const { t } = useWebLanguage()
  return (
    <Dialog open={open} onClose={onClose} title={t("delete")} description={t("cannotUndo")}>
      {error && <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700 mb-3">{error}</div>}
      <p className="text-sm text-[hsl(var(--foreground-muted))] mb-4">{message ?? t("deleteEntryMsg")}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onClose}>{t("cancel")}</Button>
        <Button variant="danger" size="sm" onClick={onConfirm} disabled={busy}>{busy ? t("deleting") : t("delete")}</Button>
      </div>
    </Dialog>
  )
}
