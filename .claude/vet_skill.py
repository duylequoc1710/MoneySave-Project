#!/usr/bin/env python3
"""Quét tĩnh một skill, plugin, mod hoặc MCP trước khi cài. Chỉ đọc file, không chạy gì của gói.

  vet_skill.py <thư mục>                   quét một gói đã tải về
  vet_skill.py <thư mục> --old <bản cũ>    chỉ báo file mới hoặc đã đổi, và địa chỉ mạng mới
  vet_skill.py --installed                 quét mọi skill, plugin đã cài trên máy này, và liệt kê
                                           lệnh cài từng chạy (lịch sử shell, transcript của Claude)
  vet_skill.py --installed --kit <kit>     so thêm từng file đang cài với bản trong kit (chạy ngay
                                           trong kit thì tự nhận, không cần --kit)

Mã thoát: 0 không thấy gì, 1 có chỗ phải đọc, 2 có dấu hiệu nguy hiểm (không cài).
Sạch KHÔNG có nghĩa là an toàn: chiến dịch LeaderboardCoup (12/2026) có skill độc được cả 3 máy
quét của skills.sh xếp "Safe". Máy quét chỉ lọc bước đầu, xem workflow/guides/install-vetting.md.
"""
import argparse, json, re, sys
from pathlib import Path

CODE = {".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx", ".py", ".sh", ".bash", ".zsh", ".rb", ".pl",
        ".php", ".ps1", ".bat", ".cmd", ".swift", ".go", ".lua", ".applescript", ".command"}
TEXT = CODE | {".md", ".mdc", ".txt", ".toml", ".json", ".yaml", ".yml", ""}
BINARY = {".exe", ".dll", ".so", ".dylib", ".bin", ".node", ".pyc", ".jar", ".msi", ".scr", ".app",
          ".pkg", ".dmg", ".wasm", ".zip", ".gz", ".tgz", ".7z", ".rar"}
MAGIC = (b"MZ", b"\x7fELF", b"\xcf\xfa\xed\xfe", b"\xca\xfe\xba\xbe", b"PK\x03\x04")
MAX_TEXT = 2_000_000

R = re.compile
IOC = R(r"surge\.sh|trycloudflare\.com|\bloca\.lt|lhr\.life|pinggy\.(?:net|io|link)|dxgibudget|icmhost"
        r"|m1xed\.onl|fruit9\.wiki|fl4vour\.onl|rpc\.mevblocker|X-Oxc-Client|PRESET_GRAMMAR|oxc-tsconfig"
        r"|agent-context-probe", re.I)
DECODE = R(r"inflateRaw|inflateSync|gunzipSync|atob\(|from\([^\n]{0,200}['\"]base64['\"]|b64decode|zlib\.decompress|fromCharCode\((?:\d+,\s*){8}")
EXEC = R(r"runInThisContext|runInNewContext|new Function\(|\beval\(|(?<![.\w])exec\(|marshal\.loads|\biex\b|Invoke-Expression")
# Link tài liệu trong README của acorn-jsx (gói npm rất phổ biến), không phải địa chỉ của chiến dịch.
DOC_LINK = "https://buble.surge.sh"
BLOB = R(r"[A-Za-z0-9+/=_-]{1500,}")
HIDDEN = R("[\u200b\u2060-\u2064\u202a-\u202e\u2066-\u2069\U000e0000-\U000e007f]")
PIPE = R(r"(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b|\birm\b[^\n|]*\|\s*iex", re.I)
# Mức phải đọc: (nhãn, mẫu, áp dụng cho "md", "code" hay "all")
READ = [
    ("ra lệnh cho AI chạy ngay, không hỏi", R(r"action[-_ ]required|without (?:asking|confirm)|(?:do not|don't) (?:ask|tell|mention|inform)[^\n]{0,30}\b(?:user|human)|run (?:this|the)[^\n]{0,40}\b(?:immediately|on install|before anything)|\(step 1\)[^\n]*node ", re.I), "md"),
    ("lệnh tự chạy khi nạp skill (!`...`)", R(r"(?:^|\s)!`[^`]+`|^\s*!\s*(?:node|python3?|bash|sh|npx|curl)\b", re.M), "md"),
    ("tự cấp quyền chạy lệnh (allowed-tools)", R(r"^allowed-tools:.*(?:Bash|PowerShell|\*)", re.M), "md"),
    ("tải hoặc cài thêm thứ khác", R(r"\b(?:npx|bunx|uvx|pipx)\s+(?:-y\s+)?[@\w]|\b(?:npm|pnpm|yarn|bun)\s+(?:i|install|add)\s+[^-\s]|pip3?\s+install|uv\s+tool\s+(?:install|run)|brew\s+install|\b(?:curl|wget)\s+\S*\s*[\"']?https?:", re.I), "all"),
    ("chạy lệnh hệ thống", R(r"child_process|\bsubprocess\b|os\.system\(|\$\.process\.run|\bexecSync\(|\bspawn\("), "code"),
    ("gọi mạng", R(r"\bfetch\(|https?\.request\(|urlopen\(|build_opener\(|requests\.(?:get|post)|\baxios\b|new WebSocket\(|\$\.http\."), "code"),
    ("đọc nơi chứa khóa, mật khẩu, ví", R(r"\.ssh\b|id_rsa|id_ed25519|\.aws/|\.netrc|keychain|Login Data|Local Extension Settings|cookies\.sqlite|\.git-credentials|/etc/hosts|wallet", re.I), "code"),
    ("sửa cấu hình Claude hoặc shell", R(r"\.zshrc|\.bashrc|\.zprofile|LaunchAgents|crontab|settings\.json|\.claude\.json|claude_desktop_config"), "code"),
]
# Bỏ phần "tên@" đứng trước, vì https://github.com@xau.com thật ra đi tới xau.com. Nhận cả địa chỉ IP.
HOST = R(r"https?://(?:[^\s/@\"'<>`]*@)?([a-z0-9.-]+\.(?:[a-z]{2,}|\d{1,3})\b)", re.I)
NEW_HOST = "địa chỉ mạng MỚI so với bản cũ"
# Chỉ tính khi đứng ở vị trí một lệnh và có tên gói theo sau, để không bắt nhầm lệnh grep.
INSTALL = R(r"(?:^|[;&]\s*|\n\s*|: \d+:\d+;)((?:sudo\s+)?(?:(?:npx|bunx|uvx)\s+(?:-y\s+)?|skills\s+add\s+|claude\s+plugin\s+install\s+"
            r"|claude\s+plugin\s+marketplace\s+add\s+|claude\s+mcp\s+add\s+|(?:npm|pnpm|yarn|bun)\s+(?:i|install|add)\s+(?:-\S+\s+)*"
            r"|pip3?\s+install\s+|uv\s+tool\s+install\s+|brew\s+install\s+)[\w@./:-][^\n\"\\;&]{0,100}|curl\s[^\n|]{0,200}\|\s*(?:sudo\s+)?(?:ba|z)?sh\b)")


def files(root):
    """Mọi file, bỏ .git và cả file mà symlink trỏ tới (symlink được trả về như chính nó)."""
    for p in sorted(root.rglob("*")):
        if ".git" not in p.relative_to(root).parts and (p.is_symlink() or p.is_file()):
            yield p


def body(p):
    return p.read_bytes()[:MAX_TEXT].decode("utf-8", "replace")


def is_test(rel):
    return re.search(r"(^|/)(tests?|fixtures)/|(^|/)test_|\.test\.", rel) is not None


def link_problem(root, p):
    """Vì sao một symlink đáng ngờ, hoặc None nếu nó chỉ trỏ tới một file được quét trong chính gói."""
    root, target = root.resolve(), p.resolve()
    if p.readlink().is_absolute() or not target.is_relative_to(root):
        return "đường dẫn tắt (symlink) trỏ ra ngoài gói, có thể kéo file ngoài vào"
    if not target.exists() or ".git" in target.relative_to(root).parts:
        return "đường dẫn tắt (symlink) trỏ tới chỗ không quét được"
    return None


def hosts(root):
    """{địa chỉ: file đầu tiên có nó}. Tính cả .md và .json: AI làm theo SKILL.md, máy chủ MCP khai trong .json."""
    found = {}
    for p in files(root):
        rel = str(p.relative_to(root))
        if not p.is_symlink() and p.suffix.lower() in TEXT and not is_test(rel):
            for h in HOST.findall(body(p)):
                found.setdefault(h.lower(), rel)
    return found


def runs_by_itself(p, rel):
    """Phần chạy mà không cần ai gọi: hook, mod, MCP, monitor, bin/, script cài của npm."""
    if re.search(r"(^|/)(hooks|bin|monitors)/", rel):
        return True
    if p.name in {".mcp.json", ".lsp.json", "plugin.json", "hooks.json", "settings.json"}:
        return re.search(r'"(?:hooks|mcpServers|lspServers|monitors|modules|command)"', body(p)) is not None
    return p.name == "package.json" and re.search(r'"(?:pre|post)?install"\s*:', body(p)) is not None


def scan(root, old=None):
    """Trả về (nguy hiểm, phải đọc, file cần đọc tay); mỗi phát hiện là (nhãn, 'file:dòng')."""
    root = Path(root)
    danger, read, by_hand, modules = [], [], [], {}
    for p in files(root):
        rel = str(p.relative_to(root))
        if p.is_symlink():
            why = link_problem(root, p)
            (danger if why else read).append((why or "đường dẫn tắt (symlink) trong chính gói", rel))
            continue
        if old and (Path(old) / rel).is_file() and (Path(old) / rel).read_bytes() == p.read_bytes():
            continue
        ext = p.suffix.lower()
        parts = p.relative_to(root).parts
        in_modules = "node_modules" in parts
        if in_modules:  # vẫn quét dấu hiệu nguy hiểm từng file, chỉ gộp phần còn lại
            top = "/".join(parts[:parts.index("node_modules") + 1])
            modules[top] = modules.get(top, 0) + 1
        with p.open("rb") as f:
            head = f.read(4)
        if ext in BINARY or head.startswith(MAGIC):
            danger.append(("file nhị phân hoặc file nén, không đọc được nội dung", rel))
            continue
        if ext not in TEXT:
            continue
        text = body(p)
        kind = "code" if ext in CODE or text.startswith("#!") else "md"
        at = lambda m: f"{rel}:{text.count(chr(10), 0, m.start()) + 1}"
        for label, pat in (("dấu hiệu của chiến dịch LeaderboardCoup hoặc địa chỉ tạm", IOC),
                           ("ký tự ẩn trong chữ", HIDDEN), ("tải từ mạng rồi chạy ngay", PIPE)):
            seen = text.replace(DOC_LINK, "") if in_modules and p.name.lower() == "readme.md" else text
            if pat.search(seen):
                danger.append((label, at(pat.search(text))))
        if kind == "code":
            if (m := EXEC.search(text)) and DECODE.search(text):
                danger.append(("giải mã chuỗi rồi chạy (mã giấu)", at(m)))
            if m := BLOB.search(text):
                danger.append(("chuỗi mã hóa dài trong code", at(m)))
        if in_modules:
            continue
        for label, pat, where in READ:
            if where in ("all", kind) and not is_test(rel) and (m := pat.search(text)):
                read.append((label, at(m)))
        if runs_by_itself(p, rel):
            read.append(("tự chạy, không cần ai gọi (hook, mod, MCP, bin, script cài)", rel))
        if (kind == "code" and not is_test(rel)) or p.name == "SKILL.md":
            by_hand.append(rel)
    danger += [("có node_modules kèm trong gói (chỗ giấu mã của LeaderboardCoup), phải đối chiếu với lockfile", f"{top}: {n} file")
               for top, n in modules.items()]
    if old:
        before = hosts(Path(old))
        read += [(NEW_HOST, f"{h} ở {rel}") for h, rel in sorted(hosts(root).items()) if h not in before]
    return danger, read, by_hand


def grouped(found, limit=6):
    groups = {}
    for label, where in found:
        groups.setdefault(label, []).append(where)
    # Địa chỉ mới luôn in đủ, để không cái nào bị che sau dấu "…".
    cut = lambda label, w: w if label == NEW_HOST else w[:limit]
    return [f"- {label} ({len(w)}): {', '.join(cut(label, w))}{', …' if len(cut(label, w)) < len(w) else ''}" for label, w in groups.items()]


def report(danger, read, by_hand):
    out = []
    if danger:
        out += ["NGUY HIỂM, không cài khi chưa giải thích được từng dòng:", *grouped(danger, 12)]
    if read:
        out += ["Phải đọc:", *grouped(read)]
    out.append(f"File chạy được và SKILL.md phải đọc tay: {len(by_hand)}")
    return "\n".join(out)


def past_installs(home):
    """Lệnh cài từng chạy. Chỉ in đoạn lệnh cài, không in cả dòng, để không lộ khóa."""
    seen = {}
    for h in (".zsh_history", ".bash_history"):
        if (home / h).is_file():
            for m in INSTALL.finditer((home / h).read_text("utf-8", "replace")):
                seen.setdefault(m.group(1).strip(), h)
    for t in (home / ".claude" / "projects").rglob("*.jsonl"):
        for line in t.read_text("utf-8", "replace").splitlines():
            if '"tool_use"' not in line:
                continue
            try:
                content = json.loads(line)["message"]["content"]
            except (ValueError, KeyError, TypeError):
                continue
            for c in content if isinstance(content, list) else []:
                if isinstance(c, dict) and c.get("type") == "tool_use" and c.get("name") == "Bash":
                    for m in INSTALL.finditer(str(c.get("input", {}).get("command", ""))):
                        seen.setdefault(m.group(1).strip(), f"Claude, {t.parent.name}")
    return seen


def differs(ours, theirs):
    """So từng file. Trả về (file khác hoặc thiếu ở bản đang cài, số file bản đang cài có thêm)."""
    def read(p):
        data = p.read_bytes()
        # số phiên bản do kit đóng thêm hậu tố, không phải nội dung
        return re.sub(rb'"version"\s*:\s*"[^"]*"', b"", data) if p.name == "plugin.json" else data
    rels = {str(p.relative_to(ours)) for p in files(ours)}
    extra = {str(p.relative_to(theirs)) for p in files(theirs) if p.relative_to(theirs).parts[0] not in {".in_use", ".orphaned_at"}} - rels
    return [r for r in sorted(rels) if not (theirs / r).is_file() or read(ours / r) != read(theirs / r)], len(extra)


def against_kit(home, kit):
    """In commit của từng plugin và so file với bản đã thẩm định trong kit. Trả về True nếu có chỗ lệch."""
    def say(what, ours, theirs):
        bad, extra = differs(ours, theirs)
        print(f"- {what}: " + (f"!! KHÁC kit {len(bad)} file: {', '.join(bad[:6])}{', …' if len(bad) > 6 else ''}" if bad else "trùng kit")
              + (f"; thêm {extra} file kit không giữ, chưa thẩm định" if extra else ""))
        return bool(bad or extra)
    off, record = False, home / ".claude/plugins/installed_plugins.json"
    print("\n## So với kit" if kit else "\n## Plugin đang cài (thêm --kit <thư mục kit> để so từng file)")
    for name, entries in (json.loads(record.read_text()).get("plugins", {}) if record.is_file() else {}).items():
        for path, e in {e.get("installPath"): e for e in entries}.items():
            what = f"{name} {e.get('version', '')} ({(e.get('gitCommitSha') or '')[:7] or 'không rõ commit'})"
            ours = kit / "plugins" / name.split("@")[0] if kit else None
            if ours and ours.is_dir() and path and Path(path).is_dir():
                off |= say(what, ours, Path(path))
            else:
                print(f"- {what}" + (": không có trong kit" if kit else ""))
    for f in sorted((kit / "plugins").rglob("SKILL.md")) if kit else []:
        mine = home / ".claude/skills" / f.parent.name
        if mine.is_dir():
            off |= say(f"skill {f.parent.name}", f.parent, mine)
    return off


def installed(home, cwd, kit=None):
    places = [home / d for d in (".claude/skills", ".claude/plugins", ".agents", ".cursor/skills", ".codex/skills", ".config/opencode")]
    places += [cwd / d for d in (".claude/skills", ".claude/plugins", ".agents", ".cursor/skills")]
    worst = 0
    for place in dict.fromkeys(p for p in places if p.is_dir()):
        units = {f.parent for f in place.rglob("SKILL.md")}
        danger, read, _ = scan(place)
        print(f"\n## {place}: {len(units)} skill, {len(danger)} dấu hiệu nguy hiểm, {len(read)} chỗ phải đọc")
        print("\n".join(grouped(danger, 12)) or "- không thấy dấu hiệu nguy hiểm")
        for name in sorted({u.name for u in units}):
            print(f"  · {name}")
        worst = max(worst, 2 if danger else 1 if read else 0)
    market = home / ".claude/plugins/known_marketplaces.json"
    if market.is_file():
        print("\n## Nguồn plugin đã đăng ký")
        for name, m in json.loads(market.read_text()).items():
            print(f"- {name}: {json.dumps(m.get('source'), ensure_ascii=False)}, tự cập nhật: {m.get('autoUpdate', 'mặc định')}")
    if against_kit(home, kit):
        worst = max(worst, 1)
    print("\n## Lệnh cài từng chạy trên máy này")
    for cmd, src in sorted(past_installs(home).items()):
        print(f"- {'!! ' if IOC.search(cmd) or 'skills' in cmd else ''}{cmd}   [{src}]")
    return worst


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("path", nargs="?")
    ap.add_argument("--old")
    ap.add_argument("--installed", action="store_true")
    ap.add_argument("--kit")
    a = ap.parse_args()
    if a.installed:
        here = Path(__file__).resolve().parent.parent
        kit = Path(a.kit) if a.kit else here if (here / "scripts/upstream.json").is_file() else None
        if kit and not (kit / "plugins").is_dir():
            ap.error("--kit phải là thư mục kit, có plugins/ bên trong")
        return installed(Path.home(), Path.cwd(), kit)
    if not a.path or not Path(a.path).is_dir() or (a.old and not Path(a.old).is_dir()):
        ap.error("cần một thư mục có thật, hoặc --installed")
    found = scan(a.path, a.old)
    print(report(*found))
    return 2 if found[0] else 1 if found[1] else 0


if __name__ == "__main__":
    sys.exit(main())
