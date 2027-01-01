import { ChevronDown, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, processRecurringTransactions, type RecFrequency, type Tx, type TxType } from '../db'
import { addDays } from 'date-fns'
import { evaluateKeypadExpression, formatKeypadDisplay, frequentAmounts, lastFundForCategory, txFormPageDefaults, money, rankFrequentCategories, ymd } from '../lib'
import DateInput from './DateInput'
import SheetHead from './SheetHead'
import Keypad, { NumericInputBox } from './Keypad'
import CategoryPickerModal from './CategoryPickerModal'
import { InAppSelect, fundsToSelectOptions } from './InAppSelectModal'
import { showConfirm } from './AppDialog'

export interface TxFormDraft {
  type?: TxType
  amount?: number
  fundId?: number
  toFundId?: number | null
  categoryId?: number | null
  note?: string
  date?: string
}

export default function TxForm({
  tx,
  draft,
  onClose,
}: {
  tx?: Tx
  draft?: TxFormDraft
  onClose: () => void
}) {
  const funds = useLiveQuery(() => db.funds.filter(f => !f.archived || f.id === tx?.fundId).toArray(), [tx?.fundId]) ?? []
  const cats = useLiveQuery(() => db.categories.toArray(), []) ?? []
  // Giao dịch 90 ngày gần đây → gợi ý nhóm hay dùng + ví hay dùng (chỉ khi thêm mới)
  const recentTxs =
    useLiveQuery(() => (tx ? [] : db.txs.where('date').aboveOrEqual(ymd(addDays(new Date(), -90))).toArray()), [tx]) ?? []
  const [type, setType] = useState<TxType>(tx?.type ?? draft?.type ?? 'expense')
  const [amount, setAmount] = useState(tx ? String(tx.amount) : draft?.amount ? String(draft.amount) : '')
  const [showKeypad, setShowKeypad] = useState<boolean>(false)
  const [date, setDate] = useState(() => tx?.date ?? draft?.date ?? txFormPageDefaults.date ?? ymd(new Date()))
  const [fundId, setFundId] = useState<number | ''>(tx?.fundId ?? draft?.fundId ?? '')
  const [toFundId, setToFundId] = useState<number | ''>(tx?.toFundId ?? draft?.toFundId ?? '')
  const [categoryId, setCategoryId] = useState<number | ''>(tx?.categoryId ?? draft?.categoryId ?? '')
  const [showCatPicker, setShowCatPicker] = useState(false)
  const [note, setNote] = useState(tx?.note ?? draft?.note ?? '')
  const [excludeFromReport, setExcludeFromReport] = useState<boolean>(
    tx?.excludeFromReport ?? (type === 'transfer' ? true : false),
  )
  const [hasFee, setHasFee] = useState(false)
  const [feeAmount, setFeeAmount] = useState('')
  const [isRecurring, setIsRecurring] = useState(false)
  const [frequency, setFrequency] = useState<RecFrequency>('monthly')
  const [dayOfMonth, setDayOfMonth] = useState<string>(() => String(new Date().getDate()))
  const [showMore, setShowMore] = useState(false)
  const [err, setErr] = useState('')

  const sheetRef = useRef<HTMLDivElement>(null)
  const keypadRef = useRef<HTMLDivElement>(null)
  const amountBoxRef = useRef<HTMLDivElement>(null)

  // Ẩn bàn phím số khi chạm ra ngoài vùng (bàn phím + ô số tiền) hoặc khi cuộn form
  useEffect(() => {
    if (!showKeypad) return
    const sheet = sheetRef.current
    const startTop = sheet?.scrollTop ?? 0
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (keypadRef.current?.contains(t) || amountBoxRef.current?.contains(t)) return
      setShowKeypad(false)
    }
    const onScroll = () => {
      if (Math.abs((sheet?.scrollTop ?? 0) - startTop) > 12) setShowKeypad(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    sheet?.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      sheet?.removeEventListener('scroll', onScroll)
    }
  }, [showKeypad])

  const list = cats.filter(c => c.type === type)
  const frequentCats = rankFrequentCategories(recentTxs, type)
    .map(id => list.find(c => c.id === id))
    .filter(c => c !== undefined)
  const selCat = type === 'transfer' ? undefined : (cats.find(c => c.id === categoryId) ?? frequentCats[0] ?? list[0])
  const usualFund = lastFundForCategory(recentTxs, selCat?.id)
  // Chưa tự chọn ví: ví gắn với nhóm → ví hay dùng cho nhóm → ví duy nhất. Không có căn cứ thì để trống cho người dùng chọn
  const fid =
    fundId !== '' ? fundId : ([selCat?.fundId, usualFund].find(id => funds.some(f => f.id === id)) ?? (funds.length === 1 ? funds[0].id : undefined))

  function pickCategory(cat: (typeof cats)[number]) {
    if (cat.type !== type) setType(cat.type)
    setCategoryId(cat.id!)
  }

  async function save() {
    const amt = evaluateKeypadExpression(amount)
    if (!amt || amt <= 0) return setErr('Nhập số tiền hợp lệ')
    if (fid == null) return setErr('Chọn ví cho giao dịch này')
    if (type === 'transfer' && (toFundId === '' || toFundId === fid)) return setErr('Chọn quỹ nhận khác quỹ nguồn')
    const cat = type === 'transfer' ? null : (selCat?.id ?? null)

    if (!tx && isRecurring) {
      const recName = note.trim() || (type === 'transfer' ? 'Chuyển quỹ định kỳ' : (selCat?.name ?? 'Khoản định kỳ'))
      await db.recurrings.add({
        name: recName,
        type,
        amount: amt,
        fundId: fid,
        toFundId: type === 'transfer' ? Number(toFundId) : null,
        categoryId: cat,
        note: note.trim(),
        frequency,
        dayOfMonth: frequency === 'monthly' ? Math.min(31, Math.max(1, Number(dayOfMonth) || new Date().getDate())) : undefined,
        startDate: date,
        lastGeneratedDate: null,
        active: true,
      })
      await processRecurringTransactions()
      onClose()
      return
    }

    const data: Tx = {
      type,
      amount: amt,
      date,
      fundId: fid,
      toFundId: type === 'transfer' ? Number(toFundId) : null,
      categoryId: cat,
      note,
      createdAt: tx?.createdAt ?? Date.now(),
      recurringId: tx?.recurringId ?? null,
      excludeFromReport,
      installment: tx?.installment ?? null,
    }
    if (tx?.id) {
      await db.txs.put({ ...data, id: tx.id })
    } else {
      await db.txs.add(data)
      if (type === 'transfer' && hasFee) {
        const fee = evaluateKeypadExpression(feeAmount)
        if (fee > 0) {
          await db.txs.add({
            type: 'expense',
            amount: fee,
            date,
            fundId: fid,
            toFundId: null,
            categoryId: cats.find(c => c.type === 'expense' && c.name.includes('Hoá đơn'))?.id ?? cats.find(c => c.type === 'expense')?.id ?? null,
            note: `Phí chuyển khoản (${note || 'Chuyển tiền'})`,
            createdAt: Date.now() + 1,
            excludeFromReport,
          })
        }
      }
      const targetFund = funds.find(f => f.id === fid)
      if (targetFund?.notifyOnTx && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification(`MoneySave · ${targetFund.name}`, {
          body: `${type === 'income' ? '+' : '-'}${money(amt)} · ${note || selCat?.name || 'Giao dịch mới'}`,
        })
      }
    }
    onClose()
  }

  async function del() {
    if (!tx?.id) return
    const ok = await showConfirm({
      title: 'Xoá giao dịch này?',
      message: 'Bạn có chắc chắn muốn xoá giao dịch này khỏi sổ giao dịch không?',
      danger: true,
      confirmText: 'Xoá giao dịch',
    })
    if (ok) {
      await db.txs.delete(tx.id)
      onClose()
    }
  }

  // Tuỳ chọn đang bật vẫn phải thấy được khi khung "Tuỳ chọn thêm" đang gập
  const activeOptions = [
    isRecurring && 'Lặp lại định kỳ',
    excludeFromReport && 'Không tính vào báo cáo',
    type === 'transfer' && hasFee && 'Có phí chuyển khoản',
  ].filter(Boolean)
  const amountText = formatKeypadDisplay(amount || '0')

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 88 }}>
      <div ref={sheetRef} className={`sheet dl ${showKeypad ? 'kp-open' : ''}`} onClick={e => e.stopPropagation()}>
        <SheetHead title={tx ? 'Sửa giao dịch' : 'Thêm giao dịch'} onClose={onClose} />

        <div className="seg">
          {(['expense', 'income', 'transfer'] as TxType[]).map(t => (
            <button
              key={t}
              className={type === t ? 'on' : ''}
              onClick={() => {
                setType(t)
                setCategoryId('')
                // Rời "Chuyển tiền" thì trả lại mặc định, kẻo khoản chi bị loại khỏi báo cáo mà không hay
                if (t === 'transfer' || type === 'transfer') setExcludeFromReport(t === 'transfer')
              }}
            >
              {t === 'expense' ? 'Chi tiêu' : t === 'income' ? 'Thu nhập' : 'Chuyển tiền'}
            </button>
          ))}
        </div>

        {/* Ô số tiền mở bàn phím số trong app, không gọi bàn phím hệ thống */}
        <div
          ref={amountBoxRef}
          role="button"
          tabIndex={0}
          className={`card rp-hero dl-amt ${showKeypad ? 'on' : ''}`}
          style={{ '--tone': `var(--${type === 'expense' ? 'exp' : type === 'income' ? 'inc' : 'info'})` } as CSSProperties}
          onClick={() => setShowKeypad(true)}
          onKeyDown={e => {
            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              setShowKeypad(true)
            }
          }}
        >
          <span>
            <small>{type === 'expense' ? 'Số tiền chi' : type === 'income' ? 'Số tiền nhận' : 'Số tiền chuyển'}</small>
            <strong
              className={type === 'expense' ? 'exp' : type === 'income' ? 'inc' : ''}
              style={amountText.length > 11 ? { fontSize: 28 } : undefined}
            >
              {amountText} ₫
            </strong>
          </span>
          {showKeypad && amount && amount !== '0' && (
            <button
              type="button"
              className="dl-ib"
              onClick={e => {
                e.stopPropagation()
                setAmount('0')
              }}
              aria-label="Xoá số tiền"
            >
              <X size={20} aria-hidden />
            </button>
          )}
        </div>

        {/* Bàn phím số tích hợp liền mạch chuẩn MoneySave */}
        {showKeypad && (
          <Keypad
            containerRef={keypadRef}
            value={amount}
            onChange={v => {
              setAmount(v)
              setErr('')
            }}
            onDone={() => setShowKeypad(false)}
            suggestions={frequentAmounts(recentTxs, selCat?.id)}
          />
        )}

        {type !== 'transfer' && !tx && frequentCats.length > 1 && (
          <div className="quick-cats" style={{ margin: '0 0 12px' }} aria-label="Nhóm hay dùng">
            {frequentCats.map(c => (
              <button
                key={c.id}
                type="button"
                className={c.id === selCat?.id ? 'on' : ''}
                aria-pressed={c.id === selCat?.id}
                onClick={() => pickCategory(c)}
              >
                <span aria-hidden>{c.icon}</span> {c.name}
              </button>
            ))}
          </div>
        )}

        <div className="card dl-rows">
          {type !== 'transfer' && (
            <button type="button" className="dl-row" onClick={() => setShowCatPicker(true)}>
              <span className="lb">Nhóm</span>
              <span className="vl">{selCat ? `${selCat.icon} ${selCat.name}` : 'Chọn nhóm'}</span>
              <ChevronRight size={20} aria-hidden />
            </button>
          )}
          <InAppSelect
            variant="row"
            label={type === 'transfer' ? 'Từ ví' : type === 'income' ? 'Nhận vào' : 'Trả bằng'}
            title={type === 'transfer' ? 'Chọn quỹ nguồn' : 'Chọn ví / thẻ'}
            value={fid ?? 0}
            options={fundsToSelectOptions(funds)}
            onChange={v => setFundId(Number(v))}
          />
          {type === 'transfer' && (
            <InAppSelect
              variant="row"
              label="Đến ví / thẻ"
              title="Chọn quỹ / Thẻ nhận"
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
          <DateInput
            label={isRecurring ? 'Bắt đầu từ' : 'Ngày'}
            value={date}
            onChange={val => {
              setDate(val)
              const d = Number(val.split('-')[2])
              if (d >= 1 && d <= 31) setDayOfMonth(String(d))
            }}
          />
          <label className="dl-row">
            <span className="lb">Ghi chú</span>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="VD: Tiền điện" />
          </label>
        </div>

        <div className="card dl-rows">
          <button type="button" className="dl-row" aria-expanded={showMore} onClick={() => setShowMore(v => !v)}>
            <span className="vl l">
              Tuỳ chọn thêm
              <small>
                {activeOptions.length > 0
                  ? `Đang bật: ${activeOptions.join(', ')}`
                  : tx
                    ? 'Không tính vào báo cáo'
                    : 'Định kỳ, không tính vào báo cáo'}
              </small>
            </span>
            <ChevronDown size={20} aria-hidden style={showMore ? { transform: 'rotate(180deg)' } : undefined} />
          </button>
          {showMore && (
            <>
              {!tx && (
                <div className="dl-row">
                  <span className="vl l">
                    Lặp lại định kỳ<small>Tự ghi khi đến ngày</small>
                  </span>
                  <button
                    type="button"
                    className={`ios-switch ${isRecurring ? 'on' : ''}`}
                    aria-pressed={isRecurring}
                    onClick={() => setIsRecurring(v => !v)}
                    aria-label="Lặp lại định kỳ"
                  />
                </div>
              )}
              {!tx && isRecurring && (
                <InAppSelect<RecFrequency>
                  variant="row"
                  label="Chu kỳ"
                  title="Chọn chu kỳ lặp"
                  value={frequency}
                  options={[
                    { value: 'monthly', label: 'Hàng tháng', icon: '🗓️', subLabel: 'Lặp cố định theo ngày trong tháng' },
                    { value: 'weekly', label: 'Hàng tuần', icon: '📅', subLabel: 'Lặp mỗi 7 ngày' },
                    { value: 'daily', label: 'Hàng ngày', icon: '⏰', subLabel: 'Lặp mỗi ngày' },
                    { value: 'yearly', label: 'Hàng năm', icon: '🎉', subLabel: 'Lặp mỗi năm 1 lần' },
                  ]}
                  onChange={v => setFrequency(v)}
                />
              )}
              {!tx && isRecurring && frequency === 'monthly' && (
                <NumericInputBox
                  variant="row"
                  label="Vào ngày (1-31)"
                  value={dayOfMonth}
                  onChange={setDayOfMonth}
                  placeholder="1-31"
                  suffix=""
                  suggestions={[1, 5, 10, 15, 25, 30]}
                  minVal={1}
                  maxVal={31}
                />
              )}
              <div className="dl-row">
                <span className="vl l">
                  Không tính vào báo cáo
                  <small>{type === 'transfer' ? 'Loại khỏi báo cáo ở cả hai ví' : 'Không đưa vào thống kê thu, chi'}</small>
                </span>
                <button
                  type="button"
                  className={`ios-switch ${excludeFromReport ? 'on' : ''}`}
                  aria-pressed={excludeFromReport}
                  onClick={() => setExcludeFromReport(v => !v)}
                  aria-label="Không tính vào báo cáo"
                />
              </div>
              {type === 'transfer' && !tx && (
                <div className="dl-row">
                  <span className="vl l">Thêm phí chuyển khoản</span>
                  <button
                    type="button"
                    className={`ios-switch ${hasFee ? 'on' : ''}`}
                    aria-pressed={hasFee}
                    onClick={() => setHasFee(v => !v)}
                    aria-label="Thêm phí chuyển khoản"
                  />
                </div>
              )}
              {type === 'transfer' && !tx && hasFee && (
                <NumericInputBox
                  variant="row"
                  label="Phí"
                  value={feeAmount}
                  onChange={setFeeAmount}
                  placeholder="VD: 3,300"
                  suggestions={[1100, 2200, 3300, 5500, 11000]}
                />
              )}
            </>
          )}
        </div>

        <div className="dl-foot">
          {err && (
            <p className="exp" role="alert">
              {err}
            </p>
          )}
          {tx && (
            <button type="button" className="btn dng" onClick={del}>
              Xoá
            </button>
          )}
          <button type="button" className="btn pri" onClick={save}>
            {isRecurring && !tx ? 'Lưu & bật tự động' : 'Lưu'}
          </button>
        </div>
        {showCatPicker && (
          <CategoryPickerModal
            type={type}
            selectedId={selCat?.id ?? ''}
            categories={cats}
            onSelect={pickCategory}
            onClose={() => setShowCatPicker(false)}
          />
        )}
      </div>
    </div>
  )
}
