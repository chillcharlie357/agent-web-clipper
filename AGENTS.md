# Repository Agent Instructions

## Scope

These instructions apply to the entire repository.

## Required workflow

1. Work on a dedicated issue or feature branch. Never commit or push directly
   to `main`.
2. Keep changes focused on the requested task and preserve unrelated work.
3. Run `npm run verify` before handing off a change.
4. Push the branch and create a pull request for every repository change. Do
   not report completion with only a local commit.
5. Include the relevant issue key, such as `WOR-18`, in the pull request title
   or body so the change is linked to its issue.
6. Do not merge a pull request or publish a release unless the user explicitly
   requests it.

## Releases

- Increment the package version and update all matching version references
  before packaging a release.
- Create a new immutable tag and matching release assets for every release.
  Never move, reuse, or overwrite an existing tag or release.
- Mark each newly published stable release as GitHub's `Latest` release.
- Attach `agent-web-clipper-latest.tgz` and `web-clipper-skill-latest.zip` aliases
  to every stable release alongside its versioned assets. Active README and
  skill instructions must use `/releases/latest/download/` URLs for these
  aliases so future releases do not require documentation-only version edits.
