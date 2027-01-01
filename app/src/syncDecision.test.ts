import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { decideSync, txsOnlyIn } from './cloudSync.ts'
import { computeDueDates, dueDateForEarlyEntry, getNextOccurrence, type RecurringTx, type Tx } from './db.ts'

describe('decideSync – không tự bỏ thay đổi của bên nào', () => {
  const remote = (updatedAt: number, deviceId = 'B') => ({ updatedAt, deviceId })
  const local = (lastSync: number, localMut: number, hasData = true) => ({ lastSync, localMut, hasData, deviceId: 'A' })

  it('chỉ một bên thay đổi → kéo hoặc đẩy; không bên nào → giữ nguyên', () => {
    assert.equal(decideSync(null, local(0, 0, false)), 'push')
    assert.equal(decideSync(remote(200), local(100, 90)), 'pull')
    assert.equal(decideSync(remote(100), local(100, 150)), 'push')
    assert.equal(decideSync(remote(100), local(100, 90)), 'noop')
    assert.equal(decideSync(remote(200, 'A'), local(100, 90)), 'noop')
  })
  it('cả hai cùng thay đổi → hỏi, bất kể bên nào sửa sau', () => {
    assert.equal(decideSync(remote(200), local(100, 250)), 'conflict')
    assert.equal(decideSync(remote(200), local(100, 150)), 'conflict')
  })
  it('máy mới đăng nhập: trống → kéo về; đã ghi giao dịch → hỏi', () => {
    assert.equal(decideSync(remote(200), local(0, 300, false)), 'pull')
    assert.equal(decideSync(remote(200), local(0, 300)), 'conflict')
    assert.equal(decideSync(remote(200, 'A'), local(0, 300)), 'conflict') // đổi tài khoản rồi đổi lại trên cùng máy
  })
  it('txsOnlyIn so theo nội dung, đếm đúng các khoản giống hệt nhau', () => {
    const t = (id: number, note: string): Tx => ({ id, date: '2026-12-02', type: 'expense', amount: 30_000, fundId: 1, note, createdAt: id })
    assert.deepEqual(txsOnlyIn([t(1, 'cà phê'), t(2, 'cà phê'), t(3, 'xăng')], [t(9, 'cà phê'), t(3, 'cơm')]).map(x => x.id), [2, 3])
  })
})

describe('"Ghi ngay" và tự ghi định kỳ không ghi hai lần', () => {
  const rec = (o: Partial<RecurringTx>): RecurringTx => ({
    id: 1, name: 'Tiền nhà', type: 'expense', amount: 1, fundId: 1, note: '', frequency: 'monthly', dayOfMonth: 28,
    startDate: '2026-11-01', lastGeneratedDate: '2026-11-28', active: true, ...o,
  })
  const early = (r: RecurringTx, today: string) => ({ ...r, lastGeneratedDate: dueDateForEarlyEntry(r, today) })

  it('ghi sớm trong tháng, hoặc cuối tháng cho kỳ đầu tháng sau', () => {
    const a = early(rec({}), '2026-12-25')
    assert.equal(a.lastGeneratedDate, '2026-12-28')
    assert.deepEqual(computeDueDates(a, '2027-01-28'), ['2027-01-28'])
    assert.equal(getNextOccurrence(a, '2026-12-25'), '2027-01-28')
    const b = early(rec({ dayOfMonth: 1, lastGeneratedDate: '2026-12-01' }), '2026-12-30')
    assert.deepEqual(computeDueDates(b, '2027-02-01'), ['2027-02-01'])
  })
  it('hàng tuần: chỉ bỏ đúng kỳ tới, giữ nguyên thứ trong tuần; khoản đang tắt không bị ghi bù', () => {
    const w = early(rec({ frequency: 'weekly', dayOfMonth: undefined, startDate: '2026-12-07', lastGeneratedDate: '2026-12-14' }), '2026-12-19')
    assert.equal(w.lastGeneratedDate, '2026-12-21')
    assert.deepEqual(computeDueDates(w, '2026-12-28'), ['2026-12-28'])
    const off = early(rec({ active: false, lastGeneratedDate: '2026-06-28', startDate: '2026-01-01' }), '2026-12-25')
    assert.deepEqual(computeDueDates({ ...off, active: true }, '2026-12-31'), [])
  })
  it('đổi "Vào ngày" sau khi tháng đó đã ghi → không ghi thêm; dữ liệu cũ do "Ghi ngay" bản trước để lại cũng vậy', () => {
    assert.deepEqual(computeDueDates(rec({ lastGeneratedDate: '2026-12-05' }), '2027-01-28'), ['2027-01-28'])
  })
})
