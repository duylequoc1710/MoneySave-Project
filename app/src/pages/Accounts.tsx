import { useState } from 'react'
import EmptyState from '../components/EmptyState'
import { ChevronRight, CreditCard, Settings } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Category, type Fund, type SavingsGoal, type Tx } from '../db'
import {
  analyzeCreditFund,
  computeTotalBalance,
  effectOn,
  findSavingsFund,
  groupCategoriesHierarchy,
  money,
} from '../lib'
import { FundForm } from '../components/accounts/FundForm'
import { AdjustBalanceModal } from '../components/accounts/AdjustBalanceModal'
import { TransferWalletModal } from '../components/accounts/TransferWalletModal'
import { CatForm } from '../components/accounts/CatForm'
import { CreditRow, GoalRow } from '../components/ListRows'
import CatDetailModal from '../components/CatDetailModal'
import CreditCardDetailModal from '../components/CreditCardDetailModal'
import SavingsGoalsModal from '../components/SavingsGoalsModal'
import { COLORS } from '../components/accounts/palette'
import { showAlert, showConfirm } from '../components/AppDialog'


const NO_FUNDS: Fund[] = []
const NO_CATS: Category[] = []
const NO_TXS: Tx[] = []
const NO_GOALS: SavingsGoal[] = []

export default function Accounts() {
  const nav = useNavigate()
  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)
  const txs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)
  const savingsGoals = useLiveQuery(
    () => db.savingsGoals.toArray().catch(() => NO_GOALS),
    [],
    NO_GOALS,
  )

  const [fundEdit, setFundEdit] = useState<Fund | null>(null)
  const [viewingCreditFundId, setViewingCreditFundId] = useState<number | null>(null)
  const [savingsModalState, setSavingsModalState] = useState<{
    open: boolean
    goalId?: number | null
    openCreate?: boolean
  }>({ open: false })
  const [catTab, setCatTab] = useState<'expense' | 'income'>('expense')
  const [catDetail, setCatDetail] = useState<Category | null>(null)
  const [catEdit, setCatEdit] = useState<Category | null>(null)
  const [adjustFund, setAdjustFund] = useState<Fund | null>(null)
  const [transferModal, setTransferModal] = useState<{
    fromFundId: number
    toFundId?: number
    amount?: number
    note?: string
  } | null>(null)

  const balance = (f: Fund) => f.initialBalance + txs.reduce((a, t) => a + effectOn(t, f.id!), 0)

  // Thẻ tín dụng nằm riêng ở mục "Thẻ tín dụng", không lặp lại trong danh sách ví
  const includedWallets = funds.filter(f => !f.excludeFromTotal && !f.archived && f.kind !== 'credit')
  const excludedWallets = funds.filter(f => f.excludeFromTotal && !f.archived && f.kind !== 'credit')
  const archivedWallets = funds.filter(f => f.archived)
  const creditFunds = funds.filter(f => f.kind === 'credit' && !f.archived)
  // Cùng con số "Tổng cộng" ở ô chọn ví và Sổ giao dịch
  const total = computeTotalBalance(funds, txs)
  const cardsInTotal = creditFunds.filter(f => !f.excludeFromTotal).reduce((s, f) => s + balance(f), 0)
  const cashFunds = funds.filter(f => f.kind !== 'credit' && !f.archived)
  const defaultSavingsFund = findSavingsFund(funds, savingsGoals[0]?.savingsFundId)
  const savingsFundBal = defaultSavingsFund ? balance(defaultSavingsFund) : 0
  const totalSavingsAllocated = savingsGoals.reduce(
    (s, g) => s + Math.max(0, g.allocatedAmount || 0),
    0,
  )
  async function delCat(c: Category) {
    const used = await db.txs.where('categoryId').equals(c.id!).count()
    if (used) {
      await showAlert({
        title: 'Không thể xoá nhóm',
        message: `Nhóm "${c.name}" đang có ${used} giao dịch, không thể xoá.`,
        icon: c.icon,
        tone: 'warning',
      })
      return
    }
    const ok = await showConfirm({
      title: `Xoá nhóm "${c.name}"?`,
      message:
        'Các nhóm con (nếu có) sẽ trở thành nhóm độc lập, không bị mất dữ liệu.',
      icon: c.icon,
      danger: true,
      confirmText: 'Xoá nhóm',
    })
    if (ok) {
      if (c.id) {
        await db.categories.where('parentId').equals(c.id).modify({ parentId: null })
      }
      await db.budgets.where('categoryId').equals(c.id!).delete()
      await db.categories.delete(c.id!)
    }
  }

  async function delFund(f: Fund) {
    const used = txs.filter(t => t.fundId === f.id || t.toFundId === f.id).length
    if (used) {
      await showAlert({
        title: 'Không thể xoá ví',
        message: `Quỹ "${f.name}" đang có ${used} giao dịch. Hãy dùng tính năng "Lưu trữ" hoặc xoá giao dịch trước.`,
        icon: f.icon,
        tone: 'warning',
      })
      return
    }
    const ok = await showConfirm({
      title: `Xoá quỹ "${f.name}"?`,
      message: 'Bạn có chắc chắn muốn xoá quỹ này khỏi hệ thống không?',
      icon: f.icon,
      danger: true,
      confirmText: 'Xoá quỹ',
    })
    if (ok) {
      await db.categories.where('fundId').equals(f.id!).modify({ fundId: null })
      await db.funds.delete(f.id!)
    }
  }

  const addWallet = () =>
    setFundEdit({
      name: '',
      icon: '👛',
      color: COLORS[0],
      initialBalance: 0,
      kind: 'cash',
      excludeFromTotal: false,
      notifyOnTx: false,
      archived: false,
    })

  const walletRow = (f: Fund) => {
    const bal = balance(f)
    return (
      <button key={f.id} type="button" className="rp-link rp-cat ov-row" onClick={() => setFundEdit(f)}>
        <span className="ico round" style={{ background: f.color + '28' }}>{f.icon}</span>
        <span className="rp-cat-body">
          <span className="rp-line">
            <b className="rp-name">{f.name}</b>
            <b className={bal < 0 ? 'exp' : ''}>{money(bal)}</b>
          </span>
        </span>
      </button>
    )
  }

  const { parentGroups, independent } = groupCategoriesHierarchy(cats.filter(c => c.type === catTab))
  const catChip = (c: Category) => (
    <button key={c.id} type="button" className="ac-chip" onClick={() => setCatDetail(c)}>
      <span aria-hidden>{c.icon}</span> {c.name}
    </button>
  )

  const addCreditCard = () =>
    setFundEdit({
      name: '',
      icon: '💳',
      color: '#8b5cf6',
      initialBalance: 0,
      kind: 'credit',
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 5,
    })

  return (
    <>
      <div className="ov-top">
        <b>Ví của tôi</b>
        <button type="button" className="icon-btn" onClick={() => nav('/settings')} title="Cài đặt" aria-label="Cài đặt">
          <Settings size={22} />
        </button>
      </div>

      {/* 1. Tổng cộng */}
      <div className="card rp-hero">
        <small className="mut">Tổng cộng</small>
        <strong className={total < 0 ? 'exp' : ''}>{money(total)}</strong>
        <div className="rp-pair" style={{ marginTop: 12 }}>
          <span>
            <small className="mut">Ví tiền</small>
            <b>{money(total - cardsInTotal)}</b>
          </span>
          <span>
            <small className="mut">Thẻ tín dụng</small>
            <b className={cardsInTotal < 0 ? 'exp' : ''}>{money(cardsInTotal)}</b>
          </span>
        </div>
      </div>

      {/* 2. Ví */}
      <div className="rp-head">
        <b>Ví tính vào tổng</b>
        <button type="button" className="link-green ov-link" onClick={addWallet}>
          + Thêm ví
        </button>
      </div>
      <div className="card" style={{ padding: '2px 14px' }}>
        {includedWallets.length === 0 && <div className="empty">Chưa có ví nào tính vào tổng</div>}
        {includedWallets.map(walletRow)}
      </div>

      {excludedWallets.length > 0 && (
        <>
          <div className="rp-head">
            <b>Không tính vào tổng</b>
          </div>
          <div className="card" style={{ padding: '2px 14px' }}>{excludedWallets.map(walletRow)}</div>
        </>
      )}

      {/* 3. Thẻ tín dụng */}
      <div className="rp-head">
        <b>Thẻ tín dụng</b>
        <button type="button" className="link-green ov-link" onClick={addCreditCard}>
          + Thêm thẻ
        </button>
      </div>
      <div className="card" style={{ padding: '6px 14px' }}>
        {creditFunds.length === 0 && (
          <EmptyState icon={CreditCard} title="Chưa có thẻ tín dụng" hint="Thêm thẻ để theo dõi hạn mức, ngày chốt sao kê, hạn thanh toán và trả góp." />
        )}
        {creditFunds.map(f => (
          <CreditRow
            key={f.id}
            fund={f}
            info={analyzeCreditFund(f, txs)}
            note={f.excludeFromTotal ? 'Không tính vào tổng' : undefined}
            onClick={() => setViewingCreditFundId(f.id!)}
          />
        ))}
      </div>

      {/* 4. Quỹ tiết kiệm */}
      <div className="rp-head">
        <b>Quỹ tiết kiệm</b>
        <button type="button" className="link-green ov-link" onClick={() => setSavingsModalState({ open: true, openCreate: true })}>
          + Kế hoạch
        </button>
      </div>
      <div className="card" style={{ padding: '6px 14px' }}>
        <button type="button" className="rp-link rp-cat" onClick={() => setSavingsModalState({ open: true })}>
          <span className="ico round" style={{ background: 'color-mix(in srgb, var(--inc) 18%, transparent)' }}>🐷</span>
          <span className="rp-cat-body">
            <span className="rp-line">
              <span className="rp-name">{defaultSavingsFund?.name ?? 'Quỹ Tiết Kiệm'}</span>
              <b>{money(savingsFundBal)}</b>
            </span>
            <small className="rp-name">Chưa phân bổ: {money(Math.max(0, savingsFundBal - totalSavingsAllocated))}</small>
          </span>
        </button>
        {savingsGoals.length === 0 && (
          <p className="mut" style={{ fontSize: 13, margin: '4px 0 10px' }}>
            Tạo kế hoạch (du lịch, mua sắm, khoá học…) để theo dõi tiến độ tích luỹ.
          </p>
        )}
        {savingsGoals.map(g => (
          <GoalRow key={g.id} goal={g} onClick={() => setSavingsModalState({ open: true, goalId: g.id })} />
        ))}
      </div>

      {/* 5. Nhóm giao dịch: nhóm cha là dòng, nhóm con là nhãn bấm được */}
      <div className="rp-head">
        <b>Nhóm giao dịch</b>
        <button
          type="button"
          className="link-green ov-link"
          onClick={() => setCatEdit({ name: '', type: catTab, icon: '🏷️', color: COLORS[0] })}
        >
          + Thêm nhóm
        </button>
      </div>
      <div className="card" style={{ padding: '12px 14px' }}>
        <div className="seg" role="tablist" style={{ marginBottom: 6 }}>
          {(
            [
              ['expense', 'Chi tiêu'],
              ['income', 'Thu nhập'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={catTab === k} className={catTab === k ? 'on' : ''} onClick={() => setCatTab(k)}>
              {label}
            </button>
          ))}
        </div>
        {parentGroups.map(({ parent, children }) => (
          <div key={parent.id} className="ov-row">
            <button type="button" className="rp-link rp-cat" onClick={() => setCatDetail(parent)}>
              <span className="ico round" style={{ background: parent.color + '28' }}>{parent.icon}</span>
              <span className="rp-cat-body">
                <b className="rp-name">{parent.name}</b>
                <small>{children.length} nhóm con</small>
              </span>
              <ChevronRight size={20} className="mut" aria-hidden />
            </button>
            <div className="ac-chips">{children.map(catChip)}</div>
          </div>
        ))}
        {independent.length > 0 && (
          <div className="ov-row">
            {parentGroups.length > 0 && <small className="mut ac-other">Nhóm khác</small>}
            <div className="ac-chips">{independent.map(catChip)}</div>
          </div>
        )}
        {parentGroups.length + independent.length === 0 && <div className="empty">Chưa có nhóm nào</div>}
      </div>

      {/* 6. Ví đã lưu trữ */}
      {archivedWallets.length > 0 && (
        <>
          <div className="rp-head">
            <b>Đã lưu trữ</b>
          </div>
          <div className="card" style={{ padding: '2px 14px', opacity: 0.7 }}>{archivedWallets.map(walletRow)}</div>
        </>
      )}

      {viewingCreditFundId != null && funds.find(f => f.id === viewingCreditFundId) && (
        <CreditCardDetailModal
          fund={funds.find(f => f.id === viewingCreditFundId)!}
          txs={txs}
          cats={cats}
          onClose={() => setViewingCreditFundId(null)}
          onEditFund={f => {
            setViewingCreditFundId(null)
            setFundEdit(f)
          }}
          onPayCard={(f, amount, note) => {
            const defaultSourceFund = cashFunds[0]?.id ?? funds[0]?.id ?? 1
            setViewingCreditFundId(null)
            setTransferModal({
              fromFundId: defaultSourceFund,
              toFundId: f.id,
              amount,
              note,
            })
          }}
        />
      )}

      {savingsModalState.open && (
        <SavingsGoalsModal
          initialGoalId={savingsModalState.goalId}
          initialOpenCreate={savingsModalState.openCreate}
          onClose={() => setSavingsModalState({ open: false })}
        />
      )}

      {fundEdit && (
        <FundForm
          f={fundEdit}
          onDel={delFund}
          onClose={() => setFundEdit(null)}
          onOpenTransfer={f => {
            setFundEdit(null)
            setTransferModal({ fromFundId: f.id! })
          }}
          onOpenAdjust={f => {
            setFundEdit(null)
            setAdjustFund(f)
          }}
        />
      )}
      {catDetail && (
        <CatDetailModal
          c={catDetail}
          allCats={cats}
          funds={funds}
          txs={txs}
          onEdit={c => {
            setCatDetail(null)
            setCatEdit(c)
          }}
          onDel={c => {
            setCatDetail(null)
            delCat(c)
          }}
          onClose={() => setCatDetail(null)}
        />
      )}
      {catEdit && (
        <CatForm
          c={catEdit}
          funds={funds}
          allCats={cats}
          onDel={delCat}
          onClose={() => setCatEdit(null)}
        />
      )}
      {adjustFund && (
        <AdjustBalanceModal
          initialFund={adjustFund}
          funds={funds}
          txs={txs}
          onClose={() => setAdjustFund(null)}
        />
      )}
      {transferModal && (
        <TransferWalletModal
          initial={transferModal}
          funds={funds}
          cats={cats}
          onClose={() => setTransferModal(null)}
        />
      )}
    </>
  )
}
