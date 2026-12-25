import { useMemo, useState } from 'react'
import EmptyState from '../components/EmptyState'
import { ChevronRight, Eye, EyeOff, PieChart, PiggyBank, ReceiptText, RefreshCw, Search } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { addMonths, endOfMonth, format, getDaysInMonth, startOfMonth, startOfWeek } from 'date-fns'
import { db, upcomingRecurringTxs, type Budget, type Category, type Fund, type SavingsGoal, type Tx } from '../db'
import {
  analyzeCreditFund,
  analyzeSavingsGoal,
  computeSpendable,
  effectOn,
  filterReportableTxs,
  fmtDmy,
  fullViDate,
  getCategoryFullName,
  getFlowFundIds,
  getIncludedFunds,
  money,
  monthKey,
  type TimeFilter,
  txTimeLabel,
  ymd,
} from '../lib'
import TxForm, { type TxFormDraft } from '../components/TxForm'
import TxDetailModal from '../components/TxDetailModal'
import PeriodReport from '../components/PeriodReport'
import SpendableModal from '../components/SpendableModal'
import SmartInsightsModal from '../components/SmartInsightsModal'
import CreditCardDetailModal from '../components/CreditCardDetailModal'
import SavingsGoalsModal from '../components/SavingsGoalsModal'
import GlobalSearchModal from '../components/GlobalSearchModal'
import { showAlert, showPrompt } from '../components/AppDialog'
import { syncNowSmart } from '../cloudSync'
import { processRecurringTransactions } from '../db'
import { computeSmartInsights } from '../smartInsights'

const NO_TXS: Tx[] = []
const NO_FUNDS: Fund[] = []
const NO_CATS: Category[] = []
const NO_BUDGETS: Budget[] = []
const NO_GOALS: SavingsGoal[] = []

export default function Overview() {
  const nav = useNavigate()
  const [hideBalance, setHideBalance] = useState(false)
  const [showSpendable, setShowSpendable] = useState(false)
  const [insightIdx, setInsightIdx] = useState(0)
  const [showInsightsModal, setShowInsightsModal] = useState(false)
  const [trendTab, setTrendTab] = useState<'expense' | 'income'>('expense')
  // Thẻ gộp "Giao dịch gần đây" + "Chi nhiều nhất" (tuần/tháng) để trang Tổng quan gọn hơn
  const [listTab, setListTab] = useState<'recent' | 'week' | 'month'>('recent')
  const topScope = listTab === 'week' ? 'week' : 'month'
  const [viewingTx, setViewingTx] = useState<Tx | null>(null)
  const [viewingCreditFundId, setViewingCreditFundId] = useState<number | null>(null)
  const [showSavingsModal, setShowSavingsModal] = useState(false)
  const [showGlobalSearch, setShowGlobalSearch] = useState(false)
  const [isReloading, setIsReloading] = useState(false)
  const [editTx, setEditTx] = useState<Tx | null>(null)
  const [payDraft, setPayDraft] = useState<TxFormDraft | null>(null)
  const [today] = useState(() => new Date())
  const [reportScreen, setReportScreen] = useState<'main' | 'expense' | 'income' | 'net' | null>(null)
  const [reportCur, setReportCur] = useState(() => startOfMonth(new Date()))
  const [reportFundFilter, setReportFundFilter] = useState(0)
  const [reportTimeFilter, setReportTimeFilter] = useState<TimeFilter>(() => {
    const m = startOfMonth(new Date())
    return {
      mode: 'month',
      month: m,
      startDate: ymd(m),
      endDate: ymd(endOfMonth(m)),
    }
  })

  function openReport(screen: 'main' | 'expense' | 'income' | 'net') {
    const m = startOfMonth(today)
    setReportCur(m)
    setReportTimeFilter({
      mode: 'month',
      month: m,
      startDate: ymd(m),
      endDate: ymd(endOfMonth(m)),
    })
    setReportScreen(screen)
  }

  const txs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)
  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], NO_BUDGETS)
  const savingsGoals = useLiveQuery(
    () => db.savingsGoals.toArray().catch(() => NO_GOALS),
    [],
    NO_GOALS,
  )
  const recurrings = useLiveQuery(
    () => db.recurrings.toArray().catch(() => []),
    [],
    [],
  )

  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])
  const fMap = useMemo(() => new Map(funds.map(f => [f.id!, f])), [funds])

  const balanceOf = (f: Fund, list = txs) => f.initialBalance + list.reduce((a, t) => a + effectOn(t, f.id!), 0)
  const txsToToday = useMemo(() => txs.filter(t => t.date <= ymd(today)), [txs, today])
  // Chỉ các ví "Tính vào tổng" (!excludeFromTotal) mới được đưa vào Tổng số dư & Báo cáo tổng hợp
  const includedFunds = useMemo(() => getIncludedFunds(funds, 0).filter(f => !f.archived), [funds])
  const spendable = useMemo(
    () => computeSpendable(funds, txs, upcomingRecurringTxs(recurrings, funds, txs, ymd(today), ymd(endOfMonth(today))), savingsGoals, today),
    [funds, txs, recurrings, savingsGoals, today],
  )
  const reportableTxs = useMemo(() => filterReportableTxs(txs, funds, 0), [txs, funds])

  const thisMonthKey = monthKey(today)
  const daysInThisMonth = getDaysInMonth(today)
  const currentDayNum = today.getDate()

  // Thống kê tháng này (chỉ tính các ví trong Tổng & giao dịch được tính vào báo cáo)
  const thisMonthTxs = useMemo(() => reportableTxs.filter(t => t.date.startsWith(thisMonthKey)), [reportableTxs, thisMonthKey])

  const thisMonthExpense = thisMonthTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0)
  const thisMonthIncome = thisMonthTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0)

  const weekStart = ymd(startOfWeek(today, { weekStartsOn: 1 }))

  const smartInsights = useMemo(
    () => computeSmartInsights({ txs, funds, cats, budgets, today }),
    [txs, funds, cats, budgets, today],
  )

  const insight = smartInsights.heroCards[insightIdx % smartInsights.heroCards.length]
  const { forecast } = smartInsights
  const paceColor = `var(--${forecast.paceStatus === 'overpace' ? 'exp' : forecast.paceStatus === 'watch' ? 'warn' : 'inc'})`

  // Thanh heo đất: phần tiền trong ví phải giữ lại (nợ thẻ, khoản ghi trước, định kỳ, tiết kiệm)
  const reserved = spendable.inWallet - spendable.free
  const reservedPct =
    spendable.free < 0 ? 100 : spendable.inWallet > 0 ? Math.min(100, Math.round((reserved / spendable.inWallet) * 100)) : 0
  const show = (n: number) => (hideBalance ? '•••••• ₫' : money(n))

  async function handleQuickBudget(categoryId: number, suggestedLimit: number) {
    const c = cMap.get(categoryId)
    if (!c) return
    const existing = budgets.find(b => b.categoryId === categoryId)
    const v = await showPrompt({
      title: `Hạn mức tháng · ${c.name}`,
      message: 'Đặt trần ngân sách tháng cho nhóm này để kiểm soát tốc độ chi tiêu (để trống hoặc 0 để xoá):',
      icon: c.icon,
      defaultValue: String(existing?.limit ?? suggestedLimit),
      placeholder: 'Ví dụ: 1,500,000',
      unit: '₫',
      numeric: true,
      quickAmounts: [500_000, 1_000_000, 1_500_000, 2_000_000, 3_000_000, 5_000_000],
      allowClearZero: Boolean(existing?.limit),
      confirmText: 'Lưu hạn mức',
    })
    if (v === null) return
    const n = Number(v.replace(/[^\d]/g, ''))
    if (!n) {
      if (existing?.id) await db.budgets.delete(existing.id)
      return
    }
    if (existing?.id) await db.budgets.put({ ...existing, limit: n })
    else await db.budgets.add({ categoryId, limit: n })
    await showAlert({
      title: 'Đã kích hoạt hạn mức',
      message: `Đã đặt trần ngân sách tháng cho "${c.name}" ở mức ${money(n)}.`,
      icon: '🎯',
      tone: 'success',
    })
  }

  function handleQuickTransferSaving(amount: number) {
    const fromId = cashFunds[0]?.id ?? funds[0]?.id
    const toId =
      smartInsights.net.savingFundId &&
      smartInsights.net.savingFundId !== fromId
        ? smartInsights.net.savingFundId
        : funds.find(f => !f.archived && f.id !== fromId)?.id
    setPayDraft({
      type: 'transfer',
      amount,
      fundId: fromId,
      toFundId: toId ?? null,
      note: `Chuyển tiết kiệm tháng ${smartInsights.monthStr}`,
    })
  }

  // Dữ liệu biểu đồ xu hướng lũy kế theo ngày trong tháng (Tháng này vs TB 3 tháng trước)
  const trendData = useMemo(() => {
    const m1 = monthKey(addMonths(today, -1))
    const m2 = monthKey(addMonths(today, -2))
    const m3 = monthKey(addMonths(today, -3))
    const prev3Months = [m1, m2, m3]

    let cumCurrent = 0
    let cumPrev3 = 0
    const monthNum = format(today, 'MM')

    return Array.from({ length: daysInThisMonth }, (_, idx) => {
      const day = idx + 1
      const dPad = String(day).padStart(2, '0')
      const curDateStr = `${thisMonthKey}-${dPad}`

      const dayCurSum = thisMonthTxs
        .filter(t => t.type === trendTab && t.date === curDateStr)
        .reduce((s, t) => s + t.amount, 0)
      cumCurrent += dayCurSum

      const dayPrev3Sum = prev3Months.reduce((acc, mk) => {
        const dStr = `${mk}-${dPad}`
        return (
          acc +
          reportableTxs
            .filter(t => t.type === trendTab && t.date === dStr)
            .reduce((s, t) => s + t.amount, 0)
        )
      }, 0)
      cumPrev3 += dayPrev3Sum / 3

      return {
        label: `${dPad}/${monthNum}`,
        thisMonth: day <= currentDayNum ? Math.round(cumCurrent) : null,
        avg3Months: Math.round(cumPrev3),
      }
    })
  }, [today, daysInThisMonth, thisMonthKey, thisMonthTxs, reportableTxs, trendTab, currentDayNum])

  const trendColor = `var(--${trendTab === 'expense' ? 'exp' : 'info'})`

  // Chi tiêu nhiều nhất (Tuần / Tháng)
  const topSpendList = useMemo(() => {
    const filtered = reportableTxs.filter(
      t => t.type === 'expense' && (topScope === 'month' ? t.date.startsWith(thisMonthKey) : t.date >= weekStart),
    )
    const total = filtered.reduce((s, t) => s + t.amount, 0)
    const m = new Map<number, number>()
    filtered.forEach(t => m.set(t.categoryId ?? 0, (m.get(t.categoryId ?? 0) ?? 0) + t.amount))
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cid, amount]) => ({
        cid,
        cat: cMap.get(cid),
        amount,
        pct: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
  }, [reportableTxs, topScope, thisMonthKey, weekStart, cMap])

  // Giao dịch gần đây (gồm các ví Tính vào tổng và chi tiêu thẻ tín dụng)
  const recentTxs = useMemo(() => {
    const flowIds = getFlowFundIds(funds, 0)
    return [...txs]
      .filter(t => t.date <= ymd(today)) // giao dịch ghi trước (ngày tương lai) chưa phải "gần đây"
      .filter(t => flowIds.has(t.fundId) || (t.toFundId != null && flowIds.has(t.toFundId)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 5)
  }, [txs, funds, today])

  const cashFunds = includedFunds.filter(f => f.kind !== 'credit')
  const allCreditFunds = useMemo(
    () => funds.filter(f => f.kind === 'credit' && !f.archived),
    [funds],
  )
  const viewingCreditFund = useMemo(
    () => (viewingCreditFundId != null ? funds.find(f => f.id === viewingCreditFundId) ?? null : null),
    [funds, viewingCreditFundId],
  )

  async function handleQuickReload() {
    if (isReloading) return
    setIsReloading(true)
    try {
      await processRecurringTransactions().catch(() => {})
      await syncNowSmart().catch(() => {})
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        for (const reg of regs) {
          await reg.update().catch(() => {})
        }
      }
    } catch {
      /* ignore */
    } finally {
      setTimeout(() => {
        window.location.reload()
      }, 350)
    }
  }

  return (
    <>
      <div className="ov-top">
        <b>Tổng quan</b>
        <div>
          <button className="icon-btn" onClick={() => setHideBalance(v => !v)} aria-label="Ẩn/hiện số dư" title="Ẩn/hiện số dư">
            {hideBalance ? <EyeOff size={22} /> : <Eye size={22} />}
          </button>
          <button
            className="icon-btn"
            onClick={() => setShowGlobalSearch(true)}
            title="Tìm kiếm chức năng, giao dịch, ghi chú"
            aria-label="Tìm kiếm"
          >
            <Search size={22} />
          </button>
          <button
            className={`icon-btn ${isReloading ? 'spin-btn' : ''}`}
            onClick={handleQuickReload}
            title="Tải lại & cập nhật dữ liệu mới nhất"
            aria-label="Tải lại ứng dụng"
            style={{
              transition: 'transform 0.5s ease',
              transform: isReloading ? 'rotate(360deg)' : 'none',
            }}
          >
            <RefreshCw size={22} />
          </button>
        </div>
      </div>

      {/* 1. Còn tiêu được + thanh heo đất. Bấm vào để xem bảng trừ */}
      <button type="button" className="card rp-hero ov-hero" onClick={() => setShowSpendable(true)}>
        <small>Còn tiêu được</small>
        <strong className={spendable.free < 0 ? 'exp' : ''}>{hideBalance ? '•••••••• ₫' : money(spendable.free)}</strong>
        <span className="rp-pig-row">
          <span className="rp-track" aria-hidden>
            <span className={spendable.free < 0 ? 'over' : ''} style={{ width: `${reservedPct}%` }} />
          </span>
          <span className={`rp-pig ${spendable.free < 0 ? 'over' : ''}`}>
            <PiggyBank size={22} aria-hidden />
          </span>
        </span>
        <span className="rp-pig-note">
          {spendable.free < 0 ? (
            <span className="exp">Thiếu {show(-spendable.free)} để trả đủ</span>
          ) : spendable.inWallet <= 0 ? (
            <span className="mut">Chưa có tiền trong ví</span>
          ) : (
            <>
              <span className="mut">Cần giữ lại {reservedPct}%</span>
              <span className="inc">Heo còn {100 - reservedPct}%</span>
            </>
          )}
        </span>
        <span className="rp-pair">
          <span>
            <small>Đang có trong ví</small>
            <b>{show(spendable.inWallet)}</b>
          </span>
          <span>
            <small>Cần giữ lại</small>
            <b>{show(reserved)}</b>
          </span>
        </span>
      </button>

      {/* 2. Tháng này: thu chi, nhịp chi so với mức thường, biểu đồ luỹ kế, nhận định */}
      <div className="rp-head">
        <b>Tháng {format(today, 'M')}</b>
        <button type="button" className="link-green ov-link" onClick={() => openReport('main')}>
          Xem báo cáo
        </button>
      </div>
      <div className="card">
        <div className="report-tabs" role="tablist">
          {(
            [
              ['expense', 'Đã chi', thisMonthExpense, 'active-exp', ''],
              ['income', 'Tiền vào', thisMonthIncome, 'active-inc', 'inc'],
            ] as const
          ).map(([k, label, amount, on, color]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={trendTab === k}
              className={`rp-link report-tab ${trendTab === k ? on : ''}`}
              onClick={() => setTrendTab(k)}
            >
              <small>{label}</small>
              <b className={color}>{money(amount)}</b>
            </button>
          ))}
        </div>
        {trendTab === 'expense' && smartInsights.hasHistory && (
          <div className="ov-pace">
            <span className="rp-track" aria-hidden>
              <span style={{ width: `${Math.min(100, forecast.spendProgressPct)}%`, background: paceColor }} />
              <i style={{ left: `${Math.min(99, forecast.usualProgressPct)}%` }} />
            </span>
            <span className="rp-line mut">
              <small>{forecast.spendProgressPct}% mức cả tháng</small>
              <small>Thường tới nay: {forecast.usualProgressPct}%</small>
            </span>
          </div>
        )}
        <div style={{ height: 130 }}>
          <ResponsiveContainer>
            <AreaChart data={trendData} margin={{ left: 0, right: 0, top: 6, bottom: 0 }}>
              <XAxis dataKey="label" hide />
              <YAxis hide />
              <Tooltip
                cursor={{ stroke: 'var(--mut)', strokeWidth: 1, strokeDasharray: '3 3' }}
                contentStyle={{
                  background: 'var(--card)',
                  border: '1px solid var(--bd)',
                  borderRadius: 12,
                  boxShadow: '0 8px 24px #0006',
                  color: 'var(--fg)',
                  fontSize: 13,
                }}
                labelStyle={{ color: 'var(--mut)', fontWeight: 600, marginBottom: 4 }}
                formatter={(v, name) => [money(Number(v)), String(name)]}
              />
              <Area
                type="monotone"
                dataKey="avg3Months"
                name="Trung bình 3 tháng trước"
                stroke="#7b8794"
                strokeWidth={2}
                fillOpacity={0}
                dot={false}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="thisMonth"
                name="Tháng này"
                stroke={trendColor}
                strokeWidth={2.5}
                fill={trendColor}
                fillOpacity={0.16}
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="rp-line mut ov-legend">
          <small>
            <i style={{ background: trendColor }} /> Tháng này
          </small>
          <small>
            <i style={{ background: '#7b8794' }} /> Trung bình 3 tháng trước
          </small>
        </div>
        <div className="ov-tip">
          <button type="button" className="rp-link" onClick={() => setShowInsightsModal(true)}>
            <b>
              {insight.icon} {insight.title}
            </b>
            <small>
              {insight.metricLabel}: {insight.metricValue}
            </small>
          </button>
          {smartInsights.heroCards.length > 1 && (
            <button type="button" className="icon-btn" onClick={() => setInsightIdx(i => i + 1)} aria-label="Nhận định tiếp theo" title="Nhận định tiếp theo">
              <ChevronRight size={20} />
            </button>
          )}
        </div>
      </div>

      {/* 3. Giao dịch gần đây + Chi nhiều nhất (gộp 1 thẻ, chuyển bằng tab) */}
      <div className="rp-head">
        <b>{listTab === 'recent' ? 'Giao dịch gần đây' : 'Chi tiêu nhiều nhất'}</b>
        <button type="button" className="link-green ov-link" onClick={() => (listTab === 'recent' ? nav('/ledger') : openReport('expense'))}>
          {listTab === 'recent' ? 'Xem tất cả' : 'Xem chi tiết'}
        </button>
      </div>
      <div className="card" style={{ padding: '12px 14px 4px' }}>
        <div className="seg" role="tablist" style={{ marginBottom: 6 }}>
          {(
            [
              ['recent', 'Gần đây'],
              ['week', 'Chi tuần này'],
              ['month', 'Chi tháng này'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={listTab === k} className={listTab === k ? 'on' : ''} onClick={() => setListTab(k)}>
              {label}
            </button>
          ))}
        </div>
        {listTab === 'recent' && recentTxs.length === 0 && (
          <EmptyState
            icon={ReceiptText}
            title="Chưa có giao dịch nào"
            hint="Ghi khoản chi/thu đầu tiên để xem số dư, báo cáo và gợi ý tiết kiệm."
            actionLabel="＋ Thêm giao dịch"
            onAction={() => setPayDraft({})}
          />
        )}
        {listTab === 'recent' &&
          recentTxs.map(t => {
            const c = cMap.get(t.categoryId ?? -1)
            const f = fMap.get(t.fundId)
            const isT = t.type === 'transfer'
            return (
              <div className="row" key={t.id} onClick={() => setViewingTx(t)} style={{ cursor: 'pointer' }}>
                <div className="ico round" style={{ background: (c?.color ?? '#64748b') + '28', position: 'relative' }}>
                  {isT ? '🔁' : (c?.icon ?? '❓')}
                  {f && <span className="wallet-mini-badge">{f.icon}</span>}
                </div>
                <div className="grow">
                  <b>{isT ? 'Chuyển quỹ' : (c?.name ?? 'Không nhóm')}</b>
                  <small>{[fullViDate(t.date), txTimeLabel(t)].filter(Boolean).join(' · ')}</small>
                </div>
                <b className={t.type === 'income' ? 'inc' : t.type === 'expense' ? 'exp' : 'mut'}>{money(t.amount)}</b>
              </div>
            )
          })}
        {listTab !== 'recent' && topSpendList.length === 0 && (
          <EmptyState icon={PieChart} title="Chưa có khoản chi" hint="Khi có giao dịch chi, các nhóm chi nhiều nhất sẽ hiện ở đây." />
        )}
        {listTab !== 'recent' &&
          topSpendList.map(item => {
            const [parent, child] = item.cat ? getCategoryFullName(item.cat, cats).split(' › ') : ['Không nhóm']
            const color = item.cat?.color ?? '#ef4444'
            return (
              <button key={item.cid} type="button" className="rp-link rp-cat" onClick={() => openReport('expense')}>
                <span className="ico round" style={{ background: color + '28' }}>{item.cat?.icon ?? '📦'}</span>
                <span className="rp-cat-body">
                  <span className="rp-line">
                    <span className="rp-name">{child ?? parent}</span>
                    <b>{money(item.amount)}</b>
                  </span>
                  <span className="rp-track" aria-hidden>
                    <span style={{ width: `${Math.max(2, (item.amount / topSpendList[0].amount) * 100)}%`, background: color }} />
                  </span>
                  <small className="rp-name">{item.pct}%{child ? ` · ${parent}` : ''}</small>
                </span>
              </button>
            )
          })}
      </div>

      {/* 4. Ví của tôi (chỉ các ví tiền mặt/tiết kiệm Tính vào tổng) */}
      <div className="rp-head">
        <b>Ví của tôi</b>
        <button type="button" className="link-green ov-link" onClick={() => nav('/accounts')}>
          Xem tất cả
        </button>
      </div>
      <div className="card" style={{ padding: '4px 14px' }}>
        {cashFunds.length === 0 && (
          <div className="empty" style={{ padding: '12px 0' }}>
            Chưa có ví nào trong nhóm Tính vào tổng
          </div>
        )}
        {cashFunds.map(f => {
          const bal = balanceOf(f, txsToToday)
          const planned = balanceOf(f)
          return (
            <button key={f.id} type="button" className="rp-link rp-cat ov-row" onClick={() => nav('/accounts')}>
              <span className="ico round" style={{ background: f.color + '28' }}>{f.icon}</span>
              <span className="rp-cat-body">
                <span className="rp-line">
                  <b className="rp-name">{f.name}</b>
                  <b className={bal < 0 ? 'exp' : ''}>{show(bal)}</b>
                </span>
                {planned !== bal && !hideBalance && <small>Gồm khoản ghi trước: {money(planned)}</small>}
              </span>
            </button>
          )
        })}
      </div>

      {/* 5. Thẻ tín dụng: bấm vào mở chi tiết (khả dụng, kỳ sao kê, trả góp, tất toán) */}
      <div className="rp-head">
        <b>Thẻ tín dụng</b>
        <button type="button" className="link-green ov-link" onClick={() => nav('/accounts')}>
          {allCreditFunds.length === 0 ? '+ Thêm thẻ' : 'Quản lý thẻ'}
        </button>
      </div>
      <div className="card" style={{ padding: '6px 14px' }}>
        {allCreditFunds.length === 0 && (
          <div className="mut" style={{ fontSize: 13, padding: '8px 0' }}>
            Theo dõi hạn mức, kỳ sao kê và trả góp với thẻ tín dụng
          </div>
        )}
        {allCreditFunds.map(f => {
          const info = analyzeCreditFund(f, txs, today)
          const due = info.statusTag === 'due-soon'
          const status = due
            ? `Đến hạn ${fmtDmy(info.nextDueDate).slice(0, 5)} · ${info.daysUntilDue > 0 ? `còn ${info.daysUntilDue} ngày` : 'hôm nay'}`
            : info.statusTag === 'closing-soon'
              ? `Chốt sao kê ${fmtDmy(info.nextStatementDate).slice(0, 5)}`
              : `Miễn lãi ${info.interestFreeDaysToday} ngày`
          return (
            <div key={f.id}>
              <button type="button" className="rp-link rp-cat" onClick={() => setViewingCreditFundId(f.id!)}>
                <span className="ico round" style={{ background: f.color + '28' }}>{f.icon}</span>
                <span className="rp-cat-body">
                  <span className="rp-line">
                    <span className="rp-name">{f.name}</span>
                    <b className={info.debt > 0 ? 'exp' : 'inc'}>{info.debt > 0 && !hideBalance ? '-' : ''}{show(info.debt)}</b>
                  </span>
                  {info.creditLimit > 0 && (
                    <span className="rp-track" aria-hidden>
                      <span
                        style={{
                          width: `${info.debt > 0 ? Math.max(4, info.utilizationPct) : 0}%`,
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
                </span>
              </button>
              {due && (
                <div className="ov-due">
                  <span>
                    Cần trả <b>{show(info.previousStatementDebt)}</b>
                  </span>
                  <button
                    type="button"
                    className="btn pri"
                    onClick={() =>
                      setPayDraft({
                        type: 'transfer',
                        amount: info.previousStatementDebt,
                        fundId: cashFunds[0]?.id,
                        toFundId: f.id,
                        note: `Tất toán dư nợ thẻ ${f.name}`,
                      })
                    }
                  >
                    Tất toán
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* 6. Quỹ tiết kiệm (tóm tắt mục tiêu) */}
      {savingsGoals.length > 0 && (
        <>
          <div className="rp-head">
            <b>Quỹ tiết kiệm</b>
            <button type="button" className="link-green ov-link" onClick={() => setShowSavingsModal(true)}>
              Xem chi tiết
            </button>
          </div>
          <div className="card" style={{ padding: '6px 14px' }}>
            {savingsGoals.slice(0, 3).map(g => {
              const info = analyzeSavingsGoal(g, today)
              return (
                <button key={g.id} type="button" className="rp-link rp-cat" onClick={() => setShowSavingsModal(true)}>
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
                    <span className="rp-line mut">
                      <small className="rp-name">{info.progressPct}% của {show(info.targetAmount)}</small>
                    </span>
                    <small className="rp-name">
                      Hạn {fmtDmy(g.targetDate)} · cần {show(info.monthlyNeededNow)}/tháng
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
        </>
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
            setPayDraft(draft)
          }}
        />
      )}
      {editTx && <TxForm tx={editTx} onClose={() => setEditTx(null)} />}
      {payDraft && <TxForm draft={payDraft} onClose={() => setPayDraft(null)} />}
      {reportScreen && (
        <PeriodReport
          cur={reportCur}
          setCur={setReportCur}
          timeFilter={reportTimeFilter}
          setTimeFilter={setReportTimeFilter}
          fundFilter={reportFundFilter}
          setFundFilter={setReportFundFilter}
          allTxs={txs}
          funds={funds}
          cats={cats}
          initialScreen={reportScreen}
          onClose={() => setReportScreen(null)}
        />
      )}
      {showInsightsModal && (
        <SmartInsightsModal
          insights={smartInsights}
          onClose={() => setShowInsightsModal(false)}
          onQuickBudget={handleQuickBudget}
          onQuickTransferSaving={handleQuickTransferSaving}
          onOpenExpenseReport={() => openReport('expense')}
        />
      )}
      {viewingCreditFund && (
        <CreditCardDetailModal
          fund={viewingCreditFund}
          txs={txs}
          cats={cats}
          today={today}
          onClose={() => setViewingCreditFundId(null)}
          onEditFund={() => {
            setViewingCreditFundId(null)
            nav('/accounts')
          }}
          onPayCard={(f, amount, note) => {
            setViewingCreditFundId(null)
            setPayDraft({
              type: 'transfer',
              amount,
              fundId: cashFunds[0]?.id,
              toFundId: f.id,
              note,
            })
          }}
        />
      )}
      {showSavingsModal && (
        <SavingsGoalsModal onClose={() => setShowSavingsModal(false)} />
      )}
      {showGlobalSearch && (
        <GlobalSearchModal
          funds={funds}
          cats={cats}
          txs={txs}
          goals={savingsGoals}
          recurrings={recurrings}
          onClose={() => setShowGlobalSearch(false)}
          onSelectTx={t => setViewingTx(t)}
          onOpenSavingsGoals={() => setShowSavingsModal(true)}
        />
      )}
      {showSpendable && <SpendableModal data={spendable} hidden={hideBalance} onClose={() => setShowSpendable(false)} />}
    </>
  )
}
