import { useState, type CSSProperties } from 'react'
import { db, type Category, type Fund } from '../../db'
import { InAppSelect, fundsToSelectOptions } from '../InAppSelectModal'
import SheetHead from '../SheetHead'
import { Colors } from './Colors'

export function CatForm({
  c,
  funds,
  allCats,
  onClose,
  onDel,
}: {
  c: Category
  funds: Fund[]
  allCats: Category[]
  onClose: () => void
  onDel: (c: Category) => void
}) {
  const [v, setV] = useState(c)

  // Danh sách các nhóm có thể làm nhóm cha của nhóm này
  const potentialParents = allCats.filter(
    other => other.id !== c.id && other.type === v.type && !other.parentId
  )

  // Nếu nhóm này là nhóm cha (!v.parentId), nó có thể gom các nhóm con
  const candidatesForChildren = allCats.filter(
    other => other.id !== c.id && other.type === v.type && (!other.parentId || other.parentId === c.id)
  )

  const [selectedChildIds, setSelectedChildIds] = useState<number[]>(() =>
    c.id ? allCats.filter(other => other.parentId === c.id).map(other => other.id!) : []
  )

  async function save() {
    if (!v.name.trim()) return
    let savedId = c.id
    if (savedId) {
      await db.categories.put(v)
    } else {
      savedId = await db.categories.add(v)
    }

    if (!v.parentId && savedId) {
      // Cập nhật các nhóm con được tick chọn
      for (const other of candidatesForChildren) {
        if (!other.id) continue
        const isSelected = selectedChildIds.includes(other.id)
        if (isSelected && other.parentId !== savedId) {
          await db.categories.update(other.id, { parentId: savedId })
        } else if (!isSelected && other.parentId === savedId) {
          await db.categories.update(other.id, { parentId: null })
        }
      }
    } else if (v.parentId && savedId) {
      // Nếu chuyển nhóm này thành nhóm con, giải phóng tất cả các con cũ của nó (nếu có)
      await db.categories.where('parentId').equals(savedId).modify({ parentId: null })
    }

    onClose()
  }

  return (
    <div className="sheetbg" onClick={onClose}>
      <div className="sheet dl" onClick={e => e.stopPropagation()}>
        <SheetHead title={c.id ? 'Sửa nhóm' : 'Thêm nhóm'} onClose={onClose} />
        {!c.id && (
          <div className="seg">
            {(['expense', 'income'] as const).map(t => (
              <button
                key={t}
                type="button"
                className={v.type === t ? 'on' : ''}
                onClick={() => {
                  setV({ ...v, type: t, parentId: null })
                  setSelectedChildIds([])
                }}
              >
                {t === 'expense' ? 'Chi tiêu' : 'Thu nhập'}
              </button>
            ))}
          </div>
        )}
        <div className="card rp-hero" style={{ '--tone': v.color } as CSSProperties}>
          <div className="dl-id">
            <span className="ico round" style={{ background: v.color + '28' }}>{v.icon || '🏷️'}</span>
            <span>
              <strong>{v.name || 'Nhóm mới'}</strong>
              <small>{v.type === 'expense' ? 'Khoản chi tiêu' : 'Khoản thu nhập'}</small>
            </span>
          </div>
          <Colors v={v.color} on={col => setV({ ...v, color: col })} />
        </div>
        <div className="card dl-rows">
          <label className="dl-row">
            <span className="lb">Tên</span>
            <input value={v.name} onChange={e => setV({ ...v, name: e.target.value })} placeholder="VD: Ăn sáng" />
          </label>
          <label className="dl-row">
            <span className="lb">Biểu tượng</span>
            <input value={v.icon} onChange={e => setV({ ...v, icon: e.target.value })} />
          </label>
          <InAppSelect<number>
            label="Nằm trong nhóm"
            title="Chọn nhóm cha"
            value={v.parentId ?? 0}
            options={[
              { value: 0, label: 'Không', icon: '📂', subLabel: 'Là nhóm riêng, có thể chứa nhóm con' },
              ...potentialParents
                .filter(p => p.id != null)
                .map(p => ({ value: p.id!, label: p.name, icon: p.icon, color: p.color })),
            ]}
            onChange={nextVal => setV({ ...v, parentId: nextVal === 0 ? null : Number(nextVal) })}
          />
          <InAppSelect<number>
            label="Ví mặc định"
            title="Chọn ví / thẻ mặc định"
            value={v.fundId ?? 0}
            options={fundsToSelectOptions(funds, undefined, {
              emptyOption: { value: 0, label: 'Không gán', icon: '➖', subLabel: 'Giữ ví đang chọn khi thêm giao dịch' },
            })}
            onChange={nextVal => setV({ ...v, fundId: nextVal === 0 ? null : Number(nextVal) })}
          />
        </div>

        {/* Nhóm cha: chạm để gom các nhóm con vào */}
        {!v.parentId && candidatesForChildren.length > 0 && (
          <>
            <div className="rp-head">
              <b>Nhóm con</b>
              <small className="mut">Đã chọn {selectedChildIds.length}</small>
            </div>
            <div className="quick-cats dl-chips">
              {candidatesForChildren.map(other => {
                const isChecked = selectedChildIds.includes(other.id!)
                return (
                  <button
                    key={other.id}
                    type="button"
                    className={isChecked ? 'on' : ''}
                    aria-pressed={isChecked}
                    onClick={() => setSelectedChildIds(prev => (isChecked ? prev.filter(x => x !== other.id) : [...prev, other.id!]))}
                  >
                    {other.icon} {other.name}
                  </button>
                )
              })}
            </div>
          </>
        )}

        {c.id && (
          <button
            type="button"
            className="ov-link exp dl-full"
            onClick={() => {
              onDel(c)
              onClose()
            }}
          >
            Xoá nhóm này
          </button>
        )}
        <div className="dl-foot">
          <button type="button" className="btn pri" disabled={!v.name.trim()} onClick={save}>
            Lưu
          </button>
        </div>
      </div>
    </div>
  )
}
