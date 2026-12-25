import { Fragment, useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Fund, Tx } from '../db'
import { computeTotalBalance, effectOn, money } from '../lib'
import { PickRow } from './ListRows'
import SheetHead from './SheetHead'

interface Props {
  fundFilter: number
  onChange: (fundId: number) => void
  funds: Fund[]
  txs: Tx[]
}

export function WalletSelectorPill({ fundFilter, onChange, funds, txs }: Props) {
  const [open, setOpen] = useState(false)

  const selectedFund = useMemo(() => funds.find(f => f.id === fundFilter), [funds, fundFilter])
  const includedWallets = useMemo(() => funds.filter(f => !f.archived && !f.excludeFromTotal), [funds])
  const excludedWallets = useMemo(() => funds.filter(f => !f.archived && f.excludeFromTotal), [funds])
  const archivedWallets = useMemo(() => funds.filter(f => f.archived), [funds])

  const balanceOf = (f: Fund) => f.initialBalance + txs.reduce((s, t) => s + effectOn(t, f.id!), 0)
  const totalIncludedBalance = useMemo(() => computeTotalBalance(funds, txs, 0), [funds, txs])

  const amount = (n: number) => <b className={n < 0 ? 'exp' : ''}>{money(n)}</b>
  const pick = (id: number) => {
    onChange(id)
    setOpen(false)
  }

  return (
    <>
      <button
        type="button"
        className="wallet-pill-btn"
        onClick={() => setOpen(true)}
        title="Chọn ví hoặc quỹ để xem"
      >
        <span className="wallet-pill-icon">{fundFilter === 0 ? '🌐' : (selectedFund?.icon ?? '👛')}</span>
        <span className="wallet-pill-label">{fundFilter === 0 ? 'Tổng cộng' : (selectedFund?.name ?? 'Chọn ví')}</span>
        <ChevronDown size={16} className="wallet-pill-caret" />
      </button>

      {open && (
        <div className="sheetbg" onClick={() => setOpen(false)}>
          <div className="sheet dl" onClick={e => e.stopPropagation()}>
            <SheetHead title="Chọn ví" onClose={() => setOpen(false)} />

            <div className="card dl-list">
              <PickRow
                icon="🌐"
                title="Tổng cộng"
                hint={amount(totalIncludedBalance)}
                on={fundFilter === 0}
                onClick={() => pick(0)}
              />
            </div>
            {(
              [
                ['Tính vào tổng', includedWallets],
                ['Không tính vào tổng', excludedWallets],
                ['Đã lưu trữ', archivedWallets],
              ] as const
            )
              .filter(([, list]) => list.length > 0)
              .map(([label, list]) => (
                <Fragment key={label}>
                  <div className="rp-head">
                    <b>{label}</b>
                  </div>
                  <div className="card dl-list">
                    {list.map(f => (
                      <PickRow
                        key={f.id}
                        icon={f.icon}
                        color={f.color}
                        title={f.name}
                        hint={amount(balanceOf(f))}
                        on={fundFilter === f.id}
                        onClick={() => pick(f.id!)}
                      />
                    ))}
                  </div>
                </Fragment>
              ))}
          </div>
        </div>
      )}
    </>
  )
}
