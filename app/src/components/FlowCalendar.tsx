import { useMemo, useState } from 'react'
import { getDaysInMonth } from 'date-fns'
import type { Category, Tx } from '../db'
import { dailyFlow, fullViDate, money, moneyShort, moneySigned, monthKey, ymd } from '../lib'

/** Số gọn trong ô lịch, luôn kèm dấu +/−; từ 10 triệu bỏ phần lẻ để vừa ô trên màn hẹp. */
const cellMoney = (n: number) => {
  const a = Math.abs(n)
  return (n > 0 ? '+' : '-') + moneyShort(a >= 1e7 && a < 1e9 ? Math.round(a / 1e6) * 1e6 : a).replace(' ', '')
}

/** Lưới lịch dòng tiền của một tháng + giao dịch của ngày đang chọn. `txs` đã lọc bằng filterReportableTxs. */
export default function FlowCalendar({
  month,
  txs,
  cats,
  onSelectTx,
}: {
  month: Date
  txs: Tx[]
  cats: Category[]
  onSelectTx: (t: Tx) => void
}) {
  const [today] = useState(() => ymd(new Date()))
  const [selected, setSelected] = useState<string | null>(null)
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])
  const mk = monthKey(month)
  const flow = useMemo(() => dailyFlow(txs, mk), [txs, mk])

  const day = selected?.startsWith(mk) ? selected : null
  const dayFlow = day ? flow.get(day) : undefined
  const dayTxs = day
    ? txs.filter(t => t.date === day && t.type !== 'transfer').sort((a, b) => b.createdAt - a.createdAt)
    : []

  return (
    <>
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
              onClick={() => setSelected(date === day ? null : date)}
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
              <div className="row tap" key={t.id} style={{ cursor: 'pointer' }} onClick={() => onSelectTx(t)}>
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
    </>
  )
}
