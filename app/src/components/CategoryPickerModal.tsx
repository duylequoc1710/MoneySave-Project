import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Category, TxType } from '../db'
import { groupCategoriesHierarchy } from '../lib'
import { PickRow } from './ListRows'
import SheetHead from './SheetHead'

interface CategoryPickerModalProps {
  type: TxType
  selectedId: number | ''
  categories: Category[]
  onSelect: (cat: Category) => void
  onClose: () => void
}

export default function CategoryPickerModal({
  type,
  selectedId,
  categories,
  onSelect,
  onClose,
}: CategoryPickerModalProps) {
  const [filterType, setFilterType] = useState<TxType>(type === 'transfer' ? 'expense' : type)
  const list = categories.filter(c => c.type === filterType)
  const { parentGroups, independent } = groupCategoriesHierarchy(list)

  if (typeof document === 'undefined') return null

  const row = (c: Category, hint?: string) => (
    <PickRow
      key={c.id}
      icon={c.icon || '🏷️'}
      color={c.color}
      title={c.name}
      hint={hint}
      on={selectedId === c.id}
      onClick={() => {
        onSelect(c)
        onClose()
      }}
    />
  )

  return createPortal(
    <div className="sheetbg" onClick={onClose} style={{ zIndex: 100 }}>
      <div
        className="sheet dl"
        onClick={e => e.stopPropagation()}
      >
        <SheetHead title="Chọn nhóm" onClose={onClose} />

        <div className="seg" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={filterType === 'expense' ? 'on' : ''}
            onClick={() => setFilterType('expense')}
          >
            Khoản chi
          </button>
          <button
            type="button"
            className={filterType === 'income' ? 'on' : ''}
            onClick={() => setFilterType('income')}
          >
            Khoản thu
          </button>
        </div>

        <div className="card dl-list">
          {list.length === 0 && <div className="empty" style={{ padding: '24px 0' }}>Chưa có nhóm nào.</div>}
          {parentGroups.map(grp => (
            <div key={grp.parent.id} className="ov-row">
              {row(grp.parent, 'Nhóm chung')}
              <div className="cat-picker-children">{grp.children.map(ch => row(ch))}</div>
            </div>
          ))}
          {independent.map(c => row(c))}
        </div>
      </div>
    </div>,
    document.body
  )
}
