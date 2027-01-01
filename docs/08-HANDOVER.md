# 08 – Tài liệu bàn giao (Handover) cho AI / kỹ sư tiếp nhận

> Cập nhật: 2026-11-16 (phiên 02) · production `main` = **v2.12.0** + skill Claude Code (`.claude/skills`, CLAUDE.md) · OAuth đã Publish; chờ PO thử sao lưu Drive thật (T-30).

## 1. Dự án là gì
**MoneySave** – PWA quản lý tài chính cá nhân, offline-first, tiếng Việt. Live: https://moneysavedl.vercel.app (Vercel tự deploy khi push `main`).
Stack: React 19, TypeScript, Vite 8, Dexie (IndexedDB), Recharts, vite-plugin-pwa; đồng bộ Firebase + mã hoá E2EE (AES-GCM, PBKDF2) – xem `02-ARCHITECTURE.md`.

## 2. Trạng thái hiện tại
- Quy trình: theo kit WORKFLOW 2.6 (31/12/2026) – nhật ký `docs/SESSIONS_LOG.md`, sổ tay `docs/NOW.md`, plugin cài bằng `.claude/cloud-setup.sh`, đúng bản kit đã thẩm định.
- Git: working tree sạch, không có thay đổi chưa đẩy (đã kiểm tra 2026-11-04).
- PO đã đổi rule Firebase (két `moneysave_users`), xác nhận 2 thiết bị đồng bộ khớp (2026-11-16). Giai đoạn 2 khoá két cũ: **PO báo đã hoàn tất (2026-11-16)** theo 09 §6.3 – rule chỉ còn `moneysave_users`. Nếu có lỗi đồng bộ: kiểm tra rule, hoàn tác theo 06 mục 5. Bước tuỳ chọn còn lại: xoá nhánh `moneysave_vaults` trên tab Data sau vài tuần ổn định.
- `npm test`: 105/105 pass. v2.26.0 ở PR #23 (01/01/2027), `main` = v2.25.1 (25/12/2026; trước đó v2.25.0, v2.24.1, v2.24.0, v2.23.0, v2.22.0, v2.21.0, v2.20.1; v2.18.1: sửa lịch chọn ngày màn hẹp – 2026-12-08; v2.18.0: số tiền hay nhập, Tổng quan gộp thẻ có tab, giờ ghi giao dịch, ngày mặc định theo tháng đang xem – 2026-11-16; trước đó v2.17.0 nhập nhanh + Smart Insights theo số liệu thật; CI GitHub Actions; U1–U5 giao diện xong). Dexie schema chính `version(4)` (không đổi); CSDL phụ `moneysave_safety` `version(2)` (thêm bảng `kv`).
- Tính năng hoàn thành đến v2.8.0: xem `../CHANGELOG.md`, `06-ROADMAP.md`, `01-SRS.md` (FR-01…FR-39).

## 3. Cấu trúc thư mục
- `app/` – mã nguồn (`src/db.ts` DB + import/export + sync savings; `lib.ts` logic tiền/kỳ sao kê/lộ trình; `cloudSync.ts`, `auth.ts`, `safetyBackup.ts`, `dataAudit.ts`, `smartInsights.ts`, `scrollLock.ts`; `pages/` 5 trang; `components/` modal/picker/keypad; `app.test.ts` unit test).
- `docs/` – tài liệu (00-INDEX là mục lục); `docs/SESSIONS_LOG.md` nhật ký phiên (mục mới nhất ở trên); `docs/adr/` quyết định kiến trúc.

## 4. Quy trình bắt buộc
1. `cd app && npm install` (lần đầu); `npm run dev` để chạy.
2. Sau mỗi thay đổi: `npm test && npm run build` (0 lỗi TS).
3. Cập nhật tài liệu: SRS + Roadmap + CHANGELOG + README badge + nhật ký phiên; đổi dữ liệu → tăng Dexie version + `03-DATA-MODEL.md`; sự cố → `07-INCIDENT-LOGS...`.
4. `git add -A && git commit && git push origin main`, kiểm tra bản live.
5. Nâng `version` trong `app/package.json` theo từng release.

## 5. Cảnh báo quan trọng (rút từ sổ sự cố `07-`)
- **Không bao giờ** tự động xoá IndexedDB khi khởi động (INC-07 mất dữ liệu thật).
- Dùng bàn phím số in-app và `InAppSelectModal`/`AppDialog`; không dùng `alert/confirm/prompt`, `<select>`, `autoFocus`, `<label>` bọc nút mở modal (INC-09, 15, 16).
- Modal dùng `createPortal` + `.sheetbg`; kiểm tra z-index, khoá cuộn (`scrollLock.ts`).
- Ngày: lưu `YYYY-MM-DD`, hiển thị `dd/MM/yyyy` qua `fmtDmy`; không `new Date('YYYY-MM-DD')` để hiển thị (lệch múi giờ).
- Sửa DB phải kiểm tra `exportAll`, `importAll`, `syncNowSmart`.
- Thẻ tín dụng: tách `previousStatementDebt` và `currentCycleSpend` (INC-17).
- PWA cache: sau deploy cần cơ chế cập nhật SW (INC-10).
- Bảo mật: không commit `.env*`, file backup JSON/CSV cá nhân (đã có trong `.gitignore`); `app/.env.local` chỉ có ở máy cục bộ. Cấu hình Firebase xem `firebaseConfig.ts` và `06-DEPLOYMENT-GUIDE.md`.

## 6. Việc còn tồn đọng / gợi ý
- Đã hoàn tất (2026-11-04): FR-40…43 trong SRS, T-25/T-26 trong test plan, INC-18 trong sổ sự cố, unit test `syncSavingsGoalHistoryToTxs`, dọn Roadmap.
- ✅ [TODO-1] Đã xong v2.10.1: logic tìm kiếm ở `app/src/search.ts`, test `search.test.ts` (T-29).
- ✅ **[S4a] Google Drive:** v2.11.0; PO đã thử đăng nhập Google + sao lưu/khôi phục trên máy thật – OK (2026-11-16, T-30).
- **[UI] Cải tiến giao diện:** kế hoạch `11-UI-PLAN.md`. U1 + U2 xong v2.13.0 (đã lên `main`); U4 (v2.14.0) + U5 (v2.15.0) xong, đã lên `main` (nhật ký `SESSIONS_LOG.md` mục 2026-11-16-03). U3 xong v2.16.0, đã lên `main` (nhật ký `SESSIONS_LOG.md` mục 2026-11-16-04). Kế hoạch giao diện U1–U5 hoàn tất. Gợi ý tiếp: S4a (PO thử Google Drive thật, T-30), TODO-2 (PO xác minh trên máy thật), S4b. Lưu ý: skill viết tiếng Anh nhưng luôn trả lời PO bằng tiếng Việt. Skill `ui-ux-pro-max`, `ponytail` lấy từ kit (setup script môi trường cloud chép vào mỗi phiên).
- **[v2.17.0] Nhập nhanh + Smart Insights theo số liệu thật:** PO nói "merge" (2026-11-16) → đã lên `main` (nhật ký `SESSIONS_LOG.md` mục 2026-11-16-06, FR-54/FR-55, T-38/T-39). PO đã thử trên máy thật – OK (2026-11-16, T-38/T-39).
- **[v2.18.0] Số tiền hay nhập + thẻ gộp Tổng quan + giờ ghi giao dịch:** PO nói "merge" (2026-11-16) → đã lên `main` (nhật ký `SESSIONS_LOG.md` mục 2026-11-16-06, ý 13–19, FR-56/FR-57, T-40/T-41). Chờ PO thử trên máy thật.
- **[S4b – TẠM DỪNG]** PO quyết định giữ Firebase (2026-11-16). Nhánh `claude/s4b-drive-sync` giữ làm dự phòng (S4b-1 + S4b-2 xong, chưa merge; nếu làm tiếp: rebase lên `main`, đổi version sau v2.17.0, đổi tên nhật ký `2026-11-16-05.md` nếu trùng).
- ✅ **[TODO-2]** PO đã xác minh trên máy thật – OK (2026-11-16, T-26).
- ✅ **[TODO-3]** PO xác nhận bản live v2.16.0 trên Vercel OK (2026-11-16). Từ v2.16.1 có CI GitHub Actions chặn build lỗi trước khi lên `main`.
- ✅ CI tự động (v2.16.1): `.github/workflows/ci.yml` chạy test/build/lint mỗi lần push/PR – xem tab Actions trên GitHub; badge CI trong README.
- **[UI] PO không duyệt làm lại giao diện (23/12/2026):** bỏ cả hai hướng A/B, giữ giao diện hiện tại (trừ trang Báo cáo, PO duyệt làm mới 25/12); chỉ làm các thay đổi nhỏ do PO đề xuất. Không tự đề xuất lại kế hoạch lớn.
- **[v2.19.0] Lịch chi tiêu, nhắc sao lưu Drive đa thiết bị, lỗi hiển thị:** đã merge 25/12, chờ PO thử hai thiết bị thật (T-43…T-45). Trang Báo cáo mới: PO duyệt bản dựng 25/12, yêu cầu lịch trên "Tiền đi đâu?" và pha nét riêng.
- **[v2.20.0] "Còn tiêu được":** PO chốt 25/12 thay cho "Tổng số dư chỉ đến hôm nay" (sợ cảm giác dư dả khi còn nợ thẻ); trả góp chỉ trừ kỳ tới. `computeTotalBalance` vẫn dùng ở ô chọn ví ("Tổng cộng"). v2.20.1 trừ cả tiền đã dành cho mục tiêu tiết kiệm (PO chốt). Chờ PO đối chiếu số thật.
- **[v2.24.0] Ẩn khoản cân đối số dư khỏi danh sách (FR-67):** đã lên `main` (PR #16).
- **[v2.24.1] Nút trả thẻ chỉ điền phần đến hạn (FR-66):** đã lên `main` (PR #17).
- ✅ **[v2.25.1] Dải trắng dưới đáy trên Samsung Internet (FR-70):** PO báo 25/12; đã lên `main` (PR #19), PO xác nhận hết trắng trên S25 Ultra (25/12). Đừng bỏ `<meta name="color-scheme">`.
- **[v2.25.0] Mọi hộp thoại theo kiểu mới (FR-68):** đã lên `main` (PR #18).
- ✅ **[v2.25.0] Cảm giác chạm (FR-69):** bàn phím số, rung nhẹ, phản hồi khi chạm đã lên `main` (PR #18), PO thử S25 Ultra – OK (25/12).
- **[Xong, không phải lỗi app] Màu trên Android:** PO xác nhận 25/12: app được cài từ Samsung Internet (S25 Ultra), chế độ tối của trình duyệt này ép tối trang. Không cần sửa màu.
- **[v2.23.0] Hộp thoại theo kiểu mới:** PO duyệt bản dựng 25/12, đã lên `main` (PR #15), kèm thẻ quá hạn FR-66.
- **[v2.22.0] Sổ, Ví, Ngân sách theo kiểu mới:** PO giao "làm tiếp các giao diện cho hoàn thiện rồi merge" 25/12. Cả 5 trang chính đã cùng kiểu; dòng danh sách dùng chung ở `components/ListRows.tsx`. Các hộp thoại (thêm giao dịch, sửa ví, chi tiết thẻ…) chưa làm lại.
- **[v2.21.0] Tổng quan, Smart Insights, Cài đặt theo kiểu mới:** PO nói "merge" 25/12 (PR #13). Bản sao trên máy chỉ giữ 14 ngày, luôn còn 5 bản (PO duyệt). Chờ PO thử sao lưu/khôi phục Google Drive thật. Bản xem thử theo nhánh tự nạp dữ liệu mẫu, chặn tài khoản thật (`previewDemo.ts`).
- **[Theo dõi] Lệch số dư ví (29/12):** PO dừng tra soát, theo dõi trong tháng 1/2027. Lần chỉnh 29/12 có thể đã dính lỗi khoản ghi trước, chưa kiểm chứng.
- **[v2.26.0] Bốn lỗ hổng số dư (FR-71, INC-20):** PO duyệt sửa cả 4 ngày 01/01/2027; PR #23, chờ PO nói "merge" và thử hai máy thật.
- Backlog: đính kèm ảnh hoá đơn, đa tiền tệ, khoá PIN/WebAuthn.

## 7. Cách làm việc với PO
PO (duyle) giao tiếp tiếng Việt; trả lời tiếng Việt, ngắn gọn; hoàn tất mỗi yêu cầu theo quy trình mục 4.

## 8. Quy tắc làm việc mới (từ 2026-11-16, tiếp quản bởi Claude Opus trên Claude Code cloud)
1. **Vai trò:** theo `.claude/WORKFLOW.md` mục "Choosing the right model for the job": Opus lập kế hoạch, viết phiếu giao việc, review mọi diff; mặc định Sonnet viết code có test, Haiku khảo sát khi phải đọc hơn 5 file. Riêng logic tiền, đồng bộ/sao lưu, schema: Opus tự làm hoặc review từng dòng.
2. **Ngân sách phiên (từ WORKFLOW 1.15):** bàn giao theo ranh giới việc: xong lát mà ngữ cảnh ≥ 250k thì bàn giao; đang dở mà chạm 350–400k thì để auto-compact chạy rồi làm xong mới bàn giao; không để quá 500k. Điều cần nhớ ghi vào sổ tay `docs/NOW.md` (hook in lại sau compact).
3. **Bàn giao cuối phiên:** thêm mục `## YYYY-MM-DD-NN – chủ đề` lên đầu `docs/SESSIONS_LOG.md` (ý đánh số, cập nhật Mục Lục), mục 2 & 6 của file này; tài liệu dài chia mục `§n` để phiên sau chỉ đọc đúng mục cần.
4. **Nhánh & deploy:** theo `.claude/WORKFLOW.md` (từ 2026-11-19): làm trên nhánh `claude/*`, xong việc tạo PR vào `main`; PO nói "merge" thì AI tự merge PR. Vercel tự triển khai `main` (Triển khai kiểu A).
6. **Ảnh chụp & ngôn ngữ (PO chốt 2026-11-16):** chỉ chụp/xem ảnh khi cần để sửa chính xác; gửi PO 1–3 ảnh, không gửi bộ đầy đủ. Luôn trả lời PO bằng tiếng Việt, kể cả khi skill viết tiếng Anh. Xưng "tôi", gọi PO là "bạn".
5. **Kế hoạch hiện hành:** `09-REVIEW-AND-PLAN-2026-11.md` (§5 lát S1…S5). S1/S2/S3/S5 xong; còn S4 (chờ Client ID) và GĐ2 khoá két cũ (09 §6.3).
7. **Bàn giao (PO chốt 2026-11-19, cập nhật theo WORKFLOW 1.15 ngày 08/12/2026):** theo `.claude/workflow/handoff.md` (mốc ở §8.2) → commit/push, ghi mục mới vào `docs/SESSIONS_LOG.md` kèm dòng `Đo:` (chạy `python3 .claude/kit_metrics.py session --project MoneySave --out docs/metrics/sessions.csv`) và `Giao việc: Sonnet N, Haiku M`, chuyển phần còn giá trị của `docs/NOW.md` vào nhật ký rồi xoá trắng, tạo PR (tiêu đề bắt đầu `feat:`/`fix:`/`docs:`), gửi PO đoạn lời nhắn ngắn để PO mở phiên mới. AI chỉ tự tạo phiên mới (`create_session`) khi phiên đã xong và PR đã merge. Việc đã thống nhất thì làm luôn; chỉ hỏi khi mơ hồ hoặc đụng tiền, đồng bộ/sao lưu, schema, bảo mật, đổi diện mạo lớn.
8. **Mở phiên mới & đặt tên:** PO tự mở phiên trong app (kho MoneySave-Project, môi trường "MoneySave" nếu đã có) (chỉ chọn repo này, không gắn thêm repo kit) rồi dán lời nhắn bàn giao, hoặc gõ "tiếp nhận" (AI làm theo mục "Receiving" của `.claude/workflow/handoff.md`). Không dùng `/init`. Tên phiên: `MoneySave · Opus NN · <chủ đề>` (23/12/2026 đã đổi tên lại phiên 01–08 theo mẫu này; phiên kế tiếp là Opus 10); xong đổi thành `✅ Xong — <tên cũ>`.
