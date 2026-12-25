import { X } from 'lucide-react'
import type { ReactNode } from 'react'

/** Đầu hộp thoại: nút đóng bên trái, tên ở giữa, tối đa một nút biểu tượng bên phải. */
export default function SheetHead({ title, onClose, right }: { title: ReactNode; onClose: () => void; right?: ReactNode }) {
  return (
    <div className="dl-head">
      <button type="button" className="dl-ib" aria-label="Đóng" onClick={onClose}>
        <X size={20} aria-hidden />
      </button>
      <b>{title}</b>
      {right}
    </div>
  )
}
