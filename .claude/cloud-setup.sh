#!/bin/bash
# Dựng môi trường cloud của dự án. File này của dự án: sửa được, kit không ghi đè.
# Chạy từ thư mục gốc repo, trước khi Claude khởi động. Lỗi ở đây không được làm phiên hỏng.

# 1. Phần riêng của dự án (cơ sở dữ liệu, thư viện...): thêm ở đây.

# 2. Công cụ của kit, đúng bản đã thẩm định. Chỉ ghi món dự án dùng.
bash .claude/kit-cloud.sh ponytail ui-ux-pro-max
