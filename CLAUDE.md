# ClinicDesk AI: instructions for Claude

Multi-tenant clinic-management SaaS. Next.js 16 App Router, React 19, TypeScript, plain CSS, npm.
Data is **demo, in-memory only** (resets on reload). Never describe it as production-ready.
Product decisions and engineering rules: `docs/product-requirements.md` (read it before larger changes).

@AGENTS.md

## Structure

- `src/app/<page>/page.tsx`: one route per section (Overview `/`, `/patients`, `/appointments`,
  `/doctors`, `/staff`). Pages stay thin: they resolve the clinic with `getCurrentClinic()` and
  render a feature's manager component inside `AppShell`.
- `src/features/<feature>/`: everything for one feature.
  - `types.ts` (records, inputs, error codes), `validation.ts` (pure, returns error codes),
    `validation-messages.ts` (the only place English wording lives), `utils.ts`,
    `mock-data.ts` (fictional sample records), `use-<feature>.ts` (data hook),
    `components/` (one `*-manager.tsx` owns UI state; the rest are presentational).
- `src/lib/demo-store/demo-data-provider.tsx`: the single shared demo store (React state).
- `src/lib/tenant/current-clinic.ts`: the clinic placeholder and `ClinicSettings` (locale, time zone).
- `src/lib/datetime.ts`: all date/time logic. Store UTC, display in the clinic's time zone.
- `src/components/ui/`: shared UI pieces and `ui.css`. Theme tokens in `src/app/theme.css`.
- `tests/`: vitest + Testing Library (jsdom).

## Data access rules

- **Hooks are the only way to read or write application data** (`usePatients`, `useAppointments`,
  `useDoctors` / `useManageDoctors`, `useStaff`). Components never call `useDemoData()` or touch
  the store directly. In the database phase only the hooks change.
- **Every data operation is filtered by `clinicId`**: reads return only that clinic's records,
  writes stamp or match `clinicId`, and lookups by ID must also match `clinicId`. A record from
  another clinic is treated as "not found", never edited, counted or revealed.
- Client-side scoping is not security. Real isolation will be database Row Level Security
  with the clinic resolved on the server. Never trust a clinic ID from the browser or a URL.
- Writes return a result (`{ ok: true, ... } | { ok: false, error: { code } }`) instead of
  throwing or failing silently. Errors are codes; wording goes in `validation-messages.ts`.
- Records with history are deactivated or archived, not deleted.
- No hard-coded locale, time zone or date format in logic: use the clinic's `ClinicSettings`.

## Commands (all must pass before work is reported as ready)

```bash
npm test            # vitest run
npx tsc --noEmit    # on a fresh clone, run `npm run build` (or `npx next typegen`) first,
                    # otherwise tsc errors on LayoutProps
npm run lint
npm run build       # needs network access to Google Fonts
```

Every changed rule needs a regression test, including a second-clinic test for anything
clinic-scoped. Never skip, weaken or delete a test to get green; if a rule change makes an old
test wrong, update it and say why. Only report results of commands you actually ran.

## Constraints

- Do not add dependencies, paid services, a database or authentication without discussing it first.
- Do not remove the Google / Geist fonts.
- Preserve the existing UI; no redesigns unless asked.
- Explain changes in plain language: the owner is learning.

## Git safety

- **Never commit, push, merge or open a pull request without the owner's explicit approval.**
- Work on a feature branch, never directly on `main`.
- Never force-push, reset, or discard someone's uncommitted work.
