// The counsel check's logic, kept free of GitHub API calls so it can be tested on its own.
//   parseDiff(text)                 -> [{ file, lines: [{ n, text }] }]   (added lines only)
//   scanDiff(files, triggerIds)     -> Map(id -> [{ file, line, why }])
//   scanText(text, triggerIds)      -> Map(id -> [{ why }])                (PR title and description)
//   buildReport(triggers, code, prose, opts) -> { matched, ids, markdown }

import { CODE_RULES, MANIFEST_FILES, NATIVE_PACKAGES, PROSE_IGNORE, PROSE_PATTERNS, SKIP_FILES } from "./rules.mjs";
import { matchTriggers, toRegex } from "./change-check.mjs";

export const MARKER = "<!-- mandate-law-counsel-check -->";
const MAX_EVIDENCE = 3;

export function parseDiff(text) {
  const files = [];
  let cur = null, n = 0, oldLeft = 0, newLeft = 0;
  for (const raw of String(text || "").split("\n")) {
    const line = raw.replace(/\r$/, "");
    // Inside a hunk every line is content, even one that looks like a header (an added line "++ x" reads "+++ x").
    if (oldLeft > 0 || newLeft > 0) {
      if (line.startsWith("+")) { cur?.lines.push({ n, text: line.slice(1) }); n++; newLeft--; }
      else if (line.startsWith("-")) oldLeft--;
      else if (!line.startsWith("\\")) { n++; oldLeft--; newLeft--; }
      continue;
    }
    if (line.startsWith("diff --git ")) { cur = null; continue; }
    if (line.startsWith("+++ ")) {
      const path = line.slice(4).trim().replace(/^"(.*)"$/, "$1");
      cur = path === "/dev/null" ? null : { file: path.replace(/^b\//, ""), lines: [] };
      if (cur) files.push(cur);
      continue;
    }
    const h = line.match(/^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
    if (h) { oldLeft = Number(h[1] ?? 1); n = Number(h[2]); newLeft = Number(h[3] ?? 1); }
  }
  return files;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const DEP_REGEX = Object.fromEntries(
  Object.entries(CODE_RULES).map(([id, r]) => [id, (r.deps || []).map((d) => [d, new RegExp(`(^|["'\\s=:,(\\[])${escape(d)}(?=["'\\s=<>~!^@:,;)\\]\\[]|$)`, "i")])]),
);

export function scanDiff(files, triggerIds) {
  const found = new Map();
  const add = (id, hit) => {
    if (!found.has(id)) found.set(id, []);
    const list = found.get(id);
    if (!list.some((h) => h.file === hit.file && h.why === hit.why)) list.push(hit);
  };
  const ids = triggerIds.filter((id) => CODE_RULES[id]);
  for (const f of files) {
    if (SKIP_FILES.some((re) => re.test(f.file))) continue;
    const manifest = MANIFEST_FILES.some((re) => re.test(f.file));
    const npm = /(^|\/)package\.json$/.test(f.file);
    for (const { n, text } of f.lines) {
      if (text.length > 2000) continue; // minified or generated line
      for (const id of ids) {
        if (manifest) {
          // In package.json a package is a key ("openai": "^4"), so words in the description don't count.
          for (const [dep, re] of DEP_REGEX[id]) if (npm ? text.includes(`"${dep}":`) : re.test(text)) add(id, { file: f.file, line: n, why: `adds the \`${dep}\` package` });
          const native = NATIVE_PACKAGES[id] && text.match(NATIVE_PACKAGES[id]);
          if (native) add(id, { file: f.file, line: n, why: `adds the \`${native[0]}\` package` });
        }
        for (const re of CODE_RULES[id].patterns || []) {
          const m = text.match(re);
          if (m) add(id, { file: f.file, line: n, why: `\`${m[0].trim().slice(0, 60)}\`` });
        }
      }
    }
  }
  return found;
}

// Removes text people didn't write about the change: template comments, sign-off lines, and tool credits.
export function cleanProse(text) {
  return String(text || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/^\s*(co-authored-by|signed-off-by|reviewed-by|acked-by):.*$/gim, " ")
    .replace(/^.*\bgenerated (with|by)\b.*\b(claude|copilot|codex|cursor)\b.*$/gim, " ")
    .replace(/\bad[- ]hoc\b/gi, " ");
}

// `triggers` is the trigger list itself, for the optional `keywords` a team adds to its own triggers.
export function scanText(text, triggerIds, triggers = []) {
  const prose = cleanProse(text);
  const found = new Map();
  for (const m of matchTriggers(prose, triggerIds, Infinity)) {
    const terms = m.matched_terms.filter((t) => !(PROSE_IGNORE[m.id] || []).includes(t));
    if (terms.length) found.set(m.id, terms.slice(0, 5).map((t) => ({ why: `mentions “${t}”` })));
  }
  for (const id of triggerIds) for (const re of PROSE_PATTERNS[id] || []) {
    const hit = prose.match(re);
    if (hit && !found.has(id)) found.set(id, [{ why: `mentions “${hit[0].replace(/\s+/g, " ").toLowerCase()}”` }]);
  }
  for (const t of triggers) {
    if (!Array.isArray(t.keywords)) continue;
    const hits = t.keywords.filter((k) => typeof k === "string" && k.replace(/\*$/, "").trim() && toRegex(k.trim()).test(prose)).slice(0, 5);
    if (hits.length) found.set(t.id, [...(found.get(t.id) || []), ...hits.map((k) => ({ why: `mentions “${k.trim().replace(/\*$/, "")}”` }))]);
  }
  return found;
}

const md = (s) => String(s).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");

// What the check couldn't read because the change is too large, in plain words, or "" if it read everything.
export function unreadNote(unread = 0, capped = false) {
  const out = [];
  if (unread) out.push(`The change is too large to read in full: ${unread} changed file${unread === 1 ? " wasn't" : "s weren't"} screened. Check ${unread === 1 ? "it" : "them"} by hand.`);
  if (capped) out.push("GitHub lists only the first 300 files of a push, so any others weren't screened. Check them by hand.");
  return out.join(" ");
}

export function buildReport(triggers, code, prose, { source = "", incomplete = "", siteUrl = "https://mandatelaw.ai" } = {}) {
  const list = triggers.triggers || [];
  const ids = list.map((t) => t.id).filter((id) => code.has(id) || prose.has(id));
  const out = [MARKER, "### Counsel check", ""];
  if (!ids.length) {
    out.push(`No counsel triggers detected in this change's ${incomplete ? "description or the files that could be read" : "code or description"}.`, "");
  } else {
    out.push(`This change may touch **${ids.length}** counsel trigger${ids.length === 1 ? "" : "s"}. A match means legal review is recommended before the matching part ships; the rest of the change can go ahead.`, "");
    out.push("| Trigger | What it covers | Found |", "|---|---|---|");
    for (const t of list) {
      if (!ids.includes(t.id)) continue;
      const ev = [...(code.get(t.id) || []).map((h) => `${h.why} in \`${h.file}:${h.line}\``), ...(prose.get(t.id) || []).map((h) => `the description ${h.why}`)];
      const shown = ev.slice(0, MAX_EVIDENCE).join("<br>") + (ev.length > MAX_EVIDENCE ? `<br>and ${ev.length - MAX_EVIDENCE} more` : "");
      out.push(`| \`${t.id}\` | ${md(t.trigger)} | ${md(shown)} |`);
    }
    out.push("");
    if (ids.includes("incident")) out.push("> **Possible security incident or unauthorized agent action.** Contact counsel now, not at the next release.", "");
  }
  if (incomplete) out.push(`> **Not fully screened.** ${incomplete}`, "");
  const unseen = list.filter((t) => !CODE_RULES[t.id] && !prose.has(t.id));
  if (unseen.length) {
    out.push("<details><summary>Triggers code can't show: check these by hand</summary>", "");
    for (const t of unseen) out.push(`- \`${t.id}\`: ${t.trigger}`);
    out.push("", "</details>", "");
  }
  if (triggers.catch_all?.length) out.push(`Also ask of any change: ${triggers.catch_all.map((q) => q.replace(/\.$/, "")).join("; ")}.`, "");
  out.push(`<sub>A keyword and pattern screen, not legal advice: it can flag a change that's fine and miss one that isn't. Triggers from ${source || "the template"}. The scan runs inside GitHub Actions and sends nothing outside GitHub. Template by [Mandate Law](${siteUrl}) (attorney advertising).</sub>`);
  return { matched: ids.length > 0, ids, markdown: out.join("\n") };
}
