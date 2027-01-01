// Dựng lại 4 lỗ hổng số dư (nhật ký 2026-12-29-01) trên app thật, trong trình duyệt trống.
// Dữ liệu giả, Firebase giả trong bộ nhớ, mọi địa chỉ ngoài localhost đều bị chặn.
// Chạy: npx vite --port 5199 --strictPort   rồi   node e2e/balance-holes.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = 'http://localhost:5199/'
const browser = await chromium.launch()
// Mỗi kiểm tra dùng trình duyệt trống riêng nên chạy song song được; in kết quả theo thứ tự ở cuối.
const jobs = []
function check(name, run) {
  jobs.push(
    run().then(
      ({ got, want, info }) => {
        const ok = JSON.stringify(got) === JSON.stringify(want)
        return { ok, text: `${ok ? 'PASS' : 'FAIL'}  ${name}\n      đúng ra: ${JSON.stringify(want)}\n      thực tế: ${JSON.stringify(got)}${info ? `\n      (${info})` : ''}` }
      },
      e => ({ ok: false, text: `ERROR ${name}\n      ${String(e).split('\n').slice(0, 4).join('\n      ')}` }),
    ),
  )
}

const LOGIN = `localStorage.setItem('moneysave_auth_user_v1', JSON.stringify({ uid: 'U1', email: 'test@example.com', idToken: 'T', refreshToken: 'R', expiresAt: Date.now() + 9e9 }))`
/** Một "thiết bị" mới tinh. cloud = Map dùng chung giữa các thiết bị để giả lập két Firebase. */
async function device({ cloud, now, loggedIn = true } = {}) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' })
  await ctx.route(u => u.hostname !== 'localhost', async route => {
    const req = route.request()
    const m = /\/moneysave_users\/U1(?:\/(\w+))?\.json/.exec(req.url())
    if (!cloud || !m) return route.abort()
    const json = body => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) })
    if (req.method() === 'GET') return json(cloud.get(m[1]) ?? null)
    if (req.method() === 'PATCH') for (const [k, v] of Object.entries(req.postDataJSON())) cloud.set(k, v)
    return json({})
  })
  if (cloud && loggedIn) await ctx.addInitScript(LOGIN)
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  if (now) await page.clock.setFixedTime(new Date(now))
  return page
}
async function open(page, hash = '#/') {
  await page.goto(BASE + hash)
  const skip = page.getByRole('button', { name: /Dùng (thử|ngay|không)|Bỏ qua|không cần đăng nhập|offline/i }).first()
  await page.locator('.shell').or(skip).first().waitFor()
  if (!(await page.locator('.shell').count())) await skip.click()
  await page.locator('.shell').waitFor()
}
const inDb = (page, fn, arg) =>
  page.evaluate(`(async () => { const { db } = await import('/src/db.ts'); return (${fn})(db, ${JSON.stringify(arg ?? null)}) })()`)
const tx = (o) => ({ type: 'expense', fundId: 1, toFundId: null, categoryId: 1, note: '', createdAt: 1, ...o })
const cloudNotes = (page, cloud) =>
  page.evaluate(async v => {
    const cs = await import('/src/cloudSync.ts')
    return JSON.parse(await cs.decryptVault(v, cs.getActiveCloudSyncConfig().passphrase)).txs.map(t => t.note).sort()
  }, cloud.get('vault'))
const notes = page => inDb(page, `async db => (await db.txs.toArray()).map(t => t.note).sort()`)

// ---------- (a) Ghi ngay ----------
const rec = { name: 'Tiền nhà', type: 'expense', amount: 5_000_000, fundId: 2, toFundId: null, categoryId: 3, note: '', frequency: 'monthly', dayOfMonth: 28, startDate: '2026-11-01', lastGeneratedDate: '2026-11-28', active: true }
check('(a) Bấm "Ghi ngay" 25/12 cho khoản đến hạn 28/12 → tháng 12 chỉ có 1 khoản', async () => {
  const p = await device({ now: '2026-12-25T10:00:00+07:00' })
  await open(p)
  await inDb(p, `(db, r) => db.recurrings.add(r)`, rec)
  await open(p, '#/budgets')
  await p.getByRole('button', { name: 'Ghi ngay' }).click()
  await p.waitForTimeout(300)
  await p.clock.setFixedTime(new Date('2026-12-28T10:00:00+07:00'))
  await p.reload()
  await p.locator('body').waitFor()
  await p.waitForTimeout(1000)
  return { got: await inDb(p, `async db => (await db.txs.toArray()).map(t => t.date).filter(d => d.startsWith('2026-12')).sort()`), want: ['2026-12-25'] }
})
check('(a2) Đã tự ghi ngày 05/12, rồi sửa khoản định kỳ sang ngày 28 → tháng 12 vẫn chỉ 1 khoản', async () => {
  const p = await device({ now: '2026-12-28T10:00:00+07:00' })
  await open(p)
  const due = await p.evaluate(async r => {
    const { computeDueDates } = await import('/src/db.ts')
    return ['2026-12-05', ...computeDueDates(r, '2026-12-28')]
  }, { ...rec, lastGeneratedDate: '2026-12-05' })
  return { got: due, want: ['2026-12-05'] }
})

// ---------- (b) Hai thiết bị ----------
// Điều kiện đúng (dù sửa bằng cách hỏi hay gộp): khoản của A còn trên Cloud VÀ khoản của B còn trên máy B.
const kept = async (B, cloud) => ({ cloudCoA: (await cloudNotes(B, cloud)).includes('khoản của A'), mayBCoB: (await notes(B)).includes('khoản của B') })
const KEPT = { cloudCoA: true, mayBCoB: true }
async function twoDevices() {
  const cloud = new Map()
  const A = await device({ cloud }), B = await device({ cloud })
  await open(A)
  await inDb(A, `(db, t) => db.txs.add(t)`, tx({ amount: 1, date: '2026-12-01', note: 'gốc' }))
  await A.waitForTimeout(3500)
  await open(B)
  await B.waitForTimeout(3000)
  const start = await notes(B)
  if (start.join() !== 'gốc') throw new Error('B chưa nhận bản đầu: ' + start)
  return { cloud, A, B }
}
check('(b1) A thêm khoản, B (đang mở, chưa kịp nhận) cũng thêm → không mất khoản nào', async () => {
  const { cloud, A, B } = await twoDevices()
  await inDb(A, `(db, t) => db.txs.add(t)`, tx({ amount: 2, date: '2026-12-02', note: 'khoản của A' }))
  await A.waitForTimeout(2500)
  await inDb(B, `(db, t) => db.txs.add(t)`, tx({ amount: 3, date: '2026-12-02', note: 'khoản của B' }))
  await B.waitForTimeout(2500)
  return { got: await kept(B, cloud), want: KEPT }
})
check('(b2) B ghi lúc mất mạng TRƯỚC, A ghi SAU, B có mạng lại → không mất khoản nào', async () => {
  const { cloud, A, B } = await twoDevices()
  await B.context().setOffline(true)
  await inDb(B, `(db, t) => db.txs.add(t)`, tx({ amount: 3, date: '2026-12-02', note: 'khoản của B' }))
  await B.waitForTimeout(2500)
  await inDb(A, `(db, t) => db.txs.add(t)`, tx({ amount: 2, date: '2026-12-02', note: 'khoản của A' }))
  await A.waitForTimeout(2500)
  await B.context().setOffline(false)
  await B.waitForTimeout(3000)
  return { got: await kept(B, cloud), want: KEPT }
})
check('(b3) Cloud có dữ liệu; máy mới dùng thử ghi 1 khoản rồi mới đăng nhập → dữ liệu Cloud còn nguyên', async () => {
  const cloud = new Map()
  const A = await device({ cloud })
  await open(A)
  for (const note of ['khoản của A', 'lương', 'tiền nhà']) await inDb(A, `(db, t) => db.txs.add(t)`, tx({ amount: 1, date: '2026-12-01', note }))
  await A.waitForTimeout(3500)
  const before = await cloudNotes(A, cloud)
  const C = await device({ cloud, loggedIn: false })
  await open(C)
  await inDb(C, `(db, t) => db.txs.add(t)`, tx({ amount: 2, date: '2026-12-02', note: 'dùng thử' }))
  await C.waitForTimeout(300)
  await C.evaluate(LOGIN)
  await C.reload()
  await C.waitForTimeout(3500)
  return { got: await cloudNotes(A, cloud), want: before }
})
check('(đối chứng) Hai máy sửa lần lượt, có đồng bộ ở giữa → đủ cả hai khoản', async () => {
  const { cloud, A, B } = await twoDevices()
  await inDb(A, `(db, t) => db.txs.add(t)`, tx({ amount: 2, date: '2026-12-02', note: 'khoản của A' }))
  await A.waitForTimeout(2500)
  await B.evaluate(() => window.dispatchEvent(new Event('focus')))
  await B.waitForTimeout(1500)
  await inDb(B, `(db, t) => db.txs.add(t)`, tx({ amount: 3, date: '2026-12-02', note: 'khoản của B' }))
  await B.waitForTimeout(2500)
  return { got: await cloudNotes(A, cloud), want: ['gốc', 'khoản của A', 'khoản của B'] }
})

// ---------- (c) Ví chọn sẵn ----------
async function txForm(setup) {
  const p = await device()
  await open(p)
  await inDb(p, setup)
  await p.waitForTimeout(300)
  await p.locator('.ml-fab-pill').click()
  await p.locator('.dl-row', { hasText: 'Trả bằng' }).waitFor()
  await p.waitForTimeout(1000) // chờ danh sách ví nạp xong
  return p
}
const pick = async (p, row, name) => {
  await p.locator('.dl-row', { hasText: row }).click()
  await p.locator('.dl-list button', { hasText: name }).last().click()
  await p.waitForTimeout(200)
}
const wallet = async p => (await p.locator('.dl-row', { hasText: 'Trả bằng' }).locator('.vl').innerText()).replace(/^\S+\s/, '')
check('(c1) App chưa có căn cứ nào về ví → không tự điền ví đầu danh sách', async () => {
  const p = await txForm(`async () => {}`)
  return { got: (await p.locator('.dl-row', { hasText: 'Trả bằng' }).locator('.vl').innerText()).replace(/^Chọn.*/, '(chờ chọn)'), want: '(chờ chọn)' }
})
check('(c2) Tự tay chọn ví "Ngân hàng", rồi chọn nhóm có ví gắn sẵn → vẫn là "Ngân hàng"', async () => {
  const p = await txForm(`db => db.categories.update(2, { fundId: 1 })`)
  await pick(p, 'Trả bằng', 'Ngân hàng')
  await pick(p, 'Nhóm', 'Di chuyển')
  return { got: await wallet(p), want: 'Ngân hàng' }
})
check('(c3) Bấm nhầm nhóm gắn "Quỹ Chính", đổi sang nhóm luôn trả bằng "Ngân hàng" → ví đổi theo', async () => {
  const p = await txForm(`async db => {
    await db.categories.update(2, { fundId: 1 })
    const d = new Date().toLocaleDateString('sv')
    await db.txs.add({ type: 'expense', amount: 9, date: d, fundId: 2, toFundId: null, categoryId: 3, note: '', createdAt: 1 })
  }`)
  await pick(p, 'Nhóm', 'Di chuyển')
  await pick(p, 'Nhóm', 'Nhà cửa')
  return { got: await wallet(p), want: 'Ngân hàng' }
})
check('(c4) Nhóm gắn với ví đã lưu trữ → không được ghi vào ví lưu trữ', async () => {
  const p = await txForm(`async db => {
    const id = await db.funds.add({ name: 'Ví cũ', icon: '👛', color: '#000', initialBalance: 0, kind: 'cash', archived: true })
    await db.categories.update(2, { fundId: id })
  }`)
  await pick(p, 'Nhóm', 'Di chuyển')
  const shown = await p.locator('.dl-row', { hasText: 'Trả bằng' }).locator('.vl').innerText()
  await p.locator('.dl-amt').click()
  await p.locator('.ml-keypad-btn', { hasText: /^5$/ }).click()
  await p.locator('.btn-xong').click()
  await p.locator('.sheet .dl-foot .btn.pri').click()
  await p.waitForTimeout(400)
  return { got: await inDb(p, `async db => { const t = await db.txs.toArray(); return t.length ? (await db.funds.get(t[0].fundId)).name : '(chưa lưu)' }`), want: '(chưa lưu)', info: `ô ví trên màn hình hiện "${shown}"` }
})

// ---------- (d) Khoản ghi trước ----------
check('(d) Ngân hàng thật 1.000.000, có khoản ghi trước 300.000 cho 05/01; chỉnh số dư = 1.000.000 hôm nay → sau 05/01 còn 700.000', async () => {
  const p = await device({ now: '2026-12-29T10:00:00+07:00' })
  await open(p)
  await inDb(p, `async db => {
    await db.funds.update(2, { initialBalance: 1000000 })
    await db.txs.add({ type: 'expense', amount: 300000, date: '2027-01-05', fundId: 2, toFundId: null, categoryId: 1, note: 'ghi trước', createdAt: 1 })
  }`)
  await open(p, '#/accounts')
  const row = p.locator('.ov-row', { hasText: 'Ngân hàng' })
  const shown = await row.locator('b').last().innerText()
  await row.click()
  await p.getByRole('button', { name: 'Chỉnh số dư' }).click()
  const inBook = await p.locator('.dl-row', { hasText: 'Đang ghi trong sổ' }).locator('.vl').innerText()
  await p.locator('.dl-amt').click()
  for (let i = 0; i < 6; i++) await p.locator('.ml-keypad-btn[aria-label="Xoá ký tự"]').click()
  for (const k of '1000000') await p.locator('.ml-keypad-btn', { hasText: new RegExp(`^${k}$`) }).click()
  await p.locator('.btn-xong').click()
  const diff = await p.locator('.dl-row', { hasText: 'Chênh lệch' }).first().locator('.vl').innerText()
  await p.getByRole('button', { name: 'Lưu' }).last().click()
  await p.waitForTimeout(400)
  return {
    got: await inDb(p, `async db => { const { effectOn } = await import('/src/lib.ts'); return (await db.txs.toArray()).reduce((s, t) => s + effectOn(t, 2), 1000000) }`),
    want: 700000,
    info: `trang Ví hiện ${shown}; "Đang ghi trong sổ" ${inBook}; app tự ghi khoản điều chỉnh ${diff}`,
  }
})

const results = (await Promise.all(jobs)).map(r => (console.log(r.text), r.ok))
await browser.close()
console.log(`\n${results.filter(Boolean).length}/${results.length} đạt`)
process.exitCode = results.every(Boolean) ? 0 : 1
