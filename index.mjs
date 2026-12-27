// Counsel check: a GitHub Action that flags pull requests touching counsel triggers.
// Everything runs on the GitHub runner. It reads the diff and the repository's triggers through the
// GitHub API with the workflow's own token, and sends nothing anywhere else. No dependencies.

import { readFile, appendFile } from "node:fs/promises";
import { parseDiff, scanDiff, scanText, buildReport, unreadNote, MARKER } from "./scan.mjs";
import { SKIP_FILES } from "./rules.mjs";

const input = (name, fallback = "") => (process.env[`INPUT_${name.toUpperCase()}`] ?? fallback).trim() || fallback;
const truthy = (v) => /^(true|yes|1|on)$/i.test(String(v));
const API = process.env.GITHUB_API_URL || "https://api.github.com";
const token = input("github-token", process.env.GITHUB_TOKEN || "");
const repo = process.env.GITHUB_REPOSITORY || "";

async function gh(path, { accept = "application/vnd.github+json", method = "GET", body } = {}) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { accept, authorization: token ? `Bearer ${token}` : "", "x-github-api-version": "2022-11-28", "user-agent": "counsel-check-action" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub API ${method} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`), { status: res.status });
  return accept.includes("diff") ? res.text() : res.status === 204 ? null : res.json();
}

function parseTriggers(text) {
  const data = JSON.parse(text.replace(/^\uFEFF/, ""));
  if (!Array.isArray(data?.triggers)) throw new Error('it has no "triggers" list');
  return data;
}

// The diff as text. GitHub refuses very large diffs (over 300 files or 20,000 lines), so fall back to the file
// list, which has each file's patch. Files too large to have a patch are counted and reported, not ignored.
// The list stops at 3,000 files for a pull request (`total` says how many there are) and 300 for a push.
async function loadDiff(diffPath, filesPath, total) {
  try { return { diff: await gh(diffPath, { accept: "application/vnd.github.diff" }), unread: 0 }; } catch (e) { if (e.status !== 406 && e.status !== 422) throw e; }
  const files = [];
  for (let page = 1; page <= 30; page++) {
    const r = await gh(`${filesPath}?per_page=100&page=${page}`);
    const batch = Array.isArray(r) ? r : r.files || [];
    files.push(...batch);
    if (!Array.isArray(r) || batch.length < 100) break;
  }
  const changed = files.filter((f) => f.status !== "removed" && f.changes > 0 && !SKIP_FILES.some((re) => re.test(f.filename)));
  const unlisted = total ? Math.max(0, total - files.length) : 0;
  return {
    diff: changed.filter((f) => f.patch).map((f) => `diff --git a/${f.filename} b/${f.filename}\n+++ b/${f.filename}\n${f.patch}\n`).join(""),
    unread: changed.filter((f) => !f.patch).length + unlisted,
    capped: !total && files.length >= 300,
  };
}

async function findComment(number) {
  for (let page = 1; ; page++) {
    const batch = await gh(`/repos/${repo}/issues/${number}/comments?per_page=100&page=${page}`);
    const mine = batch.find((c) => c.body?.startsWith(MARKER));
    if (mine || batch.length < 100) return mine;
  }
}

async function loadTriggers(ref) {
  const path = input("triggers-file", ".counsel/triggers.json");
  // A checked-out copy wins; otherwise read it from the repository at the pull request's head.
  try { return { data: parseTriggers(await readFile(`${process.env.GITHUB_WORKSPACE || "."}/${path}`, "utf8")), source: `\`${path}\`` }; } catch {}
  try {
    const f = await gh(`/repos/${repo}/contents/${encodeURI(path)}?ref=${encodeURIComponent(ref)}`);
    return { data: parseTriggers(Buffer.from(f.content, "base64").toString("utf8")), source: `\`${path}\`` };
  } catch (e) {
    // No tailored file is normal. Anything else means the team's own list isn't being used, so say so.
    if (e.status !== 404) console.log(`::warning::Couldn't use ${path} (${e.message}). Using the bundled Mandate Law template instead.`);
  }
  return { data: JSON.parse(await readFile(new URL("./triggers.json", import.meta.url), "utf8")), source: "the Mandate Law template" };
}

async function upsertComment(number, body) {
  const mine = await findComment(number);
  if (mine) await gh(`/repos/${repo}/issues/comments/${mine.id}`, { method: "PATCH", body: { body } });
  else await gh(`/repos/${repo}/issues/${number}/comments`, { method: "POST", body: { body } });
}

async function main() {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, "utf8"));
  const pr = event.pull_request;
  let diff, unread, capped, ref, prose = "", number;
  if (pr) {
    number = pr.number;
    ref = pr.head.sha;
    // Dependency bots paste other projects' release notes into the description, so screen only their titles.
    prose = pr.user?.type === "Bot" ? pr.title || "" : `${pr.title || ""}\n${pr.body || ""}`;
    ({ diff, unread } = await loadDiff(`/repos/${repo}/pulls/${number}`, `/repos/${repo}/pulls/${number}/files`, pr.changed_files));
  } else if (event.before && event.after && !/^0+$/.test(event.before)) {
    ref = event.after;
    prose = (event.commits || []).map((c) => c.message).join("\n");
    const range = `/repos/${repo}/compare/${event.before}...${event.after}`;
    ({ diff, unread, capped } = await loadDiff(range, range));
  } else {
    console.log("Counsel check runs on pull_request and push events; nothing to compare here.");
    return;
  }

  const { data: triggers, source } = await loadTriggers(ref);
  const ids = (triggers.triggers || []).map((t) => t.id);
  const code = scanDiff(parseDiff(diff), ids);
  const words = truthy(input("scan-description", "true")) ? scanText(prose, ids, triggers.triggers) : new Map();
  const incomplete = unreadNote(unread, capped);
  if (incomplete) console.log(`::warning::${incomplete}`);
  const report = buildReport(triggers, code, words, { source, incomplete, siteUrl: "https://mandatelaw.ai" });

  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, report.markdown + "\n");
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `matched=${report.matched}\ntrigger-ids=${report.ids.join(",")}\n`);
  console.log(report.matched ? `Possible counsel triggers: ${report.ids.join(", ")}` : `No counsel triggers detected${incomplete ? " in the files that could be read" : ""}.`);

  // Comment only when there's something to say, or to update an earlier comment to "nothing found".
  if (number && truthy(input("comment", "true"))) {
    try {
      if (report.matched || incomplete) await upsertComment(number, report.markdown);
      else {
        const mine = await findComment(number);
        if (mine) await gh(`/repos/${repo}/issues/comments/${mine.id}`, { method: "PATCH", body: { body: report.markdown } });
      }
    } catch (e) {
      // Pull requests from forks get a read-only token. The job summary still has the report.
      console.log(`::notice::Couldn't comment on the pull request (${e.status || e.message}). Give the workflow "pull-requests: write" to enable comments. The report is in the job summary.`);
    }
  }

  if ((report.matched || incomplete) && truthy(input("fail-on-match", "false"))) {
    // Read the labels now rather than from the event, so re-running the job after a review picks up a new label.
    const label = input("reviewed-label", "counsel-reviewed").toLowerCase();
    const labels = number ? (await gh(`/repos/${repo}/pulls/${number}`)).labels || [] : [];
    if (labels.some((l) => l.name.toLowerCase() === label)) {
      console.log(`::notice::${report.matched ? "Matched" : "Not fully screened"}, but this pull request has the "${label}" label, so the job passes.`);
      return;
    }
    console.log(`::error::${report.matched ? `This change may touch counsel triggers: ${report.ids.join(", ")}.` : "This change is too large to screen fully."} ${number ? `Get legal review before merging. Once it's cleared, add the "${label}" label and re-run this job.` : "Get legal review before it ships."}`);
    process.exitCode = 1;
  }
}

// A problem with the check itself only fails the job if you asked it to hold merges (fail-on-match).
main().catch((e) => {
  const hold = truthy(input("fail-on-match", "false"));
  console.log(`::${hold ? "error" : "warning"}::Counsel check couldn't finish, so this change wasn't screened: ${e.message}`);
  if (hold) process.exitCode = 1;
});
