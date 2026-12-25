import { ChevronRight, Ellipsis, PiggyBank, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths } from 'date-fns'
import {
  db,
  syncSavingsGoalHistoryToTxs,
  type Fund,
  type SavingsAllocationLog,
  type SavingsGoal,
  type Tx,
} from '../db'
import {
  analyzeSavingsGoal,
  effectOn,
  evaluateKeypadExpression,
  findSavingsFund,
  fmtDmy,
  money,
  ymd,
} from '../lib'
import DateInput from './DateInput'
import SheetHead from './SheetHead'
import { InAppSelect, fundsToSelectOptions } from './InAppSelectModal'
import { NumericInputBox } from './Keypad'
import { Colors } from './accounts/Colors'
import { COLORS } from './accounts/palette'
import { showAlert, showConfirm } from './AppDialog'

const NO_FUNDS: Fund[] = []
const NO_TXS: Tx[] = []
const NO_GOALS: SavingsGoal[] = []

const GOAL_PRESETS: Array<{ name: string; icon: string; color: string; suggestedTarget: number }> = [
  { name: 'Du lịch', icon: '✈️', color: '#3b82f6', suggestedTarget: 15_000_000 },
  { name: 'Mua sắm', icon: '🛍️', color: '#ec4899', suggestedTarget: 10_000_000 },
  { name: 'Khóa học', icon: '🎓', color: '#8b5cf6', suggestedTarget: 8_000_000 },
  { name: 'Quỹ dự phòng', icon: '🛡️', color: '#10b981', suggestedTarget: 30_000_000 },
  { name: 'Đổi thiết bị', icon: '💻', color: '#06b6d4', suggestedTarget: 25_000_000 },
  { name: 'Nhà cửa', icon: '🏠', color: '#f59e0b', suggestedTarget: 50_000_000 },
]

const GOAL_ICONS = ['✈️', '🛍️', '🎓', '🛡️', '💻', '🏠', '🚗', '💍', '👶', '🏥', '🎁', '🐷', '💎', '🎯']

function formatNumberInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '')
  if (!digits) return ''
  return Number(digits).toLocaleString('en-US')
}

function parseNumberInput(raw: string): number {
  if (!raw) return 0
  return Math.max(0, Math.round(evaluateKeypadExpression(raw)))
}

export default function SavingsGoalsModal({
  initialGoalId,
  initialOpenCreate,
  onClose,
}: {
  initialGoalId?: number | null
  initialOpenCreate?: boolean
  onClose: () => void
}) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    void syncSavingsGoalHistoryToTxs()
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const txs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)
  const goals = useLiveQuery(
    () => db.savingsGoals.toArray().catch(() => NO_GOALS),
    [],
    NO_GOALS,
  )

  const cashFunds = useMemo(
    () => funds.filter(f => f.kind !== 'credit' && !f.archived),
    [funds],
  )

  const defaultSavingsFund = useMemo(
    () => findSavingsFund(funds, goals[0]?.savingsFundId),
    [funds, goals],
  )

  const [selectedSavingsFundId, setSelectedSavingsFundId] = useState<number | null>(null)

  useEffect(() => {
    if (selectedSavingsFundId == null && defaultSavingsFund?.id) {
      setSelectedSavingsFundId(defaultSavingsFund.id)
    }
  }, [defaultSavingsFund, selectedSavingsFundId])

  const activeSavingsFund = useMemo(
    () =>
      cashFunds.find(f => f.id === selectedSavingsFundId) ??
      defaultSavingsFund ??
      cashFunds[0],
    [cashFunds, selectedSavingsFundId, defaultSavingsFund],
  )

  const balanceOfFund = (f: Fund | undefined) => {
    if (!f?.id) return 0
    return f.initialBalance + txs.reduce((acc, t) => acc + effectOn(t, f.id!), 0)
  }

  const savingsFundBalance = balanceOfFund(activeSavingsFund)
  const totalAllocated = useMemo(
    () => goals.reduce((sum, g) => sum + Math.max(0, g.allocatedAmount || 0), 0),
    [goals],
  )
  const unallocatedBalance = Math.max(0, savingsFundBalance - totalAllocated)
  const totalTarget = useMemo(
    () => goals.reduce((sum, g) => sum + Math.max(0, g.targetAmount || 0), 0),
    [goals],
  )
  const overallProgressPct =
    totalTarget > 0 ? Math.min(100, Math.round((totalAllocated / totalTarget) * 100)) : 0

  // Trạng thái mở chi tiết lộ trình của từng kế hoạch
  const [expandedGoalId, setExpandedGoalId] = useState<number | null>(initialGoalId ?? null)
  // Phần phụ của kế hoạch đang mở: thao tác khác, hoặc thêm cả lịch sử
  const [goalPanel, setGoalPanel] = useState<'menu' | 'history' | null>(null)

  // Modal Thêm / Sửa kế hoạch
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(() => {
    if (!initialOpenCreate) return null
    const today = new Date()
    return {
      name: '',
      icon: '✈️',
      color: '#3b82f6',
      targetAmount: 15_000_000,
      allocatedAmount: 0,
      startDate: ymd(today),
      targetDate: ymd(addMonths(today, 6)),
      note: '',
      createdAt: Date.now(),
    }
  })

  // Modal Phân bổ / Rút tiền cho 1 kế hoạch
  const [allocateModal, setAllocateModal] = useState<{
    goal: SavingsGoal
    mode: 'add' | 'withdraw'
  } | null>(null)

  // Modal Nạp tiền từ Ví khác vào Quỹ Tiết Kiệm
  const [depositFromWalletOpen, setDepositFromWalletOpen] = useState(false)

  async function handleCreateDefaultSavingsWallet() {
    const id = await db.funds.add({
      name: 'Ví Tiết Kiệm',
      icon: '🐷',
      color: '#10b981',
      initialBalance: 0,
      kind: 'cash',
      excludeFromTotal: true,
      notifyOnTx: false,
      archived: false,
    })
    setSelectedSavingsFundId(id)
    await showAlert({
      title: 'Đã tạo Ví Tiết Kiệm',
      message:
        'Đã tạo "Ví Tiết Kiệm" (Không tính vào tổng). Bạn có thể nạp tiền từ các ví khác vào đây để phân bổ cho các kế hoạch.',
      icon: '🐷',
      tone: 'success',
    })
  }

  async function handleDeleteGoal(goal: SavingsGoal) {
    if (!goal.id) return
    const ok = await showConfirm({
      title: `Xoá kế hoạch "${goal.name}"?`,
      message:
        goal.allocatedAmount > 0
          ? `Số tiền ${money(goal.allocatedAmount)} đang phân bổ trong kế hoạch này sẽ được trả về "Số dư chưa phân bổ" của Quỹ Tiết Kiệm (không làm mất tiền trong ví).`
          : 'Bạn có chắc chắn muốn xoá kế hoạch tiết kiệm này không?',
      icon: goal.icon,
      danger: true,
      confirmText: 'Xoá kế hoạch',
    })
    if (ok) {
      await db.savingsGoals.delete(goal.id)
      if (expandedGoalId === goal.id) setExpandedGoalId(null)
    }
  }

  function openNewGoalModal() {
    const today = new Date()
    setEditingGoal({
      name: '',
      icon: '✈️',
      color: '#3b82f6',
      targetAmount: 15_000_000,
      allocatedAmount: 0,
      savingsFundId: activeSavingsFund?.id ?? null,
      startDate: ymd(today),
      targetDate: ymd(addMonths(today, 6)),
      note: '',
      createdAt: Date.now(),
    })
  }

  // Nếu người dùng bấm "+ Kế hoạch" trực tiếp từ trang Ví của tôi:
  // Chỉ mở thẳng form Tạo kế hoạch, bấm Lưu hoặc Huỷ sẽ quay về Ví của tôi ngay lập tức.
  if (initialOpenCreate && editingGoal) {
    const directForm = (
      <SavingsGoalFormModal
        initial={editingGoal}
        unallocatedBalance={unallocatedBalance}
        activeSavingsFund={activeSavingsFund}
        onClose={onClose}
        onSaved={() => onClose()}
      />
    )
    return typeof document !== 'undefined' ? createPortal(directForm, document.body) : directForm
  }

  const content = (
    <div
      className="sheetbg"
      style={{ zIndex: 78 }}
      onClick={onClose}
    >
      <div
        className="sheet dl"
        onClick={e => e.stopPropagation()}
      >
        <SheetHead
          title="Kế hoạch tiết kiệm"
          onClose={onClose}
          right={
            <button type="button" className="dl-ib" aria-label="Thêm kế hoạch" onClick={openNewGoalModal}>
              <Plus size={20} aria-hidden />
            </button>
          }
        />

        <div className="card rp-hero">
          <small>Đã dành cho mục tiêu</small>
          <strong>{money(totalAllocated)}</strong>
          {totalTarget > 0 && (
            <>
              <div className="dl-pig" aria-hidden>
                <span className="rp-track">
                  <span style={{ width: `${overallProgressPct}%`, background: 'var(--acc)' }} />
                </span>
                <span className="rp-pig" style={{ left: `clamp(0px, calc(${overallProgressPct}% - 20px), calc(100% - 40px))` }}>
                  <PiggyBank size={22} />
                </span>
              </div>
              <div className="rp-pig-note" style={{ flexWrap: 'wrap', gap: '0 10px' }}>
                <span className="inc">Đạt {overallProgressPct}%</span>
                <span className="mut">Mục tiêu {money(totalTarget)}</span>
              </div>
            </>
          )}
          <div className="rp-pair" style={{ marginTop: 8 }}>
            <div>
              <small>Trong ví tiết kiệm</small>
              <b>{money(savingsFundBalance)}</b>
            </div>
            <div>
              <small>Chưa phân bổ</small>
              <b style={unallocatedBalance > 0 ? { color: 'var(--warn)' } : undefined}>{money(unallocatedBalance)}</b>
            </div>
          </div>
        </div>

        <div className="card dl-rows">
          {cashFunds.length > 0 && (
            <InAppSelect<number>
              variant="row"
              label="Ví tiết kiệm"
              title="Chọn Ví nguồn tiết kiệm"
              value={activeSavingsFund?.id ?? cashFunds[0]?.id ?? 0}
              options={fundsToSelectOptions(cashFunds, txs)}
              onChange={v => setSelectedSavingsFundId(Number(v))}
            />
          )}
          {!cashFunds.some(f => /tiết kiệm|tiet kiem|saving/i.test(f.name)) && (
            <button type="button" className="dl-row" onClick={handleCreateDefaultSavingsWallet}>
              <span className="vl l inc">Tạo ví tiết kiệm riêng</span>
              <Plus size={20} aria-hidden />
            </button>
          )}
          <button type="button" className="dl-row" onClick={() => setDepositFromWalletOpen(true)}>
            <span className="vl l inc">Nạp tiền từ ví khác</span>
            <ChevronRight size={20} aria-hidden />
          </button>
        </div>

        <div className="rp-head">
          <b>Mục tiêu</b>
          {goals.length > 0 && <small className="mut">{goals.length} kế hoạch</small>}
        </div>

        {goals.length === 0 ? (
          <div className="card" style={{ textAlign: 'center' }}>
            <b>Chưa có kế hoạch tiết kiệm nào</b>
            <p className="mut" style={{ fontSize: 14, margin: '6px 0 12px' }}>
              Bấm dấu + ở góc trên, hoặc chọn nhanh một mẫu:
            </p>
            <div className="dl-quick" style={{ marginBottom: 0 }}>
              {GOAL_PRESETS.slice(0, 4).map(p => (
                <button
                  key={p.name}
                  type="button"
                  className="btn"
                  onClick={() => {
                    const today = new Date()
                    setEditingGoal({
                      name: p.name,
                      icon: p.icon,
                      color: p.color,
                      targetAmount: p.suggestedTarget,
                      allocatedAmount: 0,
                      savingsFundId: activeSavingsFund?.id ?? null,
                      startDate: ymd(today),
                      targetDate: ymd(addMonths(today, 6)),
                      note: '',
                      createdAt: Date.now(),
                    })
                  }}
                >
                  {p.icon} {p.name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="card dl-rows">
            {goals.map(g => {
              const info = analyzeSavingsGoal(g)
              const isExpanded = expandedGoalId === g.id
              const half = info.stageRoadmap[1]
              const color = info.isCompleted ? 'var(--inc)' : g.color
              const width = `${info.allocatedAmount > 0 ? Math.max(4, info.progressPct) : 0}%`
              const statusColor = {
                completed: 'var(--inc)',
                overdue: 'var(--exp)',
                behind: 'var(--warn)',
                on_track: 'var(--mut)',
              }[info.status]

              return (
                <div key={g.id}>
                  <button
                    type="button"
                    className="rp-link rp-cat"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      setExpandedGoalId(isExpanded ? null : g.id!)
                      setGoalPanel(null)
                    }}
                  >
                    <span className="ico round" style={{ background: g.color + '28' }}>{g.icon}</span>
                    <span className="rp-cat-body">
                      <span className="rp-line">
                        <b className="rp-name">{g.name}</b>
                        <b className="inc">{money(info.allocatedAmount)}</b>
                      </span>
                      <span className="rp-track" aria-hidden>
                        <span style={{ width, background: color }} />
                      </span>
                      <span className="rp-line mut">
                        <small>{info.progressPct}% của {money(info.targetAmount)}</small>
                        <small style={{ color: statusColor }}>{info.statusLabel}</small>
                      </span>
                    </span>
                  </button>

                  {isExpanded && (
                    <>
                      <div className="si-facts">
                        {!info.isCompleted && (
                          <>
                            <div>
                              <span className="mut">Còn thiếu</span>
                              <b>{money(info.remainingAmount)}</b>
                            </div>
                            <div>
                              <span className="mut">Cần mỗi tháng</span>
                              <b>{money(info.monthlyNeededNow)}</b>
                            </div>
                            <div>
                              <span className="mut">Nên có tới tháng này</span>
                              <b>{money(info.plannedCumulativeNow)}</b>
                            </div>
                          </>
                        )}
                        <div>
                          <span className="mut">Hạn</span>
                          <b className={info.isOverdue ? 'exp' : ''}>
                            {fmtDmy(g.targetDate)}
                            {!info.isCompleted &&
                              (info.isOverdue ? ` · quá ${Math.abs(info.daysRemaining)} ngày` : ` · còn ${info.daysRemaining} ngày`)}
                          </b>
                        </div>
                        {!half.isAchieved && (
                          <div>
                            <span className="mut">Thiếu tới nửa đường</span>
                            <b>
                              {money(half.remainingToReachStage)} · {half.monthsToReachStage} tháng
                            </b>
                          </div>
                        )}
                      </div>
                      <div style={{ padding: '8px 0 12px' }}>
                        <span className="rp-track" aria-hidden>
                          <span style={{ width, background: color }} />
                          <i style={{ left: '50%' }} />
                        </span>
                        <div className="dl-marks">
                          <span>
                            <b>Bắt đầu</b>
                            {info.startMonthLabel}
                          </span>
                          <span>
                            <b>Nửa đường{half.isAchieved && ' ✓'}</b>
                            {money(half.targetAmountAtStage)} · {info.halfwayMonthLabel}
                          </span>
                          <span>
                            <b>Về đích{info.isCompleted && ' ✓'}</b>
                            {info.targetMonthLabel}
                          </span>
                        </div>
                      </div>
                      <div className={g.allocatedAmount > 0 ? 'dl-quick three' : 'dl-quick'}>
                        <button type="button" className="btn pri" onClick={() => setAllocateModal({ goal: g, mode: 'add' })}>
                          Phân bổ tiền
                        </button>
                        {g.allocatedAmount > 0 && (
                          <button type="button" className="btn" onClick={() => setAllocateModal({ goal: g, mode: 'withdraw' })}>
                            Rút bớt
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn"
                          aria-label="Thao tác khác"
                          aria-expanded={goalPanel !== null}
                          onClick={() => setGoalPanel(p => (p ? null : 'menu'))}
                        >
                          <Ellipsis size={20} aria-hidden />
                        </button>
                      </div>
                      {goalPanel && (
                        <>
                          {g.history && g.history.length > 0 && (
                            <button
                              type="button"
                              className="dl-row"
                              aria-expanded={goalPanel === 'history'}
                              onClick={() => setGoalPanel(p => (p === 'history' ? 'menu' : 'history'))}
                            >
                              <span className="vl l">Lịch sử phân bổ ({g.history.length} lần)</span>
                              <ChevronRight
                                size={20}
                                aria-hidden
                                style={goalPanel === 'history' ? { transform: 'rotate(90deg)' } : undefined}
                              />
                            </button>
                          )}
                          {goalPanel === 'history' && (
                            <div className="si-facts">
                              {(g.history ?? [])
                                .slice()
                                .reverse()
                                .slice(0, 8)
                                .map(h => {
                                  const fromWallet = h.fromFundId ? funds.find(f => f.id === h.fromFundId) : null
                                  return (
                                    <div key={h.id}>
                                      <span className="mut">
                                        {fmtDmy(h.date)} ·{' '}
                                        {fromWallet
                                          ? `Từ ${fromWallet.name}`
                                          : h.amount >= 0
                                            ? 'Phân bổ từ Quỹ Tiết Kiệm'
                                            : 'Rút về Quỹ Tiết Kiệm'}
                                        {h.note ? ` (${h.note})` : ''}
                                      </span>
                                      <b className={h.amount >= 0 ? 'inc' : 'exp'}>
                                        {h.amount >= 0 ? '+' : ''}
                                        {money(h.amount)}
                                      </b>
                                    </div>
                                  )
                                })}
                            </div>
                          )}
                          <button type="button" className="dl-row" onClick={() => setEditingGoal(g)}>
                            <span className="vl l">Sửa kế hoạch</span>
                            <ChevronRight size={20} aria-hidden />
                          </button>
                          <button type="button" className="dl-row" onClick={() => handleDeleteGoal(g)}>
                            <span className="vl l exp">Xoá kế hoạch</span>
                          </button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Modal con 1: Thêm / Chỉnh sửa Kế hoạch Tiết kiệm */}
        {editingGoal && (
          <SavingsGoalFormModal
            initial={editingGoal}
            unallocatedBalance={unallocatedBalance}
            activeSavingsFund={activeSavingsFund}
            onClose={() => setEditingGoal(null)}
            onSaved={savedId => {
              setEditingGoal(null)
              if (savedId) setExpandedGoalId(savedId)
            }}
          />
        )}

        {/* Modal con 2: Phân bổ / Rút tiền cho 1 Kế hoạch */}
        {allocateModal && (
          <AllocateToGoalModal
            goal={allocateModal.goal}
            mode={allocateModal.mode}
            cashFunds={cashFunds}
            activeSavingsFund={activeSavingsFund}
            unallocatedBalance={unallocatedBalance}
            balanceOfFund={balanceOfFund}
            onClose={() => setAllocateModal(null)}
          />
        )}

        {/* Modal con 3: Nạp tiền từ các Quỹ Ví khác vào Quỹ Tiết Kiệm */}
        {depositFromWalletOpen && (
          <DepositToSavingsModal
            cashFunds={cashFunds}
            activeSavingsFund={activeSavingsFund}
            goals={goals}
            balanceOfFund={balanceOfFund}
            onClose={() => setDepositFromWalletOpen(false)}
          />
        )}
      </div>
    </div>
  )

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content
}

function SavingsGoalFormModal({
  initial,
  unallocatedBalance,
  activeSavingsFund,
  onClose,
  onSaved,
}: {
  initial: SavingsGoal
  unallocatedBalance: number
  activeSavingsFund?: Fund
  onClose: () => void
  onSaved: (id?: number) => void
}) {
  const isEdit = Boolean(initial.id)
  const [name, setName] = useState(initial.name)
  const [icon, setIcon] = useState(initial.icon || '✈️')
  const [color, setColor] = useState(initial.color || COLORS[0])
  const [targetRaw, setTargetRaw] = useState(
    initial.targetAmount > 0 ? formatNumberInput(String(initial.targetAmount)) : '',
  )
  const [allocatedRaw, setAllocatedRaw] = useState(
    initial.allocatedAmount > 0 ? formatNumberInput(String(initial.allocatedAmount)) : '0',
  )
  const [startDate, setStartDate] = useState(initial.startDate || ymd(new Date()))
  const [targetDate, setTargetDate] = useState(
    initial.targetDate || ymd(addMonths(new Date(), 6)),
  )
  const [note, setNote] = useState(initial.note || '')

  const targetAmount = parseNumberInput(targetRaw)
  const allocatedAmount = parseNumberInput(allocatedRaw)

  const previewAnalysis = useMemo(
    () =>
      analyzeSavingsGoal({
        ...initial,
        name: name || 'Kế hoạch',
        icon,
        color,
        targetAmount,
        allocatedAmount,
        startDate,
        targetDate,
      }),
    [initial, name, icon, color, targetAmount, allocatedAmount, startDate, targetDate],
  )

  function applyQuickMonths(monthsCount: number) {
    const base = new Date(startDate + 'T00:00:00')
    const validBase = Number.isNaN(base.getTime()) ? new Date() : base
    setTargetDate(ymd(addMonths(validBase, monthsCount)))
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      await showAlert({
        title: 'Thiếu tên kế hoạch',
        message: 'Vui lòng nhập tên kế hoạch tiết kiệm (ví dụ: Du lịch, Mua sắm, Khóa học...).',
        tone: 'warning',
      })
      return
    }
    if (targetAmount <= 0) {
      await showAlert({
        title: 'Số tiền mục tiêu chưa hợp lệ',
        message: 'Vui lòng nhập số tiền mục tiêu lớn hơn 0 ₫.',
        tone: 'warning',
      })
      return
    }
    if (targetDate < startDate) {
      await showAlert({
        title: 'Ngày mục tiêu chưa hợp lệ',
        message: 'Ngày hoàn thành mục tiêu phải lớn hơn hoặc bằng ngày bắt đầu.',
        tone: 'warning',
      })
      return
    }

    const sFundId = activeSavingsFund?.id ?? initial.savingsFundId ?? null
    const sFundName = activeSavingsFund?.name ?? 'Ví Tiết Kiệm'
    const payload: SavingsGoal = {
      ...initial,
      name: name.trim(),
      icon,
      color,
      targetAmount,
      allocatedAmount,
      savingsFundId: sFundId,
      startDate,
      targetDate,
      note: note.trim(),
      createdAt: initial.createdAt || Date.now(),
    }

    if (initial.id) {
      const delta = allocatedAmount - (initial.allocatedAmount || 0)
      const nextHistory = [...(initial.history ?? [])]
      if (delta !== 0) {
        const logId = (delta > 0 ? 'a-edit-' : 'w-edit-') + Date.now()
        const todayStr = ymd(new Date())
        nextHistory.push({
          id: logId,
          date: todayStr,
          amount: delta,
          note: delta > 0 ? 'Điều chỉnh tăng phân bổ mục tiêu' : 'Điều chỉnh giảm phân bổ mục tiêu',
        })
        if (sFundId) {
          await db.txs.add({
            type: 'transfer',
            amount: Math.abs(delta),
            date: todayStr,
            fundId: sFundId,
            toFundId: sFundId,
            categoryId: null,
            note:
              delta > 0
                ? `Phân bổ từ ${sFundName} → Mục tiêu "${name.trim()}"`
                : `Rút từ Mục tiêu "${name.trim()}" → ${sFundName}`,
            createdAt: Date.now(),
            excludeFromReport: true,
            savingsGoalId: initial.id,
            savingsGoalName: name.trim(),
            savingsGoalIcon: icon,
            savingsAction: delta > 0 ? 'allocate' : 'withdraw',
            savingsLogId: logId,
          })
        }
      }
      await db.savingsGoals.put({ ...payload, id: initial.id, history: nextHistory })
      onSaved(initial.id)
    } else {
      const initLogId = 'init-' + Date.now()
      const todayStr = ymd(new Date())
      const history: SavingsAllocationLog[] =
        allocatedAmount > 0
          ? [
              {
                id: initLogId,
                date: todayStr,
                amount: allocatedAmount,
                note: 'Phân bổ ban đầu',
              },
            ]
          : []
      const newId = await db.savingsGoals.add({ ...payload, history })
      if (allocatedAmount > 0 && sFundId) {
        await db.txs.add({
          type: 'transfer',
          amount: allocatedAmount,
          date: todayStr,
          fundId: sFundId,
          toFundId: sFundId,
          categoryId: null,
          note: `Phân bổ ban đầu từ ${sFundName} → Mục tiêu "${name.trim()}"`,
          createdAt: Date.now(),
          excludeFromReport: true,
          savingsGoalId: newId,
          savingsGoalName: name.trim(),
          savingsGoalIcon: icon,
          savingsAction: 'allocate',
          savingsLogId: initLogId,
        })
      }
      onSaved(newId)
    }
  }

  return (
    <div className="sheetbg" style={{ zIndex: 90 }} onClick={onClose}>
      <form className="sheet dl" onClick={e => e.stopPropagation()} onSubmit={handleSave}>
        <SheetHead title={isEdit ? 'Sửa kế hoạch' : 'Tạo kế hoạch'} onClose={onClose} />

        {!isEdit && (
          <div className="quick-cats" style={{ margin: '0 0 12px' }} aria-label="Mẫu kế hoạch">
            {GOAL_PRESETS.map(p => (
              <button
                key={p.name}
                type="button"
                className={name === p.name ? 'on' : ''}
                onClick={() => {
                  setName(p.name)
                  setIcon(p.icon)
                  setColor(p.color)
                  setTargetRaw(formatNumberInput(String(p.suggestedTarget)))
                }}
              >
                {p.icon} {p.name}
              </button>
            ))}
          </div>
        )}

        <NumericInputBox
          variant="hero"
          label="Số tiền mục tiêu"
          color={color}
          value={targetRaw}
          onChange={setTargetRaw}
          suggestions={[5000000, 10000000, 20000000, 30000000, 50000000]}
        />

        <div className="card dl-rows">
          <label className="dl-row">
            <span className="lb">Tên</span>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="VD: Du lịch Nhật" />
          </label>
          <NumericInputBox variant="row" label="Đã có" value={allocatedRaw} onChange={setAllocatedRaw} allowZeroDisplay />
          {unallocatedBalance > 0 && (
            <div className="dl-row">
              <span className="lb">Chưa phân bổ</span>
              <span className="vl">{money(unallocatedBalance)}</span>
              <button
                type="button"
                className="dl-sel"
                onClick={() => {
                  const maxUse = targetAmount > 0 ? Math.min(unallocatedBalance, targetAmount) : unallocatedBalance
                  setAllocatedRaw(formatNumberInput(String(maxUse)))
                }}
              >
                Dùng
              </button>
            </div>
          )}
          <label className="dl-row">
            <span className="lb">Ghi chú</span>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc" />
          </label>
        </div>

        <div className="card dl-rows">
          <DateInput label="Bắt đầu" value={startDate} onChange={setStartDate} />
          <DateInput label="Hoàn thành" value={targetDate} onChange={setTargetDate} />
        </div>
        <div className="quick-cats" style={{ margin: '0 0 12px' }} aria-label="Kỳ hạn nhanh">
          {[3, 6, 12, 18, 24].map(m => (
            <button key={m} type="button" onClick={() => applyQuickMonths(m)}>
              {m} tháng
            </button>
          ))}
        </div>

        {targetAmount > 0 && (
          <div className="card dl-rows">
            <div className="dl-row">
              <span className="lb">Cần để dành</span>
              <span className="vl inc">{money(previewAnalysis.monthlyNeededNow)}/tháng</span>
            </div>
            <div className="dl-row">
              <span className="lb">Còn thiếu</span>
              <span className="vl">
                {money(previewAnalysis.remainingAmount)}
                <small>trong {previewAnalysis.remainingMonths} tháng tới</small>
              </span>
            </div>
          </div>
        )}

        <div className="card">
          <div className="dl-icons" role="group" aria-label="Biểu tượng">
            {GOAL_ICONS.map(ic => (
              <button type="button" key={ic} className={icon === ic ? 'on' : ''} aria-pressed={icon === ic} onClick={() => setIcon(ic)}>
                {ic}
              </button>
            ))}
          </div>
          <Colors v={color} on={setColor} />
        </div>

        <div className="dl-foot">
          <button type="submit" className="btn pri">
            Lưu
          </button>
        </div>
      </form>
    </div>
  )
}

function AllocateToGoalModal({
  goal,
  mode,
  cashFunds,
  activeSavingsFund,
  unallocatedBalance,
  balanceOfFund,
  onClose,
}: {
  goal: SavingsGoal
  mode: 'add' | 'withdraw'
  cashFunds: Fund[]
  activeSavingsFund?: Fund
  unallocatedBalance: number
  balanceOfFund: (f: Fund | undefined) => number
  onClose: () => void
}) {
  const info = analyzeSavingsGoal(goal)
  const otherWallets = cashFunds.filter(f => f.id !== activeSavingsFund?.id)

  const [sourceType, setSourceType] = useState<'unallocated' | 'other_wallet'>(
    mode === 'add' && unallocatedBalance <= 0 && otherWallets.length > 0
      ? 'other_wallet'
      : 'unallocated',
  )
  const [withdrawTargetType, setWithdrawTargetType] = useState<'to_savings' | 'to_other_wallet'>('to_savings')
  const [fromWalletId, setFromWalletId] = useState<number>(
    otherWallets[0]?.id ?? activeSavingsFund?.id ?? 0,
  )
  const [amountRaw, setAmountRaw] = useState(() => {
    if (mode === 'withdraw') return ''
    const suggested = Math.min(
      info.remainingAmount || 1_000_000,
      info.monthlyNeededNow || 1_000_000,
    )
    return suggested > 0 ? formatNumberInput(String(suggested)) : ''
  })
  const [note, setNote] = useState('')

  const amount = parseNumberInput(amountRaw)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!goal.id || amount <= 0) {
      await showAlert({
        title: 'Số tiền chưa hợp lệ',
        message: 'Vui lòng nhập số tiền lớn hơn 0 ₫.',
        tone: 'warning',
      })
      return
    }

    const sFundId = activeSavingsFund?.id ?? goal.savingsFundId ?? cashFunds[0]?.id
    const sFundName = activeSavingsFund?.name ?? 'Ví Tiết Kiệm'
    const todayStr = ymd(new Date())
    const nowTs = Date.now()

    if (mode === 'withdraw') {
      if (amount > goal.allocatedAmount) {
        await showAlert({
          title: 'Vượt quá số tiền đã phân bổ',
          message: `Kế hoạch "${goal.name}" hiện chỉ có ${money(goal.allocatedAmount)}.`,
          tone: 'warning',
        })
        return
      }
      const nextAllocated = Math.max(0, goal.allocatedAmount - amount)
      const toWallet = withdrawTargetType === 'to_other_wallet' ? cashFunds.find(f => f.id === fromWalletId) : undefined
      const logId = 'w-' + nowTs
      const logNote =
        note.trim() ||
        (toWallet
          ? `Rút từ mục tiêu về ${toWallet.name}`
          : `Rút về số dư rỗi ${sFundName}`)

      const logItem: SavingsAllocationLog = {
        id: logId,
        date: todayStr,
        amount: -amount,
        fromFundId: toWallet?.id ?? null,
        note: logNote,
      }

      if (sFundId) {
        // 1. Ghi nhận giao dịch rút từ Mục tiêu -> Ví Tiết Kiệm
        await db.txs.add({
          type: 'transfer',
          amount,
          date: todayStr,
          fundId: sFundId,
          toFundId: sFundId,
          categoryId: null,
          note: note.trim()
            ? `Rút từ Mục tiêu "${goal.name}" → ${sFundName} (${note.trim()})`
            : `Rút từ Mục tiêu "${goal.name}" → ${sFundName}`,
          createdAt: nowTs,
          excludeFromReport: true,
          savingsGoalId: goal.id,
          savingsGoalName: goal.name,
          savingsGoalIcon: goal.icon,
          savingsAction: 'withdraw',
          savingsLogId: logId,
        })

        // 2. Nếu rút thẳng ra ví chi tiêu khác, ghi nhận thêm lệnh chuyển quỹ từ Ví Tiết Kiệm -> Ví đích
        if (withdrawTargetType === 'to_other_wallet' && toWallet?.id && toWallet.id !== sFundId) {
          await db.txs.add({
            type: 'transfer',
            amount,
            date: todayStr,
            fundId: sFundId,
            toFundId: toWallet.id,
            categoryId: null,
            note: note.trim() || `Rút từ Quỹ Tiết Kiệm (Mục tiêu "${goal.name}") về ${toWallet.name}`,
            createdAt: nowTs + 1,
            excludeFromReport: true,
          })
        }
      }

      await db.savingsGoals.put({
        ...goal,
        id: goal.id,
        allocatedAmount: nextAllocated,
        history: [...(goal.history ?? []), logItem],
      })
      onClose()
      return
    }

    // Mode === 'add'
    if (sourceType === 'other_wallet') {
      if (!activeSavingsFund?.id || !fromWalletId || fromWalletId === activeSavingsFund.id) {
        await showAlert({
          title: 'Chưa chọn ví nguồn',
          message: 'Vui lòng chọn ví nguồn khác với Ví Tiết Kiệm.',
          tone: 'warning',
        })
        return
      }
      const fromWallet = cashFunds.find(f => f.id === fromWalletId)
      const logId = 'a-' + nowTs
      // 1. Giao dịch chuyển tiền từ Ví nguồn -> Ví Tiết Kiệm
      await db.txs.add({
        type: 'transfer',
        amount,
        date: todayStr,
        fundId: fromWalletId,
        toFundId: activeSavingsFund.id,
        categoryId: null,
        note: note.trim() || `Chuyển vào ${activeSavingsFund.name} cho mục tiêu "${goal.name}"`,
        createdAt: nowTs,
        excludeFromReport: true,
      })
      // 2. Giao dịch phân bổ từ Ví Tiết Kiệm -> Mục tiêu
      await db.txs.add({
        type: 'transfer',
        amount,
        date: todayStr,
        fundId: activeSavingsFund.id,
        toFundId: activeSavingsFund.id,
        categoryId: null,
        note: note.trim()
          ? `Phân bổ từ ${activeSavingsFund.name} → Mục tiêu "${goal.name}" (${note.trim()})`
          : `Phân bổ từ ${activeSavingsFund.name} → Mục tiêu "${goal.name}"`,
        createdAt: nowTs + 1,
        excludeFromReport: true,
        savingsGoalId: goal.id,
        savingsGoalName: goal.name,
        savingsGoalIcon: goal.icon,
        savingsAction: 'allocate',
        savingsLogId: logId,
      })
      const logItem: SavingsAllocationLog = {
        id: logId,
        date: todayStr,
        amount,
        fromFundId: fromWallet?.id ?? null,
        note: note.trim() || `Trích từ ${fromWallet?.name ?? 'ví khác'} phân bổ vào "${goal.name}"`,
      }
      await db.savingsGoals.put({
        ...goal,
        id: goal.id,
        allocatedAmount: (goal.allocatedAmount || 0) + amount,
        savingsFundId: activeSavingsFund.id,
        history: [...(goal.history ?? []), logItem],
      })
      onClose()
      return
    }

    // Phân bổ từ số dư chưa phân bổ của Quỹ Tiết Kiệm
    const logId = 'a-' + nowTs
    if (sFundId) {
      await db.txs.add({
        type: 'transfer',
        amount,
        date: todayStr,
        fundId: sFundId,
        toFundId: sFundId,
        categoryId: null,
        note: note.trim()
          ? `Phân bổ từ ${sFundName} → Mục tiêu "${goal.name}" (${note.trim()})`
          : `Phân bổ từ ${sFundName} → Mục tiêu "${goal.name}"`,
        createdAt: nowTs,
        excludeFromReport: true,
        savingsGoalId: goal.id,
        savingsGoalName: goal.name,
        savingsGoalIcon: goal.icon,
        savingsAction: 'allocate',
        savingsLogId: logId,
      })
    }
    const logItem: SavingsAllocationLog = {
      id: logId,
      date: todayStr,
      amount,
      note: note.trim() || `Phân bổ từ ${sFundName}`,
    }
    await db.savingsGoals.put({
      ...goal,
      id: goal.id,
      allocatedAmount: (goal.allocatedAmount || 0) + amount,
      history: [...(goal.history ?? []), logItem],
    })
    onClose()
  }

  return (
    <div className="sheetbg" style={{ zIndex: 90 }} onClick={onClose}>
      <form className="sheet dl" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
        <SheetHead title={mode === 'add' ? 'Thêm tiền' : 'Rút tiền'} onClose={onClose} />

        <NumericInputBox
          variant="hero"
          label={`${mode === 'add' ? 'Thêm vào' : 'Rút từ'} ${goal.icon} ${goal.name}`}
          color={mode === 'add' ? 'var(--acc)' : 'var(--warn)'}
          value={amountRaw}
          onChange={setAmountRaw}
          suggestions={[200000, 500000, 1000000, 2000000, 5000000]}
        />
        <div className="quick-cats dl-chips">
          {(mode === 'add'
            ? [
                ['Tháng này', info.monthlyNeededNow],
                ['Đủ mục tiêu', info.remainingAmount],
                ['Hết phần chưa phân bổ', sourceType === 'unallocated' ? unallocatedBalance : 0],
              ] as const
            : [['Rút hết', goal.allocatedAmount]] as const
          )
            .filter(([, v]) => v > 0)
            .map(([label, v]) => (
              <button key={label} type="button" className={amount === v ? 'on' : ''} onClick={() => setAmountRaw(formatNumberInput(String(v)))}>
                {label} · {money(v)}
              </button>
            ))}
        </div>

        {otherWallets.length > 0 && (
          <div className="seg">
            {mode === 'add' ? (
              <>
                <button type="button" className={sourceType === 'unallocated' ? 'on' : ''} onClick={() => setSourceType('unallocated')}>
                  Chưa phân bổ
                </button>
                <button type="button" className={sourceType === 'other_wallet' ? 'on' : ''} onClick={() => setSourceType('other_wallet')}>
                  Từ ví khác
                </button>
              </>
            ) : (
              <>
                <button type="button" className={withdrawTargetType === 'to_savings' ? 'on' : ''} onClick={() => setWithdrawTargetType('to_savings')}>
                  Về ví tiết kiệm
                </button>
                <button
                  type="button"
                  className={withdrawTargetType === 'to_other_wallet' ? 'on' : ''}
                  onClick={() => setWithdrawTargetType('to_other_wallet')}
                >
                  Ra ví khác
                </button>
              </>
            )}
          </div>
        )}

        <div className="card dl-rows">
          {(mode === 'add' ? sourceType === 'other_wallet' : withdrawTargetType === 'to_other_wallet') ? (
            <InAppSelect<number>
              label={mode === 'add' ? 'Từ ví' : 'Đến ví'}
              title={mode === 'add' ? 'Chọn ví nguồn' : 'Chọn ví nhận'}
              value={fromWalletId}
              options={otherWallets.map(w => ({
                value: w.id!,
                label: w.name,
                rightText: money(balanceOfFund(w)),
                rightClassName: balanceOfFund(w) < 0 ? 'exp' : 'inc',
                icon: w.icon,
                color: w.color,
              }))}
              onChange={v => setFromWalletId(Number(v))}
            />
          ) : (
            <div className="dl-row">
              <span className="lb">Chưa phân bổ</span>
              <span className="vl">
                {money(unallocatedBalance)}
                <small>trong {activeSavingsFund?.name ?? 'Ví Tiết Kiệm'}</small>
              </span>
            </div>
          )}
          <div className="dl-row">
            <span className="lb">Mục tiêu đang có</span>
            <span className="vl">
              {money(goal.allocatedAmount)}
              <small>
                {info.progressPct}% của {money(goal.targetAmount)}
              </small>
            </span>
          </div>
          <label className="dl-row">
            <span className="lb">Ghi chú</span>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc" />
          </label>
        </div>

        <div className="dl-foot">
          <button type="submit" className="btn pri">
            {mode === 'add' ? 'Thêm tiền' : 'Rút tiền'}
          </button>
        </div>
      </form>
    </div>
  )
}

function DepositToSavingsModal({
  cashFunds,
  activeSavingsFund,
  goals,
  balanceOfFund,
  onClose,
}: {
  cashFunds: Fund[]
  activeSavingsFund?: Fund
  goals: SavingsGoal[]
  balanceOfFund: (f: Fund | undefined) => number
  onClose: () => void
}) {
  const otherWallets = cashFunds.filter(f => f.id !== activeSavingsFund?.id)
  const [fromWalletId, setFromWalletId] = useState<number>(otherWallets[0]?.id ?? 0)
  const [targetGoalId, setTargetGoalId] = useState<number>(0) // 0 = để ở số dư chưa phân bổ
  const [amountRaw, setAmountRaw] = useState('')
  const [note, setNote] = useState('')

  const amount = parseNumberInput(amountRaw)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!activeSavingsFund?.id) {
      await showAlert({
        title: 'Chưa có Ví Tiết Kiệm',
        message: 'Vui lòng tạo hoặc chọn một Ví Tiết Kiệm trước khi nạp tiền.',
        tone: 'warning',
      })
      return
    }
    if (!fromWalletId || fromWalletId === activeSavingsFund.id) {
      await showAlert({
        title: 'Chưa chọn ví nguồn',
        message: 'Vui lòng chọn một ví nguồn khác để chuyển tiền sang Quỹ Tiết Kiệm.',
        tone: 'warning',
      })
      return
    }
    if (amount <= 0) {
      await showAlert({
        title: 'Số tiền chưa hợp lệ',
        message: 'Vui lòng nhập số tiền lớn hơn 0 ₫.',
        tone: 'warning',
      })
      return
    }

    const fromWallet = cashFunds.find(f => f.id === fromWalletId)
    const chosenGoal = goals.find(g => g.id === targetGoalId)
    const todayStr = ymd(new Date())
    const nowTs = Date.now()

    await db.txs.add({
      type: 'transfer',
      amount,
      date: todayStr,
      fundId: fromWalletId,
      toFundId: activeSavingsFund.id,
      categoryId: null,
      note:
        note.trim() ||
        (chosenGoal
          ? `Nạp tiết kiệm cho kế hoạch "${chosenGoal.name}"`
          : `Nạp tiền vào ${activeSavingsFund.name}`),
      createdAt: nowTs,
      excludeFromReport: true,
    })

    if (chosenGoal?.id) {
      const logId = 'dep-' + nowTs
      await db.txs.add({
        type: 'transfer',
        amount,
        date: todayStr,
        fundId: activeSavingsFund.id,
        toFundId: activeSavingsFund.id,
        categoryId: null,
        note: note.trim()
          ? `Phân bổ từ ${activeSavingsFund.name} → Mục tiêu "${chosenGoal.name}" (${note.trim()})`
          : `Phân bổ từ ${activeSavingsFund.name} → Mục tiêu "${chosenGoal.name}"`,
        createdAt: nowTs + 1,
        excludeFromReport: true,
        savingsGoalId: chosenGoal.id,
        savingsGoalName: chosenGoal.name,
        savingsGoalIcon: chosenGoal.icon,
        savingsAction: 'allocate',
        savingsLogId: logId,
      })

      const logItem: SavingsAllocationLog = {
        id: logId,
        date: todayStr,
        amount,
        fromFundId: fromWallet?.id ?? null,
        note: note.trim() || `Nạp từ ${fromWallet?.name ?? 'ví khác'}`,
      }
      await db.savingsGoals.put({
        ...chosenGoal,
        id: chosenGoal.id,
        allocatedAmount: (chosenGoal.allocatedAmount || 0) + amount,
        savingsFundId: activeSavingsFund.id,
        history: [...(chosenGoal.history ?? []), logItem],
      })
    }

    onClose()
  }

  return (
    <div className="sheetbg" style={{ zIndex: 90 }} onClick={onClose}>
      <form className="sheet dl" onClick={e => e.stopPropagation()} onSubmit={handleSubmit}>
        <SheetHead title="Nạp tiết kiệm" onClose={onClose} />

        {otherWallets.length === 0 ? (
          <div className="empty" style={{ padding: '14px 0' }}>
            Cần có thêm một ví tiền mặt để chuyển sang Ví Tiết Kiệm.
          </div>
        ) : (
          <>
            <NumericInputBox
              variant="hero"
              label={`Chuyển vào ${activeSavingsFund?.name ?? 'Ví Tiết Kiệm'}`}
              value={amountRaw}
              onChange={setAmountRaw}
              suggestions={[500000, 1000000, 2000000, 3000000, 5000000]}
            />
            <div className="card dl-rows">
              <InAppSelect<number>
              label="Từ ví"
                title="Chọn ví nguồn"
                value={fromWalletId}
                options={otherWallets.map(w => ({
                  value: w.id!,
                  label: w.name,
                  rightText: money(balanceOfFund(w)),
                  rightClassName: balanceOfFund(w) < 0 ? 'exp' : 'inc',
                  icon: w.icon,
                  color: w.color,
                }))}
                onChange={v => setFromWalletId(Number(v))}
                />
              <InAppSelect<number>
                label="Dành cho"
                title="Chọn kế hoạch"
                value={targetGoalId}
                options={[
                  { value: 0, label: 'Chưa phân bổ', subLabel: 'Để chung trong ví tiết kiệm', icon: '🐷', color: '#10b981' },
                  ...goals
                    .filter(g => g.id != null)
                    .map(g => ({
                      value: g.id!,
                      label: g.name,
                      subLabel: `Đã có ${money(g.allocatedAmount)} / ${money(g.targetAmount)}`,
                      icon: g.icon,
                      color: g.color,
                    })),
                ]}
                onChange={v => setTargetGoalId(Number(v))}
              />
              <label className="dl-row">
                <span className="lb">Ghi chú</span>
                <input value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc" />
              </label>
            </div>
            <div className="dl-foot">
              <button type="submit" className="btn pri">
                Nạp tiền
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}
