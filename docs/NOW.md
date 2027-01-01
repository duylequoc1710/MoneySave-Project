# Sổ tay việc đang làm (≤ 40 dòng)
<!-- Xem .claude/WORKFLOW.md mục "Context". Bàn giao xong thì xoá trắng phần dưới. -->

**Goal (Opus 16):** fix the 4 money-flow holes from log entry 2026-12-29-01. NO app code changed yet: waiting for PO approval per hole.

**Repro:** `app/e2e/balance-holes.mjs` (real app, empty browser, in-memory fake Firebase, external hosts blocked). 10 checks fail on v2.25.1, 1 control passes. Turn the relevant ones into unit tests in `src/*.test.ts` when fixing.

**Proposed fixes (order = danger if left alone):**
1. (b) sync overwrite. `syncNowSmart` has the same hole as `scheduleAutoPush`, both directions, and a device that recorded a trial entry BEFORE first login replaces the whole cloud vault (b3). Fix: port pure `decideSync` + tests from `origin/claude/s4b-drive-sync:app/src/googleDrive.ts`; auto push goes through `syncNowSmart`; both sides changed (or lastSync = 0 and both have txs) -> ask which copy to keep, snapshot the losing copy first with kind `event` (kind `sync` is overwritten within the same day); `handleQuickReload` (Overview) must sync before `processRecurringTransactions`.
2. (d) `AdjustBalanceModal`: use only txs dated <= today, plus a row showing the future-dated amount. Wallet page total stays as is (PO decided 25/12).
3. (a) `triggerNow`: set `lastGeneratedDate` to the next due date (>= today), not today. `computeDueDates` monthly: skip months <= month of `lastGeneratedDate` (also covers changing dayOfMonth after this month was recorded, and dates stored by old "Ghi ngay").
4. (c) `TxForm`: delete the `setFundId` line in `pickCategory` (it overrides a hand-picked wallet and sticks to the next category); ignore a category wallet that is archived; no basis -> leave empty and ask instead of `funds[0]`.

**Dropped:** auto-merging both devices (auto-increment ids collide, needs schema change).
**Next step:** PO approves → fix in the order above, one commit each.
