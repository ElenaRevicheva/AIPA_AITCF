#!/usr/bin/env node
/**
 * Contract: /visualize aliases stay stable; only pins.ts changes on a grade bump.
 * Run: node scripts/test-atuona-video-pins.cjs
 */
const fs = require('fs');
const path = require('path');
const pins = fs.readFileSync(path.join(__dirname, '..', 'src', 'atuona-video-pins.ts'), 'utf8');

let pass = 0;
const fails = [];
const ok = (name, cond) => {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fails.push(name);
    console.log(`  ✗ ${name}`);
  }
};

ok('luma pin is ray-3.2', pins.includes("fallback: 'ray-3.2'"));
ok('omni pin is gemini-omni-1.2-flash', pins.includes("fallback: 'gemini-omni-1.2-flash'"));
ok('runway pin is gen4.5', pins.includes("fallback: 'gen4.5'"));
ok('veo pin is veo-3.1-generate-preview', pins.includes("fallback: 'veo-3.1-generate-preview'"));
ok('kling pin is kwaivgi/kling-v4.0', pins.includes("fallback: 'kwaivgi/kling-v4.0'"));
ok('seedance pin is bytedance/seedance-2.5', pins.includes("fallback: 'bytedance/seedance-2.5'"));
ok('deepseek pin grade is DeepSeek video', pins.includes("grade: 'DeepSeek video'"));
ok('menu order includes all seven engines', pins.includes("'luma'") && pins.includes("'deepseek'") && pins.includes('VIDEO_PIN_ORDER'));

// 7 Dec 2026: the menu named "Kling 2.6" and "Veo 3.1" while the bot ran Kling 3.0 Omni and Veo was shut down.
// The default order is now written once (defaultVideoChainLabel) and every Telegram text reads it.
const bot = fs.readFileSync(path.join(__dirname, '..', 'src', 'atuona-creative-ai.ts'), 'utf8');
ok('default chain label is built from the pins', pins.includes('export function defaultVideoChainLabel'));
ok('menu, help and status read the label', (bot.match(/\$\{defaultVideoChainLabel\(\)\}/g) || []).length >= 3);
ok('no hand-written chain names a stale model', !/Kling v?2\.6 →|→ Veo( 3\.1)? →|→ Kling v?2\.6/.test(bot));
ok('Veo is out of the default chain', !bot.includes('2e. GOOGLE VEO 3.1'));
ok('Veo is out of the backup chain', !bot.includes("exclude.has('veo')"));
ok('Kling 4.0 is sent its own size field', bot.includes('klingInput.resolution = KLING_VIDEO_RESOLUTION'));
ok('Kling is not asked twice in one run', bot.includes('if (replicate && !klingTried)'));
// 8 Dec 2026: Telegram timed out (ETIMEDOUT) on the optional note sent after a delivered video. The error stopped the free
// Director's Cut and the gallery save that come after it, and the bot told Elena the whole command had failed.
const auditAt = bot.indexOf('const sendKnowledgeAuditAfterVideo = async');
const audit = bot.slice(auditAt, bot.indexOf('Generating cinematic prompt', auditAt));
ok('the after-video note is found', audit.length > 200 && audit.length < 2500);
ok('the after-video note tries twice and never throws', /attempt <= 2/.test(audit) && /catch \(e: any\)/.test(audit) && !/^\s*await ctx\.reply\(\s*$/m.test(audit));
ok('every delivered video still starts the cut after the note', (bot.match(/await sendKnowledgeAuditAfterVideo\(\);\s+startDirectorsCutPipeline\(/g) || []).length === 4);

// 7 Dec 2026, evening: Elena found the Kling video better than Luma's cut. The cut asks Kling first, and a Luma cut
// may only be anchored on the clip's own first frame (page 100 opened on one picture and turned into another woman).
const pipeline = bot.slice(bot.indexOf('async function startDirectorsCutPipeline'), bot.indexOf('// NFT METADATA CREATOR'));
ok('automatic cut asks Kling before Luma', pipeline.indexOf('directorsCutViaKling(') > 0 && pipeline.indexOf('directorsCutViaKling(') < pipeline.indexOf('startModifyVideo('));
const dcut = bot.slice(bot.indexOf("atuonaBot.command(['dcut', 'directorscut']"), bot.indexOf("atuonaBot.command('videostatus'"));
ok('/dcut asks Kling, then Luma, then Venice', dcut.indexOf('directorsCutViaKling(') > 0 && dcut.indexOf('directorsCutViaKling(') < dcut.indexOf('startModifyVideo(') && dcut.indexOf('startModifyVideo(') < dcut.indexOf('directorsCutViaVenice('));
ok('Kling edit sends the clip as base_video', bot.includes('base_video: baseVideoUrl'));
ok("Luma's anchor is the clip's own first frame", bot.includes("from: \"the video's own first frame\""));
ok('a softened-keyframe page never gets the gallery still as anchor', bot.includes('const stillIsTheSource = !page.videoKeyframeUrl;'));
ok('Kling base video length is a setting, 8 s by default', /KLING_VIDEO_SECONDS[\s\S]{0,260}: 8;/.test(bot) && bot.includes('duration: klingIsV4 ? KLING_VIDEO_SECONDS : 5'));
ok('cut writer leads with a turning treatment', bot.includes('DCUT_TREATMENTS[dcutTreatmentTurn++ % DCUT_TREATMENTS.length]'));

// 7 Dec 2026, page 100: the register said "the air itself turns to paint" and Kling returned the woman as an oil
// painting. Every register must be something a camera can film; painting words are stripped from every direction.
const regs = bot.slice(bot.indexOf('const DCUT_TREATMENTS: ReadonlyArray'), bot.indexOf('let dcutTreatmentTurn'));
ok('no register is a painting technique', !/paint|brush|stroke|canvas|impressionis|planes of/i.test(regs) && /BROKEN LIGHT/.test(regs));
ok('Kling is told the clip stays live-action', bot.includes('It is live-action film footage and must stay live-action') && !bot.includes("'Restyle @video_1"));
ok('a painter name is removed, not turned into "painterly"', !bot.includes("'painterly')"));
// The stripper itself, run on the words that produced the painted woman.
const src = bot.slice(bot.indexOf('function stripPaintWords'), bot.indexOf('function sanitizeModifyPrompt'));
const body = src.slice(src.indexOf('return text') + 'return text'.length, src.lastIndexOf(';'));
const strip = new Function('text', 'return text' + body + ';');
const was = 'Impressionist air-paint takes over: the corridor\u2019s broken white breaks into dry strokes, like an oil painting, painterly brushstrokes on a canvas. Chipped paint on the wall stays.';
const now = strip(was);
ok('stripper removes painting words', !/impressionis|air-paint|strokes|oil paint|painterly|brushstroke|canvas|painting/i.test(now));
ok('the wall keeps its surface, as plaster', /Chipped plaster on the wall stays\./.test(now) && !/paint/i.test(now));

// 7 Dec 2026 evening, "the Arearea way" (Elena: "Yes ... golden middle ... maximum human, realistic, moving videos ...
// bonded to my true poetry"). Arearea's look was in the still, filmed once, finished with ffmpeg; it never re-filmed a clip.
const finishSrc = fs.readFileSync(path.join(__dirname, '..', 'src', 'atuona-dcut-finish.ts'), 'utf8');
ok('finishing pass has three looks named like the effect registers', /DCUT_FINISH_LOOKS = \['SURREAL', 'BROKEN LIGHT', 'FEVER COLOUR'\]/.test(finishSrc));
ok('finishing pass runs no model and no network', !/replicate|fetch\(|https?:\/\/|api[_-]?key/i.test(finishSrc));
ok('finishing pass keeps the sound and stays under the Telegram link limit', finishSrc.includes("'-map', '0:a?'") && finishSrc.includes("'-maxrate', '12M'"));
ok('automatic cut tries the free finishing pass before any paid edit', pipeline.indexOf('directorsCutViaFinish(') > 0 && pipeline.indexOf('directorsCutViaFinish(') < pipeline.indexOf('directorsCutViaKling('));
ok('/dcut is the free finishing pass; /dcut ai is the paid chain', dcut.indexOf('directorsCutViaFinish(') > 0 && dcut.indexOf('directorsCutViaFinish(') < dcut.indexOf('directorsCutViaKling(') && dcut.includes('wantsAiEdit'));
const freeBranch = dcut.slice(dcut.indexOf('if (!wantsAiEdit && dcutFinishEnabled())'), dcut.indexOf('let pending = viz.directorsCutPending'));
ok('a failed free pass on /dcut never spends: it stops and names /dcut ai', freeBranch.length > 200 && !/directorsCutViaKling|startModifyVideo|directorsCutViaVenice/.test(freeBranch) && freeBranch.includes('Nothing was spent'));
ok('one switch removes the finishing pass (DCUT_FINISH)', finishSrc.includes('process.env.DCUT_FINISH'));
ok('the old quiet anchor is kept and one switch brings it back (ATUONA_MOTION)', bot.includes('const VIDEO_MOTION_ANCHOR_SUBTLE =') && bot.includes('Subtle motion only') && bot.includes('process.env.ATUONA_MOTION'));
ok('the live anchor asks for a body that is always moving', /VIDEO_MOTION_ANCHOR_LIVE =\s*'[^']*always moving[^']*real skin texture|VIDEO_MOTION_ANCHOR_LIVE =\s*'[^']*real skin texture[^']*always moving/.test(bot));
const stillDir = bot.slice(bot.indexOf('function liveStillDirective'), bot.indexOf('function liveMotionBrief'));
ok('the still is a photograph caught mid-movement, with the effect in front of the camera', /pores/.test(stillDir) && /CAUGHT MID-MOVEMENT/.test(stillDir) && /register \$\{effect\.name\}/.test(stillDir) && /True black/.test(stillDir));
ok('the still directive names no painting technique', !/paint|brush|stroke|canvas|impressionis/i.test(stillDir));
ok('the still and the movement grow from the poem itself', /THIS poem's own verbs and images/.test(stillDir) && /THIS poem's own verbs and images/.test(bot.slice(bot.indexOf('function liveMotionBrief'))));
ok('/visualize writes the still and the motion under one register and stores it', bot.includes('const stillEffect = nextEffectRegister();') && bot.includes('liveStillDirective(stillEffect)') && bot.includes('liveMotionBrief(stillEffect)') && bot.includes('effectRegister: stillEffect.name'));
ok('the canon asks for a photographed body, not a painted one', bot.includes('photographic reverence') && !bot.includes('painterly reverence'));
ok('Kling 4.0 reads the whole movement direction (900 characters)', bot.includes("? 900 : 350") && bot.includes('safeMotion.substring(0, klingMotionMax)') && bot.includes('tryKling(imageUrl, prompt, ctx); // tryKling cuts'));
// Elena, 7 Dec 2026, on the menu: "there is no additional commands with light". Every look word the command takes is listed.
ok('the menu lists the three free looks and the paid edit', ['/dcut 100 surreal - ', '/dcut 100 light - ', '/dcut 100 fever - ', '/dcut ai 100 - '].every(l => bot.includes(l)));
ok('every look word in the menu is a word /dcut understands', /\^\(surreal\|broken\|light\|fever\|colou\?r\)\$/.test(bot));
// Elena, 7 Dec 2026: "point the hailuo word at MiniMax H3 and give Seedance the full movement direction too".
// H3 is the newest Hailuo; Hailuo 2.3 is kept under its own word, never replaced.
ok('hailuo pin is minimax/h3', pins.includes("fallback: 'minimax/h3'"));
ok('Hailuo 2.3 is kept as the hailuo23 word', /hailuo23: \{[\s\S]{0,260}fallback: 'minimax\/hailuo-2\.3'/.test(pins) && pins.includes("'hailuo',\n  'hailuo23',".replace(/\n/g, pins.includes('\r\n') ? '\r\n' : '\n')));
ok('Seedance 2.5 reads the whole movement direction (900 characters)', bot.includes("/seedance-2\\.5/i.test(VIDEO_MODELS.seedanceReplicate) ? 900 : 350") && bot.includes('safeMotion.substring(0, seedanceMotionMax)'));
ok('the default chain and the backup chain hand Seedance the uncut direction', (bot.match(/trySeedance\(imageUrl, safeMotion, ctx\)/g) || []).length === 0 && (bot.match(/trySeedance\(imageUrl, prompt, ctx\)/g) || []).length >= 3);
ok('the generic Replicate runner cuts by engine, not at a fixed 350', bot.includes('const motionMax = replicateVideoMotionMax(id);') && bot.includes('safeMotion.substring(0, motionMax)'));
ok('status and help name both Hailuo words', bot.includes('hailuo23: Boolean(replicate),') && bot.includes('hailuo · hailuo23 ·'));
try {
  const vp = require(path.join(__dirname, '..', 'dist', 'atuona-video-pins.js'));
  delete process.env.HAILUO_REPLICATE_MODEL; delete process.env.H3_VIDEO_SECONDS; delete process.env.H3_VIDEO_RESOLUTION;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  ok('H3 is sent the fields its own schema names', same(vp.replicateVideoInput('hailuo', 'IMG', 'P'), { prompt: 'P', first_frame_image: 'IMG', duration: 8, resolution: '2K', ratio: 'adaptive' }));
  ok('Hailuo 2.3 is sent exactly what it was sent before', same(vp.replicateVideoInput('hailuo23', 'IMG', 'P'), { prompt: 'P', first_frame_image: 'IMG', duration: 6, resolution: '768p' }));
  ok('the words hailuo, minimax and h3 run H3; hailuo23 runs 2.3', ['hailuo', 'minimax', 'h3'].every(w => vp.parseVideoProvider(w) === 'hailuo') && vp.parseVideoProvider('hailuo23') === 'hailuo23' && vp.videoPinModel('hailuo') === 'minimax/h3' && vp.videoPinModel('hailuo23') === 'minimax/hailuo-2.3');
  ok('H3 reads 900 characters, the older engines keep 350', vp.replicateVideoMotionMax('hailuo') === 900 && vp.replicateVideoMotionMax('hailuo23') === 350 && vp.replicateVideoMotionMax('sora') === 350);
  ok('every engine word is in the menu once', vp.VIDEO_PIN_ORDER.length === 16 && new Set(vp.VIDEO_PIN_ORDER).size === 16 && vp.VIDEO_PIN_ORDER.every(id => vp.visualizeMenuLines('100').includes(`/visualize ${id} 100 - `)));
  process.env.H3_VIDEO_RESOLUTION = '768P'; process.env.H3_VIDEO_SECONDS = '40';
  ok('H3 size and length are settings, held inside what H3 allows', same(vp.h3VideoSettings(), { duration: 15, resolution: '768P' }));
  delete process.env.H3_VIDEO_RESOLUTION; delete process.env.H3_VIDEO_SECONDS;
  process.env.HAILUO_REPLICATE_MODEL = 'minimax/hailuo-2.3';
  ok('one setting points hailuo back at 2.3, with the old fields', same(vp.replicateVideoInput('hailuo', 'IMG', 'P'), { prompt: 'P', first_frame_image: 'IMG', duration: 6, resolution: '768p' }) && vp.replicateVideoMotionMax('hailuo') === 350);
  delete process.env.HAILUO_REPLICATE_MODEL;
} catch (e) {
  ok('built video pins load (run npm run build first): ' + String(e && e.message).slice(0, 80), false);
}
// Elena, 7 Dec 2026: "make sure menu of the bot contain all commands, all actual, nothing wiped". Every registered
// command is in the menu, except the menu itself (/start, /menu) and /directorscut, the second name of /dcut.
{
  const a = bot.indexOf('const menuMessage = `');
  const menuText = bot.slice(a, bot.indexOf('`;', a));
  const inMenu = new Set();
  for (const l of menuText.split(/\r?\n|\\n/)) { const m = l.match(/^\/([a-z0-9_\\]+)/i); if (m) inMenu.add(m[1].replace(/\\/g, '').toLowerCase()); }
  if (/imagineMenuLines|imagineDefaultLine/.test(menuText)) inMenu.add('imagine');
  const channel = fs.readFileSync(path.join(__dirname, '..', 'src', 'atuona-channel.ts'), 'utf8');
  const reg = new Set();
  for (const src of [bot, channel]) for (const m of src.matchAll(/\.command\(\s*(\[[^\]]+\]|'[^']+')/g)) for (const n of m[1].matchAll(/'([a-z0-9_]+)'/gi)) reg.add(n[1].toLowerCase());
  const hidden = [...reg].filter(c => !inMenu.has(c)).sort().join(',');
  ok(`every working command is in the menu (not shown: ${hidden})`, hidden === 'directorscut,menu,start');
  ok('every command in the menu has a handler', [...inMenu].every(c => reg.has(c)) && inMenu.size >= 55);
}
// The built recipe itself: every look is a closed filter graph that ends in [v] and only grades.
try {
  const fin = require(path.join(__dirname, '..', 'dist', 'atuona-dcut-finish.js'));
  for (const look of fin.DCUT_FINISH_LOOKS) {
    const f = fin.dcutFinishFilter(look, 1924, 1076, 8.04);
    ok(`finish ${look}: grades and ends in [v]`, f.endsWith('[v]') && /curves=all/.test(f) && /lagfun/.test(f) && /noise=alls/.test(f) && !/undefined|NaN/.test(f));
  }
  ok('a page finished under its own register', fin.dcutFinishLook('FEVER COLOUR', 0) === 'FEVER COLOUR' && fin.dcutFinishLook('light', 0) === 'BROKEN LIGHT' && fin.dcutFinishLook(undefined, 4) === 'BROKEN LIGHT');
} catch (e) {
  ok('built finishing recipe loads (run npm run build first)', false);
}

if (fails.length) {
  console.error(`\nFAILED ${fails.length}:\n- ${fails.join('\n- ')}`);
  process.exit(1);
}
console.log(`\n${pass} checks passed — video pins are current`);
