# Mục lục tài liệu MoneySave

| File | Nội dung |
|---|---|
| ../README.md | **Trang giới thiệu tổng quan dự án (GitHub Landing Page)**, kiến trúc, tính năng & hướng dẫn chạy nhanh |
| ../CHANGELOG.md | **Nhật ký phát hành phiên bản (`v1.0.0` → `v2.8.0`)** theo chuẩn Keep a Changelog |
| 01-SRS.md | Đặc tả yêu cầu (chức năng, phi chức năng, user stories, tiêu chí nghiệm thu) |
| 02-ARCHITECTURE.md | Kiến trúc, công nghệ, luồng dữ liệu, bảo mật |
| 03-DATA-MODEL.md | Các bảng dữ liệu, quy tắc tính số dư |
| 04-USER-GUIDE.md | Cài lên iPhone/Android/Mac, cách dùng, sao lưu |
| 05-TEST-PLAN.md | Kịch bản & kết quả kiểm thử |
| 06-ROADMAP.md | Trạng thái tính năng, kế hoạch đồng bộ realtime, deploy |
| 08-HANDOVER.md | **Tài liệu bàn giao cho AI/kỹ sư tiếp nhận (ĐỌC ĐẦU TIÊN)**: trạng thái, cấu trúc, quy trình, lưu ý |
| 09-REVIEW-AND-PLAN-2026-11.md | **Review độc lập 2026-11 + kế hoạch lát S1…S5 + nghiên cứu sao lưu điện thoại/Google Drive** (chia mục §n) |
| 11-UI-PLAN.md | **Kế hoạch cải tiến giao diện (skill ui-ux-pro-max): hiện trạng đo được + lát U1…U5** |
| 12-UI-PLAN-2.md | **Kế hoạch làm lại giao diện đợt 2 (chờ PO chọn hướng A/B), bản vẽ ở `mockups/`** |
| 10-S4-GOOGLE-DRIVE-SETUP.md | **S4: hướng dẫn PO tạo OAuth Client ID (Google Drive, quyền `drive.file`)** + ghi chú kỹ thuật |
| 07-INCIDENT-LOGS-AND-CASE-STUDIES.md | **Sổ tay sự cố kỹ thuật & Case studies (RCA, giải pháp, quy tắc phòng ngừa)** |
| PLAN-initial.md | Kế hoạch ban đầu (WHY, rủi ro, tiêu chí) |
| adr/ | Architecture Decision Records |
| SESSIONS_LOG.md | Nhật ký phiên làm việc (mỗi phiên một mục `## YYYY-MM-DD-NN`, mới nhất ở trên) |

**Quy ước:** mọi thay đổi tính năng phải cập nhật SRS + Roadmap; thay đổi cấu trúc dữ liệu phải cập nhật DATA-MODEL và tăng `version` của Dexie schema; mọi sự cố/lỗi kỹ thuật phát sinh và bài học kinh nghiệm phải ghi nhận đầy đủ vào file `07-INCIDENT-LOGS-AND-CASE-STUDIES.md` để kỹ sư sau tiếp nhận có thể tra cứu và phòng tránh lặp lại.

**Việc tồn đọng:** xem mục 6 của `08-HANDOVER.md` (TODO-1…3) trước khi bắt đầu việc mới.

**Quy trình deploy (bắt buộc):** App live tại https://moneysavedl.vercel.app, Vercel tự build & deploy mỗi khi push lên nhánh `main` của GitHub. Sau khi hoàn tất mỗi yêu cầu: chạy `cd app && npm test && npm run build`, rồi `git add -A && git commit && git push origin main`, sau đó kiểm tra bản live đã có thay đổi.
