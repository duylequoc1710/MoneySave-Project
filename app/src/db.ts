import Dexie, { type Table } from 'dexie'
import { addDays, addMonths, addWeeks, addYears, format, getDaysInMonth, parseISO, setDate } from 'date-fns'
import { saveSafetySnapshot } from './safetyBackup.ts'

export type TxType = 'expense' | 'income' | 'transfer'
export type FundKind = 'cash' | 'credit'
export type RecFrequency = 'monthly' | 'weekly' | 'daily' | 'yearly'

export interface Fund {
  id?: number
  name: string
  icon: string
  color: string
  initialBalance: number
  archived?: boolean
  excludeFromTotal?: boolean // Không tính vào tổng
  notifyOnTx?: boolean // Bật thông báo khi có giao dịch mới
  kind?: FundKind // 'cash' | 'credit'
  creditLimit?: number
  statementDay?: number // 1..31
  dueDay?: number // 1..31
}

export interface Category {
  id?: number
  name: string
  type: 'expense' | 'income'
  icon: string
  color: string
  fundId?: number | null
  parentId?: number | null
}

export type InstallmentTermMonths = 3 | 6 | 12 | 24
export type SavingsActionType = 'allocate' | 'withdraw'

export interface InstallmentInfo {
  termMonths: InstallmentTermMonths // 3 | 6 | 12 | 24 tháng
  startDate: string // YYYY-MM-DD (ngày bắt đầu chuyển đổi trả góp)
  firstStatementDate: string // YYYY-MM-DD (ngày chốt sao kê kỳ đầu tiên thanh toán)
  conversionFeePct?: number // Phí chuyển đổi (%) nếu có
  monthlyAmount: number // Số tiền trả góp mỗi kỳ sao kê (VND)
  totalAmountWithFee: number // Tổng số tiền phải trả sau phí (VND)
  paidCyclesManual?: number | null // Số kỳ đã thanh toán (nếu người dùng xác nhận/điều chỉnh thủ công)
}

export interface Tx {
  id?: number
  type: TxType
  amount: number
  date: string // YYYY-MM-DD
  fundId: number
  toFundId?: number | null
  categoryId?: number | null
  note: string
  createdAt: number
  recurringId?: number | null
  excludeFromReport?: boolean // Không tính vào báo cáo
  installment?: InstallmentInfo | null // Thông tin chuyển đổi trả góp thẻ tín dụng
  savingsGoalId?: number | null // ID mục tiêu tiết kiệm liên kết
  savingsGoalName?: string | null // Tên mục tiêu tiết kiệm
  savingsGoalIcon?: string | null // Biểu tượng mục tiêu tiết kiệm
  savingsAction?: SavingsActionType | null // 'allocate' (Ví Tiết Kiệm -> Mục tiêu) | 'withdraw' (Mục tiêu -> Ví Tiết Kiệm)
  savingsLogId?: string | null // ID log phân bổ trong goal.history để đồng bộ hai chiều
}

export interface Budget {
  id?: number
  categoryId: number
  limit: number
  repeatNextMonth?: boolean // Tự động lặp lại cho tháng tiếp theo (mặc định true)
  month?: string // YYYY-MM (tháng áp dụng khi không lặp lại)
}

export interface RecurringTx {
  id?: number
  name: string
  type: TxType
  amount: number
  fundId: number
  toFundId?: number | null
  categoryId?: number | null
  note: string
  frequency: RecFrequency
  dayOfMonth?: number // 1..31 (dùng cho monthly)
  startDate: string // YYYY-MM-DD
  lastGeneratedDate?: string | null // YYYY-MM-DD
  active: boolean
}

export interface SavingsAllocationLog {
  id: string
  date: string // YYYY-MM-DD
  amount: number // Dương: phân bổ thêm vào kế hoạch; Âm: rút bớt khỏi kế hoạch
  fromFundId?: number | null // ID quỹ nguồn nếu trích chuyển trực tiếp vào Quỹ Tiết Kiệm
  note?: string
}

export interface SavingsGoal {
  id?: number
  name: string // Ví dụ: "Du lịch", "Mua sắm", "Khóa học"...
  icon: string
  color: string
  targetAmount: number // Số tiền mục tiêu (VND)
  allocatedAmount: number // Số tiền đã phân bổ vào kế hoạch từ Quỹ Tiết Kiệm (VND)
  savingsFundId?: number | null // ID của ví Quỹ Tiết Kiệm liên kết
  startDate: string // YYYY-MM-DD (ngày bắt đầu kế hoạch)
  targetDate: string // YYYY-MM-DD (hạn hoàn thành kế hoạch)
  note?: string
  history?: SavingsAllocationLog[]
  createdAt: number
}

class MoneyDB extends Dexie {
  funds!: Table<Fund, number>
  categories!: Table<Category, number>
  txs!: Table<Tx, number>
  budgets!: Table<Budget, number>
  recurrings!: Table<RecurringTx, number>
  savingsGoals!: Table<SavingsGoal, number>

  constructor() {
    super('moneygo')
    this.version(1).stores({
      funds: '++id',
      categories: '++id, type, fundId',
      txs: '++id, date, type, fundId, categoryId',
      budgets: '++id, categoryId',
    })
    this.version(2).stores({
      funds: '++id, kind',
      categories: '++id, type, fundId',
      txs: '++id, date, type, fundId, categoryId, recurringId',
      budgets: '++id, categoryId',
      recurrings: '++id, active, frequency, fundId, categoryId',
    })
    this.version(3).stores({
      funds: '++id, kind',
      categories: '++id, type, fundId, parentId',
      txs: '++id, date, type, fundId, categoryId, recurringId',
      budgets: '++id, categoryId',
      recurrings: '++id, active, frequency, fundId, categoryId',
    })
    this.version(4).stores({
      funds: '++id, kind',
      categories: '++id, type, fundId, parentId',
      txs: '++id, date, type, fundId, categoryId, recurringId',
      budgets: '++id, categoryId',
      recurrings: '++id, active, frequency, fundId, categoryId',
      savingsGoals: '++id, savingsFundId, targetDate',
    })
  }
}
export const db = new MoneyDB()

const EXP: [string, string, string][] = [
  ['Ăn uống', '🍜', '#f97316'],
  ['Di chuyển', '🚗', '#eab308'],
  ['Nhà cửa', '🏠', '#8b5cf6'],
  ['Mua sắm', '🛍️', '#ec4899'],
  ['Giải trí', '🎬', '#06b6d4'],
  ['Sức khoẻ', '💊', '#ef4444'],
  ['Pet', '🐱', '#f59e0b'],
  ['Du lịch', '✈️', '#3b82f6'],
  ['Hoá đơn', '🧾', '#64748b'],
  ['Cá nhân 25%', '👤', '#ef4444'],
  ['Thiết Yếu 50%', '🏡', '#eab308'],
  ['Khác', '📦', '#94a3b8'],
]
const INC: [string, string, string][] = [
  ['Lương', '💼', '#10b981'],
  ['Thưởng', '🎁', '#22c55e'],
  ['Thu nhập khác', '💰', '#14b8a6'],
]

export async function seedIfEmpty() {
  if ((await db.funds.count()) > 0) return
  await db.funds.bulkAdd([
    { name: 'Quỹ Chính', icon: '👛', color: '#f97316', initialBalance: 0, kind: 'cash' },
    { name: 'Ngân hàng', icon: '🏦', color: '#3b82f6', initialBalance: 0, kind: 'cash' },
  ])
  await db.categories.bulkAdd([
    ...EXP.map(([name, icon, color]) => ({ name, icon, color, type: 'expense' as const })),
    ...INC.map(([name, icon, color]) => ({ name, icon, color, type: 'income' as const })),
  ])
}

/**
 * Tính các ngày phát sinh của một giao dịch định kỳ trong khoảng [ startDate / sau lastGeneratedDate .. todayYmd ]
 */
export function computeDueDates(rec: RecurringTx, todayYmd: string, isFundArchived = false): string[] {
  if (!rec.active || isFundArchived || rec.startDate > todayYmd) return []
  const dates: string[] = []
  const start = parseISO(rec.startDate)

  if (rec.frequency === 'monthly') {
    // So theo tháng: tháng đã ghi rồi thì đổi "Vào ngày" cũng không ghi thêm lần nữa
    const targetDay = rec.dayOfMonth ?? start.getDate()
    let cursor = new Date(start.getFullYear(), start.getMonth(), 1)
    const end = parseISO(todayYmd)
    let safety = 0
    while (cursor <= end && safety++ < 240) {
      const maxD = getDaysInMonth(cursor)
      const occurrence = setDate(cursor, Math.min(Math.max(1, targetDay), maxD))
      const dStr = format(occurrence, 'yyyy-MM-dd')
      if (dStr >= rec.startDate && dStr <= todayYmd && (!rec.lastGeneratedDate || dStr.slice(0, 7) > rec.lastGeneratedDate.slice(0, 7))) {
        dates.push(dStr)
      }
      cursor = addMonths(cursor, 1)
    }
  } else {
    let cursor = start
    const end = parseISO(todayYmd)
    let safety = 0
    while (cursor <= end && safety++ < 1000) {
      const dStr = format(cursor, 'yyyy-MM-dd')
      if (dStr >= rec.startDate && dStr <= todayYmd && (!rec.lastGeneratedDate || dStr > rec.lastGeneratedDate)) {
        dates.push(dStr)
      }
      cursor =
        rec.frequency === 'daily'
          ? addDays(cursor, 1)
          : rec.frequency === 'weekly'
            ? addWeeks(cursor, 1)
            : addYears(cursor, 1)
    }
  }
  return dates
}

/** Kỳ mà "Ghi ngay" ghi thay: lần đến hạn gần nhất từ hôm nay trở đi mà chưa ghi. */
export function dueDateForEarlyEntry(rec: RecurringTx, todayYmd: string): string {
  const horizon = format(addDays(addYears(parseISO(todayYmd), 1), 1), 'yyyy-MM-dd')
  return computeDueDates({ ...rec, active: true }, horizon).find(d => d >= todayYmd) ?? todayYmd
}

/** Các lần phát sinh định kỳ sau hôm nay đến `untilYmd` mà sổ chưa ghi. Chỉ để tính trước, không lưu vào DB. */
export function upcomingRecurringTxs(recs: RecurringTx[], funds: Fund[], txs: Tx[], todayYmd: string, untilYmd: string): Tx[] {
  const archived = new Set(funds.filter(f => f.archived).map(f => f.id!))
  const recorded = new Set(txs.filter(t => t.recurringId != null).map(t => `${t.recurringId}|${t.date}`))
  return recs.flatMap(r =>
    computeDueDates(r, untilYmd, archived.has(r.fundId) || (r.toFundId != null && archived.has(r.toFundId)))
      .filter(date => date > todayYmd && !recorded.has(`${r.id}|${date}`))
      .map(date => ({ type: r.type, amount: r.amount, date, fundId: r.fundId, toFundId: r.toFundId, note: r.name, createdAt: 0 })),
  )
}

/**
 * Tính ngày phát sinh tiếp theo (> lastGeneratedDate hoặc >= startDate) để hiển thị cho người dùng
 */
export function getNextOccurrence(rec: RecurringTx, todayYmd: string): string {
  const ref = rec.lastGeneratedDate && rec.lastGeneratedDate >= rec.startDate ? rec.lastGeneratedDate : null
  const start = parseISO(rec.startDate)
  if (!ref) {
    if (rec.frequency === 'monthly') {
      const targetDay = rec.dayOfMonth ?? start.getDate()
      const maxD = getDaysInMonth(start)
      const first = setDate(start, Math.min(Math.max(1, targetDay), maxD))
      const firstStr = format(first, 'yyyy-MM-dd')
      if (firstStr >= rec.startDate) return firstStr
      const nextM = addMonths(new Date(start.getFullYear(), start.getMonth(), 1), 1)
      return format(setDate(nextM, Math.min(Math.max(1, targetDay), getDaysInMonth(nextM))), 'yyyy-MM-dd')
    }
    return rec.startDate
  }
  const last = parseISO(ref)
  if (rec.frequency === 'monthly') {
    const targetDay = rec.dayOfMonth ?? start.getDate()
    const nextM = addMonths(new Date(last.getFullYear(), last.getMonth(), 1), 1)
    const candidate = format(setDate(nextM, Math.min(Math.max(1, targetDay), getDaysInMonth(nextM))), 'yyyy-MM-dd')
    return candidate >= todayYmd ? candidate : candidate
  }
  const next =
    rec.frequency === 'daily'
      ? addDays(last, 1)
      : rec.frequency === 'weekly'
        ? addWeeks(last, 1)
        : addYears(last, 1)
  return format(next, 'yyyy-MM-dd')
}

/**
 * Tự động kiểm tra và tạo các giao dịch định kỳ đã đến hạn (<= todayYmd)
 */
export async function processRecurringTransactions(todayYmd = format(new Date(), 'yyyy-MM-dd')) {
  const activeList = await db.recurrings.filter(r => r.active).toArray()
  if (activeList.length === 0) return 0

  const allFunds = await db.funds.toArray()
  const archivedFundIds = new Set(allFunds.filter(f => f.archived).map(f => f.id!))

  let createdCount = 0
  await db.transaction('rw', [db.recurrings, db.txs], async () => {
    for (const rec of activeList) {
      if (!rec.id) continue
      const isFrozen =
        archivedFundIds.has(rec.fundId) || (rec.toFundId != null && archivedFundIds.has(rec.toFundId))
      const dueDates = computeDueDates(rec, todayYmd, isFrozen)
      if (dueDates.length === 0) continue

      const existing = await db.txs.where('recurringId').equals(rec.id).toArray()
      const existingDates = new Set(existing.map(t => t.date))

      for (const dStr of dueDates) {
        if (!existingDates.has(dStr)) {
          await db.txs.add({
            type: rec.type,
            amount: rec.amount,
            date: dStr,
            fundId: rec.fundId,
            toFundId: rec.type === 'transfer' ? (rec.toFundId ?? null) : null,
            categoryId: rec.type === 'transfer' ? null : (rec.categoryId ?? null),
            note: rec.note ? `${rec.note} (Định kỳ: ${rec.name})` : `[Định kỳ] ${rec.name}`,
            createdAt: Date.now(),
            recurringId: rec.id,
          })
          createdCount++
        }
      }
      const newest = dueDates[dueDates.length - 1]
      await db.recurrings.update(rec.id, { lastGeneratedDate: newest })
    }
  })
  return createdCount
}

type StoreSubset = Pick<MoneyDB, 'funds' | 'categories' | 'txs' | 'budgets'> & {
  recurrings?: Table<RecurringTx, number>
  savingsGoals?: Table<SavingsGoal, number>
}

export async function exportAll(store: StoreSubset = db) {
  return JSON.stringify(
    {
      app: 'MoneyGo',
      version: 2,
      exportedAt: new Date().toISOString(),
      funds: await store.funds.toArray(),
      categories: await store.categories.toArray(),
      txs: await store.txs.toArray(),
      budgets: await store.budgets.toArray(),
      recurrings: store.recurrings ? await store.recurrings.toArray() : [],
      savingsGoals: store.savingsGoals ? await store.savingsGoals.toArray() : [],
    },
    // JSON gọn (không thụt lề): nhỏ hơn ~30-40% cho file sao lưu, đồng bộ Cloud & bản sao an toàn
  )
}

export interface BackupSummary {
  exportedAt: string | null
  funds: number
  categories: number
  txs: number
  budgets: number
  recurrings: number
  savingsGoals: number
  firstDate: string | null
  lastDate: string | null
}

/** Đọc nhanh thông tin file sao lưu (không ghi gì) để người dùng xem trước khi khôi phục. Ném lỗi nếu file sai định dạng. */
export function describeBackup(json: string): BackupSummary {
  let d: Record<string, unknown>
  try {
    d = JSON.parse(json)
  } catch {
    throw new Error('File không phải bản sao lưu MoneySave / MoneyGo hợp lệ')
  }
  if ((d?.app !== 'MoneyGo' && d?.app !== 'MoneySave') || !Array.isArray(d.funds) || !Array.isArray(d.txs)) {
    throw new Error('File không phải bản sao lưu MoneySave / MoneyGo hợp lệ')
  }
  const len = (v: unknown) => (Array.isArray(v) ? v.length : 0)
  const dates = (d.txs as { date?: unknown }[])
    .map(t => t?.date)
    .filter((x): x is string => typeof x === 'string')
    .sort()
  return {
    exportedAt: typeof d.exportedAt === 'string' ? d.exportedAt : null,
    funds: len(d.funds),
    categories: len(d.categories),
    txs: len(d.txs),
    budgets: len(d.budgets),
    recurrings: len(d.recurrings),
    savingsGoals: len(d.savingsGoals),
    firstDate: dates[0] ?? null,
    lastDate: dates[dates.length - 1] ?? null,
  }
}

export async function importAll(
  json: string,
  store: StoreSubset & Pick<MoneyDB, 'transaction'> = db,
  opts: { source?: 'restore' | 'sync' } = {},
) {
  const d = JSON.parse(json)
  if (
    (d?.app !== 'MoneyGo' && d?.app !== 'MoneySave') ||
    !Array.isArray(d.funds) ||
    !Array.isArray(d.categories) ||
    !Array.isArray(d.txs)
  ) {
    throw new Error('File không phải bản sao lưu MoneySave / MoneyGo hợp lệ')
  }
  const validTxTypes = new Set(['expense', 'income', 'transfer'])
  for (const t of d.txs) {
    if (
      !t ||
      typeof t !== 'object' ||
      !validTxTypes.has(t.type) ||
      typeof t.amount !== 'number' ||
      !Number.isFinite(t.amount) ||
      typeof t.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(t.date)
    ) {
      throw new Error('Dữ liệu giao dịch trong bản sao lưu không hợp lệ')
    }
  }
  // An toàn dữ liệu: tự lưu bản sao dữ liệu hiện tại (CSDL riêng) trước khi bị ghi đè
  if (store === (db as unknown)) {
    if (opts.source === 'sync') await saveSafetySnapshot(await exportAll(db), 'Trước khi đồng bộ Cloud ghi đè', 'sync')
    else await saveSafetySnapshot(await exportAll(db), 'Trước khi khôi phục dữ liệu', 'event')
  }
  const tables = [
    store.funds,
    store.categories,
    store.txs,
    store.budgets,
    ...(store.recurrings ? [store.recurrings] : []),
    ...(store.savingsGoals ? [store.savingsGoals] : []),
  ]
  await store.transaction('rw', tables, async () => {
    await Promise.all([
      store.funds.clear(),
      store.categories.clear(),
      store.txs.clear(),
      store.budgets.clear(),
      store.recurrings ? store.recurrings.clear() : Promise.resolve(),
      store.savingsGoals ? store.savingsGoals.clear() : Promise.resolve(),
    ])
    await store.funds.bulkAdd(d.funds)
    await store.categories.bulkAdd(d.categories)
    await store.txs.bulkAdd(d.txs)
    await store.budgets.bulkAdd(d.budgets ?? [])
    if (store.recurrings && Array.isArray(d.recurrings)) {
      await store.recurrings.bulkAdd(d.recurrings)
    }
    if (store.savingsGoals && Array.isArray(d.savingsGoals)) {
      await store.savingsGoals.bulkAdd(d.savingsGoals)
    }
  })
}

/**
 * Đồng bộ lịch sử phân bổ / rút tiền của các Mục tiêu Tiết kiệm (SavingsGoal.history)
 * vào Sổ giao dịch (db.txs) để đảm bảo mọi biến động phân bổ / rút mục tiêu
 * đều hiển thị đầy đủ trong Sổ giao dịch và Báo cáo giai đoạn.
 */
export async function syncSavingsGoalHistoryToTxs(store: MoneyDB = db): Promise<number> {
  if (!store.savingsGoals) return 0
  const [goals, funds, txs] = await Promise.all([
    store.savingsGoals.toArray(),
    store.funds.toArray(),
    store.txs.toArray(),
  ])
  if (goals.length === 0 || funds.length === 0) return 0

  const defaultSavingsFund =
    funds.find(f => f.kind !== 'credit' && !f.archived && /tiết kiệm|tiet kiem|saving|tích lũy|tich luy/i.test(f.name)) ??
    funds.find(f => f.kind !== 'credit' && !f.archived && f.excludeFromTotal) ??
    funds.find(f => f.kind !== 'credit' && !f.archived) ??
    funds[0]

  const existingLogIds = new Set(txs.map(t => t.savingsLogId).filter(Boolean) as string[])
  let createdCount = 0

  for (const goal of goals) {
    if (!goal.id) continue
    const sFund = funds.find(f => f.id === goal.savingsFundId) ?? defaultSavingsFund
    if (!sFund?.id) continue

    let history = Array.isArray(goal.history) ? [...goal.history] : []
    // Nếu mục tiêu có allocatedAmount > 0 nhưng chưa có log history nào, tạo log khởi tạo
    if (history.length === 0 && goal.allocatedAmount > 0) {
      const initLog: SavingsAllocationLog = {
        id: `init-goal-${goal.id}`,
        date: goal.startDate || format(new Date(goal.createdAt || Date.now()), 'yyyy-MM-dd'),
        amount: goal.allocatedAmount,
        note: `Phân bổ vào mục tiêu "${goal.name}"`,
      }
      history = [initLog]
      await store.savingsGoals.update(goal.id, { history })
    }

    for (let idx = 0; idx < history.length; idx++) {
      const log = history[idx]
      if (!log || !log.amount || log.amount === 0) continue
      const logId = log.id || `goal-${goal.id}-log-${idx}`
      if (existingLogIds.has(logId)) continue

      const action: SavingsActionType = log.amount >= 0 ? 'allocate' : 'withdraw'
      const absAmt = Math.abs(log.amount)
      // Kiểm tra xem đã có tx tương đương chưa
      const alreadyExists = txs.some(
        t =>
          t.savingsGoalId === goal.id &&
          t.savingsAction === action &&
          t.amount === absAmt &&
          t.date === log.date,
      )
      if (alreadyExists) {
        existingLogIds.add(logId)
        continue
      }

      const defaultNote =
        action === 'allocate'
          ? `Phân bổ từ ${sFund.name} → Mục tiêu "${goal.name}"`
          : `Rút từ Mục tiêu "${goal.name}" → ${sFund.name}`

      await store.txs.add({
        type: 'transfer',
        amount: absAmt,
        date: log.date || goal.startDate || format(new Date(), 'yyyy-MM-dd'),
        fundId: sFund.id,
        toFundId: sFund.id,
        categoryId: null,
        note: log.note ? `${defaultNote} (${log.note})` : defaultNote,
        createdAt: (goal.createdAt || Date.now()) + idx + 1,
        excludeFromReport: true,
        savingsGoalId: goal.id,
        savingsGoalName: goal.name,
        savingsGoalIcon: goal.icon,
        savingsAction: action,
        savingsLogId: logId,
      })
      existingLogIds.add(logId)
      createdCount++
    }
  }

  return createdCount
}
