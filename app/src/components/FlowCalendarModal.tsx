import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { createPortal } from 'react-dom'
import { addMonths, format, getDaysInMonth, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import type { Category, Fund, Tx } from '../db'
import { dailyFlow, filterReportableTxs, fullViDate, money, moneyShort, moneySigned, monthKey, ymd } from '../lib'

/** Số gọn trong ô lịch, luôn kèm dấu +/−; từ 10 triệu bỏ phần lẻ để vừa ô trên màn hẹp. */
const cellMoney = (n: number) => {
  const a = Math.abs(n)
  return (n > 0 ? '+' : '-') + moneyShort(a >= 1e7 && a < 1e9 ? Math.round(a / 1e6) * 1e6 : a).replace(' ', '')
}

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
  const [today] = useState(() => ymd(new Date()))
  const [selected, setSelected] = useState<string | null>(today)

  const txs = useMemo(() => filterReportableTxs(allTxs, funds, fundFilter), [allTxs, funds, fundFilter])
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])
  const mk = monthKey(month)
  const flow = useMemo(() => dailyFlow(txs, mk), [txs, mk])

  let inc = 0
  let exp = 0
  for (const d of flow.values()) {
    inc += d.inc
    exp += d.exp
  }

  const day = selected?.startsWith(mk) ? selected : null
  const dayFlow = day ? flow.get(day) : undefined
  const dayTxs = day
    ? txs.filter(t => t.date === day && t.type !== 'transfer').sort((a, b) => b.createdAt - a.createdAt)
    : []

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

        <div className="date-weekdays-grid">
          {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(wd => (
            <div key={wd} className="date-weekday-cell">{wd}</div>
          ))}
        </div>
        <div className="date-days-grid">
          {Array.from({ length: (month.getDay() + 6) % 7 }, (_, i) => (
            <div key={`empty-${i}`} />
          ))}
          {Array.from({ length: getDaysInMonth(month) }, (_, i) => {
            const date = `${mk}-${String(i + 1).padStart(2, '0')}`
            const f = flow.get(date)
            const net = f ? f.inc - f.exp : 0
            return (
              <button
                key={date}
                type="button"
                className={`flow-cell ${net > 0 ? 'pos' : net < 0 ? 'neg' : ''} ${date === today ? 'today' : ''} ${date === day ? 'selected' : ''}`}
                aria-pressed={date === day}
                aria-label={`${fullViDate(date)}: ${f ? moneySigned(net) : 'không có giao dịch'}`}
                onClick={() => setSelected(date)}
              >
                <span>{i + 1}</span>
                <b>{f ? (net === 0 ? '0' : cellMoney(net)) : ''}</b>
              </button>
            )
          })}
        </div>

        {day && (
          <div style={{ marginTop: 14 }}>
            <b style={{ fontSize: 15 }}>{fullViDate(day)}</b>
            <div className="mut" style={{ fontSize: 13 }}>
              {dayFlow ? `Vào ${money(dayFlow.inc)} · Ra ${money(dayFlow.exp)}` : 'Không có thu chi trong ngày này'}
            </div>
            {dayTxs.map(t => {
              const c = cMap.get(t.categoryId ?? -1)
              return (
                <div className="row" key={t.id} style={{ cursor: 'pointer' }} onClick={() => onSelectTx(t)}>
                  <div className="ico round" style={{ background: (c?.color ?? '#64748b') + '28' }}>{c?.icon ?? '❓'}</div>
                  <div className="grow">
                    <b>{c?.name ?? 'Không nhóm'}</b>
                    {t.note && <small>{t.note}</small>}
                  </div>
                  <b className={t.type === 'income' ? 'inc' : 'exp'}>{moneySigned(t.type === 'income' ? t.amount : -t.amount)}</b>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
