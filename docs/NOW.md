# Sổ tay việc đang làm (≤ 40 dòng)
<!-- Xem .claude/WORKFLOW.md mục "Context". Bàn giao xong thì xoá trắng phần dưới. -->
- Goal: Overview redesign in report style (v2.21.0), session Opus 11. No money-logic change.
- PO saw mock-up, asked for a real-app preview with sample data before merge. NOT merged; wait for PO's words.
- Preview = Vercel branch URL; `previewDemo.ts` seeds sample data and blocks external fetch, gated by hostname `-git-claude-`.
- Open for PO: section order (month card moved up), week/month bar chart removed, "Tất toán" only on due-soon cards.
- PO tried the sample-data app (sent a screenshot of Smart Insights): modal rearranged into label-value rows.
- PO approved (25/12): compact Settings + snapshot pruning (14 days, min 5, max 15). Done on branch, FR-63/T-50.
- Next: PO tries preview, fix feedback, `/ponytail-review`, then propose merge.
