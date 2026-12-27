import { expect, test as base, type Page } from "@playwright/test";

const YEAR = new Date().getUTCFullYear();
const NO_AI = "http://localhost:4174";

// Gives every test its own address for the rate limiter, and fails on page errors.
const test = base.extend<{ guard: void }>({
  guard: [
    async ({ page, context }, use) => {
      const octet = () => Math.floor(Math.random() * 254) + 1;
      await context.setExtraHTTPHeaders({
        "x-forwarded-for": `10.${octet()}.${octet()}.${octet()}`,
      });
      await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
      await page.route("https://supabase.test/**", supabaseInBrowser);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function supabaseInBrowser(route: Parameters<Parameters<Page["route"]>[1]>[0]) {
  const request = route.request();
  const url = new URL(request.url());
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
  if (request.method() === "OPTIONS") return route.fulfill({ status: 200, headers });
  if (url.pathname.endsWith("/settings"))
    return route.fulfill({ headers, json: { external: { google: false } } });
  if (url.pathname.endsWith("/signup"))
    return route.fulfill({ headers, json: { id: "new", identities: [] } });
  if (url.pathname.endsWith("/token")) {
    const { email, password } = request.postDataJSON() as { email: string; password: string };
    if (password === "wrong-password")
      return route.fulfill({ status: 400, headers, json: { msg: "Invalid login credentials" } });
    const id = `id-${email.split("@")[0]}`;
    const exp = Math.floor(Date.now() / 1000) + 3600;
    return route.fulfill({
      headers,
      json: {
        access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp, role: "authenticated" })}.${encode({})}`,
        refresh_token: "r",
        token_type: "bearer",
        expires_in: 3600,
        expires_at: exp,
        user: { id, email, aud: "authenticated", created_at: new Date().toISOString() },
      },
    });
  }
  return route.fulfill({ status: 204, headers });
}

/** Opens a page and waits until React has taken over, so clicks are not lost. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function signIn(page: Page, name: string) {
  await open(page, "/auth");
  await page.getByLabel("Email").fill(`${name}@example.com`);
  await page.getByLabel("Password").fill("correct-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe("pages", () => {
  for (const [path, heading] of [
    ["/", /Ada Swift|SC Freiburg/],
    ["/f1", "Formula 1"],
    ["/football", "Football"],
    ["/nba", "NBA"],
    ["/ufc", "UFC"],
    ["/calendar", "Calendar"],
    ["/predictions", "Predictions"],
    ["/debates", "Debates"],
    ["/debates/0", /Messi vs Ronaldo/],
    ["/chat", "Sports GPT"],
    ["/search", "Search"],
    ["/onboarding", "Who do you follow?"],
    ["/auth", "Sign in"],
    ["/leaderboard", "Leaderboard"],
    ["/fantasy", "Fantasy Draft"],
    [`/match/f1-${YEAR}-2`, "Testland Grand Prix 2"],
    ["/match/bl1-1", "SC Freiburg vs FC Bayern München"],
    ["/driver/ada", "Ada Swift"],
    ["/team/bl1-sc-freiburg", "SC Freiburg"],
  ] as const) {
    test(`${path} renders without overflow`, async ({ page }) => {
      await open(page, path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeAttached();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test("unknown events show a not-found page", async ({ page }) => {
    await open(page, "/match/nope-1");
    await expect(page.getByRole("heading", { name: "Signal lost" })).toBeVisible();
  });

  test("numeric search terms do not crash", async ({ page }) => {
    await open(page, "/search?q=76");
    await expect(page.getByRole("searchbox")).toHaveValue("76");
    await open(page, "/calendar?q=76");
    await expect(page.getByRole("searchbox")).toHaveValue("76");
  });
});

test.describe("honest data", () => {
  test("current, stale and demo data are labelled differently", async ({ page }) => {
    await open(page, "/f1");
    const main = page.getByRole("main");
    await expect(main.getByText("Real data").first()).toBeVisible();
    await expect(main.getByRole("row", { name: /Ada Swift/ })).toContainText("50");

    await open(page, "/football");
    await page.getByRole("button", { name: "Premier League" }).click();
    await expect(main.getByText("Out of date").first()).toBeVisible();

    await open(page, "/nba");
    await expect(main.getByText("Demo", { exact: true }).first()).toBeVisible();
    await expect(main.getByText("Real data")).toHaveCount(0);
  });

  test("the calendar lists upcoming events only", async ({ page }) => {
    await open(page, "/calendar?sport=f1");
    const main = page.getByRole("main");
    await expect(main.getByText("Testland Grand Prix 3").first()).toBeVisible();
    await expect(main.getByText("Testland Grand Prix 2")).toHaveCount(0);
    await page.getByRole("button", { name: "UFC" }).click();
    await expect(main.getByText(/No UFC schedule is connected/)).toBeVisible();
  });

  test("debates show counted votes", async ({ page }) => {
    await open(page, "/debates");
    await expect(page.getByText("4 votes")).toBeVisible();
    await expect(page.getByText("Messi 75%")).toBeVisible();
    await expect(page.getByText("No votes yet.")).toHaveCount(3);
  });
});

test.describe("Sports GPT", () => {
  const ask = async (page: Page, question: string) => {
    await page.getByLabel("Your question").fill(question);
    await page.getByRole("button", { name: "Send" }).click();
  };

  test("answers from verified data and lists it", async ({ page }) => {
    await open(page, "/chat");
    await ask(page, "Who leads the F1 championship?");
    await expect(page.getByText("Verified leader: Ada Swift with 50.")).toBeVisible();
    await expect(page.getByText(/Data supplied: Jolpica F1/)).toBeVisible();
  });

  test("shows provider failures and empty answers", async ({ page }) => {
    await open(page, "/chat");
    await ask(page, "busy");
    await expect(page.getByRole("alert")).toContainText("provider is busy");
    await ask(page, "say nothing");
    await expect(page.getByRole("alert")).toContainText("empty answer");
    await ask(page, "connection drops");
    await expect(page.getByRole("alert")).toContainText("connection was lost");
  });

  test("limits guests", async ({ request }) => {
    // Each project gets its own address, since both share one server.
    const address = `192.0.2.${test.info().project.name === "mobile" ? 2 : 1}`;
    const data = { messages: [{ role: "user", parts: [{ type: "text", text: "F1?" }] }] };
    const statuses: number[] = [];
    for (let i = 0; i < 9; i += 1) {
      const response = await request.post("/api/chat", {
        headers: { "x-forwarded-for": address },
        data,
      });
      statuses.push(response.status());
    }
    expect(statuses).toEqual([...Array<number>(8).fill(200), 429]);
    expect((await request.post("/api/chat", { data: "{" })).status()).toBe(400);
  });

  test("says so when no key is configured", async ({ page, request }) => {
    await open(page, `${NO_AI}/chat`);
    await expect(page.getByText(/AI is unavailable/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send" })).toBeDisabled();
    expect((await request.post(`${NO_AI}/api/chat`, { data: {} })).status()).toBe(503);
  });

  test("explains a match from its page", async ({ page }) => {
    await open(page, `/match/f1-${YEAR}-2`);
    await page.getByRole("button", { name: "Generate" }).click();
    await expect(page.getByText(/Verified leader: Ada Swift/)).toBeVisible();
  });
});

test.describe("accounts and favorites", () => {
  const pick = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
  const unique = (name: string) => `${name}${Math.random().toString(36).slice(2, 8)}`;

  test("guest picks move to a new account and not to the next person", async ({ page }) => {
    await open(page, "/onboarding");
    await pick(page, "Arsenal").click();
    await page.reload();
    await expect(pick(page, "Arsenal")).toHaveAttribute("aria-pressed", "true");

    await signIn(page, unique("first"));
    await open(page, "/onboarding");
    await expect(page.getByText("Saved to your account")).toBeVisible();
    await expect(pick(page, "Arsenal")).toHaveAttribute("aria-pressed", "true");

    await page.evaluate(() => {
      for (const key of Object.keys(localStorage))
        if (key.startsWith("sb-")) localStorage.removeItem(key);
    });
    await open(page, "/onboarding");
    await expect(pick(page, "Arsenal")).toHaveAttribute("aria-pressed", "false");
    await signIn(page, unique("second"));
    await open(page, "/onboarding");
    await expect(page.getByText("Saved to your account")).toBeVisible();
    await expect(pick(page, "Arsenal")).toHaveAttribute("aria-pressed", "false");
  });

  test("one change makes one save", async ({ page }) => {
    await signIn(page, unique("saver"));
    await open(page, "/onboarding");
    await expect(page.getByText("Saved to your account")).toBeVisible();
    let saves = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("_serverFn")) saves += 1;
    });
    await pick(page, "Ferrari").click();
    await expect(page.getByText("Saved to your account")).toBeVisible();
    await page.waitForTimeout(1000);
    expect(saves).toBe(1);
  });

  test("a failed load blocks edits instead of overwriting the account", async ({ page }) => {
    await signIn(page, "bad");
    await open(page, "/onboarding");
    await expect(page.getByText("Your saved favorites could not be loaded")).toBeVisible();
    await expect(pick(page, "Arsenal")).toBeDisabled();
  });

  test("sign-up and sign-in explain what happened", async ({ page }) => {
    await open(page, "/auth");
    await page.getByLabel("Email").fill("fan@example.com");
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("Invalid login credentials");
    await page.getByRole("button", { name: "Need an account? Sign up" }).click();
    await page.getByLabel("Password").fill("long-enough");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/Check fan@example.com for a confirmation link/)).toBeVisible();
  });

  test("profile is reachable and its dialogs close with Escape", async ({ page, isMobile }) => {
    await signIn(page, unique("profile"));
    if (isMobile) await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Profile" }).first().click();
    await page.getByRole("button", { name: "Change avatar" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
