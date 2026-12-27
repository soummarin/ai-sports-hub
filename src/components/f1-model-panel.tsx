import { useState } from "react";
import { Link } from "@tanstack/react-router";
import model from "@/data/f1-model.json";
import nextRace from "@/data/f1-next-race.json";

const percent = (value: number) => `${Math.round(value * 100)}%`;
const races = [...model.backtest].reverse();

type NextPrediction = {
  status: "predicted";
  race: string;
  date: string;
  drivers: { id: string; name: string; team: string; probability: number }[];
};

function NextRace() {
  const prediction = nextRace as unknown as NextPrediction | { status: "none-scheduled" };
  // A saved prediction is only shown until its race day has passed.
  const isCurrent =
    prediction.status === "predicted" &&
    prediction.date >= new Date(Date.now() - 24 * 60 * 60_000).toISOString().slice(0, 10);
  if (!isCurrent || prediction.status !== "predicted") {
    return (
      <p className="rounded-md border border-dashed border-border bg-card p-5 text-sm text-muted-foreground">
        There is no upcoming race to predict: the data source had no scheduled Grand Prix when this
        was checked on {nextRace.checkedAt.slice(0, 10)}. Below is how the model did on races it was
        not trained on.
      </p>
    );
  }
  return (
    <div className="space-y-3 rounded-md border border-accent/40 bg-accent/5 p-5">
      <h3 className="font-semibold">
        {prediction.race}, {prediction.date}
      </h3>
      <ol className="space-y-2">
        {prediction.drivers.slice(0, 8).map((d) => (
          <li key={d.id}>
            <Bar label={`${d.name} (${d.team})`} value={d.probability} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Bar({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="text-xs">
      <div className="flex justify-between gap-3">
        <span className={strong ? "font-semibold" : ""}>{label}</span>
        <span className="font-mono">{percent(value)}</span>
      </div>
      <div className="mt-1 h-1.5 bg-secondary" aria-hidden>
        <div
          className={strong ? "h-full bg-accent" : "h-full bg-muted-foreground/60"}
          style={{ width: percent(value) }}
        />
      </div>
    </div>
  );
}

function Backtest() {
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<"preWeekend" | "postQualifying">("preWeekend");
  const race = races[index];
  if (!race) return null;
  const drivers = [...race.drivers].sort((a, b) => b[stage] - a[stage]);
  const hits = drivers.slice(0, 3).filter((d) => d.finished <= 3).length;
  return (
    <section className="space-y-4 rounded-md border border-border bg-card p-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex-1 space-y-1 text-xs font-semibold">
          Race the model had never seen
          <select
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
            className="block w-full rounded-sm border border-border bg-background px-3 py-2 text-sm font-normal"
          >
            {races.map((r, i) => (
              <option key={`${r.season}-${r.round}`} value={i}>
                {r.season} · {r.race}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs font-semibold">
          Prediction made
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value as typeof stage)}
            className="block rounded-sm border border-border bg-background px-3 py-2 text-sm font-normal"
          >
            <option value="preWeekend">Before the weekend</option>
            <option value="postQualifying">After qualifying</option>
          </select>
        </label>
      </div>
      <p className="text-sm" aria-live="polite">
        {hits} of its top 3 picks finished on the podium.{" "}
        <Link
          to="/match/$id"
          params={{ id: `f1-${race.season}-${race.round}` }}
          className="text-accent underline underline-offset-2"
        >
          Full result
        </Link>
      </p>
      <ul className="space-y-3">
        {drivers.map((d) => (
          <li key={d.id}>
            <Bar
              label={`${d.name} · finished P${d.finished}${d.finished <= 3 ? " (podium)" : ""}`}
              value={d[stage]}
              strong={d.finished <= 3}
            />
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Highlighted bars are drivers who really reached the podium. The list shows the model&apos;s
        six highest-rated drivers plus any podium finisher it rated lower.
      </p>
    </section>
  );
}

function Scores() {
  const rows = [
    ["Model, before the weekend", model.preWeekend.test, true],
    ["Championship order only", model.baselines["Championship order only"], false],
    ["Same chance for every driver", model.baselines["Same chance for every driver"], false],
    ["Model, after qualifying", model.postQualifying.test, true],
    [
      "Grid order only (after qualifying)",
      model.baselines["Grid order only (after qualifying)"],
      false,
    ],
  ] as const;
  return (
    <section className="space-y-3 rounded-md border border-border bg-card p-5">
      <h3 className="font-semibold">
        Scores on {model.splits.test.races} unseen races ({model.splits.test.seasons})
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Model scores compared with simple baselines</caption>
          <thead className="text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="py-2 text-left font-medium">
                Method
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                Podium picks right
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                Log loss
              </th>
              <th scope="col" className="hidden py-2 pl-3 text-right font-medium sm:table-cell">
                Brier
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, score, isModel]) => (
              <tr key={name} className="border-t border-border/60">
                <th
                  scope="row"
                  className={`py-2 text-left ${isModel ? "font-semibold text-accent" : "font-normal"}`}
                >
                  {name}
                </th>
                <td className="py-2 pl-3 text-right font-mono">
                  {(score.top3Precision * 100).toFixed(1)}%
                </td>
                <td className="py-2 pl-3 text-right font-mono">{score.logLoss.toFixed(3)}</td>
                <td className="hidden py-2 pl-3 text-right font-mono sm:table-cell">
                  {score.brier.toFixed(3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Lower log loss and Brier scores mean better probabilities. The model gives better
        probabilities than championship order, but picks the podium no more often. After qualifying,
        simply reading the starting grid is about as good.
      </p>
    </section>
  );
}

function Weights() {
  const { coefficients } = model.preWeekend;
  const largest = Math.max(...coefficients.map((c) => Math.abs(c.weight)));
  return (
    <section className="space-y-3 rounded-md border border-border bg-card p-5">
      <h3 className="font-semibold">What moves the pre-weekend prediction</h3>
      <ul className="space-y-3">
        {coefficients.map((c) => (
          <li key={c.feature} className="text-xs">
            <div className="flex justify-between gap-3">
              <span>{c.label}</span>
              <span className="font-mono">{c.weight.toFixed(2)}</span>
            </div>
            <div className="mt-1 h-1.5 bg-secondary" aria-hidden>
              <div
                className="h-full bg-accent/70"
                style={{ width: percent(Math.abs(c.weight) / largest) }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Weights of a logistic regression on standardised inputs. For average finish and grid,
        negative is expected: a lower number is a better result. The inputs overlap, so single
        weights should not be read as causes.
      </p>
    </section>
  );
}

export function F1ModelPanel() {
  return (
    <section className="space-y-5" aria-labelledby="f1-model">
      <div className="space-y-2">
        <h2 id="f1-model" className="text-2xl font-bold tracking-tight">
          F1 podium model
        </h2>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Estimates each driver&apos;s chance of finishing in the top three. Trained on{" "}
          {model.splits.train.races} races from {model.splits.train.seasons}, with settings chosen
          on {model.splits.validation.seasons}. It was then refitted on both and scored on{" "}
          {model.splits.test.seasons}, which it had never seen. Data:{" "}
          <a
            href="https://github.com/jolpica/jolpica-f1"
            className="text-accent underline underline-offset-2"
          >
            Jolpica F1
          </a>
          , through {model.dataThrough}.
        </p>
      </div>
      <NextRace />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Backtest />
        <div className="space-y-5">
          <Scores />
          <Weights />
        </div>
      </div>
    </section>
  );
}
