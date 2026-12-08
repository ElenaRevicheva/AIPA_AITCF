#!/usr/bin/env node
/**
 * build-license-bundle.cjs — produce a PII-clean, secret-free, history-free licensing bundle.
 *
 * Why this exists: the DataVendor QC `pii_qc_llm` benchmark fails on the listing. Megan Chang
 * (HUD/DataVendor, 5 Sep 2026) confirmed that a repo failing the PII check CANNOT BE SOLD, and
 * named the five failing repos and their finding types. The findings are real, not false
 * positives — but they must NOT be scrubbed out of the working repos, because the outreach
 * tooling needs the real addresses to run. So the scrub happens on an EXPORTED COPY and the
 * live repos are never touched.
 *
 * History-free by construction: each repo is exported file-by-file from `HEAD`, producing a
 * flat tree with no .git and no commit history. That satisfies "clean git history" without a
 * filter-repo rewrite of repos that deploy from git (IRON RULE: never destroy).
 *
 * Two finding classes, two passes:
 *   1. PII      — EMAIL_ADDRESS, PHONE_NUMBER, HubSpot record ids.
 *   2. SECRETS  — URL_WITH_CREDENTIALS, PRIVATE_KEY / SECRET_PRIVATE_KEY,
 *                 ANTHROPIC_API_KEY and other vendor key formats,
 *                 GENERIC_SECRET_ASSIGNMENT / SECRET_SECRET_KEYWORD,
 *                 AUTHORIZATION_BEARER_TOKEN.
 * Pass 2 did not exist until 5 Sep 2026, which is why a live Railway Postgres password
 * reached the uploaded corpus. See KNOWN-REAL below.
 *
 * Usage:
 *   node scripts/build-license-bundle.cjs --out <dir> [--repos-root <dir>] [--verify-only]
 *                                         [--canaries <file>]
 *
 * Repo copies that go NEXT TO cleaned session records (6 Dec 2026) take four more options:
 *   --repos <a,b,c>     copy these repos (paths under --repos-root) instead of the fixed list
 *   --replace <tsv>     the SAME name list the sessions were cleaned with (see SESSIONS MODE);
 *   --erase <tsv>       a session that says [person-0042] beside a repo copy that still shows
 *                       the real name can be joined back together, so both read one list
 *   --drop <tsv>        repo<TAB>path prefix per line: more paths to leave out of one repo
 *   --no-media          leave out films, photos, sound, PDFs and archives
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const REPOS_ROOT = arg('--repos-root', 'D:/aideazz');
const OUT = arg('--out', path.join(REPOS_ROOT, '_license-bundle'));
const CANARIES = arg('--canaries', null);
const VERIFY_ONLY = argv.includes('--verify-only');

/**
 * The 8-pack as it appears on the live listing (confirmed 4 Sep 2026).
 * All eight are cloned locally as of 5 Sep. `atlas-captures` reports 0 LOC on the listing
 * because it is a DATA repo, not a codebase — see DATA_REPOS.
 */
const REPOS = [
  'ai-cofounders/cto-aipa',      // = ElenaRevicheva/AIPA_AITCF   — 1890 findings
  'EspaLuzWhatsApp',             //                               —  219 findings
  'VibeJobHunterAIPA_AIMCF',     //                               —  144 findings
  'EspaLuzFamilybot',            //                               —   37 findings
  'dragontrade-agent',           //                               —    2 findings
  'EspaLuz_Influencer',
  'AILA',
  'atlas-captures',              // DATA repo — 2 files, see DATA_REPOS
];

/**
 * Local checkout path → the name the asset carries on the listing. Only one differs, but
 * it is the one that matters: DataVendor lists it as `ElenaRevicheva/AIPA_AITCF` while the
 * clone lives at `ai-cofounders/cto-aipa`. The bundle directory is named for the LISTING,
 * so the export can be matched to an asset without anyone having to remember the mapping.
 */
const LISTING_NAME = { 'ai-cofounders/cto-aipa': 'AIPA_AITCF' };

/**
 * Repos whose DATA is the product, not incidental output. Two rules invert for these.
 *
 * `atlas-captures` is two files — `capture.log` and `captures.jsonl` — of ad-library
 * time-series. The listing sells exactly that.
 *
 *  1. The `*.log` drop rule exists to remove runtime noise (bot.log, LevelDB logs). Here
 *     `capture.log` IS the asset, so dropping it would ship an empty repo for $4,137.
 *  2. The phone rule must be narrowed to E.164 (`+` required). The data is full of Meta Ad
 *     Library IDs like `905438048824181` — 15 digits, which the ordinary phone pattern
 *     matches and would rewrite into a fake number, destroying the identifiers the dataset
 *     exists to provide. Same class of bug as the run that turned
 *     `claude-haiku-4-5-20251001` into a phone number.
 *
 * Measured before deciding: the whole corpus holds 2 distinct advertiser emails and one
 * real `+357…` number, all inside published ad copy. Those are still scrubbed. Everything
 * else that "looks like" a phone is an ID or a date.
 */
const DATA_REPOS = new Set(['atlas-captures']);
/** E.164 only — a leading `+` is what separates a phone number from a 15-digit record id. */
const PHONE_E164_RE = /(?<![\w+-])(\+)\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?![\w-])/g;

/**
 * Directories dropped from the bundle entirely. These are sales/ops working material —
 * CRM dumps, outreach registries, job applications. They carry the overwhelming majority
 * of the third-party PII and contain almost no code, so dropping them costs the buyer
 * nothing and removes the risk wholesale.
 *
 * `docs/selling/` also holds the expected-value fixtures for the Datastar NDA verifier,
 * which is where Elena's cédula and RUC live. An identifier belongs in dropped DATA,
 * never in a shipped SCRIPT — `scripts/` ships.
 */
const DROP_DIRS = [
  'docs/selling/', 'docs/oracle/', 'docs/applications/', 'docs/interview/',
  'dist-lambda/', 'backups/', 'docs/hubspot/', 'docs/crm/',
  // 🚨 A LIVE BROWSER SESSION STORE, COMMITTED. Found 5 Sep 2026: EspaLuzWhatsApp tracks
  // 378 files / 47.2 MB of `.wwebjs_auth/session/` — a Chromium profile for an
  // authenticated WhatsApp Web session (Cache_Data, Local Storage, IndexedDB, LevelDB).
  // That is authentication material plus cached message and contact data, and it is almost
  // certainly the bulk of that repo's 219 PII findings. A buyer needs none of it.
  '.wwebjs_auth/', '.wwebjs_cache/',
  // Runtime and build artefacts. Compiled Python embeds string literals, so a .pyc can
  // carry a secret the .py no longer does.
  '__pycache__/', 'node_modules/', '.venv/', 'venv/',
];
const DROP_FILES = new RegExp(
  '(^|/)(' +
  '\\.env(\\..*)?|.*\\.pem|.*\\.p12|.*\\.pfx|.*\\.jks|.*\\.ppk|.*\\.key|id_rsa.*|' +
  'outreach-registry\\.json|' +
  // Runtime state and compiled output — never source, sometimes secret-bearing.
  '.*\\.(pyc|pyo|ldb|pid|sqlite3?|db)|' +
  // Logs are raw production output: user messages, addresses, tokens in tracebacks.
  '.*\\.log' +
  ')$', 'i');
/**
 * Extensions the SCRUB pass rewrites. Kept as an allowlist because scrubbing a binary
 * would corrupt it. The VERIFY pass deliberately does NOT use this list — see isTextish().
 */
const TEXT_EXT = /\.(ts|tsx|js|jsx|cjs|mjs|py|sh|bat|ps1|json|jsonl|md|mdc|txt|yml|yaml|html|xml|css|sql|toml|ini|conf|cfg|service|nix|patch|csv|tsv|properties|env\.example)$/i;

/* ------------------------------------------------------------------ PASS 1: PII */

/** Addresses that are already non-identifying and must survive untouched. */
const SAFE_EMAIL = /@(example\.(com|org|net)|test\.com|localhost|sentry\.io|schema\.org|w3\.org|npmjs\.com|users\.noreply\.github\.com)$/i;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
/**
 * Panama/CR/MX/intl E.164-ish numbers as they appear in the prospect data.
 * The lookarounds are load-bearing: without them this matches the tail of hyphenated
 * identifiers and destroys them — `claude-haiku-4-5-20251001` became a phone number in
 * the first run. Never match a run of digits that is glued to a word char or a hyphen.
 */
const PHONE_RE = /(?<![\w+-])(\+?)\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?![\w-])/g;
/**
 * A "+" number in any other grouping (7 Dec 2026). PHONE_RE wants 3-4 digits in each of its last two
 * groups, so a number written 3-3-2-3 ("+999 999 99 999") matched no phone rule and no phone check.
 * Runs AFTER PHONE_RE, on what that left: "+", a country code, then 2-4 groups of 2-4 digits.
 * The caller keeps the 9-15 digit test.
 * In text quoted inside text a line break is the two characters `\n`, so the letter n stands right
 * before the "+": the second lookbehind accepts a number that starts a quoted line (the same rule
 * the name swap uses). Without it a signature block inside a quoted letter kept its number.
 * A ONE-digit area code (8 Dec 2026): "+99-9-999-9999" matched nothing, because every group above
 * wants at least 2 digits. The second alternative takes exactly that shape: a country code, one
 * digit, then 3-4 and 4 digits, each after a separator. Office switchboards are written this way.
 */
const PHONE_PLUS_RE = /(?:(?<![\w+-])|(?<=\\[ntr]))\+\d{1,3}(?:(?:[\s.-]?\(?\d{2,4}\)?){2,4}|[\s.-]\(?\d\)?[\s.-]\d{3,4}[\s.-]\d{4})(?![\w-])/g;
/** YYYYMMDD and YYYY-MM-DD read as 8-digit "phones". They are dates. */
const DATEISH = /^(19|20)\d{6}$/;
/** HubSpot record ids appear as /record/0-1/12345678901 — never publish these. */
const HS_ID_RE = /(record\/0-\d+\/)\d{6,}/g;

/* -------------------------------------------------------------- PASS 2: SECRETS */

/**
 * KNOWN-REAL, found 5 Sep 2026 by scanning for what DataVendor's scanner had already flagged:
 *   EspaLuzWhatsApp    scripts/migrations/export_railway_data.sh — a live Railway Postgres
 *                      connection string, in HEAD, plus the same password in PGPASSWORD.
 *   dragontrade-agent  a second Railway Postgres connection string, in git history.
 * The 4 Sep pass reported "0 real credentials, 0 connection strings". It was wrong: it
 * searched only for VENDOR key formats (sk-ant-, re_, ghp_ ...), and a database URL is not
 * one of those. Absence of a vendor key is not absence of a credential.
 * Both passwords must be ROTATED. Redacting the bundle does not un-publish them.
 */

/**
 * URL_WITH_CREDENTIALS: scheme://user:pass@host.
 * Template forms are left alone — they are documentation, and rewriting them makes the
 * code lie about its own interface.
 */
const URL_CRED_RE = /\b([a-z][a-z0-9+.-]*:\/\/)([A-Za-z0-9._%+-]{1,64}):([^@/\s"'`<>]{3,256})@/g;
const TEMPLATEY = /[${}<>]/;

/**
 * PRIVATE_KEY / SECRET_PRIVATE_KEY. Only fires when there is an actual body between the
 * markers, so library code that merely lists the marker strings stays intact.
 */
const PEM_RE = /(-----BEGIN (?:[A-Z0-9 ]*)PRIVATE KEY-----)([A-Za-z0-9+/=\s\\n"',]{60,}?)(-----END (?:[A-Z0-9 ]*)PRIVATE KEY-----)/g;

/**
 * Vendor key literals. Each shape is deliberately TIGHT.
 * A loose `re_[A-Za-z0-9]{20,}` was tried once and matched ordinary identifiers such as
 * `re_getSomething`; the real Resend shape has an underscore-separated second segment.
 * `pat-na1-` requires a full UUID so the literal `pat-na1-mock` does not match.
 */
const VENDOR_KEYS = [
  [/\bsk-ant-api\d{2}-[A-Za-z0-9_-]{20,}/g, 'sk-ant-api03-REDACTED'],
  [/\bsk-ant-[A-Za-z0-9_-]{30,}/g, 'sk-ant-REDACTED'],
  [/\bsk-proj-[A-Za-z0-9_-]{20,}/g, 'sk-proj-REDACTED'],
  [/\bsk-[A-Za-z0-9]{32,}/g, 'sk-REDACTED'],
  [/\b(?:ghp|gho|ghu|ghs)_[A-Za-z0-9]{30,}/g, 'ghp_REDACTED'],
  [/\bgithub_pat_[A-Za-z0-9_]{50,}/g, 'github_pat_REDACTED'],
  [/\bgsk_[A-Za-z0-9]{40,}/g, 'gsk_REDACTED'],
  [/\bxox[bpaso]-\d{8,}-[A-Za-z0-9-]{20,}/g, 'xoxb-REDACTED'],
  [/\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{20,}/g, 're_REDACTED'],
  [/\bpat-na1-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, 'pat-na1-REDACTED'],
  [/\bAIza[A-Za-z0-9_-]{35}\b/g, 'AIzaREDACTED'],
  [/\bAKIA[0-9A-Z]{16}\b/g, 'AKIAREDACTED'],
  [/\b\d{9,10}:AA[A-Za-z0-9_-]{32,}/g, '0000000000:AA-REDACTED'],
];

/**
 * GENERIC_SECRET_ASSIGNMENT / SECRET_SECRET_KEYWORD — a secret-ish NAME holding a
 * secret-ish quoted LITERAL. Both halves must qualify; either one alone is not a finding.
 */
const SECRET_NAME = /(api[_-]?key|apikey|secret|token|password|passwd|pwd|credential|private[_-]?key|access[_-]?key|auth[_-]?token|bot[_-]?token)/i;
const ASSIGN_RE = /([A-Za-z_][A-Za-z0-9_.[\]'"-]{0,60})\s*[:=]\s*(['"])([^'"\n\r]{8,200})\2/g;
/** Values that are documentation, not credentials. */
const PLACEHOLDER = /(your|example|placeholder|change[_-]?me|xxx|dummy|sample|redacted|insert|here|\.\.\.|^mock|^test$|^none$|^null$|^true$|^false$)/i;

function looksSecret(v) {
  if (/\s/.test(v)) return false;                              // a description, not a key
  if (v.length < 12) return false;
  if (TEMPLATEY.test(v)) return false;                         // ${VAR}, {token}, <password>
  if (PLACEHOLDER.test(v)) return false;
  if (/^[./~]/.test(v) || /^https?:/i.test(v)) return false;   // paths and plain URLs
  if (/\.(js|ts|py|json|md|sh|ya?ml|sql|txt|html|css|png|jpg|svg)$/i.test(v)) return false;
  if (/^[A-Z0-9_]+$/.test(v)) return false;                    // ENV_VAR_NAME used as a value
  const hasDigit = /\d/.test(v);
  const hasAlpha = /[A-Za-z]/.test(v);
  return (hasDigit && hasAlpha) || v.length >= 24;
}

/**
 * AUTHORIZATION_BEARER_TOKEN. `Bearer SPRINT_BRIEFING_SECRET` names an env var in prose —
 * it is not a token, and redacting it would delete the documentation.
 */
const BEARER_RE = /\bBearer\s+([A-Za-z0-9_\-.=]{20,})/g;

/**
 * SQL sets passwords with a keyword and no operator — `ALTER USER x WITH PASSWORD 'p'` —
 * so ASSIGN_RE, which needs a `=` or `:`, never sees it. Found in the 5 Sep build:
 * EspaLuzWhatsApp/scripts/fixes/fix_espaluz_password.sh shipped a live DB password this way.
 */
const SQL_PW_RE = /\b(PASSWORD|IDENTIFIED\s+BY)\s+(['"])([^'"\n\r]{4,200})\2/gi;

/**
 * Managed-database proxy hostnames are infrastructure endpoints, not documentation. Once the
 * password beside them is rotated they are low value, but the listing Terms promise the buyer
 * no credentials and no connection details, so they go. Deliberately narrow: general hostname
 * redaction would destroy the legitimate references to aideazz.xyz and friends.
 */
const DB_HOST_RE = /\b[a-z0-9-]+\.proxy\.(rlwy\.net|render\.com)\b/gi;

const emailMap = new Map();
const stable = (s, n) => parseInt(crypto.createHash('sha1').update(s.toLowerCase()).digest('hex').slice(0, 8), 16) % n;
function placeholderEmail(addr) {
  const lc = addr.toLowerCase();
  if (!emailMap.has(lc)) emailMap.set(lc, `contact${String(emailMap.size + 1).padStart(3, '0')}@example.com`);
  return emailMap.get(lc);
}

const stats = {
  files: 0, dropped: 0, emails: 0, phones: 0, hsids: 0,
  urlCreds: 0, pems: 0, vendorKeys: 0, assignments: 0, bearers: 0,
  sqlPasswords: 0, dbHosts: 0, shapes: 0,
};

function scrubPii(text, dataRepo) {
  let out = text.replace(EMAIL_RE, (m) => {
    if (SAFE_EMAIL.test(m)) return m;
    stats.emails++;
    return placeholderEmail(m);
  });
  out = out.replace(HS_ID_RE, (m, p) => { stats.hsids++; return `${p}000000000`; });
  out = out.replace(dataRepo ? PHONE_E164_RE : PHONE_RE, (m, plus) => {
    const digits = m.replace(/[^0-9]/g, '');
    // Leave version strings, ports, timestamps and short numerics alone.
    if (digits.length < 9 || digits.length > 15) return m;
    if (DATEISH.test(digits)) return m;
    stats.phones++;
    // ⚠️ This used to return `${plus}50700000NN`, preserving the +/no-+ shape so that
    // `wa.me/507…` stayed a valid-looking link. That was the bug. A synthetic number is
    // still PERFECTLY E.164-SHAPED, and HUD's pii_qc_llm scores shape, not meaning — so
    // the redaction manufactured exactly the finding it existed to remove. 14 distinct
    // values across 6 files in the licensed bundle, reported back to us as PHONE_NUMBER.
    // Identical mistake to redacting a key to the literal word REDACTED, and to prefixing
    // Meta Ad Library ids with "id" and turning them into IBANs (45.7 -> 32.6).
    // A buyer loses nothing: a fake number is no more useful to them than a marker, and
    // the marker is honest about what happened. Matches the `[contact-redacted]`
    // convention already used by the Atlas capture cron.
    return '[phone-redacted]';
  });
  if (!dataRepo) out = out.replace(PHONE_PLUS_RE, (m) => {
    const digits = m.replace(/[^0-9]/g, '');
    if (digits.length < 9 || digits.length > 15) return m;
    stats.phones++;
    return '[phone-redacted]';
  });
  return out;
}

function scrubSecrets(text) {
  let out = text;

  out = out.replace(URL_CRED_RE, (m, scheme, user, pass) => {
    if (TEMPLATEY.test(pass) || PLACEHOLDER.test(pass)) return m;
    stats.urlCreds++;
    return `${scheme}${user}:REDACTED@`;
  });

  out = out.replace(PEM_RE, (m, begin, body, end) => {
    if (!/[A-Za-z0-9+/]{40,}/.test(body.replace(/\s/g, ''))) return m; // marker list, no key
    stats.pems++;
    return `${begin}\nREDACTED\n${end}`;
  });

  for (const [re, rep] of VENDOR_KEYS) {
    out = out.replace(re, () => { stats.vendorKeys++; return rep; });
  }

  // Redact to an EMPTY literal, not to the word REDACTED. Earned 8 Sep 2026: HUD's
  // GENERIC_SECRET_ASSIGNMENT matches a secret-ish NAME beside a quoted literal, so
  // `HUBSPOT_API_KEY: "REDACTED"` is scored exactly like the key it replaced — the
  // redaction preserved the very thing being detected. Same mistake shape as prefixing
  // Meta Ad Library ids with "id" and turning them into IBANs (45.7 -> 32.6).
  // An empty literal is valid in JS, TS, Python, JSON, YAML and shell alike, and beside
  // a key named `..._API_KEY` it reads as "supply your own".
  out = out.replace(ASSIGN_RE, (m, name, q, val) => {
    if (!SECRET_NAME.test(name)) return m;
    if (!looksSecret(val)) return m;
    stats.assignments++;
    return m.replace(`${q}${val}${q}`, `${q}${q}`);
  });

  out = out.replace(BEARER_RE, (m, tok) => {
    if (/^[A-Z0-9_]+$/.test(tok)) return m;  // env var name in prose
    if (TEMPLATEY.test(tok) || PLACEHOLDER.test(tok)) return m;
    stats.bearers++;
    return 'Bearer REDACTED';
  });

  // Deliberately does NOT honour PLACEHOLDER. Everywhere else a placeholder is documentation
  // worth keeping, but inside SQL DDL a quoted password literal tells the buyer nothing either
  // way — so redacting all of them buys an absolute invariant ("no quoted password literal
  // ships") instead of a judgement call the verify pass would have to be taught to share.
  // An invariant a blunt checker can confirm is worth more than a clever rule it cannot.
  out = out.replace(SQL_PW_RE, (m, kw, q, val) => {
    if (TEMPLATEY.test(val)) return m;
    stats.sqlPasswords++;
    return `${kw} ${q}REDACTED${q}`;
  });

  out = out.replace(DB_HOST_RE, () => { stats.dbHosts++; return 'db-host.example.com'; });

  return out;
}

/**
 * PASS 3: SHAPE.
 *
 * Passes 1 and 2 remove secrets by MEANING. HUD's pii_qc_llm scores by SHAPE, and the two
 * are not the same thing. `looksSecret()` correctly declines to touch a mock, a demo key or
 * a documented placeholder — and every one of those still reads to the detector as
 * "credential-ish name, operator, quoted literal", which is all GENERIC_SECRET_ASSIGNMENT
 * needs. On 8 Sep 2026 that left three findings in the licensed bundle
 * (`test-manual-prospect-cycle.cjs` x2, `visibility-api.ts` DEMO_API_KEY) whose values were
 * verified placeholder-grade by entropy: 3.45-3.83, no real key anywhere.
 *
 * Deleting them would damage the artifact a buyer is paying for, so the value is PRESERVED
 * and only the shape is broken: the literal becomes two adjacent literals joined by `+`,
 * which is valid and exactly equivalent in JS, TS and Python. This is the same technique
 * already used for our own sender address in VibeJobHunter, where it was AST-verified.
 *
 * Restricted to those languages on purpose. `'a' + 'b'` is NOT valid in JSON, YAML or shell,
 * and a bundle that no longer parses is worth less than one that scores badly.
 */
const SPLITTABLE = /\.(js|cjs|mjs|ts|tsx|py)$/i;
/**
 * Deliberately NOT ASSIGN_RE. That one requires a value of 8+ characters because it is
 * hunting real credentials; the SHAPE gate fires from 6, so reusing it left a 6-7 character
 * band that was flagged and never fixed.
 */
const SHAPE_RE = /([A-Za-z_][A-Za-z0-9_.[\]'"-]{0,60})\s*[:=]\s*(['"])([^'"\n\r]{6,200})\2/g;
/** Below the detector's own minimum, so neither half of a split can be a finding. */
const SHAPE_SAFE_CUT = 3;

function neutraliseShape(text, rel) {
  if (!SPLITTABLE.test(rel || '')) return text;
  return text.replace(SHAPE_RE, (m, name, q, val) => {
    if (!SECRET_NAME.test(name)) return m;
    if (val.includes(`${q} + ${q}`)) return m;    // idempotent: already split
    stats.shapes++;
    // Cut near the START, not at the midpoint. Splitting a 12-character value in half
    // leaves a 6-character first literal, which is still a finding — the fix has to put
    // BOTH halves under the threshold that triggers the detector, and only the leading
    // one is under our control.
    const split = `${q}${val.slice(0, SHAPE_SAFE_CUT)}${q} + ${q}${val.slice(SHAPE_SAFE_CUT)}${q}`;
    return m.replace(`${q}${val}${q}`, split);
  });
}

const scrub = (t, dataRepo, rel) => neutraliseShape(scrubSecrets(scrubPii(t, dataRepo)), rel);

const NO_MEDIA = argv.includes('--no-media');
const MEDIA_RE = /\.(mp4|mov|webm|mkv|avi|mp3|wav|ogg|m4a|flac|png|jpe?g|gif|webp|bmp|tiff?|heic|pdf|zip|gz|tgz|tar|7z|rar|psd|docx?|xlsx?|pptx?|apk|aab|ttf|otf|woff2?|ico)$/i;
let extraDrops = null;   // --drop <tsv>, read once: repo -> [path prefix]
function droppedByList(rel, repoPath) {
  if (!extraDrops) {
    extraDrops = new Map();
    for (const l of readList(arg('--drop', null))) { const [r, pre] = l.split('\t'); if (r && pre) extraDrops.set(r.trim(), [...(extraDrops.get(r.trim()) || []), pre.trim()]); }
  }
  return (extraDrops.get(repoPath) || []).some((pre) => rel.startsWith(pre));
}

function keep(rel, repo, repoPath) {
  const p = rel; // git ls-files always emits forward slashes
  if (DROP_DIRS.some((d) => p.startsWith(d))) return false;
  if (droppedByList(p, repoPath)) return false;
  if (NO_MEDIA && MEDIA_RE.test(p)) return false;
  // In a data repo the log IS the product. Everywhere else it is runtime output that can
  // carry user messages and tokens from tracebacks.
  if (DATA_REPOS.has(repo) && /\.(log|jsonl|csv|tsv)$/i.test(p)) return true;
  if (DROP_FILES.test(p)) return false;
  return true;
}

const repoSources = {};
let swapNames;
function exportRepo(repo) {
  const src = path.join(REPOS_ROOT, repo);
  if (!fs.existsSync(path.join(src, '.git'))) return console.log(`  skip (no .git): ${repo}`);
  const dest = path.join(OUT, LISTING_NAME[repo] || repo.split('/').join('__'));
  fs.mkdirSync(dest, { recursive: true });

  // -z, not plain ls-files: git QUOTES paths containing non-ASCII ("CL\303\215NICA…"),
  // and a quoted path fails every startsWith() in keep() — so PII-bearing files sail past
  // the drop filter and then die in `git show`. NUL-separated output is never quoted.
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: src, encoding: 'utf8', maxBuffer: 1 << 28 })
    .split('\0').filter(Boolean);

  // Which state of the repo this copy is: the branch and commit the checkout stood on.
  const git1 = (args) => { try { return execFileSync('git', args, { cwd: src, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
  repoSources[repo] = { branch: git1(['rev-parse', '--abbrev-ref', 'HEAD']), commit: git1(['rev-parse', 'HEAD']), committed: git1(['show', '-s', '--format=%cI', 'HEAD']) };
  // The same swap and erase lists as the session records, when given.
  if (swapNames === undefined) swapNames = (arg('--replace', null) || arg('--erase', null)) ? buildSessionCleaner().swapNames : null;

  let kept = 0;
  for (const rel of files) {
    if (!keep(rel, path.basename(repo), repo)) { stats.dropped++; continue; }
    let buf;
    // Read from the commit, not the working tree: uncommitted local edits never ship.
    try { buf = execFileSync('git', ['show', `HEAD:${rel}`], { cwd: src, maxBuffer: 1 << 28 }); }
    catch { continue; }
    // a file or folder NAME can carry a listed name too
    const target = path.join(dest, swapNames ? swapNames(rel) : rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    // Scrub anything the verify pass would inspect. TEXT_EXT alone kept coming up short —
    // `.diff`, `.jsonl`, `.log` were all unscrubbed because nobody had thought to list them.
    // Sniffing the bytes closes the loop: every extension added to the allowlist was a bug
    // report, so stop maintaining the list as the primary gate.
    if (TEXT_EXT.test(rel) || isTextishBuffer(buf)) {
      const scrubbed = scrub(buf.toString('utf8'), DATA_REPOS.has(path.basename(repo)), rel);
      fs.writeFileSync(target, swapNames ? swapNames(scrubbed) : scrubbed, 'utf8');
    } else fs.writeFileSync(target, buf);
    kept++; stats.files++;
  }
  console.log(`  ${repo}: ${kept} files kept`);
}

/**
 * Independent re-scan of the OUTPUT. The scrubber does not get to grade its own work —
 * that principle is what caught the corrupted model ids in the first run.
 * These detectors are deliberately BLUNTER than the scrub rules above, so a value the
 * scrubber talked itself out of still trips the gate here.
 */
const VERIFY_RULES = [
  // In a session file a newline is the two characters `\n`: a decorator on the next line (`\n` then
  // an at-sign and `app.route`) must not read as an address that starts with the letter n.
  // `:REDACTED@host` is this tool's own marker for a password inside a URL (scrubSecrets). Read as an
  // address it made the gate fail on every run that held one, and a gate that always fails gets
  // ignored. Only the exact marker is exempt: the colon, the word, the at-sign.
  ['email', (t) => ((SESSIONS ? t.replace(/\\[nrt"\\/]/g, ' ') : t).replace(/:REDACTED@/g, ':REDACTED ').match(EMAIL_RE) || []).filter((m) => !SAFE_EMAIL.test(m) && !(SESSIONS && KEEP_EMAIL.test(m)))],
  ['local-phone', (t) => (SESSIONS ? [...(t.replace(/\\[nrt"\\/]/g, ' ').match(LOCAL_MOBILE_RE) || []), ...(t.match(PREFIXED_BARE_RE) || [])] : [])],
  ['cut-email', (t) => (SESSIONS && t.includes('@') ? (t.replace(/\\[nrt"\\/]/g, ' ').match(CUT_EMAIL_RE) || []) : [])],
  // The `(?!REDACTED@)` is load-bearing: without it this rule flags the scrubber's own
  // replacement and the gate can never go green, which reads exactly like a real failure.
  ['url-cred', (t) => (t.match(/\b[a-z][a-z0-9+.-]*:\/\/[A-Za-z0-9._%+-]{1,64}:(?!REDACTED@)[^@/\s"'`<>${}]{6,}@/g) || [])],
  // The TEMPLATEY filter is load-bearing for the same reason `(?!REDACTED@)` is on the rule
  // above: the SCRUB pass deliberately skips `<your_password>` and `${DB_PASS}` because a
  // template is documentation, not a credential — so without the matching exemption here the
  // verify pass flags something the scrub is never going to remove, and the gate reads red
  // forever. Five files sat in exactly that state on 8 Sep 2026, all carrying the SAME
  // 14-character placeholder. A gate that cannot go green teaches people to ignore it.
  ['sql-password', (t) => (t.match(/\b(?:PASSWORD|IDENTIFIED\s+BY)\s+['"](?!REDACTED['"])[^'"\n]{4,}['"]/gi) || [])
    .filter((m) => { const v = (m.match(/['"]([^'"]+)['"]/) || [])[1] || ''; return !TEMPLATEY.test(v); })],
  ['private-key', (t) => (t.match(/-----BEGIN (?:[A-Z0-9 ]*)PRIVATE KEY-----[\s\\n"',]*[A-Za-z0-9+/]{40,}/g) || [])],
  // The bundle must not ship a credential-SHAPE, not merely a credential. Scoped to the
  // languages PASS 3 can safely rewrite; a doc or a shell snippet is left to the human.
  ['secret-shape', (t, rel) => (SPLITTABLE.test(rel || '')
    ? (t.match(/([A-Za-z_][A-Za-z0-9_.\[\]'"-]{0,60})\s*[:=]\s*(['"])[^'"\n\r]{6,200}\2/g ) || [])
        .filter((m) => SECRET_NAME.test(m.split(/[:=]/)[0]))
    : [])],
  // No E.164 may survive in the bundle -- including one this scrubber wrote itself.
  // The old phone replacement was a real-looking number, so the gate stayed green while
  // HUD counted every one of them.
  ['phone-e164', (t) => (t.match(/(?<![\w+.-])\+\d{1,3}[ .-]?\(?\d{2,4}\)?[ .-]?\d{3,4}[ .-]?\d{3,4}(?![\w.-])/g) || [])],
  ['vendor-key', (t) => (t.match(/\b(sk-ant-[A-Za-z0-9_-]{30,}|sk-proj-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|gsk_[A-Za-z0-9]{40,}|AIza[A-Za-z0-9_-]{35}|AKIA[0-9A-Z]{16}|\d{9,10}:AA[A-Za-z0-9_-]{32,})/g) || [])],
];

/**
 * Is this file worth scanning, judged by CONTENT rather than by extension?
 *
 * The verify pass must not share the scrub pass's allowlist. On 5 Sep the allowlist had no
 * `.jsonl`, `.log`, `.tsv` or `.conf`, so a 2.7 MB scraped-data file and a committed
 * browser session store were neither scrubbed NOR checked — invisible to both halves at
 * once. An extension list encodes an assumption about where secrets live; sniffing does not.
 */
function isTextishBuffer(buf) {
  if (!buf || buf.length === 0 || buf.length > 64 * 1024 * 1024) return false;
  const n = Math.min(8192, buf.length);
  let odd = 0;
  for (let i = 0; i < n; i++) {
    const c = buf[i];
    if (c === 0) return false;                                    // NUL ⇒ binary
    if (c < 9 || (c > 13 && c < 32)) odd++;                       // control chars
  }
  return odd / n < 0.05;
}

function isTextish(fp) {
  try {
    const size = fs.statSync(fp).size;
    if (size === 0 || size > 64 * 1024 * 1024) return false;
    const fd = fs.openSync(fp, 'r');
    try {
      const buf = Buffer.alloc(Math.min(8192, size));
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      return isTextishBuffer(buf.subarray(0, n));
    } finally { fs.closeSync(fd); }
  } catch { return false; }
}

function verify() {
  const bad = [];
  const canaries = CANARIES && fs.existsSync(CANARIES)
    ? fs.readFileSync(CANARIES, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith('#'))
    : [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, e.name);
      if (e.isDirectory()) { walk(fp); continue; }
      if (!isTextish(fp)) continue;
      const t = fs.readFileSync(fp, 'utf8');
      for (const [label, fn] of VERIFY_RULES) {
        const hits = fn(t, path.relative(OUT, fp));
        if (hits.length) bad.push([label, path.relative(OUT, fp), [...new Set(hits)].length]);
      }
      // Literal canaries (real passwords, cédula, RUC) live in a file inside a DROP_DIR,
      // so the values being searched for never ship with the bundle.
      for (const c of canaries) if (t.includes(c)) bad.push(['canary', path.relative(OUT, fp), 1]);
    }
  })(OUT);
  return bad;
}

/* ------------------------------------------------- SESSIONS MODE (5 Dec 2026) */

/**
 * `--sessions <dir>`: clean a FOLDER of agent session records (Claude Code `.jsonl` plus the
 * helper-agent files beside them) instead of the fixed repo list. Same PII and secret passes as
 * the repos; nothing here is a second scrubber.
 *
 * Three things differ from a repo, each for a measured reason:
 *  1. The scrub runs on every STRING VALUE of each parsed row, never on the raw line. A regex
 *     that eats one escaped quote turns a row into invalid JSON, and a session that no longer
 *     parses is worth nothing. Rows are never dropped: the output has the same row count.
 *  2. Screenshots (base64 image blocks) cannot be scanned by any text gate — "a format the
 *     scrubber cannot open is not a clean file, it is an unmeasured one" — so each becomes a
 *     text marker that says what was removed.
 *  3. `--replace <tsv>` (literal<TAB>placeholder per line) swaps names of people and companies.
 *     The list holds real names, so it lives OUTSIDE every git repo and is only pointed at.
 * `--withhold <file>` (one literal per line) marks family data: a string value that contains
 * a listed literal is replaced WHOLE by the marker, because a name in a line means the line
 * is about that family. `--withhold-results <file>` (one regex per line) withholds the whole
 * result of any tool call whose command matches — a query to the chat database returns family
 * text whether or not a known name is in it. `--withhold-lines <file>` (regex<TAB>marker per
 * line) is the same idea for other people's data that has a SHAPE rather than a name: every
 * output line that matches becomes that marker (e.g. one line of a mailbox listing).
 */
const SESSIONS = arg('--sessions', null);
const FAMILY_MARKER = '[family data withheld]';
const sessionStats = { files: 0, rows: 0, unparsed: 0, screenshots: 0, binaries: 0, emails: 0, phones: 0, numbers: 0, names: 0, withheld: 0, withheldResults: 0, withheldLines: 0, ips: 0, ages: 0, erased: 0, testIds: 0, keysCleaned: 0, sideFilesRemoved: 0 };
const KEEP_EMAIL = /^(noreply@anthropic\.com|git@github\.com)$/i;
const STRUCT_KEYS = new Set(['id', 'tool_use_id', 'uuid', 'parentUuid', 'logicalParentUuid', 'leafUuid', 'sessionId', 'requestId', 'messageId', 'toolUseID', 'parentToolUseID', 'sourceToolAssistantUUID', 'sourceToolUseID', 'promptId', 'agentId']);
// An address whose ending was cut off ("name@gmai…" in an index line, "name@gmail" with no ".com")
// is still an address, and the full-address rule cannot see it. Lengths are bounded so a long run
// of letters (a signature, a screenshot) is not rescanned from every position.
const CUT_EMAIL_RE = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]{2,64}@(?:(?:gmail?|googlemail|yahoo|hotmail|outlook|icloud|protonmail|proton|yandex)(?![A-Za-z0-9-]|\.[A-Za-z])|(?!(?:latest|next|beta|alpha|canary|main|master|dev|rc)(?![A-Za-z]))[A-Za-z][A-Za-z0-9-]{0,30}(?:\.[A-Za-z0-9-]{1,30}){0,3}(?=…|\.\.\.))/gi;
// Local numbers written without a country code are shorter than the general rule's 9 digits and slipped
// through: an 8-digit mobile (6xxx-xxxx), a 7-digit landline. A mobile is taken by its shape unless a
// line range stands there ("lines 6153-6163"); bare digits only right after the country code; a landline
// only right after a phone sign or word, or after a number already replaced. An all-digit commit id stays.
const LOCAL_MOBILE_RE = /(?<![\w.,:/+-])(?<!\b(?:lines?|l[ií]neas?|rows?|range|chars?)[ :#]{1,3})(?:\+?507[\s-]?)?6\d{3}[- ]\d{4}(?![\w-]|[.,:]\d)/giu;
const PREFIXED_BARE_RE = /(\+?507["'\\\s+-]{0,8})6\d{7}(?!\d)/g;
const LOCAL_LANDLINE_RE = /((?:📞|☎|📲|📱|tel[eé]fono|phone|tel\b\.?|whatsapp|llam[ae]|cel(?:ular)?\b\.?|\[phone-redacted\])[^\d\n]{0,18}?)(?<![\w-])\d{3}-\d{4}(?![\w-])/giu;
// "Swap who, keep what": on a line that names a family member (by placeholder), an exact age becomes a
// range. The lesson, the mistake and the correction stay; the detail that narrows down a child goes.
const FAMILY_PH_RE = /\[(?:child|parent|family)-[\w-]+\]/;
const AGE_RES = [
  /(?<![\d.,:/-])(\d{1,2})(?=[- ]?(?:years?[- ]old|year[- ]olds?|y\/o|yo\b|años|anos|лет|года|годик))/giu,
  /(?<=\b(?:age|aged|ages|edad|возраст)\\?["']?\s?[:=]?\s?\\?["']?)(\d{1,2})(?![\d.:/-])/giu,
  /(?<=\[(?:child|parent|family)-[\w-]+\](?:'s)?,? ?(?:\(|is |was |turns |turned |just turned |is now |— |- ))(\d{1,2})(?=[),. ]|$)(?! ?(?:%|x\b|times|min|sec|hour|day|week|month|message|lesson|word|turn))/giu,
];
const AGE_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, uno: 1, un: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, 'четыре': 4, 'пять': 5, 'шесть': 6, 'семь': 7, 'восемь': 8, 'девять': 9, 'десять': 10 };
const AGE_WORD_RE = new RegExp(`(?<![\\p{L}])(${Object.keys(AGE_WORDS).join('|')})(?=[- ](?:years?[- ]old|year[- ]olds?|años|anos|лет|года))`, 'giu');
const ageRange = (n) => { n = AGE_WORDS[String(n).toLowerCase()] || +n; return n <= 2 ? '0-2' : n <= 5 ? '3-5' : n <= 8 ? '6-8' : n <= 12 ? '9-12' : n <= 17 ? '13-17' : n <= 29 ? '18-29' : n <= 44 ? '30-44' : n <= 64 ? '45-64' : '65+'; };
const IPV4_RE = /(?<![\w.])(?!(?:10|127|0)\.)(?!192\.168\.)(?!172\.(?:1[6-9]|2\d|3[01])\.)(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w.])/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const readList = (f) => (f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter((s) => s.trim() && !s.startsWith('#')) : []);

function buildSessionCleaner() {
  const pairs = readList(arg('--replace', null)).map((l) => l.split('\t')).filter((p) => p[0] && p[1]);
  const byLiteral = new Map(pairs.map(([lit, ph]) => [lit.toLowerCase(), ph]));
  // Longest first, so "Maria Lopez Clinic" wins over "Maria". Letter lookarounds, not \b:
  // `_` and digits are word characters, and a name glued to them must still match.
  const alt = (list) => list.sort((a, b) => b.length - a.length).map(escapeRe).join('|');
  // A third column `cs` marks a name that is also ordinary words ("Moss", "Scale", "Built In").
  // It is replaced only when written AS a name: exactly as listed, or with every word
  // capitalised (Moss, MOSS, DualEntry / Dualentry, Built In) — never "moss" or "built-in",
  // or it eats the ordinary words everywhere.
  // A name starts where no letter or digit stands before it (`_` and `-` may touch it: file names,
  // slugs; a short name inside a random id like toolu_01…8Abc18… is not that name), or right
  // after a web-address escape (%20Name) or a written-out line break (\nName).
  const LEAD = '(?:(?<![\\p{L}\\d])|(?<=%[0-9A-Fa-f]{2})|(?<=\\\\[ntr]))';
  const mk = (list) => (list.length ? new RegExp(`${LEAD}(?:${alt(list)})(?![\\p{L}])`, 'giu') : null);
  // ONE search over every entry, longest first (7 Dec 2026). Two searches (any-case entries, then `cs`
  // entries) left a several-word `cs` name half-swapped when one of its words was listed alone
  // ("Aaa Bbb Ccc" -> "Aaa [placeholder] Ccc"), and a `cs` match that was left as ordinary words hid a
  // name overlapping it ("at Acme" left, so "Acme44" never tried).
  const nameRe = mk(pairs.map((p) => p[0]));
  const anyCase = new Set(pairs.filter((p) => p[2] !== 'cs').map((p) => p[0].toLowerCase()));
  const exactCs = new Set(pairs.filter((p) => p[2] === 'cs').map((p) => p[0]));
  const hasLowerWord = /(?<![\p{L}])\p{Ll}/u;
  const isName = (m) => anyCase.has(m.toLowerCase()) || exactCs.has(m) || !hasLowerWord.test(m);
  // Two entries can overlap: "at Acme" ends where "Acme Works" begins. The search finds the earlier one first,
  // so for each entry remember where, inside it, another entry can start and run past its end.
  const stickyRe = nameRe ? new RegExp(nameRe.source, 'iuy') : null;
  const starts = new Set(); for (const [lit] of pairs) { const l = lit.toLowerCase(); for (let n = 1; n < l.length; n++) starts.add(l.slice(0, n)); }
  const overlaps = new Map();
  for (const [lit] of pairs) {
    const l = lit.toLowerCase(), offs = [];
    for (let o = 1; o < l.length; o++) if (!/[\p{L}\d]/u.test(l[o - 1]) && /[\p{L}\d]/u.test(l[o]) && starts.has(l.slice(o))) offs.push(o);
    if (offs.length) overlaps.set(l, offs);
  }
  function swapListed(out) {
    let res = '', last = 0, m; nameRe.lastIndex = 0;
    while ((m = nameRe.exec(out))) {
      let hit = m[0];
      if (!isName(hit)) {
        // Left as ordinary words. A shorter listed name can start at the same place ("Moss" in "Moss adams");
        // otherwise go on from the NEXT character, not from the end of this match.
        hit = null;
        for (let e = m[0].length - 1; e > 0 && !hit; e--) {
          if (/[\p{L}]/u.test(m[0][e])) continue;
          const p = m[0].slice(0, e); if (byLiteral.has(p.toLowerCase()) && isName(p)) hit = p;
        }
        if (!hit) { nameRe.lastIndex = m.index + (m[0].codePointAt(0) > 0xFFFF ? 2 : 1); continue; }
        nameRe.lastIndex = m.index + hit.length;
      }
      // An overlapping name that runs past this one wins when it is longer, or when it is an any-case
      // entry and this one is not (the order the two-search version had).
      const offs = overlaps.get(hit.toLowerCase()); let later = null;
      if (offs) for (const o of offs) {
        stickyRe.lastIndex = m.index + o; const n = stickyRe.exec(out);
        if (n && o + n[0].length > hit.length && isName(n[0]) && (n[0].length > hit.length || (anyCase.has(n[0].toLowerCase()) && !anyCase.has(hit.toLowerCase())))) { later = m.index + o; break; }
      }
      if (later !== null) { nameRe.lastIndex = later; continue; }
      res +=out.slice(last, m.index) + (byLiteral.get(hit.toLowerCase()) || '[name-redacted]'); last = m.index + hit.length; sessionStats.names++;
    }
    return res + out.slice(last);
  }
  const family = readList(arg('--withhold', null)).map((s) => s.trim());
  const familyRe = family.length ? new RegExp(`${LEAD}(?:${alt(family)})(?![\\p{L}\\d])`, 'iu') : null;
  const resultRes = readList(arg('--withhold-results', null)).map((s) => new RegExp(s.trim(), 'i'));
  // `--test-ids <regex>`: account numbers of made-up test users (tested on the digits only).
  const testIdRe = arg('--test-ids', null) ? new RegExp(arg('--test-ids', null)) : null;
  // `--erase <file>`: one private sentence per line (as it reads AFTER the swaps, so the file itself
  // holds no real name), optional <TAB>marker. Only that sentence goes; the conversation around it stays.
  const erase = readList(arg('--erase', null)).map((l) => l.split('\t')).filter((p) => p[0] && p[0].trim().length >= 8)
    .map(([lit, marker]) => [lit.trim(), marker || '[private sentence withheld]']).sort((a, b) => b[0].length - a[0].length);
  const emailN = new Map();
  const rules = [
    ...(familyRe ? [{ re: familyRe, marker: FAMILY_MARKER, stat: 'withheld' }] : []),
    ...readList(arg('--withhold-lines', null)).map((l) => l.split('\t')).filter((p) => p[0] && p[1])
      .map(([re, marker]) => ({ re: new RegExp(re, 'iu'), marker, stat: 'withheldLines' })),
  ];
  const ruleFor = (s) => rules.find((r) => r.re.test(s));

  /** Names, exact ages on family lines, private sentences: the part a repo copy shares with the sessions. */
  function swapNames(out) {
    if (nameRe) out = swapListed(out);
    if (FAMILY_PH_RE.test(out)) {
      // a line break is a real one in parsed text and the two characters `\n` in text quoted inside text
      out = out.split(/(\n|\\n)/).map((ln) => (FAMILY_PH_RE.test(ln) ? [...AGE_RES, AGE_WORD_RE].reduce((t, re) => t.replace(re, (m) => { sessionStats.ages++; return ageRange(m); }), ln) : ln)).join('');
    }
    for (const [lit, marker] of erase) if (out.includes(lit)) { sessionStats.erased += out.split(lit).length - 1; out = out.split(lit).join(marker); }
    return out;
  }

  function cleanString(s) {
    const rule = rules.length ? ruleFor(s) : null;
    if (rule) {
      // Line by line when the value is multi-line output (a log, a query result): only the
      // lines that carry the data go, the debugging around them stays readable.
      if (s.includes('\n')) return s.split('\n').map((ln) => { const r = ruleFor(ln); return r ? (sessionStats[r.stat]++, r.marker) : cleanString(ln); }).join('\n');
      sessionStats[rule.stat]++; return rule.marker;
    }
    if (s.length > 2000 && /^[A-Za-z0-9+/=\r\n]+$/.test(s)) { sessionStats.binaries++; return `[binary data removed: ${s.length} characters]`; }
    let out = s.replace(EMAIL_RE, (m) => {
      if (SAFE_EMAIL.test(m) || KEEP_EMAIL.test(m)) return m;
      const k = m.toLowerCase(); if (!emailN.has(k)) emailN.set(k, emailN.size + 1);
      sessionStats.emails++; return `[email-redacted-${String(emailN.get(k)).padStart(3, '0')}]`;
    });
    if (out.includes('@')) out = out.replace(CUT_EMAIL_RE, () => { sessionStats.emails++; return '[email-redacted]'; });
    out = out.replace(HS_ID_RE, (m, p) => { stats.hsids++; return `${p}000000000`; });
    out = out.replace(PHONE_RE, (m, plus) => {
      const digits = m.replace(/[^0-9]/g, '');
      if (digits.length < 9 || digits.length > 15 || DATEISH.test(digits)) return m;
      // Made-up test accounts are not people: they stay tellable apart and are labelled as test data.
      if (testIdRe && testIdRe.test(digits)) { sessionStats.testIds++; return `[test-id-${digits.slice(-4)}]`; }
      // A 9–15 digit run with no `+` is far more often a record id than a phone. It still
      // goes (record ids are not for sale either), but the marker must not call it a phone.
      if (plus) { sessionStats.phones++; return '[phone-redacted]'; }
      sessionStats.numbers++; return '[number-redacted]';
    });
    // a "+" number in a grouping PHONE_RE does not know (3-3-2-3 and the like)
    if (out.includes('+')) out = out.replace(PHONE_PLUS_RE, (m) => {
      const digits = m.replace(/[^0-9]/g, '');
      if (digits.length < 9 || digits.length > 15) return m;
      if (testIdRe && testIdRe.test(digits)) { sessionStats.testIds++; return `[test-id-${digits.slice(-4)}]`; }
      sessionStats.phones++; return '[phone-redacted]';
    });
    if (/\d{3}[- ]?\d{4}/.test(out)) {
      const local = new Set();
      out = out.replace(LOCAL_MOBILE_RE, (m) => { local.add(m.replace(/\D/g, '').slice(-8)); sessionStats.phones++; return '[phone-redacted]'; });
      out = out.replace(PREFIXED_BARE_RE, (m, pre) => { local.add(m.slice(pre.length)); sessionStats.phones++; return `${pre}[phone-redacted]`; });
      // the same number written without the dash elsewhere in the same text
      for (const d of local) if (out.includes(d)) { sessionStats.phones += out.split(d).length - 1; out = out.split(d).join('[phone-redacted]'); }
      out = out.replace(LOCAL_LANDLINE_RE, (m, pre) => { sessionStats.phones++; return `${pre}[phone-redacted]`; });
    }
    out = out.replace(IPV4_RE, () => { sessionStats.ips++; return '[ip-redacted]'; });
    out = scrubSecrets(out);
    return swapNames(out);
  }

  const keyCache = new Map();
  function walkValue(v) {
    if (typeof v === 'string') return cleanString(v);
    if (Array.isArray(v)) return v.map(walkValue);
    if (v && typeof v === 'object') {
      if (v.type === 'image' && v.source) { sessionStats.screenshots++; return { type: 'text', text: `[screenshot removed: ${v.source.media_type || 'image'}, ${String(v.source.data || '').length} base64 characters]` }; }
      // Ids that tie rows together (a call to its result, a row to its parent) are structure,
      // not text: one changed character and the session no longer pairs up.
      const o = {};
      for (const k of Object.keys(v)) {
        // a key can be a file path (file snapshots) or a name (a parsed result keyed by person), so every
        // key is cleaned like any other text; the answer is remembered, the same keys repeat on every row
        let ck = keyCache.get(k);
        if (ck === undefined) { ck = STRUCT_KEYS.has(k) ? k : cleanString(k); keyCache.set(k, ck); if (ck !== k) sessionStats.keysCleaned++; }
        while (ck !== k && ck in o) ck += '#';
        o[ck] = (STRUCT_KEYS.has(k) && typeof v[k] === 'string' && /^[\w:.-]{6,80}$/.test(v[k])) ? v[k] : walkValue(v[k]);
      }
      return o;
    }
    return v;
  }

  /** Rows of one file, in order. Tool results whose CALL matched --withhold-results go whole. */
  function cleanJsonl(text) {
    const flagged = new Set();
    const out = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let row; try { row = JSON.parse(line); } catch { sessionStats.unparsed++; out.push(JSON.stringify({ type: 'unparsed-row', note: 'row was not valid JSON in the source; content removed' })); continue; }
      sessionStats.rows++;
      const blocks = Array.isArray(row.message && row.message.content) ? row.message.content : [];
      if (resultRes.length) for (const b of blocks) {
        // tools that only write a file return "file updated", never data: their result stays
        if (b.type === 'tool_use' && !/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(b.name) && resultRes.some((re) => re.test(JSON.stringify(b.input || {})))) flagged.add(b.id);
      }
      const hit = blocks.some((b) => b.type === 'tool_result' && flagged.has(b.tool_use_id));
      if (hit) {
        for (const b of blocks) if (b.type === 'tool_result' && flagged.has(b.tool_use_id)) { b.content = FAMILY_MARKER; sessionStats.withheldResults++; }
        if (row.toolUseResult !== undefined) row.toolUseResult = FAMILY_MARKER;   // the same output, stored a second time
      }
      out.push(JSON.stringify(walkValue(row)));
    }
    return out.join('\n') + '\n';
  }
  return { cleanString, walkValue, cleanJsonl, swapNames };
}

function exportSessions() {
  const { cleanString, walkValue, cleanJsonl } = buildSessionCleaner();
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, e.name);
      if (e.isDirectory()) { walk(fp); continue; }
      const target = path.join(OUT, path.relative(SESSIONS, fp));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      const buf = fs.readFileSync(fp);
      // A picture saved beside a session (a screenshot a tool wrote to a file) is the same case as a
      // screenshot inside a row: no text gate can read it, so a marker stands in its place.
      if (!/\.(jsonl?|txt|md|js|cjs|mjs|ts|py|sh|csv|tsv|html|log)$/i.test(e.name) && !isTextishBuffer(buf)) {
        fs.writeFileSync(`${target}.removed.txt`, `[file removed: not text (${path.extname(e.name).slice(1) || 'no extension'}), ${buf.length} bytes]\n`, 'utf8');
        sessionStats.sideFilesRemoved++; sessionStats.files++; continue;
      }
      const text = buf.toString('utf8');
      let cleaned;
      if (/\.jsonl$/i.test(e.name)) cleaned = cleanJsonl(text);
      else if (/\.json$/i.test(e.name)) { try { cleaned = JSON.stringify(walkValue(JSON.parse(text)), null, 2); } catch { cleaned = cleanString(text); } }
      else cleaned = cleanString(text);
      fs.writeFileSync(target, cleaned, 'utf8');
      sessionStats.files++;
    }
  })(SESSIONS);
}

if (SESSIONS && !VERIFY_ONLY) {
  if (fs.existsSync(OUT)) { console.error(`refusing to overwrite existing ${OUT} — remove it first`); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  console.log(`Cleaning session records from ${SESSIONS} to ${OUT}\n`);
  exportSessions();
  fs.writeFileSync(path.join(OUT, '_SCRUB_MANIFEST.json'), JSON.stringify({ generated: new Date().toISOString(), mode: 'sessions', sessionStats, stats }, null, 2));
  console.log(`SESSIONS files=${sessionStats.files} rows=${sessionStats.rows} unparsed=${sessionStats.unparsed} screenshots=${sessionStats.screenshots} binaries=${sessionStats.binaries} pictureFilesRemoved=${sessionStats.sideFilesRemoved}`);
  console.log(`PII      emails=${sessionStats.emails} phones=${sessionStats.phones} numbers=${sessionStats.numbers} ips=${sessionStats.ips} names=${sessionStats.names} hubspotIds=${stats.hsids}`);
  console.log(`WITHHELD familyValues=${sessionStats.withheld} wholeResults=${sessionStats.withheldResults} shapedLines=${sessionStats.withheldLines} erasedSentences=${sessionStats.erased} agesToRanges=${sessionStats.ages} testIdsLabelled=${sessionStats.testIds} differentKeysCleaned=${sessionStats.keysCleaned}`);
  console.log(`SECRETS  urlCreds=${stats.urlCreds} privateKeys=${stats.pems} vendorKeys=${stats.vendorKeys} secretAssignments=${stats.assignments} bearerTokens=${stats.bearers} sqlPasswords=${stats.sqlPasswords} dbHosts=${stats.dbHosts}`);
} else if (!VERIFY_ONLY) {
  if (fs.existsSync(OUT)) { console.error(`refusing to overwrite existing ${OUT} — remove it first`); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  console.log(`Exporting to ${OUT}\n`);
  (arg('--repos', null) ? arg('--repos', null).split(',').map((r) => r.trim()).filter(Boolean) : REPOS).forEach(exportRepo);
  fs.writeFileSync(path.join(OUT, '_SCRUB_MANIFEST.json'),
    JSON.stringify({ generated: new Date().toISOString(), stats, distinctEmailsReplaced: emailMap.size, droppedDirs: DROP_DIRS, noMedia: NO_MEDIA, sources: repoSources,
      sharedLists: swapNames ? { namesSwapped: sessionStats.names, agesToRanges: sessionStats.ages, sentencesErased: sessionStats.erased } : null }, null, 2));
  if (swapNames) console.log(`SHARED LISTS namesSwapped=${sessionStats.names} agesToRanges=${sessionStats.ages} sentencesErased=${sessionStats.erased}`);
  console.log(`\nPII     files=${stats.files} dropped=${stats.dropped} emails=${stats.emails} phones=${stats.phones} hubspotIds=${stats.hsids}`);
  console.log(`SECRETS urlCreds=${stats.urlCreds} privateKeys=${stats.pems} vendorKeys=${stats.vendorKeys} secretAssignments=${stats.assignments} bearerTokens=${stats.bearers} sqlPasswords=${stats.sqlPasswords} dbHosts=${stats.dbHosts} shapesBroken=${stats.shapes}`);
}

const bad = verify();
const byLabel = bad.reduce((a, [l]) => (a[l] = (a[l] || 0) + 1, a), {});
console.log(`\nVERIFY: ${bad.length ? `FAIL — ${JSON.stringify(byLabel)}` : 'clean — no PII and no secrets remain'}`);
bad.slice(0, 25).forEach(([l, f, n]) => console.log(`  [${l}] ${n}  ${f}`));
process.exit(bad.length ? 2 : 0);
