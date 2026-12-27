// Tests for Counsel Check, using realistic diffs and a stand-in for GitHub's API. Run: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDiff, scanDiff, scanText, buildReport, MARKER } from "../scan.mjs";
import { CODE_RULES } from "../rules.mjs";

const triggers = JSON.parse(await readFile(new URL("../triggers.json", import.meta.url), "utf8"));
const ids = triggers.triggers.map((t) => t.id);

const diff = (file, added, start = 1) =>
  `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -${start},0 +${start},${added.length} @@\n` + added.map((l) => `+${l}`).join("\n") + "\n";

test("every code rule belongs to a real trigger", () => {
  for (const id of Object.keys(CODE_RULES)) assert.ok(ids.includes(id), id);
});

test("parseDiff keeps added lines with their line numbers", () => {
  const text = "diff --git a/x.js b/x.js\n--- a/x.js\n+++ b/x.js\n@@ -10,3 +10,4 @@\n context\n-old\n+new one\n+new two\n context\n";
  assert.deepEqual(parseDiff(text), [{ file: "x.js", lines: [{ n: 11, text: "new one" }, { n: 12, text: "new two" }] }]);
  assert.deepEqual(parseDiff("diff --git a/gone.js b/gone.js\n--- a/gone.js\n+++ /dev/null\n@@ -1 +0,0 @@\n-x\n"), []);
});

test("dependencies in manifests and telltale code are flagged", () => {
  const text =
    diff("package.json", ['    "openai": "^4.52.0",', '    "@hotjar/browser": "^1.0.9",', '    "stripe": "^16.0.0",']) +
    diff("src/insights.ts", ["const r = await client.chat.completions.create({ model: \"gpt-4o\", messages });"], 40) +
    diff("app.json", ['      "NSLocationWhenInUseUsageDescription": "Find nearby clinics"']) +
    diff("src/sentry.ts", ["  replaysSessionSampleRate: 0.1,"]) +
    diff("src/agent/pay.ts", ["  await stripe.paymentIntents.create({ amount, customer, payment_method, off_session: true, confirm: true });"]);
  const found = scanDiff(parseDiff(text), ids);
  for (const id of ["ai.provider", "ai.feature", "analytics.replay", "payments.new", "source.device", "agent.spending"]) assert.ok(found.has(id), id);
  const provider = found.get("ai.provider")[0];
  assert.equal(provider.file, "package.json");
  assert.match(provider.why, /openai/);
  assert.equal(found.get("ai.feature").find((h) => h.file === "src/insights.ts").line, 40);
});

test("ordinary changes, lock files, and removed lines don't trip it", () => {
  const text =
    diff("src/server.ts", ["app.get('/health', (req, res) => res.send('ok'));", "await db.transaction(async (tx) => tx.insert(rows));", "// TODO: comments on this"]) +
    diff("package-lock.json", ['    "node_modules/openai": {', '      "version": "4.52.0",']) +
    diff("package.json", ['    "zod": "^3.23.0",', '    "openai-cli-helper-not-real": "^1.0.0",']) +
    "diff --git a/package.json b/package.json\n--- a/package.json\n+++ b/package.json\n@@ -5,1 +5,0 @@\n-    \"mixpanel\": \"^2.0.0\",\n";
  assert.equal(scanDiff(parseDiff(text), ids).size, 0);
});

test("the pull request's own words are screened too", () => {
  const prose = scanText("Add weekly insights: send users' journal entries to OpenAI", ids);
  for (const id of ["ai.feature", "ai.provider", "ai.prompt_data"]) assert.ok(prose.has(id), id);
  assert.equal(scanText("Fix typo in footer", ids).size, 0);
});

test("the report lists matches with evidence, hand-check items, and the disclaimer", () => {
  const code = scanDiff(parseDiff(diff("package.json", ['    "posthog-js": "^1.150.0",'])), ids);
  const prose = scanText("We raised our seed round, so add analytics", ids);
  const r = buildReport(triggers, code, prose, { source: "`.counsel/triggers.json`", siteUrl: "https://mandate.test" });
  assert.equal(r.matched, true);
  assert.ok(r.ids.includes("analytics.content_event") && r.ids.includes("company.change"));
  assert.ok(r.markdown.startsWith(MARKER));
  assert.match(r.markdown, /`posthog-js` package in `package.json:1`/);
  assert.match(r.markdown, /Triggers code can't show/);
  assert.doesNotMatch(r.markdown.split("<details>")[1], /`company\.change`/, "a trigger found in the description isn't also listed as unchecked");
  assert.match(r.markdown, /not legal advice/);
  assert.match(r.markdown, /sends nothing outside GitHub/);

  const clean = buildReport(triggers, new Map(), new Map(), {});
  assert.equal(clean.matched, false);
  assert.match(clean.markdown, /No counsel triggers detected/);

  const incident = buildReport(triggers, new Map(), scanText("Hotfix after a data breach", ids), {});
  assert.match(incident.markdown, /Contact counsel now/);
});

test("lines inside a hunk that look like file headers are read as content", () => {
  const text = "diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1,1 +1,2 @@\n--- old comment\n+++ counter;\n+const x = { off_session: true };\n" + diff("b.ts", ["ok"]);
  const files = parseDiff(text);
  assert.deepEqual(files.map((f) => f.file), ["a.ts", "b.ts"]);
  assert.equal(scanDiff(files, ids).get("agent.spending")[0].line, 2);
});

test("packages are recognized in each supported kind of manifest", () => {
  const cases = [
    ["ios/Podfile", "  pod 'Mixpanel-swift'", "analytics.content_event"],
    ["ios/Podfile", "  pod 'FBSDKCoreKit'", "analytics.ads"],
    ["Package.swift", '.package(url: "https://github.com/stripe/stripe-ios", from: "23.0.0")', "payments.new"],
    ["app/build.gradle", "implementation 'com.google.android.gms:play-services-location:21.0.0'", "source.device"],
    ["app/build.gradle.kts", 'implementation("com.stripe:stripe-android:20.1.0")', "payments.new"],
    ["pubspec.yaml", "  google_generative_ai: ^0.4.0", "ai.provider"],
    ["go.mod", "\tgithub.com/anthropics/anthropic-sdk-go v1.0.0", "ai.provider"],
    ["Cargo.toml", 'async-openai = "0.20"', "ai.provider"],
    ["Gemfile", "gem 'ruby-openai'", "ai.provider"],
    ["pyproject.toml", '    "openai>=1.0",', "ai.provider"],
    ["requirements.txt", "openai-agents==0.1", "ai.provider"],
  ];
  for (const [file, line, id] of cases) assert.ok(scanDiff(parseDiff(diff(file, [line])), ids).has(id), `${file}: ${line}`);
  assert.equal(scanDiff(parseDiff(diff("package.json", ['  "description": "Our ai tool for teams, together",'])), ids).size, 0);
});

test("everyday pull request wording isn't flagged", () => {
  for (const s of ["Fix memory leak in image cache", "Bump lodash to fix vulnerability", "Refactor location of config files", "Update iOS build script",
    "Remove hack for old browsers", "Fix race condition in connections pool", "Adjust pixel padding", "Rename minor version field", "Delete unused CSS",
    "Handle child process exit", "Render children in the parent node", "Cut release candidate 2", "Resume playback after a call", "Acquire lock before writing", "Return 401 for unauthorized requests", "Escape reserved words", "Add a bookmark icon",
    "Fix typo\n\n<!-- Does this change AI features or payments? -->\nCo-Authored-By: Claude <noreply@anthropic.com>\nGenerated with [Claude Code](https://claude.com/claude-code)"])
    assert.deepEqual([...scanText(s, ids).keys()], [], s);
});

test("pull request wording that matters is still flagged", () => {
  for (const [s, id] of [["User emails were exposed in the logs", "incident"], ["Rotate leaked API keys", "incident"], ["Refund an unauthorized purchase by the agent", "incident"], ["Let the agent book flights", "agent.new_action"], ["Fix for the security incident on Monday", "incident"],
    ["Delete user accounts after 30 days", "accounts.deletion"], ["Collect background location for reminders", "source.device"], ["Open the app to children under 13", "audience.minors"],
    ["Rank job candidates by fit", "ai.decisions"], ["Share with friends", "sharing"], ["Summarize support calls", "ai.feature"], ["Launch the Android app", "audience.new_market"]])
    assert.ok(scanText(s, ids).has(id), `${s}: ${id}`);
});

// Runs index.mjs the way GitHub does, against a local stand-in for GitHub's API.
async function run({ routes, inputs = {}, pr = {} }) {
  const dir = await mkdtemp(join(tmpdir(), "counsel-check-"));
  const calls = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      calls.push({ method: req.method, url: req.url, body: body && JSON.parse(body) });
      const [status, data] = routes(req, body) || [404, { message: "Not Found" }];
      res.writeHead(status, { "content-type": "application/json" }).end(typeof data === "string" ? data : JSON.stringify(data));
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    await writeFile(join(dir, "event.json"), JSON.stringify({ pull_request: { number: 7, title: "Update", body: "", head: { sha: "abc" }, user: { type: "User" }, ...pr } }));
    await writeFile(join(dir, "summary.md"), "");
    await writeFile(join(dir, "output.txt"), "");
    const child = spawn(process.execPath, [fileURLToPath(new URL("../index.mjs", import.meta.url))], {
      env: { ...process.env, GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`, GITHUB_REPOSITORY: "o/r", GITHUB_WORKSPACE: dir, GITHUB_EVENT_PATH: join(dir, "event.json"),
        GITHUB_STEP_SUMMARY: join(dir, "summary.md"), GITHUB_OUTPUT: join(dir, "output.txt"), "INPUT_GITHUB-TOKEN": "test", ...Object.fromEntries(Object.entries(inputs).map(([k, v]) => [`INPUT_${k.toUpperCase()}`, v])) },
    });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    const code = await new Promise((r) => child.on("close", r));
    return { code, log, calls, summary: await readFile(join(dir, "summary.md"), "utf8"), output: await readFile(join(dir, "output.txt"), "utf8") };
  } finally {
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
}
const STRIPE = diff("package.json", ['    "stripe": "^16.0.0",']);
const isDiff = (req) => /diff/.test(req.headers.accept || "");

test("a match posts one comment, sets outputs, and blocks only when asked", async () => {
  const routes = (req) => (req.url === "/repos/o/r/pulls/7" && isDiff(req) ? [200, STRIPE] : req.url.includes("/issues/7/comments") ? [200, []] : null);
  const r = await run({ routes });
  assert.equal(r.code, 0, r.log);
  assert.match(r.output, /matched=true\ntrigger-ids=payments\.new/);
  assert.match(r.summary, /payments\.new/);
  const posts = r.calls.filter((c) => c.method === "POST");
  assert.equal(posts.length, 1);
  assert.ok(posts[0].body.body.startsWith(MARKER));
  assert.equal((await run({ routes, inputs: { "fail-on-match": "true" } })).code, 1);
});

test("its comment is updated even when it's past the first 100", async () => {
  const other = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, body: "hi" }));
  const r = await run({ routes: (req) => (isDiff(req) ? [200, STRIPE] : req.method === "PATCH" ? [200, {}]
    : req.url.includes("/issues/7/comments") ? [200, req.url.includes("page=2") ? [{ id: 500, body: `${MARKER}\nold` }] : other] : null) });
  assert.ok(r.calls.some((c) => c.method === "PATCH" && c.url === "/repos/o/r/issues/comments/500"), r.log);
  assert.ok(!r.calls.some((c) => c.method === "POST"));
});

test("a diff too large for GitHub is read file by file, and unreadable files are reported", async () => {
  const r = await run({ routes: (req) => (isDiff(req) ? [406, { message: "diff too large" }]
    : req.url.startsWith("/repos/o/r/pulls/7/files") ? [200, [{ filename: "package.json", status: "modified", changes: 1, patch: '@@ -1,0 +1,1 @@\n+    "stripe": "^16.0.0",' }, { filename: "big.ts", status: "added", changes: 30000 }]]
    : req.url.includes("/comments") ? [200, []] : null) });
  assert.equal(r.code, 0, r.log);
  assert.match(r.output, /payments\.new/);
  assert.match(r.summary, /Not fully screened.*1 changed file wasn't screened/);
});

test("plain wording in a description matches, and everyday engineering wording doesn't", () => {
  const ids = ["ai.feature", "ai.training", "terms.change", "accounts.deletion", "incident", "sharing"];
  assert.deepEqual([...scanText("Train a model on user uploads and update the privacy policy", ids).keys()].sort(), ["ai.training", "terms.change"]);
  for (const s of ["Fix memory leak in the image cache", "Clone the array before sorting", "Remove account dropdown animation", "Store logs in S3 for 7 days", "Show each other column on hover"]) assert.equal(scanText(s, ids).size, 0, s);
});

test("files past GitHub's list limit are reported, commented on, and held", async () => {
  const list = [{ filename: "a.ts", status: "added", changes: 1, patch: "@@ -0,0 +1,1 @@\n+ok" }, { filename: "package-lock.json", status: "modified", changes: 50000 }];
  const routes = (req) => (isDiff(req) ? [406, {}] : req.url.includes("/pulls/7/files") ? [200, list] : req.url === "/repos/o/r/pulls/7" ? [200, { labels: [] }] : req.url.includes("/comments") ? [200, []] : null);
  const r = await run({ routes, pr: { changed_files: 102 } });
  assert.equal(r.code, 0, r.log);
  assert.match(r.output, /matched=false/);
  assert.match(r.summary, /100 changed files weren't screened/);
  assert.equal(r.calls.filter((c) => c.method === "POST").length, 1, "it comments even with no match");
  assert.equal((await run({ routes, pr: { changed_files: 102 }, inputs: { "fail-on-match": "true" } })).code, 1);
  // A large lock file alone is skipped on purpose, so it isn't reported as unread.
  const clean = await run({ routes, pr: { changed_files: 2 }, inputs: { "fail-on-match": "true" } });
  assert.equal(clean.code, 0, clean.log);
  assert.doesNotMatch(clean.summary, /Not fully screened/);
});

test("if the check can't run, it warns, and fails the job only with fail-on-match", async () => {
  const routes = () => [500, { message: "down" }];
  const r = await run({ routes });
  assert.equal(r.code, 0);
  assert.match(r.log, /::warning::Counsel check couldn't finish, so this change wasn't screened/);
  assert.equal((await run({ routes, inputs: { "fail-on-match": "true" } })).code, 1);
});

test("a broken triggers file is reported instead of silently ignored", async () => {
  const r = await run({ routes: (req) => (isDiff(req) ? [200, STRIPE] : req.url.includes("/contents/") ? [200, { content: Buffer.from("{ not json").toString("base64") }] : req.url.includes("/comments") ? [200, []] : null) });
  assert.match(r.log, /::warning::Couldn't use \.counsel\/triggers\.json/);
  assert.match(r.output, /payments\.new/);
});

test("a team's own triggers are matched by their keywords", async () => {
  const own = [{ id: "loyalty.terms", trigger: "Loyalty points", keywords: ["loyalty point*", " ", "*", 5] }, { id: "other", trigger: "Other" }];
  assert.deepEqual([...scanText("Change how loyalty points expire", own.map((t) => t.id), own).keys()], ["loyalty.terms"]);
  assert.equal(scanText("Fix typo", own.map((t) => t.id), own).size, 0);
  const r = await run({ pr: { title: "Change how loyalty points expire" }, routes: (req) => (isDiff(req) ? [200, diff("a.ts", ["x"])]
    : req.url.includes("/contents/") ? [200, { content: Buffer.from(JSON.stringify({ triggers: own })).toString("base64") }] : req.url.includes("/comments") ? [200, []] : null) });
  assert.match(r.output, /trigger-ids=loyalty\.terms/);
});

test("the reviewed label clears a held pull request", async () => {
  const held = (name) => (req) => (isDiff(req) ? [200, STRIPE] : req.url === "/repos/o/r/pulls/7" ? [200, { labels: [{ name }] }] : req.url.includes("/comments") ? [200, []] : null);
  const inputs = { "fail-on-match": "true" };
  const cleared = await run({ inputs, routes: held("Counsel-Reviewed") });
  assert.equal(cleared.code, 0, cleared.log);
  assert.match(cleared.output, /matched=true/);
  const other = await run({ inputs, routes: held("bug") });
  assert.equal(other.code, 1);
  assert.match(other.log, /add the "counsel-reviewed" label/);
});

test("release notes pasted by dependency bots aren't screened", async () => {
  const r = await run({ pr: { title: "Bump zod to 3.23.0", body: "Release notes: adds subscriptions, billing and analytics", user: { type: "Bot" } }, routes: (req) => (isDiff(req) ? [200, diff("a.ts", ["x"])] : req.url.includes("/comments") ? [200, []] : null) });
  assert.match(r.output, /matched=false/);
});
