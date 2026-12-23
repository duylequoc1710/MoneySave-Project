# Delegation and long jobs
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## Delegation
- **Opus is the lead engineer:** understands the owner's intent, plans, splits work, decides architecture, reviews every diff before commit. Does not read the whole repo itself, does not do bulk execution work itself. **Fable** is called only for hard questions where Opus is stuck after 2 approaches.
  - Medium and small work with tests (bug fix, UI tweak, sample data): a Sonnet subagent in the session, given a 7-field ticket.
  - Big slice (many files, many turns): may open a separate Sonnet session named `<Dự án> · Sonnet NN · <chủ đề>`, given a 7-field ticket; Opus reviews that session's PR.
- **Escalation:** Haiku meets work needing reasoning → `[ESCALATE]`, Sonnet takes it back. Sonnet tries twice and tests are still red → stop, tell Opus what failed and what was tried. Missing spec → `[SPEC_GAP]`, do not invent. Needs a business decision or irreversible work → ask the owner.
- **A project may not switch delegation off entirely.** The project's `CLAUDE.md` may only narrow it, naming concrete areas (e.g. "money, PnL, capital and transaction-ledger logic: Opus does it itself or reviews line by line"; never broad words like "số liệu"/"dữ liệu" (figures, data), which pull UI and charts back to Opus), and may not write vague things like "delegate only when beneficial", or "Opus codes medium slices, bug fixes, UI itself; Sonnet takes only big slices", which send nearly all work to Opus.
- **Record it so it is visible:** the part `Giao việc: Sonnet N, Haiku M` in the `Đo:` line of every handoff entry (or `Giao việc: 0, vì …`). A session that wrote code but delegated 0 must state the reason. Three sessions in a row with 0 delegated: Claude tells the owner to review how work is split.
- At the end of a big task write one line in the project's lessons file: which model did what, whether it escalated. If Haiku escalates > 30% on some kind of work, move that kind to Sonnet; if Sonnet often misunderstands, fix how the spec is written, do not change the model.

## Long jobs
- **Visible progress for long jobs** (subagent or test run expected > 3 min). Only the main session can talk to the owner, so:
  - Before starting, tell the owner one line: who does what, estimate "~N phút" (from test count × past time per test, or a similar past task).
  - Run it in the background (`run_in_background: true`); tests write to a log (`> /tmp/<job>.log 2>&1`); the ticket asks the subagent to append `PROGRESS <pct>% · <step> · ETA <min>` to `/tmp/<job>.progress` at about 50% and 80%.
  - Watch with `Monitor` on that file, filtering progress and every end state (`PROGRESS|passed|failed|FAILED|Error|Traceback|Killed`). At 50% and 80% tell the owner one line: "<pct>% · còn khoảng N phút".
  - No new line for max(5 min, 2× the expected step time) → check the process (`pgrep -f "[p]attern"`), tell the owner "có thể bị treo", stop it, report what got done. Never wait silently. Report only at 50%, 80%, done or stall: each report costs one action at full context.
