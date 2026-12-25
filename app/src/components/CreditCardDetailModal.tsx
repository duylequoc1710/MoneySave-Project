import { ChevronLeft, ChevronRight, Ellipsis, Settings } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import {
  db,
  type Category,
  type Fund,
  type InstallmentInfo,
  type InstallmentTermMonths,
  type Tx,
} from '../db'
import {
  analyzeCreditFund,
  computeDefaultFirstStatementDate,
  computeInstallmentStatus,
  effectOn,
  fmtDmy,
  getCategoryFullName,
  money,
  ymd,
} from '../lib'
import DateInput from './DateInput'
import SheetHead from './SheetHead'
import { InAppSelect } from './InAppSelectModal'
import { NumericInputBox } from './Keypad'
import TxDetailModal from './TxDetailModal'
import TxForm, { type TxFormDraft } from './TxForm'
import { showAlert, showConfirm } from './AppDialog'

const TERM_OPTIONS: InstallmentTermMonths[] = [3, 6, 12, 24]

export function InstallmentConvertModal({
  tx,
  fund,
  catName,
  catIcon,
  today: todayProp,
  onClose,
}: {
  tx: Tx
  fund?: Fund
  catName: string
  catIcon: string
  today?: Date
  onClose: () => void
}) {
  const [fallbackToday] = useState(() => new Date())
  const today = todayProp ?? fallbackToday
  const existing = tx.installment
  const statementDay = fund?.statementDay ?? 20
  const creditAnalysis = useMemo(
    () => (fund ? analyzeCreditFund(fund, [], today) : null),
    [fund, today],
  )

  const [termMonths, setTermMonths] = useState<InstallmentTermMonths>(existing?.termMonths ?? 3)
  const [startDate, setStartDate] = useState<string>(existing?.startDate ?? tx.date ?? ymd(today))
  const [firstStatementDate, setFirstStatementDate] = useState<string>(
    existing?.firstStatementDate ?? computeDefaultFirstStatementDate(tx.date, statementDay),
  )
  const [feePctStr, setFeePctStr] = useState<string>(
    existing?.conversionFeePct ? String(existing.conversionFeePct) : '0',
  )
  const [paidCyclesMode, setPaidCyclesMode] = useState<'auto' | 'manual'>(
    existing?.paidCyclesManual != null ? 'manual' : 'auto',
  )
  const [manualPaidCycles, setManualPaidCycles] = useState<number>(existing?.paidCyclesManual ?? 0)
  const [saving, setSaving] = useState(false)

  const feePct = Math.max(0, Number(feePctStr.replace(/,/g, '.')) || 0)
  const totalAmountWithFee = Math.round(tx.amount * (1 + feePct / 100))
  const monthlyAmount = Math.round(totalAmountWithFee / termMonths)

  const previewTx: Tx = useMemo(
    () => ({
      ...tx,
      installment: {
        termMonths,
        startDate,
        firstStatementDate,
        conversionFeePct: feePct,
        monthlyAmount,
        totalAmountWithFee,
        paidCyclesManual:
          paidCyclesMode === 'manual' ? Math.min(termMonths, Math.max(0, manualPaidCycles)) : null,
      },
    }),
    [
      tx,
      termMonths,
      startDate,
      firstStatementDate,
      feePct,
      monthlyAmount,
      totalAmountWithFee,
      paidCyclesMode,
      manualPaidCycles,
    ],
  )

  const previewStatus = useMemo(
    () => computeInstallmentStatus(previewTx, fund, today),
    [previewTx, fund, today],
  )

  async function handleSave() {
    if (!tx.id) return
    setSaving(true)
    try {
      const info: InstallmentInfo = {
        termMonths,
        startDate,
        firstStatementDate,
        conversionFeePct: feePct,
        monthlyAmount,
        totalAmountWithFee,
        paidCyclesManual:
          paidCyclesMode === 'manual' ? Math.min(termMonths, Math.max(0, manualPaidCycles)) : null,
      }
      await db.txs.put({
        ...tx,
        installment: info,
      })
      await showAlert({
        title: 'Đã chuyển đổi trả góp',
        message: `Khoản chi "${tx.note || catName}" (${money(tx.amount)}) đã chuyển sang trả góp ${termMonths} tháng (${money(monthlyAmount)}/kỳ), bắt đầu từ kỳ chốt ${fmtDmy(firstStatementDate)}.`,
        icon: '📅',
        tone: 'success',
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleRemoveInstallment() {
    if (!tx.id || !tx.installment) return
    const ok = await showConfirm({
      title: 'Huỷ chế độ trả góp?',
      message: 'Giao dịch này sẽ quay về giao dịch chi tiêu thẻ tín dụng thông thường.',
      icon: '🔄',
      danger: true,
      confirmText: 'Huỷ trả góp',
    })
    if (!ok) return
    await db.txs.put({
      ...tx,
      installment: null,
    })
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 92 }}>
      <div
        className="sheet"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: 500,
          margin: '0 auto',
          maxHeight: '90dvh',
          overflowY: 'auto',
          padding: '16px 16px calc(24px + env(safe-area-inset-bottom))',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 14,
          }}
        >
          <button
            type="button"
            className="close-pill-btn"
            style={{ whiteSpace: 'nowrap' }}
            onClick={onClose}
          >
            Huỷ
          </button>
          <b style={{ fontSize: 16, whiteSpace: 'nowrap' }}>
            {existing ? 'Cập nhật trả góp' : 'Chuyển đổi trả góp'}
          </b>
          <button
            type="button"
            className="close-pill-btn"
            style={{ color: 'var(--acc)', fontWeight: 700, whiteSpace: 'nowrap' }}
            disabled={saving}
            onClick={handleSave}
          >
            Lưu
          </button>
        </div>

        {/* Thông tin giao dịch gốc */}
        <div
          className="card"
          style={{
            padding: '12px 14px',
            marginBottom: 14,
            background: 'color-mix(in srgb, var(--fg) 5%, transparent)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <span style={{ fontSize: 22 }}>{catIcon}</span>
              <div style={{ minWidth: 0 }}>
                <b
                  style={{
                    fontSize: 15,
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tx.note || catName}
                </b>
                <small className="mut">
                  {fmtDmy(tx.date)} · {fund?.name ?? 'Thẻ tín dụng'}
                </small>
              </div>
            </div>
            <b className="exp" style={{ fontSize: 16, flexShrink: 0, whiteSpace: 'nowrap' }}>
              {money(tx.amount)}
            </b>
          </div>
        </div>

        {/* 1. Chọn kỳ hạn trả góp 3 / 6 / 12 / 24 tháng */}
        <div className="fld">
          <span>Chọn kỳ hạn trả góp</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            {TERM_OPTIONS.map(m => {
              const active = termMonths === m
              const perMonth = Math.round(totalAmountWithFee / m)
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setTermMonths(m)
                    if (manualPaidCycles > m) setManualPaidCycles(m)
                  }}
                  style={{
                    padding: '10px 4px',
                    borderRadius: 12,
                    border: active ? '1.5px solid var(--acc)' : '1px solid var(--bd)',
                    background: active
                      ? 'color-mix(in srgb, var(--acc) 16%, transparent)'
                      : 'var(--card)',
                    color: active ? 'var(--acc)' : 'var(--fg)',
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap' }}>{m} tháng</div>
                  <div className="mut" style={{ fontSize: 12, marginTop: 2, whiteSpace: 'nowrap' }}>
                    {money(perMonth)}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* 2. Ngày bắt đầu chuyển đổi */}
        <div className="fld">
          <span>Ngày bắt đầu chuyển đổi</span>
          <DateInput
            value={startDate}
            onChange={v => {
              setStartDate(v)
              setFirstStatementDate(computeDefaultFirstStatementDate(v, statementDay))
            }}
          />
        </div>

        {/* 3. Kỳ sao kê bắt đầu thanh toán */}
        <div className="fld">
          <span>Bắt đầu thanh toán ở kỳ sao kê</span>
          <DateInput value={firstStatementDate} onChange={setFirstStatementDate} />
          {creditAnalysis && (
            <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
              <button
                type="button"
                className="pill-tag"
                style={{
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  border:
                    firstStatementDate === creditAnalysis.nextStatementDate
                      ? '1px solid var(--acc)'
                      : '1px solid var(--bd)',
                }}
                onClick={() => setFirstStatementDate(creditAnalysis.nextStatementDate)}
              >
                Kỳ đang mở ({fmtDmy(creditAnalysis.nextStatementDate)})
              </button>
              <button
                type="button"
                className="pill-tag"
                style={{
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  border:
                    firstStatementDate === creditAnalysis.lastStatementDate
                      ? '1px solid var(--acc)'
                      : '1px solid var(--bd)',
                }}
                onClick={() => setFirstStatementDate(creditAnalysis.lastStatementDate)}
              >
                Kỳ vừa chốt ({fmtDmy(creditAnalysis.lastStatementDate)})
              </button>
            </div>
          )}
        </div>

        {/* 4. Phí chuyển đổi trả góp (%) */}
        <div className="fld">
          <span>Phí chuyển đổi (% · để 0 nếu miễn phí)</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <NumericInputBox
              variant="field"
              value={feePctStr}
              onChange={setFeePctStr}
              placeholder="0"
              suffix="%"
              suggestions={[0, 1, 1.5, 2, 3, 5]}
              allowZeroDisplay
              minVal={0}
              maxVal={100}
              style={{ maxWidth: 120 }}
            />
            <div style={{ display: 'flex', gap: 6 }}>
              {[0, 1.5, 2, 3].map(p => (
                <button
                  key={p}
                  type="button"
                  className="pill-tag"
                  style={{ cursor: 'pointer', border: '1px solid var(--bd)', whiteSpace: 'nowrap' }}
                  onClick={() => setFeePctStr(String(p))}
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 5. Số kỳ đã thanh toán */}
        <div className="fld">
          <span>Số kỳ đã thanh toán</span>
          <div className="seg" style={{ marginBottom: 8 }}>
            <button
              type="button"
              className={paidCyclesMode === 'auto' ? 'on' : ''}
              onClick={() => setPaidCyclesMode('auto')}
            >
              Tự động ({previewStatus?.autoPaidCycles ?? 0}/{termMonths} kỳ)
            </button>
            <button
              type="button"
              className={paidCyclesMode === 'manual' ? 'on' : ''}
              onClick={() => {
                setPaidCyclesMode('manual')
                setManualPaidCycles(previewStatus?.paidCycles ?? 0)
              }}
            >
              Tuỳ chỉnh
            </button>
          </div>
          {paidCyclesMode === 'manual' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setManualPaidCycles(c => Math.max(0, c - 1))}
              >
                － 1 kỳ
              </button>
              <b style={{ fontSize: 15, whiteSpace: 'nowrap' }}>
                Đã trả {manualPaidCycles} / {termMonths} kỳ
              </b>
              <button
                type="button"
                className="btn"
                onClick={() => setManualPaidCycles(c => Math.min(termMonths, c + 1))}
              >
                ＋ 1 kỳ
              </button>
            </div>
          )}
        </div>

        {/* 6. Bảng tóm tắt kế hoạch trả góp */}
        {previewStatus && (
          <div
            className="card"
            style={{
              padding: '12px 14px',
              marginTop: 8,
              border: '1px solid color-mix(in srgb, var(--acc) 35%, var(--bd))',
              background: 'color-mix(in srgb, var(--acc) 7%, var(--card))',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 13 }}>
              <div>
                <span className="mut">Đóng mỗi kỳ:</span>
                <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--fg)', whiteSpace: 'nowrap' }}>
                  {money(previewStatus.monthlyAmount)}/kỳ
                </div>
              </div>
              <div>
                <span className="mut">Tổng sau phí ({feePct}%):</span>
                <div style={{ fontWeight: 700, fontSize: 15, whiteSpace: 'nowrap' }}>
                  {money(previewStatus.totalAmountWithFee)}
                </div>
              </div>
              <div>
                <span className="mut">Kỳ thanh toán đầu:</span>
                <div style={{ whiteSpace: 'nowrap' }}>
                  <b>{fmtDmy(previewStatus.firstDueDate)}</b>
                </div>
              </div>
              <div>
                <span className="mut">Tất toán dự kiến:</span>
                <div style={{ whiteSpace: 'nowrap' }}>
                  <b>{fmtDmy(previewStatus.finalDueDate)}</b>
                </div>
              </div>
            </div>
            <div
              style={{
                marginTop: 10,
                paddingTop: 8,
                borderTop: '1px dashed var(--bd)',
                fontSize: 13,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ whiteSpace: 'nowrap' }}>
                Đã trả: <b>{previewStatus.paidCycles}/{termMonths} kỳ</b>
              </span>
              <span style={{ color: 'var(--acc)', fontWeight: 700, whiteSpace: 'nowrap' }}>
                Còn {previewStatus.remainingCycles} kỳ ({money(previewStatus.remainingBalance)})
              </span>
            </div>
          </div>
        )}

        {existing && (
          <button
            type="button"
            className="btn dng"
            style={{ width: '100%', marginTop: 12 }}
            onClick={handleRemoveInstallment}
          >
            Huỷ trả góp (Về giao dịch thường)
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * Hộp thoại chọn giao dịch chi tiêu trong tháng để chuyển đổi sang trả góp
 */
function SelectTxForInstallmentModal({
  txs,
  cats,
  fund,
  defaultMonthKey,
  onSelect,
  onClose,
}: {
  txs: Tx[]
  cats: Category[]
  fund: Fund
  defaultMonthKey: string
  onSelect: (tx: Tx) => void
  onClose: () => void
}) {
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])

  // Tất cả giao dịch chi tiêu của thẻ này
  const expenseTxs = useMemo(
    () =>
      txs
        .filter(t => t.fundId === fund.id && t.type === 'expense')
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [txs, fund.id],
  )

  // Danh sách các tháng (YYYY-MM) có giao dịch chi tiêu
  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    if (defaultMonthKey) set.add(defaultMonthKey)
    for (const t of expenseTxs) {
      set.add(t.date.slice(0, 7))
    }
    return [...set].sort((a, b) => b.localeCompare(a))
  }, [expenseTxs, defaultMonthKey])

  const [selectedMonth, setSelectedMonth] = useState<string>(
    availableMonths[0] ?? defaultMonthKey,
  )

  const monthTxs = useMemo(
    () =>
      selectedMonth === 'all'
        ? expenseTxs
        : expenseTxs.filter(t => t.date.startsWith(selectedMonth)),
    [expenseTxs, selectedMonth],
  )

  const fmtMonth = (ym: string) => {
    if (ym === 'all') return 'Tất cả các tháng'
    const [y, m] = ym.split('-')
    return `Tháng ${m}/${y}`
  }

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 88 }}>
      <div
        className="sheet"
        onClick={e => e.stopPropagation()}
        style={{
          maxWidth: 500,
          margin: '0 auto',
          maxHeight: '86dvh',
          overflowY: 'auto',
          padding: '16px 16px calc(24px + env(safe-area-inset-bottom))',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <button
            type="button"
            className="close-pill-btn"
            style={{ whiteSpace: 'nowrap' }}
            onClick={onClose}
          >
            <ChevronLeft size="1.1em" aria-hidden /> Đóng
          </button>
          <b style={{ fontSize: 16, whiteSpace: 'nowrap' }}>Chọn giao dịch chuyển trả góp</b>
          <span style={{ width: 52 }} />
        </div>

        {/* Bộ lọc chọn tháng gọn trên 1 hàng */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            marginBottom: 12,
          }}
        >
          <span className="mut" style={{ fontSize: 13 }}>
            Chọn khoản chi trong tháng:
          </span>
          <InAppSelect<string>
            variant="pill"
            title="Chọn tháng giao dịch"
            value={selectedMonth}
            options={[
              ...availableMonths.map(ym => ({
                value: ym,
                label: fmtMonth(ym),
                icon: '📅',
              })),
              { value: 'all', label: `Tất cả (${expenseTxs.length})`, icon: '🌐' },
            ]}
            onChange={v => setSelectedMonth(v)}
            style={{ borderRadius: 99, padding: '6px 12px' }}
          />
        </div>

        <div className="card" style={{ padding: '0 14px' }}>
          {monthTxs.length === 0 && (
            <div className="empty" style={{ padding: '22px 0' }}>
              Không có giao dịch chi tiêu nào trong thời gian này.
            </div>
          )}
          {monthTxs.map(t => {
            const c = t.categoryId ? cMap.get(t.categoryId) : undefined
            const catName = c ? getCategoryFullName(c, cats) : 'Chi tiêu thẻ'
            const catIcon = c?.icon ?? '💳'
            return (
              <div
                key={t.id}
                className="row"
                style={{ cursor: 'pointer' }}
                onClick={() => onSelect(t)}
              >
                <div
                  className="ico"
                  style={{
                    background: (c?.color ?? fund.color) + '26',
                    width: 38,
                    height: 38,
                    fontSize: 18,
                  }}
                >
                  {catIcon}
                </div>
                <div className="grow" style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <b
                      style={{
                        fontSize: 15,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                      }}
                    >
                      {catName}
                    </b>
                    {t.installment && (
                      <span
                        className="pill-tag"
                        style={{
                          fontSize: 12,
                          color: 'var(--acc)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Đã trả góp {t.installment.termMonths}T
                      </span>
                    )}
                  </div>
                  <small className="mut" style={{ display: 'block', marginTop: 2 }}>
                    {fmtDmy(t.date)}
                    {t.note ? ` · ${t.note}` : ''}
                  </small>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  <b className="exp" style={{ fontSize: 15 }}>
                    -{money(t.amount)}
                  </b>
                  <div style={{ fontSize: 12, color: 'var(--acc)', marginTop: 2 }}>
                    Chọn <ChevronRight size="1em" aria-hidden />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default function CreditCardDetailModal({
  fund,
  txs,
  cats,
  today: todayProp,
  onClose,
  onEditFund,
  onPayCard,
}: {
  fund: Fund
  txs: Tx[]
  cats: Category[]
  today?: Date
  onClose: () => void
  onEditFund?: (f: Fund) => void
  onPayCard?: (f: Fund, amount: number, note: string) => void
  onSelectTx?: (tx: Tx) => void
}) {
  const [fallbackToday] = useState(() => new Date())
  const today = todayProp ?? fallbackToday
  const [activeTab, setActiveTab] = useState<'txs' | 'installments'>('txs')
  // Bộ lọc gọn: 'current_cycle' (mặc định) hoặc mã tháng 'YYYY-MM' hoặc 'all'
  const [filterMode, setFilterMode] = useState<string>('current_cycle')
  const [showPickTxModal, setShowPickTxModal] = useState(false)
  const [convertingTx, setConvertingTx] = useState<Tx | null>(null)
  const [viewingTx, setViewingTx] = useState<Tx | null>(null)
  const [editingTx, setEditingTx] = useState<Tx | null>(null)
  const [dupDraft, setDupDraft] = useState<TxFormDraft | null>(null)
  // Khoản trả góp đang mở, và phần phụ (lịch kỳ / thao tác khác) của khoản đó
  const [openInstId, setOpenInstId] = useState<number | null>(null)
  const [instPanel, setInstPanel] = useState<'schedule' | 'menu' | null>(null)

  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])
  const info = useMemo(() => analyzeCreditFund(fund, txs, today), [fund, txs, today])

  // Toàn bộ giao dịch liên quan tới thẻ tín dụng này
  const cardTxs = useMemo(
    () =>
      txs
        .filter(t => t.fundId === fund.id || t.toFundId === fund.id)
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [txs, fund.id],
  )

  // Danh sách các tháng (YYYY-MM) có giao dịch để xem lại khi cần
  const availableMonths = useMemo(() => {
    const s = new Set<string>()
    s.add(ymd(today).slice(0, 7))
    for (const t of cardTxs) {
      s.add(t.date.slice(0, 7))
    }
    return [...s].sort((a, b) => b.localeCompare(a))
  }, [cardTxs, today])

  // Lọc giao dịch theo Kỳ hiện tại hoặc theo Tháng được chọn
  const filteredTxs = useMemo(() => {
    if (filterMode === 'current_cycle') {
      return cardTxs.filter(
        t => t.date > info.lastStatementDate && t.date <= info.nextStatementDate,
      )
    }
    if (filterMode === 'prev_cycle') {
      return cardTxs.filter(
        t => t.date > info.prevStatementDate && t.date <= info.lastStatementDate,
      )
    }
    if (filterMode === 'all') {
      return cardTxs
    }
    return cardTxs.filter(t => t.date.startsWith(filterMode))
  }, [cardTxs, filterMode, info.prevStatementDate, info.lastStatementDate, info.nextStatementDate])

  const filteredSummary = useMemo(() => {
    let expense = 0
    let paid = 0
    for (const t of filteredTxs) {
      const eff = effectOn(t, fund.id!)
      if (eff < 0) expense += -eff
      else if (eff > 0) paid += eff
    }
    return { expense, paid }
  }, [filteredTxs, fund.id])

  // Danh sách các giao dịch trả góp của thẻ
  const installmentItems = useMemo(() => {
    return cardTxs
      .filter(t => t.fundId === fund.id && t.type === 'expense' && t.installment)
      .map(t => ({
        tx: t,
        status: computeInstallmentStatus(t, fund, today)!,
      }))
      .filter(item => item.status !== null)
  }, [cardTxs, fund, today])

  async function handleStepPaidCycles(tx: Tx, currentPaid: number, delta: number) {
    if (!tx.id || !tx.installment) return
    const nextPaid = Math.min(
      tx.installment.termMonths,
      Math.max(0, currentPaid + delta),
    )
    await db.txs.put({
      ...tx,
      installment: {
        ...tx.installment,
        paidCyclesManual: nextPaid,
      },
    })
  }

  const fmtMonthOption = (ym: string) => {
    const [y, m] = ym.split('-')
    return `Tháng ${m}/${y}`
  }

  const range = (from: string, to: string) => `${fmtDmy(from).slice(0, 5)} → ${fmtDmy(to).slice(0, 5)}`
  const filterOptions = [
    { value: 'current_cycle', label: 'Kỳ hiện tại', subLabel: range(info.lastStatementDate, info.nextStatementDate), icon: '⚡' },
    { value: 'prev_cycle', label: 'Kỳ trước', subLabel: range(info.prevStatementDate, info.lastStatementDate), icon: '⏮️' },
    ...availableMonths.map(ym => ({ value: ym, label: fmtMonthOption(ym), icon: '🗓️' })),
    { value: 'all', label: `Tất cả giao dịch (${cardTxs.length})`, icon: '🌐' },
  ]
  const payAmount = info.previousStatementDebt > 0 ? info.previousStatementDebt : info.debt

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 75 }}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead
          title={`${fund.icon} ${fund.name}`}
          onClose={onClose}
          right={
            onEditFund && (
              <button type="button" className="dl-ib" aria-label="Cài đặt thẻ" onClick={() => onEditFund(fund)}>
                <Settings size={20} aria-hidden />
              </button>
            )
          }
        />

        <div className="card rp-hero" style={{ '--tone': info.debt > 0 ? 'var(--exp)' : 'var(--acc)' } as CSSProperties}>
          <small>Dư nợ hiện tại{fund.excludeFromTotal && ' · không tính vào tổng'}</small>
          <strong>{money(Math.max(0, info.debt))}</strong>
          {info.creditLimit > 0 && (
            <>
              <span className="rp-track" style={{ marginTop: 12 }} aria-hidden>
                <span
                  style={{
                    width: `${info.debt > 0 ? Math.min(100, Math.max(4, info.utilizationPct)) : 0}%`,
                    background: info.utilizationPct > 80 ? 'var(--exp)' : fund.color,
                  }}
                />
              </span>
              <div className="rp-pig-note" style={{ flexWrap: 'wrap', gap: '0 10px' }}>
                <span className="mut">{info.utilizationPct}% của {money(info.creditLimit)}</span>
                <span className="inc">Còn {money(info.availableCredit)}</span>
              </div>
            </>
          )}
          {onPayCard && info.debt > 0 && (
            <button
              type="button"
              className="btn pri dl-full"
              onClick={() => onPayCard(fund, payAmount, `Tất toán dư nợ thẻ ${fund.name}`)}
            >
              {info.previousStatementDebt > 0 ? 'Trả kỳ đã chốt' : 'Tất toán'} {money(payAmount)}
            </button>
          )}
        </div>

        {/* Chỉ hiện cảnh báo khi thực sự có nợ kỳ cũ sắp đến hạn hoặc quá hạn */}
        {(info.statusTag === 'due-soon' || info.statusTag === 'overdue') && <p className="dl-warn">{info.advice}</p>}

        <div className="rp-pair" style={{ marginBottom: 12 }}>
          <div className="card rp-tile">
            <small>Kỳ đã chốt {fmtDmy(info.lastStatementDate).slice(0, 5)}</small>
            <b className={info.previousStatementDebt > 0 ? 'exp' : 'inc'}>
              {info.previousStatementDebt > 0 ? money(info.previousStatementDebt) : 'Đã trả đủ'}
            </b>
            <small className={info.overdueDebt > 0 ? 'exp' : ''}>
              {info.overdueDebt > 0 ? 'Quá hạn' : 'Hạn'} {fmtDmy(info.nextDueDate)}
            </small>
          </div>
          <div className="card rp-tile">
            <small>Kỳ mới tới {fmtDmy(info.nextStatementDate).slice(0, 5)}</small>
            <b>{money(info.currentCycleSpend)}</b>
            <small>Hạn {fmtDmy(info.nextCycleDueDate)}</small>
            <small>Miễn lãi {info.interestFreeDaysToday} ngày</small>
          </div>
        </div>

        <div className="seg">
          <button type="button" className={activeTab === 'txs' ? 'on' : ''} onClick={() => setActiveTab('txs')}>
            Giao dịch
          </button>
          <button
            type="button"
            className={activeTab === 'installments' ? 'on' : ''}
            onClick={() => setActiveTab('installments')}
          >
            Trả góp ({installmentItems.length})
          </button>
        </div>

        {activeTab === 'txs' ? (
          <>
            <div className="rp-head">
              <b>{filterOptions.find(o => o.value === filterMode)?.label}</b>
              <InAppSelect<string>
                variant="link"
                title="Xem lại kỳ hoặc tháng khác"
                placeholder="Xem kỳ khác"
                value={filterMode}
                options={filterOptions}
                onChange={val => setFilterMode(val || 'current_cycle')}
              />
            </div>

            <div className="card dl-rows">
              <div className="dl-row">
                <span className="lb">
                  Chi <b className="exp">{money(filteredSummary.expense)}</b>
                </span>
                <span className="vl mut">
                  Đã trả <b className="inc">{money(filteredSummary.paid)}</b>
                </span>
              </div>
              {filteredTxs.length === 0 && (
                <div className="empty" style={{ padding: '22px 0' }}>
                  Chưa có giao dịch nào trong khoảng thời gian này.
                </div>
              )}
              {filteredTxs.map(t => {
                const eff = effectOn(t, fund.id!)
                const c = t.categoryId ? cMap.get(t.categoryId) : undefined
                const catName =
                  t.type === 'transfer'
                    ? 'Thanh toán / Chuyển quỹ'
                    : c
                      ? getCategoryFullName(c, cats)
                      : 'Chưa phân nhóm'
                const catIcon = t.type === 'transfer' ? '🔁' : (c?.icon ?? '💳')
                const instStatus =
                  t.type === 'expense' && t.installment
                    ? computeInstallmentStatus(t, fund, today)
                    : null

                return (
                  <button type="button" key={t.id} className="rp-link rp-cat" onClick={() => setViewingTx(t)}>
                    <span className="ico round" style={{ background: (c?.color ?? fund.color) + '28' }}>{catIcon}</span>
                    <span className="rp-cat-body">
                      <span className="rp-line">
                        <b className="rp-name">{catName}</b>
                        <b className={eff < 0 ? 'exp' : 'inc'}>
                          {eff > 0 && '+'}
                          {money(Math.abs(eff))}
                        </b>
                      </span>
                      <small className="rp-name">
                        {[fmtDmy(t.date), instStatus && `Trả góp ${instStatus.paidCycles}/${instStatus.termMonths} kỳ`, t.note]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <>
            <div className="rp-pair" style={{ marginBottom: 12 }}>
              <div className="card rp-tile">
                <small>Mỗi kỳ trả</small>
                <b>{money(info.monthlyInstallmentTotal)}</b>
                <small>{info.activeInstallmentsCount} khoản đang trả</small>
              </div>
              <div className="card rp-tile">
                <small>Còn phải trả</small>
                <b>{money(info.remainingInstallmentBalance)}</b>
              </div>
            </div>

            <div className="card dl-rows">
              {installmentItems.length === 0 && (
                <div className="empty" style={{ padding: '22px 0' }}>
                  Chưa có khoản trả góp nào. Chọn một giao dịch của thẻ để chia 3, 6, 12 hoặc 24 kỳ.
                </div>
              )}
              {installmentItems.map(({ tx, status: st }) => {
                const c = tx.categoryId ? cMap.get(tx.categoryId) : undefined
                const catName = c ? getCategoryFullName(c, cats) : 'Chi tiêu thẻ'
                const isOpen = openInstId === tx.id
                const togglePanel = (p: 'schedule' | 'menu') => setInstPanel(cur => (cur === p ? null : p))
                return (
                  <div key={tx.id}>
                    <button
                      type="button"
                      className="rp-link rp-cat"
                      aria-expanded={isOpen}
                      onClick={() => {
                        setOpenInstId(isOpen ? null : tx.id!)
                        setInstPanel(null)
                      }}
                    >
                      <span className="ico round" style={{ background: (c?.color ?? fund.color) + '28' }}>{c?.icon ?? '💳'}</span>
                      <span className="rp-cat-body">
                        <span className="rp-line">
                          <b className="rp-name">{tx.note || catName}</b>
                          <b>{money(st.monthlyAmount)}/kỳ</b>
                        </span>
                        <span className="rp-track" aria-hidden>
                          <span
                            style={{
                              width: `${st.paidCycles > 0 ? Math.max(4, (st.paidCycles / st.termMonths) * 100) : 0}%`,
                              background: 'var(--acc)',
                            }}
                          />
                        </span>
                        <span className="rp-line mut">
                          <small>Đã trả {st.paidCycles}/{st.termMonths} kỳ</small>
                          <small>Còn {money(st.remainingBalance)}</small>
                        </span>
                      </span>
                    </button>
                    {isOpen && (
                      <>
                        <div className="si-facts">
                          <div>
                            <span className="mut">Kỳ tới</span>
                            <b>
                              {st.nextPaymentDueDate
                                ? `${st.currentCycleNumber}/${st.termMonths} · ${fmtDmy(st.nextPaymentDueDate)}`
                                : 'Đã hoàn tất'}
                            </b>
                          </div>
                          <div>
                            <span className="mut">Trả xong</span>
                            <b>{st.remainingCycles > 0 ? `${fmtDmy(st.finalDueDate)} · còn ${st.remainingCycles} kỳ` : 'Đã xong'}</b>
                          </div>
                          <div>
                            <span className="mut">Đã trả</span>
                            <b>{money(st.paidAmount)}</b>
                          </div>
                          <div>
                            <span className="mut">Số tiền gốc</span>
                            <b>{money(tx.amount)}</b>
                          </div>
                          <div>
                            <span className="mut">Ngày chuyển trả góp</span>
                            <b>{fmtDmy(st.startDate)}</b>
                          </div>
                          <div>
                            <span className="mut">Sao kê đầu tiên</span>
                            <b>{fmtDmy(st.firstStatementDate)}</b>
                          </div>
                        </div>
                        <div className="dl-quick three">
                          <button
                            type="button"
                            className="btn pri"
                            disabled={st.paidCycles >= st.termMonths}
                            onClick={() => handleStepPaidCycles(tx, st.paidCycles, 1)}
                          >
                            +1 kỳ đã trả
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-expanded={instPanel === 'schedule'}
                            onClick={() => togglePanel('schedule')}
                          >
                            Lịch từng kỳ
                          </button>
                          <button
                            type="button"
                            className="btn"
                            aria-label="Thao tác khác"
                            aria-expanded={instPanel === 'menu'}
                            onClick={() => togglePanel('menu')}
                          >
                            <Ellipsis size={20} aria-hidden />
                          </button>
                        </div>
                        {instPanel === 'schedule' && (
                          <div className="si-facts">
                            {st.schedule.map(item => (
                              <div key={item.cycleIndex}>
                                <span className={item.status === 'current' ? 'inc' : 'mut'}>
                                  Kỳ {item.cycleIndex} · {fmtDmy(item.dueDate)}
                                  {item.status === 'paid' ? ' ✓' : item.status === 'current' ? ' · kỳ tới' : ''}
                                </span>
                                <b>{money(item.amount)}</b>
                              </div>
                            ))}
                          </div>
                        )}
                        {instPanel === 'menu' && (
                          <>
                            <button
                              type="button"
                              className="dl-row"
                              disabled={st.paidCycles <= 0}
                              onClick={() => handleStepPaidCycles(tx, st.paidCycles, -1)}
                            >
                              <span className="vl l">Bớt 1 kỳ đã trả</span>
                            </button>
                            <button type="button" className="dl-row" onClick={() => setConvertingTx(tx)}>
                              <span className="vl l">Sửa trả góp</span>
                              <ChevronRight size={20} aria-hidden />
                            </button>
                            <button type="button" className="dl-row" onClick={() => setViewingTx(tx)}>
                              <span className="vl l">Xem giao dịch</span>
                              <ChevronRight size={20} aria-hidden />
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )
              })}
            </div>

            <button type="button" className="btn dl-full" onClick={() => setShowPickTxModal(true)}>
              + Chuyển giao dịch sang trả góp
            </button>
          </>
        )}

        {/* Modal chọn giao dịch trong tháng để chuyển trả góp */}
        {showPickTxModal && (
          <SelectTxForInstallmentModal
            txs={txs}
            cats={cats}
            fund={fund}
            defaultMonthKey={
              filterMode !== 'current_cycle' &&
              filterMode !== 'prev_cycle' &&
              filterMode !== 'all'
                ? filterMode
                : ymd(today).slice(0, 7)
            }
            onClose={() => setShowPickTxModal(false)}
            onSelect={t => {
              setShowPickTxModal(false)
              setConvertingTx(t)
            }}
          />
        )}

        {/* Modal Chi tiết giao dịch hiển thị TRỰC TIẾP trên trang chi tiết thẻ (z-index 85) */}
        {viewingTx && (
          <TxDetailModal
            tx={viewingTx}
            onClose={() => setViewingTx(null)}
            onEdit={t => {
              setViewingTx(null)
              setEditingTx(t)
            }}
            onDuplicate={draft => {
              setViewingTx(null)
              setDupDraft(draft)
            }}
          />
        )}

        {editingTx && <TxForm tx={editingTx} onClose={() => setEditingTx(null)} />}
        {dupDraft && <TxForm draft={dupDraft} onClose={() => setDupDraft(null)} />}

        {/* Modal chuyển đổi / chỉnh sửa trả góp 3/6/12/24 tháng (z-index 92) */}
        {convertingTx && (
          <InstallmentConvertModal
            tx={convertingTx}
            fund={fund}
            catName={
              convertingTx.categoryId && cMap.get(convertingTx.categoryId)
                ? getCategoryFullName(cMap.get(convertingTx.categoryId)!, cats)
                : 'Chi tiêu thẻ'
            }
            catIcon={
              convertingTx.categoryId && cMap.get(convertingTx.categoryId)
                ? cMap.get(convertingTx.categoryId)!.icon
                : '💳'
            }
            today={today}
            onClose={() => setConvertingTx(null)}
          />
        )}
      </div>
    </div>
  )
}
