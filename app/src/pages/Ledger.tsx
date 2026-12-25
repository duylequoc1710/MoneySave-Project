import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import EmptyState from '../components/EmptyState'
import { CalendarDays, ChevronLeft, ChevronRight, ReceiptText, Search, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import { db, type Category, type Fund, type Tx } from '../db'
import {
  effectOn,
  getMonthTabLabel,
  getFlowFundIds,
  getIncludedFunds,
  money,
  moneySigned,
  monthLabel,
  resolveTimeRange,
  type TimeFilter,
  defaultTxDate,
  txFormPageDefaults,
  txTimeLabel,
  ymd,
} from '../lib'
import TxForm, { type TxFormDraft } from '../components/TxForm'
import TxDetailModal from '../components/TxDetailModal'
import FlowCalendarModal from '../components/FlowCalendarModal'
import PeriodReport from '../components/PeriodReport'
import { WalletSelectorPill } from '../components/WalletPickerModal'
import TimeRangeModal from '../components/TimeRangeModal'

const NO_TXS: Tx[] = []
const NO_FUNDS: Fund[] = []
const NO_CATS: Category[] = []

export default function Ledger() {
  const [nowMonth] = useState(() => startOfMonth(new Date()))
  const [cur, setCur] = useState(nowMonth)
  const [timeFilter, setTimeFilter] = useState<TimeFilter>(() => ({
    mode: 'month',
    month: nowMonth,
    startDate: ymd(nowMonth),
    endDate: ymd(endOfMonth(nowMonth)),
  }))
  const [showTimeModal, setShowTimeModal] = useState(false)
  const [q, setQ] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  const [fundFilter, setFundFilter] = useState(0) // 0 = Tổng cộng
  const [viewingTx, setViewingTx] = useState<Tx | null>(null)
  const [edit, setEdit] = useState<Tx | null>(null)
  const [draftTx, setDraftTx] = useState<TxFormDraft | null>(null)
  const [showReport, setShowReport] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [slideDir, setSlideDir] = useState<'next' | 'prev' | null>(null)
  const [dragOffsetX, setDragOffsetX] = useState(0)

  const swipeRef = useRef<{
    startX: number
    startY: number
    startTime: number
    lockedAxis: 'x' | 'y' | null
    dx: number
  } | null>(null)

  const allTxs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)
  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)

  const fMap = useMemo(() => new Map(funds.map(f => [f.id!, f])), [funds])
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])

  const resolvedRange = useMemo(() => resolveTimeRange(timeFilter), [timeFilter])
  const from = resolvedRange.from
  const to = resolvedRange.to
  // Nút "Thêm giao dịch" khi đang xem tháng khác → ngày mặc định nằm trong tháng đó
  useEffect(() => {
    txFormPageDefaults.date = defaultTxDate(from, to, ymd(new Date()))
    return () => {
      txFormPageDefaults.date = null
    }
  }, [from, to])

  function selectMonth(nextM: Date, direction?: 'next' | 'prev') {
    const dir =
      direction ??
      (nextM.getTime() > cur.getTime() ? 'next' : nextM.getTime() < cur.getTime() ? 'prev' : undefined)
    if (dir) {
      setSlideDir(dir)
    }
    setDragOffsetX(0)
    setCur(nextM)
    setTimeFilter({
      mode: 'month',
      month: nextM,
      startDate: ymd(startOfMonth(nextM)),
      endDate: ymd(endOfMonth(nextM)),
    })
  }

  const activeFunds = useMemo(() => getIncludedFunds(funds, fundFilter), [funds, fundFilter])
  const activeFundIds = useMemo(() => new Set(activeFunds.map(f => f.id!)), [activeFunds])
  // Chế độ Tổng cộng: hiển thị cả chi tiêu/thu của thẻ tín dụng (dù thẻ "Không tính vào tổng")
  const flowFundIds = useMemo(() => getFlowFundIds(funds, fundFilter), [funds, fundFilter])

  const effectOnSelection = useCallback((t: Tx) => activeFunds.reduce((s, f) => s + effectOn(t, f.id!), 0), [activeFunds])

  // Số dư hiện tại (tất cả thời gian) của phạm vi ví đang chọn
  const currentTotalBalance = useMemo(() => {
    const init = activeFunds.reduce((s, f) => s + f.initialBalance, 0)
    return init + allTxs.reduce((s, t) => s + effectOnSelection(t), 0)
  }, [activeFunds, allTxs, effectOnSelection])

  // Số dư đầu kỳ & Số dư cuối kỳ chuẩn MoneySave
  const { openingBalance, closingBalance, netChange } = useMemo(() => {
    const init = activeFunds.reduce((s, f) => s + f.initialBalance, 0)
    const beforePeriod = allTxs.filter(t => t.date < from).reduce((s, t) => s + effectOnSelection(t), 0)
    const inPeriod = allTxs
      .filter(t => t.date >= from && t.date <= to)
      .reduce((s, t) => s + effectOnSelection(t), 0)
    const open = init + beforePeriod
    const close = open + inPeriod
    return { openingBalance: open, closingBalance: close, netChange: inPeriod }
  }, [activeFunds, allTxs, from, to, effectOnSelection])

  const shown = useMemo(() => {
    return allTxs.filter(
      t =>
        t.date >= from &&
        t.date <= to &&
        (((t.type === 'income' || t.type === 'expense') && flowFundIds.has(t.fundId)) ||
          activeFundIds.has(t.fundId) ||
          (t.toFundId != null && activeFundIds.has(t.toFundId)) ||
          (t.savingsAction != null && (fundFilter === 0 || activeFundIds.has(t.fundId)))) &&
        (!q ||
          (
            t.note +
            ' ' +
            (cMap.get(t.categoryId ?? -1)?.name ?? '') +
            ' ' +
            (t.savingsGoalName ?? '')
          )
            .toLowerCase()
            .includes(q.toLowerCase())),
    )
  }, [allTxs, from, to, activeFundIds, flowFundIds, fundFilter, q, cMap])

  const days = useMemo(() => {
    const m = new Map<string, Tx[]>()
    const sorted = [...shown].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    sorted.forEach(t => m.set(t.date, [...(m.get(t.date) ?? []), t]))
    return [...m.entries()]
  }, [shown])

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
      // Hiệu ứng kéo đàn hồi mượt mà theo ngón tay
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
        // Vuốt sang trái -> sang Tháng kế tiếp
        selectMonth(tabRight, 'next')
      } else {
        // Vuốt sang phải -> về Tháng trước
        selectMonth(tabLeft, 'prev')
      }
    } else {
      setDragOffsetX(0)
    }
  }

  return (
    <>
      {/* Thanh chọn Lịch thời gian & Ví trên đỉnh kiểu MoneySave */}
      <div className="ledger-topbar">
        <button
          type="button"
          className={`icon-btn ${!resolvedRange.isMonthMode ? 'active-cal' : ''}`}
          onClick={() => setShowTimeModal(true)}
          title="Chọn khoảng thời gian lọc chi tiết"
          aria-label="Chọn khoảng thời gian"
        >
          <CalendarDays size={22} />
        </button>

        <WalletSelectorPill
          fundFilter={fundFilter}
          onChange={setFundFilter}
          funds={funds}
          txs={allTxs}
        />

        <button
          type="button"
          className="icon-btn"
          onClick={() => setShowSearch(s => !s)}
          title="Tìm kiếm"
          aria-label="Tìm kiếm"
        >
          <Search size={22} />
        </button>
      </div>

      {showSearch && (
        <input
          className="search"
          placeholder="Tìm theo ghi chú, mục tiêu hoặc tên nhóm…"
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      )}

      {/* Số dư trung tâm */}
      <div style={{ textAlign: 'center', margin: '6px 0 12px' }}>
        <div className="mut" style={{ fontSize: 13 }}>
          Số dư
        </div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>{money(currentTotalBalance)}</div>
      </div>

      {/* Thanh chuyển tháng dạng trượt cửa sổ (Windowed Month Tabs) chuẩn MoneySave */}
      {resolvedRange.isMonthMode ? (
        <div
          className="ml-month-tabs"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <button className="m-arrow" onClick={() => selectMonth(tabLeft, 'prev')} title="Tháng trước" aria-label="Tháng trước">
            <ChevronLeft size={20} />
          </button>
          <button
            className="m-tab"
            onClick={() => selectMonth(tabLeft, 'prev')}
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
            onClick={() => selectMonth(tabCenter)}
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
            onClick={() => selectMonth(tabRight, 'next')}
            title={monthLabel(tabRight)}
            style={
              dragOffsetX !== 0
                ? { transform: `translate3d(${dragOffsetX * 0.35}px, 0, 0)` }
                : undefined
            }
          >
            {getMonthTabLabel(tabRight, nowMonth)}
          </button>
          <button className="m-arrow" onClick={() => selectMonth(tabRight, 'next')} title="Tháng kế tiếp" aria-label="Tháng kế tiếp">
            <ChevronRight size={20} />
          </button>
        </div>
      ) : (
        <div className="active-range-banner">
          <span onClick={() => setShowTimeModal(true)} style={{ cursor: 'pointer' }}>
            <CalendarDays size="1.1em" /> Khoảng lọc: <b>{resolvedRange.label}</b>
          </span>
          <button
            type="button"
            className="range-reset-btn"
            onClick={() => selectMonth(nowMonth)}
          >
            <X size="1em" /> Về theo tháng
          </button>
        </div>
      )}

      {/* Vùng nội dung hỗ trợ vuốt ngang chuyển tháng mượt mà */}
      <div
        key={from}
        className={`ledger-swipe-stage ${slideDir === 'next' ? 'slide-next' : slideDir === 'prev' ? 'slide-prev' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={
          dragOffsetX !== 0
            ? {
                transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                transition: 'none',
              }
            : undefined
        }
      >
        {/* Bảng Số dư đầu / Số dư cuối */}
        <div className="card" style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <span className="mut">Số dư đầu</span>
            <b>{moneySigned(openingBalance)}</b>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 8 }}>
            <span className="mut">Số dư cuối</span>
            <b>{moneySigned(closingBalance)}</b>
          </div>
          <div
            style={{
              borderTop: '1px solid var(--bd)',
              paddingTop: 8,
              textAlign: 'right',
              fontWeight: 700,
              fontSize: 16,
            }}
          >
            <span className={netChange > 0 ? 'inc' : netChange < 0 ? 'exp' : ''}>{moneySigned(netChange)}</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px 20px', marginTop: 10 }}>
            <button
              className="link-green"
              style={{ background: 'none', border: 0, fontSize: 15, fontWeight: 500 }}
              onClick={() => setShowReport(true)}
            >
              Xem báo cáo cho giai đoạn này
            </button>
            <button
              className="link-green"
              style={{ background: 'none', border: 0, fontSize: 15, fontWeight: 500 }}
              onClick={() => setShowCalendar(true)}
            >
              <CalendarDays size="1.1em" aria-hidden style={{ verticalAlign: '-0.15em' }} /> Lịch chi tiêu
            </button>
          </div>
        </div>

        {days.length === 0 && (
          <EmptyState
            icon={ReceiptText}
            title={`Chưa có giao dịch (${resolvedRange.label})`}
            hint="Ghi lại khoản chi/thu đầu tiên, hoặc chọn tháng khác bằng mũi tên phía trên."
          />
        )}

        {/* Danh sách từng ngày (mỗi ngày 1 thẻ chuẩn MoneySave) */}
        {days.map(([d, list]) => {
          const parsed = parseISO(d)
          const dayNum = format(parsed, 'dd')
          const weekday = format(parsed, 'EEEE', { locale: vi })
          const monthYear = format(parsed, "'tháng' M yyyy", { locale: vi })
          const net = list.reduce(
            (s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0),
            0,
          )

          return (
            <div className="card day-card" key={d}>
              <div className="day-card-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="day-big-num">{dayNum}</span>
                  <div>
                    <div style={{ fontWeight: 600, textTransform: 'capitalize', fontSize: 14 }}>{weekday}</div>
                    <div className="mut" style={{ fontSize: 12 }}>
                      {monthYear}
                    </div>
                  </div>
                </div>
                <b style={{ fontSize: 16 }}>{moneySigned(net)}</b>
              </div>

              {list.map(t => {
                const c = cMap.get(t.categoryId ?? -1)
                const f = fMap.get(t.fundId)
                const isT = t.type === 'transfer'
                const isSavingsAlloc = t.savingsAction === 'allocate'
                const isSavingsWithdraw = t.savingsAction === 'withdraw'

                if (isSavingsAlloc || isSavingsWithdraw) {
                  const goalLabel = t.savingsGoalName || 'Kế hoạch tiết kiệm'
                  const goalIcon = t.savingsGoalIcon || '🎯'
                  return (
                    <div className="row" key={t.id} onClick={() => setViewingTx(t)} style={{ cursor: 'pointer' }}>
                      <div
                        className="ico round"
                        style={{
                          background: isSavingsAlloc ? '#10b98128' : '#f59e0b28',
                          position: 'relative',
                        }}
                      >
                        {goalIcon}
                        {f && <span className="wallet-mini-badge">{f.icon}</span>}
                      </div>
                      <div className="grow">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <b>{isSavingsAlloc ? `Phân bổ: ${goalLabel}` : `Rút mục tiêu: ${goalLabel}`}</b>
                          <span
                            className="pill-tag"
                            style={{
                              background: isSavingsAlloc ? 'rgba(16, 185, 129, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                              color: isSavingsAlloc ? 'var(--inc)' : 'var(--warn)',
                            }}
                          >
                            {isSavingsAlloc ? 'Ví TK → Mục tiêu' : 'Mục tiêu → Ví TK'}
                          </span>
                        </div>
                        <small>
                          {isSavingsAlloc
                            ? `${f?.name ?? 'Ví Tiết Kiệm'} → 🎯 ${goalLabel}${t.note ? ' · ' + t.note : ''}`
                            : `🎯 ${goalLabel} → ${f?.name ?? 'Ví Tiết Kiệm'}${t.note ? ' · ' + t.note : ''}`}
                        </small>
                      </div>
                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <b className={isSavingsAlloc ? 'inc' : ''} style={!isSavingsAlloc ? { color: 'var(--warn)' } : undefined}>
                          {isSavingsAlloc ? '+' : '-'}{money(t.amount)}
                        </b>
                        <small style={{ display: 'block', fontSize: 12, color: 'var(--mut)' }}>
                          {isSavingsAlloc ? 'vào mục tiêu' : 'hoàn về ví TK'}
                        </small>
                      </div>
                    </div>
                  )
                }

                return (
                  <div className="row" key={t.id} onClick={() => setViewingTx(t)} style={{ cursor: 'pointer' }}>
                    <div
                      className="ico round"
                      style={{ background: (c?.color ?? '#64748b') + '28', position: 'relative' }}
                    >
                      {isT ? '🔁' : (c?.icon ?? '❓')}
                      {f && <span className="wallet-mini-badge">{f.icon}</span>}
                    </div>
                    <div className="grow">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <b>{isT ? 'Chuyển quỹ' : (c?.name ?? 'Không nhóm')}</b>
                        {t.recurringId && <span className="pill-tag">Định kỳ</span>}
                      </div>
                      <small>
                        {[
                          txTimeLabel(t),
                          isT ? `${f?.name ?? ''} → ${fMap.get(t.toFundId ?? -1)?.name ?? ''}${t.note ? ' · ' + t.note : ''}` : t.note || f?.name || '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </div>
                    <b className={t.type === 'income' ? 'inc' : t.type === 'expense' ? 'exp' : 'mut'}>
                      {money(t.amount)}
                    </b>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>

      {viewingTx && (
        <TxDetailModal
          tx={viewingTx}
          onClose={() => setViewingTx(null)}
          onEdit={t => {
            setViewingTx(null)
            setEdit(t)
          }}
          onDuplicate={draft => {
            setViewingTx(null)
            setDraftTx(draft)
          }}
        />
      )}
      {edit && <TxForm tx={edit} onClose={() => setEdit(null)} />}
      {draftTx && <TxForm draft={draftTx} onClose={() => setDraftTx(null)} />}
      {showTimeModal && (
        <TimeRangeModal
          filter={timeFilter}
          onChange={next => {
            setTimeFilter(next)
            setCur(next.month)
          }}
          onClose={() => setShowTimeModal(false)}
        />
      )}
      {showCalendar && (
        <FlowCalendarModal
          month={cur}
          allTxs={allTxs}
          funds={funds}
          cats={cats}
          fundFilter={fundFilter}
          onSelectTx={setViewingTx}
          onClose={() => setShowCalendar(false)}
        />
      )}
      {showReport && (
        <PeriodReport
          cur={cur}
          setCur={setCur}
          timeFilter={timeFilter}
          setTimeFilter={setTimeFilter}
          fundFilter={fundFilter}
          setFundFilter={setFundFilter}
          allTxs={allTxs}
          funds={funds}
          cats={cats}
          onClose={() => setShowReport(false)}
        />
      )}
    </>
  )
}
