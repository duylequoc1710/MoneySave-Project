import { db, exportAll, importAll, type Tx } from './db.ts'
import { saveSafetySnapshot } from './safetyBackup.ts'
import { getAuthUser, refreshTokenIfNeeded, subscribeAuth } from './auth.ts'
import { DEFAULT_FIREBASE_CONFIG } from './firebaseConfig.ts'

export interface CloudSyncConfig {
  enabled: boolean
  projectId: string
  apiKey?: string
  databaseUrl?: string
  syncId: string
  passphrase: string
}

export interface EncryptedVaultPayload {
  v: 1
  alg: 'AES-GCM-256/PBKDF2-SHA256'
  salt: string // base64
  iv: string // base64
  ciphertext: string // base64
  updatedAt: number
  deviceId: string
  checksum: string
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

export interface SyncStateSnapshot {
  status: SyncStatus
  lastSyncedAt: number | null
  lastError: string | null
  remoteUpdatedAt: number | null
}

const SYNC_CONFIG_KEY = 'moneysave_cloud_sync_cfg_v1'
const SYNC_META_KEY = 'moneysave_cloud_sync_meta_v1'
const DEVICE_ID_KEY = 'moneysave_device_id_v1'
const SYNC_OWNER_KEY = 'moneysave_cloud_sync_owner_v1'
const LOCAL_MUTATION_KEY = 'moneysave_local_mutated_at_v1'

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export function getDeviceId(): string {
  if (typeof localStorage === 'undefined') return 'node-test-device'
  let id = localStorage.getItem(DEVICE_ID_KEY)
  if (!id) {
    const rand = crypto.getRandomValues(new Uint8Array(6))
    id = 'dev-' + toHex(rand)
    localStorage.setItem(DEVICE_ID_KEY, id)
  }
  return id
}

/**
 * Cho phép người dùng dán linh hoạt:
 * - Link Realtime Database (ví dụ: `https://moneysave-project-default-rtdb.asia-southeast1.firebasedatabase.app`)
 * - Hoặc chỉ `projectId` (ví dụ: `moneysave-12345`)
 * - Hoặc toàn bộ đoạn mã `const firebaseConfig = { projectId: "...", databaseURL: "...", apiKey: "..." }`
 */
export function parseFirebaseConfigInput(raw: string): { projectId: string; apiKey: string; databaseUrl: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { projectId: '', apiKey: '', databaseUrl: '' }

  const projMatch = trimmed.match(/["']?projectId["']?\s*:\s*["']([^"']+)["']/)
  const keyMatch = trimmed.match(/["']?apiKey["']?\s*:\s*["']([^"']+)["']/)
  const dbUrlMatch = trimmed.match(/["']?databaseURL["']?\s*:\s*["']([^"']+)["']/)

  if (projMatch || dbUrlMatch) {
    return {
      projectId: projMatch ? projMatch[1].trim() : '',
      apiKey: keyMatch ? keyMatch[1].trim() : '',
      databaseUrl: dbUrlMatch ? dbUrlMatch[1].trim() : '',
    }
  }

  // Nếu người dùng dán trực tiếp đường dẫn URL của Realtime Database
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const cleanUrl = trimmed.replace(/\/$/, '')
    const hostMatch = cleanUrl.match(/https?:\/\/([^.]+)/)
    const derivedProj = hostMatch ? hostMatch[1].replace(/-default-rtdb$/, '') : ''
    return {
      projectId: derivedProj,
      apiKey: '',
      databaseUrl: cleanUrl,
    }
  }

  // Nếu người dùng chỉ nhập mã projectId đơn thuần (ví dụ: moneysave-personal)
  const cleanId = trimmed.replace(/[^a-zA-Z0-9-]/g, '')
  return { projectId: cleanId, apiKey: '', databaseUrl: '' }
}

/**
 * Băm SHA-256 để tạo Document ID ẩn danh trên Firestore từ (syncId + passphrase).
 * Không ai trên Firestore có thể đoán được Document ID nếu không có cả syncId và mật khẩu.
 */
export async function deriveVaultDocId(syncId: string, passphrase: string): Promise<string> {
  const enc = new TextEncoder()
  const data = enc.encode(`moneysave-e2ee-v1:${syncId.trim().toLowerCase()}:${passphrase}`)
  const hashBuf = await crypto.subtle.digest('SHA-256', data)
  return 'vault_' + toHex(new Uint8Array(hashBuf)).slice(0, 40)
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100_000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/**
 * Mã hóa đầu cuối (E2EE) chuỗi JSON sao lưu bằng chuẩn AES-GCM 256-bit
 */
export async function encryptVault(
  plaintextJson: string,
  passphrase: string,
  deviceId = getDeviceId(),
  updatedAt = Date.now(),
): Promise<EncryptedVaultPayload> {
  if (!passphrase) throw new Error('Vui lòng nhập mật khẩu mã hóa (Passphrase)')
  const enc = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveAesKey(passphrase, salt)

  const plainBytes = enc.encode(plaintextJson)
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    plainBytes,
  )
  const digestBuf = await crypto.subtle.digest('SHA-256', plainBytes)

  return {
    v: 1,
    alg: 'AES-GCM-256/PBKDF2-SHA256',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuf)),
    updatedAt,
    deviceId,
    checksum: toHex(new Uint8Array(digestBuf)).slice(0, 16),
  }
}

/**
 * Giải mã đầu cuối (E2EE) gói dữ liệu từ Firestore về lại chuỗi JSON MoneySave
 */
export async function decryptVault(payload: EncryptedVaultPayload, passphrase: string): Promise<string> {
  if (!passphrase) throw new Error('Thiếu mật khẩu giải mã (Passphrase)')
  const salt = fromBase64(payload.salt)
  const iv = fromBase64(payload.iv)
  const cipherBytes = fromBase64(payload.ciphertext)
  const key = await deriveAesKey(passphrase, salt)

  try {
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as unknown as BufferSource },
      key,
      cipherBytes as unknown as BufferSource,
    )
    return new TextDecoder().decode(plainBuf)
  } catch {
    throw new Error('Không thể giải mã dữ liệu: Mật khẩu mã hóa (Passphrase) không đúng hoặc dữ liệu bị hỏng.')
  }
}

export function getCloudSyncConfig(): CloudSyncConfig {
  if (typeof localStorage === 'undefined') {
    return { enabled: false, projectId: '', apiKey: '', databaseUrl: '', syncId: '', passphrase: '' }
  }
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY)
    if (!raw) return { enabled: false, projectId: '', apiKey: '', databaseUrl: '', syncId: '', passphrase: '' }
    const parsed = JSON.parse(raw)
    return {
      enabled: Boolean(parsed.enabled),
      projectId: String(parsed.projectId ?? ''),
      apiKey: String(parsed.apiKey ?? ''),
      databaseUrl: String(parsed.databaseUrl ?? ''),
      syncId: String(parsed.syncId ?? ''),
      passphrase: String(parsed.passphrase ?? ''),
    }
  } catch {
    return { enabled: false, projectId: '', apiKey: '', databaseUrl: '', syncId: '', passphrase: '' }
  }
}

/**
 * Trả về cấu hình đồng bộ đang có hiệu lực:
 * - Nếu người dùng đã đăng nhập tài khoản (Firebase Auth), tự động đồng bộ theo User UID
 *   và mã hóa E2EE bằng khóa tài khoản riêng.
 * - Nếu chưa đăng nhập, dùng cấu hình thủ công hoặc offline-first.
 */
export function getActiveCloudSyncConfig(): CloudSyncConfig {
  const user = getAuthUser()
  if (user) {
    return {
      enabled: true,
      projectId: DEFAULT_FIREBASE_CONFIG.projectId,
      apiKey: DEFAULT_FIREBASE_CONFIG.apiKey,
      databaseUrl: DEFAULT_FIREBASE_CONFIG.databaseURL,
      syncId: `usr_${user.uid}`,
      passphrase: `ms-e2ee-vault:${user.uid}:${user.email}`,
    }
  }
  return getCloudSyncConfig()
}

export function saveCloudSyncConfig(cfg: CloudSyncConfig) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(cfg))
  }
  notifySyncListeners()
}

export function getLastSyncedAt(): number | null {
  if (typeof localStorage === 'undefined') return null
  const v = Number(localStorage.getItem(SYNC_META_KEY))
  return Number.isFinite(v) && v > 0 ? v : null
}

function setLastSyncedAt(ts: number, syncId: string) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SYNC_META_KEY, String(ts))
    localStorage.setItem(SYNC_OWNER_KEY, syncId)
  }
}

/** Dữ liệu trên máy đang thuộc tài khoản khác → coi như chưa từng đồng bộ với tài khoản này (máy cũ chưa ghi chủ: coi là cùng chủ). */
function lastSyncWith(syncId: string): number {
  const owner = typeof localStorage === 'undefined' ? null : localStorage.getItem(SYNC_OWNER_KEY)
  return owner && owner !== syncId ? 0 : (getLastSyncedAt() ?? 0)
}

export function getLocalMutatedAt(): number {
  if (typeof localStorage === 'undefined') return 0
  return Number(localStorage.getItem(LOCAL_MUTATION_KEY)) || 0
}

function setLocalMutatedAt(ts: number) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(LOCAL_MUTATION_KEY, String(ts))
  }
}

/** Mốc luôn tăng và luôn sau lần đồng bộ cuối: đồng hồ máy này chạy chậm hơn máy kia vẫn được tính là "vừa sửa". */
export function markLocalMutated() {
  setLocalMutatedAt(Math.max(Date.now(), (getLastSyncedAt() ?? 0) + 1, getLocalMutatedAt() + 1))
}

function getEffectiveRtdbUrl(cfg: CloudSyncConfig): string | null {
  if (cfg.databaseUrl && cfg.databaseUrl.trim()) {
    return cfg.databaseUrl.trim().replace(/\/$/, '')
  }
  if (cfg.projectId && (cfg.projectId.includes('firebasedatabase.app') || cfg.projectId.includes('firebaseio.com'))) {
    let u = cfg.projectId.trim()
    if (!u.startsWith('http')) u = 'https://' + u
    return u.replace(/\/$/, '')
  }
  return null
}

function buildFirestoreDocUrl(cfg: CloudSyncConfig, docId: string): string {
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId.trim())}/databases/(default)/documents/moneysave_vaults/${encodeURIComponent(docId)}`
  if (cfg.apiKey?.trim()) {
    return `${base}?key=${encodeURIComponent(cfg.apiKey.trim())}`
  }
  return base
}

// ================= KÉT BẢO MẬT THEO TÀI KHOẢN (v2.10 – S3) =================
// Đường dẫn mới: `moneysave_users/{uid}` = { vault: EncryptedVaultPayload, meta: { updatedAt, deviceId } }
// Rule Firebase: chỉ `auth.uid === $uid` được đọc/ghi (gửi kèm idToken qua `?auth=`).
// An toàn chuyển đổi:
// - Nếu rule mới CHƯA được bật (401/403) → tiếp tục dùng két cũ `moneysave_vaults/{docId}` như trước.
// - Lần đầu két mới trống → SAO CHÉP nguyên két cũ (đã mã hoá) sang. Két cũ KHÔNG bị xoá.
// - `meta` nhỏ (~80 byte) giúp kiểm tra định kỳ không phải tải cả két (§3.1).

export interface VaultMeta {
  updatedAt: number
  deviceId: string
}

type AccountMode = 'secure' | 'legacy'
let accountModeCache: { uid: string; mode: AccountMode; at: number } | null = null
const LEGACY_RECHECK_MS = 10 * 60 * 1000

function accountUidFor(cfg: CloudSyncConfig): string | null {
  const u = getAuthUser()
  return u && cfg.syncId === `usr_${u.uid}` ? u.uid : null
}

async function secureUrl(uid: string, sub = ''): Promise<string | null> {
  const base = (DEFAULT_FIREBASE_CONFIG.databaseURL || '').trim().replace(/\/$/, '')
  if (!base) return null
  const token = await refreshTokenIfNeeded()
  if (!token) return null
  return `${base}/moneysave_users/${encodeURIComponent(uid)}${sub}.json?auth=${encodeURIComponent(token)}`
}

async function secureGet<T>(uid: string, sub: string): Promise<{ denied: true } | { denied: false; data: T | null }> {
  const url = await secureUrl(uid, sub)
  if (!url) return { denied: true }
  const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } })
  if (res.status === 401 || res.status === 403) return { denied: true }
  if (!res.ok) throw new Error(`Realtime Database lỗi (${res.status})`)
  return { denied: false, data: (await res.json()) as T | null }
}

async function secureWrite(uid: string, payload: EncryptedVaultPayload): Promise<void> {
  const url = await secureUrl(uid)
  if (!url) throw new Error('Chưa đăng nhập hoặc thiếu cấu hình Realtime Database.')
  // PATCH nhiều nhánh cùng lúc = ghi nguyên tử (vault + meta luôn khớp nhau)
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vault: payload, meta: { updatedAt: payload.updatedAt, deviceId: payload.deviceId } }),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Không thể đẩy lên két bảo mật (${res.status}): ${errText.slice(0, 160) || res.statusText}`)
  }
}

/**
 * Mốc sao lưu Google Drive dùng chung giữa các thiết bị cùng tài khoản: `moneysave_users/{uid}/driveBackupAt` (chỉ 1 số).
 * Nằm cạnh `vault`/`meta`, không đụng tới két. Lỗi/chưa đăng nhập → bỏ qua, chỉ dùng mốc trên máy.
 */
export async function fetchSharedDriveBackupAt(): Promise<number | null> {
  try {
    const uid = getAuthUser()?.uid
    if (!uid) return null
    const r = await secureGet<number>(uid, '/driveBackupAt')
    return !r.denied && typeof r.data === 'number' ? r.data : null
  } catch {
    return null
  }
}
export async function shareDriveBackupAt(at: number): Promise<void> {
  try {
    const uid = getAuthUser()?.uid
    const url = uid && (await secureUrl(uid, '/driveBackupAt'))
    if (url) await fetch(url, { method: 'PUT', body: JSON.stringify(at) })
  } catch {
    /* thiết bị khác chỉ bị nhắc thừa, không mất dữ liệu */
  }
}

/** Xác định két đang dùng cho tài khoản; tự sao chép két cũ sang két bảo mật lần đầu. */
async function resolveAccountMode(cfg: CloudSyncConfig, uid: string): Promise<AccountMode> {
  const c = accountModeCache
  if (c && c.uid === uid && (c.mode === 'secure' || Date.now() - c.at < LEGACY_RECHECK_MS)) return c.mode
  const r = await secureGet<VaultMeta>(uid, '/meta')
  const SECURE_SEEN_KEY = 'moneysave_secure_vault_uid_v1'
  if (r.denied) {
    // Máy này từng dùng két bảo mật → bị từ chối là do phiên đăng nhập/mạng, KHÔNG quay về két cũ (tránh 2 két lệch nhau)
    if (typeof localStorage !== 'undefined' && localStorage.getItem(SECURE_SEEN_KEY) === uid) {
      throw new Error('Két bảo mật từ chối truy cập – vui lòng đăng nhập lại.')
    }
    accountModeCache = { uid, mode: 'legacy', at: Date.now() }
    return 'legacy'
  }
  if (typeof localStorage !== 'undefined') localStorage.setItem(SECURE_SEEN_KEY, uid)
  if (!r.data) {
    // Két cũ có thể đã bị khoá (giai đoạn 2, 09 §6.3) → coi như không có gì để sao chép
    const legacy = await fetchLegacyVault(cfg).catch(() => null)
    if (legacy) await secureWrite(uid, legacy) // sao chép nguyên văn bản mã hoá, không giải mã/không xoá két cũ
  }
  accountModeCache = { uid, mode: 'secure', at: Date.now() }
  return 'secure'
}

/** Chỉ dùng cho kiểm thử / chẩn đoán. */
export function getAccountVaultMode(): AccountMode | null {
  return accountModeCache?.mode ?? null
}
export function resetAccountVaultModeCache() {
  accountModeCache = null
}

/**
 * Đọc metadata bản trên Cloud (nhẹ). Két bảo mật: chỉ tải `meta`; két cũ: buộc tải cả két (kèm `vault`).
 */
export async function fetchRemoteMeta(
  cfg: CloudSyncConfig,
  opts: { checkLegacyNewer?: boolean } = {},
): Promise<(VaultMeta & { vault?: EncryptedVaultPayload }) | null> {
  const uid = accountUidFor(cfg)
  if (uid && (await resolveAccountMode(cfg, uid)) === 'secure') {
    const r = await secureGet<VaultMeta>(uid, '/meta')
    if (r.denied) {
      accountModeCache = null
      throw new Error('Két bảo mật từ chối truy cập – thử lại sau.')
    }
    // Giai đoạn chuyển tiếp: thiết bị còn chạy bản cũ có thể vừa ghi vào két cũ → lấy bản mới hơn
    if (opts.checkLegacyNewer) {
      const legacy = await fetchLegacyVault(cfg).catch(() => null)
      if (legacy && legacy.updatedAt > (r.data?.updatedAt ?? 0)) {
        await secureWrite(uid, legacy)
        return { updatedAt: legacy.updatedAt, deviceId: legacy.deviceId, vault: legacy }
      }
    }
    return r.data ? { updatedAt: Number(r.data.updatedAt) || 0, deviceId: String(r.data.deviceId ?? '') } : null
  }
  const v = await fetchLegacyVault(cfg)
  return v ? { updatedAt: v.updatedAt, deviceId: v.deviceId, vault: v } : null
}

/**
 * Đọc gói dữ liệu mã hóa từ Cloud (két bảo mật theo tài khoản nếu đã bật, ngược lại két cũ)
 */
export async function fetchRemoteVault(cfg: CloudSyncConfig): Promise<EncryptedVaultPayload | null> {
  const uid = accountUidFor(cfg)
  if (uid && (await resolveAccountMode(cfg, uid)) === 'secure') {
    const r = await secureGet<EncryptedVaultPayload>(uid, '/vault')
    if (r.denied) {
      accountModeCache = null
      throw new Error('Két bảo mật từ chối truy cập – thử lại sau.')
    }
    return r.data && r.data.ciphertext ? r.data : null
  }
  return fetchLegacyVault(cfg)
}

/**
 * Két cũ (tự động nhận diện Realtime Database hoặc Firestore)
 */
async function fetchLegacyVault(cfg: CloudSyncConfig): Promise<EncryptedVaultPayload | null> {
  const docId = await deriveVaultDocId(cfg.syncId, cfg.passphrase)
  const rtdbUrl = getEffectiveRtdbUrl(cfg)

  if (rtdbUrl) {
    // Kết nối Firebase Realtime Database
    const url = `${rtdbUrl}/moneysave_vaults/${encodeURIComponent(docId)}.json`
    const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } })
    if (res.status === 404) return null
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Realtime Database lỗi (${res.status}): ${errText.slice(0, 140) || res.statusText}`)
    }
    const data = await res.json()
    if (!data || !data.ciphertext) return null
    return data as EncryptedVaultPayload
  }

  // Kết nối Cloud Firestore REST API
  const url = buildFirestoreDocUrl(cfg, docId)
  const res = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' } })
  if (res.status === 404) return null
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Firestore lỗi (${res.status}): ${errText.slice(0, 140) || res.statusText}`)
  }
  const doc = await res.json()
  const f = doc?.fields
  if (!f?.ciphertext?.stringValue) return null
  return {
    v: 1,
    alg: 'AES-GCM-256/PBKDF2-SHA256',
    salt: String(f.salt?.stringValue ?? ''),
    iv: String(f.iv?.stringValue ?? ''),
    ciphertext: String(f.ciphertext?.stringValue ?? ''),
    updatedAt: Number(f.updatedAt?.integerValue ?? 0),
    deviceId: String(f.deviceId?.stringValue ?? ''),
    checksum: String(f.checksum?.stringValue ?? ''),
  }
}

/**
 * Ghi gói dữ liệu đã mã hóa AES-256 lên Cloud (tự động nhận diện Realtime Database hoặc Firestore)
 */
export async function pushEncryptedVaultToRemote(
  cfg: CloudSyncConfig,
  payload: EncryptedVaultPayload,
): Promise<void> {
  const uid = accountUidFor(cfg)
  if (uid && (await resolveAccountMode(cfg, uid)) === 'secure') {
    await secureWrite(uid, payload)
    return
  }
  const docId = await deriveVaultDocId(cfg.syncId, cfg.passphrase)
  const rtdbUrl = getEffectiveRtdbUrl(cfg)

  if (rtdbUrl) {
    // Ghi lên Firebase Realtime Database REST API (PUT ghi đè node két sắt ẩn danh)
    const url = `${rtdbUrl}/moneysave_vaults/${encodeURIComponent(docId)}.json`
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const errText = await res.text().catch(() => '')
      throw new Error(`Không thể đẩy lên Realtime Database (${res.status}): ${errText.slice(0, 160) || res.statusText}`)
    }
    return
  }

  // Ghi lên Cloud Firestore REST API
  const url = buildFirestoreDocUrl(cfg, docId)
  const body = {
    fields: {
      v: { integerValue: String(payload.v) },
      alg: { stringValue: payload.alg },
      salt: { stringValue: payload.salt },
      iv: { stringValue: payload.iv },
      ciphertext: { stringValue: payload.ciphertext },
      updatedAt: { integerValue: String(payload.updatedAt) },
      deviceId: { stringValue: payload.deviceId },
      checksum: { stringValue: payload.checksum },
    },
  }
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Không thể đẩy lên Firestore (${res.status}): ${errText.slice(0, 160) || res.statusText}`)
  }
}

// ================= QUẢN LÝ TRẠNG THÁI & ĐỒNG BỘ REALTIME TỰ ĐỘNG =================

let syncState: SyncStateSnapshot = {
  status: 'idle',
  lastSyncedAt: getLastSyncedAt(),
  lastError: null,
  remoteUpdatedAt: null,
}

const listeners = new Set<(s: SyncStateSnapshot) => void>()

function notifySyncListeners() {
  const snap = { ...syncState }
  listeners.forEach(fn => fn(snap))
}

export function subscribeSyncState(fn: (s: SyncStateSnapshot) => void): () => void {
  listeners.add(fn)
  fn({ ...syncState })
  return () => listeners.delete(fn)
}

let isApplyingRemoteImport = false
let pushDebounceTimer: ReturnType<typeof setTimeout> | null = null

/**
 * Đẩy dữ liệu hiện tại của máy lên Cloud (Mã hóa E2EE trước khi gửi). GHI ĐÈ không hỏi: đồng bộ thường phải đi qua `syncNowSmart`.
 * `remoteAt`: mốc của bản đang có trên Cloud; bản mới luôn mang mốc lớn hơn để máy khác nhận ra.
 */
export async function pushLocalToCloud(customCfg?: CloudSyncConfig, remoteAt = 0): Promise<EncryptedVaultPayload> {
  const cfg = customCfg ?? getActiveCloudSyncConfig()
  if (!cfg.projectId || !cfg.syncId || !cfg.passphrase) {
    throw new Error('Vui lòng nhập đầy đủ thông tin hoặc đăng nhập tài khoản.')
  }
  syncState = { ...syncState, status: 'syncing', lastError: null }
  notifySyncListeners()
  try {
    // Lấy mốc TRƯỚC khi xuất: khoản ghi trong lúc tải lên sẽ mới hơn mốc → lượt sau đẩy tiếp
    const now = Math.max(Date.now(), (getLastSyncedAt() ?? 0) + 1, getLocalMutatedAt(), remoteAt + 1)
    const json = await exportAll(db)
    const payload = await encryptVault(json, cfg.passphrase, getDeviceId(), now)
    await pushEncryptedVaultToRemote(cfg, payload)
    setLastSyncedAt(now, cfg.syncId)
    syncState = {
      status: 'synced',
      lastSyncedAt: now,
      lastError: null,
      remoteUpdatedAt: now,
    }
    notifySyncListeners()
    return payload
  } catch (e) {
    const msg = (e as Error).message
    syncState = { ...syncState, status: 'error', lastError: msg }
    notifySyncListeners()
    throw e
  }
}

/**
 * Tải dữ liệu từ Cloud về máy này và giải mã E2EE
 */
export async function pullCloudToLocal(customCfg?: CloudSyncConfig): Promise<boolean> {
  const cfg = customCfg ?? getActiveCloudSyncConfig()
  if (!cfg.projectId || !cfg.syncId || !cfg.passphrase) {
    throw new Error('Vui lòng nhập đầy đủ thông tin hoặc đăng nhập tài khoản.')
  }
  syncState = { ...syncState, status: 'syncing', lastError: null }
  notifySyncListeners()
  try {
    await refreshTokenIfNeeded()
    const remote = await fetchRemoteVault(cfg)
    if (!remote) {
      syncState = { ...syncState, status: 'idle', lastError: null }
      notifySyncListeners()
      return false
    }
    const decryptedJson = await decryptVault(remote, cfg.passphrase)
    isApplyingRemoteImport = true
    try {
      await importAll(decryptedJson, db, { source: 'sync' })
    } finally {
      setTimeout(() => {
        isApplyingRemoteImport = false
      }, 400)
    }
    setLastSyncedAt(remote.updatedAt, cfg.syncId)
    syncState = {
      status: 'synced',
      lastSyncedAt: remote.updatedAt,
      lastError: null,
      remoteUpdatedAt: remote.updatedAt,
    }
    notifySyncListeners()
    return true
  } catch (e) {
    const msg = (e as Error).message
    syncState = { ...syncState, status: 'error', lastError: msg }
    notifySyncListeners()
    throw e
  }
}

/**
 * Đồng bộ 2 chiều thông minh (Smart Realtime Sync):
 * - Nếu trên Cloud chưa có bản ghi nào -> tự động đẩy dữ liệu máy hiện tại lên Cloud.
 * - Chỉ Cloud có thay đổi (do thiết bị khác vừa cập nhật) -> tự động tải về và giải mã.
 * - Chỉ máy này có thay đổi -> tự động mã hóa và đẩy lên Cloud.
 * - Cả hai cùng thay đổi -> hỏi người dùng giữ bản nào, cất bản kia vào "Bản sao an toàn". Không bao giờ tự bỏ bên nào.
 * - Hỗ trợ cờ silent: khi chạy ngầm định kỳ (polling) hoặc chuyển tab, kiểm tra im lặng không gây giật / nháy lại toàn bộ giao diện nếu không có thay đổi.
 */
export type SyncResult = 'pushed' | 'pulled' | 'noop' | 'conflict' | 'error'
let syncInFlight: Promise<SyncResult> | null = null

/** Quyết định một lượt đồng bộ (hàm thuần). Lần đầu máy này đồng bộ mà đã có giao dịch riêng thì coi như "có thay đổi". */
export function decideSync(
  remote: VaultMeta | null,
  local: { lastSync: number; localMut: number; deviceId: string; hasData: boolean },
): 'push' | 'pull' | 'conflict' | 'noop' {
  if (!remote) return 'push'
  const remoteChanged = remote.updatedAt > local.lastSync && (local.lastSync === 0 || remote.deviceId !== local.deviceId)
  const localChanged = local.lastSync === 0 ? local.hasData : local.localMut > local.lastSync
  if (remoteChanged) return localChanged ? 'conflict' : 'pull'
  return localChanged ? 'push' : 'noop'
}

/** Giao dịch có trong `a` mà `b` không có (so nội dung, không so id vì hai máy tự đánh số trùng nhau). */
export function txsOnlyIn(a: Tx[], b: Tx[]): Tx[] {
  const key = (t: Tx) => JSON.stringify([t.date, t.type, t.amount, t.fundId, t.toFundId ?? null, t.categoryId ?? null, t.note])
  const left = new Map<string, number>()
  for (const t of b) left.set(key(t), (left.get(key(t)) ?? 0) + 1)
  return a.filter(t => {
    const n = left.get(key(t)) ?? 0
    if (n > 0) left.set(key(t), n - 1)
    return n === 0
  })
}

export interface SyncConflictInfo {
  remoteUpdatedAt: number
  onlyLocal: Tx[]
  onlyRemote: Tx[]
}
type ConflictResolver = (info: SyncConflictInfo) => Promise<'local' | 'remote' | null>
let askConflict: ConflictResolver | null = null
let conflictDismissed = false // đã đóng hộp hỏi → không hỏi lại tới khi bấm "Đồng bộ ngay" hoặc mở lại app
const CONFLICT_PAUSED = 'Máy này và Cloud cùng có thay đổi. Vào Cài đặt, bấm Đồng bộ ngay để chọn bản giữ lại.'

/** Chạy một lượt đồng bộ; nếu đang có lượt khác chạy (focus + visibility + polling cùng lúc) thì dùng chung lượt đó. */
export function syncNowSmart(silent = false, askAgain = false): Promise<SyncResult> {
  if (askAgain) conflictDismissed = false
  if (syncInFlight) return syncInFlight
  syncInFlight = syncNowSmartInner(silent).finally(() => {
    syncInFlight = null
  })
  return syncInFlight
}

async function syncNowSmartInner(silent: boolean): Promise<SyncResult> {
  const cfg = getActiveCloudSyncConfig()
  if (!cfg.enabled || !cfg.projectId || !cfg.syncId || !cfg.passphrase) return 'noop'
  if (syncState.status === 'syncing') return 'noop'

  if (!silent) {
    syncState = { ...syncState, status: 'syncing', lastError: null }
    notifySyncListeners()
  }

  try {
    await refreshTokenIfNeeded()
    // Kiểm tra nhẹ bằng meta; chỉ tải cả két khi thực sự cần kéo về
    const meta = await fetchRemoteMeta(cfg, { checkLegacyNewer: !silent })
    const lastSync = lastSyncWith(cfg.syncId)
    const localMut = getLocalMutatedAt()
    let decision = decideSync(meta, { lastSync, localMut, deviceId: getDeviceId(), hasData: (await db.txs.count()) > 0 })

    if (meta && (decision === 'pull' || decision === 'conflict')) {
      if (decision === 'conflict' && (conflictDismissed || !askConflict)) return pauseForConflict()
      const remote = meta.vault ?? (await fetchRemoteVault(cfg))
      if (!remote) throw new Error('Không đọc được két dữ liệu trên Cloud.')
      const remoteJson = await decryptVault(remote, cfg.passphrase)

      if (decision === 'conflict') {
        const localJson = await exportAll(db)
        const localTxs = JSON.parse(localJson).txs as Tx[]
        const remoteTxs = JSON.parse(remoteJson).txs as Tx[]
        const choice = await askConflict!({
          remoteUpdatedAt: remote.updatedAt,
          onlyLocal: txsOnlyIn(localTxs, remoteTxs),
          onlyRemote: txsOnlyIn(remoteTxs, localTxs),
        })
        if (!choice) {
          conflictDismissed = true
          return pauseForConflict()
        }
        // Trong lúc chờ người dùng chọn, máy kia có thể vừa đẩy thêm → không thay, lượt sau hỏi lại theo bản mới
        if ((await fetchRemoteMeta(cfg))?.updatedAt !== remote.updatedAt) throw new Error('Cloud vừa có thay đổi mới, vui lòng đồng bộ lại.')
        // Cất bản sắp bị thay trước; cất không được thì không thay
        const saved =
          choice === 'remote'
            ? await saveSafetySnapshot(localJson, 'Bản máy này, trước khi dùng bản Cloud')
            : await saveSafetySnapshot(remoteJson, 'Bản trên Cloud, trước khi bị bản máy này thay')
        if (!saved) throw new Error('Chưa cất được bản sao an toàn nên chưa thay dữ liệu.')
        decision = choice === 'remote' ? 'pull' : 'push'
      }

      if (decision === 'pull') {
        // Vừa có khoản ghi trong lúc tải về → không ghi đè, lượt sau sẽ xét lại
        if (getLocalMutatedAt() !== localMut) throw new Error('Máy này vừa có thay đổi, đang đồng bộ lại.')
        isApplyingRemoteImport = true
        try {
          await importAll(remoteJson, db, { source: 'sync' })
        } finally {
          setTimeout(() => {
            isApplyingRemoteImport = false
          }, 400)
        }
        setLastSyncedAt(remote.updatedAt, cfg.syncId)
        setLocalMutatedAt(Math.min(localMut, remote.updatedAt)) // máy đã khớp Cloud, không còn gì chờ đẩy
        syncState = {
          status: 'synced',
          lastSyncedAt: remote.updatedAt,
          lastError: null,
          remoteUpdatedAt: remote.updatedAt,
        }
        notifySyncListeners()
        return 'pulled'
      }
    }

    // shortcut: kiểm tra rồi mới ghi, hai máy đẩy lệch nhau dưới ~1 giây vẫn có thể đè; cần ghi có điều kiện (ETag) nếu gặp thật
    if (decision === 'push') {
      await pushLocalToCloud(cfg, meta?.updatedAt)
      return 'pushed'
    }

    // Nếu chạy ngầm (silent) và không có dữ liệu mới, giữ nguyên trạng thái không kích hoạt re-render toàn app
    if (!silent) {
      syncState = {
        status: 'synced',
        lastSyncedAt: lastSync || (meta?.updatedAt ?? null),
        lastError: null,
        remoteUpdatedAt: meta?.updatedAt ?? null,
      }
      notifySyncListeners()
    }
    return 'noop'
  } catch (e) {
    const msg = (e as Error).message
    if (!silent) {
      syncState = { ...syncState, status: 'error', lastError: msg }
      notifySyncListeners()
    }
    return 'error'
  }
}

/** Chưa chọn bản nào: không đẩy, không kéo; báo để người dùng biết máy này đang tạm ngưng đồng bộ. */
function pauseForConflict(): SyncResult {
  if (syncState.lastError !== CONFLICT_PAUSED) {
    syncState = { ...syncState, status: 'error', lastError: CONFLICT_PAUSED }
    notifySyncListeners()
  }
  return 'conflict'
}

let realtimeStarted = false

/**
 * Khởi chạy bộ lắng nghe thay đổi IndexedDB cục bộ (Auto-Push sau 1.5s)
 * và bộ lắng nghe Cloud định kỳ / khi chuyển qua lại giữa Điện thoại & Máy tính (Auto-Pull)
 */
export function startRealtimeCloudSyncEngine(resolveConflict: ConflictResolver) {
  askConflict = resolveConflict
  if (realtimeStarted || typeof window === 'undefined') return
  realtimeStarted = true

  const scheduleAutoPush = () => {
    if (isApplyingRemoteImport) return
    markLocalMutated()
    const cfg = getActiveCloudSyncConfig()
    if (!cfg.enabled || !cfg.projectId || !cfg.syncId || !cfg.passphrase) return
    if (pushDebounceTimer) clearTimeout(pushDebounceTimer)
    pushDebounceTimer = setTimeout(async () => {
      await syncInFlight // lượt đang chạy có thể đã xuất dữ liệu trước khoản vừa ghi → chờ xong rồi chạy lượt mới
      syncNowSmart().catch(() => {})
    }, 1500)
  }

  // Lắng nghe thay đổi tài khoản đăng nhập (Login / Logout)
  subscribeAuth(user => {
    if (user) {
      setTimeout(() => {
        syncNowSmart().catch(() => {})
      }, 300)
    } else {
      syncState = { ...syncState, status: 'idle', lastError: null }
      notifySyncListeners()
    }
  })

  // Lắng nghe mọi thao tác Thêm / Sửa / Xoá trên tất cả các bảng của Dexie
  const tables = [db.funds, db.categories, db.txs, db.budgets, db.recurrings, db.savingsGoals]
  for (const tbl of tables) {
    tbl.hook('creating', () => scheduleAutoPush())
    tbl.hook('updating', () => scheduleAutoPush())
    tbl.hook('deleting', () => scheduleAutoPush())
  }

  // Đồng bộ ngay khi mở app
  setTimeout(() => {
    syncNowSmart().catch(() => {})
  }, 1200)

  // Tự động kiểm tra im lặng khi người dùng mở lại tab / mở điện thoại lên hoặc có mạng trở lại
  window.addEventListener('focus', () => {
    syncNowSmart(true).catch(() => {})
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      syncNowSmart(true).catch(() => {})
    }
  })
  window.addEventListener('online', () => {
    syncNowSmart(false).catch(() => {})
  })

  // Polling nhẹ mỗi 30 giây khi đang mở ứng dụng để nhận cập nhật Realtime từ thiết bị khác (chạy ngầm hoàn toàn im lặng)
  setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      syncNowSmart(true).catch(() => {})
    }
  }, 30_000)
}
