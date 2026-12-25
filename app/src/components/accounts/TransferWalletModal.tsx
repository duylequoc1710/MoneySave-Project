import { useState } from 'react'
import DateInput from '../DateInput'
import { InAppSelect, fundsToSelectOptions } from '../InAppSelectModal'
import { NumericInputBox } from '../Keypad'
import SheetHead from '../SheetHead'
import { evaluateKeypadExpression, ymd } from '../../lib'
import { db, type Category, type Fund } from '../../db'

export function TransferWalletModal({
  initial,
  funds,
  cats,
  onClose,
}: {
  initial: { fromFundId: number; toFundId?: number; amount?: number; note?: string }
  funds: Fund[]
  cats: Category[]
  onClose: () => void
}) {
  const activeFunds = funds.filter(f => !f.archived || f.id === initial.fromFundId || f.id === initial.toFundId)
  const [fromFundId, setFromFundId] = useState<number>(initial.fromFundId)
  const [toFundId, setToFundId] = useState<number | ''>(
    initial.toFundId ?? activeFunds.find(f => f.id !== initial.fromFundId)?.id ?? '',
  )
  const [amount, setAmount] = useState<string>(initial.amount ? String(initial.amount) : '')
  const [note, setNote] = useState<string>(initial.note ?? '')
  const [date, setDate] = useState<string>(() => ymd(new Date()))
  const [excludeFromReport, setExcludeFromReport] = useState<boolean>(true)
  const [addFee, setAddFee] = useState<boolean>(false)
  const [feeAmount, setFeeAmount] = useState<string>('')
  const [err, setErr] = useState<string>('')

  const fromFund = activeFunds.find(f => f.id === fromFundId) ?? activeFunds[0]

  async function save() {
    const amt = Math.round(evaluateKeypadExpression(amount))
    if (!amt || amt <= 0) return setErr('Nhập số tiền chuyển hợp lệ')
    if (toFundId === '' || toFundId === fromFundId) return setErr('Chọn ví nhận khác ví nguồn')

    await db.txs.add({
      type: 'transfer',
      amount: amt,
      date,
      fundId: fromFundId,
      toFundId: Number(toFundId),
      categoryId: null,
      note: note.trim() || 'Tiền chuyển đi',
      createdAt: Date.now(),
      excludeFromReport,
    })

    if (addFee) {
      const fee = Math.round(evaluateKeypadExpression(feeAmount))
      if (fee > 0) {
        await db.txs.add({
          type: 'expense',
          amount: fee,
          date,
          fundId: fromFundId,
          toFundId: null,
          categoryId:
            cats.find(c => c.type === 'expense' && c.name.includes('Hoá đơn'))?.id ??
            cats.find(c => c.type === 'expense')?.id ??
            null,
          note: `Phí chuyển khoản (${note.trim() || 'Chuyển tiền'})`,
          createdAt: Date.now() + 1,
          excludeFromReport,
        })
      }
    }
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title="Chuyển tiền" onClose={onClose} />
        <NumericInputBox
          variant="hero"
          label="Số tiền chuyển"
          color="var(--info)"
          value={amount}
          onChange={v => {
            setAmount(v)
            setErr('')
          }}
        />
        <div className="card dl-rows">
          <InAppSelect
            label="Từ ví"
            title="Chọn ví nguồn"
            value={fromFund?.id ?? fromFundId}
            options={fundsToSelectOptions(activeFunds)}
            onChange={v => setFromFundId(Number(v))}
          />
          <InAppSelect
            label="Đến ví"
            title="Chọn ví nhận"
            value={toFundId === '' ? 0 : Number(toFundId)}
            options={fundsToSelectOptions(
              activeFunds.filter(f => f.id !== fromFundId),
              undefined,
              { emptyOption: { value: 0, label: 'Chọn ví nhận', icon: '👛' } }
            )}
            onChange={v => {
              setToFundId(v === 0 ? '' : Number(v))
              setErr('')
            }}
          />
          <DateInput label="Ngày" value={date} onChange={setDate} />
          <label className="dl-row">
            <span className="lb">Ghi chú</span>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="VD: Góp tiền nhà" />
          </label>
        </div>
        <div className="card dl-rows">
          <div className="dl-row">
            <span className="vl l">
              Không tính vào báo cáo<small>Áp dụng cho cả hai ví</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${excludeFromReport ? 'on' : ''}`}
              aria-pressed={excludeFromReport}
              onClick={() => setExcludeFromReport(v => !v)}
              aria-label="Không tính vào báo cáo"
            />
          </div>
          <div className="dl-row">
            <span className="vl l">
              Có phí chuyển khoản<small>Ghi thêm một khoản chi</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${addFee ? 'on' : ''}`}
              aria-pressed={addFee}
              onClick={() => setAddFee(v => !v)}
              aria-label="Có phí chuyển khoản"
            />
          </div>
          {addFee && (
            <NumericInputBox
              variant="row"
              label="Phí"
              value={feeAmount}
              onChange={setFeeAmount}
              suggestions={[1100, 2200, 3300, 5500, 11000]}
            />
          )}
        </div>
        <div className="dl-foot">
          {err && <p className="exp" role="alert">{err}</p>}
          <button type="button" className="btn pri" onClick={save}>
            Chuyển tiền
          </button>
        </div>
      </div>
    </div>
  )
}
