import { addMonths, format, startOfMonth, subDays } from 'date-fns'
import { getAuthUser } from './auth'
import { db, type Tx } from './db'
import { seedDemoData3Months } from './demoData'
import { ymd } from './lib'

/** Bản xem thử theo nhánh: dữ liệu mẫu sát hôm nay, không bao giờ chạm tới tài khoản hay két dữ liệu thật. */
export async function setupPreviewDemo() {
  // Đăng nhập, đồng bộ Firebase và Google Drive đều đi qua fetch → chặn mọi địa chỉ ngoài trang này
  const realFetch = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), location.href)
    return url.origin === location.origin
      ? realFetch(input, init)
      : Promise.reject(new Error('Bản xem thử dùng dữ liệu mẫu, không kết nối tài khoản thật.'))
  }
  if (getAuthUser() || (await db.txs.count()) > 0) return
  await seedDemoData3Months(true)

  const today = new Date()
  const ago = (n: number) => ymd(subDays(today, n))
  const spend = (date: string, amount: number, fundId: number, categoryId: number, note: string, i: number): Tx => ({
    date, type: 'expense', amount, fundId, toFundId: null, categoryId, note, createdAt: Date.parse(date + 'T12:00:00') - i * 60_000,
  })
  const recent = [
    spend(ago(0), 45_000, 1, 3, 'Cà phê sáng', 1),
    spend(ago(0), 85_000, 1, 3, 'Cơm trưa', 2),
    spend(ago(1), 120_000, 2, 4, 'Đổ xăng', 3),
    spend(ago(2), 640_000, 3, 8, 'Áo khoác', 4),
    spend(ago(4), 520_000, 1, 3, 'Ăn tối gia đình', 5),
    spend(ago(6), 380_000, 1, 5, 'Hạt cho mèo', 6),
    spend(ago(9), 760_000, 2, 1, 'Siêu thị', 7),
  ]
  // Ba tháng trước cũng có chi tiêu để có "mức thường"
  const history = [1, 2, 3].flatMap(m => {
    const day = (d: number) => format(addMonths(startOfMonth(today), -m), 'yyyy-MM-') + String(d).padStart(2, '0')
    return [
      spend(day(4), 900_000, 1, 1, 'Siêu thị', 20 + m),
      spend(day(11), 650_000, 1, 3, 'Ăn ngoài', 30 + m),
      spend(day(18), 800_000, 2, 8, 'Mua sắm', 40 + m),
    ]
  })
  await db.txs.bulkAdd([...recent, ...history])
  await db.savingsGoals.add({
    name: 'Du lịch Nhật', icon: '✈️', color: '#3b82f6', targetAmount: 60_000_000, allocatedAmount: 23_000_000,
    savingsFundId: 7, startDate: ago(120), targetDate: ymd(addMonths(today, 6)), createdAt: Date.now(),
  })
}
