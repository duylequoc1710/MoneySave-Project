import { ChevronRight, Copy, Pencil, Trash2 } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { db, type Category, type Fund, type Tx } from '../db.ts'
import { computeInstallmentStatus, fmtDmy, getCategoryFullName, money, txTimeLabel } from '../lib.ts'
import type { TxFormDraft } from './TxForm.tsx'
import SheetHead from './SheetHead.tsx'
import { showAlert, showConfirm } from './AppDialog.tsx'
import { InstallmentConvertModal } from './CreditCardDetailModal.tsx'

interface TxDetailModalProps {
  tx: Tx
  onClose: () => void
  onEdit: (tx: Tx) => void
  onDuplicate: (draft: TxFormDraft) => void
}

const NO_FUNDS: Fund[] = []
const NO_CATS: Category[] = []

export default function TxDetailModal({
  tx: initialTx,
  onClose,
  onEdit,
  onDuplicate,
}: TxDetailModalProps) {
  const [deleting, setDeleting] = useState(false)
  const [showInstallmentModal, setShowInstallmentModal] = useState(false)
  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)
  const liveTx = useLiveQuery(
    async () => (initialTx.id ? ((await db.txs.get(initialTx.id)) ?? initialTx) : initialTx),
    [initialTx.id],
    initialTx,
  )
  const tx = liveTx ?? initialTx

  const isTransfer = tx.type === 'transfer'
  const isIncome = tx.type === 'income'
  const isExpense = tx.type === 'expense'
  const isSavingsAlloc = tx.savingsAction === 'allocate'
  const isSavingsWithdraw = tx.savingsAction === 'withdraw'
  const isSavingsTx = isSavingsAlloc || isSavingsWithdraw

  const cat = isTransfer ? undefined : cats.find(c => c.id === tx.categoryId)
  const fromFund = funds.find(f => f.id === tx.fundId)
  const toFund = isTransfer ? funds.find(f => f.id === tx.toFundId) : undefined
  const isCreditExpense = isExpense && fromFund?.kind === 'credit'
  const instStatus = isCreditExpense ? computeInstallmentStatus(tx, fromFund) : null

  // Định dạng ngày theo chuẩn tiếng Việt có viết hoa đầu dòng: "Thứ Bảy, 17 tháng 10 2026"
  const rawDate = new Date(tx.date + 'T12:00:00')
  const dateStr = format(rawDate, "EEEE, dd 'tháng' M yyyy", { locale: vi })
  const formattedDate = dateStr.charAt(0).toUpperCase() + dateStr.slice(1)

  const amountColor = isSavingsAlloc
    ? 'var(--inc, #28c76f)'
    : isSavingsWithdraw
      ? 'var(--warn, #f59e0b)'
      : isIncome
        ? 'var(--inc, #28c76f)'
        : isExpense
          ? 'var(--exp, #f25551)'
          : 'var(--fg, #f1f5f9)'

  const amountPrefix = isSavingsAlloc ? '+' : isSavingsWithdraw ? '-' : isIncome ? '+' : isExpense ? '-' : ''

  async function handleDelete() {
    if (!tx.id) return
    const ok = await showConfirm({
      title: 'Xoá giao dịch này?',
      message: 'Bạn có chắc chắn muốn xoá giao dịch này khỏi sổ giao dịch không?',
      danger: true,
      confirmText: 'Xoá giao dịch',
    })
    if (!ok) return
    try {
      setDeleting(true)
      await db.txs.delete(tx.id)
      onClose()
    } catch (e) {
      await showAlert({
        title: 'Lỗi khi xoá giao dịch',
        message: 'Lỗi khi xóa giao dịch: ' + (e as Error).message,
        tone: 'danger',
      })
      setDeleting(false)
    }
  }

  function handleDuplicate() {
    onDuplicate({
      type: tx.type,
      amount: tx.amount,
      fundId: tx.fundId,
      toFundId: tx.toFundId ?? null,
      categoryId: tx.categoryId ?? null,
      note: tx.note,
    })
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 85 }}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead
          title="Chi tiết giao dịch"
          onClose={onClose}
          right={
            <button type="button" className="dl-ib" aria-label="Sửa giao dịch" onClick={() => onEdit(tx)}>
              <Pencil size={20} aria-hidden />
            </button>
          }
        />

        <div className="card rp-hero" style={{ '--tone': amountColor } as CSSProperties}>
          <div className="dl-id" style={{ marginBottom: 10 }}>
            <span className="ico round" style={{ background: `color-mix(in srgb, ${cat?.color ?? amountColor} 18%, transparent)` }}>
              {isSavingsTx ? (tx.savingsGoalIcon || '🎯') : isTransfer ? '🔁' : (cat?.icon ?? '❓')}
            </span>
            <b style={{ fontSize: 18, overflowWrap: 'anywhere' }}>
              {isSavingsAlloc
                ? `Phân bổ: ${tx.savingsGoalName ?? 'Kế hoạch'}`
                : isSavingsWithdraw
                  ? `Rút mục tiêu: ${tx.savingsGoalName ?? 'Kế hoạch'}`
                  : isTransfer
                    ? 'Chuyển quỹ'
                    : cat
                      ? getCategoryFullName(cat, cats)
                      : 'Không có nhóm'}
            </b>
          </div>
          <strong style={{ color: amountColor }}>
            {amountPrefix}
            {money(tx.amount)}
          </strong>
        </div>

        <div className="card dl-rows">
          <div className="dl-row">
            <span className="lb">Ngày</span>
            <span className="vl">
              {formattedDate}
              {txTimeLabel(tx) && <small>{txTimeLabel(tx)}</small>}
            </span>
          </div>
          <div className="dl-row">
            <span className="lb">{isTransfer ? 'Từ' : 'Ví'}</span>
            <span className="vl">
              {isSavingsWithdraw ? `🎯 ${tx.savingsGoalName ?? 'Mục tiêu'}` : fromFund ? `${fromFund.icon} ${fromFund.name}` : 'Chưa chọn ví'}
            </span>
          </div>
          {isTransfer && (
            <div className="dl-row">
              <span className="lb">Đến</span>
              <span className="vl">
                {isSavingsAlloc
                  ? `🎯 ${tx.savingsGoalName ?? 'Mục tiêu'}`
                  : isSavingsWithdraw
                    ? (fromFund?.name ?? 'Ví Tiết Kiệm')
                    : toFund
                      ? `${toFund.icon} ${toFund.name}`
                      : 'Ví đích'}
              </span>
            </div>
          )}
          {tx.note && (
            <div className="dl-row">
              <span className="lb">Ghi chú</span>
              <span className="vl">{tx.note}</span>
            </div>
          )}
          {tx.excludeFromReport && (
            <div className="dl-row">
              <span className="lb">Báo cáo</span>
              <span className="vl">Không tính vào</span>
            </div>
          )}
          {tx.recurringId && (
            <div className="dl-row">
              <span className="lb">Nguồn</span>
              <span className="vl">Khoản định kỳ</span>
            </div>
          )}
        </div>

        {isCreditExpense && (
          <div className="card dl-rows">
            <button type="button" className="dl-row" onClick={() => setShowInstallmentModal(true)}>
              <span className="vl l">
                {instStatus ? `Trả góp ${instStatus.termMonths} tháng` : 'Chuyển sang trả góp'}
                <small>
                  {instStatus
                    ? `${money(instStatus.monthlyAmount)}/kỳ, đã trả ${instStatus.paidCycles}/${instStatus.termMonths} kỳ`
                    : '3, 6, 12 hoặc 24 tháng'}
                </small>
              </span>
              <ChevronRight size={20} aria-hidden />
            </button>
            {instStatus && (
              <div className="dl-row">
                <span className="lb">Còn lại</span>
                <span className="vl">
                  {money(instStatus.remainingBalance)}
                  <small>kỳ cuối {fmtDmy(instStatus.finalDueDate)}</small>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="dl-quick" style={{ marginBottom: 0 }}>
          <button type="button" className="btn" onClick={handleDuplicate}>
            <Copy size={20} aria-hidden /> Sao chép
          </button>
          <button type="button" className="btn dng" onClick={handleDelete} disabled={deleting}>
            <Trash2 size={20} aria-hidden /> {deleting ? 'Đang xoá…' : 'Xoá'}
          </button>
        </div>

        {showInstallmentModal && (
          <InstallmentConvertModal
            tx={tx}
            fund={fromFund}
            catName={cat ? getCategoryFullName(cat, cats) : 'Chi tiêu thẻ'}
            catIcon={cat?.icon ?? '💳'}
            onClose={() => setShowInstallmentModal(false)}
          />
        )}
      </div>
    </div>
  )
}
