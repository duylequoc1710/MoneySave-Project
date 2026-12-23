# Blocked actions and GitHub limits
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## When the moderation filter blocks a command
The session runs in auto mode. A filter reviews each action and may block it with a reason. This is a safety mechanism, not an environment fault. Claude does not look for ways around it, but does the following:
- **`Unsanctioned Communication`** (putting content outside when the owner did not ask, e.g. creating a claude.ai page): write into `docs/` instead. If a page is really needed, ask the owner one question to get a clear command.
- **`Destructive or Unwanted Actions`** (commands that may lose data, e.g. `git reset --hard`, `push --force`, bulk file deletion): use an equivalent safe way (`git merge --ff-only`, `git stash`, create a new branch). If no safe way exists, stop and ask the owner.
- Tell the owner in one line: which command was blocked, why, what was done instead.

## What Claude cannot do on GitHub
- Claude's GitHub tools can: read/write code, branches, PRs, merge, comment. Cannot: repo **Settings** (Environments, Pages, Secrets, access permissions), delete a repo, change Vercel/Firebase configuration.
- When the owner must click in the UI: give the exact menu path and button name per the current UI. Do not guess options that do not exist; if unsure, ask the owner for a screenshot before guiding.
- A red ✗ from an old run (e.g. GitHub Pages that was dropped) does not affect the app if the most recent CI runs are all green. Say this first, then guide cleanup only if the owner wants it.
