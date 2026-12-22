# Project rules

- Keep RSS publishing in the existing news hook and deterministic writer, using a service-only database lease and private scheduled-call credential; this preserves editorial checks and prevents concurrent or anonymous publishing.
- Validate publication language through the shared content-quality helper at intake, deterministic writing and final publication; accented names must not bypass language checks.

- Keep reduced-branding rasterization in the existing Instagram logo embedding module and reference the original CDN asset elsewhere; this preserves the uploaded artwork without adding runtime downloads or dependencies.
- Share league names and logos through football-leagues and use LeagueSelector for fixture filters; this keeps calendar and results consistent with standings without changing their default queries.
- Keep ambient chat language and context validation in a pure helper used by the existing scheduled hook; this allows testing sporting facts without inserting messages or calling AI.
- Store observed fixture scores in existing ambient-message metadata and compare before goal reactions; this avoids new tables and invented goals on first observation.
- Keep external app APIs read-only under `/api/public`, using `public-api.server.ts` with the publishable client and shared article projections; this prevents anonymous writes and accidental exposure of editorial fields.
- Keep correspondent statistics exclusively accessible to administrators through the shared correspondentStats permission, and server-only: web views go through the `count_story_view` service-only function (published correspondent pieces only) via `trackView`, and Instagram metrics are cached in `social_stats` for 10 minutes; this avoids anonymous table writes and per-visit calls to Meta.
- Keep DelDeporte Instagram/TikTok publishing in the `social_posts` queue advanced by `processQueue` (cron hook `social-publish` plus the /admin/redes panel), with per-row leases and no re-creation once a network accepted a post; tokens and queue tables stay service-only and TikTok upload URLs never leave the server.
- Treat Historias as a cross-discipline editorial selection stored in `articles.story_theme` (helpers in `src/lib/stories.ts`, DB guard `story_theme_guard`), never as a discipline for new content; this keeps each story under its real category and URL while only admins/editors curate.
- Decide reader-facing sections through `src/lib/public-sections.ts` (menus, footer, sitemap, category listings, breadcrumbs, public API section filter) and keep `CATEGORIES` as the internal list; this lets a discipline be folded into another section with a 301 without changing stored categories, feeds or integrations.

## Development branch and publication workflow

- Use `work` as the canonical development and Lovable synchronization branch for DelDeporte.com. Before editing or committing from Codex, Claude Code or another tool, fetch and inspect the latest `work` head; do not assume the repository's default branch is the deployment branch.
- Keep `main` untouched as a reference/backup until the owner approves a controlled consolidation. Do not merge, reset, force-push or copy entire files from `main` into `work` without reviewing both histories and preserving newer functionality. Transfer only missing, verified changes.
- Before publication, validate affected files and run the relevant tests. For Analytics or social sharing changes, run `npm run build` followed by `node scripts/check-analytics-build.mjs` to verify exactly one correct Open Graph and Twitter image on server-rendered Analytics URLs, including query parameters. Check the public image and page after deployment.
- Verify the pushed commit on `work` and its synchronization with Lovable. Do not confuse synchronization with publication: report whether the new version is actually deployed and verified on the public domain. Prefer direct repository changes over the Lovable agent when the owner requests no Lovable credits.
