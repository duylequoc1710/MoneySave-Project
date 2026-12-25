import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { money, type Spendable } from '../lib'
import SheetHead from './SheetHead'

/** Bảng giải thích con số "Còn tiêu được" ở Tổng quan. */
export default function SpendableModal({ data, hidden, onClose }: { data: Spendable; hidden: boolean; onClose: () => void }) {
  const show = (n: number) => (hidden ? '•••••• ₫' : money(n))
  const rows = [
    ['Nợ thẻ tín dụng', 'Mọi thẻ, trả góp chỉ tính kỳ tới', data.cardDebt],
    ['Khoản chi đã ghi trước', 'Giao dịch có ngày sau hôm nay', data.scheduled],
    ['Khoản định kỳ', 'Còn lại trong tháng này', data.recurring],
    ['Đã dành tiết kiệm', 'Tiền đã phân bổ cho các mục tiêu', data.savings],
  ] as const
  return createPortal(
    <div className="sheetbg" style={{ zIndex: 70 }} onClick={onClose}>
      <div className="sheet dl" role="dialog" aria-label="Còn tiêu được" onClick={e => e.stopPropagation()}>
        <SheetHead title="Còn tiêu được" onClose={onClose} />
        <div className="card rp-hero" style={{ '--tone': data.free < 0 ? 'var(--exp)' : 'var(--acc)' } as CSSProperties}>
          <strong className={data.free < 0 ? 'exp' : ''}>{show(data.free)}</strong>
        </div>
        <div className="card dl-rows">
          <div className="dl-row">
            <span className="vl l">
              Đang có trong ví
              <small>Các ví tính vào tổng, đến hôm nay</small>
            </span>
            <b>{show(data.inWallet)}</b>
          </div>
          {rows.map(([label, hint, amount]) => (
            <div className="dl-row" key={label}>
              <span className="vl l">
                {label}
                <small>{hint}</small>
              </span>
              <b className={amount > 0 ? 'exp' : 'mut'}>
                {amount > 0 && !hidden ? '− ' : ''}
                {show(amount)}
              </b>
            </div>
          ))}
        </div>
        {data.laterInstallments > 0 && (
          <p style={{ fontSize: 14, margin: '12px 4px 0' }}>
            Còn nợ góp các kỳ sau: <b>{show(data.laterInstallments)}</b> (chưa trừ ở trên).
          </p>
        )}
        <p className="mut" style={{ fontSize: 13, margin: '8px 4px 0' }}>
          Tiền sắp nhận chỉ được cộng khi đến ngày.
        </p>
      </div>
    </div>,
    document.body,
  )
}
