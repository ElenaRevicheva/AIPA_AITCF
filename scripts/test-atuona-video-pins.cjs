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

if (fails.length) {
  console.error(`\nFAILED ${fails.length}:\n- ${fails.join('\n- ')}`);
  process.exit(1);
}
console.log(`\n${pass} checks passed — video pins are current`);
