import { ArrowLeftRight, SlidersHorizontal } from 'lucide-react'
import { useState, type CSSProperties } from 'react'
import { db, type Fund } from '../../db'
import { evaluateKeypadExpression } from '../../lib'
import { NumericInputBox } from '../Keypad'
import SheetHead from '../SheetHead'
import { Colors } from './Colors'

export function FundForm({
  f,
  onClose,
  onDel,
  onOpenTransfer,
  onOpenAdjust,
}: {
  f: Fund
  onClose: () => void
  onDel: (f: Fund) => void
  onOpenTransfer: (f: Fund) => void
  onOpenAdjust: (f: Fund) => void
}) {
  const [kind, setKind] = useState<'cash' | 'credit'>(f.kind ?? 'cash')
  const [name, setName] = useState(f.name)
  const [icon, setIcon] = useState(f.icon)
  const [color, setColor] = useState(f.color)
  const [initialBalance, setInitialBalance] = useState(String(f.initialBalance))
  const [creditLimit, setCreditLimit] = useState(String(f.creditLimit ?? 50_000_000))
  const [statementDay, setStatementDay] = useState(String(f.statementDay ?? 20))
  const [dueDay, setDueDay] = useState(String(f.dueDay ?? 5))
  const [notifyOnTx, setNotifyOnTx] = useState(Boolean(f.notifyOnTx))
  const [excludeFromTotal, setExcludeFromTotal] = useState(Boolean(f.excludeFromTotal))
  const [archived, setArchived] = useState(Boolean(f.archived))

  async function save() {
    if (!name.trim()) return
    const initBal = Math.round(evaluateKeypadExpression(initialBalance)) || 0
    const data: Fund = {
      ...(f.id ? { id: f.id } : {}),
      name: name.trim(),
      icon: icon || (kind === 'credit' ? '💳' : '👛'),
      color,
      initialBalance: initBal,
      kind,
      notifyOnTx,
      excludeFromTotal,
      archived,
      creditLimit: kind === 'credit' ? Math.round(evaluateKeypadExpression(creditLimit)) || 0 : undefined,
      statementDay: kind === 'credit' ? Math.min(31, Math.max(1, Math.round(evaluateKeypadExpression(statementDay)) || 20)) : undefined,
      dueDay: kind === 'credit' ? Math.min(31, Math.max(1, Math.round(evaluateKeypadExpression(dueDay)) || 5)) : undefined,
    }
    if (f.id) await db.funds.put(data)
    else await db.funds.add(data)
    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title={f.id ? 'Sửa ví' : 'Thêm ví'} onClose={onClose} />

        <div className="card rp-hero" style={{ '--tone': color } as CSSProperties}>
          <div className="dl-id">
            <span className="ico round" style={{ background: color + '28' }}>{icon}</span>
            <span>
              <strong>{name || 'Ví mới'}</strong>
              <small>{kind === 'credit' ? 'Thẻ tín dụng' : 'Ví / Tiết kiệm / Đầu tư'}</small>
            </span>
          </div>
          <Colors v={color} on={setColor} />
        </div>

        {f.id && (
          <div className="dl-quick">
            <button type="button" className="btn" onClick={() => onOpenTransfer(f)}>
              <ArrowLeftRight size={20} aria-hidden /> Chuyển tiền
            </button>
            <button type="button" className="btn" onClick={() => onOpenAdjust(f)}>
              <SlidersHorizontal size={20} aria-hidden /> Chỉnh số dư
            </button>
          </div>
        )}

        <div className="seg">
          <button
            type="button"
            className={kind === 'cash' ? 'on' : ''}
            onClick={() => {
              setKind('cash')
              if (icon === '💳') setIcon('👛')
            }}
          >
            Ví / Tiết kiệm
          </button>
          <button
            type="button"
            className={kind === 'credit' ? 'on' : ''}
            onClick={() => {
              setKind('credit')
              if (icon === '👛' || icon === '💵') setIcon('💳')
            }}
          >
            Thẻ tín dụng
          </button>
        </div>

        <div className="card dl-rows">
          <label className="dl-row">
            <span className="lb">Tên</span>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={kind === 'credit' ? 'VD: VIB Cash Back' : 'VD: Quỹ Chính'}
            />
          </label>
          <label className="dl-row">
            <span className="lb">Biểu tượng</span>
            <input value={icon} onChange={e => setIcon(e.target.value)} />
          </label>
          <NumericInputBox
            variant="row"
            label={kind === 'credit' ? 'Số dư đầu (âm nếu nợ)' : 'Số dư ban đầu'}
            value={initialBalance}
            onChange={setInitialBalance}
            allowNegative
            allowZeroDisplay
          />
        </div>
        {kind === 'credit' && evaluateKeypadExpression(initialBalance) > 0 && (
          <p className="exp" style={{ margin: '-4px 0 12px', fontSize: 13, lineHeight: 1.4 }}>
            ⚠️ Số dư đầu đang là số dương. Thẻ tín dụng nên để <b>0</b> (chưa nợ) hoặc <b>số âm</b> (đang nợ sẵn); số dương sẽ làm Dư nợ luôn hiển thị 0 ₫.
          </p>
        )}

        {kind === 'credit' && (
          <div className="card dl-rows">
            <NumericInputBox
              variant="row"
              label="Hạn mức"
              value={creditLimit}
              onChange={setCreditLimit}
              placeholder="50,000,000"
              suggestions={[20000000, 30000000, 50000000, 100000000]}
            />
            <NumericInputBox
              variant="row"
              label="Ngày chốt sao kê"
              value={statementDay}
              onChange={setStatementDay}
              placeholder="20"
              suffix=""
              suggestions={[5, 10, 15, 20, 25]}
              minVal={1}
              maxVal={31}
            />
            <NumericInputBox
              variant="row"
              label="Hạn thanh toán, ngày"
              value={dueDay}
              onChange={setDueDay}
              placeholder="5"
              suffix=""
              suggestions={[5, 10, 15, 20, 25]}
              minVal={1}
              maxVal={31}
            />
          </div>
        )}

        <div className="card dl-rows">
          <div className="dl-row">
            <span className="vl l">
              Thông báo<small>Khi ví có giao dịch mới</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${notifyOnTx ? 'on' : ''}`}
              aria-pressed={notifyOnTx}
              onClick={async () => {
                const next = !notifyOnTx
                setNotifyOnTx(next)
                if (next && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
                  await Notification.requestPermission()
                }
              }}
              aria-label="Thông báo"
            />
          </div>
          <div className="dl-row">
            <span className="vl l">
              Không tính vào tổng<small>Bỏ số dư ví này khỏi "Tổng"</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${excludeFromTotal ? 'on' : ''}`}
              aria-pressed={excludeFromTotal}
              onClick={() => setExcludeFromTotal(v => !v)}
              aria-label="Không tính vào tổng"
            />
          </div>
          <div className="dl-row">
            <span className="vl l">
              Lưu trữ<small>Đóng băng ví, ngừng giao dịch định kỳ và hoá đơn</small>
            </span>
            <button
              type="button"
              className={`ios-switch ${archived ? 'on' : ''}`}
              aria-pressed={archived}
              onClick={() => setArchived(v => !v)}
              aria-label="Lưu trữ"
            />
          </div>
        </div>

        {f.id && (
          <button
            type="button"
            className="ov-link exp dl-full"
            onClick={() => {
              onDel(f)
              onClose()
            }}
          >
            Xoá ví này
          </button>
        )}

        <div className="dl-foot">
          <button type="button" className="btn pri" onClick={save}>
            Lưu
          </button>
        </div>
      </div>
    </div>
  )
}
