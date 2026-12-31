# Setting up a project, syncing the kit
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## Building or editing a project's `CLAUDE.md`
- **The project's own rules take priority over the shared rules.** Every place where the project differs from WORKFLOW must be recorded in `CLAUDE.md` with a reason (e.g. "This project does not use a dedicated cloud environment because …").
- **Plan before writing.** Claude gives the owner an analysis table for each decision point (work location Mac/cloud/both, deployment type A/B, auto-update method, data location, working sessions, plugins…). Each point contains:
  - the project's current state;
  - what the shared rule says;
  - the options, with pros and cons;
  - Claude's recommendation.

  The owner decides each point, then Claude writes `CLAUDE.md`.
- **Do not copy the shared rules verbatim into a project that runs another way.** Differences go into the analysis table for the owner to decide, never silently overwritten.

## Where the project runs (every `CLAUDE.md` must declare)
Each project records a **"Triển khai"** section in `CLAUDE.md`, choosing one of two types. Claude reads it to know what to tell the owner after a merge.
- **Type A, runs in the cloud** (e.g. webapp on Vercel, data on Firebase): the hosting service watches `main` and deploys automatically on merge. No Mac needed. After merge, Claude only says "the new version will be up in a few minutes", with a link if any.
- **Type B, runs on the Mac** (app, data, background workers live on the Mac): the Mac is the server, Mac off means app off. The project must have a launchd auto-update task (periodic `git fetch`; when `main` has a new version, and it is on `main` with a clean working tree, `git pull --ff-only` then restart the app). After merge, Claude says "the Mac will update itself within about N minutes". **Do not give the owner `git pull`/`launchctl` commands to type by hand**, except the first install of the auto-update task.
- Moving a project from type B to type A (VPS, Vercel, Firebase…) is an architecture decision: do it in a separate planned session, especially when real data is involved.

### Preparing cloud for a project (one time)
- **A dedicated cloud environment named after the project** (not `Default`), attached to **the project repo only**. In a cloud session that starts with several repos, or gets one added later with `add_repo`, the hooks and `permissions` in the project's `.claude/settings.json` do not apply: no `docs/NOW.md` after compact, no install gate (Claude Code docs, "Settings in cloud sessions"; L35). Marketplaces declared in that file are never added on cloud either, so do not declare plugins there.
- **Setup script box: pasted once, never edited again.** It only runs the script kept in the repo:
  ```bash
  find "$PWD" /home -maxdepth 5 -path '*/.claude/cloud-setup.sh' 2>/dev/null | sort -u | while read -r f; do (cd "${f%/.claude/*}" && bash .claude/cloud-setup.sh </dev/null) || true; done > "$HOME/cloud-setup.log" 2>&1 || true
  ```
  The real steps are in the repo and change by PR: `.claude/cloud-setup.sh` (the project's own: database, libraries, which kit tools it wants) calls `.claude/kit-cloud.sh` (the kit's: installs `ponytail`, `ui-ux-pro-max`, `graphify` at the exact versions the kit vetted, and nothing on a mismatch). Results are in `~/.claude/kit-setup` (one line per tool, `ĐẠT` or `LỖI`) and `~/cloud-setup.log`. The environment is cached, so a merged change can take about two days to reach new sessions. The `graphify` skill is not included: a project that uses it on cloud copies the kit's `plugins/graphify/skills/graphify` into its own `.claude/skills/`.
- **GitHub:** claude.ai connects only **one** GitHub account (should be the personal one). The Claude GitHub App must be installed on **every account that owns a needed repo** (e.g. a work account too). Installing the app does not change the connected account. If the wrong account is connected by mistake, personal repos report "not found".
- A **Mac**-flow project needs no cloud environment. If the owner opens a cloud session for such a project, Claude reminds that the project declares work on Mac and does only reading, docs, planning.

## Keeping the preloaded part small
- **The part preloaded in every session (about 90k before doing anything) is the most profitable place to cut tokens**, because it is paid on every action of every session:
  - Disconnect connectors/MCP not used by the project in the project's environment (see `/context`, MCP tools section).
  - The project's `CLAUDE.md` ≤ 120 lines (see the next point). Every 1k tokens saved here is 1k saved on every action.
  - The limit also counts **files every session reads along** (an `@` line, or `CLAUDE.md` saying "always read", e.g. `AGENTS.md`), except `.claude/WORKFLOW.md`. A short `CLAUDE.md` with a 20KB `AGENTS.md` read every session does not pass: move parts needed only for specific work (orchestration flow, naming conventions…) to `docs/` and mention the path.
- **Keep the prompt cache hitting (fewer tokens):**
  - The project's `CLAUDE.md` short (target ≤ 120 lines), containing only what every session needs. No dates, status or unfinished work in it (put them in `docs/SESSIONS_LOG.md`). Long multi-step guides go in a separate file with the path mentioned **without `@`** (read only when needed); an `@` line is always loaded. Notes for human readers wrapped in `<!-- -->` cost no tokens.
  - Editing `CLAUDE.md` mid-session has no effect until `/compact` or a new session: batch rule changes, write once.

## Notebook hook
  - After compact, a `SessionStart` hook (matcher `compact`) prints `docs/NOW.md` back into context. The project declares this hook in `.claude/settings.json` (inside the repo so it runs on both Mac and cloud):
    `{"hooks":{"SessionStart":[{"matcher":"compact","hooks":[{"type":"command","command":"cat \"$CLAUDE_PROJECT_DIR/docs/NOW.md\" 2>/dev/null || true"}]}]}}`

## Install gate
  - `push_down.py` adds this by itself.
  - The project's `.claude/settings.json` makes these commands ask the owner every time, even in auto mode (rules match inside compound commands too; merge into the file, keep what is there):
    `{"permissions":{"ask":["Bash(npx skills *)","Bash(npx add-skill *)","Bash(skills add *)","Bash(claude plugin install *)","Bash(claude plugin update *)","Bash(claude plugin marketplace add *)","Bash(claude mcp add *)"]}}`
  - This is a reminder, not a wall: another spelling of the command gets through, so `install-vetting.md` still applies.

## Fast tests
- **Fast password hasher in tests (Django and similar):** test settings only use `PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]` (production hashing unchanged); the default PBKDF2 costs ~0.33 s per `create_user`. Check it when adopting or syncing a project. Django `--parallel` needs `tblib` in dev deps, or one failing test kills the run.

## Projects inherited from another AI
- Code and docs may have been written by ChatGPT, Gemini, Codex…, with inconsistent style.
- Do not trust docs over code. If docs contradict code or tests, code and test results are the truth; tell the owner about the difference and fix the docs if relevant to the work in progress.
- Do not refactor widely just to make code "look like Claude's style". Propose structure changes only with clear benefit and the owner's agreement.

## Shared plugins
- All three plugins below come from the kit `duylequoc1710/my-claude-kit-duyle` (marketplace `my-claude-kit-duyle`, e.g. `claude plugin install ponytail@my-claude-kit-duyle`). Do not clone a plugin's original repo into a project, and do not list the original repo in `extraKnownMarketplaces`: that skips the kit's vetting. A project that must (e.g. shared publicly) pins `"ref"` to the commit in the kit's `scripts/upstream.json` and records why. For ponytail and ui-ux-pro-max, the kit opens a PR itself when the original repo has a new version at least 7 days old; Claude vets it ("Thẩm định PR này", `install-vetting.md`); when the owner then merges that PR, later sessions use the new version.
- **ponytail:** pick the smallest solution that works, always with tests for logic with branches, money, security. Use `/ponytail-review` when reviewing a diff.
- **graphify:** use when understanding a flow across many modules. `graphify-out/` is **not committed** by default (add it to `.gitignore`): one project carried 13 MB, 166 commits out of date, with no question asked of it in a month. A project that shows it is used may commit it, with the reason in `CLAUDE.md`.
- **ui-ux-pro-max:** use for all UI work.
- On Mac install from the kit marketplace, user scope, once for all projects; on cloud, the setup script installs the same commits ("Preparing cloud for a project"). Listing a plugin in a project's `.claude/settings.json` installs it for nobody. `ponytail` runs its hooks in both places, until the on/off measurement (B30) says otherwise.
- A project that needs none of the plugins says so in its `CLAUDE.md`.
- **Do not install `context-mode` and `claude-mem`** (evaluated 2026-12-07). claude-mem runs an extra note-taking agent using the owner's plan, stores memory on one machine (does not carry to cloud, against the rule of handoff via Git) and has telemetry on by default. context-mode blocks file reads from 16 KB, costing Opus extra turns; it needs Node 24.15 or later which cloud lacks; its main benefit is already covered by the point "Keep long output out of context". To retry, try on Mac in one project and compare `/usage` before and after.

## Kit files and adopting
- Project has no `.claude/WORKFLOW.md` (new project, or old project not yet adopting): propose adopting the kit at the start of the session, following the first section of this guide.
- **Kit files required in the project repo:** `.claude/WORKFLOW.md`, `.claude/workflow/` (the guides, copied from the kit's `workflow/guides/`), `.claude/settings.json` (hook re-printing the notebook after compact, the install gate, and the privacy gate in a public project, see `public.md`), `.claude/kit_metrics.py`, `.claude/vet_skill.py` and `.claude/privacy_check.py` (copied from the kit's `scripts/`), `docs/NOW.md`, `docs/metrics/sessions.csv`. A project with rules or tests limiting files at the root or in `.claude/` allows exactly these files, no wider. If `.claude/settings.json` already exists, merge the hook in, do not overwrite.
- **Project working in a git worktree** (session opened in the main folder, edits in `../<repo>-wt-*`): the hook must also print the worktree's `docs/NOW.md`, and `kit_metrics.py session` runs with `--project-dir <folder the session was opened in>` (it finds the transcript by that folder).
- When syncing or adopting, also review the "Khác WORKFLOW" section of the project's `CLAUDE.md`: any difference that nullifies a new kit rule (e.g. a model-choice line that results in no delegation) goes into the analysis table for the owner to decide.

## Per-project MCP
Every connected MCP server is present in every session that can see it. Claude Code defers loading tool details when there are many (loads only names, see the "deferred" line in `/context`), so the cost is small, but not zero, and it clutters the tool list. Goal: each place sees exactly the MCP it needs, with no toggling each time.
- **The project's `CLAUDE.md` has a line "MCP cần dùng"** (e.g. `tradingview-mcp`), or states "no project-specific MCP".
- **A project's own MCP is not enabled machine-wide.** On Mac register at `local` scope with `claude mcp add --scope local …`, run in the project folder; the config lives in the machine's `~/.claude.json`, tied to exactly that folder, not in the repo. Use a `.mcp.json` file in the repo only when the config holds no machine paths, keys or private info.
- **Claude chat (app) keeps its own settings** (Desktop extension, connector). No need to turn them off there for Claude Code reasons.
- Do not edit MCP config outside the project folder without the owner's agreement.
- **Cloud sessions** see only claude.ai connectors and MCP declared in the repo; an MCP running on Mac (e.g. needing a port on the machine) cannot be used on cloud. A claude.ai connector not used by the project is disconnected in the project's cloud environment.

## Syncing and comparing rules (when the owner asks)
- **The kit pushes, projects do not pull.** A kit session delivers to every project when the owner types `/kitsync`, without opening any project. Safety fixes, and faults that break work, go out at once; ordinary improvements wait and go out together, about once a week or before a big piece of work. An idle project leaves its PR open until work resumes; the next delivery updates that same PR. Steps ("Giao xuống các dự án"):
  1. For each entry of `scripts/projects.json`: `add_repo` (push access), clone, `python3 scripts/push_down.py <folder>`. It replaces only the kit's own files, adds the missing part of `.claude/settings.json`, and stops when a project edited a kit file.
  2. Read the project's `CLAUDE.md` and its `note` in `projects.json`: fix lines the new version made wrong, its tests that list allowed files, its session log. Run the tests that touch those files.
  3. One PR per project. Report to the owner **one table** for all of them: what changes, risk, what needs a decision. Merge each the way that project merges when the owner says "merge hết".
  4. A new project adopting the kit gets a line in `projects.json`.
- **"Đồng bộ quy tắc từ kit"** said in a project session (fallback): open the kit with `add_repo` (read access), full history, take `origin/main`, run the same `push_down.py` on the project, then steps 2 and 3 for this project only. Ask only where it touches a settled project-specific rule (money, permissions, real data, merge method).
- **Audit the project's own instruction files when syncing after a new model comes out:** `/doctor prompt-audit` (Claude Code ≥ 2.1.283) reports lines written for older models and only proposes edits. The report goes into the analysis table; rules that name a real past failure or an owner approval stay.
- **"So sánh quy tắc với dự án X"** (Compare rules with project X): Claude opens project X's repo with `add_repo` (read access), compares `CLAUDE.md` and `.claude/WORKFLOW.md` on both sides, returns a table: same / different / proposal on which side to unify to. Report only, change nothing without the owner's agreement.
- **"Đổi quy tắc chung"** (Change the shared rules): Claude edits `workflow/WORKFLOW.md` or the guide in `workflow/guides/` in the kit first (bump the version number at the top of the file, record in `workflow/CHANGELOG.md`), creates a PR for the kit, then syncs to each project.
- **On cloud, `add_repo` switches off the project's hooks and `permissions` for the rest of that session** (L35). So sync or compare in a session of its own, install nothing in it, re-read `docs/NOW.md` by hand after a compact, and open a new session for the next task.
- If a repo cannot be opened with `add_repo`, tell the owner to grant GitHub access to that repo, do not guess its contents.
- When syncing rules from the kit, entries not yet moved in `KIT_FEEDBACK.md` go into the analysis table for the owner to decide whether to put into the kit. Once done, mark `→ kit L..`.
- **"Rút kinh nghiệm cho kit"** (Learn lessons for the kit; said in a kit session): Claude reads `KIT_FEEDBACK.md` and the `Đo:` lines of the projects (`add_repo` read access), updates `learning/`, then proposes WORKFLOW edits.
