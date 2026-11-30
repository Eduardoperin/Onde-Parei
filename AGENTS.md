<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- App state (active spot, history, settings) lives in `src/lib/parking-store.ts`, a localStorage-backed store read via `useSyncExternalStore` with an empty server snapshot — keeps the app offline-first and SSR-safe without a backend.
- Pages that render stored data gate on `useHydrated()` so SSR output never depends on localStorage.
- Device sensors are wrapped in hooks (`use-live-tracking`, `use-heading`) that surface real errors instead of faking data; pure tracking math lives in `src/lib/tracking.ts` so it stays unit-tested.
- The Google Maps view (`CarMap`) is wrapped in its own error boundary and listens for `gm_authFailure` — a map failure must never break compass/distance guidance.
- Installability is manifest-only (`public/manifest.webmanifest`); no service worker unless offline caching is explicitly requested.
