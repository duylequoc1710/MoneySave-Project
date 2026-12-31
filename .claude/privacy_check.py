#!/usr/bin/env python3
"""Soi thông tin riêng trước khi nó lên GitHub. Chỉ đọc và báo, không sửa gì.

  privacy_check.py [thư mục]            soi phần chưa đẩy: commit mới, file đang sửa, file mới
  privacy_check.py [thư mục] --all      soi mọi file và toàn bộ lịch sử (trước khi mở công khai)
      --names A,B                       thêm tên riêng phải tìm (dự án, khách hàng, công ty)
      --kit                             chạy từ kit: tự lấy tên các dự án khác trong projects.json
  privacy_check.py --hook               chạy trong hook PreToolUse: có thứ phải xem thì chặn lệnh đẩy

Thứ được phép công khai: ghi mỗi dòng một chuỗi vào .claude/privacy-allow.txt (file này cũng công khai).
Không thấy được: chữ và vị trí trong ảnh, nội dung PR và issue đã có trên GitHub.
Mã thoát: 0 sạch, 1 có thứ phải xem (hook: 2 là chặn), 3 không soi được.
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path

RULES = {
    "khóa hoặc mật khẩu": re.compile(
        r"-----BEGIN [A-Z ]*PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_\w{30,}"
        r"|\bsk-[A-Za-z0-9_-]{24,}|\bAIza[\w-]{35}|\bxox[abprs]-[\w-]{10,}"),
    "đường dẫn máy": re.compile(r"/Users/(?!Shared\b|you\b|me\b|name\b|user(?:name)?\b)[A-Za-z][\w.-]*|C:\\+Users\\+[A-Za-z][\w.-]*"),
    "email": re.compile(
        r"(?<![\w./+-])[\w.+-]+@(?!(?:[\w-]+\.)*(?:example|test|invalid|localhost)\b)(?!users\.noreply\.)(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}\b"),
}
NOT_EMAIL = re.compile(r"^(git|noreply|no-reply|name|ten|email|user|you)@|\.(png|jpe?g|svg|webp|gif|js|css|git)$", re.I)
LOCKFILE = re.compile(r"(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock)\b")  # email tác giả thư viện
OK_AUTHOR = re.compile(r"noreply|\[bot\]", re.I)


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], check=True, capture_output=True).stdout.decode("utf-8", "replace")


def hide(value):
    return value if len(value) < 5 else value[:4] + "***"


class Scan:
    def __init__(self, root, names=()):
        self.root, self.found = root, {}
        allow = root / ".claude/privacy-allow.txt"
        self.allow = [x.strip() for x in allow.read_text().splitlines() if x.strip() and not x.startswith("#")] if allow.is_file() else []
        self.rules = dict(RULES)
        if names:
            self.rules["tên riêng"] = re.compile(r"(?<![A-Za-z0-9])(?:" + "|".join(map(re.escape, names)) + r")(?![A-Za-z0-9])")

    def add(self, kind, value, where):
        if not any(a in value for a in self.allow):
            shown = value if kind == "tên riêng" else hide(value)
            self.found.setdefault((kind, value), [shown, where, 0])[2] += 1

    def text(self, text, where):
        for kind, rule in self.rules.items():
            for m in rule.finditer(text):
                if kind != "email" or not (NOT_EMAIL.search(m[0]) or LOCKFILE.search(where)):
                    self.add(kind, m[0], where)

    def author(self, email, where):
        if not OK_AUTHOR.search(email):
            self.add("email người commit", email, where)

    def commits(self, *which):
        """Người commit, lời ghi và mọi dòng từng được thêm, kể cả dòng đã xóa ở commit sau."""
        log = git(self.root, "log", "--format=%x00%h%x01%ae%x01%ce%x01%B%x01", "--cc", "--root", "-U0", "--no-color", "--no-ext-diff", *which)
        for block in log.split("\0")[1:]:
            sha, author, committer, message, diff = block.split("\1", 4)
            self.author(author, f"commit {sha}")
            self.author(committer, f"commit {sha}")
            self.text(message, f"lời ghi commit {sha}")
            self.diff(diff, f" (commit {sha})")

    def diff(self, diff, suffix):
        path = "?"
        for line in diff.splitlines():
            if line.startswith("+++ "):
                path = line[4:].removeprefix("b/")
                self.text(path, f"tên file{suffix}")
            elif line.startswith(("+", " +")):
                self.text(line, path + suffix)

    def files(self, listing):
        for rel in filter(None, listing.split("\0")):
            self.text(rel, "tên file")
            at = self.root / rel
            if at.is_file() and not at.is_symlink():
                data = at.read_bytes()
                if b"\0" not in data[:8000]:
                    self.text(data.decode("utf-8", "replace"), rel)

    def pending(self):
        has_commit = subprocess.run(["git", "-C", str(self.root), "rev-parse", "-q", "--verify", "HEAD"], capture_output=True).returncode == 0
        if has_commit:
            self.commits("HEAD", "--branches", "--not", "--remotes")
            self.diff(git(self.root, "diff", "HEAD", "-U0", "--no-color", "--no-ext-diff"), " (chưa commit)")
        else:
            self.files(git(self.root, "ls-files", "-z"))
        self.files(git(self.root, "ls-files", "-z", "--others", "--exclude-standard"))

    def everything(self):
        self.files(git(self.root, "ls-files", "-z"))
        self.commits("--all")

    def report(self):
        return "\n".join(f"- {kind}: {shown} ở {where}" + (f", {n} chỗ" if n > 1 else "")
                         for (kind, _), (shown, where, n) in sorted(self.found.items()))


def kit_names(root):
    """Tên các dự án khác, trừ dự án đã công khai."""
    here = Path(__file__).resolve().parent
    url = git(root, "remote", "get-url", "origin").strip().lower().removesuffix(".git")
    names = set(json.loads((here / "private_names.json").read_text()))
    for p in json.loads((here / "projects.json").read_text()):
        words = {p["name"], p["repo"].split("/")[1]}
        if url.endswith(p["repo"].lower()) or p["public"] == "live":
            names -= words
        else:
            names |= words
    return sorted(names, key=len, reverse=True)


def hook():
    event = json.load(sys.stdin)
    command = event.get("tool_input", {}).get("command", "")
    push = re.search(r"\bgit\b[^\n;&|]*\bpush\b", command)
    if not push and not re.search(r"\bgh\s", command):
        return 0
    where = Path(event.get("cwd") or os.getcwd())
    moved = re.search(r"\bgit\s+-C\s+[\"']?([^\s\"';&|]+)", push[0]) if push else None
    moved = moved or re.match(r"\s*cd\s+[\"']?([^\s\"';&|]+)", command)
    if moved:
        where = where / os.path.expanduser(moved[1])
    scan = Scan(Path(git(where, "rev-parse", "--show-toplevel").strip()))
    if push:
        scan.pending()
        if re.search(r"\bcommit\b", command):
            scan.author(re.search(r"<(.*?)>", git(scan.root, "var", "GIT_AUTHOR_IDENT"))[1], "git config user.email")
    else:
        scan.text(command, "nội dung gửi lên GitHub")
    if not scan.found:
        return 0
    print("STOPPED before reaching GitHub: this repo is or will be public, and GitHub keeps every pushed commit in the PR forever.\n"
          + scan.report() + "\nFix it in the commit that added it (amend or rebase the unpushed commits; a later commit does not remove it). "
          "Commit email: `git config user.email` with the owner's noreply address. A key that was already pushed must be revoked. "
          "Only if the owner agrees that it may be public: add it to .claude/privacy-allow.txt. See .claude/workflow/public.md.", file=sys.stderr)
    return 2


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path", nargs="?", default=".")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--names", default="")
    ap.add_argument("--kit", action="store_true")
    ap.add_argument("--hook", action="store_true")
    a = ap.parse_args()
    if a.hook:
        return hook()
    root = Path(git(a.path, "rev-parse", "--show-toplevel").strip())
    if a.all and git(root, "rev-parse", "--is-shallow-repository").strip() == "true":
        print("Bản clone thiếu lịch sử: chạy `git fetch --unshallow` trước.", file=sys.stderr)
        return 3
    scan = Scan(root, [n.strip() for n in a.names.split(",") if n.strip()] + (kit_names(root) if a.kit else []))
    scan.everything() if a.all else scan.pending()
    print(scan.report() or "Sạch: không thấy khóa, email, đường dẫn máy hay tên riêng.")
    return 1 if scan.found else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (subprocess.CalledProcessError, OSError, ValueError) as e:
        print(f"privacy_check: không soi được ({e})", file=sys.stderr)
        sys.exit(3)
