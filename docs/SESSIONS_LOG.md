# Nhật ký phiên MoneySave

<!-- Mục mới nhất ở trên. Mỗi phiên một mục "## YYYY-MM-DD-NN – chủ đề". Gộp từ docs/sessions/ ngày 08/12/2026 (chép nguyên văn, tiêu đề con hạ một cấp). -->

## Mục Lục

- 2027-01-01-01 – Phiên 2027-01-01-01 – MoneySave · Opus 16 · Sửa lỗ hổng số dư
- 2026-12-31-01 – Phiên 2026-12-31-01 – MoneySave · đồng bộ từ kit (WORKFLOW 2.5 → 2.6)
- 2026-12-29-01 – Phiên 2026-12-29-01 – MoneySave · Opus 15 · Tra soát lệch số dư
- 2026-12-25-05 – Phiên 2026-12-25-05 – MoneySave · Opus 14 · Kết quả thử trên S25 Ultra
- 2026-12-25-04 – Phiên 2026-12-25-04 – MoneySave · Opus 13 · Cảm giác chạm và màu Android
- 2026-12-25-03 – Phiên 2026-12-25-03 – MoneySave · Opus 12 · Giao diện hộp thoại
- 2026-12-25-02 – Phiên 2026-12-25-02 – MoneySave · Opus 11 · Giao diện Tổng quan
- 2026-12-25-01 – Phiên 2026-12-25-01 – MoneySave · Opus 10 · Chỉnh nhỏ giao diện
- 2026-12-23-04 – Phiên 2026-12-23-04 – MoneySave · đồng bộ từ kit (máy quét skill, bản plugin mới)
- 2026-12-23-03 – Phiên 2026-12-23-03 – MoneySave · Opus 09 · kit 2.5, rà giao diện
- 2026-12-23-02 – Phiên 2026-12-23-02 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 2.4 → 2.5)
- 2026-12-23-01 – Phiên 2026-12-23-01 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 1.15 → 2.4)
- 2026-12-08-02 – Phiên 2026-12-08-02 – MoneySave · Opus 08 · bỏ skill /tiepnhan
- 2026-12-08-01 – Phiên 2026-12-08-01 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 1.1 → 1.15)
- 2026-11-17-01 – Phiên 2026-11-17-01 – MoneySave Phiên 06 (tiếp nhận sau v2.18.0)
- 2026-11-16-06 – Phiên 2026-11-16-06 – Nhập nhanh (v2.17.0) + review Smart Insights
- 2026-11-16-04 – Phiên 2026-11-16-04 – U3 Chữ & màu
- 2026-11-16-03 – Nhật ký phiên – 2026-11-16 (Phiên 03) · Claude Opus
- 2026-11-16-02 – Nhật ký phiên – 2026-11-16 (Phiên 02) · Claude Opus
- 2026-11-16-01 – Nhật ký phiên – 2026-11-16 (Phiên 01) · Claude Opus tiếp quản
- 2026-11-04-01 – Nhật ký phiên làm việc – 2026-11-04 (Phiên 01)
- 2026-11-01-01 – Nhật ký phiên làm việc – 2026-11-01 (Phiên 01)
- 2026-10-28-01 – Nhật ký phiên làm việc – 2026-10-28 (Phiên 01)
- 2026-10-26-01 – Nhật ký phiên làm việc – 2026-10-26 (Phiên 01)
- 2026-10-25-02 – Nhật ký phiên làm việc – 2026-10-25 (Phiên 02)
- 2026-10-25-01 – Nhật ký phiên làm việc – 2026-10-25 (Phiên 01)
- 2026-10-24-02 – Nhật ký phiên làm việc – 2026-10-24 (Phiên 02)
- 2026-10-24-01 – Session 2026-10-24-01


## 2027-01-01-01 – Phiên 2027-01-01-01 – MoneySave · Opus 16 · Sửa lỗ hổng số dư

1. Dựng lại được cả 4 lỗ hổng của mục 2026-12-29-01 trên app thật với dữ liệu giả. Nặng hơn ghi nhận cũ: máy mới dùng thử rồi mới đăng nhập sẽ thay toàn bộ két Cloud.
2. **PO duyệt sửa cả 4 (01/01/2027).** Đã sửa ở v2.26.0 (FR-71, INC-20, T-59), PR #23. Không đổi schema, không đụng dữ liệu thật.
3. Tự soát tìm thêm và sửa cùng lỗi: đăng nhập tài khoản khác trên máy đang có dữ liệu; "Đồng bộ ngay" báo ✅ dù lỗi mạng; form định kỳ tự điền ví.
4. **Lưu ý cho AI tiếp theo:**
   - Never call `pushLocalToCloud` for normal sync (it overwrites blindly); go through `syncNowSmart`. `pullCloudToLocal` has no caller and can be deleted.
   - Known limits: check-then-write race under ~1 s between two devices; a device still running v2.25.1 keeps overwriting blindly until it updates; no auto-merge (auto-increment ids collide, needs a schema change).
   - `app/e2e/balance-holes.mjs`: restart vite after editing source, otherwise modules load twice and sync checks fail for no real reason.
5. Đo: khởi động ~90k · đỉnh ~324k · compact 0 · cache 96.7% · chi phí quy đổi 1282k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 0 lần (0k) · effort high:35 · làm 17 phút Giao việc: Sonnet 0, Haiku 0.

## 2026-12-31-01 – Phiên 2026-12-31-01 – MoneySave · đồng bộ từ kit (WORKFLOW 2.5 → 2.6)

1. Làm từ phiên kit theo lệnh `/kitsync`: `.claude/WORKFLOW.md` 2.5 → 2.6, thêm hướng dẫn `.claude/workflow/public.md` và máy soi `.claude/privacy_check.py`; file mẫu của kit không còn ví dụ mang tên riêng.
2. `.claude/settings.json` thêm hook soi thông tin riêng (khóa, email thật, đường dẫn máy) trước mỗi `git push` và `gh`, bỏ link phiên Claude khỏi commit và PR. Bị chặn thì sửa ngay trong commit đó; thứ được phép công khai ghi vào `.claude/privacy-allow.txt`.
3. `CLAUDE.md`: bỏ đường dẫn thư mục trên máy. Không đổi code app (vẫn bản hiện tại), dữ liệu hay schema.

## 2026-12-29-01 – Phiên 2026-12-29-01 – MoneySave · Opus 15 · Tra soát lệch số dư

1. PO phải điều chỉnh số dư lớn ở ví ngân hàng ngày 29/12, nhờ tra soát giao dịch từ tháng 11. Đã đối chiếu 6 bản sao lưu (16/11–29/12). Không sửa code; số liệu cá nhân không ghi ở đây.
2. Kết quả: số dư app tính đúng từ các giao dịch đã ghi; công thức số dư (`effectOn`) không đổi trong tháng 12. Một phần lệch được bù bởi ví tiền mặt (nhiều khả năng ghi nhầm ví). Phần còn lại chưa rõ, cần sao kê ngân hàng mới truy được.
3. **PO chốt 29/12:** dừng tra soát, theo dõi tiếp trong tháng 1/2027.
4. **Lưu ý cho AI tiếp theo:**
   - Known holes, NOT fixed, PO has not approved a fix (ask first, money/sync): (a) `triggerNow` (`pages/Budgets.tsx`) sets `lastGeneratedDate` to today, so recording early duplicates the entry on the due date (seen once in real data, November); (b) `scheduleAutoPush` (`cloudSync.ts`) pushes the whole vault without checking the remote version, so two devices can overwrite each other (from code reading, not reproduced); (c) `TxForm` preselects a wallet (category wallet, last used, else first), easy to save to the wrong one; (d) wallet page and "Chỉnh số dư" count future-dated entries, "Còn tiêu được" does not.
   - Before v2.25.0 the keypad could drop digits when typing fast, so amounts entered before 25/12 may be wrong. Not proven to be a cause here.
   - If PO reports a new gap in January: ask for the backup before and after the adjustment plus the bank statement, and compare each wallet from the 29/12 adjustment on.
5. Đo: khởi động ~88k · đỉnh ~323k · compact 0 · cache 95.7% · chi phí quy đổi 924k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 0 lần (0k) · effort medium:26 · làm 21 phút Giao việc: Sonnet 0, Haiku 0.

## 2026-12-25-05 – Phiên 2026-12-25-05 – MoneySave · Opus 14 · Kết quả thử trên S25 Ultra

1. PO thử v2.25.1 trên S25 Ultra (Samsung Internet), trả lời "Cả bốn mục đều ổn" (25/12): dải dưới đáy hết trắng (FR-70/T-58); gõ nhanh đủ số, có rung, phản hồi khi chạm rõ (FR-69/T-57). Chỉ sửa tài liệu, không sửa code.
2. **Lưu ý cho AI tiếp theo:**
   - The white strip is gone in v2.25.1, so the "still white" branch in entry 2026-12-25-04 no longer applies. Keep `<meta name="color-scheme">` (set by `applyTheme` and the head script).
   - No touch or Android colour work is left. Other items waiting on PO: `docs/08-HANDOVER.md` §6. Still no automated keypad test in the repo.
3. Đo: khởi động ~90k · đỉnh ~104k · compact 0 · cache 93.6% · chi phí quy đổi 141k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 0 lần (0k) · effort medium:7 · làm 3 phút Giao việc: Sonnet 0, Haiku 0.

## 2026-12-25-04 – Phiên 2026-12-25-04 – MoneySave · Opus 13 · Cảm giác chạm và màu Android

1. Cùng PR #18 (v2.25.0): bàn phím số không mất số, rung nhẹ, phản hồi khi chạm (FR-69/T-57). PO nói "merge" 25/12.
2. Màu Android: app được cài từ Samsung Internet (S25 Ultra), chế độ tối của trình duyệt này ép tối trang; PO xác nhận "màu đã đúng" (25/12). Không sửa code.
3. v2.25.1 (PR #19), PO nói "merge" 25/12: dải điều hướng dưới đáy Android theo giao diện tối (FR-70/T-58). Phần Samsung Internet là phép thử, chưa xác nhận.
4. **Lưu ý cho AI tiếp theo:**
   - **White bottom strip (PO, S25 Ultra, Samsung Internet with its dark mode Off, app on "Tối"):** strip is #f6f6f6, matching neither manifest colour (black background, green theme at that time) nor any page colour. v2.25.1 sets `<meta name="color-scheme">` to the chosen theme; no Samsung documentation found, so it may do nothing. If PO says it is still white, do not guess again: tell PO Samsung Internet does not let the app change it and suggest installing from Chrome (data is per browser: sign in, sync, compare counts first). Do not use `display: fullscreen` (hides the status bar).
   - Chrome >= 156 paints that strip from the manifest `theme_color` (reports from other projects, not checked on a device here), hence black; the status bar follows `<meta name="theme-color">` (still green).
   - PR #18 is merged. Waiting on PO: try fast typing and vibration on the real S25 Ultra. No automated keypad test in the repo yet (checked with a throwaway Playwright script).
   - Android colours are solved (Samsung Internet dark mode, see the 2026-12-25-03 entry). No app code change; try the touch fixes in Samsung Internet too.
   - An `@supports not (color-mix)` fallback was built, matched the normal colours in a simulated old engine, then dropped before commit: PO runs Chrome 159, so it fixed nothing. Do not rebuild it unless a real old device shows up.
   - Keypad digits act on `pointerdown`; XONG and suggestion chips stay on `click` on purpose (closing on pointerdown lets the tap fall through to the form).
   - Clickable elements that are not `button`/`a`/`role=button` need class `tap` for press feedback.
5. Đo: khởi động ~90k · đỉnh ~299k · compact 0 · cache 98.3% · chi phí quy đổi 1473k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 2 lần (4k) · effort medium:58 · làm 20 phút. suite < 1 phút. Giao việc: Sonnet 0, Haiku 0.

## 2026-12-25-03 – Phiên 2026-12-25-03 – MoneySave · Opus 12 · Giao diện hộp thoại

1. v2.23.0 (PR #15), PO duyệt bản dựng rồi giao merge 25/12: 4 hộp thoại theo kiểu mới (FR-65/T-52).
2. Sửa hai lỗi cũ theo PO: thẻ quá hạn hiện đúng hạn cũ (FR-66/T-53); rời "Chuyển tiền" thì tự tắt "Không tính vào báo cáo".
3. PO góp ý "Ghi ngay" cạnh công tắc thiếu thẩm mỹ → thành chữ bấm được cạnh ngày.
4. v2.24.0 (PR #16): PO chốt "chỉ ẩn khoản cân đối số dư" khỏi danh sách giao dịch, số dư vẫn tính (FR-67/T-54). Đã merge.
5. v2.24.1: PO đồng ý nút trả thẻ chỉ điền phần đến hạn (FR-66/T-55). Đã merge (PR #17).
6. v2.25.0: PO chê làm lắt nhắt → làm mới toàn bộ hộp thoại còn lại trong một lần (FR-68/T-56). PR #18, CI đạt. **PO: chưa merge**, bàn giao phiên mới.
7. PO thử máy thật 25/12: iPhone đẹp cả hai giao diện; Android thì sáng/tối nhạt, thẻ không có ánh màu, sáng bị xám bạc; bấm nhanh trên bàn phím số bị mất số; muốn rung nhẹ khi bấm. Đã dựng lại lỗi, chưa sửa.
8. **Lưu ý cho AI tiếp theo:**
   - Branch `claude/clever-darwin-l4q7fy`, PR #18 (v2.25.0) is open as a draft and must NOT be merged until PO says "merge". Continue on top of it; the fixes below can ship in the same release.
   - **Missed digits (reproduced with CDP touch events on the real `Keypad`):** `components/Keypad.tsx` listens to `click`. Two overlapping fingers -> 0 of 6 digits; finger sliding 18px -> 0 of 6; clean single taps, edge taps and gap taps are fine. Fix: act on `onPointerDown` (primary button only), keep `onClick` only for keyboard/screen reader (`e.detail === 0`) so nothing is entered twice; `touch-action: none` on the key grid; check that XONG closing on pointerdown does not click through to what is under it (keep XONG on click if it does). `handleKeyPress` reads `cleanVal` from the last render: verify two quick events do not overwrite each other. This is money input: re-run the overlap/slide cases, and test each digit enters exactly once.
   - **Haptics:** `navigator.vibrate?.(10)` on key press works on Android only. Safari on iPhone has no official vibration API: tell PO, do not promise it. Press feedback for the rest: `:active` exists only on `.btn/.icon-btn/.seg/.nav/keypad`; rows (`.rp-link`, `.dl-row`, `.ov-link`, `.quick-cats`, `.dl-terms`, `.dl-sel`, `.ios-switch`, `.dl-ib`) have none.
   - **Android colours: SOLVED by PO, not an app bug (25/12).** Phone is a Galaxy S25 Ultra; MoneySave had been installed from Samsung Internet, not Chrome 159 as first said. Its own dark mode re-darkens the page (white cards -> #1f1f1f with "Sáng" on) even though the app opts out with `color-scheme: light only`. No colour work needed; do not change app colours for this. Remaining work is only touch: missed digits, vibration, press feedback; also try it in Samsung Internet. If PO moves to the Chrome install: data is per browser, so sign in, let it sync and compare transaction/wallet counts before removing the old one.
   - **Old-engine theory (superseded, see above):** 58 lines in `index.css` plus inline styles use `color-mix()`, which needs Chromium/WebView 111+ (03/2023). In older engines `color-mix(... var())` is invalid at computed time, so the background becomes transparent: no tint on `.rp-hero`, light cards take the grey page colour, nav and chips lose their fill. Simulated by replacing `color-mix(` in served files. A plain declaration placed before it does NOT help because of `var()`; use an `@supports not (color: color-mix(in srgb, red, red))` block. iPhone look must not change (PO likes it). First ask PO for the phone model, which browser, and its version; if the engine is 111+, the cause is different (browser force-dark, or a low-contrast screen where the 12% tint on #f3f5f8 is invisible).
   - Transfer fees saved with the transfer's "Không tính vào báo cáo" on are expenses with the flag, so they are hidden too (told PO).
   - Waiting on PO: check v2.23.0 on a real iPhone; older items in the 2026-12-25-02 entry.
   - `previousStatementDebt` now excludes unbilled installment principal. Limits: an installment conversion fee is not in the card debt unless recorded as its own expense, so it is not in the due amount; an early full payoff must be marked paid (all cycles) or the due amount reads low.
   - PO (25/12): transactions marked "Không tính vào báo cáo" are deliberate balance adjustments between accounts, not mistakes. Never flag, "repair" or bulk-clear them.
   - PO (25/12): do a whole family of changes in one release; do not propose leftovers piecemeal.
   - All dialogs now use `.sheet dl`. Lists: `PickRow` in `.card.dl-list`. `NumericInputBox` variant `field` and `InAppSelect` variant `pill` are gone.
   - Shared pieces: CSS `.dl*`, `SheetHead`, `variant="row"` on `InAppSelect`/`NumericInputBox`, `label` on `DateInput`. Sticky footer needs the negative `bottom` (sheet padding).
9. Đo: khởi động ~85k · đỉnh ~364k · compact 2 · cache 96.8% · chi phí quy đổi 3570k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 4 lần (123k) · effort medium:104 · làm 79 phút · suite < 1 phút. Giao việc: Sonnet 2 (soi ảnh giao diện), Haiku 0.

## 2026-12-25-02 – Phiên 2026-12-25-02 – MoneySave · Opus 11 · Giao diện Tổng quan

1. v2.21.0 (PR #13), PO nói "merge" 25/12: Tổng quan theo kiểu trang Báo cáo, Smart Insights dạng "nhãn – số", Cài đặt gọn. Không đổi cách tính tiền, không đổi schema.
2. PO duyệt xoá bản sao an toàn trên máy cũ hơn 14 ngày (tối đa 15, luôn giữ 5 bản mới nhất): `pickSnapshotsToPrune`, FR-63/T-50. Drive vẫn giữ 30 bản.
3. v2.22.0: Sổ, Ví, Ngân sách theo kiểu mới (FR-64/T-51), PO giao làm rồi merge luôn, không qua bản dựng. Bản xem thử theo nhánh (`previewDemo.ts`): chỉ chạy ở tên miền `-git-claude-`, tự nạp dữ liệu mẫu, chặn kết nối tài khoản thật.
4. **Lưu ý cho AI tiếp theo:**
   - Waiting on PO: real Google Drive backup + restore from the new Settings layout; "Còn tiêu được" vs real numbers (T-46/T-47); Drive reminder on two devices (T-43..T-45).
   - Not tested here: real iPhone, real Drive.
   - Vercel posted no commit status on PR #13 or its merge commit, yet the live site did serve v2.21.0 (checked over HTTP; host `moneysavedl.vercel.app` is now allowed in the environment). Verify live by version string, not by status.
   - All five main pages now share the report style (`rp-*`, `ov-*` CSS, `ListRows.tsx`). Modals (TxForm, FundForm, CreditCardDetailModal, SavingsGoalsModal, RecurringForm, BudgetFormModal) still old style: ask PO before touching.
   - Expenses in transaction rows show red without a minus sign while day totals have one (old behaviour, kept).
5. Đo: khởi động ~90k · đỉnh ~356k · compact 1 · cache 97.3% · chi phí quy đổi 2488k · ghi lại cache 0 lần (0 sau nghỉ, 0k) · subagent 2 lần (60k) · effort medium:80 · làm 64 phút. suite < 1 phút. Giao việc: Sonnet 1 (soi ảnh giao diện), Haiku 0.

## 2026-12-25-01 – Phiên 2026-12-25-01 – MoneySave · Opus 10 · Chỉnh nhỏ giao diện

1. v2.19.0: lịch chi tiêu, nhắc sao lưu Drive theo mốc chung giữa thiết bị, sửa 3 lỗi hiển thị + "Gần đây" (chi tiết `CHANGELOG.md`). Không đổi schema Dexie.
2. Nguyên nhân nhắc lặp: mốc sao lưu Drive chỉ nằm trong `localStorage` từng máy; máy đã nối Drive còn bị nhắc thêm file JSON.
3. PO duyệt bản dựng trang Báo cáo → đã làm vào `PeriodReport` màn chính (lịch trên "Tiền đi đâu?"). Nét riêng, tránh giống app mẫu: thanh heo đất, vạch "mức thường", giữ màu và biểu tượng nhóm của người dùng.
4. Kit: repo kit có lần đẩy 24/12, sau lần giao 23/12; không gắn repo kit vào phiên này nên chưa biết nội dung.
5. v2.19.0 merge 25/12 (PR #10). v2.20.0: Tổng quan hiện "Còn tiêu được" + "Đang có trong ví"; PO chọn phương án hai con số, trả góp trừ kỳ tới. Quy tắc: `01-SRS` FR-61. Merge 25/12 (PR #11).
6. v2.20.1: trừ thêm tiền đã dành cho mục tiêu tiết kiệm (PO chốt). PO nói "merge" 25/12 (PR #12).
7. **Lưu ý cho AI tiếp theo:**
   - Waiting on PO: compare "Còn tiêu được" breakdown with real numbers (T-46/T-47); Drive reminder on two real devices (T-43..T-45). Not tested here: real Google Drive, real devices.
   - UI: only the period report, spending calendar and Overview balance were redesigned. PO liked the report style (big number, piggy bar, user's own category colours). PO asked "bắt đầu làm giao diện chưa?" at the end: ask which screen comes next, show a mock-up first, one screen per slice.
   - "Tổng cộng" in the wallet picker, Ledger and "Ví của tôi" page still use the full balance (future transactions included, excluded cards left out), so they differ from Overview on purpose. Ask PO before changing.
   - Not fixed, found in review: at 320px long top-level category names are cut with an ellipsis in the report.
   - Session tested with Playwright by seeding IndexedDB via `import('/src/db.ts')` on the Vite dev server.
8. Đo: khởi động ~90k · đỉnh ~361k · compact 1 · cache 97.8% · chi phí quy đổi 2613k · ghi lại cache 0 lần · subagent 2 lần (54k) · effort medium · làm 40 phút · suite < 1 phút. Giao việc: Sonnet 1 (soi ảnh trang Báo cáo); logic tiền Opus tự làm.

## 2026-12-23-04 – Phiên 2026-12-23-04 – MoneySave · đồng bộ từ kit (máy quét skill, bản plugin mới)

1. Làm từ phiên kit theo lệnh `/kitsync`: `.claude/vet_skill.py` báo cả địa chỉ mạng mới trong `SKILL.md` và file cấu hình; `.claude/kit-cloud.sh` cài `ponytail` 5.4.0 và `ui-ux-pro-max` bản 16/12 trên cloud, đã thẩm định ở kit. WORKFLOW vẫn 2.5.
2. Không đổi code app (vẫn v2.18.1), không đổi dữ liệu hay schema. Chưa cài thử hai bản plugin này trên một phiên cloud mới.

## 2026-12-23-03 – Phiên 2026-12-23-03 – MoneySave · Opus 09 · kit 2.5, rà giao diện

1. Kiểm kit: phiên mở lúc 2.4, `main` đã có 2.5 (PR #7) → kéo về, khớp.
2. Đổi tên phiên 01–06 và 08 về mẫu `✅ Xong — MoneySave · Opus NN · <chủ đề>` (07 đã đúng); phiên này là Opus 09. Ba phiên phụ kiểm tra plugin/kho (đã lưu trữ) giữ tên cũ.
3. Rà giao diện v2.18.1, đưa PO kế hoạch và bản vẽ hai hướng. **PO không duyệt phần nào**, sẽ tự đề xuất các thay đổi nhỏ → đã gỡ kế hoạch và bản vẽ (còn trong lịch sử nhánh). Không đổi code app, dữ liệu hay schema.
4. **Lưu ý cho AI tiếp theo:** làm đúng thay đổi nhỏ PO nêu, không mở rộng. Lỗi thấy khi rà ghi ở `08-HANDOVER` §6, chưa sửa. T-42 (lịch chọn ngày trên iPhone) vẫn chờ PO thử.

## 2026-12-23-02 – Phiên 2026-12-23-02 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 2.4 → 2.5)

1. Làm từ phiên kit theo lệnh `/kitsync`: lỗi an toàn giao ngay, cải tiến thường gom lại, giao khoảng mỗi tuần một lần.
2. Chỉ đổi `.claude/WORKFLOW.md` và `.claude/workflow/project-setup.md`. Không đổi code app (vẫn v2.18.1), không đổi dữ liệu hay schema.

## 2026-12-23-01 – Phiên 2026-12-23-01 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 1.15 → 2.4)

1. Làm từ phiên kit: PO chốt kit tự đẩy bản mới xuống các dự án, PO không phải mở từng dự án.
2. WORKFLOW gọn lại và chuyển sang tiếng Anh (phần chỉ AI đọc); phần ít dùng tách ra `.claude/workflow/`. Thêm `vet_skill.py`, cổng hỏi trước lệnh cài trong `.claude/settings.json`, `.claude/cloud-setup.sh` và `kit-cloud.sh`.
3. Sửa các chỗ trỏ mục cũ trong `CLAUDE.md`, `08-HANDOVER` §8, `NOW.md`. Đảo quy tắc cũ: **không chọn thêm repo kit khi mở phiên cloud**, vì phiên nhiều repo không chạy hook và cổng hỏi của dự án.
4. Không đổi code app (vẫn v2.18.1), không đổi dữ liệu hay schema.
5. Còn lại: PO thay ô Setup script của môi trường `Claudekit` bằng dòng gọi script trong repo, sau khi merge.

## 2026-12-08-02 – Phiên 2026-12-08-02 – MoneySave · Opus 08 · bỏ skill /tiepnhan

1. Đầu phiên thiếu skill ponytail/ui-ux-pro-max: phiên không gắn repo kit nên setup script bỏ qua bước chép. Đã `add_repo` kit (chỉ đọc) và chép tay; ghi `docs/KIT_FEEDBACK.md`. Mở phiên sau nhớ chọn cả repo kit.
2. PO chốt bỏ skill `/tiepnhan` (trùng với mục "Nhận gọn" của WORKFLOW và dòng "Trước khi làm việc" của `CLAUDE.md`). Đã xoá `.claude/skills/tiepnhan`, sửa `CLAUDE.md` và `08-HANDOVER` §8.8. Không đổi code app (vẫn v2.18.0).
3. **Lưu ý cho AI tiếp theo:** PO muốn cập nhật app nhưng chưa chốt tính năng (gợi ý backlog: ảnh hoá đơn, đa tiền tệ, khoá PIN/WebAuthn). v2.18.0 PO đã thử OK (T-40/T-41, 17/11).
4. PO báo lỗi lịch chọn ngày khi thêm giao dịch (thiếu ngày, lệch thứ). Tái hiện bằng Playwright ở 320px: ô ngày bị ép rộng 56px → cột CN tràn ra ngoài, ngày 1/12 nằm dưới T4. Sửa `index.css`: lưới `repeat(7, minmax(0, 1fr))`, ô `min-width: 0; padding: 0`. Kiểm lại 320px/1280px đúng (T-42). v2.18.1. SRS không đổi (sửa lỗi hiển thị, không thêm yêu cầu). Chờ PO thử trên iPhone.

## 2026-12-08-01 – Phiên 2026-12-08-01 – MoneySave · đồng bộ quy tắc từ kit (WORKFLOW 1.1 → 1.15)

1. PO hỏi ý nghĩa thư mục dự án trên Mac: chỉ là bản sao, app chạy kiểu A (Vercel + Firebase) nên không cần Mac. Soạn prompt cho phiên chạy trên Mac kiểm tra trước khi xoá (chỉ đọc).
2. PO yêu cầu cập nhật từ kit: chép `.claude/WORKFLOW.md` bản 1.15, thêm file kit: `.claude/settings.json` (hook in lại sổ tay sau compact), `.claude/kit_metrics.py`, `docs/NOW.md`, `docs/metrics/sessions.csv` (mở ngoại lệ trong `.gitignore`, vì `*.csv` bị chặn để bảo vệ dữ liệu tài chính), `docs/KIT_FEEDBACK.md`.
3. `CLAUDE.md`: thêm mục "Nơi làm việc" (Mac + cloud, việc chỉ làm trên máy thật, MCP: không dùng); "Khác quy tắc chung" thêm: không cần `merge=union` (nhật ký mỗi phiên một file), tiền/đồng bộ/schema Opus tự làm hoặc review từng dòng.
4. `08-HANDOVER` §8.1/§8.2/§8.7: bỏ "bàn giao ngay sau lần compact đầu tiên", thay bằng mốc theo ranh giới việc (≥250k xong lát; auto-compact ~400k; không quá 500k), thêm dòng `Đo:` khi bàn giao. Nhánh `claude/s4b-drive-sync` vẫn giữ dự phòng, không gộp. Chỉ đổi tài liệu/cấu hình, không đổi code app.
5. Đo: ? (script đọc transcript lúc bàn giao; phiên này chưa bàn giao) · Giao việc: 0, vì việc chỉ chép file và sửa tài liệu ngắn.
6. PO chốt đổi thư mục `doc/` thành `docs/` cho giống kit (dễ thống nhất giữa các dự án). Đã `git mv` cả thư mục (giữ lịch sử file) và sửa mọi đường dẫn `doc/` → `docs/` trong README, CHANGELOG, CLAUDE.md, skill `/tiepnhan`, `.gitignore`, `.claude/settings.json`, `app/.env.example` và các file tài liệu; bỏ dòng "dùng `doc/`" khỏi mục "Khác quy tắc chung".

7. PR #3 đã merge (WORKFLOW 1.15 + đổi `doc/` → `docs/`). PO chốt thống nhất nốt với kit: gộp 15 file `docs/sessions/*.md` thành `docs/SESSIONS_LOG.md` (mục mới nhất ở trên, chép nguyên văn, tiêu đề con hạ một cấp; script kiểm 15/15 mục khớp nội dung gốc), thêm `.gitattributes` `merge=union` cho file này; sửa tham chiếu ở `CLAUDE.md`, `08-HANDOVER`, `00-INDEX`, `06-ROADMAP`, skill `/tiepnhan`.
8. Skill: bỏ bản chép ponytail/ui-ux-pro-max trong `.claude/skills/` (chỉ giữ `tiepnhan`); setup script môi trường cloud "Claudekit" thêm bước chép skill từ kit (PO duyệt, đã chạy thử trong phiên này; phiên mới đầu tiên sẽ là lần kiểm thật). Ghi `docs/KIT_FEEDBACK.md`: đường dẫn `${CLAUDE_PLUGIN_ROOT}` trong skill ui-ux-pro-max sai khi chép ngoài plugin.
9. Bàn giao: PR #4 merge xong là `main` khớp kit (WORKFLOW 1.15). App vẫn v2.18.0, không đổi code. **Lưu ý cho AI tiếp theo:** PO muốn chuẩn bị cập nhật app MoneySave (chưa nói tính năng) → mở phiên bằng `/tiepnhan`, hỏi PO việc cụ thể; kiểm đầu phiên có skill ponytail/ui-ux-pro-max (lần đầu chép từ kit qua setup script). Nhánh `claude/s4b-drive-sync` vẫn giữ dự phòng.
10. Đo: khởi động ~75k · đỉnh ~239k · compact 0 · cache 98.5% · chi phí quy đổi 1904k · subagent 0 lần · làm 13 phút · Giao việc: 0, vì chỉ sửa tài liệu/cấu hình, không viết code.

## 2026-11-17-01 – Phiên 2026-11-17-01 – MoneySave Phiên 06 (tiếp nhận sau v2.18.0)

1. Tiếp nhận từ phiên 05 (lời nhắn bàn giao qua `create_session`). `main` = v2.18.0 (ecfec82), 83/83 test.
2. PO xác nhận đã thử v2.18.0 trên máy thật – OK hết → `docs/05-TEST-PLAN.md` T-40, T-41: ✅ PO (17/11/2026).
3. PO đồng ý lưu trữ (archive) các phiên 01–04 đã `[XONG]` → đã archive 4 phiên. Phiên 05 giữ lại (phiên cha của phiên này).
4. Repo GitHub: dấu ✗ đỏ "github-pages" là 2 lần deploy GitHub Pages lỗi từ 3 tuần trước (workflow đã xoá, app chạy trên Vercel); CI hiện xanh. Hướng dẫn PO xoá Environment `github-pages` (Settings → Environments) – PO tự làm.
5. (19/11) PO yêu cầu áp dụng quy trình chung từ kit `duylequoc1710/my-claude-kit-duyle` (WORKFLOW 1.1): chép `.claude/WORKFLOW.md`, nạp bằng `@.claude/WORKFLOW.md` đầu `CLAUDE.md`, khai báo **Triển khai kiểu A** (Vercel + Firebase, tự triển khai khi merge).
6. Báo PO 8 chỗ CLAUDE.md cũ khác WORKFLOW; PO "ok theo khuyến nghị": theo quy tắc chung – bàn giao bằng lời nhắn cho PO mở phiên (chỉ tự tạo phiên khi đã xong + merge), tên phiên `MoneySave · Opus NN · …`/`✅ Xong —`, PR rồi PO nói "merge" thì AI merge PR, commit tiếng Việt, Opus/Sonnet; giữ riêng dự án – nhật ký `docs/sessions/` từng file, skill chép sẵn (không plugin, không graphify); tạo môi trường cloud riêng "MoneySave".
7. `CLAUDE.md` viết lại: bỏ phần trùng WORKFLOW, thêm mục "Khác với quy tắc chung". Cập nhật `08-HANDOVER` §8.4/§8.7/§8.8 và skill `/tiepnhan` (gộp nhánh `claude/*` chưa merge trừ `claude/s4b-drive-sync`). Gộp dòng nhật ký phiên 02 còn sót trên `claude/happy-sagan-q2h7at`. Chỉ đổi tài liệu, không đổi code app.


## 2026-11-16-06 – Phiên 2026-11-16-06 – Nhập nhanh (v2.17.0) + review Smart Insights

(Tiếp nối cùng cuộc trò chuyện phiên 05; đặt số 06 để không trùng file `2026-11-16-05.md` trên nhánh `claude/s4b-drive-sync`.)

1. PO quyết định giữ Firebase, tạm dừng S4b (nhánh `claude/s4b-drive-sync` giữ làm dự phòng, chưa merge – nếu làm tiếp thì đổi số version sau bản này).
2. PO chọn làm "Nhập nhanh": ghi nhớ nhóm chi thường xuyên (vd. Ăn uống) để đỡ phải chọn. Nhánh `claude/quick-entry` tách từ `main` (v2.16.1).
3. `lib.ts`: `rankFrequentCategories(txs, type, limit=4)` (đếm số lần dùng, hoà → gần nhất, bỏ `recurringId`/`savingsAction`), `lastFundForCategory`. `TxForm.tsx`: khi thêm mới đọc giao dịch 90 ngày (`where('date').aboveOrEqual`, có index); nhóm mặc định = hạng 1; hàng `.quick-cats` (tối đa 4, ≥ 44px, `aria-pressed`, vuốt ngang) khi có ≥ 2 nhóm; ví mặc định = `cat.fundId` → ví dùng gần nhất cho nhóm (nếu chưa lưu trữ) → ví đầu. Gộp 2 chỗ chọn nhóm thành `pickCategory`. Sửa giao dịch cũ: không đổi.
4. Test +2 (`app.test.ts`) → 78/78; build xanh; lint 0 lỗi (3 cảnh báo `Date.now` trong `save()` của TxForm có từ trước). Playwright iPhone 13 + dữ liệu mẫu trong trình duyệt thử: hàng nút hiển thị đúng. Không đổi schema.
5. Review Smart Insights (`smartInsights.ts`) – các điểm chưa thực tế, chờ PO chốt hướng sửa:
   - Rò rỉ vi mô: mọi nhóm có ≥ 2 khoản ≤ 200k cộng ≥ 100k đều bị gắn "rò rỉ" → Ăn uống hằng ngày luôn bị báo.
   - Đột biến: khoản 1 lần/tháng (tiền nhà, học phí) trả đầu tháng → so với 30% mức trung bình tháng → báo "tăng gấp 3x" sai.
   - Dự báo chốt tháng: khoản lớn đầu tháng bị nhân theo tốc độ ngày; nếu ngân sách chỉ đặt vài nhóm thì "% định mức" so tổng chi với tổng ngân sách một phần → luôn báo vượt.
   - Nhịp cuối tuần / ngày cao điểm: 1 khoản lớn quyết định "ngày chi mạnh nhất"; số tuần quan sát ước lượng theo 30 ngày/tháng.
   - Sau ngày lương: 5 ngày sau lương gồm tiền nhà/hoá đơn → gọi "vung tay" sai.
   - Chi phí cơ hội: không ghi thu nhập → giả định 15 triệu/tháng; quy "giờ làm việc", lãi kép 6,5%, số tiền "cất ngay" tự đặt (tối thiểu 200k, 20% nhóm lớn nhất) → con số không có cơ sở.
   - Hạn mức gợi ý: max(1,5× đã chi, 1 triệu) – tuỳ ý.
6. PO đồng ý hướng sửa Smart Insights: viết lại `smartInsights.ts` (kết quả mới: `forecast`, `rises`, `net`, `weekly`, `heroCards`; bỏ `burnRate/anomalies/temporal/opportunityCost`). Nguyên tắc: tách khoản lớn (≥ max(1tr, 10% TB tháng)) khỏi chi hằng ngày; so cùng kỳ (đến cùng ngày của 3 tháng trước); không giả định lương/lãi suất. Chi tiết công thức: 01-SRS FR-55.
7. `SmartInsightsModal.tsx` viết lại 4 phần: Dự báo cuối tháng (thanh đã chi vs vạch "cùng kỳ thường lệ"), Nhóm chi tăng so với cùng kỳ, Thu – chi tháng này, Nhịp chi trong tuần. `Overview.tsx`: bỏ nhãn "~Xh làm" → "% tổng chi"; thanh tiến độ dùng vạch cùng kỳ thay % thời gian; ghi chú chuyển tiết kiệm đổi tên.
8. Test Smart Insights cũ (khẳng định rò rỉ vi mô, payday, lương/176 giờ) thay bằng 3 kịch bản thực tế → 80/80; build xanh; lint 0 lỗi. Playwright iPhone 13 + dữ liệu mẫu: thẻ Tổng quan và màn chi tiết hiển thị đúng; 1–2 ảnh gửi PO.
9. Lưu ý: gợi ý "Chuyển phần dư vào Ví Tiết Kiệm" dùng toàn bộ phần dư dự kiến (làm tròn xuống 100k) – người dùng sửa được số trong form chuyển quỹ.
10. `/ponytail-review`: Ship; 1 gợi ý (nhóm "Không nhóm" lọt vào danh sách tăng so cùng kỳ → nút hạn mức không làm gì) → đã sửa. Cập nhật 08-HANDOVER §2/§6.
11. PO nói "merge" → `claude/quick-entry` đưa lên `main` (fast-forward), v2.17.0 lên production Vercel.
12. PO xác nhận v2.17.0 trên máy thật: nhập nhanh + Smart Insights ổn (T-38/T-39 ✅).
13. PO chọn làm "gợi ý số tiền hay nhập" + gộp "Giao dịch gần đây" và "Chi tiêu nhiều nhất" ở Tổng quan. Tiếp tục trên nhánh `claude/quick-entry` (đã ff theo `main`).
14. `lib.ts` `frequentAmounts` → `Keypad suggestions` trong `TxForm` (tái dùng hàng nút có sẵn của bàn phím, không thêm UI mới). `Overview.tsx`: bỏ thẻ "Chi tiêu nhiều nhất" cuối trang, gộp vào thẻ 2a với `.seg` 3 tab (`listTab`; `topScope` suy ra từ tab). Nhãn "Chi nhiều tháng" xuống 2 dòng ở 390px → đổi "Chi tuần này"/"Chi tháng này".
15. Kiểm tra: 81/81, build xanh, lint 0 lỗi; Playwright iPhone 13 + dữ liệu mẫu (3 ảnh kiểm tra). v2.18.0: CHANGELOG, README, FR-56, T-40, 08-HANDOVER §2.
16. PO góp ý (ảnh Sổ giao dịch tab Tương lai): (a) bỏ nút "Thêm giao dịch" thừa trong ô trống; (b) xem tháng nào bấm thêm thì ngày mặc định thuộc tháng đó; (c) hiện giờ:phút lúc bấm Lưu cho giao dịch ghi đúng ngày, ghi bù/ghi trước có chú thích ngắn cùng kiểu.
17. Làm: `lib.ts` `defaultTxDate`, `txTimeLabel`, `txFormPageDefaults` (biến dùng chung, Sổ giao dịch đặt khi đổi khoảng, xoá khi rời trang; để ở lib.ts tránh cảnh báo fast-refresh); `TxFormDraft.date`. Nhãn giờ dùng `createdAt` có sẵn (giữ nguyên khi sửa và khi đồng bộ/khôi phục – `importAll` bulkAdd nguyên bản) → không đổi schema. Chú thích ghi bù/ghi trước: "nhập dd/MM/yyyy".
18. Kiểm tra: 83/83, build xanh, lint 0 lỗi (17 cảnh báo, như `main`); Playwright: hàng "16:05 · Cà phê", tab Tương lai không còn nút thừa, nút nổi mở form ngày 16/12/2026. Gộp vào v2.18.0 (chưa merge): CHANGELOG, README, FR-57, T-41.
19. PO nói "merge" → `claude/quick-entry` (v2.18.0) đưa lên `main` (fast-forward), lên production Vercel.
20. (2026-11-17) Rà soát phiên: 01–04 đã xong, đổi tên thêm `[XONG]`; phiên này đổi tên "MoneySave Phiên 05 – v2.17–2.18 …". Chuỗi phiên lồng 01→05 (độ sâu 4/8) – không có công cụ gỡ quan hệ cha–con. Phiên 04 còn nhánh `claude/docs-firebase-kept` (1 commit tài liệu "giữ Firebase") chờ PO "merge".
21. PO hỏi dùng `/init` mỗi phiên → không nên (tạo lại `CLAUDE.md`). Tạo skill dự án `/tiepnhan` (`.claude/skills/tiepnhan/SKILL.md`) cho phiên PO tự mở; PO chốt: AI vẫn tự bàn giao bằng `create_session` khi gần ngưỡng context. Cập nhật `CLAUDE.md`, 08-HANDOVER §8.8, `.claude/skills/SOURCES.md`. Nhánh `claude/tiepnhan`, chờ PO "merge" (skill chỉ có hiệu lực ở phiên mới khi đã lên `main`).
22. PO nói "merge" (2026-11-17) → `claude/tiepnhan` (ff) và `claude/docs-firebase-kept` (merge, gỡ xung đột 08-HANDOVER §6: giữ dòng v2.17/v2.18/S4b tạm dừng, bỏ dòng định hướng S4b cũ) lên `main`.
23. Vượt ngưỡng context → tự bàn giao: tạo "MoneySave Phiên 06 – tiếp nhận sau v2.18.0" (create_session, từ `main` ecfec82, nhật ký mới `2026-11-17-01.md`). Phiên này đổi tên `[XONG] MoneySave Phiên 05 – …`.


## 2026-11-16-04 – Phiên 2026-11-16-04 – U3 Chữ & màu

1. Tiếp nối phiên 03. Đã đọc: `CLAUDE.md`, 08-HANDOVER §2/§5/§6/§8, nhật ký 03 (mục 9, 11, 22, 23), `11-UI-PLAN.md` §3–§4. `main` = v2.15.1, test 73/73.
2. Nhánh `claude/ui-u3` tách từ `main`. Chạy `npm ci` (container mới chưa có `node_modules`).
3. Skill `ui-ux-pro-max`: `search.py --domain typography` (thân chữ 16px trên di động, nhãn 12px), `--domain color` + `references/pro-rules.md` (token ngữ nghĩa theo theme, chữ ≥ 4.5:1 cả Sáng/Tối, không dùng mã màu cứng riêng từng màn hình). Không đổi font (giữ font hệ thống theo 11-UI-PLAN §2).
4. Đo tương phản giao diện Sáng (trước): `--mut` #64748b trên nền trang 4.36; `--acc/--inc` #16a34a 3.02–3.30; chữ trắng trên nút xanh 3.30; cam #f59e0b 2.15; xanh dương #1d9bf0 3.00; cyan #06b6d4 ~2.4.
5. Màu: token Sáng mới `--mut` #55657a, `--acc/--inc` #15803d, `--exp` #be123c, thêm `--warn` #b45309, `--info` #0369a1 (đều ≥ 4.5:1 trên `--card` và `--bg`; chữ trắng trên nút xanh 5.02). Tối: thêm `--warn` #f59e0b, `--info` #1d9bf0 (giữ nguyên màu cũ). `--warn` trước đó đã được `TxDetailModal` dùng nhưng chưa khai báo.
6. Chữ màu cứng → token (Báo cáo, Tổng quan, Sổ giao dịch, Mục tiêu, Nhận định, icon Cài đặt/Sao lưu). **Giữ mã hex** ở: màu dữ liệu (màu mục tiêu lưu DB, màu danh mục mặc định, dữ liệu biểu đồ), thuộc tính SVG (`fill`/`stroke`/`stopColor` – không nhận `var()`), chuỗi ghép độ trong suốt (`+ '28'`). Script đổi tự động lỡ chạm 7 chỗ màu dữ liệu → phát hiện khi đọc diff, đã hoàn tác trước commit.
7. Sửa lỗi cũ: `paceColor`/`badgeColor` ghép `${màu}44` với `var(--exp)` thành chuỗi không hợp lệ → dùng `color-mix`.
8. Chữ: `body` 14.5 → 16px + `tabular-nums`; cỡ lẻ quy về thang {12,13,14,15,16,17,18,20,22,24,26,28,30,32,34} (12.5/12.8→13, 13.5→14, 14.5→15, 15.5→16, 16.5→17, 19→20, 25→24) trong `index.css` và mọi `.tsx`.
9. Phần dời từ U1/U2: `.btn`, `.seg button`, `.m-tab`, `.wallet-pill-btn`, `.close-pill-btn`, `.ml-tx-cancel-btn` cao ≥ 44px; `.circle-pill-btn` và nút quay lại Chi tiết giao dịch 38 → 44px; tab Đăng ký/Đăng nhập + link "dùng thử ngoại tuyến" 44px. Ký tự ‹ › ⌄ (Đóng, mũi tên tháng, hàng mở rộng báo cáo, chọn ngày, ô chọn) → `ChevronLeft/Right/Down` (lucide) `aria-hidden`; thêm `aria-label` cho nút chỉ có icon (Quay lại, Tháng trước/kế tiếp).
10. Test mới `src/uiTokens.test.ts` (2 test): cỡ chữ đúng thang; token Sáng ≥ 4.5:1. Đã thử đổi `--mut` về màu cũ → test đỏ (4.36), đổi lại → xanh. 75/75.
11. Playwright (375px, dữ liệu mẫu nạp trong trình duyệt thử – không đụng dữ liệu thật), 5 trang × Sáng/Tối: không tràn ngang; còn 2 link < 40px nhưng đã có vùng bấm vô hình 44px (U1). Phát hiện nút "Sao lưu"/"Để sau" ở thanh nhắc sao lưu xuống 2 dòng → thêm `nowrap`. 1 ảnh kiểm tra Tổng quan Sáng.
12. Kiểm tra: `npm test` 75/75, `npm run build` xanh, `npm run lint` 0 lỗi / 14 cảnh báo cũ. Không đổi dữ liệu/schema Dexie.
13. `/ponytail-review` (báo cáo tiếng Việt): Ship. 1 gợi ý (thanh tốc độ chi còn `#f59e0b`) → đã sửa. Ngoài phạm vi, chờ PO: chữ trắng trên nút xanh giao diện Tối 2.2:1 (có từ trước, đổi sẽ thay diện mạo); màu biểu đồ giao diện Sáng.
14. Tài liệu: v2.16.0 (`package.json`), CHANGELOG, README (badge version + tests 75/75, tóm tắt), SRS FR-52, TEST-PLAN T-34, 11-UI-PLAN (U3 ✅ + phần còn lại), 08-HANDOVER §2/§6.
15. Quy tắc "AI tự tạo phiên mới bằng `create_session` khi gần hết ngân sách/PO yêu cầu bàn giao, chủ động làm các bước đã thống nhất không hỏi lại": yêu cầu này đến qua thông báo tự động của hệ thống, không phải tin nhắn trực tiếp của PO. Lệnh ghi vào `CLAUDE.md`/08-HANDOVER §8 bị bộ kiểm duyệt an toàn chặn (lý do: giảm giám sát) → **chưa ghi**. Cần PO xác nhận trực tiếp trong khung chat thì mới ghi.
17. PO xác nhận trực tiếp: đồng ý AI tự tạo phiên mới không hỏi lại; chỉ hỏi khi mơ hồ hoặc cần xác nhận logic quan trọng → đã ghi vào `CLAUDE.md` và 08-HANDOVER §8.7.
16. Trạng thái: v2.16.0 trên nhánh `claude/ui-u3`, CHƯA merge `main`. Chờ PO xem bản Preview → "merge". Kế hoạch giao diện U1–U5 đã xong toàn bộ.
18. PO đồng ý "merge" và áp dụng màu theo khuyến nghị: token `--on-acc` (Sáng #fff, Tối #04210f – 7.7:1 trên #28c76f) cho chữ trên nền `--acc` (nút chính, nút nổi, Xong bàn phím, ngày chọn, dấu tích, tab Đăng ký/Đăng nhập); màu biểu đồ ≥ 3:1 cả hai giao diện (#06b6d4→#0891b2, cột thu #1d9bf0→#0284c7, cột cuối tuần `--warn`). +1 test (Tối) → 76/76; build/lint xanh; Playwright 5 trang × 2 giao diện không tràn; 1 ảnh Tổng quan Tối.
19. Merge: fast-forward `main` lên v2.16.0. Phiên còn ngân sách → chưa cần tạo phiên mới.
20. PO: "tiếp tục theo kế hoạch". S4a/T-30, TODO-2 cần thiết bị thật của PO; S4b chờ PO chốt. TODO-3: mạng phiên chặn `moneysavedl.vercel.app` (proxy 403) và commit không có trạng thái deploy trên GitHub → nhờ PO kiểm tra bản live.
21. Backlog CI tự động: nhánh `claude/ci`, `.github/workflows/ci.yml` (Node 22, `npm ci` → test → build → lint, quyền `contents: read`). v2.16.1, CHANGELOG, README (badge CI + version), TEST-PLAN T-35, ROADMAP, 08-HANDOVER §6. Lượt CI đầu: xanh (28s).
22. PO báo đã tự thử OK: bản live v2.16.0 (TODO-3), Google Drive thật (S4a/T-30), máy thật (TODO-2/T-26) → đánh dấu ✅ trong TEST-PLAN, 08-HANDOVER §6, ROADMAP. PO nói "merge" → fast-forward `main` lên v2.16.1 (CI).
23. S4b: PO chọn "Drive từng người" → S4b-1 (bộ máy + 6 test) trên nhánh `claude/s4b-drive-sync`; phiên 04 tự tạo phiên 05 (`create_session`) làm S4b-2 – phiên 05 đẩy S4b-2 (giao diện, v2.17.0) lên cùng nhánh.
24. PO hỏi lại khác biệt sao lưu / dữ liệu chính / đồng bộ và lo ngại trần miễn phí. Giải thích: dữ liệu chính ở máy; sao lưu Drive = file khôi phục khi cần; đồng bộ = Firebase; Vercel chỉ phục vụ mã app; trần Firebase Spark ước tính ~100 người đồng bộ đều 2 máy; vượt trần thì đồng bộ tạm ngừng, dữ liệu máy không mất. Khác biệt chính còn lại: quyền riêng tư (chủ Firebase về kỹ thuật giải mã được).
25. PO chốt: **giữ Firebase thêm một thời gian, khi cần mới đổi** → ngắt + nhắn phiên 05 dừng (phiên 05 đã dừng, `main` vẫn v2.16.1). Ghi 08-HANDOVER §6 (S4b ⏸, điều kiện mở lại), 09 §8. Nhánh `claude/s4b-drive-sync` giữ nguyên để dùng sau.


## 2026-11-16-03 – Nhật ký phiên – 2026-11-16 (Phiên 03) · Claude Opus

1. Nhánh: `claude/ui-u1-u2`, tách từ `claude/happy-sagan-q2h7at` (`f0e7d0c` – kế hoạch giao diện). `main` = v2.12.0 + skill.
2. Đã đọc: `CLAUDE.md`, 08-HANDOVER §2/§5/§6/§8, nhật ký phiên 02 (mục 21–28), `11-UI-PLAN.md`. PO đã chọn U1 + U2.
3. Skill `ui-ux-pro-max`: chạy search.py (`touch target size icon button` – ux; `icon button accessible label` – icons; `focus not obscured sticky` – ux), đối chiếu `references/pro-rules.md` (không dùng emoji làm icon cấu trúc, một bộ icon, icon trang trí `aria-hidden`, vùng chạm ≥ 44pt). Skill gợi ý Phosphor; giữ `lucide-react` theo kế hoạch PO đã duyệt (cùng kiểu outline, một bộ duy nhất).
4. Đo TRƯỚC bằng Playwright (390×844, ngoại tuyến, dữ liệu mẫu nạp trong trình duyệt thử – không đụng dữ liệu thật): chữ < 12px 75, nút icon thiếu nhãn 8.
5. U1 (commit `6b5eb6e`): `.icon-btn` ≥ 44×44px; vùng bấm vô hình `::after` ≥ 44px cho `.link-green`, `.m-arrow`, logo + nút tài khoản đầu trang; `.link-green` không xuống dòng; `aria-label` cho 9 nút (‹ › nhận định/báo cáo, 📅 🔍 ‹ › Sổ giao dịch, ✕ ô tìm kiếm); mọi `fontSize`/`font-size` 9–11.5 → 12; `main` chừa 170px dưới (trước 135px) để nút nổi không che cuối trang; nút nhỏ Ngân sách/Ví/Bản sao an toàn to hơn, cách 8px.
6. U2 (commit `b50b281`): `lucide-react@1.66.0` (ghim cố định, phát hành 31/10 – bản mới nhất 14/11 chưa đủ 2 tuần). Icon cho: thanh điều hướng (House, ReceiptText, CalendarClock, Wallet; mục đang chọn icon xanh), header (Eye/EyeOff, Search, RefreshCw, CalendarDays), mũi tên (ChevronLeft/Right/Down), tiêu đề mục (CreditCard, PiggyBank, Snowflake, Tags, Repeat, Target), Cài đặt (tiêu đề, nút theme Moon/Sun/Smartphone, các hàng sao lưu), thanh nhắc sao lưu, nút "＋ Thêm giao dịch". Giữ emoji danh mục/ví, avatar dòng, emoji trong thông báo trạng thái và trong `AppDialog`/`InAppSelectModal` (nhận chuỗi).
7. `/ponytail-review`: 1 lỗi – link "Tiếp tục dùng thử ngoại tuyến" bị `nowrap` có thể tràn trên máy 320–360px → thêm `whiteSpace: 'normal'`. Còn lại ổn.
8. Sự cố quy trình: báo cáo review lần đầu viết bằng tiếng Anh (skill yêu cầu "simple English") – sai quy tắc CLAUDE.md (trả lời tiếng Việt). PO nhắc; đã trả lời lại bằng tiếng Việt. Bài học: quy tắc dự án luôn thắng ngôn ngữ đầu ra của skill.
9. Đo SAU: chữ < 12px 0, nút icon thiếu nhãn 0; còn nút chữ 30–35px (tab Tối/Sáng, "+ Cài đặt mới"…) → để U3. Ảnh trước/sau 5 trang × sáng/tối đã gửi PO. Cuộn cuối Cài đặt: nút nổi không che chữ.
10. Kiểm tra: `npm test` 72/72, `npm run build` xanh, `npm run lint` 0 lỗi / 14 cảnh báo cũ. Không đổi dữ liệu/schema Dexie.
11. Tài liệu: v2.13.0 (`package.json`), CHANGELOG, README (badge + tóm tắt), SRS FR-49, TEST-PLAN T-31, 11-UI-PLAN (U1/U2 ✅ + phần dời sang U3), 08-HANDOVER §2/§6.
12. Trạng thái: v2.13.0 trên nhánh `claude/ui-u1-u2`, CHƯA merge `main`. Chờ PO xem bản Preview trên điện thoại → "merge". Gợi ý lát tiếp: U4 → U3 → U5.
13. PO chốt: ảnh chụp chỉ khi cần làm rõ để sửa chính xác, gửi PO 1–3 ảnh; ưu tiên tiết kiệm thời gian/token → ghi vào `CLAUDE.md`, 08-HANDOVER §8, 11-UI-PLAN §4.
14. PO nói "merge" → test 72/72 + build xanh, fast-forward `main` lên v2.13.0 (gồm cả commit kế hoạch `f0e7d0c`).
15. PO: "tiếp tục, đừng dừng hỏi" → U4 trên nhánh `claude/ui-u4` (tách từ `main` v2.13.0): Tổng quan đưa "Giao dịch gần đây" lên sau "Ví của tôi"; `components/EmptyState.tsx` cho 6 màn hình trống (Sổ giao dịch, Giao dịch gần đây, Thẻ tín dụng, Định kỳ, Ngân sách tháng, Chi nhiều nhất), nút hành động mở đúng form có sẵn (`TxForm` trống, `setFundEdit` thẻ – tách hàm `addCreditCard` dùng chung, `setRecEdit`, `setBudgetModalCatId`). 72/72, build + lint xanh; 2 ảnh kiểm tra (Sổ trống, Tổng quan). v2.14.0, CHANGELOG/README/SRS FR-50/TEST-PLAN T-32/11-UI-PLAN.
16. U5 trên nhánh `claude/ui-u5` (tách từ `claude/ui-u4`, gồm cả U4): CSS mở modal (fade `.sheetbg` 0.18s + trượt `.sheet` 0.24s, chỉ khi mở – đóng không hiệu ứng để khỏi sửa 23 modal), phản hồi nhấn nút scale 0.96, `prefers-reduced-motion` tắt hết. Kiểm tra: bàn phím số portal ra `body` nên không lệch khi tấm trượt; Playwright đo `animationDuration` 0.24s / ≈0 khi giảm chuyển động. 72/72, build + lint xanh. v2.15.0, CHANGELOG/README/SRS FR-51/TEST-PLAN T-33/11-UI-PLAN.
17. Bàn giao: `main` = v2.13.0; chờ PO "merge" nhánh `claude/ui-u5` (v2.15.0 = U4 + U5). Còn lại: U3 (phiên mới), khoá két Firebase cũ từ ~23/11 (09 §6.3), S4b (09 §7).
18. PO nói "merge" → test 72/72 + build xanh, fast-forward `main` lên v2.15.0 (U4 + U5). Còn lại: U3 (phiên mới), khoá két Firebase cũ ~23/11, S4b.
19. PO hỏi khoá két cũ để làm gì + muốn hướng dẫn luôn. Rà code: tài khoản MỚI (két bảo mật trống) sẽ lỗi khi két cũ khoá (`resolveAccountMode` gọi `fetchLegacyVault` không bắt lỗi) → sửa `.catch(() => null)` (nhánh `claude/lock-legacy-vault`, v2.15.1), +1 test (đỏ khi chưa sửa) → 73/73. Hướng dẫn PO: 09 §6.3 (rule chỉ còn `moneysave_users`, có cách hoàn tác). Tài khoản PO không bị ảnh hưởng (két bảo mật đã có dữ liệu, lượt kiểm tra két cũ vốn đã `.catch`).
20. PO nói "merge" → 73/73 + build xanh, fast-forward `main` lên v2.15.1. PO có thể khoá két cũ theo 09 §6.3.
21. PO yêu cầu xưng hô: AI xưng "tôi", gọi PO là "bạn" → ghi vào `CLAUDE.md` và 08-HANDOVER §8.
22. PO báo đã khoá két cũ (giai đoạn 2 hoàn tất). Phiên đã dùng gần hết ngân sách token → không bắt đầu U3 (ảnh hưởng mọi trang); bàn giao: phiên 04 làm U3 trên nhánh `claude/*` tách từ `main`. Nhánh `claude/address-rule` (quy tắc xưng hô + ghi nhận khoá két) đã merge `main` theo yêu cầu PO.
23. Kết thúc phiên 03. `main` = v2.15.1 + tài liệu. Phiên 04: đọc `CLAUDE.md`, 08-HANDOVER §2/§5/§6/§8, nhật ký này (mục 9, 11, 22), `11-UI-PLAN.md` §3 → làm U3 trên nhánh `claude/*` tách từ `main`.


## 2026-11-16-02 – Nhật ký phiên – 2026-11-16 (Phiên 02) · Claude Opus

1. Nhánh: `claude/happy-sagan-q2h7at` (main = v2.10.0 `d1b9434`; nhánh có thêm commit tài liệu `f7708f4`).
2. Đã đọc: `08-HANDOVER` (§5, §8), nhật ký phiên 01, `09` §3/§5/§6.3.
3. Hỏi PO: (a) đồng bộ 2 thiết bị sau khi đổi rule Firebase → **OK, khớp** (T-28 phần PO ✅); (b) D3 mật khẩu file sao lưu → **Không** (huỷ A+).
4. S5 (v2.10.1): tách logic tìm kiếm khỏi `GlobalSearchModal.tsx` sang `app/src/search.ts` (`normalizeSearchText`, `matchesQuery`, `searchFeatures`, `searchTxs`, `searchPlans`). Cải thiện nhỏ: tìm không dấu (đ→d), nhiều từ không cần đúng thứ tự, "50.000" khớp 50000 – chỉ mở rộng kết quả, không bỏ sót kết quả cũ.
5. Test: `search.test.ts` +8 → 68/68; `npm run build` xanh; smoke Playwright (chế độ ngoại tuyến): "tiet kiem", "Cài đặt" ra đúng chức năng, không lỗi console.
6. §3.4 hook dữ liệu dùng chung: **hoãn** – đụng mọi trang/modal, lợi ích nhỏ ở cỡ dữ liệu hiện tại.
7. S4: viết `docs/10-S4-GOOGLE-DRIVE-SETUP.md` (hướng dẫn PO tạo OAuth Client ID, quyền `drive.file`, origin `https://moneysavedl.vercel.app`) + ghi chú kỹ thuật. Chưa code – chờ Client ID.
8. Tài liệu: CHANGELOG v2.10.1, README badge/68 test, SRS FR-43 bỏ TODO, TEST-PLAN T-26/T-28/T-29, 09 §5 (D3, S3/S5), 00-INDEX (+10), 08-HANDOVER §2/§6/§8. Không có sự cố.
9. Trạng thái: v2.10.1 trên nhánh, CHƯA merge `main`. Chờ PO: "merge" + gửi OAuth Client ID. Nhắc giai đoạn 2 khoá két cũ từ ~2026-11-23.
10. PO thắc mắc "dự án chưa từng đụng Google Cloud": giải thích Firebase project = Google Cloud project cùng mã `moneysave-project`; PO đã tìm thấy và tạo Client ID.
11. PO nêu định hướng sản phẩm (riêng tư, chi phí 0, mã nguồn mở, cộng đồng dùng free) → ghi 09 §7; chỉ ra rủi ro Firebase của PO (giải mã được về kỹ thuật, trần gói miễn phí) → đề xuất S4b.
12. PO: "tiến hành làm đi và merge" → fast-forward `main` lên `d6834f7` (v2.10.1 + tài liệu phiên 01).
13. S4a (v2.11.0): `googleDrive.ts` (GIS token model, Drive REST, hàm thuần), `DriveBackupCard.tsx` (2 dòng trong Cài đặt + danh sách bản), `backupActions.ts` (`confirmAndRestore` dùng chung file/Drive), `BackupReminder.tsx` (nhắc 24 giờ khi đã kết nối). Xin token trước mọi `await` để iOS không chặn popup; preload thư viện Google khi mở Cài đặt.
14. Test: `googleDrive.test.ts` +4 → 72/72; build xanh; smoke Playwright với Google/Drive giả lập (tạo thư mục, ghi đè cùng ngày, danh sách, khôi phục có xem trước), không lỗi console. Chưa thử Google thật.
15. Chưa merge v2.11.0. Bản Preview nhánh không đăng nhập Google được (origin chưa đăng ký) → PO chọn: thêm origin Preview, hoặc merge rồi thử trên app thật (tính năng chỉ thêm nút, không đụng dữ liệu khi chưa bấm Khôi phục).
16. PO duyệt "merge" → fast-forward `main` lên `a524381` (v2.11.0). Chờ PO thử đăng nhập Google thật (T-30). Phiên sau: xử lý phản hồi S4a; lập kế hoạch S4b nếu PO đồng ý (09 §7); nhắc khoá két cũ từ ~2026-11-23.
17. Đăng nhập Google thật trên iPhone: popup mở được nhưng bị 403 access_denied vì app OAuth còn ở chế độ Testing; Publish đòi homepage + privacy policy → thêm trang tĩnh `app/public/privacy.html` (vi/en) + `navigateFallbackDenylist` cho SW; hướng dẫn tạm: thêm Gmail vào Test users (10 §3.4).
18. PO duyệt "merge" → `main` = `7d769ac` (trang privacy). PO điền Branding + Publish theo 10 §3.4.
19. PO Publish thành công (In production); trang privacy.html hiển thị (Chrome thường bị SW bản cũ chiếm link – tự hết khi SW cập nhật; ẩn danh thấy ngay). Còn chờ PO thử sao lưu Drive thật (T-30).
20. PO yêu cầu thêm link chính sách vào Cài đặt → v2.11.1: mục "📜 Chính sách quyền riêng tư" (mở tab mới) ở thẻ thống kê cuối trang Cài đặt; CHANGELOG/README/SRS FR-47.
21. PO yêu cầu dọn Cài đặt + "đẩy luôn 1 lần" → v2.12.0: gộp khối đồng bộ (bỏ UID/mã thiết bị/"Admin"/câu "thời gian thực"), theme chỉ còn thanh chọn, nhóm "Sao lưu & khôi phục" (Drive → file → Excel → kiểm tra), bỏ CSV, bỏ mục dữ liệu kiểm thử, bản sao an toàn hiện 3 + "Xem thêm" và bỏ nút Xoá (tự xoay vòng 15). Không đụng dữ liệu/schema. 72/72, build xanh, ảnh chụp Playwright bố cục ổn.
22. Gộp v2.11.1 (link chính sách) + v2.12.0 lên `main` theo yêu cầu PO.
23. PO xác nhận sao lưu Google Drive thành công trên iPhone (T-30 ✅). README viết lại: lý do ra đời, chia sẻ cộng đồng/miễn phí/tương lai app thuần, hướng dẫn sử dụng nhanh, bảng quyền riêng tư (nêu rõ đồng bộ Firebase chưa zero-knowledge), Drive trong công nghệ/self-host, `VITE_GOOGLE_CLIENT_ID` trong `.env.example`; 04-USER-GUIDE §11.
24. PR #1 (`add-claude-plugins`, phiên khác): kiểm tra – không xung đột (tách từ `d8b4ea0`), test/build/lint giống `main` (72/72, xanh, 0 lỗi/14 cảnh báo cũ); phiên cloud thử trên nhánh đó: plugin **không được nạp** (installed_plugins rỗng, không cảnh báo); Node v22 có sẵn. Câu "không đưa Client ID vào repo" trong CLAUDE.md của PR sai (Client ID công khai có chủ đích).
25. PO chọn phương án (a): chép skill vào `.claude/skills/` (ponytail, ponytail-audit, ponytail-review, ponytail-help; ui-ux-pro-max) – MIT, ghi nguồn/commit/chỉnh sửa trong `.claude/skills/SOURCES.md`; bỏ hooks ponytail (ghi sổ/webhook) và ponytail-debt/gain; sửa đường dẫn script ui-ux-pro-max sang `python3 "$(git rev-parse --show-toplevel)/…"` (đã chạy thử OK). Không thêm `.claude/settings.json` (tránh nạp trùng plugin). `CLAUDE.md` gộp quy tắc dự án + skill. `.gitignore`: `settings.local.json`, cho phép CSV dữ liệu skill, `__pycache__/`. PR #1 nên đóng sau khi bản này lên `main`.
26. Phiên cloud mới trên nhánh: 5 skill được nạp từ `.claude/skills/`, `ponytail-help` hiện bảng lệnh, `ui-ux-pro-max` search.py chạy OK (exit 0), `CLAUDE.md` được nạp, working tree sạch → phương án (a) dùng được. Chờ PO "merge"; sau đó đóng PR #1.
27. PO duyệt → `main` = `ee0a57a` (skill chép sẵn + CLAUDE.md). Đã đóng PR #1 kèm bình luận giải thích. Nhánh `add-claude-plugins` còn trên remote (không xoá – không phải nhánh của phiên này).
28. PO: tiếp tục cải tiến giao diện bằng skill. Đã chạy `ui-ux-pro-max` (design-system + typography + ux) và đo tự động 5 trang (chữ <12px, nút <40px, nút icon thiếu nhãn, emoji) + ảnh chụp → `docs/11-UI-PLAN.md` (lát U1…U5; không theo gợi ý Glassmorphism/font viết tay). Chưa sửa code – chờ PO chọn lát. Phiên này đã dùng gần hết ngân sách → bàn giao: phiên sau đọc 08-HANDOVER §2/§6 + 11-UI-PLAN.
29. Bàn giao: tạo phiên 03 (`session_012LdFmhJHN7Y9Jy5ESrZ8Nq`, nhánh `claude/happy-sagan-q2h7at`) làm U1 + U2 theo `docs/11-UI-PLAN.md`. Kết thúc phiên 02.


## 2026-11-16-01 – Nhật ký phiên – 2026-11-16 (Phiên 01) · Claude Opus tiếp quản

1. Bối cảnh: PO bàn giao dự án từ ChatGPT/Gemini sang Claude Opus (Claude Code cloud). Nhánh làm việc: `claude/happy-sagan-q2h7at` (tách từ `main` @ `9b31dc7`).
2. Đã đọc: `00-INDEX`, `08-HANDOVER`, `02-ARCHITECTURE`, `06-ROADMAP`, bảng sự cố `07-`, session 2026-11-04; review code `db.ts`, `safetyBackup.ts`, `cloudSync.ts`, `main.tsx`, `Settings.tsx`, `vite.config.ts`.
3. Kiểm tra nền: `npm test` 50/50 pass; `npm run build` xanh; initial JS ≈ 150 KB gzip.
4. Kết quả review + nghiên cứu sao lưu → `docs/09-REVIEW-AND-PLAN-2026-11.md` (phát hiện chính: §2.1 khoá E2EE suy từ uid+email & rule Firebase công khai).
5. Ghi quy tắc làm việc mới vào `08-HANDOVER.md` §8; thêm mục 09 vào `00-INDEX.md`.
6. Không đổi code ứng dụng trong phiên này. Chờ PO quyết định D1–D4 (§5 của file 09).
7. Việc tiếp theo: lát S1 (quick wins) có thể làm ngay; S2/S3 sau khi PO chốt.
8. PO yêu cầu xử lý ngay; nhấn mạnh **dữ liệu hiện tại là dữ liệu thật – không được làm mất**. PO phản ánh: bản sao lưu sinh nhiều bản rời rạc, không ghi đè bản cũ.
9. Đã làm S1+S2 (v2.9.0): `backupFile.ts` (1 file `MoneySave-SaoLuu.json`, ghi đè trên máy tính, Web Share trên điện thoại), `components/backupActions.ts` (sao lưu + khôi phục có xem trước), `safetyBackup.ts` (kind `daily/sync/event`, gộp 1 bản/ngày, CSDL phụ v2 thêm bảng `kv`), `db.ts` (`describeBackup`, `importAll(..., {source})`, JSON gọn), `navigator.storage.persist()`.
10. Sự cố trong phiên (đã khắc phục, không ảnh hưởng dữ liệu): script thay chuỗi làm phình `SafetySnapshotsCard.tsx` do chuỗi `return (` khớp nhầm → khôi phục từ git, sửa lại bằng Edit. Bài học: không dùng thay chuỗi Python với mốc không duy nhất.
11. Huỷ §3.2 (vẽ UI trước) vì phát hiện rủi ro đẩy dữ liệu cũ đè Cloud → ghi §2.4 vào file 09 (xử lý trong S3).
12. Kiểm thử: 55/55 unit test, build xanh, smoke Playwright luồng khôi phục (hồ sơ trình duyệt trống). Chưa test máy thật iPhone/Android.
13. Chưa merge `main` → production vẫn v2.8.0. Việc tiếp: PO thử bản preview → duyệt merge; sau đó S3.
14. PO duyệt merge → đã fast-forward `main` lên `bc50340` (v2.9.0), Vercel tự deploy.
15. Làm S3 (v2.10.0): `cloudSync.ts` két `moneysave_users/{uid}` + `?auth=`, `resolveAccountMode` (fallback két cũ, sao chép không xoá), `fetchRemoteMeta` (polling nhẹ), `syncNowSmart` dùng chung lượt; `main.tsx` kéo Cloud trước khi sinh định kỳ (§2.4). Test `secureVault.test.ts` 5/5 (thêm ca: hết phiên không quay về két cũ); tổng 60/60; build xanh.
16. Tài liệu: `06-DEPLOYMENT-GUIDE` (rule mới), file 09 §6 (cách hoạt động + việc PO cần làm + giai đoạn 2), SRS FR-45, TEST T-28, INC-19, CHANGELOG/README.
17. Trạng thái: v2.10.0 trên nhánh, CHƯA merge `main`; chờ PO duyệt merge rồi đổi rule Firebase (§6.2).
18. PO duyệt "merge s3" → fast-forward `main` lên `d1b9434` (v2.10.0). Việc còn lại của PO: mở app mọi thiết bị lên 2.10.0, đổi rule Firebase (09 §6.2), kiểm tra 2 thiết bị. Phiên sau: S4 (Google Drive), S5, D3; nhắc PO giai đoạn 2 khoá két cũ sau ≥7 ngày (09 §6.3).


## 2026-11-04-01 – Nhật ký phiên làm việc – 2026-11-04 (Phiên 01)

1. Rà soát toàn bộ repo: `git status` sạch, `main` = `origin/main` (HEAD `e14bd3f`, v2.8.0) – không có commit/file chưa đẩy.
2. `npm test`: 47/47 pass.
3. Phát hiện tài liệu lệch so với code (v2.8.0 chưa ghi vào README badge, INDEX, ROADMAP, DATA-MODEL) → đã bổ sung.
4. Tạo mới `docs/08-HANDOVER.md` để bàn giao cho AI khác.


## 2026-11-01-01 – Nhật ký phiên làm việc – 2026-11-01 (Phiên 01)

### Tóm tắt công việc đã hoàn thành

1. **Rà soát Mã nguồn & Kiểm toán Bảo mật Toàn Dự án (Code & Security Audit):**
   - **Kiểm tra dữ liệu đầu vào khi Khôi phục / Đồng bộ (`db.ts` – `importAll`):**
     - Mở rộng chấp nhận cả định danh `"MoneySave"` và `"MoneyGo"` để tương thích ngược – xuôi.
     - Bổ sung bước kiểm tra kiểu dữ liệu nghiêm ngặt cho từng bản ghi giao dịch (`type` thuộc `expense | income | transfer`, `amount` là số hữu hạn hợp lệ, `date` chuẩn `YYYY-MM-DD`) trước khi mở transaction ghi đè IndexedDB, ngăn chặn dữ liệu hỏng làm lỗi ứng dụng.
   - **Làm mới Token Xác thực Tự động khi Đồng bộ Cloud (`cloudSync.ts` & `auth.ts`):**
     - Kết nối hàm `refreshTokenIfNeeded()` vào luồng `syncNowSmart()` và `pullCloudToLocal()`, loại bỏ dead code chưa được gọi và đảm bảo token phiên đăng nhập luôn được gia hạn tự động.
   - **Sửa lỗi lệch ngày tiềm ẩn do múi giờ UTC trong Báo cáo giai đoạn (`PeriodReport.tsx`):**
     - Thay thế `format(new Date(t.date), 'dd/MM')` bằng `fmtDmy(t.date).slice(0, 5)` ở bảng giao dịch con của Báo cáo chi tiết nhóm và Báo cáo theo tuần, tránh việc `new Date('YYYY-MM-DD')` parse theo UTC gây lùi 1 ngày ở các múi giờ âm.
   - **Đồng bộ tên thương hiệu trong Web Notification (`TxForm.tsx`):**
     - Đổi tiêu đề thông báo đẩy khi phát sinh giao dịch từ `MoneyGo · <Tên ví>` thành `MoneySave · <Tên ví>`.

2. **Mục 1 – Đồng bộ Hệ thống Khung Popup / Hộp thoại In-App Toàn Hệ thống (`AppDialog.tsx` – `FR-35`, `INC-16`):**
   - Xây dựng component [`AppDialog.tsx`](../../app/src/components/AppDialog.tsx) cung cấp `<AppDialogHost />` (render qua `createPortal(..., document.body)` với `z-index: 95` và khoá cuộn nền `useBodyScrollLock`) cùng 3 hàm bất đồng bộ:
     - `showAlert(...)`: Hộp thoại thông báo đồng bộ giao diện Sáng / Tối của MoneySave.
     - `showConfirm(...)`: Hộp thoại xác nhận thao tác quan trọng / nguy hiểm (xoá giao dịch, xoá nhóm, xoá ví, xoá định kỳ, khôi phục bản sao, nạp mẫu, xoá sạch dữ liệu).
     - `showPrompt(...)`: Hộp thoại nhập liệu In-App thay thế hoàn toàn `window.prompt` xấu của trình duyệt; hỗ trợ tự động định dạng phân cách hàng nghìn (`1,000,000 ₫`), hàng chip chọn nhanh mệnh giá (`500k`, `1tr`, `2tr`, `3tr`, `5tr`, `10tr`) và nút xoá nhanh hạn mức ngân sách về `0 ₫`.
   - Thay thế toàn bộ **19/19** lời gọi `alert()`, `confirm()`, `prompt()` trong khắp ứng dụng (`Budgets.tsx`, `Accounts.tsx`, `Settings.tsx`, `TxDetailModal.tsx`, `TxForm.tsx`, `SafetySnapshotsCard.tsx`).

3. **Mục 2 – Tinh chỉnh Liên kết Báo cáo tại Trang Tổng quan (`Overview.tsx` & `PeriodReport.tsx`):**
   - Tại mục **Báo cáo tháng này**: Đổi liên kết `"Đổi biểu đồ"` (vốn bị trùng chức năng với thanh chuyển đổi `"Báo cáo xu hướng / Báo cáo chi tiêu"` ở đáy thẻ) thành `"Xem chi tiết"`, khi bấm vào sẽ mở trực tiếp trang giao diện Báo cáo xem **Thu nhập ròng** (`PeriodReport` ở màn chính `initialScreen="main"`).
   - Tại mục **Chi tiêu nhiều nhất**: Đổi hành vi của nút `"Xem chi tiết"` để mở trực tiếp trang **Chi tiết khoản chi** của tháng hiện tại (`PeriodReport` với `initialScreen="expense"`), thay vì điều hướng sang trang Ngân sách (`/budgets`) như trước.
   - Cập nhật nút quay lại `‹` trên thanh tiêu đề của `PeriodReport.tsx` để khi người dùng mở thẳng màn hình con từ Tổng quan thì bấm `‹` sẽ đóng báo cáo quay về ngay Tổng quan.

4. **Mục 3 – Rà soát & Loại bỏ Toàn bộ Nội dung Liên quan đến `"MoneyLover"`:**
   - Xoá và thay thế toàn bộ các dòng chữ hiển thị trên UI (`Settings.tsx`), comment trong mã nguồn (`Overview.tsx`, `Ledger.tsx`, `PeriodReport.tsx`, `TxForm.tsx`, `Keypad.tsx`, `FundForm.tsx`, `lib.ts`, `dataAudit.ts`, `index.css`, `app.test.ts`) và toàn bộ tài liệu (`README.md`, `docs/*`) có nhắc tới `"MoneyLover"`.

5. **Nâng cấp Toàn diện `Smart Insights` – Phân tích Hành vi Tài chính 4 Trụ cột (`smartInsights.ts`, `SmartInsightsModal.tsx`, `Overview.tsx` – `FR-36`):**
   - Đổi tên mục `Money Insider` trên trang Tổng quan thành **`Smart Insights`**, thay nút `☰` thành **`Xem chi tiết`**.
   - Xây dựng động cơ phân tích [`smartInsights.ts`](../../app/src/smartInsights.ts) và giao diện chi tiết [`SmartInsightsModal.tsx`](../../app/src/components/SmartInsightsModal.tsx) gồm 4 trụ cột:
     1. **Dự báo dòng tiền & Tốc độ chi tiêu (Burn Rate & Projection Engine):** Tích hợp trọng số Ngày thường vs Cuối tuần và làm mượt dữ liệu đầu tháng, kèm thanh tiến độ **Dual-Pace Sparkbar** (so sánh `% tốc độ chi` với `% thời gian tháng`).
     2. **Phát hiện bất thường & Rò rỉ vi mô (Anomaly & Micro-leak Detector):** Tự động phát hiện các nhóm chi tăng đột biến (Spike) và các khoản chi nhỏ lẻ lặp lại nhiều lần (Micro-leaks) kèm quy đổi số giờ làm việc.
     3. **Nhịp sinh học tài chính theo chu kỳ (Temporal & Behavioral Patterns):** Biểu đồ cột Thứ 2 – Chủ Nhật và phát hiện Hội chứng chi tiêu 5 ngày sau khi nhận lương (Payday Effect).
     4. **Quy đổi chi phí cơ hội & Can thiệp 1-chạm (Opportunity Cost & 1-Click Actions):** Quy đổi chi tiêu ra giờ làm việc và tiềm năng lãi kép 6.5%/năm sau 1 năm & 3 năm; hỗ trợ nút 1-chạm **Đặt trần hạn mức ngay** hoặc **Cất tiền dư sang Ví Tiết Kiệm**.

6. **Tinh chỉnh Toàn diện Quỹ Tín Dụng, Chuyển đổi Trả góp (`3/6/12/24` tháng), Tách bạch Kỳ Sao Kê & Tinh gọn Thanh Dock (`v2.5.0` – `FR-37`, `INC-17`):**
   - **Vị trí Quỹ Tín Dụng ở Tổng quan & Tinh gọn ở Ví của tôi (`Overview.tsx` & `Accounts.tsx`):**
     - Đưa mục **`💳 Quỹ tín dụng`** ra vị trí riêng ngay dưới mục `Ví của tôi` tại trang **Tổng quan**, hiển thị đầy đủ các thẻ tín dụng đang hoạt động (kể cả thẻ bật `Không tính vào tổng`), hạn mức khả dụng, diễn giải kỳ thanh toán và nút mở nhanh **Chi tiết & Trả góp** / **Tất toán**.
     - Thu gọn danh sách **`💳 Quỹ tín dụng`** tại trang **Ví của tôi** để tập trung vào việc thêm thẻ mới (`+ Thêm thẻ tín dụng`), mở cài đặt thẻ và xem nhanh chi tiết.
   - **Loại bỏ chữ `(Xài trước trả sau)` / `(Trả sau)`:**
     - Xoá hoàn toàn cụm từ `(Xài trước trả sau)` và `(Trả sau)` trên toàn bộ tiêu đề, nhãn chọn loại quỹ và xuất dữ liệu (`Accounts.tsx`, `Overview.tsx`, `FundForm.tsx`, `lib.ts`).
   - **Trang Chi tiết Giao dịch Chi tiêu Tín dụng & Chuyển đổi Trả góp (`CreditCardDetailModal.tsx`, `TxDetailModal.tsx`, `db.ts`, `lib.ts`):**
     - Xây dựng [`CreditCardDetailModal.tsx`](../../app/src/components/CreditCardDetailModal.tsx) gồm 2 tab: **`📋 Giao dịch thẻ`** (lọc theo *Kỳ đang mở*, *Kỳ trước*, *Tất cả*) và **`📅 Trả góp 3/6/12/24 tháng`**.
     - Cho phép chuyển đổi bất kỳ giao dịch chi tiêu thẻ tín dụng nào sang **Trả góp kỳ hạn `3`, `6`, `12`, `24` tháng** (từ cả trang Chi tiết thẻ lẫn màn hình Chi tiết giao dịch `TxDetailModal.tsx`), ghi nhận và hiển thị đầy đủ: ngày bắt đầu chuyển đổi (`dd/MM/yyyy`), thanh toán từ kỳ sao kê nào (`dd/MM/yyyy`), số tiền đóng mỗi kỳ, tiến độ số kỳ đã trả / số kỳ còn lại, bao lâu nữa hoàn tất và bảng lịch biểu chi tiết từng kỳ.
   - **Diễn giải Rõ ràng Hạn Thanh toán Kỳ Cũ vs Kỳ Mới (`lib.ts` – `analyzeCreditFund`, `INC-17`):**
     - Tách bạch **Dư nợ kỳ sao kê đã chốt (`previousStatementDebt`)** cần trả ở hạn gần nhất (ví dụ `05/11/2026`) và **Chi tiêu phát sinh trong kỳ sao kê mới (`currentCycleSpend`, `20/10 → 20/11`)** có hạn thanh toán ở kỳ kế tiếp (`nextCycleDueDate`, ví dụ `05/12/2026`), triệt tiêu hoàn toàn cảnh báo đỏ gây hiểu lầm khi kỳ cũ đã tất toán.
   - **Tinh gọn Nút Cài đặt & Thanh Dock Điều hướng (`Accounts.tsx` & `App.tsx`):**
     - Giữ duy nhất nút `⚙️ Cài đặt` ở góc trên trang **Ví của tôi**, xoá bỏ thẻ Cài đặt trùng lặp ở cuối trang.
     - Loại bỏ mục `⚙️ Cài đặt` khỏi thanh Dock điều hướng để thanh Dock chỉ còn đúng 4 mục: **`Tổng quan`**, **`Sổ giao dịch`**, **`Ngân sách`**, **`Ví của tôi`**.

7. **Tinh chỉnh Bố cục Trang Chi tiết Thẻ Tín Dụng & Trả Góp (`v2.5.1`):**
   - Căn chỉnh đồng bộ 1 dòng (`whiteSpace: 'nowrap'`) cho thanh tiêu đề (`‹ Đóng`, `⚙️ Cài đặt`), cụm `Dư nợ hiện tại`, 2 ô đối chiếu `Kỳ chốt` / `Kỳ mới` và 2 nút Tab (`📋 Giao dịch thẻ`, `📅 Trả góp`); lược bỏ hộp diễn giải dài 4 dòng bị lặp nội dung.
   - Bỏ nút `🔄 Chuyển trả góp` lẻ trên từng dòng giao dịch để danh sách giao dịch thẳng hàng; thay bằng **1 nút chính `🔄 Chuyển đổi trả góp` / `+ Chọn giao dịch trong tháng để chuyển trả góp`** mở bảng chọn khoản chi trong tháng (`SelectTxForInstallmentModal`).
   - Sửa lỗi thứ tự hiển thị (`z-index`) khi bấm xem chi tiết giao dịch trong trang Chi tiết thẻ / Trả góp: nhúng trực tiếp `TxDetailModal` (`z-index: 85`) và `TxForm` (`z-index: 88`) lên trên `CreditCardDetailModal` (`z-index: 75`).
   - Gộp bộ lọc kỳ sao kê trên 1 hàng duy nhất: nút **`Kỳ hiện tại`** + menu chọn **`📅 Xem lại các tháng...`**.

8. **Tinh chỉnh Nút Tất toán, Sửa lỗi Chọn Nhóm (`z-index`), Vuốt ngang Sổ giao dịch & Giao diện Đặt Ngân Sách Tháng (`v2.6.0` – `FR-38`):**
   - **Bỏ nút `Chuyển đổi trả góp` thừa và căn giữa nút `Tất toán` (`CreditCardDetailModal.tsx`):**
     - Xoá nút `🔄 Chuyển đổi trả góp` nằm ngang hàng với nút `Tất toán` ở thẻ trên cùng (vì đã có nút chính ở tab Trả góp) và căn giữa nút `Tất toán` cân đối.
   - **Sửa triệt để lỗi bị kẹt không hiện bảng chọn Nhóm / Ngày khi Sửa giao dịch (`CategoryPickerModal.tsx`, `DatePickerModal.tsx`, `TxForm.tsx`):**
     - Nguyên nhân: `TxForm` có `z-index: 88` cao hơn `CategoryPickerModal` và `DatePickerModal` (`z-index: 75`), khiến bảng chọn nhóm bị mở khuất phía dưới form sửa giao dịch.
     - Giải pháp: Nâng `z-index` của `CategoryPickerModal` và `DatePickerModal` lên `100` (và `AppDialog` lên `110`), đồng thời giữ nguyên quỹ thanh toán hiện tại khi đổi nhóm cho giao dịch đang sửa (`!tx`).
   - **Vuốt ngang chuyển tháng mượt mà tại trang Sổ giao dịch (`Ledger.tsx`, `index.css`):**
     - Bổ sung bộ nhận diện cử chỉ vuốt ngang (`onTouchStart`, `onTouchMove`, `onTouchEnd`) kèm hiệu ứng đàn hồi theo ngón tay và animation trượt ngang (`ledgerSlideFromRight` / `ledgerSlideFromLeft`) cho cả thanh tab tháng và danh sách giao dịch.
   - **Thiết kế mới mục Ngân sách tháng (`Budgets.tsx`, `db.ts`):**
     - Bổ sung nút chính **`+ Đặt ngân sách`** mở hộp thoại `BudgetFormModal` cho phép chọn nhóm chi tiêu (qua `CategoryPickerModal`), nhập hạn mức (kèm chip mệnh giá nhanh) và bật/tắt công tắc **`🔁 Lặp lại cho tháng tiếp theo`** (`repeatNextMonth`).
     - Giao diện chính của tab `🎯 Ngân sách tháng` giờ chỉ hiển thị gọn gàng **các nhóm đang được đặt ngân sách**, không còn liệt kê dàn trải toàn bộ các nhóm chưa đặt hạn mức.

9. **Sửa lỗi Đè chữ trên Mobile thực tế & Lỗi mất Thanh tiến độ trên Android (`v2.6.1`):**
   - **Khắc phục lỗi đè chữ / biến mất tên nhóm trên Mobile (`Budgets.tsx`, `Overview.tsx`, `CreditCardDetailModal.tsx`, `Accounts.tsx`):**
     - Tách bố cục từng dòng ngân sách tháng trong [`Budgets.tsx`](../../app/src/pages/Budgets.tsx) thành 4 tầng rõ ràng: (1) Tên nhóm + nút `Sửa mức`, (2) Số tiền `Đã chi / Hạn mức` + nhãn `🔁 Lặp lại tháng sau`, (3) Thanh tiến độ `.bar` trải toàn chiều ngang, (4) Số tiền còn lại + `%`; bổ sung thanh tiến độ tổng ngay trên thẻ tóm tắt `Tổng ngân sách đã đặt`.
     - Chuẩn hóa `flexWrap: 'wrap'` và `minWidth: 0` tại các hàng thông tin thẻ tín dụng, trả góp và Smart Insights trên `Overview.tsx`, `CreditCardDetailModal.tsx` và `Accounts.tsx` để không bao giờ bị tràn hoặc ép mất chữ trên màn hình hẹp (`360px–412px`).
   - **Khắc phục lỗi mất Thanh tiến độ (Progress Bar) & lệch màu trên Android (`index.html`, `index.css`, `Overview.tsx`, `CreditCardDetailModal.tsx`, `SmartInsightsModal.tsx`):**
     - Bổ sung `<meta name="color-scheme" content="dark light" />` trong `app/index.html` cùng `color-scheme: only dark` / `only light` và `forced-color-adjust: none` trong `app/src/index.css` để ngăn trình duyệt Android (Samsung Internet / Chrome Android) tự động áp bộ lọc Force-Dark làm đen tuyền nền thẻ và rãnh thanh tiến độ.
     - Định nghĩa biến màu tương phản cao `--bar-track` (`#2e3442` ở chế độ tối, `#e2e8f0` ở chế độ sáng) kèm viền `1px solid var(--bar-bd)` cho `.bar`, `.sparkbar-track` và `.net-bar-track`.
     - Sửa selector `.bar > i, .bar > div` có đầy đủ `display: block; height: 100%` và đảm bảo độ rộng tối thiểu `4%` khi có phát sinh (`> 0`) để thanh tiến độ luôn hiển thị rõ nét trên cả Android và iOS.

10. **Bổ sung Vuốt Ngang Chuyển Tháng Mượt Mà cho Toàn bộ Báo Cáo Chi Tiết (`PeriodReport.tsx` – `v2.6.2`):**
   - Áp dụng bộ nhận diện cử chỉ vuốt ngang (`handleTouchStart`, `handleTouchMove`, `handleTouchEnd` với khóa trục ngang `Math.abs(dx) > Math.abs(dy) * 1.25` để không ảnh hưởng cuộn dọc và tương tác biểu đồ) cho toàn bộ các màn hình trong [`PeriodReport.tsx`](../../app/src/components/PeriodReport.tsx):
     - Màn hình chính **Báo cáo giai đoạn này** (`screen === 'main'`).
     - Màn hình **Chi tiết Thu nhập ròng** (`screen === 'net'`) và danh sách phân rã theo tuần.
     - Màn hình **Chi tiết Khoản chi / Khoản thu** (`screen === 'expense'` & `screen === 'income'`) và danh sách chi tiết nhóm kèm giao dịch con.
     - Thanh tab tháng `.ml-month-tabs` trên đầu báo cáo.
   - Đồng bộ hiệu ứng đàn hồi theo ngón tay (`translate3d`) và animation trượt ngang `.ledger-swipe-stage` (`slide-next` / `slide-prev`) giống hệt trang Sổ giao dịch.

11. **Xây dựng Chức năng `🐷 Quỹ Tiết Kiệm` & Lộ Trình Kế Hoạch Từng Tháng (`SavingsGoalsModal.tsx`, `Accounts.tsx`, `Overview.tsx`, `db.ts`, `lib.ts` – `v2.7.1`, `FR-39`):**
   - **Vị trí hiển thị gọn gàng (`Accounts.tsx` & `Overview.tsx`):**
     - Đặt mục **`🐷 Quỹ Tiết Kiệm`** ngay tại trang **Ví của tôi** (giữa danh sách Ví tiền mặt và Quỹ tín dụng) với tiêu đề ngắn gọn tránh tràn dòng trên Mobile, kèm thẻ tóm tắt tại trang **Tổng quan** khi có kế hoạch đang chạy.
   - **Thêm, Chỉnh sửa, Xoá Kế hoạch Tiết kiệm (`SavingsGoalsModal.tsx`):**
     - Hỗ trợ mẫu chọn nhanh (*Du lịch, Mua sắm, Khóa học, Quỹ dự phòng, Đổi thiết bị, Nhà cửa*) hoặc tùy chỉnh tự do tên kế hoạch, biểu tượng, màu sắc, số tiền mục tiêu, ngày bắt đầu và hạn đạt mục tiêu (`dd/MM/yyyy`).
     - Sử dụng `createPortal(..., document.body)` và lớp phủ chuẩn `.sheetbg` (`z-index: 78` / `90`), chuẩn hóa `.fld`, `.seg` và `<Colors />` để toàn bộ nút bấm trong `Quỹ Tiết Kiệm` tương tác tức thì trên cả Desktop và Mobile.
   - **Phân bổ dòng tiền 2 tầng (Từ các Ví khác → Quỹ Tiết Kiệm → Kế hoạch):**
     - Cho phép trích chuyển tiền từ các quỹ ví khác vào **Ví Tiết Kiệm** (tạo giao dịch `transfer` thực tế) và phân bổ trực tiếp hoặc trích từ **Số dư chưa phân bổ** của Quỹ Tiết Kiệm vào từng mục tiêu; hỗ trợ rút bớt tiền phân bổ về lại Quỹ Tiết Kiệm hoặc xoá kế hoạch an toàn.
   - **Kiểm soát Thời gian & Lộ trình Chi tiết Từng Tháng (`analyzeSavingsGoal` trong `lib.ts`):**
     - Tự động tính số tháng còn lại, số tiền còn thiếu, **Định mức cần tích lũy mỗi tháng (`₫/tháng`)** và hiển thị **Bảng lộ trình chi tiết từng tháng (`MM/yyyy`)** cho biết mỗi tháng cần để dành bao nhiêu, mốc lũy kế đạt được và sau tháng đó còn bao nhiêu sẽ cán đích 100%.
   - **Đồng bộ & Sao lưu (`db.ts`, `cloudSync.ts`):**
     - Nâng cấp IndexedDB lên `version(4)` với bảng `savingsGoals`, tích hợp đầy đủ vào `exportAll`, `importAll` và Realtime Cloud Sync E2EE.

12. **Tối ưu UI/UX & Lộ Trình Giai Đoạn `0% – 50% – 100%` cho `🐷 Quỹ Tiết Kiệm` (`SavingsGoalsModal.tsx`, `Accounts.tsx`, `lib.ts` – `v2.7.2`):**
   - **Loại bỏ các nút trùng lặp chức năng (`Accounts.tsx` & `SavingsGoalsModal.tsx`):**
     - Xoá nút `🎯 Tạo mục tiêu` bên dưới thẻ `Quỹ Tiết Kiệm` tại trang **Ví của tôi** (vì đã có nút `+ Kế hoạch` ngay trên đầu mục).
     - Tại giao diện chi tiết `Quỹ Tiết Kiệm` (`SavingsGoalsModal.tsx`), giữ duy nhất 1 nút **`+ Kế hoạch`** ở góc phải thanh tiêu đề; xoá 2 nút trùng lặp (`🎯 + Thêm kế hoạch` trong thẻ tóm tắt và `+ Tạo kế hoạch đầu tiên` trong thẻ trống).
   - **Tối ưu luồng Tạo kế hoạch từ trang Ví của tôi (`SavingsGoalsModal.tsx`):**
     - Khi bấm **`+ Kế hoạch`** từ trang **Ví của tôi**, mở thẳng form **Tạo kế hoạch mới** và sau khi bấm **Lưu** (hoặc **Huỷ**) sẽ quay về ngay trang **Ví của tôi**, không mở chồng thêm màn hình chi tiết Quỹ Tiết Kiệm trung gian.
   - **Chuyển đổi Lộ trình sang dạng 3 Giai đoạn `0% → 50% → 100%` kèm Tháng mục tiêu (`lib.ts` & `SavingsGoalsModal.tsx`):**
     - Thay thế danh sách liệt kê từng tháng dài dòng bằng thanh cột mốc trực quan và 3 thẻ giai đoạn tinh gọn: **`Khởi động (0%)`** $\rightarrow$ **`Nửa chặng đường (50%)`** $\rightarrow$ **`Hoàn thành mục tiêu (100%)`**, vẫn ghi nhận rõ **Tháng mục tiêu (`MM/yyyy`)**, định mức tích lũy hàng tháng (`₫/tháng`) và số tiền / số tháng còn lại tới từng cột mốc.

13. **Tổng hợp Tài liệu Dự án, Trang Giới thiệu GitHub (`README.md`) & Lịch sử Phiên bản (`CHANGELOG.md` – `v2.7.2`):**
   - Viết mới toàn diện trang giới thiệu [`README.md`](../../README.md) hiển thị trực tiếp trên trang chủ GitHub (badges phiên bản `v2.7.2`, `47/47 tests`, bảng tính năng cốt lõi, kiến trúc Zero-Knowledge E2EE, hướng dẫn cài đặt & kiểm thử, tóm tắt phiên bản).
   - Khởi tạo [`CHANGELOG.md`](../../CHANGELOG.md) ghi nhận chi tiết toàn bộ lịch sử cập nhật từ `v1.0.0` đến `v2.7.2`.
   - Đồng bộ toàn bộ tài liệu kỹ thuật trong [`docs/`](../00-INDEX.md) (`01-SRS.md`, `03-DATA-MODEL.md`, `05-TEST-PLAN.md`, `06-ROADMAP.md`, `07-INCIDENT-LOGS-AND-CASE-STUDIES.md`) và đẩy tag phát hành `v2.7.2` lên GitHub.

14. **Kiểm thử & Đóng gói Sản phẩm (`v2.7.2`):**
   - Nâng phiên bản ứng dụng trong `app/package.json` lên `2.7.2`.
   - Chạy bộ Unit Test (`npm test`): **47/47 kịch bản pass** tuyệt đối.
   - Chạy build sản xuất (`npm run build`): **0 lỗi** TypeScript & Vite.


## 2026-10-28-01 – Nhật ký phiên làm việc – 2026-10-28 (Phiên 01)

### Tóm tắt công việc đã hoàn thành
1. **Khắc phục triệt để lỗi nút Thêm giao dịch (FAB) dính chùm vào Dock Menu (`FR-34`):**
   - Tăng khoảng cách `bottom` của `.ml-fab-pill` trên màn hình điện thoại từ `calc(84px + env(safe-area-inset-bottom))` lên `calc(100px + env(safe-area-inset-bottom, 0px))`.
   - Đảm bảo khoảng cách tách biệt thoáng đãng tối thiểu 24-30px phía trên thanh menu điều hướng ở mọi kích thước màn hình và mọi font chữ.

2. **Thay thế UI Picker mặc định của trình duyệt bằng In-App Custom Picker đồng bộ (`CategoryPickerModal`, `DatePickerModal`):**
   - **Bảng chọn Nhóm (`CategoryPickerModal.tsx`):**
     - Thay thế hoàn toàn thẻ `<select>` gốc (vốn mở dialog xám trắng khổng lồ chiếm 60% màn hình trên iOS).
     - Giao diện dạng Bottom Sheet in-app chuẩn dark theme MoneySave, phân cấp rõ ràng giữa nhóm cha và các nhóm con thụt lề, tích hợp dấu checkmark `✓` cho nhóm đang chọn, chạm chọn chuyển ngay lập tức.
     - Trong form giao dịch `TxForm.tsx`, hiển thị dưới dạng ô gạch chọn (`.ml-select-tile`) kèm icon màu sắc và mũi tên `›` chuẩn MoneySave.
   - **Lịch chọn ngày tháng (`DatePickerModal.tsx`, `DateInput.tsx`):**
     - Xoá bỏ việc gọi date picker gốc của trình duyệt/hệ điều hành.
     - Tích hợp lịch tháng in-app tinh gọn: hỗ trợ chọn nhanh 1 chạm (*Hôm qua, Hôm nay, Ngày mai*), lướt tháng trước/sau, lưới 7 ngày chuẩn Việt Nam (T2–CN) với ngày đang chọn nổi bật màu xanh accent `var(--acc)`.

3. **Bổ sung bước an toàn khi quản lý nhóm trong mục Ví của tôi (`CatDetailModal.tsx`):**
   - Loại bỏ thao tác bấm vào nhóm là nhảy ngay vào form sửa/xoá (gây rủi ro người dùng bấm trượt hoặc sửa nhầm).
   - Khi bấm vào bất kỳ nhóm nào, ứng dụng sẽ mở màn hình **Chi tiết nhóm (`CatDetailModal`)**:
     - Hiển thị trực quan: Icon lớn, màu sắc, cấp bậc nhóm (nhóm cha hay nhóm con), quỹ chi mặc định.
     - Thống kê chi tiêu: Hiển thị ngay số lượng giao dịch đã phát sinh và tổng số tiền đã thu/chi trong nhóm này.
     - Chỉ khi người dùng chủ động bấm vào nút **"✏️ Chỉnh sửa nhóm này"**, form sửa `CatForm` mới mở ra. Nút **"🗑️ Xoá"** luôn yêu cầu xác nhận an toàn.

4. **Nâng cấp Báo cáo chi tiết theo nhóm & Sửa lỗi che khuất chi tiết giao dịch (`PeriodReport.tsx`):**
   - **Dạng bảng kẻ line trực quan:** Chuyển đổi danh sách các giao dịch con dưới mỗi nhóm thành dạng bảng có đường line phân tách rõ ràng (`.report-subtx-table`), gắn badge ngày (`dd/MM`) tinh tế, ghi chú/tên ví và số tiền nổi bật kèm mũi tên `›`.
   - **Sửa triệt để lỗi modal layering:**
     - Nhúng trực tiếp `{viewingTx && <TxDetailModal ...>}`, `{editTx && <TxForm ...>}` và `{draftTx && <TxForm ...>}` vào màn hình chi tiết khoản chi / khoản thu.
     - Nâng `z-index` của `.sheetbg` từ `30` lên `60` (cao hơn `.period-report-overlay` có `z-index: 40`), giúp màn hình chi tiết giao dịch luôn mở nổi ngay trên báo cáo mà không cần phải tắt báo cáo như trước.

5. **Sửa triệt để lỗi không hiển thị ngày tháng khi click vào ô Ngày giao dịch (v2.2.1):**
   - **Nguyên nhân:** Thẻ `<label className="fld">` kích hoạt synthetic click activation lên button đầu tiên (`Huỷ`) trong modal ngày ngay khi vừa render, khiến modal bị đóng lập tức; đồng thời modal con thiếu `createPortal` bị ảnh hưởng bởi container cuộn.
   - **Khắc phục:**
     - Đổi thẻ `<label className="fld">` bọc `DateInput` sang `<div className="fld">` trong `TxForm.tsx`, `Budgets.tsx`, `TimeRangeModal.tsx`.
     - Chặn nổi bọt sự kiện `e.stopPropagation()` và `e.preventDefault()` trong `DateInput.tsx`.
     - Áp dụng `createPortal(..., document.body)` với `z-index: 75` cho cả `DatePickerModal.tsx` và `CategoryPickerModal.tsx`.
     - Tối ưu layout `.date-input-unified` đồng bộ với ô chọn nhóm `.ml-select-tile`, đưa mũi tên `›` vào trong card.
     - Nâng phiên bản ứng dụng lên **2.2.1**.

6. **Kiểm thử tự động & Đóng gói sản phẩm:**
   - Chạy toàn bộ 42 unit test (`npm test`): **42/42 tests passing** qua 15 test suites.
   - Biên dịch sản xuất (`npm run build`): **0 lỗi** TypeScript & Vite.
   - Ghi nhận đầy đủ Case Study `INC-15` trong `docs/07-INCIDENT-LOGS-AND-CASE-STUDIES.md`.


## 2026-10-26-01 – Nhật ký phiên làm việc – 2026-10-26 (Phiên 01)

Không đụng đến database thật (IndexedDB/Firebase): không đổi schema, không xoá/ghi dữ liệu, chỉ sửa UI/hiển thị.

1. **Định dạng tháng/ngày:** `monthLabel` → `MM/yyyy` (tab tháng, Sổ giao dịch, Ngân sách). Thêm `fmtDmy()` (`lib.ts`); danh sách Định kỳ hiển thị "Kỳ tới"/"Đã chạy" dạng `dd/MM/yyyy` (dữ liệu lưu vẫn `YYYY-MM-DD`).
2. **Chi tiết thu nhập ròng:** logic chia tuần Thứ 2–CN đã có (`buildCalendarWeekBuckets`) → giữ nguyên. Nút "Xem chi tiết" ở thẻ Thu nhập ròng trước đây mở màn Khoản chi; nay mở màn mới `net` (biểu đồ thu/chi, mỗi tuần: thu, chi, ròng; mở rộng xem giao dịch theo ngày).
3. **Scroll nền khi mở sheet:** `scrollLock.ts` khoá body khi có `.sheetbg`; CSS `overscroll-behavior: contain`.
4. **Ngày cố định định kỳ:** ô nhập dạng text-numeric, bỏ số 0 đầu, tối đa 2 chữ số, chuẩn hoá khi blur (cả `TxForm` và `Budgets`).
5. **Bàn phím số:** mặc định ẩn; hiện dạng panel nổi khi chạm ô số tiền; ẩn khi chạm ra ngoài, cuộn form hoặc bấm XONG.
6. **PWA luôn cập nhật:** `vite.config.ts` (skipWaiting, clientsClaim, cleanupOutdatedCaches, trang điều hướng NetworkFirst) + `main.tsx` (`registerSW`: kiểm tra bản mới khi mở/quay lại app và mỗi 30 phút, tự reload khi có bản mới, hoãn nếu đang mở form).
7. **Tối ưu theo đề xuất:** bản sao an toàn tự động (`safetyBackup.ts`, `SafetySnapshotsCard`), nhắc sao lưu 7 ngày (`BackupReminder`), thêm 10 unit test (tổng 34), hiển thị phiên bản + toast cập nhật, lazy-load trang + tách chunk Recharts, dọn 5 cảnh báo lint (còn 18, chủ yếu `new Date()` trong render – cố ý), tách `Accounts.tsx`.
   - Không làm: truy vấn dữ liệu theo tháng (benchmark 50.000 giao dịch ≈ 1 ms → không đáng đổi logic số dư); tách `Settings.tsx` (một component dùng chung nhiều state, tách không an toàn/cơ học).
   - Bảo vệ dữ liệu: nút *Nạp mẫu*/*Xoá sạch* nay có cảnh báo mạnh và luôn tạo bản sao an toàn trước.
8. **Thẻ tín dụng & dọn Cài đặt:** `filterReportableTxs`/`getFlowFundIds` đưa chi tiêu thẻ vào báo cáo tổng & Sổ giao dịch; `analyzeCreditFund` tính kỳ sao kê gồm giao dịch ghi trước (`scheduledCycleSpend`); cảnh báo Số dư đầu dương; căn lại ô ngày chốt/hạn TT; gỡ toggle đồng bộ + cấu hình Firebase thủ công (Settings 921 → ~620 dòng; đồng bộ luôn bật khi đăng nhập); snapshot hằng ngày (`ensureDailySnapshot`); `dataAudit.ts` + nút Kiểm tra toàn vẹn. Test 40/40.
   - Phát hiện khi kiểm thử: nếu thẻ tín dụng đặt Số dư đầu dương (bằng hạn mức) → Dư nợ luôn 0. KHÔNG tự sửa dữ liệu; đã thêm cảnh báo và hướng dẫn người dùng tự đặt về 0.


## 2026-10-25-02 – Nhật ký phiên làm việc – 2026-10-25 (Phiên 02)

### Tóm tắt công việc đã hoàn thành
1. **Bàn Phím Số / Máy Tính Tích Hợp (In-App Numeric Keypad) Chuẩn MoneySave (`Keypad.tsx`, `TxForm.tsx` – `FR-30`):**
   - **Xóa bỏ hiện tượng bàn phím hệ thống OS bung lên tách rời:**
     - Thay thế hoàn toàn thẻ `<input inputMode="numeric">` trần bằng Khối hiển thị số tiền tùy chỉnh (`.ml-amount-display-box`).
     - Khi mở màn hình **Sửa Giao Dịch**: Bàn phím mặc định được thu gọn, không tự động nhấp nháy con trỏ vào ô số tiền, mang lại giao diện tinh tế, gọn gàng chuẩn MoneySave (đúng theo ảnh chụp tham chiếu của người dùng).
     - Khi người dùng chạm vào ô số tiền (hoặc khi thêm mới giao dịch): Bàn phím số in-app trượt lên mượt mà liền khối với giao diện ("1 khối chung").
   - **Đầy đủ tính toán & Định dạng dấu chia cách thời gian thực:**
     - Tự động định dạng dấu phân cách hàng nghìn (`,`) và hỗ trợ dấu chấm thập phân (`.`) theo thời gian thực qua hàm `formatKeypadDisplay` (ví dụ: `90,000` hoặc `1,500,000.50`).
     - Tích hợp máy tính mini: Bàn phím 4x5 hỗ trợ `0-9`, `000`, `.`, các phép tính `+`, `−`, `×`, `÷`, phím xoá `⌫`, phím xoá trắng `C`, nút xoá nhanh `✕` và phím `XONG` 2 hàng màu xanh nổi bật.
     - Hàng chip gợi ý số tiền tròn (`50,000`, `100,000`, `200,000`, `500,000`) giúp nhập nhanh bằng 1 chạm.
     - Bắt phím vật lý thông minh trên Desktop: Người dùng máy tính có thể bấm trực tiếp các phím số, dấu chấm, cộng trừ nhân chia và phím Enter/Escape trên bàn phím máy tính.

2. **Thanh Dock & Nút Thêm Giao Dịch Tự Ẩn Thông Minh Khi Cuộn (`App.tsx`, `index.css`):**
   - **Tối ưu không gian hiển thị dạng dọc:**
     - Triển khai listener cuộn trang mượt mà qua `requestAnimationFrame`:
       - **Cuộn xuống (Scroll Down):** Người dùng đang tập trung đọc danh sách chi tiêu hoặc xem báo cáo, thanh dock menu `.nav` và nút nổi `+ Thêm giao dịch` sẽ tự động trượt xuống ẩn đi (`translate3d(..., 100%, 0)`), giải phóng hơn 130px diện tích dọc của màn hình điện thoại.
       - **Cuộn lên (Scroll Up):** Người dùng muốn điều hướng hoặc thao tác, thanh dock và nút thêm giao dịch sẽ xuất hiện trở lại ngay lập tức.
       - **Đỉnh trang (`scrollY <= 25`):** Luôn hiển thị.
       - **Chuyển tab/trang:** Tự động khôi phục hiển thị thanh dock ngay khi sang trang mới.
       - **Desktop (`min-width: 900px`):** Thanh Sidebar bên trái luôn giữ cố định, không bị ảnh hưởng bởi logic cuộn mobile.

3. **Tối Ưu Toàn Diện 5 Điểm "Ra Chất App" Native Mobile Web (`index.html`, `index.css`):**
   - **Touch Target chuẩn Native:** Nâng chiều cao touch target của các nút chuyển tab trên thanh dock lên chuẩn tối thiểu 48px, căn giữa icon và chữ để ngón cái chạm chính xác, không bấm trượt.
   - **Phản hồi chạm (Haptic / Tap Highlight) tức thì:**
     - Thiết lập `touch-action: manipulation;` và `-webkit-tap-highlight-color: transparent;` triệt tiêu hoàn toàn độ trễ 300ms của trình duyệt web di động.
     - Thêm hiệu ứng co giãn scale `:active { transform: scale(0.92); }` tạo cảm giác nảy xúc giác tức thì khi ngón tay vừa chạm vào nút.
   - **Vùng an toàn (Safe Area):** Căn chỉnh chuẩn `env(safe-area-inset-top)` và `env(safe-area-inset-bottom)` cho Header, Dock và Sheet Modal, không bị cấn phím Home Bar hay Dynamic Island/tai thỏ.
   - **Khóa phóng to & chống nảy lộ nền trắng:**
     - Cập nhật `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />`.
     - Bổ sung `background: var(--bg)` trên cả thẻ `html` và `body` để khi cuộn overscroll không bao giờ để lộ nền trắng trình duyệt.

4. **Kiểm thử tự động & Đóng gói sản phẩm:**
   - Chạy toàn bộ unit test (`npm test`): **24/24 tests passing** qua 9 test suites (bổ sung test case toàn diện cho `evaluateKeypadExpression` và `formatKeypadDisplay`).
   - Chạy build sản xuất (`npm run build`): **0 lỗi** TypeScript & Vite.
   - Linter (`npm run lint`): **0 lỗi**, mã nguồn sạch sẽ.

5. **Khắc Phục Lỗi Hiển Thị Sidebar Desktop macOS & Loại Bỏ Logo Tràn Vào Mobile Dock:**
   - **Sửa giao diện Desktop Mac:** Bổ sung `flex-direction: row !important; align-items: center; justify-content: flex-start; gap: 12px;` cho `.nav a` trên Desktop (`≥900px`). Khắc phục hoàn toàn lỗi icon bị đặt chồng dọc lên trên chữ, trả về bố cục sidebar macOS nguyên bản chuẩn đẹp mắt.
   - **Sửa thanh Dock Mobile:** Thêm quy tắc `.nav a.brand { display: none !important; }` trên mobile để ngăn thẻ logo thương hiệu hiển thị sai bên trong thanh dock dưới đáy. Trả về đúng 5 tab điều hướng tròn chuẩn MoneySave cân đối và thoáng đãng.


## 2026-10-25-01 – Nhật ký phiên làm việc – 2026-10-25 (Phiên 01)

### Tóm tắt công việc đã hoàn thành
1. **Tinh gọn Giao diện Cài đặt & Tài khoản (`Settings.tsx`):**
   - Đơn giản hóa toàn bộ khu vực **Tài Khoản & Đồng Bộ Đa Thiết Bị**:
     - Hiển thị trực quan Thẻ Tài Khoản (Email, Avatar, UID, nút Đồng bộ ngay và nút Đăng xuất / Đăng nhập).
     - Công tắc **Tự động đồng bộ Realtime** và huy hiệu trạng thái rõ ràng (Trạng thái kết nối, Lần đồng bộ cuối, Mã định danh thiết bị).
     - Ẩn/thu gọn các trường kỹ thuật phức tạp (URL Realtime Database, Sync ID, Web API Key, Passphrase mã hóa thủ công, các nút Đẩy/Kéo thủ công và hướng dẫn Database Rules JSON) vào một accordion ẩn mặc định:
       `▸ ⚙️ Cấu hình máy chủ Firebase tùy chỉnh (Dành cho Developer / Tự lưu trữ)`.
     - Giúp giao diện sạch sẽ, thân thiện 100% với các thành viên gia đình và người dùng phổ thông non-code.
2. **Nâng cấp Hệ thống Font chữ Native macOS & Desktop Sidebar Navigation (`index.css`, `App.tsx`):**
   - Áp dụng hệ thống font chuẩn macOS San Francisco:
     `-apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "SF Pro", "Segoe UI", Roboto, Helvetica, Arial, sans-serif`
     kèm các thuộc tính render sắc nét: `-webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility;`.
   - Căn chỉnh toàn bộ thẻ tiêu đề `h1-h6`, input, button, select theo chuẩn typography hệ thống.
   - Nâng cấp thanh điều hướng Desktop (Sidebar menu bên trái):
     - Mở rộng chiều rộng từ `210px` lên `240px`, tạo không gian thoáng đãng và dễ đọc.
     - Hiệu ứng nền kính mờ `color-mix` với `backdrop-filter: blur(24px) saturate(180%)`.
     - Canh giữa thẳng hàng các icon menu (`display: inline-flex; align-items: center; justify-content: center;`).
     - Tinh chỉnh trạng thái hover và active với viền sắc nét `box-shadow: inset 0 0 0 1px ...`.
     - Bổ sung huy hiệu trạng thái tài khoản & đồng bộ ở chân menu bên trái (`.desktop-nav-footer` với đèn báo pulse xanh/đỏ/xanh dương và tên tài khoản), bấm vào chuyển nhanh đến Cài đặt.
3. **Bổ sung Màn hình Chi tiết Giao dịch (Transaction Detail View) chuẩn MoneySave (`TxDetailModal.tsx` – `FR-25`):**
   - Loại bỏ hoàn toàn trải nghiệm khó chịu khi bấm vào giao dịch thì bàn phím ảo tự động bung lên chiếm màn hình.
   - Khi bấm vào bất kỳ khoản chi tiêu nào (tại Sổ giao dịch, Tổng quan, hoặc Báo cáo giai đoạn):
     - Mở trang Chi tiết giao dịch đẹp mắt: Icon nhóm, tên nhóm phân cấp, ghi chú, số tiền lớn nổi bật theo màu, ngày giao dịch tiếng Việt viết hoa chuẩn mực, ví thanh toán và các huy hiệu liên quan.
     - Nút quay lại `‹` ở góc trên bên trái, nút `Sửa` ở góc trên bên phải (chỉ khi bấm vào mới mở form sửa).
     - Thẻ thao tác nhanh gồm 2 tác vụ:
       - **📄 Sao chép giao dịch:** Tự động điền trước thông tin giao dịch vào form mới để lưu nhanh mà không cần nhập lại.
       - **🗑️ Xóa giao dịch:** Xác nhận an toàn và xóa giao dịch khỏi cơ sở dữ liệu.
   - Form chỉnh sửa (`TxForm.tsx`): Tắt cờ `autoFocus` khi chỉnh sửa (`autoFocus={!tx}`) để không kích hoạt bàn phím ảo ngoài ý muốn.
4. **Cổng Đăng Nhập Ban Đầu, Dọn Dữ Liệu Test & Thông Tin Tác Giả (`FR-26`):**
   - Xóa bỏ việc tự động nạp dữ liệu mẫu 3 tháng cũ trên startup (`main.tsx`). Bổ sung cơ chế dọn dẹp tự động một lần duy nhất đưa mọi ví về 0 ₫ và xóa sạch các giao dịch ảo để người dùng bắt đầu ghi chép thực tế.
   - Thêm màn hình Chào mừng & Cổng Đăng Nhập / Đăng Ký (`AuthLanding.tsx`): Khi lần đầu mở ứng dụng chưa có tài khoản, hiển thị ngay giao diện Đăng Nhập / Đăng Ký. Sau khi hoàn tất, lưu phiên vĩnh viễn và đưa thẳng vào trang Tổng quan.
   - Thay thế nhãn `Offline-first` ở góc dưới Sidebar bằng hiển thị trực tiếp Email đăng nhập (`👤 email`) hoặc UID tài khoản.
   - Bổ sung thông tin tác giả tại chân trang Cài đặt: `Tác giả: Duylequoc1710`.
5. **Sửa Lỗi Điều Hướng Thanh Chọn Tháng Dạng Trượt Cửa Sổ (Windowed Month Tabs):**
   - **Hiện tượng cũ:** Trước đây 3 nút chọn tháng bị gán tĩnh cứng nhắc vào `tháng trước (now-1)`, `tháng này (now)`, `tương lai (now+1)`. Khi người dùng bấm mũi tên lùi về các tháng xa hơn (ví dụ Tháng 8, Tháng 6) và bấm vào tab tháng đó, ứng dụng bị nhảy ngược về Tháng 9 do hàm `onClick` vẫn gọi hàm chọn tháng trước đó cố định.
   - **Khắc phục triệt để:** Triển khai cơ chế trượt cửa sổ động (Windowed Sliding Tabs) chuẩn MoneySave qua hàm `getMonthTabLabel`:
     - Cửa sổ 3 tab luôn lấy tháng đang xem (`cur`) làm trung tâm (`tabCenter = cur`, luôn ở trạng thái Active).
     - Tab bên trái luôn là tháng liền trước (`tabLeft = cur - 1`).
     - Tab bên phải luôn là tháng liền sau (`tabRight = cur + 1`).
     - Khi đang ở tháng bất kỳ (VD: Tháng 8, Tháng 6), bấm vào tab chính giữa sẽ giữ nguyên tháng đó, bấm tab trái hoặc phải sẽ chuyển mượt mà đến đúng tháng liền kề.
     - Áp dụng đồng bộ cho cả Sổ giao dịch ([`Ledger.tsx`](../../app/src/pages/Ledger.tsx)) và Báo cáo giai đoạn ([`PeriodReport.tsx`](../../app/src/components/PeriodReport.tsx)).
6. **Kiểm thử tự động & Đóng gói sản phẩm:**
   - Chạy toàn bộ 23 unit tests (`npm test`): **23/23 tests passing** qua 9 test suites.
   - Chạy build sản xuất (`npm run build`): **0 lỗi** TypeScript & Vite.
   - Cập nhật tài liệu dự án: [`docs/01-SRS.md`](../01-SRS.md) bổ sung `FR-24`, `FR-25`, `FR-26`, [`docs/04-USER-GUIDE.md`](../04-USER-GUIDE.md).
   - Đẩy toàn bộ thay đổi lên nhánh `main` trên GitHub; Vercel tự động nhận commit và cập nhật tức thì trên môi trường sản xuất.

7. **Đồng Bộ Định Dạng Ngày dd/MM/yyyy & Khắc Phục Lún / Xô Lệch Taskbar Trên iOS Safari (`FR-28`):**
   - **Hiện tượng nguyên nhân được phân tích:**
     1. *Định dạng ngày không đồng nhất giữa iOS và Android:* Thẻ `<input type="date">` chuẩn HTML5 lưu trữ giá trị ISO `YYYY-MM-DD`, nhưng giao diện hiển thị văn bản bên trong là do hệ điều hành và locale của trình duyệt quyết định (iOS Safari hiển thị tiếng Anh dạng `"1 Aug 2026"`, Android Chrome hiển thị `"08/01/2026"` dạng MM/DD/YYYY). Trình duyệt không cung cấp thuộc tính CSS/HTML nào để ép thẻ gốc đổi định dạng hiển thị.
     2. *Thanh taskbar bị lún và xô lệch 2 bên trên iOS Safari:* Trên mobile Safari, thanh điều hướng nổi sử dụng `left: 12px; right: 12px; margin: 0 auto;` và chưa được kích hoạt tăng tốc phần cứng GPU compositing (`translate3d`). Khi người dùng cuộn trang nhanh, Safari thay đổi chiều cao thanh địa chỉ URL động khiến margin bị tính toán lại theo từng khung hình gây rung giật / trượt ngang (xô lệch 2 bên). Ngoài ra nếu trang có hiện tượng tràn ngang dù chỉ 1px, hiệu ứng elastic rubber-band cuộn chéo của ngón tay cái sẽ kéo lệch thanh cố định.
   - **Giải pháp xử lý triệt để:**
     1. *Thành phần `DateInput.tsx`:*
        - Tạo component giao diện tiếng Việt thuần chuẩn hiển thị thống nhất dạng `📅 dd/MM/yyyy (Thứ trong tuần)` (ví dụ: `17/10/2026 (Thứ Bảy)`).
        - Đặt thẻ `<input type="date">` gốc hoàn toàn trong suốt (`opacity: 0; position: absolute; inset: 0; width: 100%; height: 100%; cursor: pointer;`) phủ trọn vẹn lên trên.
        - Khi chạm vào ô, picker cuộn bánh xe (wheel) của iOS hoặc lịch chọn của Android vẫn bật lên quen thuộc, nhưng giá trị hiển thị trên màn hình luôn đồng bộ 100% chuẩn `dd/MM/yyyy` trên cả iPhone, Android và Máy tính.
        - Thay thế toàn bộ các form sử dụng date picker trong dự án: Form giao dịch [`TxForm.tsx`](../../app/src/components/TxForm.tsx), Bộ lọc khoảng ngày [`TimeRangeModal.tsx`](../../app/src/components/TimeRangeModal.tsx), Ngân sách [`Budgets.tsx`](../../app/src/pages/Budgets.tsx), và Sổ nợ [`Accounts.tsx`](../../app/src/pages/Accounts.tsx).
     2. *Cố định và ổn định Layout Mobile Web trên iOS Safari ([`index.css`](../../app/src/index.css)):*
        - Khóa tràn ngang và chống nảy trang: `html, body { overflow-x: hidden; max-width: 100vw; overscroll-behavior-y: none; -webkit-tap-highlight-color: transparent; }`.
        - Căn giữa tuyệt đối thanh taskbar (`.nav`) bằng GPU compositing: `left: 50%; transform: translate3d(-50%, 0, 0); -webkit-transform: translate3d(-50%, 0, 0); width: calc(100% - 24px); max-width: 500px; margin: 0; will-change: transform; -webkit-backface-visibility: hidden; backface-visibility: hidden;`.
        - Cố định nút nổi Thêm giao dịch (`.ml-fab-pill`): thêm `transform: translate3d(0, 0, 0); will-change: transform; bottom: calc(84px + env(safe-area-inset-bottom, 0px));`.
        - Đảm bảo thanh dock không bao giờ bị chìm dưới thanh Home Bar hay bị xô lệch khi cuộn trang với tốc độ cao.

8. **Khắc Phục Sự Cố Khôi Phục Dữ Liệu Test Từ Cloud Sync & Mở Khóa Cuộn Tương Tác Trên macOS Desktop (`FR-29`):**
   - **Nguyên nhân chi tiết được kiểm tra:**
     1. *Dữ liệu test tự động phục hồi:* Khi người dùng đăng ký tài khoản thử nghiệm (`user@example.com`) ở các bước trước, bộ dữ liệu mẫu vẫn đang có trong máy. Hệ thống tự động đẩy bản mã hóa này lên két sắt Firebase Cloud dưới UID của tài khoản. Ở bản cập nhật sau, code dọn dẹp chỉ xóa cơ sở dữ liệu IndexedDB cục bộ của máy mà chưa đẩy bản sạch 0 ₫ này lên Firebase. Khi mở lại app hoặc tab trên Mac, cơ chế Smart Realtime Sync kiểm tra thấy trên Firebase có bản sao lưu với mốc thời gian hợp lệ nên đã tự động kéo về và giải mã, khôi phục lại dữ liệu test cũ.
     2. *Bảng web app trên Mac không tương tác / không cuộn được:* Các thuộc tính `overscroll-behavior-y: none;` và `overflow-x: hidden;` được áp dụng chung cho cả `html`, `body` và `.shell` nhằm chống tràn trên mobile đã vô tình kích hoạt bug WebKit trên macOS Safari & Chrome desktop: tạo nhiều ngữ cảnh cuộn lồng nhau làm tê liệt hoàn toàn cử chỉ cuộn 2 ngón trên Trackpad Mac và phá vỡ `position: sticky` của Sidebar menu bên trái.
   - **Giải pháp xử lý:**
     1. Tách biệt hoàn toàn CSS mobile và desktop: chuyển `overflow-x: hidden` vào `@media (max-width: 899px)` riêng cho màn hình điện thoại; trên Desktop (`min-width: 900px`) thiết lập `overflow: visible`, xóa bỏ `overscroll-behavior-y: none` trên `body`, thêm `flex-shrink: 0` cho Sidebar để cử chỉ trackpad macOS cuộn tự nhiên và mượt mà 100%.
     2. Cập nhật hàm `clearAllToCleanState()` trong [`demoData.ts`](../../app/src/demoData.ts): ngay sau khi dọn sạch cơ sở dữ liệu về 0 ₫, tự động gọi `pushLocalToCloud()` để ghi đè ngay két sắt sạch 0 ₫ lên Firebase Cloud, đồng thời nâng khóa dọn dẹp lên `moneysave_purge_demo_v5` trong [`main.tsx`](../../app/src/main.tsx) để triệt tiêu hoàn toàn bản sao lưu test cũ trên mọi thiết bị.


## 2026-10-24-02 – Nhật ký phiên làm việc – 2026-10-24 (Phiên 02)

### Tóm tắt công việc đã hoàn thành
1. **Tiếp quản & hoàn tất kiểm thử nền tảng:**
   - Viết bộ Unit Test tự động (`app/src/app.test.ts`) với `node --test` (13/13 kịch bản pass).
   - Kiểm thử E2E trên trình duyệt thực tế cho tất cả màn hình.
2. **Nâng cấp giao diện chuẩn MoneySave (100% Offline/Local-first):**
   - Tối ưu lại bảng màu Dark Mode (`#000000` / `#1c1c1e` / `#2bc255`), thẻ `Ví của tôi`, `Money Insider`, `Báo cáo xu hướng lũy kế`, `Báo cáo chi tiêu Tuần/Tháng`.
   - Sửa triệt để lỗi hiển thị nền trắng & vệt xám khi rê chuột (hover) vào các biểu đồ Recharts (`<Tooltip />`) trên toàn ứng dụng.
3. **Bổ sung Giao dịch định kỳ (`FR-15`) & Quỹ tín dụng trả sau (`FR-16`):**
   - Tự động phát sinh giao dịch định kỳ đến hạn khi mở app (`processRecurringTransactions`).
   - Theo dõi ngày chốt sao kê (`statementDay`), ngày thanh toán (`dueDay`), tính số ngày miễn lãi nếu quẹt thẻ hôm nay (`interestFreeDaysToday`), cảnh báo hạn thanh toán và nút tất toán 1 chạm.
4. **Bổ sung "Xem báo cáo cho giai đoạn này" (`FR-18` – `PeriodReport.tsx`):**
   - Hiển thị Thu nhập ròng, Báo cáo theo nhóm (2 biểu đồ Donut Khoản thu & Khoản chi đặt cạnh nhau), Chi tiết khoản chi & Chi tiết khoản thu (chế độ `Chi tiết` Donut và `Xu hướng` BarChart theo tuần `1-4`, `5-11`, `12-18`, `19-24` kèm đường trung bình 3 tháng trước).
5. **Bổ sung Cài đặt Ví nâng cao (`FR-19` – `Accounts.tsx`, `lib.ts`, `db.ts`):**
   - Phân nhóm ví thành `TÍNH VÀO TỔNG`, `KHÔNG TÍNH VÀO TỔNG` (ví dụ `Investing`, `Saving LT`), và `ĐÃ LƯU TRỮ (ĐÓNG BĂNG)`.
   - Khi ví bật `Không tính vào tổng` (`excludeFromTotal: true`): loại bỏ hoàn toàn số dư và giao dịch của ví đó khỏi `Tổng số dư`, thẻ `Ví của tôi` ở Tổng quan và mọi báo cáo tổng hợp (`Tổng quan`, `Sổ giao dịch`, `Xem báo cáo cho giai đoạn này`, `Ngân sách`), nhưng vẫn cho phép xem riêng khi lọc trực tiếp vào ví đó.
   - Khi ví bật `Lưu trữ` (`archived: true`): đóng băng ví và ngừng tự động tạo các giao dịch định kỳ/hóa đơn gắn với ví đó.
   - Bổ sung modal `Chuyển Tiền Đến Ví Khác` (hỗ trợ công tắc `Không tính vào báo cáo` & `Thêm phí chuyển khoản`) và modal `Điều Chỉnh Số Dư` (tự động tạo giao dịch cân bằng số dư thực tế với tuỳ chọn `Không tính vào báo cáo`).
6. **Dữ liệu test 3 tháng (`demoData.ts`):**
   - Khởi tạo bộ dữ liệu test 3 tháng đầy đủ các trường hợp (tự động nạp qua khóa `moneygo_demo_3m_v2`, có nút nạp lại / xoá sạch trong trang Cài đặt).
7. **Bộ lọc khoảng thời gian (`TimeRangeModal.tsx`), Chọn Ví nâng cao (`WalletPickerModal.tsx`) & Module Cài đặt (`Settings.tsx`):**
   - Nút chọn lịch `📅` cho phép lọc theo khoảng ngày cụ thể (`Từ ngày – Đến ngày`), Tháng/Năm, hoặc chọn nhanh `Hôm nay` / `Tuần này` / `Quý này` / `Năm nay` / `Tất cả thời gian`.
   - Bổ sung chuyển đổi giao diện `Dark Theme` / `Light Theme` / `System`, gom dữ liệu cá nhân vào Cài đặt, và hỗ trợ xuất file Excel `.xls` 2 Sheet (`Sổ Giao Dịch` & `Danh Sách Ví`).
8. **Tích hợp bộ nhận diện thương hiệu MoneySave & Repo GitHub riêng:**
   - Tách nền trong suốt (alpha unmixing) cho bộ Logo `logo-moneysave-nav.png`, `logo-moneysave-nav-light.png` và Favicon `.ico`/`.png` chuẩn PWA.
   - Đẩy dự án lên Private Repository riêng biệt `https://github.com/duylequoc1710/MoneySave-Project`.
9. **Đồng bộ Cloud Realtime tự động qua Firebase Firestore kèm Mã hóa đầu cuối (`cloudSync.ts` – `FR-14`):**
   - Mã hóa đầu cuối `AES-GCM 256-bit` với khóa dẫn xuất `PBKDF2-SHA256` (`100,000` vòng lặp) và mã định danh tài liệu ẩn danh `SHA-256` (`vault_<40-hex>`).
   - Tự động lắng nghe mọi thay đổi trong IndexedDB (Dexie hooks) để đẩy bản mã lên Firestore sau `1.5s`, và tự động kéo dữ liệu mới khi mở ứng dụng / chuyển tab / mỗi `12s`.
10. **Hệ thống Tài khoản Cá nhân / Gia đình (Firebase Auth) & Tự động Triển khai Cloud (`auth.ts`, `AuthModal.tsx`, `deploy.yml` – `FR-22`):**
   - Tích hợp sẵn `firebaseConfig` của dự án (`moneysave-project`) vào mã nguồn: người dùng không cần sao chép URL, Sync ID hay API Key thủ công.
   - Hỗ trợ Đăng Nhập & Đăng Ký bằng Email/Password chuẩn MoneySave, cô lập không gian ví theo User UID, tự động mã hóa E2EE và đồng bộ ngầm hai chiều.
   - Tự động build và triển khai Cloud Hosting qua GitHub Actions Pages (`.github/workflows/deploy.yml`) với chứng chỉ HTTPS bảo mật, cho phép cài PWA mở 1 chạm trên iPhone/Android độc lập hoàn toàn với máy Mac.
11. **Hệ thống Nhóm Cha & Nhóm Con – Category Hierarchy (`FR-23`):**
   - Mở rộng bảng `categories` trong Dexie v3 với trường `parentId`.
   - Hỗ trợ tạo nhóm cha đại diện (ví dụ `Thiết Yếu 50%`, `Cá nhân 25%`), tính năng chọn nhanh danh sách nhóm con bằng checklist trực quan trong form nhóm.
   - Hiển thị danh sách nhóm theo cấu trúc cây phân cấp thụt lề chuẩn MoneySave trong trang Ví của tôi (`Accounts.tsx`).
   - Gom nhóm phân cấp (`optgroup`) trong bộ chọn nhóm của form Thêm giao dịch (`TxForm.tsx`).
   - Hiển thị tên nhóm đầy đủ `Nhóm cha › Nhóm con` trong Báo cáo giai đoạn (`PeriodReport.tsx`) và Tổng quan (`Overview.tsx`).
12. **Bảo mật mã nguồn mở & Chuẩn bị chia sẻ cộng đồng:**
   - Tách toàn bộ API Key và thông tin nhạy cảm khỏi mã nguồn Git sang file `.env.local` (được `.gitignore` bảo vệ tuyệt đối).
   - Tạo file mẫu `.env.example`, tài liệu hướng dẫn triển khai [`docs/06-DEPLOYMENT-GUIDE.md`](../06-DEPLOYMENT-GUIDE.md), cẩm nang sử dụng toàn diện [`docs/04-USER-GUIDE.md`](../04-USER-GUIDE.md) và giấy phép `LICENSE` (MIT).
   - Viết lại `README.md` chuyên nghiệp, sẵn sàng để người dùng chuyển kho lưu trữ sang chế độ Public cho cộng đồng.


## 2026-10-24-01 – Session 2026-10-24-01

**Mục tiêu:** khởi tạo dự án MoneyGo và hoàn thành bản local-first.

### Đã làm
- Kiểm tra môi trường: Node 26, npm 11, git; không có Xcode/Flutter/Java → chọn PWA.
- Lập kế hoạch (`docs/PLAN-initial.md`); hỏi PO về đồng bộ → PO chọn **làm local trước**.
- `git init`, scaffold `app/` (Vite + React + TS), cài dexie, recharts, date-fns, react-router-dom, vite-plugin-pwa.
- Cài đặt 3 màn hình (Tổng quan, Sổ giao dịch, Tài khoản), form giao dịch, ngân sách, sao lưu/CSV, icon PWA.
- Build thành công; kiểm thử trực quan bằng dữ liệu mẫu (đã xoá).
- Viết toàn bộ tài liệu trong `docs/`.

### Quyết định
- ADR-0001 (PWA offline-first). Đồng bộ hoãn sang Giai đoạn 2.
- HashRouter để chạy được trên host tĩnh.

### Lưu ý
- Công cụ lập kế hoạch của AI tự ghi file `PLAN-*.md`/`TODO-*.md` vào workspace của AICoworker (ngoài dự án) – đây là file của hệ thống, bản kế hoạch đã sao chép vào `docs/PLAN-initial.md`.
- Chưa kiểm tay: thêm/sửa/xoá qua form, sao lưu/khôi phục; chưa cài thử trên thiết bị thật.

### Việc tiếp theo
1. PO dùng thử, phản hồi UI.
2. PO quyết định Firebase/Supabase để làm đồng bộ (cần tài khoản).
3. PO duyệt deploy host tĩnh.
