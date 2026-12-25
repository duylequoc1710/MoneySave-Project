import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  analyzeCreditFund,
  analyzeSavingsGoal,
  buildCalendarWeekBuckets,
  computeDefaultFirstStatementDate,
  computeInstallmentStatus,
  findSavingsFund,
  fmtDmy,
  monthLabel,
  buildCsvContent,
  buildExcelXml,
  computeTotalBalance,
  effectOn,
  filterReportableTxs,
  isBalanceAdjustment,
  getIncludedFunds,
  groupCategoriesHierarchy,
  getCategoryFullName,
  getMonthTabLabel,
  evaluateKeypadExpression,
  formatKeypadDisplay,
  money,
  moneyShort,
  resolveTimeRange,
  ymd,
  monthKey,
  shiftMonth,
  rankFrequentCategories,
  lastFundForCategory,
  frequentAmounts,
  defaultTxDate,
  txTimeLabel,
} from './lib.ts'
import {
  computeDueDates,
  exportAll,
  getNextOccurrence,
  importAll,
  type Budget,
  type Category,
  type Fund,
  type RecurringTx,
  type SavingsGoal,
  type Tx,
} from './db.ts'
import {
  decryptVault,
  deriveVaultDocId,
  encryptVault,
  getActiveCloudSyncConfig,
  parseFirebaseConfigInput,
} from './cloudSync.ts'
import { auditData } from './dataAudit.ts'
import { computeSmartInsights } from './smartInsights.ts'
import { signInWithEmail, signUpWithEmail } from './auth.ts'

describe('effectOn – tính số dư quỹ theo giao dịch', () => {
  const baseTx = { date: '2026-10-24', note: '', createdAt: 1 }

  it('income cộng tiền đúng vào quỹ nhận và không ảnh hưởng quỹ khác', () => {
    const tx: Tx = { ...baseTx, type: 'income', amount: 5_000_000, fundId: 1 }
    assert.equal(effectOn(tx, 1), 5_000_000)
    assert.equal(effectOn(tx, 2), 0)
  })

  it('expense trừ tiền đúng khỏi quỹ chi và không ảnh hưởng quỹ khác', () => {
    const tx: Tx = { ...baseTx, type: 'expense', amount: 120_000, fundId: 1 }
    assert.equal(effectOn(tx, 1), -120_000)
    assert.equal(effectOn(tx, 2), 0)
  })

  it('transfer trừ tiền quỹ nguồn, cộng tiền quỹ đích và bảo toàn tổng số dư (= 0)', () => {
    const tx: Tx = { ...baseTx, type: 'transfer', amount: 2_000_000, fundId: 1, toFundId: 2 }
    assert.equal(effectOn(tx, 1), -2_000_000)
    assert.equal(effectOn(tx, 2), 2_000_000)
    assert.equal(effectOn(tx, 3), 0)
    assert.equal(effectOn(tx, 1) + effectOn(tx, 2) + effectOn(tx, 3), 0)
  })
})

describe('Định dạng tiền tệ & ngày tháng', () => {
  it('money & moneyShort định dạng đúng chuẩn VND', () => {
    assert.match(money(1500000), /1,500,000\s*₫/)
    assert.equal(moneyShort(500), '500')
    assert.equal(moneyShort(45_000), '45k')
    assert.equal(moneyShort(2_500_000), '2.5 M')
    assert.equal(moneyShort(3_000_000_000), '3 tỷ')
  })

  it('ymd, monthKey, shiftMonth xử lý đúng ngày và chuyển tháng tương lai/quá khứ', () => {
    const d = new Date(2026, 9, 24) // 2026-10-24 local
    assert.equal(ymd(d), '2026-10-24')
    assert.equal(monthKey(d), '2026-10')
    assert.equal(monthKey(shiftMonth(d, 2)), '2026-12')
    assert.equal(monthKey(shiftMonth(d, -1)), '2026-09')
  })

  it('getMonthTabLabel định dạng nhãn trượt cửa sổ chuẩn MoneySave', () => {
    const now = new Date(2026, 9, 1) // 10/2026
    assert.equal(getMonthTabLabel(new Date(2026, 9, 1), now), 'THÁNG NÀY')
    assert.equal(getMonthTabLabel(new Date(2026, 8, 1), now), 'THÁNG TRƯỚC')
    assert.equal(getMonthTabLabel(new Date(2026, 10, 1), now), 'TƯƠNG LAI')
    assert.equal(getMonthTabLabel(new Date(2026, 7, 1), now), '08/2026')
    assert.equal(getMonthTabLabel(new Date(2026, 5, 1), now), '06/2026')
    assert.equal(getMonthTabLabel(new Date(2027, 0, 1), now), '01/2027')
  })

  it('evaluateKeypadExpression & formatKeypadDisplay tính toán và định dạng chuẩn dấu phân cách', () => {
    // Định dạng số nguyên và số thập phân
    assert.equal(formatKeypadDisplay('90000'), '90,000')
    assert.equal(formatKeypadDisplay('90000.'), '90,000.')
    assert.equal(formatKeypadDisplay('90000.5'), '90,000.5')
    assert.equal(formatKeypadDisplay('1500000.75'), '1,500,000.75')
    assert.equal(formatKeypadDisplay('0'), '0')
    assert.equal(formatKeypadDisplay(''), '0')

    // Định dạng biểu thức toán học
    assert.equal(formatKeypadDisplay('50000+40000'), '50,000 + 40,000')
    assert.equal(formatKeypadDisplay('100000-15000'), '100,000 - 15,000')
    assert.equal(formatKeypadDisplay('20000×3'), '20,000 × 3')

    // Đánh giá biểu thức tính toán
    assert.equal(evaluateKeypadExpression('90000'), 90000)
    assert.equal(evaluateKeypadExpression('90000.5'), 90000.5)
    assert.equal(evaluateKeypadExpression('50000+40000'), 90000)
    assert.equal(evaluateKeypadExpression('100000-15000'), 85000)
    assert.equal(evaluateKeypadExpression('20000×3'), 60000)
    assert.equal(evaluateKeypadExpression('100000÷2'), 50000)
    assert.equal(evaluateKeypadExpression('50000+40000*2'), 130000) // nhân chia trước
    assert.equal(evaluateKeypadExpression('90000+'), 90000) // bỏ qua toán tử cuối chưa xong
    assert.equal(evaluateKeypadExpression(''), 0)
  })
})

describe('Giao dịch định kỳ (computeDueDates & getNextOccurrence)', () => {
  it('Tự động tính các kỳ hóa đơn hàng tháng từ ngày bắt đầu đến hôm nay và không lặp lại kỳ đã chạy', () => {
    const rec: RecurringTx = {
      id: 1,
      name: 'Tiền Internet',
      type: 'expense',
      amount: 300_000,
      fundId: 1,
      categoryId: 1,
      note: 'FPT',
      frequency: 'monthly',
      dayOfMonth: 15,
      startDate: '2026-08-10',
      lastGeneratedDate: null,
      active: true,
    }
    const due = computeDueDates(rec, '2026-10-24')
    assert.deepEqual(due, ['2026-08-15', '2026-09-15', '2026-10-15'])

    // Sau khi đã chạy tới 2026-10-15, gọi lại trong cùng ngày 2026-10-24 không sinh thêm
    const recAfter = { ...rec, lastGeneratedDate: '2026-10-15' }
    assert.deepEqual(computeDueDates(recAfter, '2026-10-24'), [])
    assert.equal(getNextOccurrence(recAfter, '2026-10-24'), '2026-11-15')
  })

  it('Xử lý đúng ngày 31 cho các tháng thiếu (ví dụ tháng 2 và tháng 9)', () => {
    const rec: RecurringTx = {
      id: 2,
      name: 'Tiền nhà',
      type: 'expense',
      amount: 6_000_000,
      fundId: 1,
      categoryId: 1,
      note: '',
      frequency: 'monthly',
      dayOfMonth: 31,
      startDate: '2026-02-01',
      lastGeneratedDate: null,
      active: true,
    }
    const due = computeDueDates(rec, '2026-04-30')
    assert.deepEqual(due, ['2026-02-28', '2026-03-31', '2026-04-30'])
  })

  it('Ngừng tự động phát sinh giao dịch định kỳ khi Ví ở trạng thái Lưu trữ (archived = true)', () => {
    const rec: RecurringTx = {
      id: 3,
      name: 'Hoá đơn định kỳ',
      type: 'expense',
      amount: 500_000,
      fundId: 1,
      categoryId: 1,
      note: '',
      frequency: 'monthly',
      dayOfMonth: 10,
      startDate: '2026-09-01',
      lastGeneratedDate: null,
      active: true,
    }
    assert.deepEqual(computeDueDates(rec, '2026-10-24', true), [])
  })
})

describe('Tính năng Ví: Không tính vào tổng (excludeFromTotal) & Không tính vào báo cáo (excludeFromReport)', () => {
  const funds: Fund[] = [
    { id: 1, name: 'Quỹ Chính', icon: '👛', color: '#f97316', initialBalance: 60_000_000, excludeFromTotal: false },
    { id: 2, name: 'Investing', icon: '💰', color: '#10b981', initialBalance: 159_506_700, excludeFromTotal: true },
    { id: 3, name: 'Saving LT', icon: '🪙', color: '#14b8a6', initialBalance: 23_000_000, excludeFromTotal: true },
  ]

  const txs: Tx[] = [
    // Giao dịch chi ở Quỹ Chính (Tính vào tổng)
    { id: 1, type: 'expense', amount: 1_000_000, date: '2026-10-10', fundId: 1, categoryId: 1, note: 'Ăn uống', createdAt: 1 },
    // Giao dịch thu ở ví Investing (Không tính vào tổng)
    { id: 2, type: 'income', amount: 4_500_000, date: '2026-10-18', fundId: 2, categoryId: 12, note: 'Cổ tức', createdAt: 2 },
    // Giao dịch Điều chỉnh số dư ở Quỹ Chính (excludeFromReport = true)
    {
      id: 3,
      type: 'income',
      amount: 1_871_584,
      date: '2026-10-24',
      fundId: 1,
      categoryId: null,
      note: 'Điều chỉnh số dư',
      createdAt: 3,
      excludeFromReport: true,
    },
  ]

  it('Khi xem Tổng cộng (fundFilter = 0), số dư và danh sách ví loại bỏ hoàn toàn các ví bật Không tính vào tổng', () => {
    const included = getIncludedFunds(funds, 0)
    assert.equal(included.length, 1)
    assert.equal(included[0].name, 'Quỹ Chính')

    // Số dư Quỹ Chính = 60,000,000 - 1,000,000 + 1,871,584 (điều chỉnh số dư vẫn cập nhật số dư ví!) = 60,871,584
    assert.equal(computeTotalBalance(funds, txs, 0), 60_871_584)

    // Khi xem riêng ví Investing (fundFilter = 2), số dư của riêng ví đó vẫn tính đầy đủ: 159,506,700 + 4,500,000
    assert.equal(computeTotalBalance(funds, txs, 2), 164_006_700)
  })

  it('Báo cáo tổng hợp loại bỏ cả giao dịch của ví Không tính vào tổng LẪN giao dịch bật Không tính vào báo cáo', () => {
    const reportAll = filterReportableTxs(txs, funds, 0)
    // Chỉ còn lại duy nhất giao dịch id=1 (Ăn uống 1,000,000 ở Quỹ Chính); id=2 (Investing) và id=3 (Điều chỉnh số dư) đều bị loại
    assert.deepEqual(reportAll.map(t => t.id), [1])

    // Nhưng khi xem báo cáo của riêng ví Investing (fundFilter = 2) thì giao dịch id=2 được hiển thị
    const reportInvesting = filterReportableTxs(txs, funds, 2)
    assert.deepEqual(reportInvesting.map(t => t.id), [2])
  })

  it('Chỉ ẩn khoản thu/chi cân đối số dư khỏi danh sách; chuyển tiền và tiết kiệm vẫn hiện, số dư giữ nguyên', () => {
    const transfer: Tx = { ...txs[0], id: 4, type: 'transfer', toFundId: 2, excludeFromReport: true }
    const saving: Tx = { ...transfer, id: 5, toFundId: 1, savingsAction: 'allocate' }
    const all = [...txs, transfer, saving]
    assert.deepEqual(all.filter(isBalanceAdjustment).map(t => t.id), [3])
    assert.equal(computeTotalBalance(funds, all, 0), 59_871_584) // vẫn cộng khoản điều chỉnh 1,871,584
  })
})

describe('Phân tích Quỹ tín dụng – Xài trước trả sau (analyzeCreditFund)', () => {
  const creditFund: Fund = {
    id: 10,
    name: 'VIB Cash Back',
    icon: '💳',
    color: '#8b5cf6',
    initialBalance: 0,
    kind: 'credit',
    creditLimit: 50_000_000,
    statementDay: 20,
    dueDay: 5,
  }

  it('Tính đúng dư nợ, hạn mức còn lại, ngày chốt sao kê, hạn thanh toán và thời gian miễn lãi tối ưu', () => {
    const txs: Tx[] = [
      {
        id: 1,
        type: 'expense',
        amount: 4_000_000,
        date: '2026-10-22',
        fundId: 10,
        categoryId: 1,
        note: 'Mua đồ',
        createdAt: 1,
      },
    ]
    // Ngày tham chiếu: 24/10/2026 (vừa qua ngày chốt sao kê 20/10 được 4 ngày)
    const info = analyzeCreditFund(creditFund, txs, new Date(2026, 9, 24))
    assert.equal(info.debt, 4_000_000)
    assert.equal(info.availableCredit, 46_000_000)
    assert.equal(info.lastStatementDate, '2026-10-20')
    assert.equal(info.nextStatementDate, '2026-11-20')
    assert.equal(info.daysUntilStatement, 27)
    // Hạn thanh toán của kỳ 20/10 là 05/11/2026 (còn 12 ngày)
    assert.equal(info.nextDueDate, '2026-11-05')
    assert.equal(info.daysUntilDue, 12)
    // Giao dịch ngày 24/10 rơi vào kỳ sao kê 20/11 và hạn trả là 05/12 -> miễn lãi 42 ngày!
    assert.equal(info.interestFreeDaysToday, 42)
    assert.equal(info.statusTag, 'optimal')
  })

  it('Tách bạch dư nợ kỳ đã chốt (05/11) và chi tiêu kỳ mới (20/10 -> 20/11, hạn TT 05/12) để không báo động giả', () => {
    const demoCreditCard: Fund = {
      id: 11,
      name: 'Thẻ Tín Dụng Demo',
      icon: '💳',
      color: '#8b5cf6',
      initialBalance: 0,
      kind: 'credit',
      creditLimit: 50_000_000,
      statementDay: 20,
      dueDay: 5,
      excludeFromTotal: true,
    }
    const txs: Tx[] = [
      {
        id: 1,
        type: 'expense',
        amount: 500_000,
        date: '2026-10-28',
        fundId: 11,
        categoryId: 1,
        note: 'Siêu thị kỳ tháng 11',
        createdAt: 1,
      },
    ]
    // Hôm nay là 01/11/2026 (còn 4 ngày tới 05/11, nhưng kỳ 20/10 không nợ đồng nào, 500,000 ₫ thuộc kỳ 20/10 -> 20/11 hạn trả 05/12)
    const info = analyzeCreditFund(demoCreditCard, txs, new Date(2026, 10, 1))
    assert.equal(info.debt, 500_000)
    assert.equal(info.currentCycleSpend, 500_000)
    assert.equal(info.previousStatementDebt, 0)
    assert.equal(info.nextDueDate, '2026-11-05')
    assert.equal(info.nextCycleDueDate, '2026-12-05')
    assert.notEqual(info.statusTag, 'due-soon')
    assert.ok(info.advice.includes('05/12/2026'))

    // Ngược lại, nếu có khoản chi từ 15/10/2026 (trước ngày chốt 20/10) chưa thanh toán thì phải cảnh báo đỏ due-soon cho hạn 05/11/2026
    const txsWithOldDebt: Tx[] = [
      ...txs,
      {
        id: 2,
        type: 'expense',
        amount: 1_200_000,
        date: '2026-10-15',
        fundId: 11,
        categoryId: 1,
        note: 'Chi kỳ tháng 10 chưa trả',
        createdAt: 2,
      },
    ]
    const infoUnpaid = analyzeCreditFund(demoCreditCard, txsWithOldDebt, new Date(2026, 10, 1))
    assert.equal(infoUnpaid.previousStatementDebt, 1_200_000)
    assert.equal(infoUnpaid.statusTag, 'due-soon')
    assert.ok(infoUnpaid.advice.includes('05/11/2026'))
  })

  it('Chuyển đổi giao dịch thẻ tín dụng sang trả góp kỳ hạn 3, 6, 12, 24 tháng và tính đúng số kỳ còn lại', () => {
    const firstStmt = computeDefaultFirstStatementDate('2026-10-25', 20)
    assert.equal(firstStmt, '2026-11-20')

    const tx12m: Tx = {
      id: 99,
      type: 'expense',
      amount: 12_000_000,
      date: '2026-10-25',
      fundId: 10,
      categoryId: 1,
      note: 'Mua iPad trả góp',
      createdAt: 99,
      installment: {
        termMonths: 12,
        startDate: '2026-10-26',
        firstStatementDate: firstStmt,
        conversionFeePct: 0,
        monthlyAmount: 1_000_000,
        totalAmountWithFee: 12_000_000,
        paidCyclesManual: 3,
      },
    }

    const st = computeInstallmentStatus(tx12m, creditFund, new Date(2026, 10, 1))
    assert.ok(st)
    assert.equal(st.termMonths, 12)
    assert.equal(st.monthlyAmount, 1_000_000)
    assert.equal(st.paidCycles, 3)
    assert.equal(st.remainingCycles, 9)
    assert.equal(st.paidAmount, 3_000_000)
    assert.equal(st.remainingBalance, 9_000_000)
    assert.equal(st.firstStatementDate, '2026-11-20')
    assert.equal(st.firstDueDate, '2026-12-05')
    assert.equal(st.finalStatementDate, '2027-10-20')
    assert.equal(st.finalDueDate, '2027-11-05')
  })
})

function createMockStore(initial?: {
  funds?: Fund[]
  categories?: Category[]
  txs?: Tx[]
  budgets?: Budget[]
  recurrings?: RecurringTx[]
}) {
  const makeTable = <T,>(arr: T[]) => {
    let data = [...arr]
    return {
      toArray: async () => [...data],
      clear: async () => {
        data = []
      },
      bulkAdd: async (items: T[]) => {
        data.push(...items)
      },
    }
  }
  const store = {
    funds: makeTable<Fund>(initial?.funds ?? []),
    categories: makeTable<Category>(initial?.categories ?? []),
    txs: makeTable<Tx>(initial?.txs ?? []),
    budgets: makeTable<Budget>(initial?.budgets ?? []),
    recurrings: makeTable<RecurringTx>(initial?.recurrings ?? []),
    transaction: async (_mode: string, ...args: unknown[]) => {
      const cb = args[args.length - 1] as () => Promise<void>
      await cb()
    },
  }
  return store as unknown as NonNullable<Parameters<typeof importAll>[1]>
}

describe('Sao lưu & khôi phục dữ liệu (exportAll / importAll)', () => {
  it('Sao lưu rồi khôi phục sang kho dữ liệu khác giữ nguyên 100% quỹ, nhóm, giao dịch, ngân sách và định kỳ', async () => {
    const src = createMockStore({
      funds: [
        {
          id: 1,
          name: 'Thẻ Tín Dụng',
          icon: '💳',
          color: '#8b5cf6',
          initialBalance: 0,
          kind: 'credit',
          creditLimit: 30_000_000,
          statementDay: 20,
          dueDay: 5,
        },
      ],
      categories: [{ id: 1, name: 'Ăn uống', type: 'expense', icon: '🍜', color: '#f97316', fundId: 1 }],
      txs: [
        {
          id: 1,
          type: 'expense',
          amount: 55_000,
          date: '2026-10-24',
          fundId: 1,
          categoryId: 1,
          note: 'Phở bò',
          createdAt: 1700000000000,
        },
      ],
      budgets: [{ id: 1, categoryId: 1, limit: 3_000_000 }],
      recurrings: [
        {
          id: 1,
          name: 'Netflix',
          type: 'expense',
          amount: 260_000,
          fundId: 1,
          categoryId: 1,
          note: '',
          frequency: 'monthly',
          dayOfMonth: 10,
          startDate: '2026-10-01',
          lastGeneratedDate: '2026-10-10',
          active: true,
        },
      ],
    })

    const json = await exportAll(src)
    const parsed = JSON.parse(json)
    assert.equal(parsed.app, 'MoneyGo')
    assert.equal(parsed.version, 2)

    const dest = createMockStore()
    await importAll(json, dest)

    assert.deepEqual(await dest.funds.toArray(), await src.funds.toArray())
    assert.deepEqual(await dest.categories.toArray(), await src.categories.toArray())
    assert.deepEqual(await dest.txs.toArray(), await src.txs.toArray())
    assert.deepEqual(await dest.budgets.toArray(), await src.budgets.toArray())
    assert.deepEqual(await dest.recurrings!.toArray(), await src.recurrings!.toArray())
  })

  it('Từ chối file JSON không phải của MoneyGo hoặc thiếu dữ liệu bắt buộc', async () => {
    const dest = createMockStore({
      funds: [{ id: 1, name: 'Tiền mặt', icon: '💵', color: '#10b981', initialBalance: 500_000 }],
    })
    await assert.rejects(() => importAll(JSON.stringify({ app: 'OtherApp' }), dest), /MoneyGo/)
    await assert.rejects(() => importAll(JSON.stringify({ app: 'MoneyGo', funds: 'invalid' }), dest), /MoneyGo/)
    assert.equal((await dest.funds.toArray()).length, 1)
  })
})

describe('Bộ lọc khoảng thời gian (resolveTimeRange) & Xuất file Excel (buildExcelXml)', () => {
  it('resolveTimeRange tính đúng khoảng ngày cho month, today, week, quarter, year, all và custom', () => {
    const refDate = new Date(2026, 9, 25) // Chủ Nhật 25/10/2026
    const baseMonth = new Date(2026, 9, 1)

    const mRange = resolveTimeRange({ mode: 'month', month: baseMonth, startDate: '', endDate: '' }, refDate)
    assert.equal(mRange.from, '2026-10-01')
    assert.equal(mRange.to, '2026-10-31')
    assert.equal(mRange.isMonthMode, true)

    const todayRange = resolveTimeRange({ mode: 'today', month: baseMonth, startDate: '', endDate: '' }, refDate)
    assert.equal(todayRange.from, '2026-10-25')
    assert.equal(todayRange.to, '2026-10-25')
    assert.equal(todayRange.isMonthMode, false)

    const weekRange = resolveTimeRange({ mode: 'week', month: baseMonth, startDate: '', endDate: '' }, refDate)
    assert.equal(weekRange.from, '2026-10-19') // Thứ Hai
    assert.equal(weekRange.to, '2026-10-25') // Chủ Nhật

    const quarterRange = resolveTimeRange({ mode: 'quarter', month: baseMonth, startDate: '', endDate: '' }, refDate)
    assert.equal(quarterRange.from, '2026-10-01')
    assert.equal(quarterRange.to, '2026-12-31')

    // Custom range tự động sắp xếp lại nếu người dùng chọn startDate > endDate
    const customRange = resolveTimeRange(
      { mode: 'custom', month: baseMonth, startDate: '2026-10-20', endDate: '2026-10-05' },
      refDate,
    )
    assert.equal(customRange.from, '2026-10-05')
    assert.equal(customRange.to, '2026-10-20')
  })

  it('buildExcelXml & buildCsvContent xuất đầy đủ 2 Sheet Excel và định dạng chuẩn tiếng Việt', () => {
    const funds: Fund[] = [
      { id: 1, name: 'Quỹ Chính', icon: '👛', color: '#10b981', initialBalance: 10_000_000 },
      { id: 2, name: 'Investing', icon: '💰', color: '#eab308', initialBalance: 50_000_000, excludeFromTotal: true },
    ]
    const cats: Category[] = [
      { id: 1, name: 'Ăn uống & Cafe', type: 'expense', icon: '🍜', color: '#f97316', fundId: 1 },
      { id: 2, name: 'Lương', type: 'income', icon: '💼', color: '#22c55e', fundId: 1 },
    ]
    const txs: Tx[] = [
      { id: 1, type: 'income', amount: 25_000_000, date: '2026-10-05', fundId: 1, categoryId: 2, note: 'Lương tháng 10', createdAt: 1 },
      { id: 2, type: 'expense', amount: 150_000, date: '2026-10-06', fundId: 1, categoryId: 1, note: 'Ăn trưa <test>', createdAt: 2 },
    ]

    const xml = buildExcelXml(funds, cats, txs)
    assert.ok(xml.includes('<Worksheet ss:Name="So Giao Dich">'))
    assert.ok(xml.includes('<Worksheet ss:Name="Danh Sach Vi">'))
    assert.ok(xml.includes('<Data ss:Type="Number">25000000</Data>'))
    assert.ok(xml.includes('Ăn uống &amp; Cafe'))
    assert.ok(xml.includes('Ăn trưa &lt;test&gt;'))

    const csv = buildCsvContent(funds, cats, txs)
    assert.ok(csv.startsWith('\uFEFF'))
    assert.ok(csv.includes('Lương tháng 10'))
  })
})

describe('Hệ thống Nhóm Cha & Nhóm Con (Category Hierarchy)', () => {
  const sampleCats: Category[] = [
    { id: 1, name: 'Thiết Yếu 50%', type: 'expense', icon: '🏡', color: '#eab308' },
    { id: 2, name: 'Cá nhân 25%', type: 'expense', icon: '👤', color: '#ef4444' },
    { id: 3, name: 'Ăn uống', type: 'expense', icon: '🍜', color: '#f97316', parentId: 1 },
    { id: 4, name: 'Di chuyển', type: 'expense', icon: '🚗', color: '#eab308', parentId: 1 },
    { id: 5, name: 'Mua sắm', type: 'expense', icon: '🛍️', color: '#ec4899', parentId: 2 },
    { id: 6, name: 'Khác', type: 'expense', icon: '📦', color: '#94a3b8' }, // Nhóm độc lập không có con
    { id: 7, name: 'Mồ côi', type: 'expense', icon: '❓', color: '#94a3b8', parentId: 9999 }, // Cha không tồn tại
  ]

  it('groupCategoriesHierarchy gom đúng các nhóm cha có nhóm con và các nhóm độc lập', () => {
    const { parentGroups, independent } = groupCategoriesHierarchy(sampleCats)

    assert.equal(parentGroups.length, 2)
    const thietYeuGrp = parentGroups.find(g => g.parent.id === 1)
    assert.ok(thietYeuGrp)
    assert.equal(thietYeuGrp.children.length, 2)
    assert.deepEqual(thietYeuGrp.children.map(c => c.name), ['Ăn uống', 'Di chuyển'])

    const caNhanGrp = parentGroups.find(g => g.parent.id === 2)
    assert.ok(caNhanGrp)
    assert.equal(caNhanGrp.children.length, 1)
    assert.equal(caNhanGrp.children[0].name, 'Mua sắm')

    // Nhóm 'Khác' và nhóm 'Mồ côi' (cha không tồn tại) phải tự động đưa vào independent
    assert.equal(independent.length, 2)
    assert.ok(independent.some(c => c.name === 'Khác'))
    assert.ok(independent.some(c => c.name === 'Mồ côi'))
  })

  it('getCategoryFullName hiển thị đúng "Nhóm cha › Nhóm con" hoặc tên gốc', () => {
    const anUong = sampleCats.find(c => c.id === 3)!
    assert.equal(getCategoryFullName(anUong, sampleCats), 'Thiết Yếu 50% › Ăn uống')

    const thietYeu = sampleCats.find(c => c.id === 1)!
    assert.equal(getCategoryFullName(thietYeu, sampleCats), 'Thiết Yếu 50%')

    const khac = sampleCats.find(c => c.id === 6)!
    assert.equal(getCategoryFullName(khac, sampleCats), 'Khác')
  })
})


describe('Đồng bộ Cloud Realtime & Mã hóa đầu cuối E2EE (cloudSync.ts)', () => {
  it('parseFirebaseConfigInput tách đúng projectId, databaseUrl và apiKey từ chuỗi đơn, link RTDB hoặc đoạn code firebaseConfig', () => {
    const simple = parseFirebaseConfigInput('  moneysave-personal-2026  ')
    assert.equal(simple.projectId, 'moneysave-personal-2026')
    assert.equal(simple.apiKey, '')
    assert.equal(simple.databaseUrl, '')

    const rtdbUrl = parseFirebaseConfigInput('https://moneysave-project-default-rtdb.asia-southeast1.firebasedatabase.app/')
    assert.equal(rtdbUrl.databaseUrl, 'https://moneysave-project-default-rtdb.asia-southeast1.firebasedatabase.app')
    assert.equal(rtdbUrl.projectId, 'moneysave-project')

    const snippet = parseFirebaseConfigInput(`
      const firebaseConfig = {
        apiKey: "AIzaSyDemoKey123456789",
        authDomain: "moneysave-demo.firebaseapp.com",
        databaseURL: "https://moneysave-demo-rtdb.asia-southeast1.firebasedatabase.app",
        projectId: "moneysave-demo-id",
        storageBucket: "moneysave-demo.appspot.com"
      };
    `)
    assert.equal(snippet.projectId, 'moneysave-demo-id')
    assert.equal(snippet.apiKey, 'AIzaSyDemoKey123456789')
    assert.equal(snippet.databaseUrl, 'https://moneysave-demo-rtdb.asia-southeast1.firebasedatabase.app')
  })

  it('deriveVaultDocId tạo mã định danh ẩn danh SHA-256 nhất quán từ Sync ID + Passphrase', async () => {
    const id1 = await deriveVaultDocId('My-Family-Vault', 'MatKhauBiMat#2026')
    const id2 = await deriveVaultDocId('my-family-vault', 'MatKhauBiMat#2026')
    const idDiffPass = await deriveVaultDocId('my-family-vault', 'MatKhauKhac#9999')

    assert.ok(id1.startsWith('vault_'))
    assert.equal(id1.length, 46) // 'vault_' + 40 hex chars
    assert.equal(id1, id2) // không phân biệt hoa thường ở Sync ID
    assert.notEqual(id1, idDiffPass) // đổi passphrase tạo vault docId hoàn toàn khác
  })

  it('encryptVault & decryptVault mã hóa AES-GCM 256-bit (Zero-Knowledge) và từ chối sai khóa', async () => {
    const sampleJson = JSON.stringify({
      app: 'MoneyGo',
      version: 2,
      funds: [{ id: 1, name: 'Quỹ Tiết Kiệm Bí Mật', initialBalance: 500_000_000 }],
      txs: [{ id: 1, type: 'income', amount: 85_000_000, note: 'Thưởng dự án Quý 4' }],
    })

    const encrypted = await encryptVault(sampleJson, 'MySuperSecretKey!2026', 'dev_macbook', 1761380000000)

    assert.equal(encrypted.v, 1)
    assert.equal(encrypted.alg, 'AES-GCM-256/PBKDF2-SHA256')
    assert.equal(encrypted.deviceId, 'dev_macbook')
    assert.equal(encrypted.updatedAt, 1761380000000)
    assert.equal(encrypted.checksum.length, 16)

    // Đảm bảo bản mã trên Cloud hoàn toàn không chứa bất kỳ thông tin nhạy cảm nào
    assert.ok(!encrypted.ciphertext.includes('Quỹ Tiết Kiệm Bí Mật'))
    assert.ok(!encrypted.ciphertext.includes('500000000'))
    assert.ok(!encrypted.ciphertext.includes('Thưởng dự án Quý 4'))

    // Giải mã với đúng khóa bí mật trả về đúng 100% dữ liệu gốc
    const decrypted = await decryptVault(encrypted, 'MySuperSecretKey!2026')
    assert.equal(decrypted, sampleJson)

    // Giải mã với sai khóa bí mật phải báo lỗi xác thực AES-GCM
    await assert.rejects(
      () => decryptVault(encrypted, 'WrongKey!123'),
      /Không thể giải mã dữ liệu/,
    )
  })

  it('getActiveCloudSyncConfig tự động gán cấu hình Firebase tích hợp sẵn', () => {
    const active = getActiveCloudSyncConfig()
    assert.ok(typeof active.enabled === 'boolean')
    assert.ok(typeof active.projectId === 'string')
  })

  it('auth kiểm tra tính hợp lệ của email và mật khẩu tối thiểu 6 ký tự', async () => {
    await assert.rejects(() => signUpWithEmail('invalid-email', '123456'), /email hợp lệ/)
    await assert.rejects(() => signUpWithEmail('user@test.com', '123'), /tối thiểu 6 ký tự/)
    await assert.rejects(() => signInWithEmail('', '123456'), /email hợp lệ/)
    await assert.rejects(() => signInWithEmail('user@test.com', ''), /mật khẩu/)
  })
})

describe('Định kỳ – các trường hợp biên', () => {
  const base: RecurringTx = {
    id: 9, name: 'X', type: 'expense', amount: 1, fundId: 1, categoryId: 1, note: '',
    frequency: 'monthly', dayOfMonth: 31, startDate: '2027-12-01', lastGeneratedDate: null, active: true,
  }
  it('Ngày 31 rơi vào cuối tháng ngắn và Tháng 2 năm nhuận (2028)', () => {
    const due = computeDueDates(base, '2028-03-01')
    assert.deepEqual(due, ['2027-12-31', '2028-01-31', '2028-02-29'])
  })
  it('Không phát sinh trùng sau khi đã chạy (lastGeneratedDate)', () => {
    const due = computeDueDates({ ...base, lastGeneratedDate: '2028-01-31' }, '2028-03-01')
    assert.deepEqual(due, ['2028-02-29'])
  })
  it('Hàng tuần & hàng ngày tăng đúng bước', () => {
    const w = computeDueDates({ ...base, frequency: 'weekly', startDate: '2026-10-01' }, '2026-10-22')
    assert.deepEqual(w, ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22'])
    const d = computeDueDates({ ...base, frequency: 'daily', startDate: '2026-10-01' }, '2026-10-03')
    assert.equal(d.length, 3)
  })
  it('Không phát sinh khi chưa đến ngày bắt đầu hoặc đang tắt', () => {
    assert.deepEqual(computeDueDates({ ...base, startDate: '2030-01-01' }, '2026-10-01'), [])
    assert.deepEqual(computeDueDates({ ...base, active: false }, '2028-03-01'), [])
  })
  it('getNextOccurrence hàng tháng ngày 31 sau lần chạy 30/01', () => {
    const next = getNextOccurrence({ ...base, lastGeneratedDate: '2028-01-31' }, '2028-02-01')
    assert.equal(next, '2028-02-29')
  })
})

describe('Báo cáo tuần Thứ 2 → Chủ nhật & định dạng hiển thị', () => {
  const mk = (date: string, type: 'income' | 'expense', amount: number): Tx => ({
    id: 1, type, amount, date, fundId: 1, categoryId: 1, note: '', createdAt: 0,
  })
  it('Tháng 10/2026 (ngày 1 là Thứ Năm): tuần đầu chỉ 1-4, rồi 5-11, 12-18, 19-25, 26-31', () => {
    const b = buildCalendarWeekBuckets(new Date(2026, 9, 1), new Date(2026, 10, 15), [], 'expense')
    assert.deepEqual(b.map(x => x.label), ['1-4', '5-11', '12-18', '19-25', '26-31'])
  })
  it('Tháng hiện tại chỉ tính đến hôm nay (26/10 → bucket 26)', () => {
    const b = buildCalendarWeekBuckets(new Date(2026, 9, 1), new Date(2026, 9, 26), [], 'expense')
    assert.equal(b[b.length - 1].label, '26')
  })
  it('Cộng tiền đúng vào tuần chứa ngày giao dịch', () => {
    const txs = [mk('2026-10-03', 'income', 10_500_000), mk('2026-10-01', 'expense', 100), mk('2026-10-06', 'expense', 50)]
    const inc = buildCalendarWeekBuckets(new Date(2026, 9, 1), new Date(2026, 10, 15), txs, 'income')
    const exp = buildCalendarWeekBuckets(new Date(2026, 9, 1), new Date(2026, 10, 15), txs, 'expense')
    assert.equal(inc[0].amount, 10_500_000)
    assert.equal(exp[0].amount, 100)
    assert.equal(exp[1].amount, 50)
  })
  it('monthLabel = MM/yyyy và fmtDmy = dd/MM/yyyy', () => {
    assert.equal(monthLabel(new Date(2026, 6, 1)), '07/2026')
    assert.equal(fmtDmy('2026-11-10'), '10/11/2026')
    assert.equal(fmtDmy('không phải ngày'), 'không phải ngày')
  })
})

describe('Thẻ tín dụng: báo cáo tổng & kỳ sao kê', () => {
  const card: Fund = { id: 7, name: 'Thẻ', icon: '💳', color: '#000', initialBalance: 0, kind: 'credit', creditLimit: 57_000_000, statementDay: 20, dueDay: 5, excludeFromTotal: true }
  const cash: Fund = { id: 1, name: 'Chính', icon: '👛', color: '#000', initialBalance: 0, kind: 'cash' }
  const wallet2: Fund = { id: 2, name: 'Đầu tư', icon: '📈', color: '#000', initialBalance: 0, kind: 'cash', excludeFromTotal: true }
  const tx = (id: number, fundId: number, date: string, amount: number, type: 'expense' | 'income' = 'expense'): Tx => ({
    id, type, amount, date, fundId, categoryId: 1, note: '', createdAt: 0,
  })
  it('Chi tiêu thẻ tín dụng (Không tính vào tổng) vẫn vào báo cáo tổng; ví thường bị loại vẫn bị loại', () => {
    const txs = [tx(1, 7, '2026-10-22', 100), tx(2, 1, '2026-10-22', 50), tx(3, 2, '2026-10-22', 999)]
    const ids = filterReportableTxs(txs, [card, cash, wallet2], 0).map(t => t.id)
    assert.deepEqual(ids, [1, 2])
    // Chọn riêng ví khác thì không lẫn chi tiêu thẻ
    assert.deepEqual(filterReportableTxs(txs, [card, cash, wallet2], 1).map(t => t.id), [2])
  })
  it('Tổng số dư không lẫn dư nợ thẻ (thẻ vẫn Không tính vào tổng)', () => {
    assert.equal(computeTotalBalance([card, cash], [tx(1, 7, '2026-10-22', 100), tx(2, 1, '2026-10-22', 50)], 0), -50)
  })
  it('Chi trong kỳ sao kê gồm cả giao dịch ghi trước ngày 01/11 (tương lai nhưng trong kỳ)', () => {
    const txs = [tx(1, 7, '2026-10-19', 10), tx(2, 7, '2026-10-23', 200), tx(3, 7, '2026-11-01', 300), tx(4, 7, '2026-11-21', 999)]
    const a = analyzeCreditFund(card, txs, new Date(2026, 9, 26))
    assert.equal(a.lastStatementDate, '2026-10-20')
    assert.equal(a.nextStatementDate, '2026-11-20')
    assert.equal(a.currentCycleSpend, 500) // 200 + 300 (không tính 19/10 và 21/11)
    assert.equal(a.scheduledCycleSpend, 300)
  })
  it('Quá hạn: giữ hạn cũ và cảnh báo khi kỳ đã chốt chưa trả; trả đủ hoặc chỉ còn trả góp chưa tới kỳ thì không', () => {
    // Chốt 20/10, hạn 05/11
    const old = tx(1, 7, '2026-10-15', 1_200_000)
    const onDue = analyzeCreditFund(card, [old], new Date(2026, 10, 5))
    assert.equal(onDue.statusTag, 'due-soon')
    assert.equal(onDue.overdueDebt, 0)
    const late = analyzeCreditFund(card, [old], new Date(2026, 10, 6))
    assert.equal(late.statusTag, 'overdue')
    assert.equal(late.nextDueDate, '2026-11-05')
    assert.equal(late.daysUntilDue, -1)
    assert.equal(late.overdueDebt, 1_200_000)
    const paid = analyzeCreditFund(card, [old, tx(2, 7, '2026-11-03', 1_200_000, 'income')], new Date(2026, 10, 6))
    assert.equal(paid.overdueDebt, 0)
    assert.equal(paid.nextDueDate, '2026-12-05')

    // Trả góp 6 kỳ, kỳ đầu lên sao kê 20/10: đã trả kỳ 1 thì không quá hạn, dù cả gốc còn trong dư nợ
    const inst: Tx = {
      ...tx(3, 7, '2026-10-10', 10_000_000),
      installment: { termMonths: 6, startDate: '2026-10-10', firstStatementDate: '2026-10-20', conversionFeePct: 0, totalAmountWithFee: 10_000_000, monthlyAmount: 1_666_667 },
    }
    const unpaid = analyzeCreditFund(card, [inst], new Date(2026, 10, 6))
    assert.equal(unpaid.overdueDebt, 1_666_667)
    const paidOne = analyzeCreditFund(card, [inst, tx(4, 7, '2026-11-03', 1_666_667, 'income')], new Date(2026, 10, 6))
    assert.equal(paidOne.overdueDebt, 0)
    assert.equal(paidOne.debt, 8_333_333) // tổng dư nợ giữ nguyên cách tính
    assert.equal(paidOne.previousStatementDebt, 0)
    assert.notEqual(paidOne.statusTag, 'overdue')
  })
  it('Trả kỳ đã chốt: chỉ gồm phần đến hạn, không gồm gốc trả góp chưa lên sao kê', () => {
    const inst: Tx = {
      ...tx(1, 7, '2026-10-10', 6_000_000),
      installment: { termMonths: 6, startDate: '2026-10-10', firstStatementDate: '2026-10-20', conversionFeePct: 0, totalAmountWithFee: 6_000_000, monthlyAmount: 1_000_000 },
    }
    const other = tx(2, 7, '2026-10-12', 700_000)
    const at = (txs: Tx[]) => analyzeCreditFund(card, txs, new Date(2026, 10, 2))
    const a = at([inst, other])
    assert.equal(a.debt, 6_700_000)
    assert.equal(a.previousStatementDebt, 1_700_000) // 1 kỳ góp + chi thường
    assert.ok(a.advice.includes('1,700,000'))
    // Trả một phần thì còn đúng phần thiếu; trả đủ thì hết nhắc
    assert.equal(at([inst, other, tx(3, 7, '2026-11-01', 1_000_000, 'income')]).previousStatementDebt, 700_000)
    assert.equal(at([inst, other, tx(3, 7, '2026-11-01', 1_700_000, 'income')]).previousStatementDebt, 0)
    // Tất toán sớm khoản góp (đánh dấu đủ 6 kỳ) thì khoản chi thường vẫn phải trả
    const early = { ...inst, installment: { ...inst.installment!, paidCyclesManual: 6 } }
    assert.equal(at([early, other, tx(3, 7, '2026-10-15', 6_000_000, 'income')]).previousStatementDebt, 700_000)
  })
})

describe('Nhắc sao lưu định kỳ', () => {
  it('Nhắc khi chưa từng sao lưu, im lặng khi vừa sao lưu, nhắc lại sau 7 ngày, hoãn được', async () => {
    const mem = new Map<string, string>()
    ;(globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    } as unknown as Storage
    const m = await import('./safetyBackup.ts')
    const now = Date.now()
    assert.deepEqual(m.backupReminderState(now), { daysSince: null })
    m.markBackupDownloaded()
    assert.equal(m.backupReminderState(Date.now()), undefined)
    assert.ok((m.backupReminderState(now + 8.5 * 86400000)?.daysSince ?? 0) >= 8)
    mem.delete('moneysave_last_backup_at')
    m.snoozeBackupReminder(3)
    assert.equal(m.backupReminderState(now + 86400000), undefined) // đang hoãn
    assert.deepEqual(m.backupReminderState(now + 4 * 86400000), { daysSince: null }) // hết hoãn
  })
})

describe('Kiểm tra toàn vẹn dữ liệu (auditData)', () => {
  const f: Fund = { id: 1, name: 'A', icon: '', color: '', initialBalance: 0, kind: 'cash' }
  const c: Category = { id: 1, name: 'C', type: 'expense', icon: '', color: '' }
  const ok: Tx = { id: 1, type: 'expense', amount: 10, date: '2026-10-26', fundId: 1, categoryId: 1, note: '', createdAt: 0 }
  it('Dữ liệu sạch không có vấn đề', () => {
    assert.deepEqual(auditData({ funds: [f], categories: [c], txs: [ok] }), [])
  })
  it('Phát hiện số tiền, ngày, ví, nhóm, chuyển quỹ sai và giao dịch trùng', () => {
    const txs: Tx[] = [
      ok,
      { ...ok, id: 2, amount: 0 },
      { ...ok, id: 3, date: '26/10/2026' },
      { ...ok, id: 4, date: '2026-02-30' },
      { ...ok, id: 5, fundId: 99 },
      { ...ok, id: 6, categoryId: 77 },
      { ...ok, id: 7, type: 'transfer', toFundId: 1, categoryId: null },
      { ...ok, id: 8 },
    ]
    const msg = auditData({ funds: [f], categories: [c], txs }).map(i => i.message).join('\n')
    assert.match(msg, /số tiền không hợp lệ/)
    assert.match(msg, /2 giao dịch có ngày sai/)
    assert.match(msg, /ví không tồn tại/)
    assert.match(msg, /nhóm không tồn tại/)
    assert.match(msg, /chuyển quỹ/)
    assert.match(msg, /bị trùng/)
  })
  it('Cảnh báo thẻ tín dụng có số dư đầu dương', () => {
    const card: Fund = { ...f, id: 2, name: 'Thẻ', kind: 'credit', initialBalance: 57_000_000, creditLimit: 57_000_000 }
    const msg = auditData({ funds: [card], categories: [c], txs: [] }).map(i => i.message).join('\n')
    assert.match(msg, /Số dư đầu dương/)
  })
})

describe('Đồng bộ DatePickerModal & DateInput', () => {
  it('Chuyển đổi ngày YYYY-MM-DD sang chuẩn Việt Nam dd/MM/yyyy và Thứ trong tuần', () => {
    const testDate = '2026-10-28'
    const parts = testDate.split('-')
    assert.equal(parts.length, 3)
    assert.equal(`${parts[2]}/${parts[1]}/${parts[0]}`, '28/10/2026')
    const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    assert.equal(parsed.getDay(), 3) // Thứ 4
  })

  it('Tính đúng ngày đầu tháng, ngày trong tuần bắt đầu từ Thứ Hai theo chuẩn VN', () => {
    // Tháng 10/2026: ngày 1/10/2026 là Thứ 5 (getDay() = 4).
    // Thứ 2 là 0 -> Thứ 5 là (4 + 6) % 7 = 3 ô trống trước ngày 1
    const d = new Date(2026, 9, 1)
    const startDayOfWeek = (d.getDay() + 6) % 7
    assert.equal(startDayOfWeek, 3)
  })
})

describe('Bảo mật & Kiểm tra định dạng khi Khôi phục dữ liệu (importAll)', () => {
  it('Chấp nhận cả bản sao lưu định danh MoneySave lẫn MoneyGo và chặn dữ liệu giao dịch hỏng', async () => {
    const store = createMockStore()
    const validPayload = JSON.stringify({
      app: 'MoneySave',
      version: 1,
      funds: [{ id: 1, name: 'Ví chính', icon: '💵', color: '#22c55e', initialBalance: 100000 }],
      categories: [{ id: 1, name: 'Ăn uống', type: 'expense', icon: '🍜', color: '#f97316', fundId: 1 }],
      txs: [{ id: 1, type: 'expense', amount: 50000, date: '2026-11-01', fundId: 1, categoryId: 1, note: 'Ăn sáng', createdAt: 1 }],
      budgets: [],
    })
    await importAll(validPayload, store)
    assert.equal((await store.txs.toArray()).length, 1)

    const corruptedPayload = JSON.stringify({
      app: 'MoneySave',
      version: 1,
      funds: [],
      categories: [],
      txs: [{ id: 2, type: 'expense', amount: 'not-a-number', date: 'invalid-date', fundId: 1 }],
    })
    await assert.rejects(() => importAll(corruptedPayload, store), /Dữ liệu giao dịch trong bản sao lưu không hợp lệ/)
  })
})

describe('Smart Insights – chỉ dùng số liệu thật (computeSmartInsights)', () => {
  const funds: Fund[] = [
    { id: 1, name: 'Ví chính', icon: '💵', color: '#22c55e', initialBalance: 10_000_000 },
    { id: 2, name: 'Ví Tiết Kiệm', icon: '🏦', color: '#06b6d4', initialBalance: 50_000_000, excludeFromTotal: true },
  ]
  const cats: Category[] = [
    { id: 1, name: 'Nhà ở', type: 'expense', icon: '🏠', color: '#10b981', fundId: 1 },
    { id: 2, name: 'Ăn uống', type: 'expense', icon: '🍜', color: '#f97316', fundId: 1 },
    { id: 3, name: 'Lương', type: 'income', icon: '💰', color: '#22c55e', fundId: 1 },
  ]
  let nextId = 1
  const tx = (type: 'income' | 'expense', amount: number, date: string, categoryId: number): Tx =>
    ({ id: nextId++, type, amount, date, fundId: 1, categoryId, createdAt: nextId }) as Tx
  // 3 tháng trước: tiền nhà 5tr ngày 05, ăn uống 100k/ngày ngày 01–28
  const history = (): Tx[] =>
    ['2026-08', '2026-09', '2026-10'].flatMap(m => [
      tx('expense', 5_000_000, `${m}-05`, 1),
      ...Array.from({ length: 28 }, (_, i) => tx('expense', 100_000, `${m}-${String(i + 1).padStart(2, '0')}`, 2)),
    ])
  const days = (n: number, amount: number) =>
    Array.from({ length: n }, (_, i) => tx('expense', amount, `2026-11-${String(i + 1).padStart(2, '0')}`, 2))

  it('tiền nhà trả sớm hơn thường lệ KHÔNG bị báo đột biến; dự báo không phóng đại khoản lớn', () => {
    const res = computeSmartInsights({ txs: [...history(), tx('expense', 5_000_000, '2026-11-01', 1), ...days(10, 100_000)], funds, cats, today: new Date(2026, 10, 10) })
    assert.equal(res.monthStr, '11/2026')
    assert.equal(res.todayStr, '10/11/2026')
    assert.equal(res.hasHistory, true)
    assert.equal(res.forecast.baselineExpense, 7_800_000) // 5tr + 28 × 100k
    assert.equal(res.forecast.largeThreshold, 1_000_000)
    assert.equal(res.forecast.largeThisMonth, 5_000_000)
    assert.equal(res.forecast.usualToDate, 6_000_000) // nhà (ngày 05) + 10 ngày ăn uống
    assert.equal(res.forecast.dailyRate, 100_000)
    assert.equal(res.forecast.expectedLargeRemaining, 0)
    assert.equal(res.forecast.projectedMonthExpense, 8_000_000) // 6tr + 20 ngày × 100k
    assert.equal(res.forecast.paceStatus, 'safe')
    assert.deepEqual(res.rises, [])
    assert.equal(res.topCat.name, 'Nhà ở')
  })

  it('ăn uống tăng so với cùng kỳ → báo; khoản lớn chưa trả được cộng vào dự báo; thu – chi khi có lương', () => {
    const res = computeSmartInsights({ txs: [...history(), tx('income', 20_000_000, '2026-11-01', 3), ...days(10, 250_000)], funds, cats, today: new Date(2026, 10, 10) })
    assert.equal(res.rises.length, 1)
    assert.equal(res.rises[0].categoryName, 'Ăn uống')
    assert.equal(res.rises[0].usualAmount, 1_000_000)
    assert.equal(res.rises[0].extraAmount, 1_500_000)
    assert.equal(res.forecast.expectedLargeRemaining, 5_000_000) // tiền nhà thường có, tháng này chưa trả
    assert.equal(res.forecast.projectedMonthExpense, 2_500_000 + 250_000 * 20 + 5_000_000)
    assert.equal(res.net.hasIncome, true)
    assert.equal(res.net.netSoFar, 17_500_000)
    assert.equal(res.net.projectedNet, 7_500_000)
    assert.equal(res.net.suggestedSaving, 7_500_000)
    assert.equal(res.net.savingFundName, 'Ví Tiết Kiệm')
    assert.deepEqual(res.heroCards.map(c => c.id), ['forecast', 'rise-2', 'net'])
  })

  it('chưa có tháng trước / đầu tháng: không so sánh, không có thẻ thu – chi khi chưa ghi thu nhập', () => {
    const res = computeSmartInsights({ txs: days(3, 100_000), funds, cats, today: new Date(2026, 10, 3) })
    assert.equal(res.hasHistory, false)
    assert.deepEqual(res.rises, [])
    assert.equal(res.net.hasIncome, false)
    assert.deepEqual(res.heroCards.map(c => c.id), ['forecast'])
    assert.equal(res.forecast.projectedMonthExpense, 300_000 + 100_000 * 27)
  })
})

describe('Quỹ Tiết Kiệm & Lộ trình kế hoạch từng tháng (analyzeSavingsGoal & findSavingsFund)', () => {
  it('Tính đúng tiến độ, số tiền còn thiếu, định mức mỗi tháng và lộ trình chi tiết từng tháng', () => {
    const funds: Fund[] = [
      { id: 1, name: 'Quỹ Chính', icon: '👛', color: '#f97316', initialBalance: 20_000_000, kind: 'cash' },
      { id: 2, name: 'Ví Tiết Kiệm', icon: '🐷', color: '#10b981', initialBalance: 15_000_000, kind: 'cash', excludeFromTotal: true },
    ]
    const savFund = findSavingsFund(funds)
    assert.equal(savFund?.id, 2)

    const goal = {
      id: 1,
      name: 'Du lịch Nhật Bản',
      icon: '✈️',
      color: '#3b82f6',
      targetAmount: 18_000_000,
      allocatedAmount: 6_000_000,
      savingsFundId: 2,
      startDate: '2026-10-01',
      targetDate: '2027-03-01', // 6 tháng: 10/2026 -> 03/2027
      createdAt: 1,
    }

    // Kiểm tra tại ngày 01/11/2026 (còn 5 tháng: 11/2026, 12/2026, 01/2027, 02/2027, 03/2027)
    const info = analyzeSavingsGoal(goal, new Date(2026, 10, 1))
    assert.equal(info.progressPct, 33)
    assert.equal(info.remainingAmount, 12_000_000)
    assert.equal(info.totalMonths, 6)
    assert.equal(info.remainingMonths, 5)
    assert.equal(info.monthlyNeededNow, 2_400_000) // 12,000,000 / 5 tháng = 2,400,000 ₫/tháng
    assert.equal(info.status, 'on_track')
    assert.equal(info.targetMonthLabel, '03/2027')
    assert.equal(info.stageRoadmap.length, 3)
    assert.deepEqual(
      info.stageRoadmap.map(s => s.stagePct),
      [0, 50, 100],
    )
    assert.equal(info.stageRoadmap[1].targetAmountAtStage, 9_000_000) // Mốc 50%
    assert.equal(info.stageRoadmap[1].remainingToReachStage, 3_000_000)
    assert.equal(info.stageRoadmap[2].monthLabel, '03/2027') // Tháng mục tiêu 100%
    assert.equal(info.monthlyRoadmap.length, 6)
    assert.equal(info.monthlyRoadmap[0].monthLabel, '10/2026')
    assert.equal(info.monthlyRoadmap[1].monthLabel, '11/2026')
    assert.equal(info.monthlyRoadmap[1].isCurrent, true)
    assert.equal(info.monthlyRoadmap[5].monthLabel, '03/2027')
    assert.equal(info.monthlyRoadmap[5].remainingToGoalAfterMonth, 0)
  })
})

describe('Nhập nhanh: nhóm & ví hay dùng', () => {
  const t = (id: number, categoryId: number, date: string, extra: Record<string, unknown> = {}) =>
    ({ id, type: 'expense', amount: 1, date, fundId: 1, categoryId, ...extra }) as unknown as Tx
  it('xếp theo số lần dùng, hoà → dùng gần nhất; bỏ giao dịch định kỳ / tiết kiệm / khác loại', () => {
    const txs = [
      t(1, 10, '2026-11-01'), t(2, 10, '2026-11-02'), t(3, 10, '2026-11-03'), // Ăn uống ×3
      t(4, 20, '2026-11-01'), t(5, 20, '2026-11-02'), // ×2, cũ hơn
      t(6, 30, '2026-11-05'), t(7, 30, '2026-11-06'), // ×2, mới hơn → đứng trước 20
      t(8, 40, '2026-11-07', { recurringId: 1 }), t(9, 40, '2026-11-07', { recurringId: 1 }), t(10, 40, '2026-11-07', { recurringId: 1 }), t(11, 40, '2026-11-07', { recurringId: 1 }),
      t(12, 50, '2026-11-07', { savingsAction: 'allocate' }),
      t(13, 60, '2026-11-07', { type: 'income' }),
    ]
    assert.deepEqual(rankFrequentCategories(txs, 'expense'), [10, 30, 20])
    assert.deepEqual(rankFrequentCategories(txs, 'income'), [60])
    assert.deepEqual(rankFrequentCategories([], 'expense'), [])
  })
  it('số tiền hay nhập theo nhóm: đếm, hoà → gần nhất, bù mặc định, tăng dần', () => {
    const txs = [
      t(1, 10, '2026-11-01', { amount: 35_000 }), t(2, 10, '2026-11-02', { amount: 35_000 }), t(3, 10, '2026-11-03', { amount: 35_000 }),
      t(4, 10, '2026-11-01', { amount: 50_000 }), t(5, 10, '2026-11-04', { amount: 50_000 }),
      t(6, 10, '2026-11-02', { amount: 120_000 }), t(7, 10, '2026-11-05', { amount: 45_000 }), t(8, 10, '2026-11-06', { amount: 30_000 }),
      t(9, 10, '2026-11-07', { amount: 999_000, recurringId: 1 }), t(10, 20, '2026-11-07', { amount: 70_000 }),
    ]
    assert.deepEqual(frequentAmounts(txs, 10), [30_000, 35_000, 45_000, 50_000]) // 35k×3, 50k×2, rồi 30k, 45k (gần nhất) hơn 120k
    assert.deepEqual(frequentAmounts(txs, 20), [50_000, 70_000, 100_000, 200_000])
    assert.deepEqual(frequentAmounts([], undefined), [50_000, 100_000, 200_000, 500_000])
  })
  it('ví dùng gần nhất cho nhóm', () => {
    const txs = [t(1, 10, '2026-11-01', { fundId: 1 }), t(2, 10, '2026-11-03', { fundId: 2 }), t(3, 20, '2026-11-05', { fundId: 3 })]
    assert.equal(lastFundForCategory(txs, 10), 2)
    assert.equal(lastFundForCategory(txs, 99), undefined)
  })
})

describe('Ngày mặc định theo khoảng đang xem & nhãn giờ ghi', () => {
  it('defaultTxDate: hôm nay trong khoảng → hôm nay; tháng khác → cùng ngày, kẹp theo số ngày của tháng', () => {
    assert.equal(defaultTxDate('2026-11-01', '2026-11-30', '2026-11-16'), '2026-11-16')
    assert.equal(defaultTxDate('2026-12-01', '2026-12-31', '2026-11-16'), '2026-12-16')
    assert.equal(defaultTxDate('2026-02-01', '2026-02-28', '2026-01-31'), '2026-02-28')
    assert.equal(defaultTxDate('2026-10-12', '2026-10-18', '2026-11-03'), '2026-10-12') // tuần: kẹp vào đầu khoảng
  })
  it('txTimeLabel: ghi đúng ngày → HH:mm; ghi bù/ghi trước → "nhập dd/MM/yyyy"; tự động → rỗng', () => {
    const at = new Date(2026, 10, 16, 8, 5).getTime()
    assert.equal(txTimeLabel({ date: '2026-11-16', createdAt: at }), '08:05')
    assert.equal(txTimeLabel({ date: '2026-11-10', createdAt: at }), 'nhập 16/11/2026')
    assert.equal(txTimeLabel({ date: '2026-12-01', createdAt: at }), 'nhập 16/11/2026')
    assert.equal(txTimeLabel({ date: '2026-11-16', createdAt: at, recurringId: 3 }), '')
  })
})

describe('Lịch chi tiêu: dòng tiền từng ngày', () => {
  it('Cộng thu/chi theo ngày trong tháng, bỏ chuyển quỹ và tháng khác', async () => {
    const { dailyFlow } = await import('./lib.ts')
    const tx = (type: string, amount: number, date: string) => ({ type, amount, date, fundId: 1, note: '', createdAt: 0 }) as Tx
    const m = dailyFlow(
      [tx('income', 500, '2026-12-01'), tx('expense', 200, '2026-12-01'), tx('expense', 50, '2026-12-03'), tx('transfer', 999, '2026-12-03'), tx('expense', 7, '2026-11-30')],
      '2026-12',
    )
    assert.deepEqual([...m], [['2026-12-01', { inc: 500, exp: 200 }], ['2026-12-03', { inc: 0, exp: 50 }]])
  })
  it('Mức thường theo nhóm: chia theo số tháng có dữ liệu, không tính tháng đang xem', async () => {
    const { usualByCategory } = await import('./lib.ts')
    const tx = (amount: number, date: string, categoryId: number) => ({ type: 'expense', amount, date, categoryId, fundId: 1, note: '', createdAt: 0 }) as Tx
    const m = usualByCategory([tx(100, '2026-11-05', 1), tx(300, '2026-10-05', 1), tx(50, '2026-10-06', 2), tx(999, '2026-12-01', 1), tx(999, '2026-08-01', 1)], 'expense', new Date(2026, 11, 1))
    assert.deepEqual([...m], [[1, 200], [2, 25]])
    assert.equal(usualByCategory([], 'expense', new Date(2026, 11, 1)).size, 0)
  })
})

describe('Còn tiêu được: trừ sớm, cộng muộn', () => {
  const now = new Date(2026, 11, 10)
  const f = (id: number, o: Partial<Fund> = {}) => ({ id, name: '', icon: '', color: '', initialBalance: 0, ...o }) as Fund
  const wallet = f(1, { initialBalance: 1000 })
  const card = f(2, { kind: 'credit', excludeFromTotal: true, statementDay: 20, dueDay: 5 })
  const tx = (type: string, amount: number, date: string, o: Partial<Tx> = {}) => ({ type, amount, date, fundId: 1, note: '', createdAt: 0, ...o }) as Tx

  it('Trừ nợ thẻ (kể cả thẻ ngoài tổng) và chi ghi trước; chưa cộng thu tương lai; lịch trả thẻ không trừ hai lần', async () => {
    const { computeSpendable } = await import('./lib.ts')
    const txs = [
      tx('expense', 300, '2026-12-05', { fundId: 2 }),
      tx('expense', 100, '2026-12-20'),
      tx('expense', 40, '2026-12-21', { fundId: 2 }),
      tx('transfer', 300, '2027-01-05', { toFundId: 2 }),
      tx('income', 5000, '2026-12-25'),
    ]
    const s = computeSpendable([wallet, card], txs, [tx('expense', 10, '2026-12-28')], [], now)
    assert.deepEqual(s, { inWallet: 1000, cardDebt: 300, scheduled: 140, recurring: 10, savings: 0, laterInstallments: 0, free: 550 })
  })
  it('Ví trong/ngoài tổng: chuyển nội bộ bỏ qua, chuyển ra ngoài tổng thì trừ; thẻ dư tiền không cộng thêm', async () => {
    const { computeSpendable } = await import('./lib.ts')
    const funds = [wallet, f(3), f(4, { excludeFromTotal: true, initialBalance: 777 }), { ...card, initialBalance: 50 }]
    const txs = [tx('transfer', 200, '2026-12-20', { toFundId: 3 }), tx('transfer', 60, '2026-12-20', { toFundId: 4 }), tx('expense', 9, '2026-12-20', { fundId: 4 })]
    const s = computeSpendable(funds, txs, [], [], now)
    assert.deepEqual([s.inWallet, s.cardDebt, s.scheduled, s.free], [1000, 0, 60, 940])
  })
  it('Trả góp: chỉ trừ kỳ tới, phần còn lại ghi riêng', async () => {
    const { computeSpendable } = await import('./lib.ts')
    const installment = { termMonths: 12, startDate: '2026-12-05', firstStatementDate: '2026-12-20', monthlyAmount: 100, totalAmountWithFee: 1200 } as Tx['installment']
    const buy = tx('expense', 1200, '2026-12-05', { fundId: 2, installment })
    const s = computeSpendable([wallet, card], [buy], [], [], now)
    assert.deepEqual([s.cardDebt, s.laterInstallments, s.free], [100, 1100, 900])
    // Tháng sau đã trả kỳ 1 → vẫn chỉ trừ kỳ 2
    const paid = computeSpendable([wallet, card], [buy, tx('transfer', 100, '2027-01-04', { toFundId: 2 })], [], [], new Date(2027, 0, 10))
    assert.deepEqual([paid.inWallet, paid.cardDebt, paid.laterInstallments], [900, 100, 1000])
    // Quá hạn mà chưa trả kỳ 1 → phải để dành cả hai kỳ
    assert.equal(computeSpendable([wallet, card], [buy], [], [], new Date(2027, 0, 10)).cardDebt, 200)
    // Có phí chuyển đổi → để dành đủ số tiền kỳ tới gồm phí
    const fee = { ...buy, installment: { ...installment!, monthlyAmount: 110, totalAmountWithFee: 1320 } }
    assert.equal(computeSpendable([wallet, card], [fee], [], [], now).cardDebt, 110)
  })
  it('Tiết kiệm: trừ tiền đã phân bổ trong ví tính vào tổng, không quá số dư ví, bỏ ví ngoài tổng', async () => {
    const { computeSpendable } = await import('./lib.ts')
    const goal = (savingsFundId: number, allocatedAmount: number) => ({ name: '', savingsFundId, allocatedAmount, targetAmount: 9999 }) as SavingsGoal
    const funds = [wallet, f(5, { initialBalance: 500 }), f(6, { initialBalance: 800, excludeFromTotal: true })]
    const run = (goals: SavingsGoal[]) => { const s = computeSpendable(funds, [], [], goals, now); return [s.savings, s.free] }
    assert.deepEqual(run([goal(5, 200), goal(5, 100), goal(6, 800)]), [300, 1200])
    assert.deepEqual(run([goal(5, 900)]), [500, 1000])
  })
  it('Định kỳ: chỉ các lần sau hôm nay trong tháng, bỏ lần đã ghi, đã tắt hoặc ví lưu trữ', async () => {
    const { upcomingRecurringTxs } = await import('./db.ts')
    const rec = (id: number, o = {}) => ({ id, name: 'r', type: 'expense', amount: 5, fundId: 1, note: '', frequency: 'weekly', startDate: '2026-12-01', lastGeneratedDate: '2026-12-08', active: true, ...o }) as RecurringTx
    const recorded = tx('expense', 5, '2026-12-22', { recurringId: 1 })
    const got = upcomingRecurringTxs([rec(1), rec(2, { active: false }), rec(3, { fundId: 9 })], [wallet, f(9, { archived: true })], [recorded], '2026-12-10', '2026-12-31')
    assert.deepEqual(got.map(t => t.date), ['2026-12-15', '2026-12-29'])
  })
})
