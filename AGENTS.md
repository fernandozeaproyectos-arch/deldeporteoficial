# Project rules

- Keep reduced-branding rasterization in the existing Instagram logo embedding module and reference the original CDN asset elsewhere; this preserves the uploaded artwork without adding runtime downloads or dependencies.
- Share league names and logos through football-leagues and use LeagueSelector for fixture filters; this keeps calendar and results consistent with standings without changing their default queries.