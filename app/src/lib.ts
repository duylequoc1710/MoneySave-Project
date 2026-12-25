import {
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfQuarter,
  endOfWeek,
  format,
  getDaysInMonth,
  parseISO,
  setDate,
  startOfDay,
  startOfMonth,
  startOfQuarter,
  startOfWeek,
} from 'date-fns'
import { vi } from 'date-fns/locale'
import type { Category, Fund, InstallmentInfo, InstallmentTermMonths, SavingsGoal, Tx } from './db'

export type ThemeMode = 'dark' | 'light' | 'system'
const THEME_STORAGE_KEY = 'moneygo_theme'

export function getStoredTheme(): ThemeMode {
  if (typeof localStorage === 'undefined') return 'dark'
  const raw = localStorage.getItem(THEME_STORAGE_KEY)
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw
  return 'dark'
}

export function applyTheme(mode: ThemeMode) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(THEME_STORAGE_KEY, mode)
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', mode)
    // Báo trình duyệt giao diện đang dùng để phần khung ngoài trang (dải điều hướng Android) có thể theo
    document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!.content = mode === 'system' ? 'dark light' : mode
  }
}

export type TimeRangeMode = 'month' | 'today' | 'week' | 'quarter' | 'year' | 'all' | 'custom'

export interface TimeFilter {
  mode: TimeRangeMode
  month: Date
  startDate: string
  endDate: string
}

export interface ResolvedTimeRange {
  from: string
  to: string
  label: string
  isMonthMode: boolean
}

export function resolveTimeRange(filter: TimeFilter, refDate: Date = new Date()): ResolvedTimeRange {
  const today = startOfDay(refDate)
  switch (filter.mode) {
    case 'today': {
      const d = ymd(today)
      return {
        from: d,
        to: d,
        label: `Hôm nay (${format(today, 'dd/MM/yyyy')})`,
        isMonthMode: false,
      }
    }
    case 'week': {
      const s = startOfWeek(today, { weekStartsOn: 1 })
      const e = endOfWeek(today, { weekStartsOn: 1 })
      return {
        from: ymd(s),
        to: ymd(e),
        label: `Tuần này (${format(s, 'dd/MM')} – ${format(e, 'dd/MM/yyyy')})`,
        isMonthMode: false,
      }
    }
    case 'quarter': {
      const s = startOfQuarter(today)
      const e = endOfQuarter(today)
      return {
        from: ymd(s),
        to: ymd(e),
        label: `Quý này (${format(s, 'dd/MM')} – ${format(e, 'dd/MM/yyyy')})`,
        isMonthMode: false,
      }
    }
    case 'year': {
      const y = today.getFullYear()
      return {
        from: `${y}-01-01`,
        to: `${y}-12-31`,
        label: `Năm ${y} (01/01/${y} – 31/12/${y})`,
        isMonthMode: false,
      }
    }
    case 'all': {
      return {
        from: '1970-01-01',
        to: '2099-12-31',
        label: 'Tất cả thời gian',
        isMonthMode: false,
      }
    }
    case 'custom': {
      const rawStart = filter.startDate || ymd(startOfMonth(today))
      const rawEnd = filter.endDate || ymd(today)
      const [from, to] = rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart]
      return {
        from,
        to,
        label: `${format(parseISO(from), 'dd/MM/yyyy')} – ${format(parseISO(to), 'dd/MM/yyyy')}`,
        isMonthMode: false,
      }
    }
    case 'month':
    default: {
      const s = startOfMonth(filter.month)
      const e = endOfMonth(filter.month)
      return {
        from: ymd(s),
        to: ymd(e),
        label: monthLabel(filter.month),
        isMonthMode: true,
      }
    }
  }
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Tạo nội dung file Excel chuẩn SpreadsheetML (.xls) gồm 2 Sheet:
 * 1. Sổ Giao Dịch (đầy đủ cột, kiểu số Number thực sự để cộng trừ trong Excel, tổng kết Thu/Chi)
 * 2. Danh Sách Ví & Số Dư
 */
export function buildExcelXml(funds: Fund[], categories: Category[], txs: Tx[]): string {
  const fMap = new Map(funds.map(f => [f.id!, f.name]))
  const cMap = new Map(categories.map(c => [c.id!, c.name]))
  const sortedTxs = [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)

  const totalIncome = sortedTxs
    .filter(t => t.type === 'income' && !t.excludeFromReport)
    .reduce((s, t) => s + t.amount, 0)
  const totalExpense = sortedTxs
    .filter(t => t.type === 'expense' && !t.excludeFromReport)
    .reduce((s, t) => s + t.amount, 0)
  const net = totalIncome - totalExpense

  const txRowsXml = sortedTxs
    .map(t => {
      const typeLabel = t.type === 'income' ? 'Khoản thu' : t.type === 'expense' ? 'Khoản chi' : 'Chuyển khoản'
      const catName = t.type === 'transfer' ? 'Chuyển quỹ' : (cMap.get(t.categoryId ?? -1) ?? 'Không nhóm')
      const fundName = fMap.get(t.fundId) ?? ''
      const toFundName = t.toFundId ? (fMap.get(t.toFundId) ?? '') : ''
      const signedAmount = t.type === 'expense' ? -t.amount : t.amount
      const reportStatus = t.excludeFromReport ? 'Không tính vào báo cáo' : 'Có tính'
      return `<Row>
        <Cell><Data ss:Type="String">${escapeXml(t.date)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(typeLabel)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(catName)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(fundName)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(toFundName)}</Data></Cell>
        <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${t.amount}</Data></Cell>
        <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${signedAmount}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(t.note || '')}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(reportStatus)}</Data></Cell>
      </Row>`
    })
    .join('\n')

  const walletRowsXml = funds
    .map(f => {
      const curBal = f.initialBalance + txs.reduce((s, t) => s + effectOn(t, f.id!), 0)
      const kindLabel = f.kind === 'credit' ? 'Quỹ tín dụng' : 'Ví / Tiết kiệm / Đầu tư'
      const groupLabel = f.archived
        ? 'Đã lưu trữ (Đóng băng)'
        : f.excludeFromTotal
          ? 'Không tính vào tổng'
          : 'Tính vào tổng'
      return `<Row>
        <Cell><Data ss:Type="String">${escapeXml(f.name)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(kindLabel)}</Data></Cell>
        <Cell><Data ss:Type="String">${escapeXml(groupLabel)}</Data></Cell>
        <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${f.initialBalance}</Data></Cell>
        <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${curBal}</Data></Cell>
        <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${f.creditLimit ?? 0}</Data></Cell>
      </Row>`
    })
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Font ss:FontName="Segoe UI" ss:Size="11"/>
  </Style>
  <Style ss:ID="sHeader">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#16A34A" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="sSummary">
   <Font ss:FontName="Segoe UI" ss:Size="11" ss:Bold="1"/>
   <Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="sMoney">
   <NumberFormat ss:Format="#,##0"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="So Giao Dich">
  <Table>
   <Column ss:Width="90"/>
   <Column ss:Width="100"/>
   <Column ss:Width="140"/>
   <Column ss:Width="130"/>
   <Column ss:Width="130"/>
   <Column ss:Width="115"/>
   <Column ss:Width="115"/>
   <Column ss:Width="220"/>
   <Column ss:Width="140"/>
   <Row ss:StyleID="sSummary">
    <Cell><Data ss:Type="String">Tổng Thu</Data></Cell>
    <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${totalIncome}</Data></Cell>
    <Cell><Data ss:Type="String">Tổng Chi</Data></Cell>
    <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${totalExpense}</Data></Cell>
    <Cell><Data ss:Type="String">Thu nhập ròng</Data></Cell>
    <Cell ss:StyleID="sMoney"><Data ss:Type="Number">${net}</Data></Cell>
   </Row>
   <Row/>
   <Row ss:StyleID="sHeader">
    <Cell><Data ss:Type="String">Ngày</Data></Cell>
    <Cell><Data ss:Type="String">Loại giao dịch</Data></Cell>
    <Cell><Data ss:Type="String">Nhóm</Data></Cell>
    <Cell><Data ss:Type="String">Ví / Quỹ</Data></Cell>
    <Cell><Data ss:Type="String">Ví nhận</Data></Cell>
    <Cell><Data ss:Type="String">Số tiền (VND)</Data></Cell>
    <Cell><Data ss:Type="String">Biến động (+/-)</Data></Cell>
    <Cell><Data ss:Type="String">Ghi chú</Data></Cell>
    <Cell><Data ss:Type="String">Báo cáo</Data></Cell>
   </Row>
   ${txRowsXml}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Danh Sach Vi">
  <Table>
   <Column ss:Width="150"/>
   <Column ss:Width="150"/>
   <Column ss:Width="150"/>
   <Column ss:Width="130"/>
   <Column ss:Width="130"/>
   <Column ss:Width="130"/>
   <Row ss:StyleID="sHeader">
    <Cell><Data ss:Type="String">Tên Ví / Quỹ</Data></Cell>
    <Cell><Data ss:Type="String">Phân loại</Data></Cell>
    <Cell><Data ss:Type="String">Nhóm tính tổng</Data></Cell>
    <Cell><Data ss:Type="String">Số dư ban đầu (VND)</Data></Cell>
    <Cell><Data ss:Type="String">Số dư hiện tại (VND)</Data></Cell>
    <Cell><Data ss:Type="String">Hạn mức tín dụng (VND)</Data></Cell>
   </Row>
   ${walletRowsXml}
  </Table>
 </Worksheet>
</Workbook>`
}

export function buildCsvContent(funds: Fund[], categories: Category[], txs: Tx[]): string {
  const fMap = new Map(funds.map(f => [f.id!, f.name]))
  const cMap = new Map(categories.map(c => [c.id!, c.name]))
  const rows = [
    ['Ngày', 'Loại', 'Nhóm', 'Ví / Quỹ', 'Ví nhận', 'Số tiền (VND)', 'Ghi chú', 'Tính vào báo cáo'],
    ...[...txs]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(t => [
        t.date,
        t.type === 'income' ? 'Thu' : t.type === 'expense' ? 'Chi' : 'Chuyển quỹ',
        t.type === 'transfer' ? 'Chuyển quỹ' : (cMap.get(t.categoryId ?? -1) ?? ''),
        fMap.get(t.fundId) ?? '',
        t.toFundId ? (fMap.get(t.toFundId) ?? '') : '',
        String(t.amount),
        `"${(t.note || '').replace(/"/g, '""')}"`,
        t.excludeFromReport ? 'Không' : 'Có',
      ]),
  ]
  return '\uFEFF' + rows.map(r => r.join(',')).join('\n')
}


export const money = (n: number) =>
  new Intl.NumberFormat('en-US').format(Math.round(n)) + ' ₫'

export const moneySigned = (n: number) =>
  (n > 0 ? '+' : n < 0 ? '-' : '') + new Intl.NumberFormat('en-US').format(Math.abs(Math.round(n))) + ' ₫'

export const moneyShort = (n: number) => {
  const a = Math.abs(n)
  if (a >= 1e9) return (n / 1e9).toFixed(1).replace('.0', '') + ' tỷ'
  if (a >= 1e6) return (n / 1e6).toFixed(1).replace('.0', '') + ' M'
  if (a >= 1e3) return Math.round(n / 1e3) + 'k'
  return String(Math.round(n))
}

/**
 * Đánh giá biểu thức toán học từ bàn phím số (Calculator Keypad)
 * Hỗ trợ +, -, ×, ÷ và số thập phân (dấu chấm)
 */
export function evaluateKeypadExpression(expr: string): number {
  if (!expr || typeof expr !== 'string') return 0
  const clean = expr
    .replace(/,/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .trim()

  if (!clean) return 0

  const tokens = clean.match(/([0-9.]+|[+\-*/])/g)
  if (!tokens || tokens.length === 0) return 0

  if (['+', '-', '*', '/'].includes(tokens[tokens.length - 1])) {
    tokens.pop()
  }
  if (tokens.length === 0) return 0

  // Bước 1: Nhân và chia trước
  const step1: (number | string)[] = []
  let i = 0
  while (i < tokens.length) {
    const tok = tokens[i]
    if (tok === '*' || tok === '/') {
      const prev = Number(step1.pop())
      const next = Number(tokens[i + 1] ?? 1)
      const res = tok === '*' ? prev * next : next !== 0 ? prev / next : 0
      step1.push(res)
      i += 2
    } else if (tok === '+' || tok === '-') {
      step1.push(tok)
      i++
    } else {
      step1.push(Number(tok))
      i++
    }
  }

  // Bước 2: Cộng và trừ tuần tự
  let result = typeof step1[0] === 'number' ? step1[0] : 0
  let j = typeof step1[0] === 'number' ? 1 : 0
  while (j < step1.length) {
    const op = step1[j]
    const nextVal = Number(step1[j + 1] ?? 0)
    if (op === '+') {
      result += nextVal
    } else if (op === '-') {
      result -= nextVal
    }
    j += 2
  }

  return isNaN(result) ? 0 : Math.round(result * 1000) / 1000
}

/**
 * Định dạng chuỗi nhập trên bàn phím số với dấu chia cách hàng nghìn (,) và dấu thập phân (.)
 */
export function formatKeypadDisplay(raw: string): string {
  if (!raw || raw === '') return '0'

  return raw
    .replace(/([0-9.]+)/g, match => {
      const parts = match.split('.')
      const intStr = parts[0]
      let formattedInt = ''
      if (intStr) {
        formattedInt = Number(intStr).toLocaleString('en-US')
      } else {
        formattedInt = '0'
      }
      if (parts.length > 1) {
        return `${formattedInt}.${parts.slice(1).join('')}`
      }
      if (match.endsWith('.')) {
        return `${formattedInt}.`
      }
      return formattedInt
    })
    .replace(/\+/g, ' + ')
    .replace(/(?!^)-/g, ' - ')
    .replace(/×/g, ' × ')
    .replace(/\*/g, ' × ')
    .replace(/÷/g, ' ÷ ')
    .replace(/\//g, ' ÷ ')
    .replace(/\s+/g, ' ')
}

export const ymd = (d: Date) => format(d, 'yyyy-MM-dd')
export const monthKey = (d: Date) => format(d, 'yyyy-MM')
export const monthLabel = (d: Date) => format(d, 'MM/yyyy')
/** Thời điểm ngắn: "hôm nay 14:39", "24/12 08:12", khác năm nay → "24/12/2025 08:12". */
export function viDateTime(ms: number, now = new Date()): string {
  const d = new Date(ms)
  const day = ymd(d) === ymd(now) ? 'hôm nay' : format(d, d.getFullYear() === now.getFullYear() ? 'dd/MM' : 'dd/MM/yyyy')
  return `${day} ${format(d, 'HH:mm')}`
}

/** Chuyển 'YYYY-MM-DD' (lưu trữ) sang 'dd/MM/yyyy' (hiển thị) */
export const fmtDmy = (s: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s
}

/**
 * Nhãn hiển thị cho thanh chuyển tháng dạng trượt cửa sổ (Windowed Month Tabs) chuẩn MoneySave
 */
export function getMonthTabLabel(targetMonth: Date, referenceNow: Date): string {
  const diff =
    (targetMonth.getFullYear() - referenceNow.getFullYear()) * 12 +
    (targetMonth.getMonth() - referenceNow.getMonth())
  if (diff === 0) return 'THÁNG NÀY'
  if (diff === -1) return 'THÁNG TRƯỚC'
  if (diff === 1) return 'TƯƠNG LAI'
  return monthLabel(targetMonth).toUpperCase()
}
export const dayLabel = (s: string) => format(parseISO(s), 'EEEE, dd/MM', { locale: vi })
export const fullViDate = (s: string) => format(parseISO(s), "EEEE, dd 'tháng' M yyyy", { locale: vi })
export const shiftMonth = (d: Date, n: number) => addMonths(d, n)

/** Tác động của giao dịch lên số dư một quỹ */
export function effectOn(tx: Tx, fundId: number): number {
  if (tx.savingsAction === 'allocate' || tx.savingsAction === 'withdraw') return 0
  if (tx.type === 'income') return tx.fundId === fundId ? tx.amount : 0
  if (tx.type === 'expense') return tx.fundId === fundId ? -tx.amount : 0
  return (tx.fundId === fundId ? -tx.amount : 0) + (tx.toFundId === fundId ? tx.amount : 0)
}

/** Danh sách các quỹ được tính vào "Tổng cộng" (không bật Không tính vào tổng) */
export function getIncludedFunds(funds: Fund[], fundFilter = 0): Fund[] {
  if (fundFilter !== 0) return funds.filter(f => f.id === fundFilter)
  return funds.filter(f => !f.excludeFromTotal)
}

/** Tính tổng số dư của các quỹ được tính vào "Tổng" */
export function computeTotalBalance(funds: Fund[], txs: Tx[], fundFilter = 0): number {
  const active = getIncludedFunds(funds, fundFilter)
  return active.reduce((sum, f) => sum + f.initialBalance + txs.reduce((a, t) => a + effectOn(t, f.id!), 0), 0)
}

/**
 * Lọc các giao dịch được phép đưa vào Báo cáo Thu/Chi
 * - Loại bỏ các giao dịch có excludeFromReport === true
 * - Khi xem "Tổng cộng" (fundFilter === 0), loại bỏ toàn bộ giao dịch thuộc ví có excludeFromTotal === true
 */
export function filterReportableTxs(txs: Tx[], funds: Fund[], fundFilter = 0): Tx[] {
  const includedIds = new Set(getIncludedFunds(funds, fundFilter).map(f => f.id!))
  // Thẻ tín dụng (xài trước trả sau): dù bật "Không tính vào tổng" (để dư nợ không lẫn vào Tổng số dư),
  // CHI TIÊU / THU của thẻ vẫn được tính vào báo cáo tổng để kiểm soát chi tiêu hằng tháng.
  const flowIds = new Set(includedIds)
  if (fundFilter === 0) funds.filter(f => f.kind === 'credit').forEach(f => flowIds.add(f.id!))
  return txs.filter(t => {
    if (t.excludeFromReport) return false
    if (t.type === 'income' || t.type === 'expense') {
      return flowIds.has(t.fundId)
    }
    return includedIds.has(t.fundId) || (t.toFundId != null && includedIds.has(t.toFundId))
  })
}

/** Khoản thu/chi cân đối số dư (bật "Không tính vào báo cáo"): ẩn khỏi danh sách giao dịch, số dư vẫn tính. Chuyển tiền và tiết kiệm không thuộc loại này. */
export function isBalanceAdjustment(t: Tx): boolean {
  return t.type !== 'transfer' && !!t.excludeFromReport
}

/** Tiền vào / tiền ra từng ngày (bỏ chuyển quỹ, vì không làm đổi tổng tiền). Truyền vào giao dịch đã lọc bằng filterReportableTxs. */
export function dailyFlow(txs: Tx[], month: string): Map<string, { inc: number; exp: number }> {
  const m = new Map<string, { inc: number; exp: number }>()
  for (const t of txs) {
    if (t.type === 'transfer' || !t.date.startsWith(month)) continue
    const d = m.get(t.date) ?? { inc: 0, exp: 0 }
    if (t.type === 'income') d.inc += t.amount
    else d.exp += t.amount
    m.set(t.date, d)
  }
  return m
}

/** "Mức thường chi/thu" mỗi nhóm: trung bình các tháng có dữ liệu trong 3 tháng trước `month` (mới dùng 1 tháng thì không bị chia 3). */
export function usualByCategory(txs: Tx[], type: 'expense' | 'income', month: Date): Map<number, number> {
  const keys = [1, 2, 3].map(n => monthKey(addMonths(month, -n)))
  const prev = txs.filter(t => t.type === type && keys.includes(t.date.slice(0, 7)))
  const months = new Set(prev.map(t => t.date.slice(0, 7))).size
  const m = new Map<number, number>()
  for (const t of prev) m.set(t.categoryId ?? 0, (m.get(t.categoryId ?? 0) ?? 0) + t.amount / months)
  return m
}

/** Tập id ví mà danh sách giao dịch ở chế độ "Tổng cộng" cần hiển thị thu/chi (gồm cả thẻ tín dụng) */
export function getFlowFundIds(funds: Fund[], fundFilter = 0): Set<number> {
  const ids = new Set(getIncludedFunds(funds, fundFilter).map(f => f.id!))
  if (fundFilter === 0) funds.filter(f => f.kind === 'credit').forEach(f => ids.add(f.id!))
  return ids
}

function clampDay(monthBase: Date, day: number): Date {
  const maxD = getDaysInMonth(monthBase)
  return startOfDay(setDate(monthBase, Math.min(Math.max(1, day), maxD)))
}

/** Tính ngày hạn thanh toán tương ứng với một kỳ chốt sao kê */
function dueDateForStatement(stmtDate: Date, statementDay: number, dueDay: number): Date {
  const baseMonth = new Date(stmtDate.getFullYear(), stmtDate.getMonth(), 1)
  if (dueDay > statementDay) {
    return clampDay(baseMonth, dueDay)
  }
  return clampDay(addMonths(baseMonth, 1), dueDay)
}

/**
 * Gợi ý ngày chốt kỳ sao kê đầu tiên chứa ngày bắt đầu chuyển đổi trả góp (YYYY-MM-DD)
 */
export function computeDefaultFirstStatementDate(startDateYmd: string, statementDay = 20): string {
  const stDay = Math.min(31, Math.max(1, statementDay || 20))
  const parsed = parseISO(startDateYmd)
  const ref = Number.isNaN(parsed.getTime()) ? startOfDay(new Date()) : startOfDay(parsed)
  const baseMonth = new Date(ref.getFullYear(), ref.getMonth(), 1)
  const stmtThisMonth = clampDay(baseMonth, stDay)
  if (ref <= stmtThisMonth) {
    return ymd(stmtThisMonth)
  }
  return ymd(clampDay(addMonths(baseMonth, 1), stDay))
}

export interface InstallmentCycleItem {
  cycleIndex: number // 1..termMonths
  statementDate: string // YYYY-MM-DD
  dueDate: string // YYYY-MM-DD
  amount: number
  status: 'paid' | 'current' | 'upcoming'
}

export interface InstallmentStatus {
  info: InstallmentInfo
  termMonths: InstallmentTermMonths
  startDate: string // YYYY-MM-DD
  firstStatementDate: string // YYYY-MM-DD
  firstDueDate: string // YYYY-MM-DD
  finalStatementDate: string // YYYY-MM-DD
  finalDueDate: string // YYYY-MM-DD
  monthlyAmount: number
  totalAmountWithFee: number
  conversionFeePct: number
  paidCycles: number
  autoPaidCycles: number
  remainingCycles: number
  paidAmount: number
  remainingBalance: number
  isCompleted: boolean
  currentCycleNumber: number | null // 1..termMonths hoặc null nếu đã hoàn tất
  nextPaymentStatementDate: string | null // YYYY-MM-DD
  nextPaymentDueDate: string | null // YYYY-MM-DD
  daysUntilFinalDue: number
  schedule: InstallmentCycleItem[]
}

/**
 * Tính toán chi tiết tiến độ trả góp thẻ tín dụng (3 / 6 / 12 / 24 tháng)
 */
export function computeInstallmentStatus(
  tx: Tx,
  fund: Fund | undefined,
  refDate: Date = new Date(),
): InstallmentStatus | null {
  if (!tx.installment) return null
  const inst = tx.installment
  const today = startOfDay(refDate)
  const statementDay = Math.min(31, Math.max(1, fund?.statementDay ?? 20))
  const dueDay = Math.min(31, Math.max(1, fund?.dueDay ?? 5))
  const termMonths = inst.termMonths
  const feePct = inst.conversionFeePct ?? 0
  const totalAmountWithFee =
    inst.totalAmountWithFee > 0
      ? inst.totalAmountWithFee
      : Math.round(tx.amount * (1 + feePct / 100))
  const monthlyAmount =
    inst.monthlyAmount > 0 ? inst.monthlyAmount : Math.round(totalAmountWithFee / termMonths)

  const firstStmtRaw = parseISO(
    inst.firstStatementDate || computeDefaultFirstStatementDate(inst.startDate || tx.date, statementDay),
  )
  const firstStmtDate = Number.isNaN(firstStmtRaw.getTime())
    ? clampDay(new Date(today.getFullYear(), today.getMonth(), 1), statementDay)
    : startOfDay(firstStmtRaw)
  const firstBaseMonth = new Date(firstStmtDate.getFullYear(), firstStmtDate.getMonth(), 1)

  const rawSchedule: Array<{ cycleIndex: number; stmtDate: Date; dueDate: Date; amount: number }> = []
  for (let i = 0; i < termMonths; i++) {
    const stmtD = clampDay(addMonths(firstBaseMonth, i), statementDay)
    const dueD = dueDateForStatement(stmtD, statementDay, dueDay)
    const amt =
      i === termMonths - 1
        ? Math.max(0, totalAmountWithFee - monthlyAmount * (termMonths - 1))
        : monthlyAmount
    rawSchedule.push({
      cycleIndex: i + 1,
      stmtDate: stmtD,
      dueDate: dueD,
      amount: amt,
    })
  }

  // Số kỳ tự động tính là đã qua hạn thanh toán trước hôm nay
  const autoPaidCycles = rawSchedule.filter(c => c.dueDate < today).length
  const paidCycles =
    inst.paidCyclesManual != null
      ? Math.min(termMonths, Math.max(0, Math.round(inst.paidCyclesManual)))
      : autoPaidCycles
  const remainingCycles = Math.max(0, termMonths - paidCycles)

  const schedule: InstallmentCycleItem[] = rawSchedule.map((c, idx) => ({
    cycleIndex: c.cycleIndex,
    statementDate: ymd(c.stmtDate),
    dueDate: ymd(c.dueDate),
    amount: c.amount,
    status: idx < paidCycles ? 'paid' : idx === paidCycles ? 'current' : 'upcoming',
  }))

  const paidAmount = schedule.slice(0, paidCycles).reduce((s, c) => s + c.amount, 0)
  const remainingBalance = Math.max(0, totalAmountWithFee - paidAmount)
  const isCompleted = remainingCycles === 0
  const currentItem = schedule[paidCycles] ?? null
  const finalItem = schedule[schedule.length - 1]
  const finalDueParsed = parseISO(finalItem.dueDate)
  const daysUntilFinalDue = Math.max(0, differenceInCalendarDays(finalDueParsed, today))

  return {
    info: inst,
    termMonths,
    startDate: inst.startDate || tx.date,
    firstStatementDate: schedule[0].statementDate,
    firstDueDate: schedule[0].dueDate,
    finalStatementDate: finalItem.statementDate,
    finalDueDate: finalItem.dueDate,
    monthlyAmount,
    totalAmountWithFee,
    conversionFeePct: feePct,
    paidCycles,
    autoPaidCycles,
    remainingCycles,
    paidAmount,
    remainingBalance,
    isCompleted,
    currentCycleNumber: currentItem ? currentItem.cycleIndex : null,
    nextPaymentStatementDate: currentItem ? currentItem.statementDate : null,
    nextPaymentDueDate: currentItem ? currentItem.dueDate : null,
    daysUntilFinalDue,
    schedule,
  }
}

export interface CreditCardAnalysis {
  balance: number
  debt: number
  creditLimit: number
  availableCredit: number
  utilizationPct: number
  statementDay: number
  dueDay: number
  prevStatementDate: string
  lastStatementDate: string
  nextStatementDate: string
  daysUntilStatement: number
  nextDueDate: string
  daysUntilDue: number
  /** Ngày hạn thanh toán của kỳ sao kê đang mở (ví dụ sao kê 20/10 -> 20/11 có hạn TT là 05/12) */
  nextCycleDueDate: string
  daysUntilNextCycleDue: number
  /** Dư nợ còn lại của kỳ sao kê đã chốt (<= lastStatementDate) cần thanh toán vào hạn gần nhất (nextDueDate), không gồm gốc trả góp chưa lên sao kê */
  previousStatementDebt: number
  interestFreeDaysToday: number
  currentCycleSpend: number
  /** Phần chi trong kỳ đã ghi trước (ngày sau hôm nay nhưng vẫn thuộc kỳ sao kê hiện tại) */
  scheduledCycleSpend: number
  /** Thống kê trả góp đang hoạt động trên thẻ */
  activeInstallmentsCount: number
  monthlyInstallmentTotal: number
  remainingInstallmentBalance: number
  /** Phần nợ kỳ đã chốt đã qua hạn (không gồm phần trả góp chưa tới kỳ); 0 nếu chưa quá hạn */
  overdueDebt: number
  statusTag: 'overdue' | 'optimal' | 'due-soon' | 'closing-soon' | 'normal'
  advice: string
}

/**
 * Phân tích chuyên sâu Quỹ tín dụng theo từng kỳ sao kê & hạn thanh toán
 */
export function analyzeCreditFund(fund: Fund, txs: Tx[], refDate: Date = new Date()): CreditCardAnalysis {
  const today = startOfDay(refDate)
  const balance = fund.initialBalance + txs.reduce((s, t) => s + effectOn(t, fund.id!), 0)
  const debt = Math.max(0, -balance)
  const creditLimit = fund.creditLimit ?? 0
  const availableCredit = Math.max(0, creditLimit - debt)
  const utilizationPct = creditLimit > 0 ? Math.min(100, Math.round((debt / creditLimit) * 100)) : 0

  const statementDay = Math.min(31, Math.max(1, fund.statementDay ?? 20))
  const dueDay = Math.min(31, Math.max(1, fund.dueDay ?? 5))

  const thisMonthBase = new Date(today.getFullYear(), today.getMonth(), 1)
  const stmtThisMonth = clampDay(thisMonthBase, statementDay)

  let prevStmt: Date
  let lastStmt: Date
  let nextStmt: Date
  if (stmtThisMonth <= today) {
    prevStmt = clampDay(addMonths(thisMonthBase, -1), statementDay)
    lastStmt = stmtThisMonth
    nextStmt = clampDay(addMonths(thisMonthBase, 1), statementDay)
  } else {
    prevStmt = clampDay(addMonths(thisMonthBase, -2), statementDay)
    lastStmt = clampDay(addMonths(thisMonthBase, -1), statementDay)
    nextStmt = stmtThisMonth
  }

  const dueOfLastStmt = dueDateForStatement(lastStmt, statementDay, dueDay)
  const dueOfNextStmt = dueDateForStatement(nextStmt, statementDay, dueDay)

  const daysUntilStatement = differenceInCalendarDays(nextStmt, today)
  const daysUntilNextCycleDue = differenceInCalendarDays(dueOfNextStmt, today)

  // Giao dịch phát sinh hôm nay (sau ngày chốt kỳ trước) sẽ vào kỳ sao kê nextStmt và thanh toán vào dueOfNextStmt
  const interestFreeDaysToday = differenceInCalendarDays(dueOfNextStmt, today)

  const prevStmtYmd = ymd(prevStmt)
  const lastStmtYmd = ymd(lastStmt)
  const todayYmd = ymd(today)
  // Kỳ sao kê hiện tại = (ngày chốt kỳ trước, ngày chốt kỳ tới]. Gồm cả giao dịch ĐÃ GHI TRƯỚC (ngày tương lai
  // nhưng vẫn trong kỳ, ví dụ dồn các bill về ngày 01 của tháng sau) để dư nợ/chi tiêu kỳ không bị bỏ sót.
  const nextStmtYmd = ymd(nextStmt)
  const cycleExpenses = txs.filter(
    t => t.fundId === fund.id && t.type === 'expense' && t.date > lastStmtYmd && t.date <= nextStmtYmd,
  )
  const currentCycleSpend = cycleExpenses.reduce((s, t) => s + t.amount, 0)
  const scheduledCycleSpend = cycleExpenses.filter(t => t.date > todayYmd).reduce((s, t) => s + t.amount, 0)

  // Tính dư nợ thuộc kỳ sao kê đã chốt (<= lastStmtYmd) còn chưa thanh toán:
  // Lấy số dư tại thời điểm chốt sao kê kỳ trước, trừ đi các khoản thanh toán/hoàn tiền vào thẻ từ sau ngày chốt sao kê đó.
  const balanceAtLastStmt =
    fund.initialBalance +
    txs.filter(t => t.date <= lastStmtYmd).reduce((s, t) => s + effectOn(t, fund.id!), 0)
  const debtAtLastStmt = Math.max(0, -balanceAtLastStmt)
  const paymentsAfterLastStmt = txs
    .filter(t => t.date > lastStmtYmd)
    .reduce((s, t) => {
      const eff = effectOn(t, fund.id!)
      return eff > 0 ? s + eff : s
    }, 0)
  // Gốc trả góp của các kỳ chưa lên sao kê (và chưa đánh dấu đã trả) vẫn nằm trong dư nợ nhưng chưa phải trả ở kỳ này
  const unbilledInstallments = txs
    .filter(t => t.fundId === fund.id && t.type === 'expense' && t.installment && t.date <= lastStmtYmd)
    .reduce((s, t) => {
      const st = computeInstallmentStatus(t, fund, today)!
      const unbilled = st.schedule.filter(c => c.statementDate > lastStmtYmd && c.status !== 'paid').length
      return s + (t.amount * unbilled) / st.termMonths
    }, 0)
  const unpaidDue = Math.max(0, Math.round(Math.min(debt, debtAtLastStmt - paymentsAfterLastStmt) - unbilledInstallments))
  // Dưới 1,000 ₫ là phần lẻ do làm tròn tiền trả góp từng kỳ
  const previousStatementDebt = unbilledInstallments > 0 && unpaidDue < 1000 ? 0 : unpaidDue
  const overdueDebt = dueOfLastStmt < today && previousStatementDebt >= 1000 ? previousStatementDebt : 0
  const nextDue = overdueDebt > 0 || dueOfLastStmt >= today ? dueOfLastStmt : dueOfNextStmt
  const daysUntilDue = differenceInCalendarDays(nextDue, today)

  // Tính tổng trả góp đang hoạt động trên thẻ
  const installmentStatuses = txs
    .filter(t => t.fundId === fund.id && t.type === 'expense' && t.installment)
    .map(t => computeInstallmentStatus(t, fund, today))
    .filter((st): st is InstallmentStatus => st !== null && !st.isCompleted)
  const activeInstallmentsCount = installmentStatuses.length
  const monthlyInstallmentTotal = installmentStatuses.reduce((s, st) => s + st.monthlyAmount, 0)
  const remainingInstallmentBalance = installmentStatuses.reduce((s, st) => s + st.remainingBalance, 0)

  let statusTag: CreditCardAnalysis['statusTag'] = 'normal'
  let advice = `Miễn lãi ${interestFreeDaysToday} ngày · Hạn TT kỳ mới: ${format(dueOfNextStmt, 'dd/MM/yyyy')}.`

  if (overdueDebt > 0) {
    statusTag = 'overdue'
    advice = `⚠️ Quá hạn từ ${format(nextDue, 'dd/MM/yyyy')}: kỳ chốt ${format(lastStmt, 'dd/MM')} còn ${money(overdueDebt)} chưa trả.`
  } else if (previousStatementDebt > 0 && daysUntilDue <= 5) {
    statusTag = 'due-soon'
    advice = `⚠️ Kỳ chốt ${format(lastStmt, 'dd/MM')} còn ${money(previousStatementDebt)} đến hạn TT ngày ${format(nextDue, 'dd/MM/yyyy')} (${daysUntilDue} ngày).`
  } else if (previousStatementDebt === 0 && debt > 0 && daysUntilDue <= 5 && dueOfLastStmt >= today) {
    statusTag = 'normal'
    advice = `✅ Kỳ ${format(nextDue, 'dd/MM')} đã xong (0 ₫) · Dư nợ kỳ mới hạn TT ${format(dueOfNextStmt, 'dd/MM/yyyy')}.`
  } else if (daysUntilStatement <= 3) {
    statusTag = 'closing-soon'
    advice = `⏳ Còn ${daysUntilStatement} ngày chốt sao kê (${format(nextStmt, 'dd/MM/yyyy')}).`
  } else if (differenceInCalendarDays(today, lastStmt) <= 7) {
    statusTag = 'optimal'
    advice = `✨ Vừa qua kỳ sao kê ${format(lastStmt, 'dd/MM')} · Hạn TT kỳ mới: ${format(dueOfNextStmt, 'dd/MM/yyyy')} (${interestFreeDaysToday} ngày).`
  }

  return {
    balance,
    debt,
    creditLimit,
    availableCredit,
    utilizationPct,
    statementDay,
    dueDay,
    prevStatementDate: prevStmtYmd,
    lastStatementDate: lastStmtYmd,
    nextStatementDate: ymd(nextStmt),
    daysUntilStatement,
    nextDueDate: ymd(nextDue),
    daysUntilDue,
    nextCycleDueDate: ymd(dueOfNextStmt),
    daysUntilNextCycleDue,
    previousStatementDebt,
    overdueDebt,
    interestFreeDaysToday,
    currentCycleSpend,
    scheduledCycleSpend,
    activeInstallmentsCount,
    monthlyInstallmentTotal,
    remainingInstallmentBalance,
    statusTag,
    advice,
  }
}

export interface CategoryTreeGroup {
  parent: Category
  children: Category[]
}

/**
 * Phân cấp danh mục thành các Nhóm cha có chứa nhóm con và Nhóm độc lập
 */
export function groupCategoriesHierarchy(categories: Category[]): {
  parentGroups: CategoryTreeGroup[]
  independent: Category[]
} {
  const parentMap = new Map<number, Category>()
  const childrenMap = new Map<number, Category[]>()
  const potentialChildren: Category[] = []

  for (const c of categories) {
    if (c.id && !c.parentId) {
      parentMap.set(c.id, c)
    } else {
      potentialChildren.push(c)
    }
  }

  const independent: Category[] = []
  for (const c of potentialChildren) {
    if (c.parentId && parentMap.has(c.parentId)) {
      const arr = childrenMap.get(c.parentId) ?? []
      arr.push(c)
      childrenMap.set(c.parentId, arr)
    } else {
      independent.push(c)
    }
  }

  const parentGroups: CategoryTreeGroup[] = []
  for (const [pId, parent] of parentMap.entries()) {
    const children = childrenMap.get(pId) ?? []
    if (children.length > 0) {
      parentGroups.push({ parent, children })
    } else {
      independent.push(parent)
    }
  }

  return { parentGroups, independent }
}

/**
 * Lấy tên đầy đủ có kèm nhóm cha đại diện (VD: "Thiết Yếu 50% › Ăn uống")
 */
export function getCategoryFullName(category: Category, allCategories: Category[]): string {
  if (category.parentId) {
    const p = allCategories.find(c => c.id === category.parentId)
    if (p) return `${p.name} › ${category.name}`
  }
  return category.name
}

export interface WeekBucket {
  label: string
  fromDay: number
  toDay: number
  amount: number
  txs: Tx[]
}

/**
 * Chia tháng thành các cụm ngày theo tuần lịch (Thứ Hai -> Chủ Nhật), ví dụ: 1-4, 5-11, 12-18, 19-24
 */
export function buildCalendarWeekBuckets(curMonth: Date, today: Date, monthTxs: Tx[], type: 'expense' | 'income'): WeekBucket[] {
  const year = curMonth.getFullYear()
  const month = curMonth.getMonth()
  const totalDays = getDaysInMonth(curMonth)
  const isCurrentMonth = monthKey(curMonth) === monthKey(today)
  const maxDay = isCurrentMonth ? Math.min(totalDays, today.getDate()) : totalDays

  const buckets: WeekBucket[] = []
  let startDay = 1

  while (startDay <= maxDay) {
    let endDay = startDay
    while (endDay < maxDay) {
      const d = new Date(year, month, endDay)
      // getDay() === 0 là Chủ Nhật -> kết thúc cụm tuần
      if (d.getDay() === 0) break
      endDay++
    }
    const mStr = format(curMonth, 'yyyy-MM')
    const fromYmd = `${mStr}-${String(startDay).padStart(2, '0')}`
    const toYmd = `${mStr}-${String(endDay).padStart(2, '0')}`
    const rangeTxs = monthTxs.filter(t => t.type === type && t.date >= fromYmd && t.date <= toYmd)
    const amount = rangeTxs.reduce((s, t) => s + t.amount, 0)
    buckets.push({
      label: startDay === endDay ? `${startDay}` : `${startDay}-${endDay}`,
      fromDay: startDay,
      toDay: endDay,
      amount,
      txs: rangeTxs,
    })
    startDay = endDay + 1
  }
  return buckets
}

export interface SavingsMonthMilestone {
  monthKey: string // YYYY-MM
  monthLabel: string // MM/yyyy
  monthIndex: number // 1..totalMonths
  plannedCumulative: number // Mốc tích lũy mục tiêu tính đến hết tháng này
  remainingToGoalAfterMonth: number // Còn bao nhiêu nữa sẽ đạt mục tiêu sau tháng này
  suggestedContribution: number // Số tiền cần tích lũy trong tháng này (theo tiến độ thực tế còn lại)
  remainingNeededFromCurrentToThisMilestone: number // Từ số tiền hiện tại cần thêm bao nhiêu để chạm mốc tháng này
  isPast: boolean
  isCurrent: boolean
  isAchieved: boolean
}

export interface SavingsStageMilestone {
  stagePct: 0 | 50 | 100
  title: string
  monthLabel: string // MM/yyyy
  dateLabel: string // dd/MM/yyyy hoặc MM/yyyy
  targetAmountAtStage: number
  remainingToReachStage: number
  monthsToReachStage: number
  isAchieved: boolean
  isCurrentStage: boolean
}

export interface SavingsGoalAnalysis {
  goal: SavingsGoal
  targetAmount: number
  allocatedAmount: number
  remainingAmount: number
  progressPct: number
  isCompleted: boolean
  isOverdue: boolean
  daysRemaining: number
  totalMonths: number
  remainingMonths: number
  startMonthLabel: string // MM/yyyy
  halfwayMonthLabel: string // MM/yyyy
  targetMonthLabel: string // MM/yyyy
  monthlyNeededNow: number // Số tiền cần tiết kiệm mỗi tháng từ nay đến hạn để đạt mục tiêu
  plannedCumulativeNow: number // Mốc kế hoạch tính đến tháng hiện tại
  status: 'completed' | 'on_track' | 'behind' | 'overdue'
  statusLabel: string
  stageRoadmap: SavingsStageMilestone[]
  monthlyRoadmap: SavingsMonthMilestone[]
}

/**
 * Tìm quỹ Ví Tiết Kiệm mặc định trong danh sách ví (ưu tiên tên có chữ "Tiết kiệm", "Saving", "Tích lũy")
 */
export function findSavingsFund(funds: Fund[], preferredFundId?: number | null): Fund | undefined {
  const activeCash = funds.filter(f => f.kind !== 'credit' && !f.archived)
  if (preferredFundId) {
    const exact = activeCash.find(f => f.id === preferredFundId)
    if (exact) return exact
  }
  const byName = activeCash.find(f =>
    /tiết kiệm|tiet kiem|saving|tích lũy|tich luy/i.test(f.name),
  )
  if (byName) return byName
  const excluded = activeCash.find(f => f.excludeFromTotal)
  return excluded ?? activeCash[0]
}

/**
 * Phân tích tiến độ kế hoạch tiết kiệm & xây dựng lộ trình chi tiết từng tháng
 */
export function analyzeSavingsGoal(
  goal: SavingsGoal,
  refDate: Date = new Date(),
): SavingsGoalAnalysis {
  const today = startOfDay(refDate)
  const targetAmount = Math.max(0, goal.targetAmount || 0)
  const allocatedAmount = Math.max(0, goal.allocatedAmount || 0)
  const remainingAmount = Math.max(0, targetAmount - allocatedAmount)
  const progressPct =
    targetAmount > 0 ? Math.min(100, Math.round((allocatedAmount / targetAmount) * 100)) : 0
  const isCompleted = targetAmount > 0 && allocatedAmount >= targetAmount

  const rawStart = parseISO(goal.startDate || ymd(today))
  const startD = Number.isNaN(rawStart.getTime()) ? today : startOfDay(rawStart)
  const rawTarget = parseISO(goal.targetDate || ymd(addMonths(today, 6)))
  const targetD = Number.isNaN(rawTarget.getTime()) ? addMonths(today, 6) : startOfDay(rawTarget)

  const daysRemaining = differenceInCalendarDays(targetD, today)
  const isOverdue = !isCompleted && daysRemaining < 0

  const startMonthDate = new Date(startD.getFullYear(), startD.getMonth(), 1)
  const targetMonthDate = new Date(targetD.getFullYear(), targetD.getMonth(), 1)
  const curMonthDate = new Date(today.getFullYear(), today.getMonth(), 1)

  const diffMonths = (a: Date, b: Date) =>
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())

  // Tổng số tháng của kế hoạch (tối thiểu 1, tối đa 60 để hiển thị mượt)
  const totalMonths = Math.min(60, Math.max(1, diffMonths(startMonthDate, targetMonthDate) + 1))

  // Số tháng còn lại tính từ tháng hiện tại đến tháng đích (bao gồm tháng hiện tại)
  const rawRemMonths = diffMonths(curMonthDate, targetMonthDate) + 1
  const remainingMonths = isCompleted ? 0 : Math.max(1, rawRemMonths)

  const monthlyNeededNow = isCompleted
    ? 0
    : Math.ceil(remainingAmount / Math.max(1, remainingMonths))

  const curMonthKey = monthKey(curMonthDate)
  const monthlyRoadmap: SavingsMonthMilestone[] = []

  // Xây dựng từng tháng trong lộ trình
  let futureStepIdx = 0
  for (let i = 0; i < totalMonths; i++) {
    const mDate = addMonths(startMonthDate, i)
    const mKey = monthKey(mDate)
    const [yyyy, mm] = mKey.split('-')
    const mLabel = `${mm}/${yyyy}`
    const isPast = mKey < curMonthKey
    const isCurrent = mKey === curMonthKey

    const plannedCumulative =
      i === totalMonths - 1
        ? targetAmount
        : Math.round((targetAmount * (i + 1)) / totalMonths)
    const remainingToGoalAfterMonth = Math.max(0, targetAmount - plannedCumulative)

    let suggestedContribution = 0
    if (!isCompleted && !isPast) {
      if (futureStepIdx === remainingMonths - 1) {
        suggestedContribution = Math.max(
          0,
          remainingAmount - monthlyNeededNow * Math.max(0, remainingMonths - 1),
        )
      } else {
        suggestedContribution = Math.min(remainingAmount, monthlyNeededNow)
      }
      futureStepIdx++
    }

    const remainingNeededFromCurrentToThisMilestone = Math.max(
      0,
      plannedCumulative - allocatedAmount,
    )

    monthlyRoadmap.push({
      monthKey: mKey,
      monthLabel: mLabel,
      monthIndex: i + 1,
      plannedCumulative,
      remainingToGoalAfterMonth,
      suggestedContribution,
      remainingNeededFromCurrentToThisMilestone,
      isPast,
      isCurrent,
      isAchieved: allocatedAmount >= plannedCumulative,
    })
  }

  // Nếu hạn mục tiêu đã qua so với tháng hiện tại nhưng chưa hoàn thành, vẫn đảm bảo có mốc tháng hiện tại để người dùng biết cần bù bao nhiêu
  const curMilestone =
    monthlyRoadmap.find(m => m.isCurrent) ?? monthlyRoadmap[monthlyRoadmap.length - 1]
  const plannedCumulativeNow = curMilestone ? curMilestone.plannedCumulative : targetAmount

  let status: 'completed' | 'on_track' | 'behind' | 'overdue' = 'on_track'
  let statusLabel = 'Đúng tiến độ'
  if (isCompleted) {
    status = 'completed'
    statusLabel = 'Đã đạt mục tiêu'
  } else if (isOverdue) {
    status = 'overdue'
    statusLabel = 'Quá hạn kế hoạch'
  } else if (allocatedAmount + 1000 < plannedCumulativeNow * 0.85) {
    status = 'behind'
    statusLabel = 'Cần nạp thêm'
  } else {
    status = 'on_track'
    statusLabel = allocatedAmount >= plannedCumulativeNow ? 'Vượt tiến độ' : 'Đúng tiến độ'
  }

  const startMonthLabel = format(startMonthDate, 'MM/yyyy')
  const midMonthDate = addMonths(startMonthDate, Math.floor((totalMonths - 1) / 2))
  const halfwayMonthLabel = format(midMonthDate, 'MM/yyyy')
  const targetMonthLabel = format(targetMonthDate, 'MM/yyyy')
  const halfAmount = Math.round(targetAmount * 0.5)
  const remainingToHalf = Math.max(0, halfAmount - allocatedAmount)
  const monthsToHalf =
    monthlyNeededNow > 0 && remainingToHalf > 0
      ? Math.max(1, Math.ceil(remainingToHalf / monthlyNeededNow))
      : 0

  const stageRoadmap: SavingsStageMilestone[] = [
    {
      stagePct: 0,
      title: 'Khởi động (0%)',
      monthLabel: startMonthLabel,
      dateLabel: fmtDmy(goal.startDate || ymd(startD)),
      targetAmountAtStage: 0,
      remainingToReachStage: 0,
      monthsToReachStage: 0,
      isAchieved: true,
      isCurrentStage: progressPct < 50 && !isCompleted,
    },
    {
      stagePct: 50,
      title: 'Nửa chặng đường (50%)',
      monthLabel: halfwayMonthLabel,
      dateLabel: `Tháng ${halfwayMonthLabel}`,
      targetAmountAtStage: halfAmount,
      remainingToReachStage: remainingToHalf,
      monthsToReachStage: monthsToHalf,
      isAchieved: targetAmount > 0 && allocatedAmount >= halfAmount,
      isCurrentStage: progressPct >= 50 && !isCompleted,
    },
    {
      stagePct: 100,
      title: 'Hoàn thành mục tiêu (100%)',
      monthLabel: targetMonthLabel,
      dateLabel: fmtDmy(goal.targetDate || ymd(targetD)),
      targetAmountAtStage: targetAmount,
      remainingToReachStage: remainingAmount,
      monthsToReachStage: isCompleted ? 0 : remainingMonths,
      isAchieved: isCompleted,
      isCurrentStage: isCompleted,
    },
  ]

  return {
    goal,
    targetAmount,
    allocatedAmount,
    remainingAmount,
    progressPct,
    isCompleted,
    isOverdue,
    daysRemaining,
    totalMonths,
    remainingMonths: rawRemMonths <= 0 && !isCompleted ? 0 : remainingMonths,
    startMonthLabel,
    halfwayMonthLabel,
    targetMonthLabel,
    monthlyNeededNow,
    plannedCumulativeNow,
    status,
    statusLabel,
    stageRoadmap,
    monthlyRoadmap,
  }
}

/**
 * Nhóm hay dùng nhất của một loại (chi/thu): đếm số lần dùng trong `txs` (đã lọc theo khoảng ngày gần đây),
 * hoà → nhóm dùng gần nhất trước. Bỏ giao dịch tự động (định kỳ, phân bổ tiết kiệm) vì người dùng không tự chọn.
 */
export function rankFrequentCategories(txs: Tx[], type: Tx['type'], limit = 4): number[] {
  const stat = new Map<number, { n: number; last: string }>()
  for (const t of txs) {
    if (t.type !== type || t.categoryId == null || t.recurringId || t.savingsAction) continue
    const s = stat.get(t.categoryId) ?? { n: 0, last: '' }
    s.n++
    if (t.date > s.last) s.last = t.date
    stat.set(t.categoryId, s)
  }
  return [...stat.entries()]
    .sort((a, b) => b[1].n - a[1].n || b[1].last.localeCompare(a[1].last))
    .slice(0, limit)
    .map(([id]) => id)
}

/** Ví dùng gần nhất cho một nhóm (để khỏi chọn lại ví mỗi lần). */
export function lastFundForCategory(txs: Tx[], categoryId: number | undefined): number | undefined {
  let best: Tx | undefined
  for (const t of txs) if (t.categoryId === categoryId && (!best || t.date > best.date || (t.date === best.date && (t.id ?? 0) > (best.id ?? 0)))) best = t
  return best?.fundId
}

/**
 * Số tiền hay nhập cho một nhóm (đếm trong `txs` gần đây, hoà → dùng gần nhất), bỏ giao dịch tự động.
 * Thiếu thì bù bằng mức mặc định; trả về tăng dần để dễ nhìn trên hàng nút của bàn phím số.
 */
export function frequentAmounts(txs: Tx[], categoryId: number | undefined, limit = 4, defaults = [50_000, 100_000, 200_000, 500_000]): number[] {
  const stat = new Map<number, { n: number; last: string }>()
  for (const t of txs) {
    if (categoryId == null || t.categoryId !== categoryId || t.recurringId || t.savingsAction || t.amount <= 0) continue
    const s = stat.get(t.amount) ?? { n: 0, last: '' }
    s.n++
    if (t.date > s.last) s.last = t.date
    stat.set(t.amount, s)
  }
  const top = [...stat.entries()]
    .sort((a, b) => b[1].n - a[1].n || b[1].last.localeCompare(a[1].last))
    .slice(0, limit)
    .map(([amt]) => amt)
  for (const d of defaults) if (top.length < limit && !top.includes(d)) top.push(d)
  return top.sort((a, b) => a - b)
}

/** Ngày mặc định do trang đang mở đặt cho form thêm giao dịch (Sổ giao dịch đang xem tháng khác) – null = hôm nay. */
export const txFormPageDefaults: { date: string | null } = { date: null }

/**
 * Ngày mặc định khi thêm giao dịch lúc đang xem một khoảng thời gian (vd. tháng trước/sau ở Sổ giao dịch):
 * hôm nay nếu nằm trong khoảng; ngoài khoảng → cùng ngày trong tháng của khoảng (kẹp theo số ngày & giới hạn khoảng).
 */
export function defaultTxDate(from: string, to: string, today: string): string {
  if (today >= from && today <= to) return today
  const [y, m] = from.split('-').map(Number)
  const dim = new Date(y, m, 0).getDate()
  const d = `${from.slice(0, 7)}-${String(Math.min(Number(today.slice(8, 10)), dim)).padStart(2, '0')}`
  return d < from ? from : d > to ? to : d
}

/**
 * Nhãn thời điểm ghi: giao dịch ghi đúng ngày → "HH:mm" (giờ bấm Lưu, từ `createdAt`);
 * ghi bù/ghi trước (ngày giao dịch khác ngày bấm Lưu) → "nhập dd/MM/yyyy". Giao dịch tự động (định kỳ, tiết kiệm) → rỗng.
 */
export function txTimeLabel(t: Pick<Tx, 'date' | 'createdAt' | 'recurringId' | 'savingsAction'>): string {
  if (!t.createdAt || t.recurringId || t.savingsAction) return ''
  const d = new Date(t.createdAt)
  return ymd(d) === t.date ? format(d, 'HH:mm') : `nhập ${fmtDmy(ymd(d))}`
}

export interface Spendable {
  /** Tiền ví "Tính vào tổng" (không gồm thẻ), chỉ tính giao dịch đến hôm nay */
  inWallet: number
  cardDebt: number
  scheduled: number
  recurring: number
  /** Đã phân bổ cho mục tiêu tiết kiệm và còn nằm trong các ví tính vào tổng */
  savings: number
  /** Nợ góp của các kỳ sau kỳ tới: chỉ để nhắc, KHÔNG trừ vào free */
  laterInstallments: number
  free: number
}

/**
 * "Còn tiêu được" = tiền trong ví − mọi khoản phải trả đã biết. Trừ sớm, cộng muộn: thu/hoàn tiền/chuyển vào
 * ngày tương lai chưa được cộng. Nợ mọi thẻ đều trừ (kể cả thẻ "Không tính vào tổng"); trả góp chỉ trừ kỳ tới.
 * `recurring`: các lần phát sinh định kỳ sắp tới (upcomingRecurringTxs) chưa có trong `txs`.
 */
export function computeSpendable(funds: Fund[], txs: Tx[], recurring: Tx[], goals: SavingsGoal[], refDate: Date = new Date()): Spendable {
  const today = ymd(refDate)
  const cards = new Map(funds.filter(f => f.kind === 'credit').map(f => [f.id!, f]))
  const wallets = getIncludedFunds(funds).filter(f => f.kind !== 'credit')
  const walletIds = new Set(wallets.map(f => f.id!))
  const past = txs.filter(t => t.date <= today)
  const balanceNow = (f: Fund) => f.initialBalance + past.reduce((s, t) => s + effectOn(t, f.id!), 0)

  let laterInstallments = 0
  // Phần gốc của các kỳ góp sau kỳ tới: nằm trong nợ thẻ nhưng chưa phải để dành ngay
  const deferred = (t: Tx) => {
    const st = t.type === 'expense' && t.installment ? computeInstallmentStatus(t, cards.get(t.fundId), refDate) : null
    if (!st || st.isCompleted || !st.totalAmountWithFee) return 0
    const current = st.schedule[st.paidCycles].amount
    laterInstallments += st.remainingBalance - current
    return Math.max(0, Math.round((t.amount * st.remainingBalance) / st.totalAmountWithFee) - current)
  }
  // Tiền sẽ rời khỏi ví/thẻ. Trả nợ thẻ bỏ qua (đã nằm trong nợ thẻ), chuyển giữa các ví trong tổng cũng bỏ qua.
  const outflow = (t: Tx) => {
    if (cards.has(t.fundId)) return t.type === 'expense' ? -effectOn(t, t.fundId) - deferred(t) : 0
    if (!walletIds.has(t.fundId)) return 0
    if (t.type === 'transfer' && t.toFundId != null && (cards.has(t.toFundId) || walletIds.has(t.toFundId))) return 0
    return Math.max(0, -effectOn(t, t.fundId))
  }

  const inWallet = wallets.reduce((s, f) => s + balanceNow(f), 0)
  const cardDebt = [...cards.values()].reduce((sum, f) => {
    const later = past.filter(t => t.fundId === f.id).reduce((s, t) => s + deferred(t), 0)
    return sum + Math.max(0, -balanceNow(f) - later)
  }, 0)
  const scheduled = txs.filter(t => t.date > today).reduce((s, t) => s + outflow(t), 0)
  const recurringOut = recurring.reduce((s, t) => s + outflow(t), 0)

  // Ví ngoài tổng chưa được cộng nên không trừ; đã tiêu lạm vào tiền dành thì chỉ trừ phần còn trong ví
  const allocated = new Map<number, number>()
  for (const g of goals) {
    const id = findSavingsFund(funds, g.savingsFundId)?.id
    if (id != null) allocated.set(id, (allocated.get(id) ?? 0) + Math.max(0, g.allocatedAmount || 0))
  }
  const savings = wallets.reduce((s, f) => s + Math.min(allocated.get(f.id!) ?? 0, Math.max(0, balanceNow(f))), 0)

  const free = inWallet - cardDebt - scheduled - recurringOut - savings
  return { inWallet, cardDebt, scheduled, recurring: recurringOut, savings, laterInstallments, free }
}
