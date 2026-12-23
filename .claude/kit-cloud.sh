#!/bin/bash
# File của kit, kit tự cập nhật: không sửa trong dự án. Gọi từ .claude/cloud-setup.sh:
#   bash .claude/kit-cloud.sh ponytail ui-ux-pro-max graphify   (chỉ ghi món dự án dùng)
# Cài từ nguồn gốc, ĐÚNG commit kit đã thẩm định; tải về sai commit thì không cài.
# Không bao giờ làm phiên cloud hỏng: món nào lỗi thì bỏ qua và ghi vào ~/.claude/kit-setup.
KET_QUA="$HOME/.claude/kit-setup"
mkdir -p "$HOME/.claude"
echo "kit-cloud $(date -u +%FT%TZ)" > "$KET_QUA"

ghi() { echo "$1" | tee -a "$KET_QUA"; }

cai_dung_commit() { # <repo> <commit> <tên marketplace> <plugin>
  if ! claude plugin marketplace add "$1#$2"; then ghi "LỖI $4: không tải được đúng commit, không cài"; return; fi
  if [ "$(git -C "$HOME/.claude/plugins/marketplaces/$3" rev-parse HEAD 2>/dev/null)" != "$2" ]; then
    claude plugin marketplace remove "$3"
    ghi "LỖI $4: sai commit, không cài"
  elif claude plugin install "$4@$3" --scope user; then
    ghi "ĐẠT $4 ${2:0:7}"
  else
    ghi "LỖI $4: lệnh cài không chạy được"
  fi
}

for mon in "$@"; do
  case "$mon" in
    # Hai commit dưới do scripts/sync_upstream.py của kit cập nhật.
    ponytail) cai_dung_commit DietrichGebert/ponytail c01848810e995f356b91dfcf5d1d24fa8c5dda67 ponytail ponytail ;;
    ui-ux-pro-max) cai_dung_commit nextlevelbuilder/ui-ux-pro-max-skill 220148514edcea428b28176f25f9b5e47c702db2 ui-ux-pro-max-skill ui-ux-pro-max ;;
    graphify) if uv tool install graphifyy==0.9.100; then ghi "ĐẠT graphify 0.9.100"; else ghi "LỖI graphify"; fi ;;
    *) ghi "LỖI $mon: kit không có món này" ;;
  esac
done
exit 0
