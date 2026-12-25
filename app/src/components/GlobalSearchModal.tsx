import { Search, X } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { type Category, type Fund, type RecurringTx, type SavingsGoal, type Tx } from '../db'
import { fmtDmy, money } from '../lib'
import { type SearchableFeature, normalizeQuery, searchFeatures, searchPlans, searchTxs } from '../search'
import { PickRow, TxRow } from './ListRows'
import SheetHead from './SheetHead'

interface AppFeatureItem extends SearchableFeature {
  icon: string
  action: () => void
}

interface Props {
  funds: Fund[]
  cats: Category[]
  txs: Tx[]
  goals: SavingsGoal[]
  recurrings: RecurringTx[]
  onClose: () => void
  onSelectTx: (tx: Tx) => void
  onOpenSavingsGoals: () => void
}

export default function GlobalSearchModal({
  funds,
  cats,
  txs,
  goals,
  recurrings,
  onClose,
  onSelectTx,
  onOpenSavingsGoals,
}: Props) {
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [activeTab, setActiveTab] = useState<'all' | 'features' | 'txs' | 'notes'>('all')

  const fMap = useMemo(() => new Map(funds.map(f => [f.id!, f])), [funds])
  const cMap = useMemo(() => new Map(cats.map(c => [c.id!, c])), [cats])

  const features: AppFeatureItem[] = useMemo(() => [
    {
      id: 'tx_form',
      title: 'Thêm giao dịch mới',
      subtitle: 'Tạo khoản thu, chi hoặc chuyển quỹ giữa các ví',
      icon: '➕',
      keywords: 'them giao dich thu chi chuyen quy tien mat ngan hang',
      action: () => {
        onClose()
        const addBtn = document.querySelector('.ml-add-btn') as HTMLButtonElement | null
        addBtn?.click()
      },
    },
    {
      id: 'ledger',
      title: 'Sổ giao dịch',
      subtitle: 'Xem toàn bộ lịch sử thu/chi, chuyển ví, báo cáo giai đoạn',
      icon: '📖',
      keywords: 'so giao dich lich su xem giao dich bien dong so du thu chi',
      action: () => {
        onClose()
        nav('/ledger')
      },
    },
    {
      id: 'budgets',
      title: 'Ngân sách chi tiêu',
      subtitle: 'Đặt hạn mức cảnh báo chi tiêu theo danh mục tháng',
      icon: '🎯',
      keywords: 'ngan sach han muc chi tieu canh bao thang',
      action: () => {
        onClose()
        nav('/budgets')
      },
    },
    {
      id: 'recurring',
      title: 'Giao dịch định kỳ & Hóa đơn',
      subtitle: 'Tự động tạo chi phí lặp lại: Tiền nhà, điện, internet...',
      icon: '🔁',
      keywords: 'dinh ky hoa don tien nha dien nuoc internet netflix lap lai',
      action: () => {
        onClose()
        nav('/budgets')
      },
    },
    {
      id: 'savings',
      title: 'Quỹ Tiết Kiệm & Kế hoạch mục tiêu',
      subtitle: 'Lập mục tiêu tích lũy, phân bổ và theo dõi lộ trình tiết kiệm',
      icon: '🐷',
      keywords: 'tiet kiem quy muc tieu ke hoach phan bo tich luy',
      action: () => {
        onClose()
        onOpenSavingsGoals()
      },
    },
    {
      id: 'credit',
      title: 'Quỹ tín dụng & Trả góp',
      subtitle: 'Theo dõi hạn mức, ngày sao kê, hạn thanh toán và chuyển đổi trả góp',
      icon: '💳',
      keywords: 'tin dung the tin dung credit card tra gop sao ke han muc',
      action: () => {
        onClose()
        nav('/accounts')
      },
    },
    {
      id: 'accounts',
      title: 'Quản lý Ví & Tài khoản',
      subtitle: 'Thêm ví mới, chuyển tiền giữa các ví, điều chỉnh số dư thực tế',
      icon: '👛',
      keywords: 'vi tai khoan ngan hang chuyen tien dieu chinh so du',
      action: () => {
        onClose()
        nav('/accounts')
      },
    },
    {
      id: 'categories',
      title: 'Quản lý Danh mục Thu / Chi',
      subtitle: 'Tùy chỉnh nhóm cha, nhóm con và gán ví mặc định',
      icon: '📂',
      keywords: 'danh muc nhom thu chi cha con phan loai icon mau',
      action: () => {
        onClose()
        nav('/accounts')
      },
    },
    {
      id: 'settings',
      title: 'Cài đặt & Sao lưu dữ liệu',
      subtitle: 'Xuất file Excel / JSON, kiểm tra an toàn dữ liệu, giao diện Sáng / Tối',
      icon: '⚙️',
      keywords: 'cai dat sao luu excel json an toan khoi phuc dark mode giao dien',
      action: () => {
        onClose()
        nav('/settings')
      },
    },
  ], [nav, onClose, onOpenSavingsGoals])

  const cleanQuery = normalizeQuery(q)

  const matchedFeatures = useMemo(() => searchFeatures(features, cleanQuery), [features, cleanQuery])

  const matchedTxs = useMemo(() => searchTxs(txs, cleanQuery, cMap, fMap), [txs, cleanQuery, cMap, fMap])

  const matchedNotes = useMemo(() => {
    const goToGoals = () => {
      onClose()
      onOpenSavingsGoals()
    }
    const goToBudgets = () => {
      onClose()
      nav('/budgets')
    }
    return searchPlans(goals, recurrings, cleanQuery).map(hit => {
      if (hit.kind === 'goal') {
        const g = hit.goal
        return {
          id: `goal-${g.id}`,
          title: `🎯 Mục tiêu: ${g.name}`,
          subtitle: `Tích lũy: ${money(g.allocatedAmount)} / ${money(g.targetAmount)}${g.note ? ' · ' + g.note : ''}`,
          icon: g.icon || '🎯',
          action: goToGoals,
        }
      }
      const r = hit.recurring
      return {
        id: `rec-${r.id}`,
        title: `🔁 Định kỳ: ${r.name}`,
        subtitle: `Định mức ${money(r.amount)}${r.note ? ' · ' + r.note : ''}`,
        icon: '🗓️',
        action: goToBudgets,
      }
    })
  }, [goals, recurrings, cleanQuery, onClose, onOpenSavingsGoals, nav])

  return createPortal(
    <div className="sheetbg" style={{ zIndex: 110 }} onClick={onClose}>
      <div
        className="sheet dl"
        onClick={e => e.stopPropagation()}
      >
        <SheetHead title="Tìm kiếm" onClose={onClose} />

        {/* Không autoFocus để không tự bật bàn phím */}
        <label className="card dl-search">
          <Search size={20} className="mut" aria-hidden />
          <input type="text" value={q} onChange={e => setQ(e.target.value)} placeholder="Giao dịch, ghi chú, số tiền…" aria-label="Tìm kiếm" />
          {q && (
            <button type="button" className="dl-ib" onClick={() => setQ('')} aria-label="Xoá nội dung tìm kiếm">
              <X size={18} aria-hidden />
            </button>
          )}
        </label>

        <div className="seg">
          <button type="button" className={activeTab === 'all' ? 'on' : ''} onClick={() => setActiveTab('all')}>
            Tất cả
          </button>
          <button type="button" className={activeTab === 'txs' ? 'on' : ''} onClick={() => setActiveTab('txs')}>
            Giao dịch
          </button>
          <button type="button" className={activeTab === 'notes' ? 'on' : ''} onClick={() => setActiveTab('notes')}>
            Kế hoạch
          </button>
          <button type="button" className={activeTab === 'features' ? 'on' : ''} onClick={() => setActiveTab('features')}>
            Lối tắt
          </button>
        </div>

        {(
          [
            ['features', 'Lối tắt', matchedFeatures],
            ['notes', 'Kế hoạch', matchedNotes],
          ] as const
        )
          .filter(([tab, , list]) => (activeTab === 'all' || activeTab === tab) && list.length > 0)
          .map(([tab, label, list]) => (
            <Fragment key={tab}>
              <div className="rp-head">
                <b>{label}</b>
                <small className="mut">{list.length}</small>
              </div>
              <div className="card dl-list">
                {list.map(f => (
                  <PickRow key={f.id} icon={f.icon} color="var(--acc)" title={f.title} hint={f.subtitle} onClick={f.action} />
                ))}
              </div>
            </Fragment>
          ))}

        {(activeTab === 'all' || activeTab === 'txs') && (
          <>
            <div className="rp-head">
              <b>Giao dịch</b>
              {cleanQuery && <small className="mut">{matchedTxs.length}</small>}
            </div>
            <div className="card dl-list">
              {matchedTxs.length === 0 || !cleanQuery ? (
                <div className="empty" style={{ padding: '20px 0' }}>
                  {cleanQuery ? `Không có giao dịch nào khớp "${q}"` : 'Nhập tên nhóm, ví, số tiền, ngày hoặc ghi chú để tìm.'}
                </div>
              ) : (
                matchedTxs.map(t => (
                  <TxRow
                    key={t.id}
                    t={t}
                    cats={cMap}
                    funds={fMap}
                    day={fmtDmy(t.date)}
                    onClick={() => {
                      onClose()
                      onSelectTx(t)
                    }}
                  />
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
