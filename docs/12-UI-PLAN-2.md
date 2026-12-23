# 12 – Kế hoạch làm lại giao diện, đợt 2 (2026-12-23)

> Trạng thái: **chờ PO chọn hướng A hoặc B**. Chưa đổi code app. Bản vẽ: `mockups/2026-12-giao-dien-moi.html` (mở bằng trình duyệt, có nút Tối/Sáng).
> Đo trên v2.18.1 bằng Playwright, dữ liệu mẫu, ngày giả lập 24/10/2026, màn 390px. Tiếp nối `11-UI-PLAN.md` (U1–U5 đã xong).

## §1. Dấu hiệu "nhìn như AI làm"
| # | Dấu hiệu | Số đo / chỗ thấy | Cách sửa |
|---|---|---|---|
| 1 | Mọi thứ nằm trong khung bo góc, khung lồng khung | 18–36 phần tử có viền mỗi trang; Sổ giao dịch mỗi ngày một khung | A: bỏ khung, dùng đường kẻ. B: mỗi mục một khung, không lồng |
| 2 | Bo góc tuỳ hứng | 9 cỡ trên trang Tổng quan | 3 cỡ: 8, 14, tròn |
| 3 | Cỡ chữ tuỳ hứng, chữ đậm khắp nơi | 14 cỡ trong code; 42–52 chỗ đậm 700 mỗi trang (Tổng quan, Sổ, Ví) | 6 cỡ: 12, 14, 16, 20, 28, 36; đậm tối đa 600 |
| 4 | Nhiều nút xanh ngang hàng | 4–5 nút trên Tổng quan | Tối đa 2: thêm giao dịch và việc gấp nhất |
| 5 | Emoji làm biểu tượng giao diện | khoảng 230 ký tự trong code (Mục tiêu tiết kiệm 50, Chi tiết thẻ 22) | Icon Lucide hoặc bỏ. Emoji nhóm/ví do người dùng chọn thì giữ |
| 6 | Emoji trong ô màu, thêm emoji ví nhỏ ở góc | mọi dòng giao dịch | Chỉ còn emoji nhóm, không ô màu |
| 7 | Nhãn viên thuốc khắp nơi | "Miễn lãi 42 ngày", "Tín dụng", "4 nhóm con" | Chuyển thành chữ phụ |
| 8 | Lặp thông tin | Smart Insights nhắc 11,769,669 ₫ ba lần | Một câu kết luận, một biểu đồ |
| 9 | Tiêu đề VIẾT HOA kèm icon; nút Viết Hoa Từng Chữ | Cài đặt, Ví, Đăng nhập | Viết thường kiểu câu |
| 10 | Tên tiếng Anh | "Smart Insights" | "Chi tiêu tháng này" |
| 11 | Thanh menu nổi và nút nổi che nội dung | nút che cột số tiền ở mọi trang | Thanh dưới liền mép, nút + ở giữa |

Skill `ui-ux-pro-max`: theo hướng Minimalism & Swiss, không emoji làm icon, cỡ chữ theo thang, biểu đồ có nhãn trực tiếp. **Không theo** gợi ý Glassmorphism, font Caveat/Quicksand và màu xanh dương (không hợp app tài chính này; đã loại ở 11 §2).

## §2. Lỗi thật tìm thấy khi rà
- **L1. Khoản định kỳ:** chữ bị ép 6–8 dòng; nhãn "Hàng tháng" đè lên nút "Chi ngay" tới 18px (màn 390) và 33px (màn 375).
- **L2. "Gần đây" hiện giao dịch tương lai trước:** `recentTxs` ở `pages/Overview.tsx` không lọc theo hôm nay.
- **L3. Tổng số dư tính cả giao dịch tương lai:** `computeTotalBalance` (`lib.ts`) cộng mọi giao dịch. Mẫu: Tổng quan 111,361,000 ₫, Sổ giao dịch "Số dư cuối" 114,011,000 ₫, lệch đúng 2,650,000 ₫ của hai khoản tháng 11. **Logic tiền: phải hỏi PO trước khi sửa.**
- **L4.** Tab "THÁNG TRƯỚC" xuống hai dòng; chữ "Save" vàng trong logo khó đọc trên nền sáng.

## §3. Hai hướng
- **A – Sổ cái (khuyến nghị):** không khung, cột ngày bên trái, đường kẻ mảnh; đỏ chỉ dùng cho cảnh báo, khoản chi màu chữ thường có dấu trừ, khoản thu xanh. Xem được nhiều dòng nhất. Khác hiện tại nhiều nhất.
- **B – Thẻ gọn:** giữ khung và màu đỏ cho khoản chi, chỉ dọn lại. Quen mắt hơn, ít dòng hơn A.
- Chung: nền đen, font hệ thống, dấu phẩy ngăn nghìn, xanh lá thương hiệu, khung nhắc sao lưu.

## §4. Các lát (mỗi lát một PR, app vẫn dùng được sau từng lát)
| Lát | Nội dung | Rủi ro |
|---|---|---|
| V0 | Sửa L1, L2, L4 (L3 chỉ khi PO đồng ý) | Thấp |
| V1 | Nền chung: cỡ chữ, bo góc, màu trong `index.css`; thanh dưới có nút + | Vừa, đụng mọi trang |
| V2 | Tổng quan | Vừa |
| V3 | Sổ giao dịch | Vừa |
| V4 | Ngân sách và khoản định kỳ (thêm màn chi tiết cho "Chi ngay", "Tạm dừng") | Vừa |
| V5 | Ví, thẻ tín dụng | Vừa |
| V6 | Các cửa sổ: thêm giao dịch, mục tiêu tiết kiệm, báo cáo, tìm kiếm | Vừa, nhiều emoji nhất |
| V7 | Cài đặt, đăng nhập, rà lại toàn app | Thấp |

Không lát nào đổi schema, đồng bộ hay sao lưu. Tính năng đang có không bị bỏ, chỉ đổi chỗ.

## §5. Xong là khi
- `npm test`, build, lint xanh; ở 375px và 390px không phần tử nào đè nhau.
- Mỗi trang: tối đa 3 cỡ bo góc, 6 cỡ chữ, 2 nút xanh đặc, 0 emoji giao diện. Đạt tương phản 4.5:1 ở cả Tối và Sáng, vùng chạm từ 44px.
- PO xem trên iPhone rồi mới "merge" từng lát.
