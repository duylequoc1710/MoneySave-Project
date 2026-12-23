@.claude/WORKFLOW.md

# MoneySave

Ứng dụng quản lý tài chính cá nhân, local-first (React 19 + Vite + Dexie). Mã nguồn nằm trong `app/`, tài liệu trong `docs/` (bắt đầu từ `docs/00-INDEX.md`). **Trước khi làm việc: đọc `docs/08-HANDOVER.md` (§2 trạng thái, §5 cảnh báo, §8 quy tắc) và mục mới nhất (đầu file) của `docs/SESSIONS_LOG.md`.**

Quy tắc làm việc chung (xưng hô, ngôn ngữ, cách hỏi, nhánh/PR/merge, bàn giao, đặt tên phiên, Opus/Sonnet) nằm trong `.claude/WORKFLOW.md` và `.claude/workflow/` (hướng dẫn đọc khi gặp việc) – không sửa các file đó trong dự án; kit tự đẩy bản mới bằng PR. File này chỉ ghi phần riêng của MoneySave và các chỗ khác quy tắc chung.

## Triển khai

**Kiểu A** (xem `.claude/workflow/project-setup.md`): webapp trên Vercel (https://moneysavedl.vercel.app), dữ liệu trên Firebase (và IndexedDB trên máy người dùng). Vercel theo dõi `main` và tự triển khai khi merge – sau khi merge chỉ báo "bản mới sẽ lên trong vài phút". Không có GitHub Pages (đã bỏ).

## Nơi làm việc

**Mac + cloud** (xem `.claude/workflow/mac-cloud.md`): code và test chạy được trên Linux nên làm chủ yếu trên cloud; bàn giao qua nhánh trên GitHub. Thư mục trên Mac (`/Users/duyle/Sources/MoneySave-Project`) chỉ là bản sao, không tự cập nhật.

- **Việc chỉ làm trên Mac/máy thật:** thao tác dữ liệu thật trong trình duyệt (nhập/khôi phục sao lưu, xem IndexedDB), file `app/.env.local`.
- **Cố ý không lên git:** `.env*` (tạo lại từ `app/.env.example`), `node_modules` (`npm ci`).
- **Môi trường cloud `Claudekit`:** chỉ gắn repo này (gắn thêm repo thì hook và cổng hỏi trước lệnh cài không chạy). Ô Setup script gọi `.claude/cloud-setup.sh`, cài `ponytail`, `ui-ux-pro-max` đúng bản kit đã thẩm định; kết quả ở `~/.claude/kit-setup`.
- **MCP cần dùng:** không dùng MCP riêng.

## Lệnh thường dùng (chạy trong `app/`)

- Container mới: `npm ci` trước
- `npm run dev`: chạy môi trường phát triển
- `npm run build`: kiểm tra kiểu TypeScript rồi build
- `npm test`: chạy test (`node --test src/*.test.ts`)
- `npm run lint`: lint bằng oxlint

## Quy tắc riêng của dự án

- **Dữ liệu của chủ dự án là dữ liệu thật – tuyệt đối không làm mất.** Không tự xoá IndexedDB; hạn chế đổi schema Dexie chính (nếu đổi: tăng version, cập nhật `docs/03-DATA-MODEL.md`, kiểm tra `exportAll` / `importAll` / `syncNowSmart`).
- **Luôn hỏi PO trước khi làm** việc đụng: dữ liệu tiền, đồng bộ/sao lưu, schema, bảo mật, đổi diện mạo lớn.
- Mỗi thay đổi: `npm test && npm run build && npm run lint` phải xanh trước khi push; cập nhật CHANGELOG, badge README, `docs/01-SRS.md`, `docs/05-TEST-PLAN.md`, nhật ký phiên; sự cố → `docs/07-INCIDENT-LOGS-AND-CASE-STUDIES.md`.
- UI: dùng bàn phím số in-app, `InAppSelectModal`, `AppDialog`; không dùng `alert/confirm/prompt`, `<select>`, `autoFocus`; modal dùng `createPortal` + `.sheetbg` (xem 08-HANDOVER §5).
- Ngày lưu `YYYY-MM-DD`, hiển thị `dd/MM/yyyy` qua `fmtDmy`; không `new Date('YYYY-MM-DD')` để hiển thị.
- Trả lời tiếng Việt kể cả khi skill viết/yêu cầu tiếng Anh (vd. báo cáo `/ponytail-review`).
- Ảnh chụp màn hình: chỉ chụp/xem khi cần làm rõ để sửa chính xác (tốn token); gửi PO tối đa 1–3 ảnh của thay đổi rõ nhất.

## Khác với quy tắc chung (PO chốt 2026-11-19)

- **Bàn giao ghi thêm** `docs/08-HANDOVER.md` §2/§6 (trạng thái tổng của app), ngoài mục mới trong `docs/SESSIONS_LOG.md`.
- **Không dùng graphify** (code nhỏ, không cần).
- **Giao việc:** theo WORKFLOW; riêng logic tiền, đồng bộ/sao lưu, schema thì Opus tự làm hoặc review từng dòng.
- **PO tự mở phiên mới:** dán lời nhắn bàn giao (hoặc gõ "tiếp nhận"); AI nhận theo mục "Receiving" của `.claude/workflow/handoff.md`. Không dùng `/init` (tạo lại `CLAUDE.md`).

## Skill trong dự án

- Thay đổi code: áp dụng `ponytail` – chọn giải pháp nhỏ nhất và tái sử dụng code có sẵn trong `app/src/` (nhưng không bao giờ cắt bớt kiểm tra an toàn dữ liệu).
- Việc giao diện (trang, component, màu, font, biểu đồ): dùng `ui-ux-pro-max` trước khi viết code; quy tắc UI ở trên được ưu tiên.
- Trước khi đề xuất merge: chạy `/ponytail-review` trên nhánh hiện tại.

## Bảo mật

- Không commit API key/secret, `.env*`, file sao lưu JSON/CSV hay dữ liệu tài chính cá nhân. Dùng `app/.env.example` làm mẫu.
- Ngoại lệ có chủ đích: cấu hình Firebase web (`app/src/firebaseConfig.ts`) và Google OAuth **Client ID** (`app/src/googleDrive.ts`) là thông tin công khai, được phép nằm trong code. Không bao giờ commit **Client secret**.
- `.claude/settings.json` (nếu có): chỉ cấu hình dùng chung – không token, key hay đường dẫn máy cá nhân (cấu hình riêng ở `.claude/settings.local.json`, đã gitignore).
