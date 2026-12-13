# Talent and correspondent release checklist
Do not merge, publish or migrate production before explicit authorization. Keep Lovable connected to work until after the real live coverage.
- Compare feature branch against latest work; reconcile changes without overwriting live/RSS/Instagram fixes.
- Regenerate TanStack route tree; install using repository lockfile; build, typecheck and run existing tests.
- Inspect directory/profile/project/live layouts on mobile and desktop, using authentic authorized images.
- Apply docs/pending-migrations/talent-program.sql only to isolated test DB first; regenerate Supabase types and register migration in the actual Drizzle workflow.
- Test anon and every non-admin role cannot list, edit or export applications or invoke private RPC; admin can.
- Test closed/default-disabled, expired, duplicate email, concurrent submissions, global hourly ceiling, invalid fields, consent, honeypot, CSV formula injection.
- Add per-client abuse protection using trusted runtime identity or challenge; global ceiling alone is insufficient and can deny legitimate users.
- Confirm all five placements toggle correctly; inspect landing headline, mobile layout, form feedback and privacy notice. Add retention/deletion procedure and review legal notice before accepting real data.
- Test selected candidate invitation workflow; currently links to existing correspondent admin, not automatic invitation.
- Verify existing public pages, navigation, ads, live activation/extension/end, RSS and Instagram without triggering real posts.
- Provide preview, test results, migration and rollback plan. No production changes without explicit approval.
