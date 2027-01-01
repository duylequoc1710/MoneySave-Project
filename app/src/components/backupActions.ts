import { db, describeBackup, exportAll, importAll, type Tx } from '../db'
import { saveBackupFile, type SaveResult } from '../backupFile'
import { markBackupDownloaded } from '../safetyBackup'
import { fmtDmy, money, viDateTime } from '../lib'
import { shareDriveBackupAt, syncNowSmart, type SyncConflictInfo } from '../cloudSync'
import { showAlert, showConfirm } from './AppDialog'
import {
  DRIVE_FOLDER_NAME,
  DRIVE_KEEP,
  type DriveFile,
  downloadDriveBackup,
  getDriveToken,
  listDriveBackups,
  uploadDriveBackup,
} from '../googleDrive'

const RESULT_MSG: Record<Exclude<SaveResult, 'cancelled'>, string> = {
  overwritten: 'Đã ghi đè bản sao lưu mới nhất vào file đã chọn trên máy.',
  saved: 'Đã lưu file sao lưu. Các lần sau sẽ tự ghi đè vào đúng file này.',
  shared:
    'Đã chuyển file sang ứng dụng bạn chọn.\nMẹo: luôn lưu vào cùng một thư mục (Tệp/iCloud hoặc Google Drive) và chọn "Thay thế" để chỉ giữ 1 file mới nhất.',
  downloaded: 'Đã tải file sao lưu về máy (thư mục Tải về).',
}

/** Sao lưu toàn bộ dữ liệu ra 1 file duy nhất (bản mới ghi đè bản cũ). */
export async function runBackup(opts: { chooseNewLocation?: boolean; silentSuccess?: boolean } = {}): Promise<boolean> {
  try {
    const json = await exportAll()
    const res = await saveBackupFile(json, {
      chooseNewLocation: opts.chooseNewLocation,
      onNeedGesture: () =>
        showConfirm({
          title: 'Bản sao lưu đã sẵn sàng',
          message: 'Bấm "Lưu / Chia sẻ" để chọn nơi lưu file (Tệp, iCloud Drive, Google Drive…).',
          icon: '💾',
          confirmText: 'Lưu / Chia sẻ',
        }),
    })
    if (res === 'cancelled') return false
    markBackupDownloaded()
    if (!opts.silentSuccess) await showAlert({ title: 'Sao lưu xong', message: RESULT_MSG[res], tone: 'success', icon: '💾' })
    return true
  } catch (e) {
    await showAlert({ title: 'Lỗi sao lưu', message: (e as Error).message, tone: 'danger' })
    return false
  }
}

/** Khôi phục từ file: đọc & hiển thị thông tin bản sao lưu, so sánh với dữ liệu hiện tại, xác nhận rồi mới ghi đè. */
export async function runRestoreFromFile(file?: File): Promise<void> {
  if (!file) return
  try {
    await confirmAndRestore(await file.text(), `File: ${file.name}`)
  } catch (e) {
    await showAlert({ title: 'Lỗi khôi phục', message: 'Lỗi khôi phục: ' + (e as Error).message, tone: 'danger' })
  }
}

/** Xem trước + xác nhận + ghi đè (dùng chung cho file trên máy và Google Drive). Trả về true nếu đã khôi phục. */
export async function confirmAndRestore(json: string, sourceLabel: string): Promise<boolean> {
  const s = describeBackup(json)
  const [curTx, curFunds] = await Promise.all([db.txs.count(), db.funds.count()])
  const when = s.exportedAt ? new Date(s.exportedAt).toLocaleString('vi-VN') : 'không rõ'
  const range = s.firstDate && s.lastDate ? `${fmtDmy(s.firstDate)} → ${fmtDmy(s.lastDate)}` : '—'
  const ok = await showConfirm({
    title: 'Khôi phục từ bản sao lưu?',
    icon: '🛟',
    tone: 'warning',
    confirmText: 'Khôi phục',
    message:
      `${sourceLabel}\nSao lưu lúc: ${when}\n` +
      `• ${s.txs} giao dịch (${range})\n• ${s.funds} ví · ${s.categories} nhóm · ${s.budgets} ngân sách · ${s.recurrings} định kỳ · ${s.savingsGoals} kế hoạch\n\n` +
      `Dữ liệu hiện tại trên máy: ${curTx} giao dịch · ${curFunds} ví.\n` +
      `Dữ liệu hiện tại sẽ được TỰ LƯU thành bản sao an toàn trước khi ghi đè (có thể khôi phục lại).`,
  })
  if (!ok) return false
  await importAll(json, db, { source: 'restore' })
  await showAlert({ title: 'Khôi phục thành công', message: `Đã khôi phục ${s.txs} giao dịch, ${s.funds} ví.`, tone: 'success' })
  return true
}

// ---------------- Google Drive (S4a) ----------------

/**
 * Sao lưu lên Google Drive của người dùng. Gọi TRỰC TIẾP trong onClick: dòng đầu tiên xin mã truy cập
 * trước mọi `await` để iOS/Safari không chặn cửa sổ đăng nhập Google.
 */
export async function runDriveBackup(opts: { silentSuccess?: boolean } = {}): Promise<boolean> {
  const tokenP = getDriveToken()
  try {
    const tok = await tokenP
    // Lấy bản mới nhất từ thiết bị khác trước, để không ghi đè bản hôm nay trên Drive bằng dữ liệu cũ (không ném lỗi khi offline)
    await syncNowSmart(true)
    const json = await exportAll()
    const r = await uploadDriveBackup(tok, json)
    void shareDriveBackupAt(Date.now())
    markBackupDownloaded()
    if (!opts.silentSuccess)
      await showAlert({
        title: r.unchanged ? 'Bản trên Drive đã là mới nhất' : 'Đã sao lưu lên Google Drive',
        message: r.unchanged
          ? `Dữ liệu không đổi so với file "${r.name}" nên không tạo thêm file mới.`
          : `File "${r.name}" trong thư mục "${DRIVE_FOLDER_NAME}" trên Drive của bạn` +
          (r.overwritten ? ' (ghi đè bản cùng ngày).' : '.') +
          `\nGiữ tối đa ${DRIVE_KEEP} bản gần nhất (mỗi ngày 1 bản).`,
        tone: 'success',
        icon: '☁️',
      })
    return true
  } catch (e) {
    await showAlert({ title: 'Lỗi sao lưu Google Drive', message: (e as Error).message, tone: 'danger' })
    return false
  }
}

/** Lấy danh sách bản sao lưu trên Drive (gọi trực tiếp trong onClick, cùng lý do như trên). Lỗi → báo và trả null. */
export async function fetchDriveBackupList(): Promise<DriveFile[] | null> {
  const tokenP = getDriveToken()
  try {
    return await listDriveBackups(await tokenP)
  } catch (e) {
    await showAlert({ title: 'Lỗi Google Drive', message: (e as Error).message, tone: 'danger' })
    return null
  }
}

export async function runDriveRestore(file: DriveFile): Promise<boolean> {
  const tokenP = getDriveToken()
  try {
    const json = await downloadDriveBackup(await tokenP, file.id)
    return await confirmAndRestore(json, `Google Drive: ${file.name}`)
  } catch (e) {
    await showAlert({ title: 'Lỗi khôi phục', message: 'Lỗi khôi phục: ' + (e as Error).message, tone: 'danger' })
    return false
  }
}

// ---------------- Đồng bộ: hai máy cùng thay đổi ----------------

function listTxs(txs: Tx[]): string {
  if (txs.length === 0) return 'Không có giao dịch nào, chỉ khác ví, nhóm hoặc ngân sách.'
  const newest = [...txs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
  const lines = newest.map(t => `• ${fmtDmy(t.date).slice(0, 5)} · ${t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}${money(t.amount)}${t.note ? ` · ${t.note}` : ''}`)
  return lines.join('\n') + (txs.length > 5 ? `\n• và ${txs.length - 5} giao dịch khác` : '')
}

/** Hỏi giữ bản nào. Hai bước để chạm nhầm ra ngoài = chưa chọn, không bao giờ tự ghi đè. */
export async function askSyncConflict(info: SyncConflictInfo): Promise<'local' | 'remote' | null> {
  const useRemote = await showConfirm({
    title: 'Hai máy cùng có thay đổi',
    icon: '🔄',
    tone: 'warning',
    message:
      `Cloud vừa nhận bản từ máy khác (${viDateTime(info.remoteUpdatedAt)}).\n\n` +
      `Dùng bản trên Cloud thì máy này sẽ mất:\n${listTxs(info.onlyLocal)}\n\nBản hiện tại được cất vào "Bản sao an toàn".`,
    confirmText: 'Dùng bản Cloud',
    cancelText: 'Không dùng',
  })
  if (useRemote) return 'remote'
  const keepLocal = await showConfirm({
    title: 'Giữ bản trên máy này?',
    icon: '🔄',
    tone: 'warning',
    message: `Bản máy này sẽ thay bản trên Cloud và các máy khác sẽ mất:\n${listTxs(info.onlyRemote)}\n\nBản trên Cloud được cất vào "Bản sao an toàn" của máy này.`,
    confirmText: 'Giữ bản máy này',
    cancelText: 'Để sau',
  })
  return keepLocal ? 'local' : null
}
