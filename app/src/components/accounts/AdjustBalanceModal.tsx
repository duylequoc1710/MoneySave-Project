import { useState } from 'react'
import { effectOn, evaluateKeypadExpression, money, moneySigned, ymd } from '../../lib'
import { db, type Fund, type Tx } from '../../db'
import { InAppSelect, fundsToSelectOptions } from '../InAppSelectModal'
import { NumericInputBox } from '../Keypad'
import SheetHead from '../SheetHead'

export function AdjustBalanceModal({
  initialFund,
  funds,
  txs: allTxs,
  onClose,
}: {
  initialFund: Fund
  funds: Fund[]
  txs: Tx[]
  onClose: () => void
}) {
  const [fundId, setFundId] = useState<number>(initialFund.id!)
  const selectedFund = funds.find(f => f.id === fundId) ?? initialFund
  // Số dư thực tế là của hôm nay: khoản ghi trước chưa xảy ra, tính vào thì chênh lệch bị cộng/trừ thừa
  const today = ymd(new Date())
  const txs = allTxs.filter(t => t.date <= today)
  const upcoming = allTxs.filter(t => t.date > today).reduce((a, t) => a + effectOn(t, selectedFund.id!), 0)
  const currentBal =
    selectedFund.initialBalance + txs.reduce((a, t) => a + effectOn(t, selectedFund.id!), 0)

  const [targetBalanceStr, setTargetBalanceStr] = useState<string>(String(currentBal))
  const [excludeFromReport, setExcludeFromReport] = useState<boolean>(true)

  const diff = Math.round(evaluateKeypadExpression(targetBalanceStr)) - currentBal

  async function save() {
    if (diff !== 0) {
      await db.txs.add({
        type: diff > 0 ? 'income' : 'expense',
        amount: Math.abs(diff),
        date: today,
        fundId: selectedFund.id!,
        toFundId: null,
        categoryId: null,
        note: 'Điều chỉnh số dư',
        createdAt: Date.now(),
        excludeFromReport,
      })
    }
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title="Chỉnh số dư" onClose={onClose} />
        <NumericInputBox
          variant="hero"
          label="Số dư thực tế"
          value={targetBalanceStr}
          onChange={setTargetBalanceStr}
          allowNegative
          allowZeroDisplay
        />
        <div className="card dl-rows">
          <InAppSelect
            label="Ví"
            title="Chọn ví cần chỉnh"
            value={fundId}
            options={fundsToSelectOptions(funds, txs)}
            onChange={nextId => {
              const nid = Number(nextId)
              setFundId(nid)
              const nf = funds.find(x => x.id === nid)
              if (nf) {
                const nb = nf.initialBalance + txs.reduce((a, t) => a + effectOn(t, nf.id!), 0)
                setTargetBalanceStr(String(nb))
              }
            }}
          />
          <div className="dl-row">
            <span className="lb">Trong sổ đến hôm nay</span>
            <span className="vl">{money(currentBal)}</span>
          </div>
          {upcoming !== 0 && (
            <div className="dl-row">
              <span className="vl l">
                Ghi trước, chưa tới ngày<small>Trang Ví đã tính khoản này, ở đây thì chưa</small>
              </span>
              <span className="mut">{moneySigned(upcoming)}</span>
            </div>
          )}
          <div className="dl-row">
            <span className="lb">Chênh lệch</span>
            <span className={`vl ${diff > 0 ? 'inc' : diff < 0 ? 'exp' : 'mut'}`}>{moneySigned(diff)}</span>
          </div>
        </div>
        <div className="card dl-rows">
          <div className="dl-row">
            <span className="vl l">
              Không tính vào báo cáo<small>Khoản chênh lệch không lẫn vào thu chi</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${excludeFromReport ? 'on' : ''}`}
              aria-pressed={excludeFromReport}
              onClick={() => setExcludeFromReport(v => !v)}
              aria-label="Không tính vào báo cáo"
            />
          </div>
        </div>
        <div className="dl-foot">
          <button type="button" className="btn pri" onClick={save}>
            Lưu
          </button>
        </div>
      </div>
    </div>
  )
}
