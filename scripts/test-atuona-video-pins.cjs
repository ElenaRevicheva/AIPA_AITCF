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

if (fails.length) {
  console.error(`\nFAILED ${fails.length}:\n- ${fails.join('\n- ')}`);
  process.exit(1);
}
console.log(`\n${pass} checks passed — video pins are current`);
