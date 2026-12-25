# Sổ tay việc đang làm (≤ 40 dòng)
<!-- Xem .claude/WORKFLOW.md mục "Context". Bàn giao xong thì xoá trắng phần dưới. -->

- Goal: restyle 4 modals (TxForm, FundForm, CreditCardDetailModal, SavingsGoalsModal) to the `rp-*` report style. No money logic change.
- Status: mock-up `docs/mockups/hop-thoai.html` sent to PO, WAITING FOR APPROVAL. Do not touch app code before that. Delete docs/mockups when implemented.
- PO left "lỗi iPhone" blank: no bug reported so far.
- Pattern: head = round X / title / one icon; hero card with big number; form rows "label – value ›" in grouped cards; one main button, sticky for forms; rare options collapsed.
- Every existing function must stay (notifications switch, installments -1/+1, schedule, edit, month filter, goal presets, history, create savings wallet).
- Bugs in current UI (390px), fix with the restyle: card debt overlaps "Hạn TT" line; savings "Đã phân bổ" cut to "23,000,00…".
- Order if approved: TxForm, FundForm, CreditCardDetail, SavingsGoals; one commit each.
