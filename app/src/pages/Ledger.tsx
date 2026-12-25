import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import EmptyState from '../components/EmptyState'
import { CalendarDays, ChartNoAxesColumn, ChevronLeft, ChevronRight, ReceiptText, Search, X } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from 'date-fns'
import { vi } from 'date-fns/locale'
import { db, type Category, type Fund, type Tx } from '../db'
import {
  effectOn,
  fmtDmy,
  getMonthTabLabel,
  getFlowFundIds,
  getIncludedFunds,
  isBalanceAdjustment,
  money,
  moneySigned,
  monthLabel,
  resolveTimeRange,
  type TimeFilter,
  defaultTxDate,
  txFormPageDefaults,
  ymd,
} from '../lib'
import TxForm, { type TxFormDraft } from '../components/TxForm'
import { TxRow } from '../components/ListRows'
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
  const [showAdjust, setShowAdjust] = useState(false)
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

  // Số dư (tất cả thời gian) của phạm vi ví đang chọn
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

  const { days, adjustments } = useMemo(() => {
    const m = new Map<string, Tx[]>()
    const sorted = [...shown].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
    sorted.filter(t => !isBalanceAdjustment(t)).forEach(t => m.set(t.date, [...(m.get(t.date) ?? []), t]))
    return { days: [...m.entries()], adjustments: sorted.filter(isBalanceAdjustment) }
  }, [shown])
  // Đang tìm kiếm thì mở sẵn, để không báo thiếu kết quả
  const adjustOpen = showAdjust || !!q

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
          <span className="tap" onClick={() => setShowTimeModal(true)} style={{ cursor: 'pointer' }}>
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
        {/* Số dư, đầu kỳ/cuối kỳ và lối vào báo cáo, lịch */}
        <div className="card rp-hero">
          <small className="mut">Số dư hiện tại</small>
          <strong>{money(currentTotalBalance)}</strong>
          <div className="rp-line lg-net">
            <span className="mut">Thay đổi trong kỳ</span>
            <b className={netChange > 0 ? 'inc' : netChange < 0 ? 'exp' : ''}>{moneySigned(netChange)}</b>
          </div>
          <div className="rp-pair">
            <span>
              <small className="mut">Số dư đầu</small>
              <b>{money(openingBalance)}</b>
            </span>
            <span>
              <small className="mut">Số dư cuối</small>
              <b>{money(closingBalance)}</b>
            </span>
          </div>
          <div className="ledger-actions">
            <button type="button" className="btn" onClick={() => setShowReport(true)}>
              <ChartNoAxesColumn size={18} aria-hidden /> Xem báo cáo
            </button>
            <button type="button" className="btn" onClick={() => setShowCalendar(true)}>
              <CalendarDays size={18} aria-hidden /> Lịch chi tiêu
            </button>
          </div>
        </div>

        {shown.length === 0 && (
          <EmptyState
            icon={ReceiptText}
            title={`Chưa có giao dịch (${resolvedRange.label})`}
            hint="Ghi lại khoản chi/thu đầu tiên, hoặc chọn tháng khác bằng mũi tên phía trên."
          />
        )}

        {/* Mỗi ngày một thẻ */}
        {days.map(([d, list]) => {
          const net = list.reduce(
            (s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0),
            0,
          )
          return (
            <section key={d}>
              <div className="rp-head lg-day">
                <b>
                  {format(parseISO(d), 'EEEE', { locale: vi })} <span className="mut">{fmtDmy(d).slice(0, from.slice(0, 4) === to.slice(0, 4) ? 5 : 10)}</span>
                </b>
                <b className={net > 0 ? 'inc' : 'mut'}>{moneySigned(net)}</b>
              </div>
              <div className="card" style={{ padding: '2px 14px' }}>
                {list.map(t => (
                  <TxRow key={t.id} t={t} cats={cMap} funds={fMap} onClick={() => setViewingTx(t)} />
                ))}
              </div>
            </section>
          )
        })}

        {/* Khoản cân đối số dư: không lẫn vào danh sách ngày, vẫn tra và sửa được ở đây */}
        {adjustments.length > 0 && (
          <section>
            <div className="rp-head lg-day">
              <b className="mut">Không tính vào báo cáo ({adjustments.length})</b>
              {!q && (
                <button type="button" className="link-green ov-link" aria-expanded={adjustOpen} onClick={() => setShowAdjust(v => !v)}>
                  {adjustOpen ? 'Ẩn' : 'Xem'}
                </button>
              )}
            </div>
            {adjustOpen && (
              <div className="card" style={{ padding: '2px 14px' }}>
                {adjustments.map(t => (
                  <TxRow key={t.id} t={t} cats={cMap} funds={fMap} day={fmtDmy(t.date).slice(0, from.slice(0, 4) === to.slice(0, 4) ? 5 : 10)} onClick={() => setViewingTx(t)} />
                ))}
              </div>
            )}
          </section>
        )}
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
