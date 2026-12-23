# Góp ý cho kit
<!-- Mỗi mục 2–4 dòng: ngày · hiện tượng (có số) · nguyên nhân đoán · đề xuất cho kit. Đã chuyển vào kit thì thêm "→ kit L..". Không nạp bằng @. -->

## 2026-12-08 · skill ui-ux-pro-max chép từ kit → kit 2.3 (cài dạng plugin, không chép)
- Hiện tượng: setup script chép skill vào `~/.claude/skills/`, nhưng `SKILL.md` của ui-ux-pro-max gọi `python "${CLAUDE_PLUGIN_ROOT}/.claude/skills/ui-ux-pro-max/scripts/search.py"`; ngoài plugin biến này rỗng nên đường dẫn sai (script tự chạy được nếu gọi `python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py`).
- Đề xuất cho kit: setup script sửa đường dẫn sau khi chép (`sed` thay `${CLAUDE_PLUGIN_ROOT}/.claude/skills` bằng `/root/.claude/skills`), hoặc ghi chú trong WORKFLOW.

## 2026-12-08 · kit_metrics.py không tìm thấy transcript trên cloud → kit B32
- Hiện tượng: `kit_metrics.py session` tìm trong `~/.claude/projects/-home-user-MoneySave-Project` nhưng phiên cloud mở ở `/home/user` nên transcript nằm ở `~/.claude/projects/-home-user/`; phải truyền `--transcript`. Phiên kéo dài nhiều ngày nên `tong_thoi_gian_phut` = 21775 (thời gian làm thật 13 phút).
- Đề xuất cho kit: khi không thấy thư mục theo cwd thì lấy file `.jsonl` mới nhất trong `~/.claude/projects/*/`.

## 2026-12-08 · phiên mới thiếu skill dù setup script đúng → kit 2.4 (không cần gắn repo kit)
- Hiện tượng: phiên mở trên môi trường "Claudekit" chỉ với repo MoneySave → không có thư mục kit, setup script bỏ qua bước chép skill; thiếu ponytail/ui-ux-pro-max. Phải `add_repo` kit và chép tay.
- Đề xuất cho kit: WORKFLOW nhắc rõ "mở phiên phải chọn cả repo kit"; phiên thiếu skill thì tự `add_repo` kit (chỉ đọc) rồi chạy lại đoạn chép skill.
