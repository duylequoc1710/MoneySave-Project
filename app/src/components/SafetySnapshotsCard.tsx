import { useCallback, useEffect, useState } from 'react'
import { ChevronRight, Download } from 'lucide-react'
import { format } from 'date-fns'
import { importAll } from '../db'
import { downloadFile } from '../backupFile'
import { viDateTime } from '../lib'
import { listSafetySnapshots, type SafetySnapshot } from '../safetyBackup'
import { showAlert, showConfirm } from './AppDialog'

/**
 * Danh sách bản sao an toàn tự động (lưu trên thiết bị, CSDL riêng) – cho phép khôi phục
 * hoặc tải về nếu lỡ khôi phục/đồng bộ/xoá nhầm.
 */
const SHOW_FIRST = 5

// Lý do lưu trong bản sao → chữ ngắn vừa một dòng
const REASON: Record<string, string> = {
  'Tự động hằng ngày': 'Hằng ngày',
  'Trước khi đồng bộ Cloud ghi đè': 'Trước đồng bộ',
  'Trước khi khôi phục dữ liệu': 'Trước khôi phục',
}

export default function SafetySnapshotsCard() {
  const [items, setItems] = useState<SafetySnapshot[]>([])
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? items : items.slice(0, SHOW_FIRST)

  const reload = useCallback(async () => setItems(await listSafetySnapshots()), [])
  useEffect(() => {
    let alive = true
    listSafetySnapshots().then(r => alive && setItems(r))
    return () => {
      alive = false
    }
  }, [])

  async function restore(s: SafetySnapshot) {
    const label = format(new Date(s.createdAt), 'dd/MM/yyyy HH:mm')
    const ok = await showConfirm({
      title: `Khôi phục bản sao ${label}?`,
      message: `Bản sao gồm ${s.txCount} giao dịch. Dữ liệu hiện tại sẽ được tự lưu thành một bản sao mới trước khi ghi đè.`,
      icon: '🛟',
      tone: 'warning',
      confirmText: 'Khôi phục',
    })
    if (!ok) return
    try {
      await importAll(s.json, undefined, { source: 'restore' })
      await showAlert({
        title: 'Khôi phục thành công',
        message: 'Đã khôi phục dữ liệu từ bản sao an toàn.',
        tone: 'success',
      })
      await reload()
    } catch (e) {
      await showAlert({
        title: 'Lỗi khôi phục',
        message: 'Lỗi khôi phục: ' + (e as Error).message,
        tone: 'danger',
      })
    }
  }

  function download(s: SafetySnapshot) {
    downloadFile(`moneysave-safety-${format(new Date(s.createdAt), 'yyyyMMdd-HHmm')}.json`, s.json, 'application/json')
  }

  return (
    <>
      <div className="rp-head">
        <b>Bản tự động trên máy</b>
      </div>
      <div className="card" style={{ padding: '4px 16px' }}>
        {items.length === 0 && <div className="empty">Chưa có bản sao nào</div>}
        {visible.map(s => (
          <div className="row" key={s.id}>
            <button type="button" className="rp-link set-snap" aria-label={`Khôi phục bản ${viDateTime(s.createdAt)}`} onClick={() => restore(s)}>
              <span className="grow">
                <b>{viDateTime(s.createdAt)}</b>
                <small>
                  {REASON[s.reason] ?? s.reason} · {s.txCount} giao dịch
                </small>
              </span>
              <ChevronRight size={20} className="mut" aria-hidden />
            </button>
            <button type="button" className="icon-btn" onClick={() => download(s)} aria-label={`Tải bản ${viDateTime(s.createdAt)}`} title="Tải về máy">
              <Download size={20} className="mut" />
            </button>
          </div>
        ))}
        {items.length > SHOW_FIRST && (
          <button type="button" className="btn" style={{ width: '100%', margin: '8px 0 12px', fontSize: 14 }} onClick={() => setShowAll(v => !v)}>
            {showAll ? 'Thu gọn' : `Xem thêm ${items.length - SHOW_FIRST} bản`}
          </button>
        )}
      </div>
      <p className="mut" style={{ fontSize: 13, margin: '0 4px' }}>
        Giữ 14 ngày gần nhất, luôn còn ít nhất 5 bản.
      </p>
    </>
  )
}
