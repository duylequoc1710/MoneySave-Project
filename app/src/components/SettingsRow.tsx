import type { LucideIcon } from 'lucide-react'
import { ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

/** Dòng bấm được trong Cài đặt: biểu tượng, tên, mô tả ngắn. */
export function SettingsRow({ icon: Icon, color, title, hint, disabled, onClick }: {
  icon: LucideIcon
  color: string
  title: string
  hint: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="row set-row" disabled={disabled} onClick={onClick}>
      <span className="ico round" style={{ background: `color-mix(in srgb, ${color} 15%, transparent)` }}>
        <Icon size={22} style={{ color }} />
      </span>
      <span className="grow">
        <b>{title}</b>
        <small>{hint}</small>
      </span>
      <ChevronRight size={20} className="mut" aria-hidden />
    </button>
  )
}

export function SettingsSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return createPortal(
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="ledger-topbar" style={{ marginBottom: 14 }}>
          <button type="button" className="close-pill-btn" onClick={onClose}>
            Đóng
          </button>
          <b style={{ fontSize: 17 }}>{title}</b>
          <span style={{ width: 64 }} />
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
