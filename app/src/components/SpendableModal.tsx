import { createPortal } from 'react-dom'
import { money, type Spendable } from '../lib'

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
      <div className="sheet" role="dialog" aria-label="Còn tiêu được" onClick={e => e.stopPropagation()}>
        <div className="ledger-topbar" style={{ marginBottom: 10 }}>
          <button type="button" className="close-pill-btn" onClick={onClose}>
            Đóng
          </button>
          <b style={{ fontSize: 17 }}>Còn tiêu được</b>
          <span style={{ width: 64 }} />
        </div>
        <div className="card" style={{ padding: '2px 14px' }}>
          <div className="row spend-row">
            <div className="grow">
              <b>Đang có trong ví</b>
              <small>Các ví tính vào tổng, đến hôm nay</small>
            </div>
            <b style={{ whiteSpace: 'nowrap' }}>{show(data.inWallet)}</b>
          </div>
          {rows.map(([label, hint, amount]) => (
            <div className="row spend-row" key={label}>
              <div className="grow">
                <b>{label}</b>
                <small>{hint}</small>
              </div>
              <b className={amount > 0 ? 'exp' : 'mut'} style={{ whiteSpace: 'nowrap' }}>
                {amount > 0 && !hidden ? '− ' : ''}
                {show(amount)}
              </b>
            </div>
          ))}
          <div className="row spend-row">
            <b className="grow">Còn tiêu được</b>
            <b className={data.free < 0 ? 'exp' : 'inc'} style={{ fontSize: 18, whiteSpace: 'nowrap' }}>
              {show(data.free)}
            </b>
          </div>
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
