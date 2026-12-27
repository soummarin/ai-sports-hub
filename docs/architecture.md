# Architecture

React 19 and TanStack Start (file-based routes, server functions), Tailwind 4, Supabase and the Vercel AI SDK. Files ending in `.server.ts` cannot be imported by browser code; the build fails if one is.

```
browser ── server functions ── src/lib/sports ── Jolpica, OpenLigaDB, openfootball
   │              └─────────── Supabase (as the signed-in user, so access rules apply)
   ├── POST /api/chat ── src/lib/ai ── sports data, then OpenRouter
   └── src/data/*.json ◄── ml/ (trained offline)
```

## Sports data: `src/lib/sports`

- `provider.server.ts` fetches and caches. It shares simultaneous requests, serves the last good copy marked as stale when a provider fails, then waits a minute before trying again.
- `f1.server.ts` and `football.server.ts` validate each provider's response and turn it into the shared shapes in `types.ts`.
- `hub.server.ts` builds what pages need: tables, events, calendar, search index and short briefs written by fixed rules.
- Every block of data carries a `SourceInfo` with its status, origin, coverage and time checked. `SourceBadge` displays it.

## AI: `src/lib/ai`

A request to `/api/chat` goes through these steps:

1. `chat-request.ts` validates it. Only user and assistant text is accepted, with size limits.
2. `rate-limit.server.ts` checks the caller and the daily cap.
3. `context.server.ts` works out which sports the question concerns and loads verified data. The browser can name a page to discuss, but its facts are always looked up on the server.
4. `prompt.ts` writes the instructions. Users can read them in the app under "View AI prompt".
5. `openrouter.server.ts` streams the answer and turns provider failures into clear messages.

The list of sources supplied to the model is sent with the answer and shown under it. Demo data is never passed to the model.

## Accounts and community

- `FavoritesProvider` is the single owner of favorites. Guest picks and each account have separate storage. If an account's saved list cannot be loaded, edits are blocked so it cannot be overwritten.
- Community points are counted by database triggers from unique votes. The browser cannot send a score or choose a public handle.
- Vote totals come from `get_community_totals()`, which returns counts and never who voted.
- Fantasy drafts are private to their owner and separate from the ranking.
- The ids in `src/lib/catalog.ts` match the `ranking_catalog` table and must not change, because saved votes point at them.
