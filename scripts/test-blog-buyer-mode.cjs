#!/usr/bin/env node
/**
 * Guards the daily-blog buyer-question mode (28 Oct 2026).
 *
 * What it protects: the questions carry no digits (numbers come only from evidence),
 * the picker walks the list once and honours the off switch, and the audit-catalogue
 * collector produces real licensed facts from the live engine — the only "method"
 * facts a buyer article may use. Run after `npm run build`.
 */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const root = path.join(__dirname, "..");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-buyer-"));
process.env.DAILY_BLOG_TOPIC_STATE_DIR = tmp;
delete process.env.DAILY_BLOG_BUYER_MODE;

const pub = require(path.join(root, "dist/daily-blog-publisher.js"));
const ev = require(path.join(root, "dist/blog-evidence.js"));

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok  ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`not ok  ${name}`);
    console.error("   ", e instanceof Error ? e.message : e);
  }
}

(async () => {
  await check("buyer questions: at least 10, every lane named, no digits anywhere", () => {
    const qs = pub.DAILY_BLOG_BUYER_QUESTIONS;
    assert.ok(Array.isArray(qs) && qs.length >= 10, `got ${qs && qs.length}`);
    for (const q of qs) {
      assert.ok(q.lane && q.keyword && q.brief, JSON.stringify(q));
      assert.ok(!/\d/.test(q.keyword + q.brief), `digits in: ${q.keyword}`);
    }
    const lanes = new Set(qs.map((q) => q.lane));
    for (const l of ["dental", "plastic-surgery", "immigration", "yacht-villa", "category"]) assert.ok(lanes.has(l), `missing lane ${l}`);
  });

  await check("picker: first question, then the next after it is marked done, then null when the mode is off", () => {
    const first = pub.pickBuyerQuestion();
    assert.ok(first && first.keyword === pub.DAILY_BLOG_BUYER_QUESTIONS[0].keyword);
    pub.markBuyerQuestionDone(first.keyword, "some-slug");
    const second = pub.pickBuyerQuestion();
    assert.ok(second && second.keyword === pub.DAILY_BLOG_BUYER_QUESTIONS[1].keyword);
    const state = JSON.parse(fs.readFileSync(path.join(tmp, "daily-blog-buyer-questions.json"), "utf8"));
    assert.strictEqual(state[first.keyword], "some-slug");
    process.env.DAILY_BLOG_BUYER_MODE = "false";
    assert.strictEqual(pub.pickBuyerQuestion(), null);
    delete process.env.DAILY_BLOG_BUYER_MODE;
  });

  await check("audit catalogue collector: live engine run yields the groups, the checks, today's score and the $100 offer", async () => {
    const facts = [];
    await ev.collectAuditCatalog(facts);
    const keys = facts.map((f) => f.key);
    for (const k of ["audit-checks", "audit-group-aiAccess", "audit-group-geo", "audit-group-aeo", "audit-group-techSeo", "audit-self", "offer-diagnostic"]) {
      assert.ok(keys.includes(k), `missing fact ${k}`);
    }
    const bundle = { collectedAt: new Date().toISOString(), facts, stack: [], failures: [] };
    const licensed = ev.licensedNumberList(bundle);
    assert.ok(licensed.includes("100"), `100 not licensed: ${licensed.join(",")}`);
    const checks = facts.find((f) => f.key === "audit-checks").value;
    assert.ok(/^\d+ checks in 4 groups/.test(checks), checks);
    assert.ok(/^\d+\/100, grade/.test(facts.find((f) => f.key === "audit-self").value));
    console.log("    ", checks, "|", facts.find((f) => f.key === "audit-self").value);
  });

  await check("publisher wiring: buyer question taken before the evidence angle, marked done on publish, rule 5 swapped", () => {
    const src = fs.readFileSync(path.join(root, "src/daily-blog-publisher.ts"), "utf8");
    // 24 Dec 2026: a verified wiki incident goes first, a commit-only day answers a buyer question, then the derived angle.
    assert.ok(/achievement\?\.kind === "commit"\) \{[\s\S]{0,200}achievement = null;\s*\n\s*\}\s*\n\s*buyer = achievement \? null : pickBuyerQuestion\(\);/.test(src), "mode order");
    assert.ok(/let derived = buyer \|\| achievement \? null : await deriveAngleFromEvidence/.test(src), "derived angle last");
    assert.ok(/BLOG_EVIDENCE_FALLBACK \?\? "false"/.test(src), "work-note fallback off by default");
    assert.ok(/if \(buyer\) markBuyerQuestionDone\(buyer\.keyword, slug\);/.test(src));
    assert.ok(/\$\{buyer \? BUYER_RULE_5 : SYSTEM_RULE_5\}/.test(src));
    const evSrc = fs.readFileSync(path.join(root, "src/blog-evidence.ts"), "utf8");
    assert.ok(/\['audit', \(\) => collectAuditCatalog\(facts\)\]/.test(evSrc));
  });

  await check("reader gate: raw errors, invented effort and unexplained jargon refused; explained terms pass", () => {
    const src = fs.readFileSync(path.join(root, "src/daily-blog-publisher.ts"), "utf8");
    const a = src.indexOf("const READER_JARGON"), b = src.indexOf("export function readerGateProblems");
    const c = src.indexOf("function validateArticle");
    const ts = require("typescript");
    const js = ts.transpileModule(src.slice(a, c).replace(/export function/g, "function") + "\nmodule.exports = { readerGateProblems, explainReaderTerms, READER_JARGON };", { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const m = { exports: {} }; new Function("module", "exports", js)(m, m.exports);
    const g = m.exports.readerGateProblems;
    assert.ok(b > a && c > b);
    assert.ok(g("It failed with imaplib.IMAP4.abort: socket error.").some((p) => /raw error/.test(p)));
    assert.ok(g("This cost us two days of engineering time to fix.").some((p) => /effort claim/.test(p)));
    assert.ok(g("PM2 restarted it and the heap grew while the cron kept firing.").some((p) => /without a plain explanation/.test(p)));
    assert.deepStrictEqual(g("PM2 (the program that keeps my agents running) restarted it. The cron (a timer that starts a job every day) kept firing."), []);
    assert.deepStrictEqual(g("A dental clinic owner wants patients abroad to find the clinic when they ask ChatGPT."), []);

    // 28 Dec 2026: the three words that cost the day's post are explained in place, not sent back for a rewrite.
    const x = m.exports.explainReaderTerms;
    const draft = "## Why the crawler matters\n\nEach **payload** is small. The schema markup is missing on the page.\n\nSee https://aideazz.xyz/schema and `crawler` first. A crawler-friendly page gets read.";
    assert.ok(g(draft).length);
    const fixed = x(draft);
    assert.deepStrictEqual(g(fixed.markdown), []);
    assert.ok(fixed.markdown.startsWith("## Why the crawler matters\n"), "heading untouched");
    assert.ok(fixed.markdown.includes("**payload** (the data") && fixed.markdown.includes("schema markup (an agreed") && fixed.markdown.includes("crawler-friendly (a program"), fixed.markdown);
    assert.ok(fixed.markdown.includes("https://aideazz.xyz/schema and `crawler` first"), "links and code untouched");
    assert.deepStrictEqual(x(fixed.markdown).added, [], "second pass adds nothing");
    for (const [, plain] of m.exports.READER_JARGON) assert.ok(!/\d/.test(plain), "explanations carry no numbers");
    const heavy = "The webhook, the payload, the regex, the heap, the socket, the latency and the throughput all matter to us.";
    assert.deepStrictEqual(x(heavy).added, [], "a developer article is still refused");
    assert.ok(g(heavy).length);
    // Last try: every listed word is explained, so vocabulary alone never costs the day.
    const last = x(heavy, Infinity);
    assert.ok(last.added.length >= 7);
    assert.deepStrictEqual(g(last.markdown), []);
    assert.ok(g("ValueError came back from the server.").length && x("ValueError came back from the server.", Infinity).added.length === 0, "raw errors are still refused on the last try");
    for (const w of ["microdata", "robots.txt", "client-side JavaScript", "structured data"]) assert.deepStrictEqual(x(w + " matters here.").added, [w]);
    assert.ok(/attempt === MAX_GENERATION_ATTEMPTS \? Infinity : MAX_TERMS_TO_EXPLAIN/.test(src), "cap lifted only on the last try");
    assert.ok(/lastValidationError = `unreadable answer[\s\S]{0,80}continue;/.test(src), "a broken answer is retried");
  });

  if (failed) {
    console.error(`\n${failed} check(s) failed`);
    process.exit(1);
  }
  console.log("\nAll blog buyer-mode checks passed");
})();
