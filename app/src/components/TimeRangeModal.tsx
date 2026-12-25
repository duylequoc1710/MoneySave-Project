import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { endOfMonth, startOfMonth } from 'date-fns'
import { type TimeFilter, type TimeRangeMode, ymd } from '../lib'
import DateInput from './DateInput'
import { PickRow } from './ListRows'
import SheetHead from './SheetHead'

interface Props {
  filter: TimeFilter
  onChange: (next: TimeFilter) => void
  onClose: () => void
}

const PRESETS: { mode: TimeRangeMode; icon: string; label: string; desc: string }[] = [
  { mode: 'month', icon: '📅', label: 'Theo tháng (Mặc định)', desc: 'Xem sổ giao dịch & báo cáo theo từng tháng' },
  { mode: 'today', icon: '📍', label: 'Hôm nay', desc: 'Chỉ lọc các giao dịch phát sinh trong ngày hôm nay' },
  { mode: 'week', icon: '📆', label: 'Tuần này', desc: 'Từ Thứ Hai đến Chủ Nhật của tuần hiện tại' },
  { mode: 'quarter', icon: '📊', label: 'Quý này', desc: 'Tổng hợp 3 tháng trong quý hiện tại' },
  { mode: 'year', icon: '🗓️', label: 'Năm nay', desc: 'Toàn bộ giao dịch từ 01/01 đến 31/12 năm nay' },
  { mode: 'all', icon: '♾️', label: 'Tất cả thời gian', desc: 'Hiển thị toàn bộ lịch sử giao dịch từ trước đến nay' },
]

export default function TimeRangeModal({ filter, onChange, onClose }: Props) {
  const [year, setYear] = useState(() => filter.month.getFullYear())
  const [startDate, setStartDate] = useState(
    () => filter.startDate || ymd(startOfMonth(filter.month)),
  )
  const [endDate, setEndDate] = useState(
    () => filter.endDate || ymd(endOfMonth(filter.month)),
  )

  function selectPreset(mode: TimeRangeMode) {
    if (mode === 'month') {
      const nowM = startOfMonth(new Date())
      onChange({
        mode: 'month',
        month: nowM,
        startDate: ymd(nowM),
        endDate: ymd(endOfMonth(nowM)),
      })
    } else {
      onChange({ ...filter, mode })
    }
    onClose()
  }

  function selectSpecificMonth(mIndex: number) {
    const target = new Date(year, mIndex, 1)
    onChange({
      mode: 'month',
      month: target,
      startDate: ymd(startOfMonth(target)),
      endDate: ymd(endOfMonth(target)),
    })
    onClose()
  }

  function applyCustomRange() {
    if (!startDate || !endDate) return
    onChange({
      ...filter,
      mode: 'custom',
      startDate,
      endDate,
    })
    onClose()
  }

  const curMonthIdx = filter.mode === 'month' && filter.month.getFullYear() === year ? filter.month.getMonth() : -1

  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title="Khoảng thời gian" onClose={onClose} />

        <div className="card dl-list">
          {PRESETS.map(p => (
            <PickRow key={p.mode} icon={p.icon} color="var(--acc)" title={p.label} hint={p.desc} on={filter.mode === p.mode} onClick={() => selectPreset(p.mode)} />
          ))}
        </div>

        <div className="rp-head">
          <b>Theo tháng</b>
          <span className="dl-step">
            <button type="button" className="dl-ib" aria-label="Năm trước" onClick={() => setYear(y => y - 1)}>
              <ChevronLeft size={20} aria-hidden />
            </button>
            <b>{year}</b>
            <button type="button" className="dl-ib" aria-label="Năm sau" onClick={() => setYear(y => y + 1)}>
              <ChevronRight size={20} aria-hidden />
            </button>
          </span>
        </div>
        <div className="dl-terms" style={{ marginBottom: 14 }}>
          {Array.from({ length: 12 }, (_, idx) => (
            <button
              key={idx}
              type="button"
              className={curMonthIdx === idx ? 'on' : ''}
              aria-pressed={curMonthIdx === idx}
              aria-label={`Tháng ${idx + 1}`}
              onClick={() => selectSpecificMonth(idx)}
            >
              T{idx + 1}
            </button>
          ))}
        </div>

        <div className="rp-head">
          <b>Tự chọn ngày</b>
        </div>
        <div className="card dl-rows">
          <DateInput label="Từ ngày" value={startDate} onChange={setStartDate} />
          <DateInput label="Đến ngày" value={endDate} onChange={setEndDate} />
        </div>
        <button type="button" className="btn pri dl-full" onClick={applyCustomRange}>
          Xem khoảng này
        </button>
      </div>
    </div>
  )
}
