import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createPortal } from 'react-dom'
import { addMonths, format, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import type { Category, Fund, Tx } from '../db'
import { dailyFlow, filterReportableTxs, money, moneySigned, monthKey } from '../lib'
import FlowCalendar from './FlowCalendar'

/** Lịch chi tiêu: mỗi ngày một ô ghi chênh lệch tiền vào − tiền ra (kiểu lịch PnL); cùng cách lọc với Báo cáo giai đoạn. */
export default function FlowCalendarModal({
  month: initialMonth,
  allTxs,
  funds,
  cats,
  fundFilter,
  onSelectTx,
  onClose,
}: {
  month: Date
  allTxs: Tx[]
  funds: Fund[]
  cats: Category[]
  fundFilter: number
  onSelectTx: (t: Tx) => void
  onClose: () => void
}) {
  const [month, setMonth] = useState(() => startOfMonth(initialMonth))

  const txs = useMemo(() => filterReportableTxs(allTxs, funds, fundFilter), [allTxs, funds, fundFilter])
  const flow = useMemo(() => dailyFlow(txs, monthKey(month)), [txs, month])

  let inc = 0
  let exp = 0
  for (const d of flow.values()) {
    inc += d.inc
    exp += d.exp
  }

  return createPortal(
    <div className="sheetbg" style={{ zIndex: 70 }} onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Lịch chi tiêu" onClick={e => e.stopPropagation()}>
        <div className="ledger-topbar" style={{ marginBottom: 10 }}>
          <button type="button" className="close-pill-btn" onClick={onClose}>
            Đóng
          </button>
          <b style={{ fontSize: 17 }}>Lịch chi tiêu</b>
          <span style={{ width: 48 }} />
        </div>

        <div className="date-month-nav">
          <button type="button" className="date-nav-arrow" onClick={() => setMonth(m => addMonths(m, -1))} aria-label="Tháng trước">
            <ChevronLeft size="1em" aria-hidden />
          </button>
          <span className="date-month-title">{format(month, "'Tháng' M, yyyy", { locale: vi })}</span>
          <button type="button" className="date-nav-arrow" onClick={() => setMonth(m => addMonths(m, 1))} aria-label="Tháng sau">
            <ChevronRight size="1em" aria-hidden />
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginBottom: 12, fontSize: 13 }}>
          <div>
            <small className="mut">Tiền vào</small>
            <b className="inc" style={{ display: 'block' }}>{money(inc)}</b>
          </div>
          <div style={{ textAlign: 'center' }}>
            <small className="mut">Tiền ra</small>
            <b className="exp" style={{ display: 'block' }}>{money(exp)}</b>
          </div>
          <div style={{ textAlign: 'right' }}>
            <small className="mut">Chênh lệch</small>
            <b className={inc >= exp ? 'inc' : 'exp'} style={{ display: 'block' }}>{moneySigned(inc - exp)}</b>
          </div>
        </div>

        <FlowCalendar month={month} txs={txs} cats={cats} onSelectTx={onSelectTx} />
      </div>
    </div>,
    document.body,
  )
}
