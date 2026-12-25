import { ChevronDown, ChevronLeft, ChevronRight, PiggyBank } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { addMonths, differenceInCalendarDays, endOfMonth, format, getDaysInMonth, parseISO, startOfMonth } from 'date-fns'
import { type Category, type Fund, type Tx } from '../db'
import {
  buildCalendarWeekBuckets,
  effectOn,
  filterReportableTxs,
  fmtDmy,
  getCategoryFullName,
  getIncludedFunds,
  getMonthTabLabel,
  money,
  moneyShort,
  monthKey,
  monthLabel,
  resolveTimeRange,
  type TimeFilter,
  usualByCategory,
  ymd,
} from '../lib'
import FlowCalendar from './FlowCalendar'
import { WalletSelectorPill } from './WalletPickerModal'
import TimeRangeModal from './TimeRangeModal'
import TxDetailModal from './TxDetailModal'
import TxForm, { type TxFormDraft } from './TxForm'

interface Props {
  cur: Date
  setCur: (d: Date) => void
  timeFilter?: TimeFilter
  setTimeFilter?: (f: TimeFilter) => void
  fundFilter: number
  setFundFilter: (id: number) => void
  allTxs: Tx[]
  funds: Fund[]
  cats: Category[]
  onClose: () => void
  initialScreen?: 'main' | 'expense' | 'income' | 'net'
}

interface CatSummary {
  id: number
  name: string
  icon: string
  color: string
  amount: number
  pct: number
  txs: Tx[]
}

function DonutWithBadges({
  items,
  emptyColor = '#2b3648',
  size = 210,
}: {
  items: CatSummary[]
  emptyColor?: string
  size?: number
}) {
  const data =
    items.length > 0
      ? items.map(i => ({ name: i.name, value: i.amount, color: i.color, icon: i.icon, pct: i.pct }))
      : [{ name: 'Trống', value: 1, color: emptyColor, icon: '💵', pct: 0 }]

  // Tính toạ độ badge cho tối đa 4 nhóm lớn nhất quanh vòng donut
  const badges = useMemo(() => {
    if (items.length === 0) return []
    const total = items.reduce((s, i) => s + i.amount, 0)
    if (total <= 0) return []
    let accAngle = -90 // bắt đầu từ đỉnh 12h
    return items.slice(0, 4).map(item => {
      const sweep = (item.amount / total) * 360
      const midAngle = accAngle + sweep / 2
      accAngle += sweep
      const rad = (midAngle * Math.PI) / 180
      const rInnerLine = size * 0.33
      const rOuterLine = size * 0.39
      const rBadge = size * 0.44
      return {
        ...item,
        x1: Math.cos(rad) * rInnerLine,
        y1: Math.sin(rad) * rInnerLine,
        x2: Math.cos(rad) * rOuterLine,
        y2: Math.sin(rad) * rOuterLine,
        x: Math.cos(rad) * rBadge,
        y: Math.sin(rad) * rBadge,
      }
    })
  }, [items, size])

  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            cx="50%"
            cy="50%"
            startAngle={90}
            endAngle={-270}
            innerRadius={size * 0.22}
            outerRadius={size * 0.33}
            stroke="none"
            paddingAngle={items.length > 1 ? 1 : 0}
            isAnimationActive={false}
          >
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Pie>
          {/* Vòng trong tạo hiệu ứng chiều sâu giống MoneySave */}
          <Pie
            data={data}
            dataKey="value"
            cx="50%"
            cy="50%"
            startAngle={90}
            endAngle={-270}
            innerRadius={size * 0.17}
            outerRadius={size * 0.225}
            stroke="none"
            isAnimationActive={false}
          >
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} fillOpacity={0.55} />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>

      <svg
        width={size}
        height={size}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        {badges.map(b => (
          <line
            key={b.id}
            x1={size / 2 + b.x1}
            y1={size / 2 + b.y1}
            x2={size / 2 + b.x2}
            y2={size / 2 + b.y2}
            stroke={b.color}
            strokeWidth={1.5}
          />
        ))}
      </svg>

      {badges.map(b => (
        <div
          key={b.id}
          style={{
            position: 'absolute',
            left: `calc(50% + ${Math.round(b.x)}px)`,
            top: `calc(50% + ${Math.round(b.y)}px)`,
            transform: 'translate(-50%, -50%)',
            display: 'flex',
            flexDirection: b.x < -10 ? 'row-reverse' : 'row',
            alignItems: 'center',
            gap: 4,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: b.color,
              display: 'grid',
              placeItems: 'center',
              fontSize: 14,
              boxShadow: '0 2px 8px #0006',
            }}
          >
            {b.icon}
          </span>
          <b style={{ fontSize: 12, color: b.color }}>{b.pct}%</b>
        </div>
      ))}
    </div>
  )
}

export default function PeriodReport({
  cur,
  setCur,
  timeFilter,
  setTimeFilter,
  fundFilter,
  setFundFilter,
  allTxs,
  funds,
  cats,
  onClose,
  initialScreen = 'main',
}: Props) {
  const [screen, setScreen] = useState<'main' | 'expense' | 'income' | 'net'>(initialScreen)
  const [subMode, setSubMode] = useState<'detail' | 'trend'>('detail')
  const [flowTab, setFlowTab] = useState<'expense' | 'income'>('expense')
  const [showAvgCompare, setShowAvgCompare] = useState(true)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [showTimeModal, setShowTimeModal] = useState(false)
  const [viewingTx, setViewingTx] = useState<Tx | null>(null)
  const [editTx, setEditTx] = useState<Tx | null>(null)
  const [draftTx, setDraftTx] = useState<TxFormDraft | null>(null)
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null)
  const [dragOffsetX, setDragOffsetX] = useState(0)
  const swipeRef = useRef<{
    startX: number
    startY: number
    startTime: number
    lockedAxis: 'x' | 'y' | null
    dx: number
  } | null>(null)
  const [today] = useState(() => new Date())
  const nowMonth = useMemo(() => startOfMonth(today), [today])

  const effectiveFilter: TimeFilter = useMemo(
    () =>
      timeFilter ?? {
        mode: 'month',
        month: cur,
        startDate: ymd(startOfMonth(cur)),
        endDate: ymd(endOfMonth(cur)),
      },
    [timeFilter, cur],
  )

  const resolvedRange = useMemo(() => resolveTimeRange(effectiveFilter, today), [effectiveFilter, today])

  const fMap = useMemo(() => new Map(funds.map(f => [f.id!, f])), [funds])
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])

  const from = resolvedRange.from
  const to = resolvedRange.to

  function updateMonth(nextM: Date, direction?: 'next' | 'prev') {
    const dir =
      direction ??
      (nextM.getTime() > cur.getTime() ? 'next' : nextM.getTime() < cur.getTime() ? 'prev' : undefined)
    if (dir) {
      setSlideDir(dir)
    }
    setDragOffsetX(0)
    setExpandedKey(null)
    setCur(nextM)
    if (setTimeFilter) {
      setTimeFilter({
        mode: 'month',
        month: nextM,
        startDate: ymd(startOfMonth(nextM)),
        endDate: ymd(endOfMonth(nextM)),
      })
    }
  }

  const activeFunds = useMemo(() => getIncludedFunds(funds, fundFilter), [funds, fundFilter])
  const effectOnSelection = useCallback((t: Tx) => activeFunds.reduce((s, f) => s + effectOn(t, f.id!), 0), [activeFunds])

  const currentTotalBalance = useMemo(() => {
    const init = activeFunds.reduce((s, f) => s + f.initialBalance, 0)
    return init + allTxs.reduce((s, t) => s + effectOnSelection(t), 0)
  }, [activeFunds, allTxs, effectOnSelection])

  const { openingBalance, closingBalance } = useMemo(() => {
    const init = activeFunds.reduce((s, f) => s + f.initialBalance, 0)
    const before = allTxs.filter(t => t.date < from).reduce((s, t) => s + effectOnSelection(t), 0)
    const inMonth = allTxs
      .filter(t => t.date >= from && t.date <= to)
      .reduce((s, t) => s + effectOnSelection(t), 0)
    return { openingBalance: init + before, closingBalance: init + before + inMonth }
  }, [activeFunds, allTxs, from, to, effectOnSelection])

  // Chỉ lấy các giao dịch được phép đưa vào báo cáo (loại bỏ ví "Không tính vào tổng" khi xem Tổng cộng và giao dịch "Không tính vào báo cáo")
  const reportableTxs = useMemo(() => filterReportableTxs(allTxs, funds, fundFilter), [allTxs, funds, fundFilter])

  const monthTxs = useMemo(
    () => reportableTxs.filter(t => t.date >= from && t.date <= to),
    [reportableTxs, from, to],
  )

  const totalIncome = monthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
  const totalExpense = monthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const netIncome = totalIncome - totalExpense

  // Giao dịch Tiết kiệm trong kỳ (Phân bổ & Rút quỹ tiết kiệm)
  const savingsPeriodTxs = useMemo(() => {
    return allTxs.filter(
      t =>
        t.date >= from &&
        t.date <= to &&
        (t.savingsAction === 'allocate' || t.savingsAction === 'withdraw'),
    )
  }, [allTxs, from, to])

  const totalSavingsAllocated = useMemo(
    () => savingsPeriodTxs.filter(t => t.savingsAction === 'allocate').reduce((s, t) => s + t.amount, 0),
    [savingsPeriodTxs],
  )
  const totalSavingsWithdrawn = useMemo(
    () => savingsPeriodTxs.filter(t => t.savingsAction === 'withdraw').reduce((s, t) => s + t.amount, 0),
    [savingsPeriodTxs],
  )

  const groupByCategory = useCallback(
    (type: 'expense' | 'income'): CatSummary[] => {
      const filtered = monthTxs.filter(t => t.type === type)
      const total = filtered.reduce((s, t) => s + t.amount, 0)
      const map = new Map<number, Tx[]>()
      filtered.forEach(t => {
        const cid = t.categoryId ?? 0
        map.set(cid, [...(map.get(cid) ?? []), t])
      })
      return [...map.entries()]
        .map(([cid, list]) => {
          const c = cMap.get(cid)
          const amount = list.reduce((s, t) => s + t.amount, 0)
          return {
            id: cid,
            name: c ? getCategoryFullName(c, cats) : 'Không nhóm',
            icon: c?.icon ?? (type === 'income' ? '💵' : '📦'),
            color: c?.color ?? (type === 'income' ? '#1d9bf0' : '#f0534f'),
            amount,
            pct: total > 0 ? Math.round((amount / total) * 100) : 0,
            txs: list.sort((a, b) => b.date.localeCompare(a.date)),
          }
        })
        .sort((a, b) => b.amount - a.amount)
    },
    [monthTxs, cMap, cats],
  )

  const incomeCats = useMemo(() => groupByCategory('income'), [groupByCategory])
  const expenseCats = useMemo(() => groupByCategory('expense'), [groupByCategory])

  // Trung bình 3 tháng trước cho Khoản chi & Khoản thu
  const { avg3Expense, avg3Income } = useMemo(() => {
    const mKeys = [monthKey(addMonths(cur, -1)), monthKey(addMonths(cur, -2)), monthKey(addMonths(cur, -3))]
    const prev3 = reportableTxs.filter(t => mKeys.some(k => t.date.startsWith(k)))
    const expSum = prev3.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
    const incSum = prev3.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)
    return { avg3Expense: expSum / 3, avg3Income: incSum / 3 }
  }, [reportableTxs, cur])

  const flowCats = flowTab === 'expense' ? expenseCats : incomeCats
  // Mức thường chỉ có nghĩa khi xem trọn một tháng
  const usual = useMemo(
    () => (resolvedRange.isMonthMode ? usualByCategory(reportableTxs, flowTab, cur) : null),
    [resolvedRange.isMonthMode, reportableTxs, flowTab, cur],
  )
  const flowMax = Math.max(1, ...flowCats.slice(0, 6).flatMap(c => [c.amount, usual?.get(c.id) ?? 0]))

  const keptPct = totalIncome > 0 ? Math.round((netIncome / totalIncome) * 100) : 0

  const topDay = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of monthTxs) if (t.type === 'expense') m.set(t.date, (m.get(t.date) ?? 0) + t.amount)
    return [...m].sort((a, b) => b[1] - a[1])[0]
  }, [monthTxs])

  // Số ngày đã qua trong kỳ; "Tất cả thời gian" tính từ giao dịch đầu tiên
  const periodDays = useMemo(() => {
    const first = effectiveFilter.mode === 'all' ? monthTxs.reduce((m, t) => (t.date < m ? t.date : m), ymd(today)) : from
    const last = to > ymd(today) && first <= ymd(today) ? ymd(today) : to
    return Math.max(1, differenceInCalendarDays(parseISO(last), parseISO(first)) + 1)
  }, [effectiveFilter.mode, monthTxs, from, to, today])

  const isCurrentMonth = monthKey(cur) === monthKey(today)
  const elapsedDays = isCurrentMonth ? Math.max(1, today.getDate()) : getDaysInMonth(cur)

  const tabLeft = addMonths(cur, -1)
  const tabCenter = cur
  const tabRight = addMonths(cur, 1)

  function handleTouchStart(e: React.TouchEvent) {
    if (!resolvedRange.isMonthMode || e.touches.length !== 1) return
    const t = e.touches[0]
    swipeRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      startTime: Date.now(),
      lockedAxis: null,
      dx: 0,
    }
  }

  function handleTouchMove(e: React.TouchEvent) {
    const st = swipeRef.current
    if (!st || !resolvedRange.isMonthMode || e.touches.length !== 1) return
    const t = e.touches[0]
    const dx = t.clientX - st.startX
    const dy = t.clientY - st.startY

    if (!st.lockedAxis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      st.lockedAxis = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'x' : 'y'
    }

    if (st.lockedAxis === 'x') {
      st.dx = dx
      setDragOffsetX(Math.max(-72, Math.min(72, dx * 0.35)))
    }
  }

  function handleTouchEnd() {
    const st = swipeRef.current
    swipeRef.current = null
    if (!st || st.lockedAxis !== 'x') {
      if (dragOffsetX !== 0) setDragOffsetX(0)
      return
    }
    const elapsed = Math.max(1, Date.now() - st.startTime)
    const velocity = Math.abs(st.dx) / elapsed
    const shouldSwitch = Math.abs(st.dx) >= 52 || (Math.abs(st.dx) >= 28 && velocity > 0.32)

    if (shouldSwitch) {
      if (st.dx < 0) {
        updateMonth(tabRight, 'next')
      } else {
        updateMonth(tabLeft, 'prev')
      }
    } else {
      setDragOffsetX(0)
    }
  }

  const swipeStageClass = `ledger-swipe-stage ${
    slideDir === 'next' ? 'slide-next' : slideDir === 'prev' ? 'slide-prev' : ''
  }`
  const swipeStageStyle =
    dragOffsetX !== 0
      ? {
          transform: `translate3d(${dragOffsetX}px, 0, 0)`,
          transition: 'none',
        }
      : undefined

  const renderMonthBar = () =>
    resolvedRange.isMonthMode ? (
      <div
        className="ml-month-tabs"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <button className="m-arrow" onClick={() => updateMonth(tabLeft, 'prev')} title="Tháng trước" aria-label="Tháng trước">
          <ChevronLeft size="1em" aria-hidden />
        </button>
        <button
          className="m-tab"
          onClick={() => updateMonth(tabLeft, 'prev')}
          title={monthLabel(tabLeft)}
          style={
            dragOffsetX !== 0
              ? { transform: `translate3d(${dragOffsetX * 0.35}px, 0, 0)` }
              : undefined
          }
        >
          {getMonthTabLabel(tabLeft, nowMonth)}
        </button>
        <button
          className="m-tab active"
          onClick={() => updateMonth(tabCenter)}
          title={monthLabel(tabCenter)}
          style={
            dragOffsetX !== 0
              ? { transform: `translate3d(${dragOffsetX * 0.35}px, 0, 0)` }
              : undefined
          }
        >
          {getMonthTabLabel(tabCenter, nowMonth)}
        </button>
        <button
          className="m-tab"
          onClick={() => updateMonth(tabRight, 'next')}
          title={monthLabel(tabRight)}
          style={
            dragOffsetX !== 0
              ? { transform: `translate3d(${dragOffsetX * 0.35}px, 0, 0)` }
              : undefined
          }
        >
          {getMonthTabLabel(tabRight, nowMonth)}
        </button>
        <button className="m-arrow" onClick={() => updateMonth(tabRight, 'next')} title="Tháng kế tiếp" aria-label="Tháng kế tiếp">
          <ChevronRight size="1em" aria-hidden />
        </button>
      </div>
    ) : (
      <div className="active-range-banner">
        <span className="tap" onClick={() => setShowTimeModal(true)} style={{ cursor: 'pointer' }}>
          📅 <b>{resolvedRange.label}</b>
        </span>
        <button
          type="button"
          className="range-reset-btn"
          onClick={() => updateMonth(nowMonth)}
        >
          ✕ Về theo tháng
        </button>
      </div>
    )

  // ================= MÀN HÌNH: CHI TIẾT THU NHẬP RÒNG THEO TUẦN (Thứ 2 → Chủ nhật) =================
  if (screen === 'net') {
    const incB = buildCalendarWeekBuckets(cur, today, monthTxs, 'income')
    const expB = buildCalendarWeekBuckets(cur, today, monthTxs, 'expense')
    const netBuckets = incB.map((b, i) => {
      const e = expB[i]
      return {
        label: b.label,
        fromDay: b.fromDay,
        toDay: b.toDay,
        income: b.amount,
        expense: e.amount,
        net: b.amount - e.amount,
        negExpense: -e.amount,
        txs: [...b.txs, ...e.txs].sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : 0)),
      }
    })
    return (
      <div className="period-report-overlay">
        <div className="period-report-shell">
          <div className="ledger-topbar">
            <button aria-label="Quay lại"
              className="circle-pill-btn"
              onClick={() => {
                setExpandedKey(null)
                if (initialScreen === 'net') onClose()
                else setScreen('main')
              }}
            >
              <ChevronLeft size="1em" aria-hidden />
            </button>
            <b style={{ fontSize: 17 }}>Chi tiết thu nhập ròng</b>
            <button className="circle-pill-btn" onClick={() => setShowTimeModal(true)} title="Chọn khoảng thời gian">
              📅
            </button>
          </div>

          {renderMonthBar()}

          <div
            key={from}
            className={swipeStageClass}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            style={swipeStageStyle}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '10px 4px 14px' }}>
              <b style={{ fontSize: 20 }}>Tổng cộng</b>
              <b style={{ fontSize: 20, color: netIncome >= 0 ? 'var(--info)' : 'var(--exp)' }}>{money(netIncome)}</b>
            </div>

            <div className="card" style={{ paddingTop: 18 }}>
              <div style={{ width: '100%', height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={netBuckets} stackOffset="sign" margin={{ left: 6, right: 8, top: 8, bottom: 8 }}>
                    <CartesianGrid vertical={false} stroke="#8884" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} angle={-35} textAnchor="end" height={36} />
                    <YAxis tickFormatter={v => new Intl.NumberFormat('en-US').format(Number(v))} tick={{ fontSize: 12 }} width={72} />
                    <ReferenceLine y={0} stroke="#8e98a4" />
                    <Bar dataKey="income" name="Khoản thu" stackId="n" fill="#0284c7" barSize={44} />
                    <Bar dataKey="negExpense" name="Khoản chi" stackId="n" fill="#f0534f" barSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card" style={{ padding: '4px 16px' }}>
              {netBuckets.map(b => {
                const key = `net-${b.label}`
                const isOpen = expandedKey === key
                const byDay = new Map<string, Tx[]>()
                b.txs.forEach(t => byDay.set(t.date, [...(byDay.get(t.date) ?? []), t]))
                return (
                  <div key={b.label} style={{ borderBottom: '1px solid var(--bd)' }}>
                    <div
                      className="row tap"
                      style={{ borderBottom: 0, cursor: 'pointer', alignItems: 'flex-start' }}
                      onClick={() => setExpandedKey(isOpen ? null : key)}
                    >
                      <div className="grow">
                        <span style={{ fontSize: 16, color: 'var(--mut)' }}>{b.label}</span>
                      </div>
                      <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <b style={{ color: 'var(--info)' }}>{money(b.income)}</b>
                        <b style={{ color: 'var(--exp)' }}>{money(b.expense)}</b>
                        <b>
                          {b.net > 0 ? '+' : ''}
                          {money(b.net)}
                        </b>
                      </div>
                      <span className="mut" style={{ fontSize: 18, marginLeft: 6, alignSelf: 'center' }}>
                        {isOpen ? <ChevronDown size="1em" aria-hidden /> : <ChevronRight size="1em" aria-hidden />}
                      </span>
                    </div>
                    {isOpen && b.txs.length > 0 && (
                      <div style={{ padding: '0 0 10px 12px' }}>
                        {[...byDay.entries()].map(([day, list]) => (
                          <div key={day} style={{ marginBottom: 6 }}>
                            <div className="mut" style={{ fontSize: 12, fontWeight: 600, padding: '4px 0' }}>
                              {fmtDmy(day)}
                            </div>
                            {list.map(t => (
                              <div
                                key={t.id}
                                onClick={() => setViewingTx(t)}
                                style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '6px 0', cursor: 'pointer' }}
                                className="mut tap"
                              >
                                <span>
                                  {cMap.get(t.categoryId ?? -1)?.name ?? 'Giao dịch'} {t.note ? `(${t.note})` : ''}
                                </span>
                                <b style={{ color: t.type === 'income' ? 'var(--info)' : 'var(--exp)' }}>{money(t.amount)}</b>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
          {showTimeModal && (
            <TimeRangeModal
              filter={effectiveFilter}
              onChange={next => {
                setCur(next.month)
                if (setTimeFilter) setTimeFilter(next)
              }}
              onClose={() => setShowTimeModal(false)}
            />
          )}
          {viewingTx && (
            <TxDetailModal
              tx={viewingTx}
              onClose={() => setViewingTx(null)}
              onEdit={t => {
                setViewingTx(null)
                setEditTx(t)
              }}
              onDuplicate={draft => {
                setViewingTx(null)
                setDraftTx(draft)
              }}
            />
          )}
          {editTx && <TxForm tx={editTx} onClose={() => setEditTx(null)} />}
          {draftTx && <TxForm draft={draftTx} onClose={() => setDraftTx(null)} />}
        </div>
      </div>
    )
  }

  if (screen === 'expense' || screen === 'income') {
    const isExp = screen === 'expense'
    const total = isExp ? totalExpense : totalIncome
    const avgDaily = total / elapsedDays
    const avg3M = isExp ? avg3Expense : avg3Income
    const catList = isExp ? expenseCats : incomeCats
    const weekBuckets = buildCalendarWeekBuckets(cur, today, monthTxs, screen)
    const accentColor = isExp ? 'var(--exp)' : 'var(--info)'

    return (
      <div className="period-report-overlay">
        <div className="period-report-shell">
          <div className="ledger-topbar">
            <button aria-label="Quay lại"
              className="circle-pill-btn"
              onClick={() => {
                setExpandedKey(null)
                if (initialScreen === screen) onClose()
                else setScreen('main')
              }}
            >
              <ChevronLeft size="1em" aria-hidden />
            </button>
            <b style={{ fontSize: 17 }}>{isExp ? 'Chi tiết khoản chi' : 'Chi tiết khoản thu'}</b>
            <button
              className="circle-pill-btn"
              onClick={() => setShowTimeModal(true)}
              title="Chọn khoảng thời gian"
            >
              📅
            </button>
          </div>

          {renderMonthBar()}

          <div
            key={from}
            className={swipeStageClass}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            style={swipeStageStyle}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', margin: '10px 4px 14px' }}>
              <div>
                <div className="mut" style={{ fontSize: 13 }}>
                  Tổng cộng
                </div>
                <b style={{ fontSize: 20, color: accentColor }}>{money(total)}</b>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mut" style={{ fontSize: 13 }}>
                  Trung bình hàng ngày
                </div>
                <b style={{ fontSize: 20, color: accentColor }}>
                  {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(avgDaily)} ₫
                </b>
              </div>
            </div>

            {/* Card So sánh với trung bình 3 tháng trước */}
            <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>
                  So sánh với trung bình 3<br />
                  tháng trước <span className="mut">?</span>
                </div>
                {showAvgCompare && (
                  <div className="mut" style={{ fontSize: 18, fontWeight: 600 }}>
                    {new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(avg3M)} ₫
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowAvgCompare(v => !v)}
                style={{
                  background: 'none',
                  border: 0,
                  color: 'var(--acc)',
                  fontWeight: 600,
                  fontSize: 15,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>👁</span> {showAvgCompare ? 'Hiện' : 'Ẩn'}
              </button>
            </div>

            {/* Chuyển đổi Chi tiết / Xu hướng */}
            <div className="seg" style={{ margin: '14px 0 18px' }}>
              <button className={subMode === 'detail' ? 'on' : ''} onClick={() => setSubMode('detail')}>
                Chi tiết
              </button>
              <button className={subMode === 'trend' ? 'on' : ''} onClick={() => setSubMode('trend')}>
                Xu hướng
              </button>
            </div>

            {subMode === 'detail' ? (
              <>
                <div style={{ margin: '10px 0 20px' }}>
                  <DonutWithBadges items={catList} size={240} />
                </div>

                <div className="card" style={{ padding: '4px 16px' }}>
                  {catList.length === 0 && <div className="empty">Chưa có phát sinh trong giai đoạn này</div>}
                  {catList.map(c => {
                    const key = `cat-${c.id}`
                    const isOpen = expandedKey === key
                    return (
                      <div key={c.id} style={{ borderBottom: '1px solid var(--bd)' }}>
                        <div
                          className="row tap"
                          style={{ borderBottom: 0, cursor: 'pointer' }}
                          onClick={() => setExpandedKey(isOpen ? null : key)}
                        >
                          <div className="ico round" style={{ background: c.color }}>
                            {c.icon}
                          </div>
                          <div className="grow">
                            <b style={{ fontSize: 16 }}>{c.name}</b>
                          </div>
                          <b style={{ fontSize: 16, color: accentColor }}>{money(c.amount)}</b>
                          <span className="mut" style={{ fontSize: 18, marginLeft: 4 }}>
                            {isOpen ? <ChevronDown size="1em" aria-hidden /> : <ChevronRight size="1em" aria-hidden />}
                          </span>
                        </div>
                        {isOpen && (
                          <div className="report-subtx-container">
                            <div className="report-subtx-table">
                              {c.txs.map(t => (
                                <div
                                  key={t.id}
                                  onClick={() => setViewingTx(t)}
                                  className="report-subtx-item"
                                >
                                  <div className="report-subtx-date-badge">
                                    {fmtDmy(t.date).slice(0, 5)}
                                  </div>
                                  <div className="report-subtx-content">
                                    <div className="report-subtx-note">
                                      {t.note || fMap.get(t.fundId)?.name || 'Giao dịch'}
                                    </div>
                                    {t.note && (
                                      <small className="mut" style={{ fontSize: 12 }}>
                                        {fMap.get(t.fundId)?.name}
                                      </small>
                                    )}
                                  </div>
                                  <div className="report-subtx-money">
                                    <b style={{ color: accentColor }}>{money(t.amount)}</b>
                                    <span className="report-subtx-chevron"><ChevronRight size="1em" aria-hidden /></span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="card" style={{ paddingTop: 18 }}>
                  <div style={{ width: '100%', height: 220 }}>
                    <ResponsiveContainer>
                      <BarChart data={weekBuckets} margin={{ left: 6, right: 8, top: 8, bottom: 8 }}>
                        <CartesianGrid vertical={false} stroke="#8884" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} angle={-35} textAnchor="end" height={36} />
                        <YAxis tickFormatter={v => new Intl.NumberFormat('en-US').format(Number(v))} tick={{ fontSize: 12 }} width={72} />
                        <Tooltip
                          cursor={{ fill: 'rgba(148, 163, 184, 0.1)', radius: 6 }}
                          contentStyle={{
                            background: 'var(--card)',
                            border: '1px solid var(--bd)',
                            borderRadius: 12,
                            boxShadow: '0 8px 24px #0006',
                            color: 'var(--fg)',
                            fontSize: 13,
                          }}
                          labelStyle={{ color: 'var(--mut)', fontWeight: 600, marginBottom: 4 }}
                          itemStyle={{ color: accentColor, fontWeight: 700 }}
                          labelFormatter={lbl => `Ngày ${lbl}/${format(cur, 'MM')}`}
                          formatter={v => [money(Number(v)), isExp ? 'Khoản chi' : 'Khoản thu']}
                        />
                        {showAvgCompare && avg3M > 0 && (
                          <ReferenceLine
                            y={Math.round(avg3M / 4)}
                            stroke="#8e98a4"
                            strokeDasharray="4 4"
                          />
                        )}
                        <Bar
                          dataKey="amount"
                          name={isExp ? 'Khoản chi' : 'Khoản thu'}
                          fill={isExp ? '#f0534f' : '#0284c7'}
                          radius={[4, 4, 0, 0]}
                          barSize={52}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card" style={{ padding: '4px 16px' }}>
                  {weekBuckets.map(b => {
                    const key = `wk-${b.label}`
                    const isOpen = expandedKey === key
                    return (
                      <div key={b.label} style={{ borderBottom: '1px solid var(--bd)' }}>
                        <div
                          className="row tap"
                          style={{ borderBottom: 0, cursor: 'pointer' }}
                          onClick={() => setExpandedKey(isOpen ? null : key)}
                        >
                          <div className="grow">
                            <span style={{ fontSize: 16, color: 'var(--mut)' }}>{b.label}</span>
                          </div>
                          <b style={{ fontSize: 16, color: accentColor }}>{money(b.amount)}</b>
                          <span className="mut" style={{ fontSize: 18, marginLeft: 6 }}>
                            {isOpen ? <ChevronDown size="1em" aria-hidden /> : <ChevronRight size="1em" aria-hidden />}
                          </span>
                        </div>
                        {isOpen && b.txs.length > 0 && (
                          <div className="report-subtx-container">
                            <div className="report-subtx-table">
                              {b.txs.map(t => (
                                <div
                                  key={t.id}
                                  onClick={() => setViewingTx(t)}
                                  className="report-subtx-item"
                                >
                                  <div className="report-subtx-date-badge">
                                    {fmtDmy(t.date).slice(0, 5)}
                                  </div>
                                  <div className="report-subtx-content">
                                    <div className="report-subtx-note">
                                      {cMap.get(t.categoryId ?? -1)?.name ?? 'Giao dịch'}
                                      {t.note ? ` · ${t.note}` : ''}
                                    </div>
                                    <small className="mut" style={{ fontSize: 12 }}>
                                      {fMap.get(t.fundId)?.name}
                                    </small>
                                  </div>
                                  <div className="report-subtx-money">
                                    <b style={{ color: accentColor }}>{money(t.amount)}</b>
                                    <span className="report-subtx-chevron"><ChevronRight size="1em" aria-hidden /></span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
          {showTimeModal && (
            <TimeRangeModal
              filter={effectiveFilter}
              onChange={next => {
                setCur(next.month)
                if (setTimeFilter) setTimeFilter(next)
              }}
              onClose={() => setShowTimeModal(false)}
            />
          )}
          {viewingTx && (
            <TxDetailModal
              tx={viewingTx}
              onClose={() => setViewingTx(null)}
              onEdit={t => {
                setViewingTx(null)
                setEditTx(t)
              }}
              onDuplicate={draft => {
                setViewingTx(null)
                setDraftTx(draft)
              }}
            />
          )}
          {editTx && <TxForm tx={editTx} onClose={() => setEditTx(null)} />}
          {draftTx && <TxForm draft={draftTx} onClose={() => setDraftTx(null)} />}
        </div>
      </div>
    )
  }

  // ================= MÀN HÌNH CHÍNH: BÁO CÁO GIAI ĐOẠN NÀY =================
  return (
    <div className="period-report-overlay">
      <div className="period-report-shell">
        <div className="ledger-topbar">
          <button className="close-pill-btn" onClick={onClose}>
            Đóng
          </button>
          <WalletSelectorPill
            fundFilter={fundFilter}
            onChange={setFundFilter}
            funds={funds}
            txs={allTxs}
          />
          <span style={{ flex: '0 9999 70px' }} />
        </div>

        {setTimeFilter && (
          <div className="seg" role="tablist" style={{ margin: '6px 0 8px' }}>
            {(
              [
                ['today', 'Ngày'],
                ['week', 'Tuần'],
                ['month', 'Tháng'],
                ['year', 'Năm'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={effectiveFilter.mode === mode}
                className={effectiveFilter.mode === mode ? 'on' : ''}
                onClick={() => (mode === 'month' ? updateMonth(nowMonth) : setTimeFilter({ ...effectiveFilter, mode }))}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={['today', 'week', 'month', 'year'].includes(effectiveFilter.mode) ? '' : 'on'}
              onClick={() => setShowTimeModal(true)}
            >
              Khoảng
            </button>
          </div>
        )}

        {renderMonthBar()}

        <div
          key={from}
          className={swipeStageClass}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          style={swipeStageStyle}
        >
          {/* Con số chính + thanh "heo đất": tiền vào đã chi bao nhiêu, còn giữ được bao nhiêu */}
          <div className="card rp-hero">
            <button type="button" className="rp-link" onClick={() => setScreen('expense')}>
              <small>Bạn đã chi</small>
              <strong>{money(totalExpense)}</strong>
            </button>
            <div className="rp-pig-row">
              <div className="rp-track" aria-hidden>
                <div
                  className={netIncome < 0 ? 'over' : ''}
                  style={{ width: `${totalIncome > 0 ? Math.min(100, (totalExpense / totalIncome) * 100) : totalExpense > 0 ? 100 : 0}%` }}
                />
              </div>
              <span className={`rp-pig ${netIncome < 0 ? 'over' : ''}`}>
                <PiggyBank size={22} aria-hidden />
              </span>
            </div>
            <div className="rp-pig-note">
              {totalIncome <= 0 ? (
                'Chưa có tiền vào trong kỳ này'
              ) : netIncome < 0 ? (
                `Chi vượt tiền vào ${money(-netIncome)}`
              ) : (
                <>
                  <span className="mut">Đã chi {100 - keptPct}%</span>
                  <span className="inc">Heo giữ {keptPct}%</span>
                </>
              )}
            </div>
            <div className="rp-pair">
              <button type="button" className="rp-link" onClick={() => setScreen('income')}>
                <small>Tiền vào</small>
                <b className="inc">{money(totalIncome)}</b>
              </button>
              <button type="button" className="rp-link" onClick={() => setScreen('net')}>
                <small>{netIncome >= 0 ? 'Dư ra' : 'Thiếu hụt'}</small>
                <b className={netIncome >= 0 ? '' : 'exp'}>{money(Math.abs(netIncome))}</b>
              </button>
            </div>
          </div>

          <div className="rp-pair" style={{ marginBottom: 14 }}>
            <div className="card rp-tile">
              <small>TB mỗi ngày</small>
              <b>{money(totalExpense / periodDays)}</b>
              <small>{monthTxs.filter(t => t.type !== 'transfer').length} khoản thu chi</small>
            </div>
            <div className="card rp-tile">
              <small>Ngày tiêu nhiều nhất</small>
              <b>{topDay ? fmtDmy(topDay[0]).slice(0, resolvedRange.isMonthMode ? 5 : 10) : '—'}</b>
              <small>{topDay ? money(topDay[1]) : 'Chưa có khoản chi'}</small>
            </div>
          </div>

          {resolvedRange.isMonthMode && (
            <>
              <div className="rp-head">
                <b>Lịch chi tiêu</b>
                <small className="mut" style={{ fontSize: 13 }}>mỗi ô: tiền vào − tiền ra</small>
              </div>
              <div className="card" style={{ padding: 8 }}>
                <FlowCalendar month={cur} txs={reportableTxs} cats={cats} onSelectTx={setViewingTx} />
              </div>
            </>
          )}

          {/* Tiền đi đâu? – vạch dọc trên mỗi thanh = mức thường chi (TB 3 tháng trước) */}
          <div className="rp-head">
            <b>{flowTab === 'expense' ? 'Tiền đi đâu?' : 'Tiền từ đâu?'}</b>
            <div className="seg" role="tablist" style={{ width: 132 }}>
              {(['expense', 'income'] as const).map(k => (
                <button key={k} type="button" role="tab" aria-selected={flowTab === k} className={flowTab === k ? 'on' : ''} onClick={() => setFlowTab(k)}>
                  {k === 'expense' ? 'Chi' : 'Thu'}
                </button>
              ))}
            </div>
          </div>
          <div className="card" style={{ padding: '6px 14px' }}>
            {flowCats.length === 0 && <div className="empty">Chưa có phát sinh trong giai đoạn này</div>}
            {flowCats.slice(0, 6).map(c => {
              const avg = usual?.get(c.id) ?? 0
              const diff = c.amount - avg
              const [parent, child] = c.name.split(' › ') // tên nhóm con lên trước; nhóm cha ở dòng phụ khi còn chỗ
              return (
                <button
                  key={c.id}
                  type="button"
                  className="rp-link rp-cat"
                  onClick={() => {
                    setExpandedKey(`cat-${c.id}`)
                    setScreen(flowTab)
                  }}
                >
                  <span className="ico round" style={{ background: c.color + '28' }}>{c.icon}</span>
                  <span className="rp-cat-body">
                    <span className="rp-line">
                      <span className="rp-name">{child ?? parent}</span>
                      <b>{money(c.amount)}</b>
                    </span>
                    <span className="rp-track" aria-hidden>
                      <span style={{ width: `${Math.max(2, (c.amount / flowMax) * 100)}%`, background: c.color }} />
                      {avg > 0 && <i style={{ left: `${(avg / flowMax) * 100}%` }} />}
                    </span>
                    <span className="rp-line mut">
                      <small className="rp-name">{c.pct}%{child && avg <= 0 ? ` · ${parent}` : ''}</small>
                      {avg > 0 && (
                        <small className={flowTab === 'expense' && diff >= 1000 ? 'exp' : ''}>
                          {Math.abs(diff) < 1000 ? 'bằng mức thường' : `${diff > 0 ? 'hơn' : 'dưới'} mức thường ${moneyShort(Math.abs(diff)).replace(' ', '')}`}
                        </small>
                      )}
                    </span>
                  </span>
                </button>
              )
            })}
            {flowCats.length > 0 && (
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <button type="button" className="link-green" style={{ background: 'none', border: 0 }} onClick={() => setScreen(flowTab)}>
                  Xem chi tiết {flowCats.length > 6 ? `cả ${flowCats.length} nhóm` : ''}
                </button>
              </div>
            )}
          </div>
          {usual && usual.size > 0 && (
            <div className="mut rp-legend">
              <i aria-hidden /> Vạch: mức thường {flowTab === 'expense' ? 'chi' : 'thu'} mỗi tháng (trung bình 3 tháng trước)
            </div>
          )}

          <div className="card" style={{ display: 'grid', gap: 6 }}>
            {(
              [
                ['Số dư đầu kỳ', openingBalance],
                ['Số dư cuối kỳ', closingBalance],
                ['Số dư hiện tại', currentTotalBalance],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="rp-line">
                <span className="mut">{label}</span>
                <b>{money(v)}</b>
              </div>
            ))}
          </div>

          {/* Card 3: Báo cáo Phân bổ & Rút Quỹ Tiết Kiệm (nếu có giao dịch trong kỳ) */}
          {savingsPeriodTxs.length > 0 && (
            <div className="card" style={{ marginTop: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <b style={{ fontSize: 17 }}>🐷 Phân bổ & Rút Quỹ Tiết Kiệm</b>
                <span className="pill-tag" style={{ background: 'rgba(16, 185, 129, 0.16)', color: 'var(--acc)' }}>
                  {savingsPeriodTxs.length} giao dịch
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
                <div className="group-stat-box" style={{ cursor: 'default' }}>
                  <div>
                    <div className="mut" style={{ fontSize: 13 }}>
                      Đã phân bổ
                    </div>
                    <b style={{ color: 'var(--acc)', fontSize: 16 }}>+{money(totalSavingsAllocated)}</b>
                  </div>
                </div>

                <div className="group-stat-box" style={{ cursor: 'default' }}>
                  <div>
                    <div className="mut" style={{ fontSize: 13 }}>
                      Đã rút bớt
                    </div>
                    <b style={{ color: 'var(--warn)', fontSize: 16 }}>-{money(totalSavingsWithdrawn)}</b>
                  </div>
                </div>
              </div>

              {/* Danh sách các lần phân bổ / rút trong giai đoạn này */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {savingsPeriodTxs.map(t => {
                  const isAlloc = t.savingsAction === 'allocate'
                  const f = fMap.get(t.fundId)
                  return (
                    <div
                      className="tap"
                      key={t.id}
                      onClick={() => setViewingTx(t)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'color-mix(in srgb, var(--card) 92%, #000)',
                        border: '1px solid var(--bd)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <div
                          className="ico round"
                          style={{
                            width: 36,
                            height: 36,
                            fontSize: 18,
                            background: isAlloc ? '#10b98125' : '#f59e0b25',
                            flexShrink: 0,
                          }}
                        >
                          {t.savingsGoalIcon || '🎯'}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {isAlloc ? `Phân bổ: ${t.savingsGoalName ?? 'Kế hoạch'}` : `Rút từ: ${t.savingsGoalName ?? 'Kế hoạch'}`}
                          </div>
                          <small className="mut" style={{ fontSize: 12, display: 'block' }}>
                            {fmtDmy(t.date)} · {f?.name ?? 'Ví Tiết Kiệm'}{t.note ? ' · ' + t.note : ''}
                          </small>
                        </div>
                      </div>
                      <b style={{ fontSize: 14, color: isAlloc ? 'var(--acc)' : 'var(--warn)', flexShrink: 0, marginLeft: 8 }}>
                        {isAlloc ? '+' : '-'}{money(t.amount)}
                      </b>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
        {showTimeModal && (
          <TimeRangeModal
            filter={effectiveFilter}
            onChange={next => {
              setCur(next.month)
              if (setTimeFilter) setTimeFilter(next)
            }}
            onClose={() => setShowTimeModal(false)}
          />
        )}
        {viewingTx && (
          <TxDetailModal
            tx={viewingTx}
            onClose={() => setViewingTx(null)}
            onEdit={t => {
              setViewingTx(null)
              setEditTx(t)
            }}
            onDuplicate={draft => {
              setViewingTx(null)
              setDraftTx(draft)
            }}
          />
        )}
        {editTx && <TxForm tx={editTx} onClose={() => setEditTx(null)} />}
        {draftTx && <TxForm draft={draftTx} onClose={() => setDraftTx(null)} />}
      </div>
    </div>
  )
}
