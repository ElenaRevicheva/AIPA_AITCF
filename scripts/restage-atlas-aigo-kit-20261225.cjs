#!/usr/bin/env node
/**
 * ONE-OFF (Elena, 25 Dec 2026): "send them… inside the message, you should also wire my YouTube videos".
 * The 7 [CLIENT-ATLAS] email leads (4 re-staged; 2 skipped and 1 held, reasons inline) staged 17 Aug – 7 Sep are still in 🔥 I Act TODAY in the OLD format
 * (no film, no PDF, no Cc, August audit scores). Re-stage them with the AI Growth Operator kit, exactly as
 * scripts/backfill-atlas-aigo-kit-20261012.cjs did on 13 Oct: letters built by the lead machine's OWN
 * builders (film chosen by aigoVideoLinesFor, deck PDF attached, Elena in Cc), a FRESH score from her own
 * audit API, the real business name instead of the scraped page title.
 *
 * Additive: old notes and drafts stay (drafts backed up first); a NEW note per deal carries the new buttons.
 * Sends nothing. Sending is the one-click sender, only after Elena's clear yes.
 *   node scripts/restage-atlas-aigo-kit-20261225.cjs            # dry run, prints letters + fresh audits
 *   node scripts/restage-atlas-aigo-kit-20261225.cjs --apply
 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
process.env.ATLAS_AIGO_KIT = '1'; // this one-off IS the kit: switch on for its own process only
const LM = require('./atlas-lead-machine.cjs');
const { loadRegistry, saveRegistry, buildHubSpotEmailAnchor } = require('./wa-link-lib.cjs');
const { AIGO_DECK_ES_ATTACHMENT, ELENA_COPY_CC } = require('../docs/selling/aigo-kit.cjs');
const { hubspotKey, hubspotBase } = require('./hs-env.cjs');
const APPLY = process.argv.includes('--apply');

const WA = 'whatsapp_ai_agents';
// Addresses come from the registry rows (already on Oracle, gitignored data), never from this file.
const LEADS = [
  { slug: 'servicios-de-contabilidad-en-panama-c-s-a-atlas', company: 'C.S.A. Servicios de Contabilidad', website: 'https://www.csapty.com',
    city: 'Panama City', query: 'contabilidad', lane: 'ai_automation', angle: 'urgency_scarcity' },
  { slug: 'san-juan-dentist-dental-tourism-atlas', company: 'Dental Avenue', website: 'https://dentalavenuecr.com',
    city: 'San Jose Costa Rica', query: 'dental clinic', lane: WA, angle: 'authority', mode: 'skip',
    why: 'homepage serves an empty page (200, 0 bytes on 25 Dec): the 48/100 measures a blank page, not the clinic' },
  { slug: 'dds-dental-atlas', company: 'DDS Dental', website: 'https://www.ddsdentalcr.com',
    city: 'San Jose Costa Rica', query: 'dental clinic', lane: WA, angle: 'authority', mode: 'skip',
    why: 'the audit API got no answer from the site twice on 25 Dec: no real score, no letter' },
  { slug: 'cirujana-pl-stica-jenny-diaz-atlas', company: 'Dra. Jenny Díaz, Cirujana Plástica', website: 'https://jennydiazcirujanaplastica.com',
    city: 'Medellin Colombia', query: 'cirugía estética clinic', lane: WA, angle: 'authority' },
  { slug: 'my-medical-vacations-medical-tourism-cancun-mexi-atlas', company: 'My Medical Vacations', website: 'https://mymedicalvacations.com',
    city: 'Cancun Mexico', query: 'medical clinic', lane: WA, angle: 'authority' },
  { slug: 'discover-the-benefits-of-medical-tourism-at-hosp-atlas', company: 'Hospital Galenia', website: 'https://hospitalgalenia.com',
    city: 'Cancun Mexico', query: 'hospital medical clinic', lane: WA, angle: 'authority' },
  // Not a clinic: crisalix.com is an international 3D-simulation software platform for surgeons. The letter
  // offers a WhatsApp booking agent "in Medellín" to a business that does not take patients: warning note only.
  { slug: 'find-plastic-surgeons-and-cosmetic-professionals-atlas', mode: 'hold', company: 'Crisalix (software platform)', website: 'https://www.crisalix.com' },
];

async function hs(method, p, body, attempt = 0) {
  const r = await fetch(hubspotBase() + p, {
    method, headers: { Authorization: `Bearer ${hubspotKey()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 429 && attempt < 8) { await new Promise((s) => setTimeout(s, 1500 * (attempt + 1))); return hs(method, p, body, attempt + 1); }
  const t = await r.text();
  if (!r.ok) throw new Error(`${method} ${p.split('?')[0]} ${r.status} ${t.slice(0, 160)}`);
  return t ? JSON.parse(t) : {};
}
// Same call as atlas-lead-machine.cjs auditSite() (not exported there; the Monday machine stays untouched).
const VIS = (fs.readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^VISIBILITY_API_KEY=(.+)$/m) || [])[1]?.trim();
async function auditSite(url) {
  try {
    const r = await fetch('https://webhook.aideazz.xyz/cto/v1/visibility', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-API-Key': VIS },
      body: JSON.stringify({ url }), signal: AbortSignal.timeout(120000),
    });
    if (!r.ok) return null;
    const d = await r.json();
    if (typeof d.score !== 'number') return null;
    const cat = (id) => (d.categories || []).find((c) => c.id === id)?.score ?? null;
    return { score: d.score, grade: d.grade || '', aeo: d.aeo ?? cat('aeo'), geo: d.geo ?? cat('geo'), aiAccess: cat('aiAccess'),
      blocked: (d.checks || []).some((c) => c.id === 'http-response' && c.status === 'fail') };
  } catch { return null; }
}
const assoc = (dealId) => [{ to: { id: dealId }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: 214 }] }];

(async () => {
  const reg = loadRegistry();
  const ledger = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/resend-ledger.json'), 'utf8')); } catch { return []; } })();
  const sent = new Set((Array.isArray(ledger) ? ledger : Object.values(ledger)).map((e) => e.slug));
  let fileId = null;
  if (APPLY) {
    const bk = path.join(process.env.HOME || ROOT, '_session-backups', 'atlas-aigo-restage-20261225');
    fs.mkdirSync(bk, { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'docs/selling/outreach-registry.json'), path.join(bk, 'outreach-registry.json'));
    for (const l of LEADS) for (const s of [l.slug, `${l.slug}-fu`]) for (const f of [`${s}-email.txt`, `${s}.txt`]) {
      const p = path.join(ROOT, 'docs/selling/drafts', f);
      if (fs.existsSync(p)) fs.copyFileSync(p, path.join(bk, f));
    }
    console.log(`backup → ${bk}`);
    const { uploadOutreachFile } = require('./hs-files.cjs');
    const f = await uploadOutreachFile(path.join(ROOT, AIGO_DECK_ES_ATTACHMENT.path), AIGO_DECK_ES_ATTACHMENT.filename);
    fileId = String(f.id);
    console.log(`deck file ${fileId}${f.reused ? ' (reused)' : ''}`);
  }
  for (const l of LEADS) {
    const row = reg[l.slug];
    if (!row?.dealId || !row.email) throw new Error(`${l.slug}: no registry row / email`);
    if (sent.has(l.slug) || sent.has(`${l.slug}-fu`)) { console.log(`skip ${l.slug}: already sent`); continue; }
    if (l.mode === 'skip') { console.log(`\n══ SKIP ${l.company}: ${l.why}`); continue; }
    if (l.mode === 'hold') {
      console.log(`\n══ HOLD ${l.company} · deal ${row.dealId} — warning note only`);
      if (APPLY) await hs('POST', '/crm/v3/objects/notes', { properties: { hs_timestamp: Date.now(), hs_note_body:
        `<b>⚠️ NO ENVIAR — 25 Dec</b><br>${l.website} no es una clínica: es <b>${l.company}</b>, software de simulación 3D para cirujanos, ` +
        `con clientes en muchos países. La carta de Atlas le ofrece un agente de reservas por WhatsApp "en Medellín" a un negocio que no recibe pacientes.` },
        associations: assoc(row.dealId) });
      continue;
    }
    const audit = await auditSite(l.website);
    if (!audit) { console.log(`\n══ ${l.company}: audit failed — NOT re-staged`); continue; }
    const lead = { ...l, email: row.email };
    const first = LM.buildDraft(lead, audit, { angle: l.angle });
    const fu = LM.buildFuDraft(lead, audit, { angle: l.angle });
    const label = audit.blocked ? 'audit: bloqueado' : `audit: ${audit.score}/${audit.grade}`;
    console.log(`\n══ ${l.company} · deal ${row.dealId} · ${label} (Aug/Sep: ${row.score ?? '?'})`);
    console.log(`SUBJECT: ${first.subject}\n${first.body}\n── FU: ${fu.subject}`);
    if (!APPLY) continue;
    const common = { company: l.company, email: row.email, score: audit.score, dealId: row.dealId, cc: ELENA_COPY_CC, attachments: [AIGO_DECK_ES_ATTACHMENT] };
    for (const [slug, m] of [[l.slug, first], [`${l.slug}-fu`, fu]]) {
      const er = `docs/selling/drafts/${slug}-email.txt`;
      fs.writeFileSync(path.join(ROOT, er), `SUBJECT: ${m.subject}\n\nTO: ${row.email}\n\n${m.body}\n`, 'utf8');
      reg[slug] = { ...(reg[slug] || {}), ...common, emailDraft: er };
    }
    saveRegistry(reg);
    const tag = l.lane === WA ? 'WhatsApp agent' : 'automation';
    await hs('PATCH', `/crm/v3/objects/deals/${row.dealId}`, { properties: { dealname: `[CLIENT-ATLAS] ${l.company} — ${tag} (${label}) · ${l.angle}` } });
    const btn = [
      buildHubSpotEmailAnchor(l.slug, row.email, `✉️ EMAIL 1er CONTACTO — aipa@aideazz.xyz (${row.email}) · Cc Elena · PDF + video`),
      buildHubSpotEmailAnchor(`${l.slug}-fu`, row.email, `✉️ EMAIL FU — aipa@aideazz.xyz (${row.email}) · Cc Elena · PDF + video`),
    ];
    const note = await hs('POST', '/crm/v3/objects/notes', {
      properties: { hs_timestamp: Date.now(), hs_attachment_ids: fileId, hs_note_body: [
        `<b>🔁 25 Dec — kit AI Growth Operator: video + presentación PDF + Cc Elena, auditoría nueva</b><br>`,
        btn.join('<br>'), `<br><br><b>Sitio:</b> ${l.website} · <b>${label}</b> (antes: ${row.score ?? '?'})<br><hr>`,
        `<b>Asunto:</b> ${first.subject}<br><br><pre style="white-space:pre-wrap;font-family:inherit">${first.body.replace(/</g, '&lt;')}</pre>`,
      ].join('') },
      associations: assoc(row.dealId),
    });
    console.log(`  note ${note.id}`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
