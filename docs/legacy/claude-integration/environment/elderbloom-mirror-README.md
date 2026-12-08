# Elderbloom release mirror (parked)

`mirror-elderbloom-release.yml` is a one-off GitHub Actions workflow. It copies
the private release `elderbloom-village-2026-11-06` into a private Git LFS
branch, `private-assets/elderbloom-village-2026-11-06`, after checking every
file against the release's `SHA256SUMS`. Cloud coding sessions can fetch git
but cannot download private release attachments, so the branch is how they
would reach the files. The Elderbloom derivatives keep their Fab Standard
License (NoAI) terms: the repository and the branch must stay private.

## Why it is parked here

GitHub Actions did not start any run on this repository. Every push to
`ccr-4d3989a0-txe83y` while the workflow sat in `.github/workflows/` produced a
run that ended in `startup_failure` with no jobs (15 runs between 6 and 7
November 2026), including pushes that did not touch the workflow. actionlint
1.7.12 reports no problems with the file, so the cause is most likely on the
account or repository side, for example Actions disabled for the repository,
an Actions policy, or a billing or spending limit. A run that fails at startup
cannot be re-run.

Keeping the file in `.github/workflows/` only produced a failed run, and a
failure notification, on every push. It now lives here, outside the folder
GitHub reads.

## To retry once Actions can run on this repository

1. In the repository settings, confirm that Actions is allowed and that the
   account has no billing or spending-limit block.
2. Move the file back: `git mv docs/legacy/claude-integration/environment/mirror-elderbloom-release.yml .github/workflows/`
   and push to `ccr-4d3989a0-txe83y`. The workflow runs when that path changes,
   so the move itself starts it.
3. If the branch `private-assets/elderbloom-village-2026-11-06` appears, the
   environment work can resume. Delete that branch before the repository is
   ever made public.
