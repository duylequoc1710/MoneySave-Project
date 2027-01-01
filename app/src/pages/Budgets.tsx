import { useMemo, useState } from 'react'
import EmptyState from '../components/EmptyState'
import { ChevronRight, PiggyBank, Repeat, Target } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { startOfMonth } from 'date-fns'
import DateInput from '../components/DateInput'
import SheetHead from '../components/SheetHead'
import CategoryPickerModal from '../components/CategoryPickerModal'
import { InAppSelect, fundsToSelectOptions } from '../components/InAppSelectModal'
import { NumericInputBox } from '../components/Keypad'
import { showConfirm } from '../components/AppDialog'
import {
  db,
  getNextOccurrence,
  dueDateForEarlyEntry,
  processRecurringTransactions,
  type Budget,
  type Category,
  type Fund,
  type RecFrequency,
  type RecurringTx,
  type Tx,
  type TxType,
} from '../db'
import {
  evaluateKeypadExpression,
  filterReportableTxs,
  fmtDmy,
  getCategoryFullName,
  money,
  monthKey,
  monthLabel,
  ymd,
} from '../lib'

const NO_CATS: Category[] = []
const NO_FUNDS: Fund[] = []
const NO_TXS: Tx[] = []
const NO_BUDGETS: Budget[] = []
const NO_RECS: RecurringTx[] = []

const FREQ_LABEL: Record<RecFrequency, string> = {
  monthly: 'Hàng tháng',
  weekly: 'Hàng tuần',
  daily: 'Hàng ngày',
  yearly: 'Hàng năm',
}

const BUDGET_QUICK_AMOUNTS = [500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000]

function formatDigitsWithCommas(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '')
  if (!digits) return ''
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export default function Budgets() {
  const [tab, setTab] = useState<'recurring' | 'budget'>('recurring')
  const [curMonth] = useState(() => startOfMonth(new Date()))
  const [recEdit, setRecEdit] = useState<RecurringTx | 'new' | null>(null)
  const [budgetModalCatId, setBudgetModalCatId] = useState<number | 'new' | null>(null)

  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)
  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const txs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)
  const budgets = useLiveQuery(() => db.budgets.toArray(), [], NO_BUDGETS)
  const recurrings = useLiveQuery(() => db.recurrings.toArray(), [], NO_RECS)

  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])
  const fMap = useMemo(() => new Map(funds.map(f => [f.id!, f])), [funds])
  const [todayDate] = useState(() => new Date())
  const todayStr = ymd(todayDate)

  const k = monthKey(curMonth)
  const reportableTxs = useMemo(() => filterReportableTxs(txs, funds, 0), [txs, funds])

  // Tính tổng đã chi trong tháng cho từng nhóm (nếu là nhóm cha thì cộng cả chi tiêu của các nhóm con)
  const monthExpenseByCat = useMemo(() => {
    const directMap = new Map<number, number>()
    reportableTxs
      .filter(t => t.type === 'expense' && t.date.startsWith(k))
      .forEach(t => {
        const cid = t.categoryId ?? 0
        directMap.set(cid, (directMap.get(cid) ?? 0) + t.amount)
      })

    const totalMap = new Map<number, number>()
    for (const c of cats) {
      if (!c.id) continue
      let sum = directMap.get(c.id) ?? 0
      // Cộng thêm các nhóm con trực thuộc nếu người dùng đặt ngân sách cho Nhóm cha
      for (const ch of cats) {
        if (ch.parentId === c.id && ch.id) {
          sum += directMap.get(ch.id) ?? 0
        }
      }
      totalMap.set(c.id, sum)
    }
    return totalMap
  }, [reportableTxs, k, cats])

  // Chỉ lấy các ngân sách đang hiệu lực trong tháng hiện tại (lặp lại hàng tháng hoặc đặt cho đúng tháng k)
  const activeBudgets = useMemo(
    () =>
      budgets.filter(
        b =>
          b.limit > 0 &&
          cMap.has(b.categoryId) &&
          (b.repeatNextMonth !== false || !b.month || b.month === k),
      ),
    [budgets, cMap, k],
  )

  const bMap = useMemo(() => new Map(activeBudgets.map(b => [b.categoryId, b])), [activeBudgets])

  const totalBudgetLimit = useMemo(
    () => activeBudgets.reduce((s, b) => s + b.limit, 0),
    [activeBudgets],
  )
  const totalBudgetSpent = useMemo(
    () => activeBudgets.reduce((s, b) => s + (monthExpenseByCat.get(b.categoryId) ?? 0), 0),
    [activeBudgets, monthExpenseByCat],
  )

  const totalFixedExpenseMonthly = recurrings
    .filter(r => r.active && r.type === 'expense')
    .reduce((s, r) => s + r.amount, 0)

  const budgetLeft = totalBudgetLimit - totalBudgetSpent
  const budgetPct = totalBudgetLimit > 0 ? Math.round((totalBudgetSpent / totalBudgetLimit) * 100) : 0

  // Khoản đang bật trước, đến hạn sớm nhất lên đầu
  const activeCount = recurrings.filter(r => r.active).length
  const sortedRecs = recurrings
    .map(rec => ({ rec, next: getNextOccurrence(rec, todayStr) }))
    .sort((a, b) => Number(b.rec.active) - Number(a.rec.active) || a.next.localeCompare(b.next))

  async function toggleRecActive(rec: RecurringTx) {
    if (!rec.id) return
    const nextState = !rec.active
    await db.recurrings.update(rec.id, { active: nextState })
    if (nextState) await processRecurringTransactions()
  }

  async function triggerNow(rec: RecurringTx) {
    await db.txs.add({
      type: rec.type,
      amount: rec.amount,
      date: todayStr,
      fundId: rec.fundId,
      toFundId: rec.type === 'transfer' ? (rec.toFundId ?? null) : null,
      categoryId: rec.type === 'transfer' ? null : (rec.categoryId ?? null),
      note: rec.note ? `${rec.note} (Định kỳ: ${rec.name})` : `[Định kỳ] ${rec.name}`,
      createdAt: Date.now(),
      recurringId: rec.id ?? null,
    })
    if (rec.id) {
      // Tính là đã ghi cho kỳ tới, để đến hạn không tự ghi thêm lần nữa
      await db.recurrings.update(rec.id, { lastGeneratedDate: dueDateForEarlyEntry(rec, todayStr) })
    }
  }

  return (
    <>
      <div className="ov-top bg-top">
        <b>Ngân sách & Định kỳ</b>
      </div>

      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'recurring'} className={tab === 'recurring' ? 'on' : ''} onClick={() => setTab('recurring')}>
          <Repeat size="1.1em" /> Định kỳ ({recurrings.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'budget'} className={tab === 'budget' ? 'on' : ''} onClick={() => setTab('budget')}>
          <Target size="1.1em" /> Ngân sách ({activeBudgets.length})
        </button>
      </div>

      {tab === 'recurring' && (
        <>
          <div className="card rp-hero">
            <small className="mut">Chi cố định đang bật</small>
            <strong>{money(totalFixedExpenseMonthly)}</strong>
            <div className="rp-pair" style={{ marginTop: 12 }}>
              <span>
                <small className="mut">Đang bật</small>
                <b>
                  {activeCount}/{recurrings.length} khoản
                </b>
              </span>
              <span>
                <small className="mut">Lần ghi sổ tới</small>
                <b>{activeCount > 0 ? fmtDmy(sortedRecs[0].next) : '—'}</b>
              </span>
            </div>
          </div>

          <div className="rp-head">
            <b>Các khoản định kỳ</b>
            <button type="button" className="link-green ov-link" onClick={() => setRecEdit('new')}>
              + Thêm khoản
            </button>
          </div>
          <div className="card" style={{ padding: '2px 14px' }}>
            {recurrings.length === 0 && (
              <EmptyState
                icon={Repeat}
                title="Chưa có giao dịch định kỳ"
                hint="Thêm tiền nhà, điện, nước, internet hoặc lương cố định, app sẽ tự ghi sổ khi đến ngày."
              />
            )}
            {sortedRecs.map(({ rec, next }) => {
              const cat = cMap.get(rec.categoryId ?? -1)
              const fund = fMap.get(rec.fundId)
              return (
                <div className="ov-row" key={rec.id}>
                  <button type="button" className={`rp-link rp-cat ${rec.active ? '' : 'bg-off'}`} onClick={() => setRecEdit(rec)}>
                    <span className="ico round" style={{ background: (cat?.color ?? '#10b981') + '28' }}>
                      {rec.type === 'transfer' ? '🔁' : (cat?.icon ?? '🧾')}
                    </span>
                    <span className="rp-cat-body">
                      <span className="rp-line">
                        <b className="rp-name">{rec.name}</b>
                        <b className={rec.type === 'income' ? 'inc' : rec.type === 'expense' ? 'exp' : ''}>
                          {rec.type === 'income' ? '+' : rec.type === 'expense' ? '-' : ''}
                          {money(rec.amount)}
                        </b>
                      </span>
                      <small className="rp-name">
                        {FREQ_LABEL[rec.frequency]}
                        {rec.frequency === 'monthly' && rec.dayOfMonth ? ` ngày ${rec.dayOfMonth}` : ''} · {fund?.name ?? '—'}
                        {rec.type === 'transfer' ? ` → ${fMap.get(rec.toFundId ?? -1)?.name ?? '—'}` : ''}
                      </small>
                      {fund?.archived && <small className="exp">Ví này đang lưu trữ</small>}
                    </span>
                  </button>
                  <div className="ov-due bg-rec">
                    <span className="mut">
                      {rec.active ? `Kỳ tới ${fmtDmy(next)}` : 'Đang tạm dừng'}
                      {rec.lastGeneratedDate && <small>Đã ghi kỳ {fmtDmy(rec.lastGeneratedDate)}</small>}
                    </span>
                    <button type="button" className="dl-sel" title="Ghi vào sổ hôm nay, thay cho kỳ tới" onClick={() => triggerNow(rec)}>
                      Ghi ngay
                    </button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rec.active}
                      className={`ios-switch ${rec.active ? 'on' : ''}`}
                      aria-label={`Tự ghi sổ ${rec.name}`}
                      onClick={() => toggleRecActive(rec)}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      {tab === 'budget' && (
        <>
          <div className="card rp-hero">
            <small className="mut">
              {budgetLeft < 0 ? 'Vượt ngân sách' : 'Ngân sách còn lại'} · {monthLabel(curMonth)}
            </small>
            <strong className={budgetLeft < 0 ? 'exp' : ''}>{money(Math.abs(budgetLeft))}</strong>
            {totalBudgetLimit > 0 && (
              <>
                <span className="rp-pig-row">
                  <span className="rp-track" aria-hidden>
                    <span className={budgetLeft < 0 ? 'over' : ''} style={{ width: `${Math.min(100, budgetPct)}%` }} />
                  </span>
                  <span className={`rp-pig ${budgetLeft < 0 ? 'over' : ''}`}>
                    <PiggyBank size={22} aria-hidden />
                  </span>
                </span>
                <span className="rp-pig-note">
                  <span className={budgetLeft < 0 ? 'exp' : 'mut'}>Đã chi {budgetPct}%</span>
                  {budgetLeft >= 0 && <span className="inc">Heo còn {100 - budgetPct}%</span>}
                </span>
              </>
            )}
            <div className="rp-pair">
              <span>
                <small className="mut">Đã chi</small>
                <b>{money(totalBudgetSpent)}</b>
              </span>
              <span>
                <small className="mut">Tổng hạn mức</small>
                <b>{money(totalBudgetLimit)}</b>
              </span>
            </div>
          </div>

          <div className="rp-head">
            <b>Theo nhóm</b>
            <button type="button" className="link-green ov-link" onClick={() => setBudgetModalCatId('new')}>
              + Đặt ngân sách
            </button>
          </div>
          <div className="card" style={{ padding: '6px 14px' }}>
            {activeBudgets.length === 0 && (
              <EmptyState icon={Target} title="Chưa đặt ngân sách tháng" hint="Chọn nhóm chi tiêu muốn giới hạn; có thể bật tự lặp lại cho tháng sau." />
            )}
            {activeBudgets.map(b => {
              const c = cMap.get(b.categoryId)!
              const spent = monthExpenseByCat.get(b.categoryId) ?? 0
              const pct = Math.round((spent / b.limit) * 100)
              const over = spent > b.limit
              const [parent, child] = getCategoryFullName(c, cats).split(' › ')
              return (
                <button key={b.id} type="button" className="rp-link rp-cat" onClick={() => setBudgetModalCatId(b.categoryId)}>
                  <span className="ico round" style={{ background: c.color + '28' }}>{c.icon}</span>
                  <span className="rp-cat-body">
                    <span className="rp-line">
                      <span className="rp-name">{child ?? parent}</span>
                      <b className={over ? 'exp' : ''}>{over ? `Vượt ${money(spent - b.limit)}` : `Còn ${money(b.limit - spent)}`}</b>
                    </span>
                    <span className="rp-track" aria-hidden>
                      <span style={{ width: `${spent > 0 ? Math.min(100, Math.max(4, pct)) : 0}%`, background: over ? 'var(--exp)' : c.color }} />
                    </span>
                    <span className="rp-line mut">
                      <small className="rp-name">
                        {money(spent)} / {money(b.limit)}
                      </small>
                      <small className={over ? 'exp' : ''}>{pct}%</small>
                    </span>
                    {b.repeatNextMonth === false && <small>Chỉ áp dụng tháng này</small>}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}

      {recEdit && (
        <RecurringForm
          rec={recEdit === 'new' ? undefined : recEdit}
          funds={funds}
          cats={cats}
          onClose={() => setRecEdit(null)}
        />
      )}

      {budgetModalCatId !== null && (
        <BudgetFormModal
          initialCategoryId={budgetModalCatId === 'new' ? undefined : budgetModalCatId}
          cats={cats}
          bMap={bMap}
          monthExpenseByCat={monthExpenseByCat}
          curMonthKey={k}
          curMonthLabel={monthLabel(curMonth)}
          onClose={() => setBudgetModalCatId(null)}
        />
      )}
    </>
  )
}

function BudgetFormModal({
  initialCategoryId,
  cats,
  bMap,
  monthExpenseByCat,
  curMonthKey,
  curMonthLabel,
  onClose,
}: {
  initialCategoryId?: number
  cats: Category[]
  bMap: Map<number, Budget>
  monthExpenseByCat: Map<number, number>
  curMonthKey: string
  curMonthLabel: string
  onClose: () => void
}) {
  const expenseCats = useMemo(() => cats.filter(c => c.type === 'expense'), [cats])
  const defaultCat = useMemo(() => {
    if (initialCategoryId) return expenseCats.find(c => c.id === initialCategoryId)
    // Ưu tiên gợi ý nhóm chưa đặt ngân sách khi bấm "+ Đặt ngân sách"
    return expenseCats.find(c => c.id && !bMap.has(c.id)) ?? expenseCats[0]
  }, [initialCategoryId, expenseCats, bMap])

  const [categoryId, setCategoryId] = useState<number | ''>(defaultCat?.id ?? '')
  const existingBudget = typeof categoryId === 'number' ? bMap.get(categoryId) : undefined

  const [limitStr, setLimitStr] = useState<string>(() =>
    existingBudget?.limit ? formatDigitsWithCommas(String(existingBudget.limit)) : '',
  )
  const [repeatNextMonth, setRepeatNextMonth] = useState<boolean>(
    existingBudget ? existingBudget.repeatNextMonth !== false : true,
  )
  const [showCatPicker, setShowCatPicker] = useState(false)
  const [err, setErr] = useState('')

  const selCat = expenseCats.find(c => c.id === categoryId) ?? defaultCat
  const currentSpent = selCat?.id ? (monthExpenseByCat.get(selCat.id) ?? 0) : 0

  function handleSelectCategory(cat: Category) {
    if (!cat.id) return
    setCategoryId(cat.id)
    const ex = bMap.get(cat.id)
    if (ex) {
      setLimitStr(formatDigitsWithCommas(String(ex.limit)))
      setRepeatNextMonth(ex.repeatNextMonth !== false)
    }
  }

  async function handleSave() {
    if (!selCat?.id) {
      setErr('Vui lòng chọn nhóm giao dịch')
      return
    }
    const n = Math.round(evaluateKeypadExpression(limitStr))
    if (!n || n <= 0) {
      setErr('Vui lòng nhập hạn mức ngân sách lớn hơn 0 ₫')
      return
    }
    const existing = await db.budgets.where('categoryId').equals(selCat.id).first()
    const payload: Budget = {
      ...(existing?.id ? { id: existing.id } : {}),
      categoryId: selCat.id,
      limit: n,
      repeatNextMonth,
      month: curMonthKey,
    }
    if (existing?.id) await db.budgets.put(payload)
    else await db.budgets.add(payload)
    onClose()
  }

  async function handleDelete() {
    if (!selCat?.id) return
    const existing = await db.budgets.where('categoryId').equals(selCat.id).first()
    if (!existing?.id) return
    const ok = await showConfirm({
      title: `Xoá ngân sách "${selCat.name}"?`,
      message: 'Nhóm này sẽ được gỡ khỏi danh sách theo dõi ngân sách tháng.',
      icon: selCat.icon,
      danger: true,
      confirmText: 'Xoá ngân sách',
    })
    if (!ok) return
    await db.budgets.delete(existing.id)
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 90 }}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title={existingBudget ? 'Sửa ngân sách' : 'Đặt ngân sách'} onClose={onClose} />
        <NumericInputBox
          variant="hero"
          label="Hạn mức mỗi tháng"
          value={limitStr}
          onChange={val => {
            setErr('')
            setLimitStr(val)
          }}
          suggestions={BUDGET_QUICK_AMOUNTS}
        />
        <div className="card dl-rows">
          <button type="button" className="dl-row" onClick={() => setShowCatPicker(true)}>
            <span className="lb">Nhóm</span>
            <span className="vl">{selCat ? `${selCat.icon} ${getCategoryFullName(selCat, cats)}` : 'Chọn nhóm'}</span>
            <ChevronRight size={20} aria-hidden />
          </button>
          <div className="dl-row">
            <span className="lb">Đã chi {curMonthLabel}</span>
            <span className={`vl ${currentSpent > evaluateKeypadExpression(limitStr) ? 'exp' : ''}`}>{money(currentSpent)}</span>
          </div>
          <div className="dl-row">
            <span className="vl l">
              Lặp lại tháng sau
              <small>{repeatNextMonth ? 'Dùng hạn mức này cho các tháng kế tiếp' : `Chỉ áp dụng ${curMonthLabel}`}</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${repeatNextMonth ? 'on' : ''}`}
              aria-pressed={repeatNextMonth}
              onClick={() => setRepeatNextMonth(v => !v)}
              aria-label="Lặp lại tháng sau"
            />
          </div>
        </div>
        {existingBudget && (
          <button type="button" className="ov-link exp dl-full" onClick={handleDelete}>
            Xoá ngân sách này
          </button>
        )}
        <div className="dl-foot">
          {err && <p className="exp" role="alert">{err}</p>}
          <button type="button" className="btn pri" onClick={handleSave}>
            Lưu
          </button>
        </div>

        {showCatPicker && (
          <CategoryPickerModal
            type="expense"
            selectedId={selCat?.id ?? ''}
            categories={expenseCats}
            onSelect={handleSelectCategory}
            onClose={() => setShowCatPicker(false)}
          />
        )}
      </div>
    </div>
  )
}

function RecurringForm({
  rec,
  funds,
  cats,
  onClose,
}: {
  rec?: RecurringTx
  funds: Fund[]
  cats: Category[]
  onClose: () => void
}) {
  const [todayDate] = useState(() => new Date())
  const [name, setName] = useState(rec?.name ?? '')
  const [type, setType] = useState<TxType>(rec?.type ?? 'expense')
  const [amount, setAmount] = useState(rec ? String(rec.amount) : '')
  const [frequency, setFrequency] = useState<RecFrequency>(rec?.frequency ?? 'monthly')
  const [dayOfMonth, setDayOfMonth] = useState<string>(String(rec?.dayOfMonth ?? todayDate.getDate()))
  const [startDate, setStartDate] = useState(rec?.startDate ?? ymd(todayDate))
  const [fundId, setFundId] = useState<number | ''>(rec?.fundId ?? '')
  const [toFundId, setToFundId] = useState<number | ''>(rec?.toFundId ?? '')
  const [categoryId, setCategoryId] = useState<number | ''>(rec?.categoryId ?? '')
  const [showCatPicker, setShowCatPicker] = useState(false)
  const [note, setNote] = useState(rec?.note ?? '')
  const [err, setErr] = useState('')

  const list = cats.filter(c => c.type === type)
  const selCat = type === 'transfer' ? undefined : (cats.find(c => c.id === categoryId) ?? list[0])
  // Cùng quy tắc với TxForm: không có căn cứ thì để trống, không tự điền ví đầu danh sách
  const usable = funds.filter(f => !f.archived)
  const fid = fundId !== '' ? fundId : (usable.find(f => f.id === selCat?.fundId) ?? (usable.length === 1 ? usable[0] : undefined))?.id

  async function save() {
    const amt = Math.round(evaluateKeypadExpression(amount))
    if (!name.trim()) return setErr('Nhập tên hóa đơn / giao dịch định kỳ')
    if (!amt || amt <= 0) return setErr('Nhập số tiền cố định hợp lệ')
    if (fid == null) return setErr('Chọn ví cho khoản này')
    if (type === 'transfer' && (!toFundId || toFundId === fid)) return setErr('Chọn quỹ nhận khác quỹ nguồn')

    const data: RecurringTx = {
      name: name.trim(),
      type,
      amount: amt,
      fundId: fid,
      toFundId: type === 'transfer' ? Number(toFundId) : null,
      categoryId: type === 'transfer' ? null : (selCat?.id ?? null),
      note: note.trim(),
      frequency,
      dayOfMonth: frequency === 'monthly' ? Math.min(31, Math.max(1, Math.round(evaluateKeypadExpression(dayOfMonth)) || todayDate.getDate())) : undefined,
      startDate,
      lastGeneratedDate: rec?.lastGeneratedDate ?? null,
      active: rec?.active ?? true,
    }
    if (rec?.id) await db.recurrings.put({ ...data, id: rec.id })
    else await db.recurrings.add(data)
    await processRecurringTransactions()
    onClose()
  }

  async function del() {
    if (!rec?.id) return
    const ok = await showConfirm({
      title: 'Xoá cài đặt định kỳ',
      message: `Bạn có chắc muốn xoá cài đặt định kỳ "${rec.name}" không?`,
      danger: true,
      confirmText: 'Xoá định kỳ',
    })
    if (ok) {
      await db.recurrings.delete(rec.id)
      onClose()
    }
  }

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 90 }}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title={rec ? 'Sửa khoản định kỳ' : 'Thêm khoản định kỳ'} onClose={onClose} />
        <div className="seg">
          {(['expense', 'income', 'transfer'] as TxType[]).map(t => (
            <button
              key={t}
              type="button"
              className={type === t ? 'on' : ''}
              onClick={() => {
                setType(t)
                setCategoryId('')
              }}
            >
              {t === 'expense' ? 'Chi tiêu' : t === 'income' ? 'Thu nhập' : 'Chuyển tiền'}
            </button>
          ))}
        </div>
        <NumericInputBox
          variant="hero"
          label="Số tiền mỗi kỳ"
          color={`var(--${type === 'expense' ? 'exp' : type === 'income' ? 'inc' : 'info'})`}
          value={amount}
          onChange={v => {
            setAmount(v)
            setErr('')
          }}
        />
        <div className="card dl-rows">
          <label className="dl-row">
            <span className="lb">Tên</span>
            <input
              value={name}
              onChange={e => {
                setName(e.target.value)
                setErr('')
              }}
              placeholder="VD: Tiền nhà"
            />
          </label>
          {type !== 'transfer' && (
            <button type="button" className="dl-row" onClick={() => setShowCatPicker(true)}>
              <span className="lb">Nhóm</span>
              <span className="vl">{selCat ? `${selCat.icon} ${selCat.name}` : 'Chọn nhóm'}</span>
              <ChevronRight size={20} aria-hidden />
            </button>
          )}
          <InAppSelect
            label={type === 'transfer' ? 'Từ ví' : type === 'income' ? 'Nhận vào' : 'Trả bằng'}
            title={type === 'transfer' ? 'Chọn ví nguồn' : 'Chọn ví / thẻ'}
            value={fid ?? 0}
            options={fundsToSelectOptions(funds)}
            onChange={v => setFundId(Number(v))}
          />
          {type === 'transfer' && (
            <InAppSelect
              label="Đến ví / thẻ"
              title="Chọn ví / thẻ nhận"
              value={toFundId === '' ? 0 : Number(toFundId)}
              options={fundsToSelectOptions(
                funds.filter(f => f.id !== fid),
                undefined,
                { emptyOption: { value: 0, label: 'Chọn ví / thẻ nhận', icon: '👛' } }
              )}
              onChange={v => {
                setToFundId(v === 0 ? '' : Number(v))
                setErr('')
              }}
            />
          )}
        </div>
        <div className="card dl-rows">
          <InAppSelect<RecFrequency>
            label="Lặp lại"
            title="Chọn tần suất lặp"
            value={frequency}
            options={[
              { value: 'monthly', label: 'Hàng tháng', icon: '🗓️' },
              { value: 'weekly', label: 'Hàng tuần', icon: '📅' },
              { value: 'daily', label: 'Hàng ngày', icon: '⏰' },
              { value: 'yearly', label: 'Hàng năm', icon: '🎉' },
            ]}
            onChange={v => setFrequency(v)}
          />
          {frequency === 'monthly' && (
            <NumericInputBox
              variant="row"
              label="Ngày trong tháng"
              value={dayOfMonth}
              onChange={setDayOfMonth}
              suffix=""
              suggestions={[1, 5, 10, 15, 25, 30]}
              minVal={1}
              maxVal={31}
            />
          )}
          <DateInput label="Bắt đầu từ" value={startDate} onChange={setStartDate} />
          <label className="dl-row">
            <span className="lb">Ghi chú</span>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="Không bắt buộc" />
          </label>
        </div>
        {rec && (
          <button type="button" className="ov-link exp dl-full" onClick={del}>
            Xoá khoản định kỳ này
          </button>
        )}
        <div className="dl-foot">
          {err && <p className="exp" role="alert">{err}</p>}
          <button type="button" className="btn pri" onClick={save}>
            Lưu
          </button>
        </div>

        {showCatPicker && (
          <CategoryPickerModal
            type={type}
            selectedId={selCat?.id ?? ''}
            categories={cats}
            onSelect={cat => {
              if (cat.type !== type) setType(cat.type)
              setCategoryId(cat.id!)
            }}
            onClose={() => setShowCatPicker(false)}
          />
        )}
      </div>
    </div>
  )
}
