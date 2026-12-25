import { useEffect, useState } from 'react'
import { Cloud, CloudOff, FileText } from 'lucide-react'
import { createPortal } from 'react-dom'
import { fmtDmy, viDateTime } from '../lib'
import {
  DRIVE_FOLDER_NAME,
  DRIVE_KEEP,
  type DriveFile,
  backupDateFromName,
  disconnectDrive,
  isDriveConnected,
  lastDriveBackupAt,
  preloadGoogleDrive,
} from '../googleDrive'
import { fetchDriveBackupList, runDriveBackup, runDriveRestore } from './backupActions'
import { showAlert, showConfirm } from './AppDialog'
import { SettingsRow } from './SettingsRow'
import { PickRow } from './ListRows'
import SheetHead from './SheetHead'

/** Dòng sao lưu lên Google Drive (Cài đặt) – S4a. */
export function DriveBackupRow() {
  const [lastAt, setLastAt] = useState(lastDriveBackupAt)
  const [busy, setBusy] = useState(false)

  // Tải trước thư viện Google để lúc bấm nút popup mở ngay (iOS chặn popup nếu phải chờ tải)
  useEffect(() => {
    preloadGoogleDrive().catch(() => {
      /* báo lỗi khi người dùng bấm */
    })
  }, [])

  // Không đặt `await` trước runDriveBackup: cần giữ "thao tác chạm" để mở popup Google
  function handleBackup() {
    setBusy(true)
    runDriveBackup().finally(() => {
      setBusy(false)
      setLastAt(lastDriveBackupAt())
    })
  }

  return (
    <div className="row">
      <div className="ico round" style={{ background: 'color-mix(in srgb, var(--warn) 15%, transparent)' }}>
        <Cloud size={22} style={{ color: 'var(--warn)' }} />
      </div>
      <div className="grow">
        <b>Google Drive</b>
        <small>{lastAt ? `Lần cuối: ${viDateTime(lastAt)}` : 'Chưa sao lưu lần nào'}</small>
      </div>
      <button type="button" className="btn pri" disabled={busy} onClick={handleBackup}>
        {busy ? '…' : 'Sao lưu'}
      </button>
    </div>
  )
}

/** Dòng khôi phục từ Drive: bấm → chọn bản → xem trước rồi mới ghi đè. */
export function DriveRestoreRow() {
  const [list, setList] = useState<DriveFile[] | null>(null)
  const [busy, setBusy] = useState(false)

  // Không đặt `await` trước fetchDriveBackupList (cùng lý do như trên)
  function handleOpenList() {
    setBusy(true)
    fetchDriveBackupList().then(files => {
      setBusy(false)
      if (!files) return
      if (files.length === 0) {
        void showAlert({ title: 'Chưa có bản sao lưu', message: `Thư mục "${DRIVE_FOLDER_NAME}" trên Drive chưa có bản sao lưu nào.`, icon: '☁️' })
        return
      }
      setList(files)
    })
  }

  return (
    <>
      <SettingsRow
        icon={Cloud}
        color="var(--warn)"
        title="Từ Google Drive"
        hint={busy ? 'Đang mở…' : `${DRIVE_KEEP} bản gần nhất, mỗi ngày một bản`}
        disabled={busy}
        onClick={handleOpenList}
      />
      {list &&
        createPortal(
          <div className="sheetbg" style={{ zIndex: 100 }} onClick={() => setList(null)}>
            <div
              className="sheet dl"
              onClick={e => e.stopPropagation()}
            >
              <SheetHead title="Bản sao lưu trên Drive" onClose={() => setList(null)} />
              <div className="card dl-list">
                {list.map(f => {
                  const d = backupDateFromName(f.name)
                  const kb = f.size ? Math.max(1, Math.round(Number(f.size) / 1024)) : null
                  return (
                    <PickRow
                      key={f.id}
                      icon={<FileText size={22} style={{ color: 'var(--warn)' }} />}
                      color="var(--warn)"
                      title={`Ngày ${d ? fmtDmy(d) : f.name}`}
                      hint={`${f.modifiedTime ? `Cập nhật ${new Date(f.modifiedTime).toLocaleString('vi-VN')}` : f.name}${kb ? ` · ${kb} KB` : ''}`}
                      onClick={() => {
                        setList(null)
                        void runDriveRestore(f)
                      }}
                    />
                  )
                })}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

/** Dòng ngắt kết nối Drive – chỉ hiện khi máy này đã nối Drive. */
export function DriveDisconnectRow() {
  const [connected, setConnected] = useState(isDriveConnected)
  if (!connected) return null

  async function handleDisconnect() {
    const ok = await showConfirm({
      title: 'Ngắt kết nối Google Drive?',
      message: 'Ứng dụng sẽ không còn quyền ghi vào Drive. Các bản sao lưu đã có trên Drive vẫn được giữ nguyên.',
      confirmText: 'Ngắt kết nối',
      tone: 'warning',
    })
    if (!ok) return
    await disconnectDrive()
    setConnected(isDriveConnected())
  }

  return <SettingsRow icon={CloudOff} color="var(--mut)" title="Ngắt kết nối Drive" hint="Các bản trên Drive vẫn được giữ" onClick={handleDisconnect} />
}
