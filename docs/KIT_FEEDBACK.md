# Góp ý cho kit
<!-- Mỗi mục 2–4 dòng: ngày · hiện tượng (có số) · nguyên nhân đoán · đề xuất cho kit. Đã chuyển vào kit thì thêm "→ kit L..". Không nạp bằng @. -->

## 2026-12-08 · skill ui-ux-pro-max chép từ kit
- Hiện tượng: setup script chép skill vào `~/.claude/skills/`, nhưng `SKILL.md` của ui-ux-pro-max gọi `python "${CLAUDE_PLUGIN_ROOT}/.claude/skills/ui-ux-pro-max/scripts/search.py"`; ngoài plugin biến này rỗng nên đường dẫn sai (script tự chạy được nếu gọi `python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py`).
- Đề xuất cho kit: setup script sửa đường dẫn sau khi chép (`sed` thay `${CLAUDE_PLUGIN_ROOT}/.claude/skills` bằng `/root/.claude/skills`), hoặc ghi chú trong WORKFLOW.
