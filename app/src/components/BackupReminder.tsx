import { useEffect, useState } from 'react'
import { Cloud, Save } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { backupReminderState, BACKUP_REMIND_DAYS, snoozeBackupReminder } from '../safetyBackup'
import { fetchSharedDriveBackupAt, getLastSyncedAt, getLocalMutatedAt, syncNowSmart } from '../cloudSync'
import { DRIVE_EVERY_MS, driveBackupDue, isDriveConnected, lastDriveBackupAt, noteDriveBackupAt, preloadGoogleDrive } from '../googleDrive'
import { runBackup, runDriveBackup } from './backupActions'

const DRIVE_SNOOZE_KEY = 'moneysave_gdrive_snooze_until'

type Reminder = { kind: 'drive'; hoursSince: number | null } | { kind: 'file'; daysSince: number | null }

function driveSnoozed(now: number): boolean {
  try {
    return Number(localStorage.getItem(DRIVE_SNOOZE_KEY)) > now
  } catch {
    return false
  }
}

/**
 * Cần nhắc gì lúc này? Hỏi Cloud trước: thiết bị khác đã sao lưu lên Drive thì máy này không nhắc lại.
 * Không tự sao lưu ngầm: Google yêu cầu người dùng chạm để cấp mã truy cập mới (mã chỉ sống ~1 giờ).
 */
async function checkReminder(): Promise<Reminder | null> {
  await syncNowSmart(true) // để biết thay đổi mới nhất từ thiết bị khác; không ném lỗi
  const shared = await fetchSharedDriveBackupAt()
  if (shared) noteDriveBackupAt(shared)
  const now = Date.now()
  const last = lastDriveBackupAt()
  const changedAt = Math.max(getLocalMutatedAt(), getLastSyncedAt() ?? 0)
  const due = driveBackupDue({ lastBackupAt: last, changedAt, now })
  if (isDriveConnected()) {
    if (!due || driveSnoozed(now)) return null
    return { kind: 'drive', hoursSince: last ? Math.floor((now - last) / 3600_000) : null }
  }
  // Máy chưa nối Drive: chỉ nhắc tải file khi thiết bị khác cũng không có bản Drive nào còn mới
  if (last && (!due || now - last < BACKUP_REMIND_DAYS * 86400_000)) return null
  const file = backupReminderState(now)
  return file ? { kind: 'file', ...file } : null
}

/** Thanh nhắc sao lưu: Google Drive (nếu đã kết nối), hoặc file JSON nếu quá 7 ngày (chỉ khi có giao dịch). */
export default function BackupReminder() {
  const txCount = useLiveQuery(() => db.txs.count(), [], 0)
  const [reminder, setReminder] = useState<Reminder | null>(null)

  useEffect(() => {
    let alive = true
    const check = () => {
      if (document.visibilityState !== 'visible') return
      checkReminder().then(r => {
        if (!alive) return
        setReminder(r)
        if (r?.kind === 'drive') preloadGoogleDrive().catch(() => {})
      })
    }
    check()
    document.addEventListener('visibilitychange', check)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  if (!txCount || !reminder) return null

  if (reminder.kind === 'drive') {
    const label =
      reminder.hoursSince === null
        ? 'Chưa sao lưu lên Google Drive lần nào.'
        : reminder.hoursSince < 48
          ? `Đã ${reminder.hoursSince} giờ chưa sao lưu lên Google Drive.`
          : `Đã ${Math.floor(reminder.hoursSince / 24)} ngày chưa sao lưu lên Google Drive.`
    return (
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', margin: '8px 0' }}>
        <Cloud size={22} className="mut" />
        <div className="grow" style={{ fontSize: 13 }}>{label}</div>
        <button
          type="button"
          className="btn pri"
          style={{ padding: '6px 12px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
          onClick={() => {
            // gọi ngay trong sự kiện chạm để popup Google không bị chặn
            runDriveBackup({ silentSuccess: true }).then(ok => {
              if (ok) setReminder(null)
            })
          }}
        >
          Sao lưu Drive
        </button>
        <button
          type="button"
          className="btn"
          style={{ padding: '6px 10px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
          onClick={() => {
            try {
              localStorage.setItem(DRIVE_SNOOZE_KEY, String(Date.now() + DRIVE_EVERY_MS))
            } catch {
              /* ignore */
            }
            setReminder(null)
          }}
        >
          Để sau
        </button>
      </div>
    )
  }

  async function backupNow() {
    if (await runBackup()) setReminder(null)
  }

  return (
    <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', margin: '8px 0' }}>
      <Save size={22} className="mut" />
      <div className="grow" style={{ fontSize: 13 }}>
        {reminder.daysSince === null
          ? 'Bạn chưa tải file sao lưu dữ liệu lần nào.'
          : `Đã ${reminder.daysSince} ngày (quá ${BACKUP_REMIND_DAYS} ngày) chưa sao lưu dữ liệu.`}
      </div>
      <button type="button" className="btn pri" style={{ padding: '6px 12px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }} onClick={backupNow}>
        Sao lưu
      </button>
      <button
        type="button"
        className="btn"
        style={{ padding: '6px 10px', fontSize: 12, whiteSpace: 'nowrap', flexShrink: 0 }}
        onClick={() => {
          snoozeBackupReminder(3)
          setReminder(null)
        }}
      >
        Để sau
      </button>
    </div>
  )
}
