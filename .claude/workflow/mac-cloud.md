# Mac and cloud
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## Where work happens: Mac, cloud or both (every `CLAUDE.md` must declare)
Two different questions, do not mix them: the **"Triển khai"** (Deployment) section (`project-setup.md`) says **where the app runs**; this section says **where Claude works**. Each project records a **"Nơi làm việc"** (Work location) section in `CLAUDE.md`, choosing one of three flows:

| Flow | When to choose | Example |
|---|---|---|
| **Mac** (local only) | Desktop software that needs something only the Mac has: macOS app, Xcode, system permissions, Keychain, USB device, data that exists only on the machine | A macOS utility |
| **Cloud** (cloud only) | Small project, needs nothing on the Mac; wants to work from the phone anytime | Small web utility, docs |
| **Mac + cloud** (flexible) | App runs on the internet (Vercel, Firebase, Supabase…); code and tests run on Linux. At the desk work on Mac, when out, hand off to cloud to continue | A web app with a database |

- Unsure which flow: a project with **deployment type A** (cloud) usually fits **Mac + cloud**; **type B** (runs on Mac) usually fits **Mac**, unless the pure-code part (logic, tests) is big enough to do on cloud.
- A **Mac + cloud** project must list in `CLAUDE.md` a **"Việc chỉ làm trên Mac"** list (e.g. backups using Keychain, merges with migrations that need a backup first, browser screenshots inside the app, real-data operations or `.env` files). A cloud session that meets a listed task works up to a safe stopping point, then hands off to Mac, and does not try to do it itself.
- Cloud has no global rules from the Mac (`~/.claude/CLAUDE.md`). Only WORKFLOW and the project's `CLAUDE.md` apply.

### Mac + cloud flow: handoff between the two places
1. **Git is the only handoff channel.** A cloud session sees nothing on the Mac, only what was pushed to GitHub. The working branch must be **pushed to GitHub** (private repo) before handoff.
2. **Switch only at a natural stopping point:** a slice done, a fix round done, or waiting for the owner to try. Avoid switching mid-coding, because the new session must re-read the docs from scratch.
3. **Only one session works at a time**, counting Mac and cloud together. The handing-off session appends "(đã bàn giao)" to its name and stops completely, so the two places never edit one branch together.
4. **Handoff consists of:** commit, push the branch, update the project's handoff file (`docs/SESSIONS_LOG.md` or the file the project specifies), then send the owner a short prompt with the **branch name** to open a session at the other place. The owner only needs to say "bàn giao sang cloud" (hand off to cloud) or "bàn giao về Mac" (hand off to Mac).
5. **Receiving a handoff:** the new session pulls the branch named in the prompt, reads the handoff file, runs a quick check, then continues. Do not redo work already recorded.
6. A session name may add the location at the end for readability: `<Dự án> · Opus NN · <chủ đề> · Mac` or `· cloud`.

### Keeping Mac and cloud in the same state (no lost work, no lost context)
Main risk: after working on cloud, the project folder on Mac is still the old version; continuing on Mac from the old version loses work or conflicts. Three layers of defence, all rules Claude follows, no hook that edits code automatically (the kit tried the `dong-bo` plugin and removed it in 1.7, reason in `CHANGELOG.md`):
1. **At the start of every session on Mac, Claude compares with GitHub before anything else** (look only, change nothing):
   - `git fetch --all --prune`, then check: how many commits the open branch is behind GitHub; whether there are commits only on this machine not yet pushed; whether there are half-edited files; which branches on GitHub have new work not yet merged into `main` (usually a handoff branch).
   - Tell the owner in one or two lines of plain language. If the machine matches, just say "matches GitHub".
2. **Update the way each project does, not one common formula:**
   - Project has its own auto-updater (e.g. a background task that pulls code then restarts the app): let it do the job; Claude does not pull code ahead of it, or the updater will think it is already latest and not restart the app.
   - No auto-updater: if the open branch is clean and only behind, Claude pulls (fast-forward only). If there are half-edited files, the two sides diverged, or it is in a worktree where `main` sits in another folder, **do not touch it**, tell the owner and propose how to handle it.
   - If a handoff branch exists, ask the owner one question "continue branch X?" before switching. Do not delete or overwrite unfinished work. Do not give the owner a `git pull` command to type by hand.
   - A file the app writes itself and that is not yet ignored (e.g. `config.json`): propose adding it to `.gitignore`, do not commit it.
3. **"Not pushed to GitHub means not handed off."** Any session (Mac or cloud) that ends must push unfinished work to the working branch, even if the slice is not done (commit says "dở dang: …"). Never leave work on only one machine.

### Machine memory and files outside git
- If a Mac session finds a machine-memory note not yet in the repo, propose moving it into the repo (once, owner approves).
- Things **deliberately kept out of git** (`.env` files, local databases, caches such as `graphify-out/` if the project does not commit it, screenshots) are listed in `CLAUDE.md` with how to recreate them at the other place.

## When a cloud session needs the Mac
- A cloud session can reach the Mac only when `request_computer_folder` connects successfully. If it reports `not_available` although the Claude app on Mac is the latest version, Remote Control is on, and the folder is not inside a hidden folder or `~/Library`: this means the feature letting cloud sessions use folders on the machine is **not yet enabled for the account**. The owner cannot fix it in settings. Say so plainly, do not tell the owner to update or reinstall the app.
- Then, priority order:
  1. Recurring work after each merge (pull code, restart app): use the auto-update task from the "Where the project runs" section of `project-setup.md`.
  2. One-off work on the Mac (import data, check a service): give the owner a short prompt to open a **session running on Mac** from the phone (pick the machine and project folder instead of the cloud environment) and paste it in. Requires "Let your phone and claude.ai start sessions here" turned on in Remote Control.
  3. Only if the two ways above are unusable, give a Terminal command, merged into a single command.
