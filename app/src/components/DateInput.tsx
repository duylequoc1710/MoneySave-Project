import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { format, isToday, parseISO } from 'date-fns'
import { vi } from 'date-fns/locale'
import DatePickerModal from './DatePickerModal'

export interface DateInputProps {
  value: string // YYYY-MM-DD
  onChange: (value: string) => void
  label: string
}

/** Dòng "nhãn – ngày" trong khung .dl-rows, mở lịch trong app (không dùng lịch của hệ điều hành). */
export default function DateInput({
  value,
  onChange,
  label,
}: DateInputProps) {
  const [showModal, setShowModal] = useState(false)

  let formattedDate = value || 'Chọn ngày'
  let dayOfWeek = ''

  if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    try {
      const parsed = parseISO(value)
      formattedDate = format(parsed, 'dd/MM/yyyy')
      const dow = isToday(parsed) ? 'Hôm nay' : format(parsed, 'EEEE', { locale: vi })
      dayOfWeek = dow.charAt(0).toUpperCase() + dow.slice(1)
    } catch {
      formattedDate = value
    }
  }

  return (
    <>
      <button type="button" className="dl-row" onClick={() => setShowModal(true)}>
        <span className="lb">{label}</span>
        <span className="vl">
          {dayOfWeek && `${dayOfWeek}, `}
          {formattedDate}
        </span>
        <ChevronRight size={20} aria-hidden />
      </button>

      {showModal && (
        <DatePickerModal
          value={value}
          onChange={val => {
            onChange(val)
          }}
          onClose={() => setShowModal(false)}
        />
      )}
    </>
  )
}
