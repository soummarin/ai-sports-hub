# Data sources

| Source                                                        | Used for                                        | Key      | Terms                                                |
| ------------------------------------------------------------- | ----------------------------------------------- | -------- | ---------------------------------------------------- |
| [Jolpica F1](https://github.com/jolpica/jolpica-f1)           | F1 standings, results, calendar, model training | None     | CC BY-NC-SA 4.0: credit, non-commercial, share alike |
| [OpenLigaDB](https://www.openligadb.de)                       | Bundesliga                                      | None     | ODbL 1.0: credit required                            |
| [openfootball](https://github.com/openfootball/football.json) | Premier League fallback                         | None     | Public domain                                        |
| [football-data.org](https://www.football-data.org)            | Premier League, if a key is set                 | Free key | See their terms                                      |

The credits in the footer are part of these terms, so keep them. The Jolpica licence also covers the data derived from it in `ml/data` and `src/data`. That rules out commercial use of those files.

## Things to know

- **Jolpica** allows 4 requests per second and 500 per hour. Requests are spaced and cached. It also refuses requests with Node's default client name, so the app sends a generic one.
- **Seasons** are worked out from the date. Between F1 seasons, the last standings stay up as final until the new season has results.
- **openfootball** is updated by volunteers. The app counts matches that should have a result but do not, and marks the table as out of date.
- **football-data.org** support follows their published format and is tested with sample responses. It has not been run with a real key.
- **In play** means kick-off has passed and the source has no final result yet. If the source is out of date, the app says "Result pending" instead.
- **Dates** are shown in the visitor's time zone, with the zone named.

## Adding a source

Write a parser that returns the shapes in `src/lib/sports/types.ts`, validate the response with zod, load it through `cached`, and describe it with `describeSource`. Add a parser test with a small sample.
