# AI Sports Hub

A sports web app built around three things: open sports data that shows its source, an AI assistant that is given that data before it answers, and a Formula 1 podium model with a published track record. The interface is branded "Ultimate Fan AI".

This is a portfolio project, not a commercial service.

## Demo

![Demo of the main pages](docs/demo/demo.gif)

Recorded from the local app with live open data, without any key.

## What it does

| Area            | Data                                                                                                            | Status                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Formula 1       | Standings, results, calendar and driver pages from [Jolpica F1](https://github.com/jolpica/jolpica-f1)          | Real                                   |
| Bundesliga      | Table, scorers, fixtures and results from [OpenLigaDB](https://www.openligadb.de)                               | Real                                   |
| Premier League  | Fixtures and results from [openfootball](https://github.com/openfootball), or football-data.org with a free key | Real, often out of date without a key  |
| NBA and UFC     | Sample tables and matchups                                                                                      | Demo, labelled as such                 |
| F1 podium model | Trained and tested on 2012–2026 races                                                                           | Real, with its scores shown in the app |
| Sports GPT      | Any chat model on OpenRouter, given the data above                                                              | Needs your own key                     |
| Accounts        | Favorites, community votes, private Fantasy draft, alerts                                                       | Needs a Supabase project               |

Every table and event carries a badge: real, historical, out of date, demo or unavailable. When a source fails, the app shows the last good copy marked as out of date, or an error. It never fills the gap with made-up numbers.

## Run it

You need [Bun](https://bun.sh) 1.3 or later and Node 22 or later.

```sh
bun install
cp .env.example .env   # optional, skip if you already have one
bun run dev            # http://localhost:8080
```

No keys are required. Without them the sports pages, calendar, search and F1 model work, and AI and accounts say they are unavailable.

### Turn on the AI

1. Create a key at [openrouter.ai/keys](https://openrouter.ai/keys).
2. Put it in `.env` and pick a model from [openrouter.ai/models](https://openrouter.ai/models):

   ```sh
   OPENROUTER_API_KEY=your-key
   OPENROUTER_MODEL=openrouter/free
   ```

3. Restart the server.

The key is only read on the server. Guests get 8 requests per 10 minutes and signed-in users 30, with a daily cap for everyone set by `AI_DAILY_LIMIT`.

### Turn on accounts

1. Create a [Supabase](https://supabase.com) project and set the four `SUPABASE_*` and `VITE_SUPABASE_*` values in `.env`.
2. Run the files in `supabase/migrations` in order, with the Supabase CLI or the SQL editor. If your database already has the earlier ones, only run the ones it is missing.
3. Under Authentication > URL Configuration, allow `http://localhost:8080/**` and your production address.
4. Google sign-in is optional. The button only appears if the provider is enabled.

### Fresher Premier League data

Set `FOOTBALL_DATA_API_KEY` to a free key from [football-data.org](https://www.football-data.org/client/register).

## The F1 model

A logistic regression estimates each driver's chance of a podium from results before the race. Scores are from 47 races in 2025–2026 that it never saw while training:

| Method                        | Podium picks right | Log loss (lower is better) |
| ----------------------------- | ------------------ | -------------------------- |
| **Model, before the weekend** | 58.2%              | **0.245**                  |
| Championship order            | 58.2%              | 0.260                      |
| **Model, after qualifying**   | 66.7%              | **0.215**                  |
| Starting grid order           | 67.4%              | 0.233                      |

It gives better probabilities than the simple methods, but it does not name more podium finishers. [docs/ml-model.md](docs/ml-model.md) covers the method, how leakage is prevented and where it falls short.

## Checks

```sh
bun run check      # types, lint, unit and database tests, production build
bun run test:e2e   # browser tests on desktop and mobile sizes
bun run test:ml    # model feature tests (needs ml/requirements.txt)
```

Database tests run every migration in an in-process Postgres and try to break the access rules. Browser tests replace all outside services with fixed answers, so they need no keys and touch no real database. The first browser run needs `bunx playwright install chromium`.

## Deploy

`bun run build` creates a Node server in `.output`, and `bun run start` runs it. Set `NITRO_PRESET` to build for another host. Set `TRUST_PROXY=true` only if your proxy overwrites `X-Forwarded-For`.

## Known limits

- NBA and UFC have no real data, because no free and reliable source was found.
- The free Premier League source can be months behind on results.
- Match status is derived from kick-off time and the source's results. This is not live scoring.
- The AI can still be wrong. It is told to use only supplied data for current facts, but a model may not follow that perfectly.
- Rate limits and caches live in memory, so they reset on restart and are not shared between instances.
- Avatars and achievement counters are stored in the browser, not the account.
- Community picks are sample questions. Points count participation, not correct answers.

## More

- [Architecture](docs/architecture.md)
- [Data sources and licences](docs/data-sources.md)
- [F1 model](docs/ml-model.md)
