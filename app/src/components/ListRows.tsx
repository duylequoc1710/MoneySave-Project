import { Check, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Category, Fund, SavingsGoal, Tx } from '../db'
import { type analyzeCreditFund, analyzeSavingsGoal, fmtDmy, money, txTimeLabel } from '../lib'

type Show = (n: number) => string

/** Dòng giao dịch (Tổng quan, Sổ giao dịch). `day` có giá trị thì ghi kèm ngày. */
export function TxRow({ t, cats, funds, day, onClick }: {
  t: Tx
  cats: Map<number, Category>
  funds: Map<number, Fund>
  day?: string
  onClick: () => void
}) {
  const c = cats.get(t.categoryId ?? -1)
  const f = funds.get(t.fundId)
  const isT = t.type === 'transfer'
  const saving = t.savingsAction
  const goal = t.savingsGoalName || 'Kế hoạch tiết kiệm'
  const wallet = f?.name ?? (saving ? 'Ví Tiết Kiệm' : '')

  const name =
    saving === 'allocate' ? `Phân bổ: ${goal}` : saving === 'withdraw' ? `Rút mục tiêu: ${goal}` : isT ? 'Chuyển quỹ' : (c?.name ?? 'Không nhóm')
  const route = saving === 'allocate' ? `${wallet} → Mục tiêu` : saving === 'withdraw' ? `Mục tiêu → ${wallet}` : isT ? `${wallet} → ${funds.get(t.toFundId ?? -1)?.name ?? ''}` : ''
  const hint = [day, !saving && txTimeLabel(t), route, t.note || (!route && wallet), t.recurringId && !t.note?.includes('Định kỳ') && 'Định kỳ'].filter(Boolean).join(' · ')
  const color = saving ? (saving === 'allocate' ? 'inc' : 'warn') : t.type === 'income' ? 'inc' : t.type === 'expense' ? 'exp' : 'mut'

  return (
    <button type="button" className="rp-link rp-cat ov-row" onClick={onClick}>
      <span className="ico round" style={{ background: (c?.color ?? '#64748b') + '28', position: 'relative' }}>
        {saving ? t.savingsGoalIcon || '🎯' : isT ? '🔁' : (c?.icon ?? '❓')}
        {f && <span className="wallet-mini-badge">{f.icon}</span>}
      </span>
      <span className="rp-cat-body">
        <span className="rp-line">
          <b className="rp-name">{name}</b>
          <b className={color}>
            {saving === 'allocate' ? '+' : saving === 'withdraw' ? '-' : ''}
            {money(t.amount)}
          </b>
        </span>
        <small className="rp-name">{hint}</small>
      </span>
    </button>
  )
}

/** Thẻ tín dụng: dư nợ, thanh hạn mức, việc sắp tới. */
export function CreditRow({ fund: f, info, show = money, note, onClick }: {
  fund: Fund
  info: ReturnType<typeof analyzeCreditFund>
  show?: Show
  note?: ReactNode
  onClick: () => void
}) {
  const overdue = info.statusTag === 'overdue'
  const due = overdue || info.statusTag === 'due-soon'
  const status = overdue
    ? `Quá hạn từ ${fmtDmy(info.nextDueDate).slice(0, 5)}`
    : due
    ? `Đến hạn ${fmtDmy(info.nextDueDate).slice(0, 5)} · ${info.daysUntilDue > 0 ? `còn ${info.daysUntilDue} ngày` : 'hôm nay'}`
    : info.statusTag === 'closing-soon'
      ? `Chốt sao kê ${fmtDmy(info.nextStatementDate).slice(0, 5)}`
      : `Miễn lãi ${info.interestFreeDaysToday} ngày`
  return (
    <button type="button" className="rp-link rp-cat" onClick={onClick}>
      <span className="ico round" style={{ background: f.color + '28' }}>{f.icon}</span>
      <span className="rp-cat-body">
        <span className="rp-line">
          <span className="rp-name">{f.name}</span>
          <b className={info.debt > 0 ? 'exp' : 'inc'}>
            {info.debt > 0 && show === money ? '-' : ''}
            {show(info.debt)}
          </b>
        </span>
        {info.creditLimit > 0 && (
          <span className="rp-track" aria-hidden>
            <span
              style={{
                width: `${info.debt > 0 ? Math.min(100, Math.max(4, info.utilizationPct)) : 0}%`,
                background: info.utilizationPct > 80 ? 'var(--exp)' : f.color,
              }}
            />
          </span>
        )}
        <span className="rp-line mut">
          <small className={due ? 'rp-name exp' : 'rp-name'}>
            {status}
            {info.activeInstallmentsCount > 0 && ` · ${info.activeInstallmentsCount} trả góp`}
          </small>
          {info.creditLimit > 0 && !due && <small>{info.utilizationPct}% hạn mức</small>}
        </span>
        {note && <small className="rp-name">{note}</small>}
      </span>
    </button>
  )
}

/** Mục tiêu tiết kiệm: đã dành, thanh tiến độ, hạn. */
export function GoalRow({ goal: g, today, show = money, onClick }: { goal: SavingsGoal; today?: Date; show?: Show; onClick: () => void }) {
  const info = analyzeSavingsGoal(g, today)
  return (
    <button type="button" className="rp-link rp-cat" onClick={onClick}>
      <span className="ico round" style={{ background: g.color + '28' }}>{g.icon}</span>
      <span className="rp-cat-body">
        <span className="rp-line">
          <span className="rp-name">{g.name}</span>
          <b className="inc">{show(info.allocatedAmount)}</b>
        </span>
        <span className="rp-track" aria-hidden>
          <span
            style={{
              width: `${info.allocatedAmount > 0 ? Math.min(100, Math.max(4, info.progressPct)) : 0}%`,
              background: info.isCompleted ? 'var(--inc)' : g.color,
            }}
          />
        </span>
        <small className="rp-name">{info.progressPct}% của {show(info.targetAmount)}</small>
        <small className="rp-name">
          Hạn {fmtDmy(g.targetDate)} · cần {show(info.monthlyNeededNow)}/tháng
        </small>
      </span>
    </button>
  )
}

/** Dòng chọn trong hộp thoại: có `on` thì hiện dấu chọn, không có thì hiện mũi tên đi tiếp. */
export function PickRow({ icon, color = 'var(--info)', title, badge, hint, right, on, onClick }: {
  icon?: ReactNode
  color?: string
  title: ReactNode
  badge?: string
  hint?: ReactNode
  right?: ReactNode
  on?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className="rp-link rp-cat ov-row" aria-pressed={on} onClick={onClick}>
      {icon && <span className="ico round" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)` }}>{icon}</span>}
      <span className="rp-cat-body" style={{ gap: 2 }}>
        <span className="rp-line">
          <b className="rp-name">
            {title} {badge && <span className="pill-tag" style={{ whiteSpace: 'nowrap' }}>{badge}</span>}
          </b>
          {right}
        </span>
        {hint && <small>{hint}</small>}
      </span>
      {on === undefined ? (
        <ChevronRight size={20} className="mut" aria-hidden />
      ) : (
        <span className={`dl-tick ${on ? 'on' : ''}`} aria-hidden>
          {on && <Check size={14} strokeWidth={3} />}
        </span>
      )}
    </button>
  )
}
