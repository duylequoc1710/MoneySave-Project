import { useEffect, useRef, useState } from 'react'
import { ChevronRight, FileDown, FileSpreadsheet, FileText, FolderPen, KeyRound, LifeBuoy, LogOut, Moon, RefreshCw, SearchCheck, ShieldCheck, Smartphone, Sun, Settings as SettingsIcon, Wrench } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Category, type Fund, type Tx } from '../db'
import {
  applyTheme,
  buildExcelXml,
  getStoredTheme,
  type ThemeMode,
  viDateTime,
} from '../lib'
import SafetySnapshotsCard from '../components/SafetySnapshotsCard'
import { canPickSaveFile, downloadFile, getRememberedFileName } from '../backupFile'
import { runBackup, runRestoreFromFile } from '../components/backupActions'
import { DriveBackupRow, DriveDisconnectRow, DriveRestoreRow } from '../components/DriveBackupCard'
import { SettingsRow, SettingsSheet } from '../components/SettingsRow'
import { auditData, type DataIssue } from '../dataAudit'
import {
  subscribeSyncState,
  syncNowSmart,
  type SyncStateSnapshot,
} from '../cloudSync'
import { getAuthUser, signOutUser, subscribeAuth, type AuthUser } from '../auth.ts'
import AuthModal from '../components/AuthModal.tsx'

const NO_FUNDS: Fund[] = []
const NO_CATS: Category[] = []
const NO_TXS: Tx[] = []

export default function Settings() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme())
  const fileRef = useRef<HTMLInputElement>(null)

  // Cloud Sync: luôn tự động đồng bộ khi đã đăng nhập tài khoản
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [syncSnap, setSyncSnap] = useState<SyncStateSnapshot>({
    status: 'idle',
    lastSyncedAt: null,
    lastError: null,
    remoteUpdatedAt: null,
  })
  const [authUser, setAuthUser] = useState<AuthUser | null>(getAuthUser())
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [sheet, setSheet] = useState<'account' | 'restore' | 'tools' | null>(null)
  const [auditIssues, setAuditIssues] = useState<DataIssue[] | null>(null)

  useEffect(() => {
    return subscribeAuth(setAuthUser)
  }, [])

  useEffect(() => {
    return subscribeSyncState(setSyncSnap)
  }, [])

  const funds = useLiveQuery(() => db.funds.toArray(), [], NO_FUNDS)
  const cats = useLiveQuery(() => db.categories.toArray(), [], NO_CATS)
  const txs = useLiveQuery(() => db.txs.toArray(), [], NO_TXS)

  function closeSheet() {
    setSheet(null)
    setAuditIssues(null)
  }

  function handleThemeChange(next: ThemeMode) {
    setTheme(next)
    applyTheme(next)
  }

  async function handleAudit() {
    const [f, c, t, b, r] = await Promise.all([
      db.funds.toArray(),
      db.categories.toArray(),
      db.txs.toArray(),
      db.budgets.toArray(),
      db.recurrings.toArray(),
    ])
    setAuditIssues(auditData({ funds: f, categories: c, txs: t, budgets: b, recurrings: r }))
  }

  async function handleSyncNow() {
    setSyncMsg(null)
    const res = await syncNowSmart(false, true)
    if (res === 'pushed') setSyncMsg('✅ Đã mã hoá và đẩy dữ liệu máy này lên Cloud.')
    else if (res === 'pulled') setSyncMsg('✅ Đã tải và giải mã bản cập nhật mới nhất từ Cloud.')
    else if (res === 'conflict' || res === 'error') setSyncMsg(null) // hiện lý do từ syncSnap.lastError
    else setSyncMsg('✅ Dữ liệu đã được đồng bộ, không có thay đổi mới.')
  }

  const download = downloadFile

  function handleExportExcel() {
    const xml = buildExcelXml(funds, cats, txs)
    const dateStr = new Date().toISOString().slice(0, 10)
    download(`MoneySave-BaoCao-${dateStr}.xls`, xml, 'application/vnd.ms-excel;charset=utf-8')
  }

  // Máy tính (Chrome/Edge): hiện tên file sao lưu đang được ghi đè
  const [backupFileName, setBackupFileName] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    getRememberedFileName().then(n => alive && setBackupFileName(n))
    return () => {
      alive = false
    }
  }, [])

  async function handleBackup(chooseNewLocation = false) {
    if (await runBackup({ chooseNewLocation })) setBackupFileName(await getRememberedFileName())
  }

  return (
    <>
      <div className="ledger-topbar" style={{ marginBottom: 14 }}>
        <h1 style={{ margin: 0 }}><SettingsIcon size="1em" /> Cài đặt</h1>
      </div>

      {/* 1. Tài khoản & đồng bộ */}
      <div className="card">
        {authUser ? (
          <div className="row" style={{ padding: 0 }}>
            <button type="button" className="rp-link set-snap" onClick={() => setSheet('account')}>
              <span className="ico round" style={{ background: 'var(--acc)', color: 'var(--on-acc)', fontWeight: 700 }}>
                {authUser.email.slice(0, 1).toUpperCase()}
              </span>
              <span className="grow">
                <b className="set-email">{authUser.email}</b>
                <small className={syncSnap.status === 'error' ? 'exp' : ''}>
                  {syncSnap.status === 'syncing'
                    ? 'Đang đồng bộ…'
                    : syncSnap.status === 'error'
                      ? 'Đồng bộ lỗi'
                      : syncSnap.lastSyncedAt
                        ? `Đã đồng bộ ${viDateTime(syncSnap.lastSyncedAt)}`
                        : 'Sẵn sàng đồng bộ'}
                </small>
              </span>
            </button>
            <button type="button" className="icon-btn" onClick={handleSyncNow} aria-label="Đồng bộ ngay" title="Đồng bộ ngay">
              <RefreshCw size={22} />
            </button>
          </div>
        ) : (
          <>
            <b>Chưa đăng nhập</b>
            <p className="mut" style={{ fontSize: 13, margin: '2px 0 12px' }}>
              Dữ liệu chỉ lưu trên máy này. Đăng nhập để đồng bộ giữa điện thoại và máy tính.
            </p>
            <button type="button" className="btn pri" style={{ width: '100%' }} onClick={() => setShowAuthModal(true)}>
              <KeyRound size="1.1em" /> Đăng nhập hoặc Đăng ký
            </button>
          </>
        )}

        {(syncMsg || syncSnap.lastError) && (
          <div className={`credit-advice ${syncSnap.lastError ? 'due-soon' : 'optimal'}`} style={{ marginTop: 12 }}>
            {syncMsg || syncSnap.lastError}
          </div>
        )}
      </div>

      {/* 2. Giao diện */}
      <div className="card">
        <div className="seg" style={{ margin: 0 }}>
          <button type="button" className={theme === 'dark' ? 'on' : ''} onClick={() => handleThemeChange('dark')}>
            <Moon size="1.1em" /> Tối
          </button>
          <button type="button" className={theme === 'light' ? 'on' : ''} onClick={() => handleThemeChange('light')}>
            <Sun size="1.1em" /> Sáng
          </button>
          <button type="button" className={theme === 'system' ? 'on' : ''} onClick={() => handleThemeChange('system')}>
            <Smartphone size="1.1em" /> Theo máy
          </button>
        </div>
      </div>

      {/* 3. Sao lưu */}
      <div className="rp-head">
        <b>Sao lưu</b>
      </div>
      <div className="card" style={{ padding: '4px 16px' }}>
        <DriveBackupRow />
        <SettingsRow icon={LifeBuoy} color="var(--acc)" title="Khôi phục dữ liệu" hint="Từ Drive, file hoặc bản tự động" onClick={() => setSheet('restore')} />
        <SettingsRow icon={Wrench} color="var(--mut)" title="Công cụ khác" hint="File, Excel, kiểm tra dữ liệu" onClick={() => setSheet('tools')} />
      </div>

      <div className="card" style={{ padding: '4px 16px' }}>
        <a className="row" href="/privacy.html" target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="ico round" style={{ background: 'color-mix(in srgb, var(--mut) 15%, transparent)' }}>
            <ShieldCheck size={22} className="mut" />
          </div>
          <div className="grow">
            <b>{txs.length} giao dịch · {funds.length} ví</b>
            <small>Quyền riêng tư và cách xoá dữ liệu</small>
          </div>
          <ChevronRight size={20} className="mut" aria-hidden />
        </a>
      </div>

      {sheet === 'account' && authUser && (
        <SettingsSheet title="Tài khoản" onClose={closeSheet}>
          <p style={{ margin: '0 4px 4px', fontWeight: 600, overflowWrap: 'anywhere' }}>{authUser.email}</p>
          <p className="mut" style={{ fontSize: 14, margin: '0 4px 14px' }}>
            Dữ liệu tự đồng bộ giữa các máy đăng nhập tài khoản này và được mã hoá trước khi gửi đi.
          </p>
          <div className="card" style={{ padding: '4px 16px' }}>
            <SettingsRow
              icon={LogOut}
              color="var(--exp)"
              title="Đăng xuất"
              hint="Dữ liệu vẫn nằm trên máy này"
              onClick={() => {
                signOutUser()
                setSyncMsg('Đã đăng xuất. Dữ liệu vẫn nằm trên máy này (chế độ chỉ lưu trên máy).')
                closeSheet()
              }}
            />
          </div>
        </SettingsSheet>
      )}

      {sheet === 'restore' && (
        <SettingsSheet title="Khôi phục dữ liệu" onClose={closeSheet}>
          <div className="card" style={{ padding: '4px 16px' }}>
            <DriveRestoreRow />
            <SettingsRow icon={FileText} color="var(--info)" title="Từ file" hint="Chọn file trong Tệp hoặc iCloud" onClick={() => fileRef.current?.click()} />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={e => {
              runRestoreFromFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <SafetySnapshotsCard />
        </SettingsSheet>
      )}

      {sheet === 'tools' && (
        <SettingsSheet title="Công cụ khác" onClose={closeSheet}>
          <div className="card" style={{ padding: '4px 16px' }}>
            <SettingsRow
              icon={FileDown}
              color="var(--info)"
              title="Sao lưu ra file"
              hint={backupFileName ? `Ghi đè file "${backupFileName}"` : 'Lưu vào Tệp hoặc iCloud'}
              onClick={() => handleBackup()}
            />
            {canPickSaveFile() && backupFileName && (
              <SettingsRow icon={FolderPen} color="var(--info)" title="Đổi nơi lưu file" hint="Chọn file sao lưu khác trên máy" onClick={() => handleBackup(true)} />
            )}
            <SettingsRow icon={FileSpreadsheet} color="var(--inc)" title="Xuất Excel" hint="Sổ giao dịch và danh sách ví" onClick={handleExportExcel} />
            <SettingsRow icon={SearchCheck} color="var(--info)" title="Kiểm tra dữ liệu" hint="Chỉ rà lỗi, không sửa" onClick={handleAudit} />
            <DriveDisconnectRow />
          </div>
          {auditIssues && (
            <div className="card" style={{ fontSize: 14 }}>
              {auditIssues.length === 0 ? (
                <span className="inc">Dữ liệu toàn vẹn, không phát hiện vấn đề.</span>
              ) : (
                auditIssues.map((i, idx) => (
                  <div key={idx} className={i.level === 'error' ? 'exp' : 'mut'}>
                    {i.level === 'error' ? '❌' : '⚠️'} {i.message}
                  </div>
                ))
              )}
            </div>
          )}
        </SettingsSheet>
      )}

      <footer
        style={{
          marginTop: 28,
          paddingTop: 16,
          paddingBottom: 20,
          borderTop: '1px solid var(--bd)',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--fg)' }}>
          MoneySave · Quản Lý Tài Chính Cá Nhân & Gia Đình
        </div>
        <div className="mut" style={{ fontSize: 13, marginTop: 4 }}>
          Tác giả: <b>Duylequoc1710</b>
        </div>
        <div className="mut" style={{ fontSize: 12, marginTop: 2 }}>
          Bản quyền © {new Date().getFullYear()} · Phiên bản {__APP_VERSION__}
        </div>
      </footer>

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={user => {
          setSyncMsg(`🎉 Chào mừng ${user.email}! Ứng dụng đang tự động đồng bộ ví của bạn...`)
        }}
      />
    </>
  )
}
