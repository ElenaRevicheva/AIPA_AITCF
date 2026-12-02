#!/usr/bin/env node
/**
 * espaluz-backfill-outlook.cjs — give one week's EspaLuz first-contact rows the Outlook PDF they already promise.
 *
 * Why (2 Dec 2026): the EspaLuz intro says "también va adjunto en PDF" since 23 Nov, but the lead machine only
 * started writing `attachments` on the registry row on 2 Dec. The 30 Nov batch was staged without it, so a send
 * would have claimed a PDF it did not carry. The lead machine is fixed going forward; this backfills a week.
 *
 * Only touches rows that: are offer=espaluz, are a FIRST contact (not "-fu"), carry the given week --code, have no
 * attachments yet, and whose draft really says the PDF is attached. Also stamps line=pain_point (what they carry).
 * Rows whose address is a template placeholder (first_last@, name@, example.com) are reported and left alone.
 * Prints slugs and deal ids only, never an address. Dry run by default; --apply writes, after a timestamped backup.
 *
 *   node scripts/espaluz-backfill-outlook.cjs --code=f20261130bb43 [--apply]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { OUTLOOK_ES_ATTACHMENT } = require('../docs/selling/espaluz-kit.cjs');

const ROOT = path.join(__dirname, '..');
const REG = path.join(ROOT, 'docs/selling/outreach-registry.json');
const APPLY = process.argv.includes('--apply');
const code = (process.argv.find((a) => a.startsWith('--code=')) || '').split('=')[1];
if (!code) { console.error('need --code=<week code>'); process.exit(1); }

const PLACEHOLDER = /^(first[._-]?last|firstname|name|email|your[._-]?email)@|@example\.(com|org)$/i;
const reg = JSON.parse(fs.readFileSync(REG, 'utf8'));
if (!fs.existsSync(path.join(ROOT, OUTLOOK_ES_ATTACHMENT.path))) { console.error('Outlook PDF missing on disk'); process.exit(1); }

const changed = [];
for (const [slug, row] of Object.entries(reg)) {
  if (row.offer !== 'espaluz' || slug.endsWith('-fu') || row.code !== code) continue;
  if (PLACEHOLDER.test(String(row.email || ''))) { console.log(`SKIP placeholder address · ${slug} · deal ${row.dealId || '-'}`); continue; }
  if (row.attachments?.length) { console.log(`ok already attached · ${slug}`); continue; }
  const draft = row.emailDraft && fs.existsSync(path.join(ROOT, row.emailDraft)) ? fs.readFileSync(path.join(ROOT, row.emailDraft), 'utf8') : '';
  if (!/adjunto en PDF/.test(draft)) { console.log(`SKIP draft does not promise the PDF · ${slug}`); continue; }
  row.attachments = [OUTLOOK_ES_ATTACHMENT];
  if (!row.line) row.line = 'pain_point';
  changed.push(slug);
  console.log(`${APPLY ? 'ATTACH' : 'would attach'} · ${slug} · deal ${row.dealId || '-'}`);
}
if (APPLY && changed.length) {
  const bak = `${REG}.bak-${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)}`;
  fs.copyFileSync(REG, bak);
  fs.writeFileSync(REG, JSON.stringify(reg, null, 2) + '\n', 'utf8');
  console.log(`written (${changed.length} rows) · backup ${path.basename(bak)}`);
} else {
  console.log(`${changed.length} row(s) ${APPLY ? 'to write: none' : 'would change (dry run)'}`);
}
