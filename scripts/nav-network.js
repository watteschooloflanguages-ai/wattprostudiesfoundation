#!/usr/bin/env node
/**
 * Navigation and network tests in a real (headless) browser, against a RUNNING demo-mode build.
 *
 *   npm i --no-save playwright-core && npx playwright-core install chromium-headless-shell
 *   node scripts/nav-network.js [http://localhost:3000]
 *
 * (If playwright-core lives elsewhere, set PLAYWRIGHT_PATH to its folder.)
 *
 * Network: every page for every kind of user loads with no failed request, contacts no outside
 * company, and has no broken image; page weight; behaviour on a slow connection, when the
 * connection drops while a form is being sent, when the server fails, and when a session expires.
 *
 * Navigation: main menu, mobile menu, keyboard, back and forward, anchors under the fixed header,
 * sign-in redirects, role redirects, and what the Back button shows after signing out.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright-core");

const ROOT = path.join(__dirname, "..");
const B = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const demoFile = path.join(ROOT, "demo.config.json");
const demo = fs.existsSync(demoFile) ? JSON.parse(fs.readFileSync(demoFile, "utf8")) : {};
const PW = process.env.DEMO_PASSWORD || demo.password;
const NEEDS_DEMO = "This test signs in as the sample accounts, so it needs a copy of the site running in demo mode.\nDemo mode is off in this project. Run:  bash scripts/with-demo-copy.sh   (see Tests in the README).";
if (!PW) {
  console.error(NEEDS_DEMO);
  process.exit(2);
}
const env = fs.existsSync(path.join(ROOT, ".env")) ? fs.readFileSync(path.join(ROOT, ".env"), "utf8") : "";
const DB = process.env.DATABASE_URL || (env.match(/^DATABASE_URL=(.+)$/m) || [])[1];
const sql = (q) => (DB ? execFileSync("psql", [DB, "-At", "-c", q], { encoding: "utf8" }).trim() : "");
const TAG = Date.now().toString(36);

const results = [];
const ok = (name, pass, detail = "") => {
  results.push(!!pass);
  console.log((pass ? "PASS  " : "FAIL  ") + name + (!pass && detail ? `   [${detail}]` : ""));
};
const note = (text) => console.log("      " + text);
const section = async (title, fn) => {
  console.log(`\n== ${title}`);
  try {
    await fn();
  } catch (e) {
    ok(`${title}: ran to the end`, false, String(e.message || e).split("\n")[0].slice(0, 300));
  }
};
const where = (page) => {
  const u = new URL(page.url());
  return u.pathname + u.search;
};
const kb = (n) => Math.round(n / 1024);

const NAV = [
  ["Home", "/"],
  ["About Us", "/about"],
  ["Training Partner", "/training-partner"],
  ["Application", "/application"],
  ["Join Membership", "/membership"],
  ["Contact Us", "/contact"],
];
const PUBLIC = ["/", "/about", "/training-partner", "/application", "/membership", "/membership/bronze", "/membership/affiliate", "/membership/beneficiary", "/donate", "/contact", "/faqs", "/affiliates", "/volunteer", "/login", "/forgot-password", "/terms", "/privacy"];
const ADMIN_TABS = ["overview", "members", "messages", "affiliates", "applications", "volunteers", "access", "payments", "complimentary", "content", "settings", "audit"];
const DESKTOP = { width: 1280, height: 900 };
const PHONE = { width: 390, height: 844 };

async function signIn(page, email, next = "") {
  await page.goto(B + "/login" + (next ? `?next=${encodeURIComponent(next)}` : ""));
  await page.getByLabel("Email or username").fill(email);
  await page.locator("input[name=password]").fill(PW);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !new URL(u).pathname.startsWith("/login"), { timeout: 20000 });
}

(async () => {
  const loginPage = await fetch(B + "/login").then((r) => r.text()).catch(() => "");
  if (!loginPage.includes("Demo accounts")) {
    console.error(NEEDS_DEMO);
    process.exit(2);
  }
  const browser = await chromium.launch();
  const started = sql("select now()");
  const states = {};

  await section("Sign-in for each kind of user", async () => {
    for (const [role, email] of [["member", "member@demo.test"], ["affiliate", "affiliate@demo.test"], ["admin", "admin@demo.test"]]) {
      const ctx = await browser.newContext({ viewport: DESKTOP });
      const page = await ctx.newPage();
      await signIn(page, email);
      states[role] = await ctx.storageState();
      await ctx.close();
    }
    ok("member, affiliate and administrator can all sign in through the browser", Object.keys(states).length === 3);
  });

  /* ------------------------------------------------------------------ network */

  await section("Network: every page, for every kind of user", async () => {
    const rows = [];
    const problems = { failed: [], status: [], outside: [], broken: [], errors: [], format: [] };
    const run = async (role, url) => {
      const ctx = await browser.newContext({ viewport: DESKTOP, ...(states[role] ? { storageState: states[role] } : {}) });
      const page = await ctx.newPage();
      const m = { requests: 0, bytes: 0, background: 0, backgroundBytes: 0 };
      const pending = [];
      page.on("console", (msg) => msg.type() === "error" && problems.errors.push(`${url}: ${msg.text().slice(0, 140)}`));
      page.on("pageerror", (e) => problems.errors.push(`${url}: ${String(e).slice(0, 140)}`));
      page.on("requestfailed", (r) => problems.failed.push(`${url}: ${r.url().replace(B, "").slice(0, 90)} (${r.failure()?.errorText})`));
      page.on("requestfinished", (r) =>
        pending.push(
          (async () => {
            const res = await r.response();
            const sizes = await r.sizes().catch(() => null);
            const size = sizes ? sizes.responseBodySize + sizes.responseHeadersSize : 0;
            m.requests += 1;
            m.bytes += size;
            const host = new URL(r.url()).host;
            if (host !== new URL(B).host) problems.outside.push(`${url}: ${host}`);
            // Requests the site makes in the background to get the next pages ready.
            if (r.headers()["rsc"] !== undefined) {
              m.background += 1;
              m.backgroundBytes += size;
            }
            if (res && res.status() >= 400) problems.status.push(`${url}: ${res.status()} ${r.url().replace(B, "").slice(0, 90)}`);
            const type = res ? (res.headers()["content-type"] || "").split(";")[0] : "";
            if (r.url().includes("/_next/image") && !["image/webp", "image/avif"].includes(type)) problems.format.push(`${url}: ${type}`);
          })(),
        ),
      );
      await page.goto(B + url, { waitUntil: "networkidle" });
      await Promise.all(pending);
      const first = { ...m };
      // Scroll the whole page so images further down are requested too.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) {
          window.scrollTo({ top: y, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 50));
        }
      });
      await page.waitForLoadState("networkidle");
      await Promise.all(pending);
      const broken = await page.evaluate(() => [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => (i.currentSrc || i.src).slice(-70)));
      broken.forEach((b) => problems.broken.push(`${url}: ${b}`));
      rows.push({ role, url, first, total: { ...m } });
      await ctx.close();
    };
    for (const u of PUBLIC) await run("visitor", u);
    for (const u of ["/dashboard"]) await run("member", u);
    for (const u of ["/dashboard", "/dashboard/affiliate"]) await run("affiliate", u);
    for (const t of ADMIN_TABS) await run("admin", `/admin?tab=${t}`);

    ok(`${rows.length} page loads: no request failed`, problems.failed.length === 0, problems.failed.slice(0, 4).join(" | "));
    ok("no page asked the server for something that is missing or broken (no 4xx/5xx)", problems.status.length === 0, problems.status.slice(0, 4).join(" | "));
    ok("no page contacts any outside company on load (fonts, videos and images all come from this site)", problems.outside.length === 0, [...new Set(problems.outside)].slice(0, 4).join(" | "));
    ok("no broken images anywhere, including further down each page", problems.broken.length === 0, problems.broken.slice(0, 4).join(" | "));
    ok("no errors in the browser console", problems.errors.length === 0, problems.errors.slice(0, 3).join(" | "));
    ok("photographs are delivered in a compact modern format", problems.format.length === 0, problems.format.slice(0, 3).join(" | "));

    const visitor = rows.filter((r) => r.role === "visitor");
    const heaviest = [...visitor].sort((a, b) => b.total.bytes - a.total.bytes)[0];
    const avg = (f) => Math.round(visitor.reduce((t, r) => t + f(r), 0) / visitor.length);
    note(`public pages, first screen: average ${avg((r) => kb(r.first.bytes))} kB in ${avg((r) => r.first.requests)} requests`);
    note(`heaviest public page, fully scrolled: ${heaviest.url} at ${kb(heaviest.total.bytes)} kB`);
    note(`background requests to prepare other pages: average ${avg((r) => r.first.background)} per page view, ${avg((r) => kb(r.first.backgroundBytes))} kB`);
    for (const r of rows.filter((r) => ["/", "/training-partner", "/dashboard", "/admin?tab=overview"].includes(r.url) && r.role !== "affiliate")) {
      note(`${r.role.padEnd(8)} ${r.url.padEnd(22)} first screen ${String(kb(r.first.bytes)).padStart(4)} kB / ${r.first.requests} requests; whole page ${kb(r.total.bytes)} kB; background ${r.first.background} requests / ${kb(r.first.backgroundBytes)} kB`);
    }
    ok("first screen of the homepage is under 600 kB (affordable on mobile data)", kb(rows[0].first.bytes) < 600, `${kb(rows[0].first.bytes)} kB`);
    ok("background requests stay small (under 150 kB per page view)", avg((r) => kb(r.first.backgroundBytes)) < 150, `${avg((r) => kb(r.first.backgroundBytes))} kB`);
  });

  await section("Network: slow mobile connection (about 400 kbit/s, 300 ms delay)", async () => {
    const ctx = await browser.newContext({ viewport: PHONE, isMobile: true });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (200 * 1024) / 8 });
    const t0 = Date.now();
    await page.goto(B + "/", { waitUntil: "commit", timeout: 90000 });
    await page.waitForSelector("h1", { timeout: 90000 });
    const readable = Date.now() - t0;
    await page.waitForLoadState("load", { timeout: 120000 });
    const loaded = Date.now() - t0;
    note(`homepage on a slow connection: headline readable after ${(readable / 1000).toFixed(1)} s, fully loaded after ${(loaded / 1000).toFixed(1)} s`);
    ok("headline is readable within 5 seconds on a slow connection", readable < 5000, `${readable} ms`);

    await page.waitForLoadState("networkidle", { timeout: 120000 });
    // A much slower answer from here on (1.5 s each way), as on a weak signal.
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 1500, downloadThroughput: (400 * 1024) / 8, uploadThroughput: (200 * 1024) / 8 });
    await page.getByRole("button", { name: "Open menu" }).click();
    const t1 = Date.now();
    await page.locator("#mobile-menu").getByRole("link", { name: "About Us", exact: true }).click();
    await page.waitForTimeout(350);
    const feedback = await page.evaluate(() => {
      const bar = document.querySelector("[data-nav-progress]");
      return !!bar && bar.getBoundingClientRect().width > 0 && getComputedStyle(bar).opacity !== "0";
    });
    await page.waitForURL((u) => new URL(u).pathname === "/about", { timeout: 60000 });
    await page.waitForSelector("h1");
    const nav = Date.now() - t1;
    note(`tapping a menu link on a slow connection: next page appears after ${(nav / 1000).toFixed(1)} s`);
    ok("tapping a link gives immediate feedback (a progress bar) while the next page loads", feedback, "nothing on screen changed in the first 350 ms after the tap");
    await ctx.close();
  });

  await section("Network: connection drops or the server fails while a form is being sent", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    const crashes = [];
    page.on("pageerror", (e) => crashes.push(String(e).slice(0, 160)));
    await page.goto(B + "/application", { waitUntil: "networkidle" });
    const email = `net${TAG}@e2e.test.invalid`;
    await page.locator("input[name=fullName]").fill("Network Tester");
    await page.locator("input[name=phone]").fill("0240000000");
    await page.locator("input[name=email]").fill(email);
    await page.locator("input[name=categories]").first().check();
    await page.locator("textarea[name=courseNames]").fill("Introduction to networking");
    await page.locator("input[name=institution]").fill("None");
    await page.locator("input[name=applicantStatus][value=student]").check();
    await page.locator("select[name=optionId]").selectOption({ index: 1 });
    await page.locator("input[name=consent]").check();
    const form = page.locator("main form").first();
    const submit = form.locator("button[type=submit]");
    const state = async () => ({
      crashed: (await page.locator("body").innerText()).includes("Application error") || (await page.locator("input[name=fullName]").count()) === 0,
      kept: (await page.locator("input[name=fullName]").count()) ? await page.locator("input[name=fullName]").inputValue() : "",
      alert: (await form.locator("[role=alert]").count()) ? await form.locator("[role=alert]").first().innerText() : "",
      buttonReady: (await submit.count()) ? await submit.isEnabled() : false,
    });

    await ctx.setOffline(true);
    await submit.click();
    await page.waitForTimeout(2500);
    let s = await state();
    ok("connection lost while sending: the page does not crash and nothing typed is lost", !s.crashed && s.kept === "Network Tester", JSON.stringify(s).slice(0, 200));
    ok("connection lost while sending: a plain message says it was not sent and to try again", /not sent|connection/i.test(s.alert) && s.buttonReady, `message: "${s.alert.slice(0, 100)}", button ready: ${s.buttonReady}`);
    await ctx.setOffline(false);

    if (!s.crashed) {
      await page.route("**/application", (route) => (route.request().method() === "POST" ? route.fulfill({ status: 500, contentType: "text/plain", body: "Internal Server Error" }) : route.continue()));
      await submit.click();
      await page.waitForTimeout(2500);
      s = await state();
      ok("server error while sending: the page does not crash, the form is kept and a message is shown", !s.crashed && s.kept === "Network Tester" && s.alert.length > 0 && s.buttonReady, JSON.stringify(s).slice(0, 200));
      await page.unroute("**/application");
    }
    if (!s.crashed) {
      await submit.click();
      await page.waitForSelector("main form [role=status]", { timeout: 15000 });
      ok("once the connection is back, pressing the button again sends the form, exactly once", sql(`select count(*) from applications where email='${email}'`) === "1", sql(`select count(*) from applications where email='${email}'`));
    }
    ok("no script errors were thrown during any of this", crashes.length === 0, crashes.slice(0, 2).join(" | "));
    await ctx.close();
  });

  await section("Network: forms before the page's scripts have arrived, or with scripts switched off", async () => {
    const urls = [];
    let ctx = await browser.newContext({ viewport: DESKTOP, javaScriptEnabled: false });
    let page = await ctx.newPage();
    page.on("request", (r) => urls.push(r.url()));
    await page.goto(B + "/login");
    await page.fill("input[name=identifier]", "member@demo.test");
    await page.fill("input[name=password]", "wrong-password-9");
    await page.click("main form button[type=submit]");
    await page.waitForLoadState("load");
    ok("scripts off: a wrong password comes back with the error shown on the form", (await page.locator("main form [role=alert]").count()) === 1 && new URL(page.url()).search === "", page.url());
    await page.fill("input[name=identifier]", "member@demo.test");
    await page.fill("input[name=password]", PW);
    await page.click("main form button[type=submit]");
    await page.waitForLoadState("load");
    ok("scripts off: sign-in still works", new URL(page.url()).pathname === "/dashboard", page.url());
    await ctx.close();

    ctx = await browser.newContext({ viewport: PHONE });
    page = await ctx.newPage();
    page.on("request", (r) => urls.push(r.url()));
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue();
    });
    await page.goto(B + "/login", { waitUntil: "domcontentloaded" });
    await page.fill("input[name=identifier]", "member@demo.test");
    await page.fill("input[name=password]", PW);
    await page.click("main form button[type=submit]");
    await page.waitForURL((u) => new URL(u).pathname === "/dashboard", { timeout: 20000 }).catch(() => {});
    ok("slow connection: pressing Sign in before the page has finished loading still signs in", new URL(page.url()).pathname === "/dashboard", page.url());
    ok("a password never appears in any address, in any of these cases", !urls.some((u) => /password=|identifier=/.test(u)));
    await ctx.close();

    ctx = await browser.newContext({ viewport: DESKTOP, storageState: states.member });
    page = await ctx.newPage();
    await page.goto(B + "/dashboard", { waitUntil: "networkidle" });
    await page.locator("#support input[name=subject]").fill(`Double click ${TAG}`);
    await page.locator("#support textarea[name=body]").fill("Pressed twice in a hurry.");
    await page.locator("#support button[type=submit]").dblclick();
    await page.waitForSelector("#support [role=status]", { timeout: 15000 });
    await page.waitForTimeout(600);
    ok("pressing a button twice in a hurry sends the form once, not twice", sql(`select count(*) from messages where subject='Double click ${TAG}'`) === "1", sql(`select count(*) from messages where subject='Double click ${TAG}'`));
    await ctx.close();
  });

  await section("Network: session expires while a member has the dashboard open", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP, storageState: states.member });
    const page = await ctx.newPage();
    await page.goto(B + "/dashboard", { waitUntil: "networkidle" });
    await ctx.clearCookies();
    await page.locator("#support input[name=subject]").fill("Sent after my session ended");
    await page.locator("#support textarea[name=body]").fill("This must not be saved without signing in again.");
    await page.locator("#support button[type=submit]").click();
    await page.waitForURL((u) => new URL(u).pathname === "/login", { timeout: 15000 }).catch(() => {});
    ok("sending a form after the session expired leads to Member Login, with the way back remembered", where(page) === "/login?next=%2Fdashboard", where(page));
    ok("nothing was saved from the expired session", sql("select count(*) from messages where subject='Sent after my session ended'") === "0");
    await ctx.close();
  });

  /* --------------------------------------------------------------- navigation */

  await section("Navigation: main menu on a computer", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    await page.goto(B + "/contact", { waitUntil: "networkidle" });
    // A marker in the page's memory: it survives only if the site swaps pages without a full reload.
    await page.evaluate(() => { window.__samePage = true; });
    const menu = page.locator('header nav[aria-label="Primary"]');
    ok("menu order is Home, About Us, Training Partner, Application, Join Membership, Contact Us", JSON.stringify(await menu.locator("a").allInnerTexts()) === JSON.stringify(NAV.map((n) => n[0])), (await menu.locator("a").allInnerTexts()).join(", "));
    const wrong = [];
    for (const [label, href] of NAV) {
      await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
      await menu.getByRole("link", { name: label, exact: true }).click();
      await page.waitForURL((u) => new URL(u).pathname === href, { timeout: 15000 });
      await page.waitForFunction((l) => document.querySelector('header nav[aria-label="Primary"] a[aria-current="page"]')?.textContent === l, label, { timeout: 5000 }).catch(() => {});
      const s = await page.evaluate(() => ({ current: [...document.querySelectorAll('header nav[aria-label="Primary"] a[aria-current="page"]')].map((a) => a.textContent), h1: document.querySelectorAll("main h1").length, y: Math.round(window.scrollY), title: document.title }));
      if (s.current.length !== 1 || s.current[0] !== label || s.h1 !== 1 || s.y > 5 || !s.title) wrong.push(`${label}: ${JSON.stringify(s)}`);
    }
    ok("each menu item opens its page, is highlighted as the current page, and the new page starts at the top", wrong.length === 0, wrong.slice(0, 2).join(" | "));
    ok("moving between pages does not reload the whole site each time (faster, and uses less data)", await page.evaluate(() => window.__samePage === true), "the page was fully reloaded during menu navigation");
    const titles = new Set();
    for (const [, href] of NAV) {
      await page.goto(B + href);
      titles.add(await page.title());
    }
    ok("every page has its own title (browser tab, bookmarks, history)", titles.size === NAV.length, [...titles].join(" | "));
    await page.goto(B + "/membership/bronze");
    ok("a sub-page highlights its section in the menu (Bronze membership -> Join Membership)", (await menu.locator('a[aria-current="page"]').allInnerTexts()).join() === "Join Membership");
    await page.locator('header a[aria-label*="home"]').click();
    await page.waitForURL((u) => new URL(u).pathname === "/");
    ok("the logo goes to the homepage", where(page) === "/");
    const donate = await page.locator('header a[href="/donate"]').count();
    ok("there is exactly one Donate button in the header", donate === 1, String(donate));
    await ctx.close();
  });

  await section("Navigation: Back and Forward buttons", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    await page.goto(B + "/training-partner", { waitUntil: "networkidle" });
    await page.evaluate(() => window.scrollTo({ top: 1400, behavior: "instant" }));
    await page.waitForTimeout(200);
    // Clicked with the real mouse at the link's position: locator.click() would scroll the page
    // itself first and change the very scroll position this test measures.
    const box = await page.locator('header nav[aria-label="Primary"]').getByRole("link", { name: "Contact Us", exact: true }).boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForURL((u) => new URL(u).pathname === "/contact");
    await page.locator('header nav[aria-label="Primary"]').getByRole("link", { name: "About Us", exact: true }).click();
    await page.waitForURL((u) => new URL(u).pathname === "/about");
    await page.goBack();
    await page.waitForURL((u) => new URL(u).pathname === "/contact");
    const back1 = (await page.locator("main h1").innerText()).startsWith("Reach the Foundation");
    await page.goBack();
    await page.waitForURL((u) => new URL(u).pathname === "/training-partner");
    await page.waitForTimeout(900);
    const y = await page.evaluate(() => Math.round(window.scrollY));
    ok("Back returns to the previous page each time, with the right content", back1 && (await page.locator("main h1").innerText()) === "Training partner");
    ok("Back puts the visitor where they were on the page, not at the top", Math.abs(y - 1400) < 250, `scroll position ${y}, expected about 1400`);
    await page.goForward();
    await page.waitForURL((u) => new URL(u).pathname === "/contact");
    ok("Forward works after Back", where(page) === "/contact");
    await ctx.close();
  });

  await section("Navigation: phone menu", async () => {
    const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(B + "/", { waitUntil: "networkidle" });
    const button = page.locator("header button[aria-controls=mobile-menu]");
    ok("the menu starts closed and the button says so to screen readers", (await button.getAttribute("aria-expanded")) === "false" && (await page.locator("#mobile-menu").count()) === 0);
    await button.click();
    const items = await page.locator("#mobile-menu nav ul a").allInnerTexts();
    ok("opening it shows the same six items in the same order, plus Member Login", (await button.getAttribute("aria-expanded")) === "true" && JSON.stringify(items) === JSON.stringify(NAV.map((n) => n[0])) && (await page.locator('#mobile-menu a[href="/login"]').count()) === 1, items.join(", "));
    const fits = await page.evaluate(() => {
      const r = document.getElementById("mobile-menu").getBoundingClientRect();
      return r.bottom <= window.innerHeight + 1 && r.right <= window.innerWidth + 1;
    });
    ok("the open menu fits on the screen", fits);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
    ok("Escape closes the menu and returns focus to the menu button", (await page.locator("#mobile-menu").count()) === 0 && (await page.evaluate(() => document.activeElement?.getAttribute("aria-controls"))) === "mobile-menu", `open: ${await page.locator("#mobile-menu").count()}, focus on: ${await page.evaluate(() => document.activeElement?.tagName)}`);
    if ((await page.locator("#mobile-menu").count()) === 0) await button.click();
    await page.locator("#mobile-menu").getByRole("link", { name: "Training Partner", exact: true }).click();
    await page.waitForURL((u) => new URL(u).pathname === "/training-partner");
    await page.waitForTimeout(200);
    ok("choosing an item opens the page and closes the menu", (await page.locator("#mobile-menu").count()) === 0 && (await button.getAttribute("aria-expanded")) === "false");
    await button.click();
    await page.locator("main").click({ position: { x: 20, y: 600 }, force: true }).catch(() => {});
    await page.waitForTimeout(200);
    ok("tapping outside the open menu closes it", (await page.locator("#mobile-menu").count()) === 0, "menu stayed open");
    // Buttons and menu-bar controls: 40 px or more. Other text links in the header: 24 px or more (WCAG 2.2). Links inside a sentence are exempt.
    const small = await page.evaluate(() => [...document.querySelectorAll("header a, header button")].filter((e) => { if (!e.offsetParent || e.closest("p")) return false; const r = e.getBoundingClientRect(); const min = e.tagName === "BUTTON" || e.closest("[data-nav-bar]") ? 40 : 24; return r.height < min || r.width < min; }).map((e) => `${e.textContent.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
    ok("header buttons are big enough to tap (40 px or more; text links 24 px or more)", small.length === 0, small.join(", "));
    await ctx.close();
  });

  await section("Navigation: keyboard only", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    await page.goto(B + "/about", { waitUntil: "networkidle" });
    await page.keyboard.press("Tab");
    const skip = await page.evaluate(() => {
      const el = document.activeElement;
      const r = el.getBoundingClientRect();
      return { text: el.textContent.trim(), visible: r.width > 20 && r.top >= 0 && r.left >= 0 };
    });
    ok("the first Tab press reveals a 'Skip to main content' link", skip.text === "Skip to main content" && skip.visible, JSON.stringify(skip));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    const landed = await page.evaluate(() => document.activeElement?.id === "main" || !!document.activeElement?.closest("main"));
    await page.keyboard.press("Tab");
    const next = await page.evaluate(() => !!document.activeElement?.closest("main"));
    ok("using it moves the keyboard focus into the page content, past the menu", landed && next, `focus on main: ${landed}; next Tab stays in content: ${next}`);
    await page.goto(B + "/", { waitUntil: "networkidle" });
    const order = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => (document.activeElement?.getAttribute("aria-label") || document.activeElement?.textContent || "").trim().slice(0, 28)));
    }
    const expected = ["Home", "About Us", "Training Partner", "Application", "Join Membership", "Contact Us", "Member Login", "Donate Now"];
    const positions = expected.map((e) => order.indexOf(e));
    ok("Tab moves through the header in the order it is shown, ending at Member Login and Donate Now", positions.every((p, i) => p >= 0 && (i === 0 || p > positions[i - 1])), order.join(" > "));
    const outline = await page.evaluate(() => {
      const el = document.activeElement;
      const s = getComputedStyle(el);
      return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2;
    });
    ok("the focused item has a clearly visible outline", outline);
    await ctx.close();
  });

  await section("Navigation: links that jump to a part of a page", async () => {
    const probe = (page, id) =>
      page.evaluate((id) => {
        const el = document.getElementById(id);
        if (!el) return { found: false };
        const heading = el.querySelector("h2, h3") || el;
        const r = heading.getBoundingClientRect();
        const at = document.elementFromPoint(Math.min(window.innerWidth - 8, r.left + 12), r.top + 6);
        return { found: true, top: Math.round(r.top), visible: r.top >= 0 && r.top < window.innerHeight * 0.7 && !!at && (heading.contains(at) || at.contains(heading)) };
      }, id);
    const hidden = [];
    for (const [size, viewport] of [["computer", DESKTOP], ["phone", PHONE]]) {
      for (const [role, url, id] of [[null, "/volunteer", "register"], [null, "/membership/bronze", "register"], [null, "/membership/affiliate", "register"], ["member", "/dashboard", "support"], ["affiliate", "/dashboard/affiliate", "enrol"]]) {
        const ctx = await browser.newContext({ viewport, ...(role ? { storageState: states[role] } : {}) });
        const page = await ctx.newPage();
        await page.goto(`${B}${url}#${id}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(900);
        const r = await probe(page, id);
        if (!r.found || !r.visible) hidden.push(`${size} ${url}#${id} (heading at ${r.top}px)`);
        await ctx.close();
      }
    }
    ok("the section's heading is visible after the jump, not hidden under the fixed header", hidden.length === 0, hidden.join(" | "));
  });

  await section("Navigation: pages that need an account", async () => {
    let ctx = await browser.newContext({ viewport: DESKTOP });
    let page = await ctx.newPage();
    await page.goto(B + "/dashboard/affiliate");
    ok("opening a dashboard while signed out goes to Member Login and remembers where you were going", where(page) === "/login?next=%2Fdashboard%2Faffiliate", where(page));
    await page.getByLabel("Email or username").fill("affiliate@demo.test");
    await page.locator("input[name=password]").fill(PW);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((u) => new URL(u).pathname.startsWith("/dashboard"), { timeout: 15000 });
    ok("after signing in you arrive at the page you originally asked for", where(page) === "/dashboard/affiliate", where(page));
    const pills = await page.locator("header").innerText();
    ok("the header changes straight away to show your dashboards and Sign out", pills.includes("Member-Dashboard") && pills.includes("Affiliate-Dashboard") && pills.includes("Sign out") && !pills.includes("Member Login"));
    await page.goto(B + "/login");
    ok("visiting Member Login while already signed in goes to your dashboard", where(page) === "/dashboard", where(page));
    await page.goto(B + "/admin?tab=members");
    ok("a member who opens the administrator address is sent back with an explanation", where(page) === "/dashboard?notice=forbidden" && (await page.locator("main").innerText()).includes("administrators only"), where(page));
    await ctx.close();

    ctx = await browser.newContext({ viewport: DESKTOP });
    page = await ctx.newPage();
    await signIn(page, "admin@demo.test", "/admin?tab=volunteers");
    ok("an administrator returns to the exact tab they asked for", where(page) === "/admin?tab=volunteers", where(page));
    await page.goto(B + "/dashboard");
    ok("an administrator who opens the member dashboard is sent to the Admin-Dashboard", where(page) === "/admin", where(page));
    const tabs = page.locator('nav[aria-label="Admin sections"]');
    const wrong = [];
    for (const t of ADMIN_TABS) {
      await tabs.locator(`a[href="/admin?tab=${t}"]`).click();
      await page.waitForURL((u) => new URL(u).searchParams.get("tab") === t, { timeout: 15000 });
      await page.waitForFunction((t) => document.querySelector('nav[aria-label="Admin sections"] a[aria-current="page"]')?.getAttribute("href") === `/admin?tab=${t}`, t, { timeout: 5000 }).catch(() => wrong.push(t));
    }
    ok("all twelve administrator tabs open and show which one is selected", wrong.length === 0, wrong.join(", "));
    await page.goto(B + "/admin?tab=members");
    await page.locator('main form[role=search] input[name=q]').fill("ama");
    await page.locator('main form[role=search] button[type=submit]').click();
    await page.waitForURL((u) => new URL(u).searchParams.get("q") === "ama");
    ok("searching keeps you on the same administrator tab", where(page) === "/admin?tab=members&q=ama", where(page));
    await ctx.close();

    ctx = await browser.newContext({ viewport: DESKTOP });
    page = await ctx.newPage();
    await page.goto(B + "/login?next=https://evil.example/steal");
    await page.getByLabel("Email or username").fill("member@demo.test");
    await page.locator("input[name=password]").fill(PW);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((u) => !new URL(u).pathname.startsWith("/login"), { timeout: 15000 });
    ok("a sign-in link cannot be used to send someone to another website", page.url() === B + "/dashboard", page.url());
    await ctx.close();
  });

  await section("Navigation: signing out on a shared computer", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    await signIn(page, "member@demo.test");
    await page.waitForSelector("main h1");
    const seen = (await page.locator("main").innerText()).includes("Welcome, Ama Demo");
    await page.locator("header").getByRole("button", { name: "Sign out" }).first().click();
    await page.waitForURL((u) => new URL(u).pathname === "/", { timeout: 15000 });
    await page.waitForFunction(() => document.querySelector("header")?.innerText.includes("Member Login"), null, { timeout: 5000 }).catch(() => {});
    ok("Sign out returns to the homepage and the header shows Member Login again", seen && (await page.locator("header").innerText()).includes("Member Login"));
    await page.goBack();
    await page.waitForTimeout(1500);
    const text = await page.locator("body").innerText();
    ok("pressing Back after signing out does not show the previous person's dashboard", !text.includes("Welcome, Ama Demo") && !text.includes("Foundation inbox"), `Back shows: ${where(page)}`);
    await page.goto(B + "/dashboard");
    ok("the dashboard address asks for sign-in again", where(page) === "/login?next=%2Fdashboard", where(page));
    await ctx.close();
  });

  await section("Navigation: the site shown inside another website's page (a frame)", async () => {
    const http = require("http");
    const outerSite = http.createServer((req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(`<!doctype html><title>Another website</title><iframe src="${B}/login" style="width:1100px;height:800px;border:0"></iframe>`);
    });
    await new Promise((resolve) => outerSite.listen(0, resolve));
    // A different host from the site under test, so the browser treats it as another website.
    const outerHost = new URL(B).hostname === "127.0.0.1" ? "localhost" : "127.0.0.1";
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    try {
      await page.goto(`http://${outerHost}:${outerSite.address().port}/`, { waitUntil: "networkidle" });
      const frame = page.frames().find((f) => f.url().startsWith(B));
      const notice = frame.locator("[data-framed-notice]");
      await notice.waitFor({ timeout: 10000 });
      ok("it says that you may not stay signed in there, and offers to open the site in its own tab", (await notice.innerText()).includes("its own tab") && (await notice.locator("a[target=_blank]").getAttribute("href")) === "/login", await notice.innerText());
      await frame.getByLabel("Email or username").fill("member@demo.test");
      await frame.locator("input[name=password]").fill(PW);
      await frame.getByRole("button", { name: "Sign in" }).click();
      await page.waitForTimeout(2000);
      // The dashboard is shown once, but the browser has refused the session cookie, so the next visit is signed out.
      const kept = (await ctx.cookies(B)).some((c) => c.name === "nbf_session");
      await frame.goto(B + "/dashboard").catch(() => {});
      ok("the notice is true: the browser does not keep a sign-in made inside the frame", !kept && new URL(frame.url()).pathname === "/login", `session cookie kept: ${kept}; the next visit to the dashboard went to ${frame.url()}`);
    } finally {
      outerSite.close();
      await ctx.close();
    }
    const own = await browser.newContext({ viewport: DESKTOP });
    const ownPage = await own.newPage();
    await ownPage.goto(B + "/login", { waitUntil: "networkidle" });
    ok("opened normally in its own tab, the notice never appears", (await ownPage.locator("[data-framed-notice]").count()) === 0);
    await own.close();
  });

  await section("Navigation: a page that does not exist", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    const res = await page.goto(B + "/no-such-page");
    const links = await page.locator("main a").count();
    ok("it explains the page was not found, keeps the menu, and offers links onward", res.status() === 404 && /not found|could not be found|cannot find/i.test(await page.locator("main").innerText()) && (await page.locator('header nav[aria-label="Primary"] a').count()) === 6 && links >= 4, `status ${res.status()}, ${links} links in the page body`);
    await ctx.close();
  });

  sql(`delete from applications where email like '%${TAG}@e2e.test.invalid'; delete from outbox where recipient like '%${TAG}@e2e.test.invalid'; delete from messages where subject='Sent after my session ended' or subject='Double click ${TAG}'; delete from rate_limits where window_start >= '${started}'; delete from sessions where created_at >= '${started}'; delete from audit_log where created_at >= '${started}' and (action like 'login.%' or action = 'application.submitted');`);
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => {
  console.error("SCRIPT FAILED", e);
  process.exit(1);
});
