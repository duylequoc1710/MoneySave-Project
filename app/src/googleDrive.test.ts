import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { backupContentHash, backupDateFromName, buildMultipartBody, driveBackupDue, driveBackupName, driveQ, pickFilesToPrune, sortBackups, uploadDriveBackup } from './googleDrive.ts'

describe('Google Drive (S4a): quy ước tên file & dọn bản cũ', () => {
  it('Tên file theo ngày địa phương, đọc lại được ngày', () => {
    assert.equal(driveBackupName(new Date(2026, 0, 5, 23, 59)), 'MoneySave-2026-01-05.json')
    assert.equal(backupDateFromName('MoneySave-2026-01-05.json'), '2026-01-05')
    assert.equal(backupDateFromName('MoneySave-SaoLuu.json'), null)
    assert.equal(backupDateFromName('ghi-chu.txt'), null)
  })
  it('Sắp xếp mới nhất trước, bỏ file lạ', () => {
    const files = [
      { id: 'a', name: 'MoneySave-2026-11-01.json' },
      { id: 'x', name: 'anh-cua-toi.jpg' },
      { id: 'c', name: 'MoneySave-2026-11-16.json' },
      { id: 'b', name: 'MoneySave-2026-11-10.json' },
    ]
    assert.deepEqual(sortBackups(files).map(f => f.id), ['c', 'b', 'a'])
  })
  it('Chỉ xoá bản cũ vượt quá số lượng giữ lại; không bao giờ xoá file không đúng quy ước', () => {
    const files = Array.from({ length: 33 }, (_, i) => ({ id: `f${i}`, name: `MoneySave-2026-10-${String(i + 1).padStart(2, '0')}.json` }))
      .slice(0, 31)
      .concat([{ id: 'odd', name: 'MoneySave-SaoLuu.json' }])
    const pruned = pickFilesToPrune(files, 30)
    assert.deepEqual(pruned, ['f0'])
    assert.deepEqual(pickFilesToPrune(files.slice(0, 5), 30), [])
    assert.ok(!pickFilesToPrune(files, 0).includes('odd'))
  })
  it('Thân multipart đúng định dạng; escape truy vấn', () => {
    const body = buildMultipartBody({ name: 'x.json' }, '{"a":1}', 'B')
    assert.equal(body, '--B\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"x.json"}\r\n--B\r\nContent-Type: application/json\r\n\r\n{"a":1}\r\n--B--')
    assert.equal(driveQ("Bob's \\ dir"), "Bob\\'s \\\\ dir")
  })
})

describe('Google Drive: không nhắc / không tạo file thừa khi dùng nhiều thiết bị', () => {
  const H = 3600_000
  it('Chỉ nhắc khi quá 24 giờ VÀ dữ liệu đã đổi sau bản sao lưu gần nhất', () => {
    const now = 1000 * H
    assert.equal(driveBackupDue({ lastBackupAt: null, changedAt: 0, now }), true)
    assert.equal(driveBackupDue({ lastBackupAt: now - 2 * H, changedAt: now - H, now }), false)
    assert.equal(driveBackupDue({ lastBackupAt: now - 50 * H, changedAt: now - 60 * H, now }), false)
    assert.equal(driveBackupDue({ lastBackupAt: now - 50 * H, changedAt: now - H, now }), true)
  })
  it('Cùng dữ liệu, khác giờ xuất → cùng hash; bản mới nhất giống hệt → không ghi gì lên Drive; dữ liệu đổi → có ghi', async () => {
    const a = '{"app":"MoneyGo","exportedAt":"2026-12-24T01:00:00Z","txs":[1]}'
    const b = a.replace('24T01', '25T09')
    const hash = await backupContentHash(a)
    assert.equal(await backupContentHash(b), hash)
    assert.notEqual(await backupContentHash(a.replace('[1]', '[2]')), hash)
    const writes: string[] = []
    const real = globalThis.fetch
    globalThis.fetch = (async (url: string, init: RequestInit = {}) => {
      if (init.method) writes.push(init.method)
      const files = url.includes('mimeType')
        ? [{ id: 'dir', name: 'MoneySave Backup' }]
        : [{ id: 'f1', name: 'MoneySave-2026-12-24.json', appProperties: { hash } }]
      return new Response(JSON.stringify({ files }), { headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
    try {
      const now = new Date(2026, 11, 25)
      assert.equal((await uploadDriveBackup('t', b, now)).unchanged, true)
      assert.deepEqual(writes, [])
      assert.ok(!(await uploadDriveBackup('t', b.replace('[1]', '[2]'), now)).unchanged)
      assert.deepEqual(writes, ['POST'])
    } finally {
      globalThis.fetch = real
    }
  })
})
