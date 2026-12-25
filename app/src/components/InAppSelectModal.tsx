import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { Fund, Tx } from '../db'
import { effectOn, money } from '../lib'
import { PickRow } from './ListRows'
import SheetHead from './SheetHead'

export interface SelectOption<T extends string | number = string | number> {
  value: T
  label: string
  subLabel?: string
  rightText?: string
  rightClassName?: string
  icon?: string
  color?: string
  badge?: string
  group?: string
}

export function fundsToSelectOptions(
  funds: Fund[],
  txs?: Tx[],
  opts?: { showBalance?: boolean; emptyOption?: SelectOption<number> }
): SelectOption<number>[] {
  const showBal = opts?.showBalance ?? Boolean(txs)
  const list: SelectOption<number>[] = []
  if (opts?.emptyOption) {
    list.push(opts.emptyOption)
  }
  for (const f of funds) {
    if (f.id == null) continue
    const bal = txs ? f.initialBalance + txs.reduce((s, t) => s + effectOn(t, f.id!), 0) : f.initialBalance
    list.push({
      value: f.id,
      label: f.name,
      subLabel: f.kind === 'credit' ? 'Thẻ tín dụng' : 'Ví tiền / Tài khoản',
      rightText: showBal ? money(bal) : undefined,
      rightClassName: bal < 0 ? 'exp' : 'inc',
      icon: f.icon || '👛',
      color: f.color || '#22c55e',
      badge: f.kind !== 'credit' && f.excludeFromTotal ? 'Riêng biệt' : undefined,
    })
  }
  return list
}

interface InAppSelectProps<T extends string | number> {
  value: T
  options: SelectOption<T>[]
  onChange: (val: T) => void
  title?: string
  placeholder?: string
  /** 'row': dòng "nhãn – giá trị" trong khung .dl-rows; 'link': chữ bấm được, luôn ghi `placeholder` */
  variant?: 'row' | 'link'
  label?: string
}

export function InAppSelect<T extends string | number>({
  value,
  options,
  onChange,
  title = 'Chọn tuỳ chọn',
  placeholder = 'Chọn...',
  variant = 'row',
  label,
}: InAppSelectProps<T>) {
  const [open, setOpen] = useState(false)
  const selected = options.find(o => o.value === value)

  return (
    <>
      {variant === 'row' ? (
        <button type="button" className="dl-row" onClick={() => setOpen(true)}>
          <span className="lb">{label}</span>
          <span className="vl">{selected ? `${selected.icon ?? ''} ${selected.label}` : placeholder}</span>
          <ChevronRight size={20} aria-hidden />
        </button>
      ) : (
        <button type="button" className="dl-sel" onClick={() => setOpen(true)}>
          {placeholder} <ChevronDown size={18} aria-hidden />
        </button>
      )}
      {open &&
        createPortal(
          <div
            className="sheetbg"
            style={{ zIndex: 120 }}
            onClick={e => {
              e.stopPropagation()
              setOpen(false)
            }}
          >
            <div className="sheet dl" onClick={e => e.stopPropagation()}>
              <SheetHead title={title} onClose={() => setOpen(false)} />
              <div className="card dl-list">
                {options.map(opt => (
                  <PickRow
                    key={String(opt.value)}
                    icon={opt.icon}
                    color={opt.color}
                    title={opt.label}
                    badge={opt.badge}
                    hint={opt.subLabel}
                    right={opt.rightText && <b className={opt.rightClassName}>{opt.rightText}</b>}
                    on={opt.value === value}
                    onClick={() => {
                      onChange(opt.value)
                      setOpen(false)
                    }}
                  />
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
