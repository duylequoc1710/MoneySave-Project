# Sổ tay việc đang làm (≤ 40 dòng)
<!-- Xem .claude/WORKFLOW.md mục "Context". Bàn giao xong thì xoá trắng phần dưới. -->

- v2.23.0 modals implemented on PR #15; tests/build/lint green. Waiting for PO to say "merge".
- Found, NOT fixed (ask PO): TxForm turns "Không tính vào báo cáo" on when switching to transfer and never turns it off when switching back to expense.
- Found, NOT fixed (ask PO, money logic): `analyzeCreditFund` nextDueDate jumps to the next cycle when the closed cycle is past due and unpaid, so an overdue debt shows next month's due date (lib.ts, `nextDue`).
