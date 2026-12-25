import type { CSSProperties } from 'react'
import type { Category, Fund, Tx } from '../db'
import { money } from '../lib'
import SheetHead from './SheetHead'

interface CatDetailModalProps {
  c: Category
  allCats: Category[]
  funds: Fund[]
  txs: Tx[]
  onEdit: (cat: Category) => void
  onDel: (cat: Category) => void
  onClose: () => void
}

export default function CatDetailModal({
  c,
  allCats,
  funds,
  txs,
  onEdit,
  onDel,
  onClose,
}: CatDetailModalProps) {
  const isExp = c.type === 'expense'
  const parent = c.parentId ? allCats.find(p => p.id === c.parentId) : null
  const children = allCats.filter(ch => ch.parentId === c.id)
  const fund = c.fundId ? funds.find(f => f.id === c.fundId) : null

  // Thống kê giao dịch liên quan đến nhóm này
  const catTxs = txs.filter(t => t.categoryId === c.id)
  const totalAmount = catTxs.reduce((sum, t) => sum + t.amount, 0)

  return (
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 65 }}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title="Chi tiết nhóm" onClose={onClose} />
        <div className="card rp-hero" style={{ '--tone': c.color || 'var(--acc)' } as CSSProperties}>
          <div className="dl-id" style={{ marginBottom: 0 }}>
            <span className="ico round" style={{ background: (c.color || '#28c76f') + '28' }}>{c.icon || '🏷️'}</span>
            <span>
              <strong>{c.name}</strong>
              <small>{isExp ? 'Khoản chi tiêu' : 'Khoản thu nhập'}</small>
            </span>
          </div>
        </div>
        <div className="card dl-rows">
          <div className="dl-row">
            <span className="lb">{isExp ? 'Tổng đã chi' : 'Tổng đã thu'}</span>
            <span className={`vl ${isExp ? 'exp' : 'inc'}`}>
              {money(totalAmount)}
              <small>{catTxs.length} giao dịch</small>
            </span>
          </div>
          {parent && (
            <div className="dl-row">
              <span className="lb">Nằm trong nhóm</span>
              <span className="vl">
                {parent.icon} {parent.name}
              </span>
            </div>
          )}
          {children.length > 0 && (
            <div className="dl-row">
              <span className="lb">Nhóm con</span>
              <span className="vl">
                {children.map(ch => (
                  <span key={ch.id} style={{ display: 'block' }}>
                    {ch.icon} {ch.name}
                  </span>
                ))}
              </span>
            </div>
          )}
          <div className="dl-row">
            <span className="lb">Ví mặc định</span>
            <span className="vl">{fund ? `${fund.icon} ${fund.name}` : 'Không gán'}</span>
          </div>
        </div>
        {/* Xem trước rồi mới sửa hoặc xoá, tránh chạm nhầm */}
        <div className="dl-foot">
          <button
            type="button"
            className="btn dng"
            onClick={() => {
              onClose()
              onDel(c)
            }}
          >
            Xoá
          </button>
          <button
            type="button"
            className="btn pri"
            onClick={() => {
              onClose()
              onEdit(c)
            }}
          >
            Sửa nhóm
          </button>
        </div>
      </div>
    </div>
  )
}
