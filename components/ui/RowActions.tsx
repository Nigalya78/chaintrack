"use client"

import { Pencil, Trash2 } from "lucide-react"
import { S } from "@/lib/form-styles"
import { useWebLanguage } from "@/lib/i18n"

export function RowActions({ onEdit, onDelete }: Readonly<{ onEdit: () => void; onDelete: () => void }>) {
  const { t } = useWebLanguage()
  return (
    <div className="flex items-center gap-1">
      <button type="button" onClick={onEdit} className={S.iconBtn} title={t("edit")}><Pencil className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={onDelete} className={S.iconBtnDanger} title={t("delete")}><Trash2 className="h-3.5 w-3.5" /></button>
    </div>
  )
}
