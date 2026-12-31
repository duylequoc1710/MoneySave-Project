# Public from the first commit, and opening a repo
> Guide of the shared workflow, read when needed, not loaded every session. Source: kit `workflow/guides/`; do not edit the copy in a project.

## Why from the first commit
GitHub keeps a copy of every PR's commits (`refs/pull/*`) that nobody but GitHub support can delete. Rewriting history does not clean them. One name pushed once means a new repo later (L41). So the check comes **before the push**, not before the opening.

## What never goes into a repo that is or may become public
- Keys, passwords, real customer or personal data, screenshots showing them.
- Real email addresses (commit author included), machine paths (`/Users/<name>/`), machine names.
- Names of the owner's other private projects, clients, company. Write "another project", "a web app with a database". This covers `docs/SESSIONS_LOG.md`, `docs/NOW.md`, `docs/KIT_FEEDBACK.md`, commit messages, branch names, PR text.

Real data for local work lives in a folder listed in `.gitignore` before the first file is put there.

## The gate
- In a project marked public in the kit, a hook in `.claude/settings.json` runs `.claude/privacy_check.py --hook` before each `git push` and `gh` command. It looks at unpushed commits, half-edited files and the commit email, and blocks on a finding.
- Blocked: remove it from the commit that added it, then push. Do not go around the hook. False alarm or something the owner agrees to publish (support email, Firebase web key): one line in `.claude/privacy-allow.txt`.
- It does not know the names of other private projects (listing them would publish them) does not see inside images, and does not read PR text sent from a file: those are on you. The kit checks names at each `/kitsync`.
- On the Mac, set once per clone: `git config user.email <id>+<login>@users.noreply.github.com`.

## "Mở công khai repo này" (open this repo)
1. Full clone, then `git fetch origin '+refs/pull/*/head:refs/remotes/pull/*'` so old PRs are checked too.
2. `python3 .claude/privacy_check.py --all --names "<other private repos, clients, company>"`. Take the repo names from the owner's account (`gh api user/repos`, or the session's repo list), not from memory. Never write that list into the repo.
3. By eye: every image, sample data, PR and issue text, Actions logs, repo description.
4. Clean: report in one line, and after the owner's yes it is opened. Not clean:
   - found only in current files, nothing pushed: fix and go on;
   - already in pushed history or an old PR: tell the owner what leaked and how much it matters. A key: revoke it first, always. Then the owner chooses: accept it (a harmless name), or a new repo.
5. New repo, the short way: rename the old one `<name>-archive`, keep it private; create `<name>` private; push **one commit** with the cleaned files, no old history; run step 2 on it; open it. Filter the old history only when the owner wants it shown. Then point to the new repo everything that used the old one: hosting (Pages, Vercel), the cloud environment, the Claude GitHub App, clones on the Mac.
