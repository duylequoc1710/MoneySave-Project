# 04 – Hướng Dẫn Sử Dụng Ứng Dụng MoneySave

Ứng dụng quản lý tài chính cá nhân hiện đại chuẩn MoneySave, hoạt động theo mô hình **Local-first / Offline-first** kết hợp **Đồng bộ Realtime tự động đa thiết bị qua Firebase** và **Mã hóa đầu cuối (E2EE AES-GCM 256-bit)**.

---

## 1. Cài đặt & Truy cập Ứng dụng

### 1.1. Chạy trên Máy tính (Mac / Windows / Linux)
```bash
cd app
npm run dev
```
Mở trình duyệt truy cập: `http://localhost:5173`. Có thể bấm vào biểu tượng cài đặt trên thanh địa chỉ của Chrome/Safari để cài ứng dụng trực tiếp vào máy.

### 1.2. Mở trên Điện thoại (iPhone / Android)
Truy cập đường link ứng dụng trên trình duyệt điện thoại (ví dụ: `https://money-save-project.vercel.app`):
* **Trên iPhone (Safari):** Bấm nút **Chia sẻ 📤** → chọn **Thêm vào MH chính (Add to Home Screen)**.
* **Trên Android (Chrome):** Bấm menu **⋮** → chọn **Cài đặt ứng dụng** (Install App).
* Sau khi cài đặt, biểu tượng **MoneySave** sẽ xuất hiện trên màn hình chính, mở lên toàn màn hình không có thanh địa chỉ trình duyệt, hoạt động mượt mà và lưu cache offline.

---

## 2. Hệ Thống Tài Khoản Cá Nhân & Gia Đình

* **Màn hình Chào mừng & Cổng Đăng Nhập:** Khi lần đầu truy cập ứng dụng trên web hoặc điện thoại, người dùng sẽ được đón chào bởi màn hình Đăng Ký / Đăng Nhập riêng biệt. Sau khi tạo tài khoản hoặc đăng nhập thành công, phiên làm việc được lưu vĩnh viễn và chuyển thẳng vào trang Tổng quan.
* **Độc lập và Riêng tư:** Mỗi tài khoản đăng nhập bằng Email cá nhân. Dữ liệu ví của mỗi người được lưu hoàn toàn riêng biệt theo mã định danh `User UID`.
* **Thành viên gia đình:** Người thân (vợ/chồng, con cái) có thể tự đăng ký tài khoản bằng email của họ trên điện thoại riêng để quản lý các ví cá nhân độc lập.
* **Mã hóa đầu cuối (E2EE):** Mật khẩu tài khoản được dùng để tự động tạo khóa mã hóa AES-256 ngầm dưới nền. Dữ liệu khi gửi lên máy chủ luôn là bản mã không thể giải mã nếu không có mật khẩu.
* **Giao diện Cài đặt tinh gọn & Thân thiện:** Toàn bộ cấu hình kỹ thuật phức tạp (URL Realtime DB, Sync ID, API Key, hướng dẫn Database Rules) được ẩn gọn trong mục *⚙️ Cấu hình máy chủ Firebase tùy chỉnh (Dành cho Developer)*. Người dùng chỉ cần đăng nhập Email là hệ thống tự động kết nối và đồng bộ. Chân trang Cài đặt ghi nhận thông tin Tác giả: **Duylequoc1710**.
* **Trải nghiệm Desktop (macOS Native Typography):** Hệ thống font chữ tối ưu theo chuẩn San Francisco của Apple (`-apple-system`, `SF Pro`), thanh điều hướng bên trái mở rộng 240px đi kèm huy hiệu hiển thị trực tiếp Email/UID của bạn ở chân menu.

---

## 3. Quản Lý Ví & Nguồn Tiền

Trong tab **Ví của tôi** (`Accounts`):
* **TÍNH VÀO TỔNG:** Các ví tiền mặt, tài khoản ngân hàng thông thường được tính vào tổng số dư tài sản trên trang Tổng quan.
* **KHÔNG TÍNH VÀO TỔNG:** Dành cho các quỹ tiết kiệm dài hạn, quỹ đầu tư chứng khoán, bất động sản... Khi bật công tắc này, số dư và các giao dịch của ví sẽ **hoàn toàn không được tính vào Tổng tài sản** hay các báo cáo chi tiêu thông thường.
* **LƯU TRỮ (ĐÓNG BĂNG):** Khi không còn sử dụng một ví, bạn có thể chuyển sang trạng thái Lưu trữ. Ứng dụng sẽ đóng băng ví này và tự động ngừng phát sinh các hóa đơn định kỳ gắn với ví đó.
* **Quỹ tín dụng (Thẻ tín dụng - Xài trước trả sau):**
  * Theo dõi hạn mức tín dụng, dư nợ hiện tại và hạn mức còn lại.
  * Tự động tính số ngày miễn lãi nếu quẹt thẻ hôm nay (`interestFreeDaysToday`).
  * Cảnh báo thời điểm vàng quẹt thẻ, cảnh báo sắp chốt sao kê và cảnh báo sắp đến hạn thanh toán.
  * Nút **Trả kỳ đã chốt** (hoặc **Tất toán** khi không còn nợ kỳ cũ) hỗ trợ chuyển tiền từ tài khoản ngân hàng sang thanh toán dư nợ thẻ.
* **Khoản cân đối số dư:** khoản thu/chi bật *Không tính vào báo cáo* vẫn làm đổi số dư nhưng không hiện trong danh sách; xem lại ở cuối Sổ giao dịch, mục *Không tính vào báo cáo*.
* **Chuyển tiền giữa các ví:** Hỗ trợ tùy chọn kèm phí chuyển khoản và công tắc *Không tính vào báo cáo*.
* **Điều chỉnh số dư:** Tự động tạo giao dịch cân bằng số dư thực tế với số dư trong sổ sách.

---

## 4. Hệ Thống Nhóm Cha & Nhóm Con (Category Hierarchy)

Tính năng phân cấp danh mục chi tiêu chuẩn phương pháp quản lý ngân sách 50/30/20:
* **Tạo nhóm cha đại diện:** Ví dụ tạo nhóm `🏡 Thiết Yếu 50%` hoặc `👤 Cá nhân 25%`.
* **Gán nhanh các nhóm con:** Khi tạo/sửa nhóm cha, màn hình hiển thị danh sách checklist các nhóm con để bạn tick chọn nhanh (ví dụ: gán `Ăn uống`, `Di chuyển`, `Hoá đơn`, `Nhà cửa` vào nhóm `Thiết Yếu 50%`).
* **Hiển thị trực quan:** Danh sách nhóm trong trang quản lý được thụt đầu dòng với đường nối nhánh rõ ràng.
* **Chọn nhóm khi ghi chép:** Khi thêm giao dịch mới, bộ chọn nhóm phân thành từng nhóm cha (`optgroup`) và các nhóm con tương ứng, cho phép chọn nhanh và chính xác.
* **Báo cáo giai đoạn:** thanh heo đất = phần tiền vào đã chi (xám) và còn giữ (xanh); vạch trên thanh nhóm = mức thường chi mỗi tháng.
* **Lịch chi tiêu:** Sổ giao dịch → *Lịch chi tiêu*: mỗi ngày hiện chênh lệch tiền vào − tiền ra; bấm một ngày để xem giao dịch.
* **Xem báo cáo:** Báo cáo giai đoạn và top chi tiêu tự động hiển thị theo định dạng `Nhóm cha › Nhóm con` (VD: `Thiết Yếu 50% › Ăn uống`).

---

## 5. Sổ Giao Dịch, Chi Tiết Giao Dịch & Báo Cáo Giai Đoạn Này

* **Màn hình Chi Tiết Giao Dịch (Chuẩn MoneySave):**
  * Khi bấm vào bất kỳ khoản chi tiêu/thu nhập/chuyển tiền nào, ứng dụng sẽ mở màn hình **Chi tiết giao dịch** riêng biệt thay vì bật ngay form sửa và bàn phím ảo.
  * Hiển thị trực quan: Icon nhóm, tên nhóm phân cấp, ghi chú, số tiền lớn nổi bật, ngày giao dịch tiếng Việt đầy đủ và ví thanh toán.
  * Thao tác nhanh tiện lợi:
    * **📄 Sao chép giao dịch:** Tự động tạo giao dịch mới với đầy đủ thông tin sao chép sẵn để bạn lưu nhanh.
    * **🗑️ Xóa giao dịch:** Xóa giao dịch an toàn có hộp thoại xác nhận.
    * **Nút "Sửa":** Nằm ở góc trên bên phải, chỉ khi bạn bấm vào nút này thì form chỉnh sửa mới mở ra.
* **Lọc thời gian linh hoạt (`📅`):** Lọc theo khoảng ngày cụ thể (Từ ngày - Đến ngày), Tháng/Năm, hoặc các mốc nhanh: *Hôm nay, Tuần này, Quý này, Năm nay, Tất cả thời gian*.
* **Bộ chọn Ví (`🌐 Tổng cộng ▾`):** Bấm để mở bảng chọn nhanh ví theo từng nhóm hoặc xem tổng hợp toàn bộ tài sản.
* **Xem báo cáo:**
  * **Thu nhập ròng:** Thể hiện tổng thu, tổng chi và mức thặng dư/thâm hụt.
  * **Báo cáo theo nhóm:** 2 biểu đồ Donut trực quan đặt cạnh nhau cho Khoản thu và Khoản chi.
  * **Chi tiết & Xu hướng:** Xem phân bổ tỷ lệ phần trăm theo từng nhóm hoặc biểu đồ cột xu hướng chi tiêu theo từng tuần trong tháng kèm đường so sánh trung bình 3 tháng trước.

---

## 6. Giao Dịch Định Kỳ & Quản Lý Dữ Liệu

* **Hóa đơn định kỳ (Recurring):** Tự động tạo hóa đơn tiền nhà, tiền mạng, tiền lương... hàng tháng mà không cần nhập lại.
* **Xuất file Excel (`.xls`):** Xuất báo cáo tài chính 2 Sheet chuẩn tiếng Việt (`Sổ Giao Dịch` và `Danh Sách Ví`).
* **Sao lưu & Khôi phục JSON:** Tải file sao lưu an toàn về máy và khôi phục lại bất kỳ lúc nào.
* **Giao diện Tối / Sáng (Dark / Light Theme):** Chuyển đổi trực tiếp trong mục Cài đặt.

---

## 7. Trải Nghiệm Web App Mobile & Đồng Bộ Ngày dd/MM/yyyy

* **Đồng bộ định dạng ngày tiếng Việt (`dd/MM/yyyy`):**
  * Trên toàn bộ ứng dụng (khi thêm/sửa giao dịch, lọc ngày, cài đặt ngân sách), ngày luôn được hiển thị thống nhất theo định dạng `dd/MM/yyyy` kèm thứ trong tuần tiếng Việt (ví dụ: `📅 17/10/2026 (Thứ Bảy)`).
  * Khắc phục hoàn toàn tình trạng iOS Safari hiển thị tiếng Anh dạng `"1 Aug 2026"` và Android Chrome hiển thị `"08/01/2026"`.
  * Khi chạm vào ô ngày, picker dạng cuộn bánh xe (wheel) hoặc lịch gốc của máy vẫn xuất hiện mượt mà để chọn ngày nhanh chóng.
* **Tối ưu thanh điều hướng cố định (Fixed Bottom Dock) trên iOS Safari:**
  * Thanh taskbar ở dưới màn hình điện thoại và nút nổi `+ Thêm giao dịch` được kích hoạt tăng tốc phần cứng GPU (`translate3d`), căn giữa tuyệt đối chống rung lắc, lún sâu hoặc xô lệch khi cuộn trang nhanh.
  * Vùng an toàn (`env(safe-area-inset-bottom)`) được đệm chuẩn xác, đảm bảo không bị cấn phím Home Bar của iPhone hay thanh công cụ trình duyệt.

---

## 8. Bàn Phím Số In-App Chuẩn MoneySave & Thanh Dock Tự Ẩn Thông Minh

* **Bàn phím số / Máy tính tích hợp (In-App Numeric Keypad):**
  * **Trải nghiệm liền mạch 1 khối chung:** Khi nhập hoặc sửa số tiền, ứng dụng sử dụng bàn phím số tích hợp ngay trong giao diện thay vì mở bàn phím ảo tách rời của hệ điều hành, giúp giao diện không bị giật lún hay co giật khung nhìn (viewport resize).
  * **Chế độ Sửa giao dịch không xâm lấn:** Khi mở một giao dịch đã có để sửa, bàn phím mặc định được thu gọn và không tự nhấp nháy con trỏ vào ô tiền. Chỉ khi người dùng chủ động chạm vào ô số tiền, bàn phím mới trượt lên.
  * **Đầy đủ tính năng tính toán:** Hỗ trợ nhập số nguyên, dấu chia cách thập phân (`.`), nút nhanh `000`, nút xoá ký tự `⌫`, phím reset `C`, các phép tính cộng/trừ/nhân/chia (`+`, `−`, `×`, `÷`) và phím xác nhận `XONG` 2 hàng màu xanh nổi bật.
  * **Định dạng dấu chia cách tức thì:** Số tiền tự động hiển thị với dấu phân cách hàng nghìn (`,`) và dấu thập phân (`.`) theo thời gian thực (ví dụ: `90,000` hoặc `1,500,000.50`).
  * **Gợi ý số tiền nhanh:** Băng chuyền chip gợi ý các mệnh giá tròn phổ biến (`50,000`, `100,000`, `200,000`, `500,000`) giúp nhập liệu chỉ với 1 chạm.
* **Thanh Dock & Nút Thêm giao dịch tự ẩn khi cuộn (Smart Scroll Hide):**
  * **Mở rộng không gian hiển thị dọc:** Khi bạn cuộn xuống (scroll down) để đọc các giao dịch hoặc xem báo cáo tài chính, thanh menu dưới đáy và nút tròn `+ Thêm giao dịch` sẽ trượt xuống ẩn đi mượt mà.
  * **Hiện lại ngay lập tức:** Chỉ cần cuộn nhẹ ngón tay lên (scroll up), toàn bộ thanh điều hướng và nút thêm giao dịch sẽ xuất hiện trở lại ngay lập tức.
  * **Chuẩn Touch Target & Haptic Feedback:** Kích thước nút bấm trên thanh dock đạt chuẩn tối thiểu 48px, phản hồi phóng/thu scale `:active` tức thì khi ngón tay vừa chạm vào màn hình và khóa phóng to ngoài ý muốn (`maximum-scale=1, user-scalable=no`).

## 9. Cập nhật 2026-10-26
* **Định dạng:** tháng `07/2026`, ngày `dd/MM/yyyy` trên toàn app (kể cả Ngân sách & Định kỳ).
* **Chi tiết thu nhập ròng:** ở Báo cáo, thẻ *Thu nhập ròng* → *Xem chi tiết*: xem thu/chi/ròng theo tuần (Thứ 2 → Chủ nhật), bấm một tuần để xem giao dịch theo ngày.
* **Bàn phím số:** chỉ hiện khi chạm vào ô *Số tiền*; chạm ra ngoài, cuộn form hoặc bấm *XONG* để ẩn.
* **Ngày cố định (định kỳ):** nhập thẳng số ngày 1–31 (không còn lỗi `020`).
* **Cập nhật app:** app tự kiểm tra và nạp bản mới khi mở hoặc quay lại; nếu vẫn thấy bản cũ, vuốt tắt rồi mở lại.

## 10. Thẻ tín dụng, đồng bộ & an toàn dữ liệu (2026-10-26)
* **Còn tiêu được (Tổng quan):** tiền trong ví sau khi trừ nợ thẻ, khoản chi ghi trước khoản định kỳ còn lại trong tháng và tiền đã dành cho mục tiêu tiết kiệm. Trả góp chỉ trừ kỳ tới. Bấm vào để xem từng khoản.
* **Thẻ tín dụng + "Không tính vào tổng":** dư nợ thẻ không tính vào số "Tổng cộng" ở Sổ giao dịch, nhưng vẫn được trừ khỏi "Còn tiêu được", và **chi tiêu bằng thẻ vẫn hiện trong báo cáo tổng và Sổ giao dịch**. Khi tất toán thẻ (Chuyển quỹ) khoản tiền mới rời khỏi ví thanh toán.
* **Chi trong kỳ sao kê:** tính từ sau ngày chốt kỳ trước đến ngày chốt kỳ tới, gồm cả giao dịch bạn đã ghi trước (ví dụ dồn về ngày 01 tháng sau).
* **Số dư đầu của thẻ:** để **0** nếu chưa nợ, **số âm** nếu đang nợ sẵn. Số dương làm Dư nợ luôn hiện 0 ₫ (app sẽ cảnh báo).
* **Đồng bộ:** khi đã đăng nhập, dữ liệu tự động mã hoá và đồng bộ; không còn nút bật/tắt hay cấu hình Firebase thủ công.
* **Hai máy cùng có thay đổi:** app hỏi giữ bản nào và liệt kê giao dịch sẽ mất. Bản không giữ nằm trong "Bản sao an toàn"; hãy nhập lại các khoản còn thiếu. Chọn "Để sau" thì máy này ngưng đồng bộ tới khi bấm "Đồng bộ ngay" trong Cài đặt.
* **An toàn dữ liệu:** Cài đặt → *Bản sao an toàn tự động* (mỗi ngày 1 bản + trước mọi thao tác ghi đè) và *Kiểm tra toàn vẹn dữ liệu*. Nên bấm **Sao lưu (JSON)** và cất file ở nơi khác (Google Drive/iCloud/máy tính).

## 11. Sao lưu, khôi phục & quyền riêng tư (v2.12.0 – 2026-11-16)
* **Cài đặt › Sao lưu & khôi phục** (theo thứ tự nên dùng):
  1. **☁️ Sao lưu lên Google Drive** – lần đầu cho phép Google (nếu hiện "Google hasn't verified this app": *Advanced → Go to moneysavedl.vercel.app → Continue*). File vào thư mục **MoneySave Backup** trên Drive của bạn, mỗi ngày 1 file `MoneySave-YYYY-MM-DD.json` (sao lưu lại trong ngày → ghi đè), giữ 30 bản. Quá 24 giờ chưa sao lưu, Tổng quan hiện nút "Sao lưu Drive" 1 chạm. **Ngắt kết nối** để thu hồi quyền (file trên Drive giữ nguyên).
     Dùng nhiều thiết bị cùng tài khoản: chỉ cần sao lưu trên một máy, máy khác không nhắc lại; dữ liệu không đổi thì không tạo thêm file.
  2. **🛟 Khôi phục từ Google Drive** – chọn bản theo ngày → xem trước → xác nhận.
  3. **💾 Sao lưu ra file / Khôi phục từ file** – 1 file `MoneySave-SaoLuu.json`; điện thoại: bảng chia sẻ → Lưu vào Tệp/Drive, chọn "Thay thế".
  4. **📊 Xuất báo cáo Excel**, **🔍 Kiểm tra toàn vẹn dữ liệu**.
* **Bản sao an toàn tự động:** hiện 3 bản mới nhất ("Xem thêm" để xem hết), tự xoay vòng 15 bản, không cần xoá tay.
* Đã bỏ: Xuất CSV, mục Dữ liệu kiểm thử (Nạp mẫu / Xoá sạch).
* **Quyền riêng tư:** dữ liệu nằm trên máy bạn; sao lưu nằm trong Drive/Tệp của bạn; đồng bộ được mã hoá trước khi lên Cloud. Chính sách: cuối trang Cài đặt hoặc `/privacy.html`.
