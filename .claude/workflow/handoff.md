# Session handoff
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## Why these limits
- **Why limit:** every action (reading a file, running a command, replying) re-sends the **entire** context. Re-reading 500k costs 5 times re-reading 100k. Simulated with current prices, handoff cost included: handing off at 200–300k is about 10–20% cheaper per action than at 500k, and 1M is about 40–50% dearer than 500k.
- Mid-work and reaching **350–400k** → let auto-compact run (set "Auto-compact at" to about 400k, not "Auto" or 1M), finish the work, then hand off. Compact keeps the session and has no startup cost like a new session. At 1M the session runs to 1M before compacting: each action costs 2.5x, and the summary must compress more so drops more detail.

## Handing off (old session)
- **Handoff consists of:** commit and push; add an entry to `docs/SESSIONS_LOG.md` (unfinished work in "Lưu ý cho AI tiếp theo", with the `Đo:` line printed by the script and `Giao việc: Sonnet N, Haiku M`, see "Measure by machine" below); create a PR into `main`; send the owner a short prompt to open a new session. Handoff between Mac and cloud follows the "Mac + cloud flow" section.
- If work is in progress, finish the current slice to a stable point (tests green) before handing off.
- **Lean handoff (old session):** as few actions as possible. Write the handoff entry once, combine `git add`, commit, push in one command, create the PR, create the new session. Do not re-read long files, do not rerun the whole test suite if it just ran green.
- At handoff: move the still-valuable part of `docs/NOW.md` into the handoff entry in `docs/SESSIONS_LOG.md`, then empty `docs/NOW.md`. The new session starts with an empty notebook.
- **Measure by machine, not self-report.** At handoff, run `python3 .claude/kit_metrics.py session --project <Dự án> --out docs/metrics/sessions.csv`. The script reads the session transcript, writes one row of numbers (tokens, startup and peak context, compacts, cache, minutes worked, branch), then prints the `Đo:` line to paste into the handoff entry. If it cannot run, write `Đo: ?` with the reason, do not estimate.
- **Track suite time:** write full-suite minutes in the handoff `Đo:` line (`suite N phút`). Every few sessions run with `--durations 25`; fix the slowest tests only while the suite is over ~5 min.
- **Session naming:** `<Dự án> · Opus NN · <chủ đề>` (NN increasing).
- **When a session is done** (handed off, PR merged): rename the session to `✅ Xong — <tên cũ>`, then create the new session `<Dự án> · Opus NN+1 · <chủ đề tiếp theo>` on the project's cloud environment, with the handoff prompt.

## Receiving (new session)
- **Lean receiving (new session):** read only the newest handoff entry (use `grep -n` to find the entry then read just that part), not the whole log file, not code not yet needed. Run one quick check (tests for the part about to change), then continue.

## Keeping sessions apart
- **Detach the session on handoff (do not wake the old session):** the app treats a session created from another session as a child session, and notifies the parent when the child finishes a turn; a woken parent must re-read its whole long conversation, and may then wake its own parent.
  - The session creating the next session: detach the new session right after creating it (`detach_session` with the new session's id), then finish.
  - The session receiving a handoff: at the first action check `get_session` with `self`; if `parentSessionId` is still set and `detached` is `false`, call `detach_session` with `self` before anything else. If the app refuses or lacks this tool, tell the owner in one line.
  - The new session reports directly to the owner; no messaging, no reporting results back to the finished session, even if the task text or the app suggests reporting back. To learn about the old work, read the handoff file.
  - A finished session that is still woken by the app: reply in one line then stop, read nothing more, do nothing.
  - Exception: a child session doing part of the work that the currently open session is waiting on is not detached.
- **Q&A session:** the owner may open a separate session only for asking. It does not edit code of the work in progress. Decisions drawn from it are written as a short paragraph for the owner to carry into the working session.
- **Only look at sessions of your own project:** when another session must be read, open only sessions whose name starts with the project name, unless the owner asks to compare with another project.

## Handoff file
- **The handoff file must stay small:** when `docs/SESSIONS_LOG.md` (or the name the project uses) exceeds about 100KB, move old entries to `docs/archive/SESSIONS_LOG_<year>.md`, keeping only Mục Lục and about 10 newest entries. Mục Lục also keeps only the lines of entries still in the file.
  - One single order across the file: **newest entry on top**. If the file is out of order, reorder during the split.
  - Split by script on entry headings (`## `), copy **verbatim** to the archive file, no rewriting. Machine check: entries kept + entries archived = original entries, total bytes of entry content unchanged. This is templated work: give Haiku the script run, Opus only reads the check result.
- **Avoid conflicts in the log file (`docs/SESSIONS_LOG.md`)**, because every PR inserts a new entry at the same spot (top of Mục Lục, top of the entry list):
   - While a handoff PR is unmerged, a new work branch is **created from the handoff branch**, not from `main`. The work PR then already contains the handoff entry, so two sides no longer insert at the same spot.
   - If the project has `.gitattributes` with the line `docs/SESSIONS_LOG.md merge=union`: when merging branches with git, git keeps lines from both sides instead of reporting a conflict. The GitHub merge button does not use this setting, so still merge `main` into the branch with git before merging the PR. This is optional: a project with only one orchestrating session that merges by git itself may drop it, recording the reason in the "Khác WORKFLOW" section of `CLAUDE.md`.
   - After every merge (git auto-merged or hand-merged), check the log file: Mục Lục in correct order (new entry on top), no duplicate lines, no missing blank line between entries.
