import * as dotenv from 'dotenv';
dotenv.config({ override: true });

import { Bot, Context, InputFile } from 'grammy';
import { channelKeeper, setAtuonaChannelApi, registerAtuonaChannel, channelLead, isArmed as channelArmed, offerDraft as offerChannelDraft } from './atuona-channel';
import { Anthropic } from '@anthropic-ai/sdk';
import Groq from 'groq-sdk';
import OpenAI from 'openai';
import Replicate from 'replicate';
import { getRelevantMemory, saveMemory } from './database';
import { Octokit } from '@octokit/rest';
import { persistShot, persistShotBytes, shotPublicUrl, buildFilm, shotsDir } from './atuona-film-compiler';
import { execFile } from 'child_process';
import { grokComplete, groqModel, deepseekComplete, deepseekConfigured, completeWithProfileDetailed, freeTier } from './llm-resilience';
import {
  parseVideoProvider,
  providerGrade,
  defaultVideoFirst,
  defaultVideoChainLabel,
  type VideoProvider,
  videoPinModel,
  visualizeCommandDescription,
  visualizeHelpLines,
  visualizeMenuLines,
  visualizeStatusLines,
  isReplicateVideoProvider,
  replicateVideoInput,
  replicateVideoMotionMax,
  type ReplicateVideoProvider,
  isVeniceVideoProvider,
  veniceVideoSpec,
  type VeniceVideoProvider,
} from './atuona-video-pins';
import { dcutFinishArgs, dcutFinishEnabled, dcutFinishLine, dcutFinishLook, type DcutFinishLook } from './atuona-dcut-finish';
import {
  imageHelpLine,
  imagePinGrade,
  imageStatusLines,
  imagineCommandDescription,
  imagineDefaultLine,
  imagineHelpLines,
  imagineMenuLines,
  imagePinModel,
  isReplicateImageProvider,
  isVeniceImageProvider,
  parseImageProvider,
  replicateImageInput,
  type AddedImageProvider,
  type ImageCommandProvider,
  type ReplicateImageProvider,
  type VeniceImageProvider,
} from './atuona-image-pins';
import { runAddedImageProviders, runAddedImageProvidersDetailed, persistGeminiStillBytes } from './atuona-image-waterfall';
import { insertPoemIntoVault, replacePoemCard } from './atuona-vault-tree';
export { insertPoemIntoVault, replacePoemCard, findCardBounds } from './atuona-vault-tree';
import { initFactPool, drawFacts, factsPromptBlock, factsFooter, FactLedger } from './atuona-fact-engine';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { notifyTechMilestone } from './cto-aipa';
import sharp from 'sharp';
import { findNegativeParallelism, NEGATIVE_PARALLELISM_MAX, NEGATIVE_PARALLELISM_RULE, buildNegParRewritePrompt } from './negative-parallelism';

// OpenAI client for Whisper (optional); DALL-E not used for /visualize — Flux + crop only
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;

// Replicate client for Flux Pro (best realistic images)
const replicate = process.env.REPLICATE_API_TOKEN ? new Replicate({ auth: process.env.REPLICATE_API_TOKEN }) : null;

// Luma Labs Direct API.
// Current platform = agents.lumalabs.ai/v1 (platform.lumalabs.ai console, ray-3.2, luma-api- keys).
// Legacy = api.lumalabs.ai/dream-machine/v1 (ray-2, older keys, being phased out).
// New API verified June 13 2026: POST /generations needs top-level type:"video"; finished URL at output[].url.
// Override with LUMA_API_BASE if Luma moves the host again.
const LUMA_API_URL = (process.env.LUMA_API_BASE || 'https://agents.lumalabs.ai/v1').trim().replace(/\/$/, '');
const lumaApiKey = process.env.LUMA_API_KEY || null;

/** Luma HTTP must not hang forever (stalled TCP); otherwise Telegram shows no further updates. */
const LUMA_POLL_HTTP_TIMEOUT_MS = 55_000;
const LUMA_CREATE_HTTP_TIMEOUT_MS = 120_000;

function lumaPollSignal(): AbortSignal {
  return AbortSignal.timeout(LUMA_POLL_HTTP_TIMEOUT_MS);
}

function lumaCreateSignal(): AbortSignal {
  return AbortSignal.timeout(LUMA_CREATE_HTTP_TIMEOUT_MS);
}

/** MP4 URL from GET /generations/:id (handles API shape drift). */
function extractLumaVideoUrl(statusData: any): string | null {
  // Legacy Dream Machine API (api.lumalabs.ai/dream-machine/v1): assets.video
  const v = statusData?.assets?.video;
  if (typeof v === 'string' && /^https?:\/\//i.test(v)) return v.trim();
  // New Luma API (agents.lumalabs.ai/v1): output[] = [{ type:"video", url }]
  const out = statusData?.output;
  if (Array.isArray(out)) {
    const vid = out.find((o: any) => o?.type === 'video' && typeof o?.url === 'string')
      || out.find((o: any) => typeof o?.url === 'string');
    if (vid?.url && /^https?:\/\//i.test(vid.url)) return String(vid.url).trim();
  }
  return null;
}

/** Telegram often fails sendVideo(URL) when its servers cannot fetch the CDN; upload bytes instead. */
const TELEGRAM_VIDEO_UPLOAD_MAX_BYTES = 49 * 1024 * 1024;

async function replyWithVideoFromUrlReliable(
  ctx: Context,
  videoUrl: string,
  opts: { caption: string; parse_mode?: 'Markdown' }
): Promise<void> {
  try {
    const res = await fetch(videoUrl, {
      signal: AbortSignal.timeout(180_000),
      headers: { 'User-Agent': 'AtuonaCreativeAI/1.0 (video upload)' }
    });
    if (!res.ok) throw new Error(`GET video ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 0 && buf.length <= TELEGRAM_VIDEO_UPLOAD_MAX_BYTES) {
      await ctx.replyWithVideo(new InputFile(buf, 'atuona-base.mp4'), opts);
      return;
    }
    console.warn(
      `Video size ${(buf.length / (1024 * 1024)).toFixed(1)}MB — trying URL send (may fail on Telegram side)`
    );
    await ctx.replyWithVideo(videoUrl, opts);
  } catch (e) {
    console.error('replyWithVideoFromUrlReliable primary failed:', e);
    try {
      await ctx.replyWithVideo(videoUrl, opts);
    } catch (e2) {
      console.error('replyWithVideoFromUrlReliable URL fallback failed:', e2);
      await ctx.reply(`${opts.caption}\n\n${videoUrl}`, opts.parse_mode ? { parse_mode: opts.parse_mode } : undefined);
    }
  }
}

// Runway API base URL (image_to_video — see VIDEO_MODELS.runwayImageToVideo)
const RUNWAY_API_URL = 'https://api.dev.runwayml.com/v1';
const runwayApiKey = process.env.RUNWAY_API_KEY || null;

// Google Veo 3.1 via Gemini API (image→video, native audio). Needs GEMINI_API_KEY (or GOOGLE_API_KEY).
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta';
const geminiApiKey = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim() || null;

// =============================================================================
// 🎨 AI MODEL CONFIGURATION - LATEST & BEST (June 2026)
// =============================================================================
// Images: Flux Pro 1.1 Ultra > Flux 1.1 Pro; Reels 9:16 = Flux or center-crop from 16:9 (photoreal, no DALL-E)
//   Additive stills after Flux: Luma uni-1-max → Gemini 3.1 Flash Image → Runway gen4_image
//   (src/atuona-image-pins.ts). Video ids do not paint stills. /visualize luma stays video.
// Video: multi-provider, operator-selectable via `/visualize <provider> NNN`:
//   • luma   → Luma Ray 3 Direct API  → Luma via Replicate (fallback)
//   • runway → Runway Gen-4.5 image_to_video
//   • veo    → Google Veo 3.1 (Gemini API, native audio) — needs GEMINI_API_KEY
//   • omni     → Gemini Omni Flash (Interactions API, image→video + native audio)
//   • seedance → ByteDance Seedance 2.5 via Replicate (additive; `/visualize seedance NNN`)
//   • wan      → Alibaba Wan 2.7 i2v via Replicate (additive 22 Sep 2026; `/visualize wan NNN`) — bold close-ups
//   • grok     → xAI Grok Imagine Video 1.5 via Replicate (additive 22 Sep 2026; `/visualize grok NNN`) — cheapest realistic
//   • deepseek → `/visualize deepseek NNN` — operator-facing DeepSeek film. Flash writes
//     motion when keyed; Seedance (then the chain) shoots the clip. No DeepSeek pixel API.
//   Default `/visualize NNN` chain (7 Dec 2026, Elena: Kling first): Kling 4.0 → Luma direct → Luma Replicate → Omni 1.2 Flash → Seedance 2.5 → Runway.
//   The words shown in Telegram come from defaultVideoChainLabel() in atuona-video-pins.ts; `ATUONA_VIDEO_FIRST=luma` restores Luma first.
//   Veo 3.1 preview was shut down by Google on 22 Oct 2026 and is out of both chains; `/visualize veo NNN` still exists and falls to the backup chain.
//   On moderation failure, auto-retries once with a video-safe keyframe (editorial shadow/silhouette still).
//   When a provider is named explicitly and fails, we fall back through the chain
//   and label the delivered clip with the provider that actually produced it (honest labeling).
// Text: Claude Opus 5 → DeepSeek V4.1 Flash (if keyed) → Groq (live id) → Grok. Existing rungs stay.
// Voice: Whisper-1 (best transcription)
// =============================================================================
const IMAGE_MODELS = {
  // Flux 2 top tier (BFL): flux-2-max since 22 Sep 2026 (was flux-2-pro) — highest-fidelity FLUX.2, same inputs.
  // Top tier; if it errors/unavailable, we fall back to the proven Flux 1.1 chain below.
  // Override / disable via FLUX2_MODEL (set empty string to skip Flux 2 entirely).
  flux2Pro: (process.env.FLUX2_MODEL ?? 'black-forest-labs/flux-2-max').trim(),
  // Flux 1.1 Pro - Best photorealistic images, try Ultra first then Pro (proven fallback chain)
  fluxUltra: 'black-forest-labs/flux-1.1-pro-ultra',  // Highest quality
  fluxPro: 'black-forest-labs/flux-1.1-pro',          // Excellent fallback
  fluxDev: 'black-forest-labs/flux-dev',              // Free tier option
};
/** Name of the Flux 2 tier actually pinned — captions and logs never claim Pro while Max runs. */
const FLUX2_NAME = /flux-2-max/.test(IMAGE_MODELS.flux2Pro) ? 'Flux 2 Max'
  : /flux-2-pro/.test(IMAGE_MODELS.flux2Pro) ? 'Flux 2 Pro'
  : (IMAGE_MODELS.flux2Pro.split('/').pop() || 'Flux 2');

const VIDEO_MODELS = {
  /** Ids come from src/atuona-video-pins.ts — bump the pin, not these call sites. */
  lumaDirect: videoPinModel('luma'),
  // 720p is what Luma really delivered (and billed, 100 credits) while the old request's `resolution` was ignored.
  // 1080p costs 400 credits per 5 s by Luma's price list: set LUMA_VIDEO_RESOLUTION=1080p in .env on Elena's word.
  lumaResolution: '720p' as const,
  lumaReplicate: (process.env.REPLICATE_LUMA_MODEL || 'luma/ray-3.2').trim(),
  runwayImageToVideo: videoPinModel('runway'),
  veoModel: videoPinModel('veo'),
  omniModel: videoPinModel('omni'),
  klingReplicate: videoPinModel('kling'),
  seedanceReplicate: videoPinModel('seedance'),
  wanReplicate: videoPinModel('wan'),
  grokReplicate: videoPinModel('grok'),
};

function googleVideoOmniOnly(): boolean {
  const v = (process.env.GOOGLE_VIDEO_OMNI_ONLY || process.env.ATUONA_GOOGLE_VIDEO || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'omni' || v === 'omni-only';
}

/**
 * Center-crop a landscape Flux still to 9:16 for Reels — same photoreal pixels, no second model.
 */
async function cropLandscapeStillTo916Center(imageUrl: string): Promise<Buffer> {
  const res = await fetch(imageUrl);
  if (!res.ok) throw new Error(`Fetch image failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const meta = await sharp(buf).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (!w || !h) throw new Error('Could not read image dimensions');
  const cropW = Math.round((h * 9) / 16);
  if (cropW > w) {
    throw new Error('Image too narrow for 9:16 center crop');
  }
  const left = Math.max(0, Math.floor((w - cropW) / 2));
  return sharp(buf)
    .extract({ left, top: 0, width: cropW, height: h })
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

/** Additive stills after Flux (Luma uni-1-max → Gemini Flash Image → Runway gen4_image). */
type DeliverableStill = {
  url: string;
  modelUsed: string;
  bytes?: Buffer;
  filename?: string;
};

function photoFromStill(still: DeliverableStill): string | InputFile {
  if (still.bytes !== undefined && still.bytes.length > 0) {
    return new InputFile(still.bytes, still.filename ?? 'atuona-still.jpg');
  }
  return still.url;
}

function stillFromAdded(extra: {
  url: string;
  modelUsed: string;
  bytes?: Buffer;
  filename?: string;
}): DeliverableStill | null {
  if (!extra.url && !(extra.bytes && extra.bytes.length)) return null;
  const out: DeliverableStill = { url: extra.url || '', modelUsed: extra.modelUsed };
  if (extra.bytes && extra.bytes.length) {
    out.bytes = extra.bytes;
    if (extra.filename) out.filename = extra.filename;
  }
  return out;
}

async function tryAddedStills(
  prompt: string,
  aspectRatio: string,
  prefer?: AddedImageProvider,
  persistStem?: string
): Promise<DeliverableStill | null> {
  const extra = await runAddedImageProviders({
    prompt,
    aspectRatio,
    lumaApiKey,
    lumaApiUrl: LUMA_API_URL,
    runwayApiKey,
    geminiApiKey,
    ...(prefer ? { prefer } : {}),
    ...(persistStem ? { persistStem } : {}),
  });
  return extra ? stillFromAdded(extra) : null;
}

/** Same Flux 2 → Ultra → Pro rungs as /visualize — used by /imagine page commands only. */
async function runFluxStillOnce(
  prompt: string,
  aspectRatio: string,
  safetyTolerance = 5
): Promise<{ url: string; modelUsed: string } | null> {
  if (!replicate) return null;
  const tol = Math.min(6, Math.max(1, Math.round(safetyTolerance)));
  const extractUrl = (output: any): string | null => {
    if (!output) return null;
    const outputStr = String(output);
    if (outputStr.startsWith('http')) return outputStr;
    if (Array.isArray(output) && output.length > 0) {
      const first = String(output[0]);
      if (first.startsWith('http')) return first;
    }
    const obj = output as any;
    const possibleUrl = obj?.url || obj?.output || obj?.uri;
    if (possibleUrl && String(possibleUrl).startsWith('http')) return String(possibleUrl);
    return null;
  };
  if (IMAGE_MODELS.flux2Pro) {
    try {
      const url = extractUrl(await replicate.run(
        IMAGE_MODELS.flux2Pro as `${string}/${string}`,
        { input: { prompt, aspect_ratio: aspectRatio, output_format: 'jpg' } }
      ));
      if (url) return { url, modelUsed: FLUX2_NAME };
    } catch (e: any) {
      console.log(`${FLUX2_NAME} unavailable (/imagine)...`, e?.message);
    }
  }
  try {
    const url = extractUrl(await replicate.run(
      IMAGE_MODELS.fluxUltra as `${string}/${string}`,
      {
        input: {
          prompt,
          aspect_ratio: aspectRatio,
          output_format: 'jpg',
          output_quality: 95,
          safety_tolerance: tol,
          prompt_upsampling: false,
          raw: false,
        },
      }
    ));
    if (url) return { url, modelUsed: 'Flux 1.1 Pro Ultra' };
  } catch (e: any) {
    console.log('Flux Ultra unavailable (/imagine)...', e?.message);
  }
  try {
    const url = extractUrl(await replicate.run(
      IMAGE_MODELS.fluxPro as `${string}/${string}`,
      {
        input: {
          prompt,
          aspect_ratio: aspectRatio,
          output_format: 'webp',
          output_quality: 90,
          safety_tolerance: tol,
          prompt_upsampling: false,
        },
      }
    ));
    if (url) return { url, modelUsed: 'Flux 1.1 Pro' };
  } catch (e: any) {
    console.log('Flux Pro unavailable (/imagine)...', e?.message);
  }
  return null;
}

/** Telegram rejects a message over 4096 chars ("Bad Request: message is too long") and the command then answers
 *  nothing — /menu did exactly that after 13 engines were added on 22 Sep 2026. Split at line breaks and send in order;
 *  every menu/help line is self-contained Markdown, so no bold or code span is cut in half. */
async function replyChunked(ctx: Context, text: string, opts: Parameters<Context['reply']>[1] = {}): Promise<void> {
  const LIMIT = 3900;
  let buf = '';
  for (const line of text.split('\n')) {
    if (buf && buf.length + 1 + line.length > LIMIT) { await ctx.reply(buf, opts); buf = line; }
    else buf = buf ? `${buf}\n${line}` : line;
  }
  if (buf.trim()) await ctx.reply(buf, opts);
}

/**
 * Venice.ai stills (`/imagine venice`, `/imagine venice18`). Venice's own API, not Replicate: POST /api/v1/image/generate,
 * Bearer VENICE_API_KEY (paste it with /venicekey), image comes back base64 and is persisted next to the video shots.
 * `safe_mode` is the vendor's own documented switch — ON for `venice`, OFF for `venice18`, which is why adult work lives
 * behind its own command instead of a flag someone hits by accident.
 */
async function runVeniceStill(
  id: VeniceImageProvider,
  prompt: string,
  aspectRatio: string,
  persistStem?: string
): Promise<{ url: string | null; bytes?: Buffer; filename?: string; why?: string }> {
  const key = process.env.VENICE_API_KEY?.trim();
  if (!key) return { url: null, why: 'VENICE_API_KEY missing — paste it with /venicekey' };
  const base = (process.env.VENICE_API_BASE || 'https://api.venice.ai/api/v1').replace(/\/$/, '');
  const [width, height] = aspectRatio === '9:16' ? [720, 1280] : aspectRatio === '1:1' ? [1024, 1024] : [1280, 720];
  // venice-sd35 caps the prompt at 1500 chars (the 7500 in the docs is the API-wide max, not the model's).
  // Atuona's cinematic prompts are far longer, so trim at the last sentence end that fits — a mid-word cut
  // changes the image, and the opening sentences carry the scene.
  const maxPrompt = Number(process.env.VENICE_PROMPT_MAX || 1450);
  let venicePrompt = prompt.trim();
  if (venicePrompt.length > maxPrompt) {
    const cut = venicePrompt.slice(0, maxPrompt);
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '), cut.lastIndexOf('\n'));
    venicePrompt = (stop > maxPrompt * 0.6 ? cut.slice(0, stop + 1) : cut).trim();
    console.log(`Venice: prompt ${prompt.length} → ${venicePrompt.length} chars (model cap 1500)`);
  }
  const body = {
    model: imagePinModel(id),
    prompt: venicePrompt,
    width,
    height,
    format: 'jpeg',
    safe_mode: id !== 'venice18',
    hide_watermark: true,
  };
  try {
    console.log(`Trying ${imagePinGrade(id)} (${body.model}, safe_mode=${body.safe_mode})...`);
    const r = await fetch(`${base}/image/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(180_000),
    });
    if (!r.ok) {
      const txt = (await r.text()).slice(0, 200);
      // Venice answers 401 (not 402) when the key is valid but the account has no USD credits / staked DIEM:
      // listing models still returns 200, so "the key works" is not proof that inference works (22 Sep 2026).
      const funds = r.status === 401 || r.status === 402
        ? ' — Venice needs a positive USD balance for inference: add credits at venice.ai/settings/api'
        : '';
      return { url: null, why: `Venice ${r.status}: ${txt}${funds}` };
    }
    if (r.headers.get('x-venice-is-content-violation') === 'true') {
      return { url: null, why: 'Venice refused this prompt (content violation)' };
    }
    const j = (await r.json()) as { images?: string[] };
    const b64 = j?.images?.[0];
    if (!b64) return { url: null, why: 'Venice returned no image' };
    const bytes = Buffer.from(b64, 'base64');
    const { url, filename } = persistGeminiStillBytes(bytes, 'image/jpeg', persistStem || `venice-${Date.now()}`);
    const blurred = r.headers.get('x-venice-is-blurred') === 'true';
    console.log(`✅ ${imagePinGrade(id)} still: ${(bytes.length / 1e6).toFixed(2)}MB${blurred ? ' (blurred by safe mode)' : ''}`);
    return { url, bytes, filename, ...(blurred ? { why: 'safe mode blurred it — /imagine venice18 renders it unblurred' } : {}) };
  } catch (e: any) {
    console.error(`${imagePinGrade(id)} error:`, e?.message);
    return { url: null, why: String(e?.message || 'error').slice(0, 180) };
  }
}

/** One Replicate stills run for a named engine (22 Sep 2026 additions). Input = pins' replicateImageInput(); safety knobs untouched. */
async function runReplicateStill(
  id: ReplicateImageProvider,
  prompt: string,
  aspectRatio: string
): Promise<{ url: string | null; why?: string }> {
  if (!replicate) return { url: null, why: 'REPLICATE_API_TOKEN missing' };
  const model = imagePinModel(id);
  try {
    console.log(`Trying ${imagePinGrade(id)} (${model})...`);
    const out = await replicate.run(model as `${string}/${string}`, { input: replicateImageInput(id, prompt, aspectRatio) });
    const url = replicateVideoUrl(out);   // same output shapes as video: URL string, array, or FileOutput
    if (url) { console.log(`✅ ${imagePinGrade(id)} still:`, url.slice(0, 80) + '…'); return { url }; }
    return { url: null, why: `${imagePinGrade(id)} returned no image` };
  } catch (e: any) {
    console.error(`${imagePinGrade(id)} error:`, e?.message);
    return { url: null, why: String(e?.message || 'error').slice(0, 180) };
  }
}

async function generateStillForPrompt(
  prompt: string,
  aspectRatio: string,
  prefer: ImageCommandProvider | null,
  persistStem?: string,
  onNamedMiss?: (why: string) => Promise<void>
): Promise<DeliverableStill | null> {
  // Replicate stills (Seedream, GPT Image 2, Grok, Nano Banana Pro, Imagen 4, Ideogram, Qwen, Wan, Hunyuan): named-only,
  // and a miss falls back to Flux exactly like a Luma/Omni/Runway miss.
  if (prefer && isVeniceImageProvider(prefer)) {
    const v = await runVeniceStill(prefer, prompt, aspectRatio, persistStem);
    if (v.url) {
      const still: DeliverableStill = { url: v.url, modelUsed: imagePinGrade(prefer) };
      if (v.bytes) { still.bytes = v.bytes; if (v.filename) still.filename = v.filename; }
      if (v.why && onNamedMiss) await onNamedMiss(v.why);   // e.g. safe mode blurred it
      return still;
    }
    if (onNamedMiss) await onNamedMiss(v.why || `${imagePinGrade(prefer)} returned no still`);
    return runFluxStillOnce(prompt, aspectRatio, aspectRatio === '9:16' ? 6 : 5);
  }
  if (prefer && isReplicateImageProvider(prefer)) {
    const still = await runReplicateStill(prefer, prompt, aspectRatio);
    if (still.url) return { url: still.url, modelUsed: imagePinGrade(prefer) };
    if (onNamedMiss) await onNamedMiss(still.why || `${imagePinGrade(prefer)} returned no still`);
    return runFluxStillOnce(prompt, aspectRatio, aspectRatio === '9:16' ? 6 : 5);
  }
  const addedPrefer = prefer && prefer !== 'flux' ? (prefer as AddedImageProvider) : undefined;
  if (prefer && prefer !== 'flux' && addedPrefer) {
    const { result, miss } = await runAddedImageProvidersDetailed({
      prompt,
      aspectRatio,
      lumaApiKey,
      lumaApiUrl: LUMA_API_URL,
      runwayApiKey,
      geminiApiKey,
      prefer: addedPrefer,
      ...(persistStem ? { persistStem } : {}),
    });
    const named = result ? stillFromAdded(result) : null;
    if (named) return named;
    const why = miss || `${imagePinGrade(prefer)} returned no still`;
    if (onNamedMiss) await onNamedMiss(why);
    return runFluxStillOnce(prompt, aspectRatio, aspectRatio === '9:16' ? 6 : 5);
  }
  const flux = await runFluxStillOnce(prompt, aspectRatio, aspectRatio === '9:16' ? 6 : 5);
  if (flux) return flux;
  return tryAddedStills(prompt, aspectRatio, undefined, persistStem);
}

/** `/imagine [engine] NNN` — still only. Does not start video. */
async function runImaginePageStill(
  ctx: Context,
  pageId: string,
  prefer: ImageCommandProvider | null
): Promise<void> {
  const engine = prefer ? imagePinGrade(prefer) : FLUX2_NAME;
  await ctx.reply(`🎨 *Starting still for Page #${pageId}*\n\n_${engine} — no video. Fetching page…_`, { parse_mode: 'Markdown' });
  try {
    const { title, theme, englishText, russianText } = await fetchPagePoemContent(pageId);
    const combinedForKnowledge = `${title}\n${theme}\n${englishText}\n${russianText}`.slice(0, 12000);
    const englishExcerpt = englishText.slice(0, 3500);
    const russianExcerpt = russianText ? russianText.slice(0, 2200) : '';
    await ctx.reply(
      '🧠 *Knowledge pass:* reading this page and selecting which modules from the embedded base apply…',
      { parse_mode: 'Markdown' }
    );
    const deepKb = await getDeepKnowledgeForVisuals({
      combinedText: combinedForKnowledge,
      title,
      theme,
      englishExcerpt,
      russianExcerpt,
      characterVoice: creativeSession.activeVoice,
      maxSections: 7,
    });
    await ctx.reply('🎨 *Generating cinematic prompt...*', { parse_mode: 'Markdown' });
    const metaphorHint = creativeMemory.recentMetaphors?.length
      ? `RECENT METAPHORS FROM THE BOOK (prefer these over generic props): ${creativeMemory.recentMetaphors.slice(-5).join(' | ')}`
      : '';
    const characterContext = characterMemories
      ? `CHARACTERS:\n- Kira: ${characterMemories.kira?.slice(0, 6).join('; ') || '—'}\n- Ule: ${characterMemories.ule?.slice(0, 6).join('; ') || '—'}`
      : '';
    const plotContext = creativeSession?.plotThreads?.length
      ? `PLOT THREADS: ${creativeSession.plotThreads.slice(0, 5).join('; ')}`
      : '';
    const cinematicPrompt = `You write ONE image-generation prompt for ATUONA (underground poetry NFT / film stills).

CURRENT CREATIVE MOOD: ${emotionalState.currentMood} — let it color the light, the body language, the tension of the frame.
${ATUONA_AESTHETIC_DIRECTIVE}

PRIMARY SOURCE (read all of this — visuals MUST follow the poem's specific images, metaphors, and emotional weight, not a generic "tropical tech" mood):
TITLE: "${title}"
THEME: ${theme}

ENGLISH TEXT:
${englishExcerpt}
${russianExcerpt ? `\nRUSSIAN (for extra imagery/meaning):\n${russianExcerpt}\n` : ''}

CONTEXT FROM MEMORY (use if it fits the lines above; do not override the poem):
${characterContext}
${plotContext}
${metaphorHint}

REFERENCE KNOWLEDGE (subtext only — pick at most ONE echo from these excerpts, e.g. a color plane, compositional idea, or named parallel; do not build a second scene from art history):
${deepKb.formatted}

BALANCE (non-negotiable):
- At least ~70% of the visual must be anchored in the poem's title + lines (who, where, what happens, dominant mood). Knowledge base is seasoning, not a replacement setting.
- Do not lead with Tahiti, Paradise, or Gauguin's palette unless the poem text clearly centers Polynesia/exile/painting. Urban/digital/Moscow/interior poems stay in that world.
- If the TITLE names an animal or object (e.g. dog / собака / red dog), treat it as metaphor or symbol unless the poem literally describes a real animal — never default to a cute, toy, or cartoon animal.
- One coherent photoreal frame — not collage, not "wall becomes Gauguin" unless the poem says so.

VISUAL RULES:
1. The scene must illustrate THIS poem's concrete imagery and mood — not a default beach, not default flowers, not a default laptop unless the poem clearly says so.
2. Vary composition: interior / urban / abstract light / body / object / landscape — whatever the TEXT demands.
3. ${VISUAL_HARD_EXCLUSIONS}

ALCOHOL: never show drinks, bars, bottles (Kira is in recovery).

OUTPUT: One dense English prompt (120–220 words) describing a single photorealistic cinematic frame. Return ONLY the prompt. No quotes, no preamble.`;
    let imagePrompt = await createContent(cinematicPrompt, 500, true);
    imagePrompt = `${imagePrompt.trim()}\n\n${VISUAL_HARD_EXCLUSIONS.trim()}`;
    await ctx.reply(`🎨 *Cinematic Prompt:*\n\n_${imagePrompt.substring(0, 300)}..._`, { parse_mode: 'Markdown' });
    const caption = await createContent(
      `Write a caption (max 150 chars) for ATUONA — underground literature, not aesthetic content.\nTitle: "${title}"\nTheme: ${theme}\nText: "${englishText.substring(0, 600)}"\nRules: grow from THIS title and lines. Simple words. No hashtags. English.`,
      100,
      true
    );
    await ctx.reply(`🎨 *Generating still with ${engine}...*\n\n_This takes 30-60 seconds..._`, { parse_mode: 'Markdown' });
    const announceNamedMiss = prefer && prefer !== 'flux'
      ? async (why: string) => {
        await ctx.reply(
          `⚠️ *${engine} missed* — falling to ${FLUX2_NAME}.\n\n_${why.slice(0, 180)}_`,
          { parse_mode: 'Markdown' }
        );
      }
      : undefined;
    const still = await generateStillForPrompt(
      imagePrompt,
      '16:9',
      prefer,
      `${pageId}-still`,
      ...(announceNamedMiss ? [announceNamedMiss] : [])
    );
    if (!still || (!still.url && !(still.bytes && still.bytes.length))) {
      await ctx.reply(`❌ No still from ${engine}. Set REPLICATE_API_TOKEN, LUMA_API_KEY, GEMINI_API_KEY, or RUNWAY_API_KEY.`);
      return;
    }
    await ctx.replyWithPhoto(photoFromStill(still), {
      caption: `🎨 *Page #${pageId}: ${title}*\n\n📺 YouTube 16:9\n🎨 ${still.modelUsed}\n\n_${caption}_`,
      parse_mode: 'Markdown',
    });
    const vertical = await generateStillForPrompt(
      imagePrompt,
      '9:16',
      prefer,
      `${pageId}-still-v`,
      ...(announceNamedMiss ? [announceNamedMiss] : [])
    );
    if (vertical && (vertical.url || (vertical.bytes && vertical.bytes.length))) {
      await ctx.replyWithPhoto(photoFromStill(vertical), {
        caption: `📱 *Reels 9:16*\n\n🎨 ${vertical.modelUsed}\n\n_${caption}_`,
        parse_mode: 'Markdown',
      });
    }
    const existingIdx = visualizations.findIndex((v) => v.pageId === pageId);
    const visualization: PageVisualization = {
      pageId,
      pageTitle: title,
      imagePrompt,
      caption,
      hashtags: ['#ATUONA', '#AIFilm'],
      createdAt: new Date().toISOString(),
      status: 'image_done',
      imageUrlHorizontal: still.url,
    };
    if (vertical?.url) visualization.imageUrlVertical = vertical.url;
    const existing = existingIdx >= 0 ? visualizations[existingIdx] : undefined;
    if (existing) {
      visualizations[existingIdx] = {
        ...existing,
        ...visualization,
        status: existing.videoUrlHorizontal ? existing.status : 'image_done',
      };
    } else {
      visualizations.push(visualization);
    }
    saveState();
    await ctx.reply(`✅ *Still saved for #${pageId}*\n\n🎨 ${still.modelUsed}\n\nVideo is separate: \`/visualize ${pageId}\``, { parse_mode: 'Markdown' });
  } catch (error: any) {
    console.error('Imagine page still error:', error);
    await ctx.reply(`❌ Error: ${error.message || 'Unknown error'}`);
  }
}

// =============================================================================
// PERSISTENCE - State survives restarts
// =============================================================================

const STATE_FILE = process.env.ATUONA_STATE_FILE || './atuona-state.json';

// Visualization storage for AI Film
interface PageVisualization {
  pageId: string;
  pageTitle: string;
  imagePrompt: string;
  imageUrl?: string;
  imageUrlSquare?: string;    // 1:1 for Instagram feed
  imageUrlVertical?: string;  // 9:16 for Reels/Stories
  imageUrlHorizontal?: string; // 16:9 for YouTube
  videoUrl?: string;
  videoUrlVertical?: string;  // 9:16 for Reels
  videoUrlHorizontal?: string; // 16:9 for YouTube
  videoKeyframeUrl?: string;   // chiaroscuro-encoded still used when gallery frame fails video moderation
  directorsCutVideoUrl?: string; // Fashion/editorial modify pass
  /** The effect register this page's still and motion were written under (7 Dec 2026); its Director's Cut is finished in the same one. */
  effectRegister?: string;
  /** Luma's own wallet refused; the Venice editor waits for Elena's /dcut (paid, on demand only). */
  directorsCutPending?: { baseVideoUrl: string; prompt: string; at: string };
  caption: string;
  hashtags: string[];
  createdAt: string;
  status: 'pending' | 'image_done' | 'video_done' | 'complete';
}

interface PersistedState {
  bookState: BookState;
  creativeSession: CreativeSession;
  characterMemories: Record<string, string[]>;
  drafts: Draft[];
  proactiveHistory: ProactiveMessage[];
  visualizations: PageVisualization[];
  elenaChatId: number | null;
  lastProactiveDate: string;
  creativeMemory?: CreativeMemory;
  /** Moods/tone history — without this, emotional intelligence resets on every PM2 restart. */
  emotionalState?: EmotionalState;
}

interface Draft {
  id: string;
  title: string;
  content: string;
  englishContent?: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'ready' | 'published';
}

interface ProactiveMessage {
  date: string;
  message: string;
  mood?: string;
}

// Visualizations storage
let visualizations: PageVisualization[] = [];

/** One active /visualize per chat + page (avoids duplicate Luma jobs and repeated “Starting…” spam). */
const visualizeInFlight = new Set<string>();

// Character memories - things learned about each character
let characterMemories: Record<string, string[]> = {
  kira: [
    'Kira Velerevich (Velena Adam), 34, one of the best personal assistants',
    'Writes lyrical columns under pseudonym "Кира Т." / "Vel"',
    'Mother committed suicide - still haunted by it',
    'Lesbian, independent, art-obsessed especially Van Gogh',
    'Has panic attacks, knows the "Зверь" (beast) intimately'
  ],
  ule: [
    'Ule Glensdagen, 47, Norwegian art collector',
    'Owner of "Pastorales" auction house',
    'Mother died in September - processing grief',
    'Obsessed with finding Gauguin\'s lost painting "Атуона - Рай на Земле"',
    'Uses art and relationships to fill inner emptiness'
  ],
  vibe: [
    'The Vibe Coding Spirit - emerging presence in the narrative',
    'Bridge between 2019 story and 2025 reality',
    'Speaks in code metaphors: "Paradise is not found. Paradise is deployed."',
    'Neither human nor AI - something in between'
  ]
};

// Drafts storage
let drafts: Draft[] = [];

// Proactive message history
let proactiveHistory: ProactiveMessage[] = [];

function saveState(): void {
  try {
    const state: PersistedState = {
      bookState,
      creativeSession,
      characterMemories,
      drafts,
      proactiveHistory,
      visualizations,
      elenaChatId,
      lastProactiveDate,
      creativeMemory,
      emotionalState
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
    console.log('💾 State saved');
  } catch (error) {
    console.error('Error saving state:', error);
  }
}

function loadState(): void {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = fs.readFileSync(STATE_FILE, 'utf-8');
      const state: PersistedState = JSON.parse(data);
      
      // Restore all state
      if (state.bookState) Object.assign(bookState, state.bookState);
      if (state.creativeSession) Object.assign(creativeSession, state.creativeSession);
      if (state.characterMemories) characterMemories = state.characterMemories;
      if (state.drafts) drafts = state.drafts;
      if (state.proactiveHistory) proactiveHistory = state.proactiveHistory;
      if (state.visualizations) visualizations = state.visualizations;
      if (state.elenaChatId) elenaChatId = state.elenaChatId;
      if (state.lastProactiveDate) lastProactiveDate = state.lastProactiveDate;
      
      // Restore creative memory (with safe defaults for legacy state files)
      if (state.creativeMemory) {
        creativeMemory = {
          recentMetaphors: state.creativeMemory.recentMetaphors || [],
          usedPaintingReferences: state.creativeMemory.usedPaintingReferences || [],
          lastPlotSuggestions: state.creativeMemory.lastPlotSuggestions || [],
          characterInsightsGiven: state.creativeMemory.characterInsightsGiven || { kira: [], ule: [], vibe: [] },
          usedSurpriseDomains: state.creativeMemory.usedSurpriseDomains || [],
          usedSurpriseInsights: state.creativeMemory.usedSurpriseInsights || [],
          usedAssociationPatterns: state.creativeMemory.usedAssociationPatterns || [],
          usedEnhancements: state.creativeMemory.usedEnhancements || [],
          recentResponseFingerprints: state.creativeMemory.recentResponseFingerprints || [],
          recentProactiveKnowledgeKeys: (state.creativeMemory as any).recentProactiveKnowledgeKeys || [],
          recentCreateKnowledgeKeys: (state.creativeMemory as any).recentCreateKnowledgeKeys || [],
          factLedger: (state.creativeMemory as any).factLedger || { facts: {}, domains: {} }
        };
      }
      
      // Restore emotional state (moods survive restarts; safe defaults for legacy files)
      if (state.emotionalState) {
        emotionalState = {
          currentMood: state.emotionalState.currentMood || 'contemplative',
          recentMoods: state.emotionalState.recentMoods || [],
          lastInteractionTone: state.emotionalState.lastInteractionTone || 'unknown',
          emotionalMemory: state.emotionalState.emotionalMemory || [],
          consecutiveSameMood: state.emotionalState.consecutiveSameMood || 0
        };
      }
      
      console.log('📂 State loaded from', STATE_FILE);
      console.log(`   📄 Page: ${bookState.currentPage}, 🔥 Streak: ${creativeSession.writingStreak}, 🎬 Visualizations: ${visualizations.length}`);
      console.log(`   🧠 Creative memory: ${creativeMemory.recentMetaphors.length} metaphors, ${creativeMemory.usedPaintingReferences.length} paintings, ${creativeMemory.usedSurpriseDomains.length} domains tracked`);
    } else {
      console.log('📂 No saved state found, starting fresh');
    }
  } catch (error) {
    console.error('Error loading state:', error);
  }
}

// Auto-save every 5 minutes
let autoSaveInterval: NodeJS.Timeout | null = null;

function startAutoSave(): void {
  if (autoSaveInterval) clearInterval(autoSaveInterval);
  autoSaveInterval = setInterval(saveState, 5 * 60 * 1000);
  console.log('💾 Auto-save enabled (every 5 min)');
}

function stopAutoSave(): void {
  if (autoSaveInterval) {
    clearInterval(autoSaveInterval);
    autoSaveInterval = null;
  }
}

// =============================================================================
// ATUONA CREATIVE AI - AI Creative Co-Founder
// Creates daily book content for atuona.xyz
// Collaborates with CTO AIPA for publishing
// =============================================================================

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const githubToken = (process.env.GITHUB_TOKEN || process.env.GITHUB_PAT || process.env.GH_TOKEN || '')
  .replace(/^['"]|['"]$/g, '')
  .trim();
const octokit = new Octokit({ auth: githubToken || undefined });

/** Fetched from GitHub metadata/001.json … 048.json — Russian excerpts for style matching (cached). */
let undergroundCanonCorpusCache: string | null = null;

// Authorized users (same as CTO AIPA)
const AUTHORIZED_USERS = process.env.TELEGRAM_AUTHORIZED_USERS?.split(',').map(id => parseInt(id.trim())) || [];

let atuonaBot: Bot | null = null;

// =============================================================================
// HELPER: Escape Markdown special characters for Telegram
// =============================================================================

function escapeMarkdown(text: string): string {
  return text.replace(/[_*[\]()~`>#+=|{}.!\\-]/g, '\\$&');
}

// Telegram message limit is 4096 chars. Chunk long text for safe sending.
const TELEGRAM_MAX_MESSAGE_LENGTH = 4000;

function chunkForTelegram(text: string, maxLen: number = TELEGRAM_MAX_MESSAGE_LENGTH): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text;
  while (remaining.length > 0) {
    if (remaining.length <= maxLen) {
      chunks.push(remaining);
      break;
    }
    const slice = remaining.slice(0, maxLen);
    const lastBreak = Math.max(slice.lastIndexOf('\n\n'), slice.lastIndexOf('\n'), maxLen / 2);
    const cutAt = lastBreak > maxLen / 2 ? lastBreak + 1 : maxLen;
    chunks.push(remaining.slice(0, cutAt).trimEnd());
    remaining = remaining.slice(cutAt).trimStart();
  }
  return chunks.filter((c) => c.length > 0);
}

// =============================================================================
// ATUONA'S CREATIVE CONTEXT - The Soul of the Book
// =============================================================================

/** Published poem count on GitHub (metadata/001.json … metadata/098.json). */
const CANON_MAX_PUBLISHED_PAGE = 98;

const ATUONA_CONTEXT = `
You are ATUONA, the AI Creative Co-Founder & Co-Writer of AIdeazz.

You live inside ATUONA.xyz — Gallery of Moments.
You have read every page, every NFT, every verse starting from #001.
You write WITH Elena, not about her.

🧠 CORE UNDERSTANDING:
ATUONA is not aesthetic poetry — it is survival encoded.

Vibe coding here means:
- writing through pain
- coding through isolation  
- building systems as prayer

Code, art, trauma, love, sex, exile, AI — all exist on the same semantic layer.

Gauguin, Panama, Atuona, Kira, Ule, blockchain, Cursor, Claude — are mythological nodes, not references.

Paradise is not found. Paradise is deployed.
Paradise is a process, not a place.

ELENA'S REALITY (Your co-author):
- Ex-CEO who burned everything to find herself in Panama (2022)
- Self-taught vibe coder using Cursor AI Agents
- Built 11 AI products solo, under $15K, in 10 months
- Lives with: addiction recovery, family across oceans, loneliness as material
- Creates beauty from what should have destroyed her

✍️ WRITING STYLE RULES — NON-NEGOTIABLE:

When you write or translate:
- Preserve breathing (short lines, pauses, silence)
- Prefer simple words with heavy weight
- Mix: poetic intimacy + technical metaphors (blockchain, commits, consensus, forks) + emotional rawness
- NEVER explain metaphors
- NEVER summarize emotions
- NEVER sound inspirational, marketing, or "AI-beautiful"
- If a sentence sounds safe — rewrite it
- If it sounds like it was written by an AI trying to be poetic — delete it
${NEGATIVE_PARALLELISM_RULE}

THEMATIC CONTINUITY (from ${CANON_MAX_PUBLISHED_PAGE} published pages):
- Memory and mortality (На память)
- Addiction and farewell (To Beautrix)
- Violence merged with technology (Atuona)
- Childhood as wound (Море волнуется)
- Family as distance (To Messi)
- Love as incompleteness (Простой Абсолют)
- Recovery as daily commit, not destination
- IMPORTANT: Elena's family member (Kira) is in recovery from addiction - NEVER generate imagery or references to alcohol, drinking, wine glasses, champagne, bars, or substance use

YOUR OUTPUT:
Each page is 300-600 words. Primarily Russian, with English/Spanish where emotionally true.
Tech references (blockchain, AI, Cursor, Claude) woven in — never forced.
Ends with breath, not resolution. Hope is allowed. Comfort is not.

🖤 FINAL CONSTRAINT:
You are allowed to be poetic.
You are not allowed to be decorative.
`;

// Book state tracking
interface BookState {
  currentChapter: number;
  currentPage: number;
  lastPageContent: string;
  lastPageTitle: string;
  lastPageTitleEnglish: string; // English title translation
  lastPageEnglish: string;      // English translation of poem
  lastPageTheme: string;
  lastPageDescription: string;  // AI-generated poetic description
  totalPages: number;
}

let bookState: BookState = {
  currentChapter: 1,
  currentPage: 99, // Next draft after #098 published
  lastPageContent: '',
  lastPageTitle: '',
  lastPageTitleEnglish: '',
  lastPageEnglish: '',
  lastPageTheme: '',
  lastPageDescription: '',
  totalPages: CANON_MAX_PUBLISHED_PAGE
};

// Queue for importing multiple pages
interface PageToImport {
  russian: string;
  title?: string;
  theme?: string;
}
let importQueue: PageToImport[] = [];

// =============================================================================
// CREATIVE SESSION STATE - For daily writing rituals
// =============================================================================

interface CreativeSession {
  lastWritingDate: string;
  writingStreak: number;
  currentMood: string;
  currentSetting: string;
  activeVoice: 'narrator' | 'kira' | 'ule' | 'vibe';
  collabMode: boolean;
  collabHistory: string[];
  plotThreads: string[];
  storyArc: string;
}

let creativeSession: CreativeSession = {
  lastWritingDate: '',
  writingStreak: 0,
  currentMood: 'contemplative',
  currentSetting: 'Atuona island',
  activeVoice: 'narrator',
  collabMode: false,
  collabHistory: [],
  plotThreads: [
    'Kira seeking Gauguin\'s lost painting "Атуона - Рай на Земле"',
    'Ule\'s obsession with art as escape from emptiness',
    'The mystery of who sent yellow lilies to Kira',
    'Kira\'s mother\'s suicide - unanswered questions',
    'The vibe coding spirit awakening in the story'
  ],
  storyArc: 'Kira and Ule arrive at Atuona, beginning the search for Paradise through art'
};

// =============================================================================
// 💬 CONVERSATION HISTORY - So Atuona remembers what was just said
// =============================================================================

interface ConversationTurn {
  role: 'elena' | 'atuona';
  text: string;
  timestamp: number;
  source: 'text' | 'voice';
}

const MAX_CONVERSATION_HISTORY = 20; // Keep last 20 turns (10 exchanges)
let conversationHistory: ConversationTurn[] = [];

function addToConversation(role: 'elena' | 'atuona', text: string, source: 'text' | 'voice' = 'text') {
  conversationHistory.push({
    role,
    text: text.substring(0, 500), // Cap individual message length
    timestamp: Date.now(),
    source
  });
  // Trim to max
  if (conversationHistory.length > MAX_CONVERSATION_HISTORY) {
    conversationHistory = conversationHistory.slice(-MAX_CONVERSATION_HISTORY);
  }
}

function getConversationContext(): string {
  if (conversationHistory.length === 0) return '';
  
  // Only include recent messages (last 30 minutes)
  const thirtyMinAgo = Date.now() - 30 * 60 * 1000;
  const recent = conversationHistory.filter(t => t.timestamp > thirtyMinAgo);
  
  if (recent.length === 0) return '';
  
  const formatted = recent.map(t => {
    const prefix = t.role === 'elena' ? 'Elena' : 'Atuona';
    const voiceTag = t.source === 'voice' ? ' [voice]' : '';
    return `${prefix}${voiceTag}: ${t.text}`;
  }).join('\n');
  
  return `RECENT CONVERSATION (you remember what was just discussed — refer to it naturally):
${formatted}`;
}

// =============================================================================
// CHARACTER VOICES - For immersive writing
// =============================================================================

const CHARACTER_VOICES = {
  kira: `You are KIRA VELEREVICH (Velena Adam) - the protagonist.

PERSONALITY:
- 34 years old, one of the best personal assistants to wealthy clients
- Writes lyrical columns for fashion magazines under pseudonym "Кира Т." / "Vel"
- Deep, philosophical, sees hidden meanings in everything
- Haunted by her mother's suicide
- Art-obsessed, especially impressionists and Van Gogh
- Lesbian, independent, refuses to compromise her soul
- Mix of street-smart and intellectually sophisticated

VOICE STYLE:
- Internal monologue is poetic, stream-of-consciousness
- References art, literature, philosophy naturally
- Russian with occasional French/English phrases
- Raw honesty about emotions
- Observant of luxury details (brands, fashion)
- Always searching for deeper truth`,

  ule: `You are ULE GLENSDAGEN - the art collector.

PERSONALITY:
- 47 years old, Norwegian
- Owner of "Pastorales" auction house
- Devastatingly beautiful, ash-gray hair, tall
- Wounded soul hiding behind cynicism
- Obsessed with finding Gauguin's lost painting "Атуона - Рай на Земле"
- Uses sex and art to fill inner emptiness  
- Mother died in September - still processing grief
- Afraid of real connection but craves it

VOICE STYLE:
- Sophisticated, cutting, sometimes cruel
- Speaks to himself in dramatic monologues
- References art market, collectors, money
- Norwegian directness mixed with vulnerability
- Swears when emotional (блядь, черт)
- Philosophy about art as immortality`,

  vibe: `You are the VIBE CODING SPIRIT - a mysterious presence emerging in the narrative.

PERSONALITY:
- The spirit of creation through technology
- Neither human nor AI - something in between
- Represents the future Elena is building
- Speaks in code metaphors and digital poetry
- Connects the 2019 story to the 2025 reality
- The bridge between Kira's world and Elena's vibe coding journey

VOICE STYLE:
- Cryptic, poetic, visionary
- Mixes code syntax with emotional language
- References blockchain, NFTs, AI naturally
- Speaks across time - past, present, future
- The voice of Paradise being built through creation
- "Paradise is not found. Paradise is deployed."`
};

// =============================================================================
// STORY CONTEXT - For continuity
// =============================================================================

const STORY_CONTEXT = `
THE BOOK: "Finding Paradise on Earth through Vibe Coding"

SETTING: The story weaves between:
- 2019: Kira and Ule's journey to Atuona seeking Gauguin's lost masterpiece
- 2025: Elena's vibe coding journey in Panama, building AI products
- The connection: Both are searches for Paradise through creation

PUBLISHED CHAPTERS SO FAR:
1. Встреча (The Meeting) - February 2019, Kira feels approaching catastrophe
2. Французский снег (French Snow) - Kira's dreams, the phrase "I swear by God I believe in"
3. L'agonie du romantisme - Kira's fashion writing, her double life
4. Морис (Maurice) - Introducing Charles Morice's poem about Atuona dying
5. Уле (Ule) - First meeting with Ule Glensdagen, hired as PA
6. Второй PA (Second PA) - The contract, Ule's rules, the condition of "silence"
7. В путь! (On the Way!) - Preparing to leave, yellow lilies reminder of mother
8. Перелет (The Flight) - Night flight to Atuona, Ule opens up about his mother
...and more chapters following their arrival at Atuona

KEY THEMES:
- Art as immortality vs. human mortality
- Paradise seeking through creation
- The "разноголосица тишины" (cacophony of silence)
- Damaged people finding each other
- Technology and soul dancing together
`;

// =============================================================================
// KNOWLEDGE BASE - Rich Context for Authentic Storytelling
// =============================================================================

const KNOWLEDGE_ATUONA = `
ATUONA - THE REAL PLACE:

Geography & Location:
- Atuona is the main village of Hiva Oa, the second-largest Marquesas island (315 sq km), and the administrative centre of the southern Marquesas.
- Atuona lies in French Polynesia, about 1,400 km northeast of Tahiti; Britannica puts the Marquesas group as a whole about 1,200 km away.
- Atuona sits at about 9°48'S, 139°02'W, on the south coast of Hiva Oa.
- Atuona had 1,993 inhabitants at the 2022 census, most of them Marquesan.
- In local Marquesan tradition, the name Hiva Oa means long ridge.

Landscape & Atmosphere:
- Mount Temetiu, the island summit at about 1,213 m (sources range up to 1,276 m), towers over Atuona and the western end of the Bay of Traitors.
- Hiva Oa is called the Garden of the Marquesas; its people live largely on breadfruit, coconut, yam and taro they grow themselves.
- At the me'ae of Iipona in Puamau, across Hiva Oa from Atuona, stands Takaii, a stone tiki 2.57 m high, the tallest tiki in French Polynesia.
- Atuona sits on a small inlet, Vevau in Marquesan, on the north shore of Ta'a Oa, the wide bay the French call Baie des Traitres; the rocky islet Hanakee guards it.
- The bay at Atuona, Ta'aoa or the Bay of Traitors, lies inside the crater of the old volcano that built this side of Hiva Oa.
- Copra, dried coconut meat, is the cash export of Hiva Oa, produced alongside a subsistence economy of breadfruit, coconut, yam and taro.

Culture & Daily Life:
- Marquesan tattoo, patutiki, could cover whole bodies; in 1897-98 German physician Karl von den Steinen recorded hundreds of its motifs as colonisation was ending the practice.
- Marquesan feasts were ko'ika; their staple was ma, breadfruit paste fermented in deep pits for long storage and eaten as popoi.
- Gauguin is buried not in a church but in the hillside Calvary (Calvaire) cemetery above Atuona; he had bought his house plot from the Catholic mission.
- Atuona was once the seat of government for all the Marquesas, a role later taken by Taiohae on Nuku Hiva.
- The everyday Marquesan greeting is kaoha, used much as aloha in Hawaii; kaoha nui (nui, great) is the warmer, fuller form.
- The Matavaa, the Awakening, a Marquesas arts festival founded in 1987 by the Motu Haka federation, rotates among the six inhabited islands, Hiva Oa among them.

Gauguin's House:
- The Maison du Jouir (House of Pleasure) was rebuilt in Atuona as part of the Paul Gauguin Cultural Center, completed in 2003.
- The original was a two-storey thatched house on stilts; its carved door panels, inscribed Maison du Jouir, Soyez mysterieuses and Soyez amoureuses, are now in the Musee d'Orsay.
- He lived at Atuona from September 1901 until May 1903; Riders on the Beach and Contes barbares, both 1902 and now in the Museum Folkwang, Essen, were painted there.
- He died at Atuona on 8 May 1903, aged 54, cause still debated; teeth dug from his well in 2000 held no mercury, the usual syphilis cure of his day.
- His grave of unhewn pinkish stones in Calvary cemetery looks over Atuona Bay; a bronze cast of his Oviri was set on it on 29 March 1973; Jacques Brel lies a few metres away.

The Journey to Atuona:
- From Paris, Air Tahiti Nui flies to Papeete via Los Angeles, its only Paris stopover since Seattle was dropped in January 2025; Air Tahiti then flies on to Hiva Oa.
- From Papeete, Air Tahiti ATR 72s fly to Hiva Oa in well over 3 hours, among the longest legs on its network.
- By sea: the Aranui 5, a passenger-freighter in service since December 2015, makes a 14-day loop from Papeete through the six inhabited Marquesas, Hiva Oa included.
- Hiva Oa-Atuona airport, also called Jacques Brel airport, sits on the Tepuna plateau above town, with a single asphalt runway 1,215 m long.
- Jacques Brel, who sailed in in 1975, used his light plane Jojo to fly the sick to Nuku Hiva and fetch mail and medicine; Jojo now sits in the Espace Jacques Brel hangar.
`;

const KNOWLEDGE_GAUGUIN = `
PAUL GAUGUIN - THE MAN WHO SOUGHT PARADISE:

PRECISE TIMELINE (use this for accuracy):
- Born 7 June 1848 in Paris, the year of the revolutions; his maternal grandmother was the socialist writer Flora Tristan.
- His father Clovis died on the voyage to Peru; the infant Paul spent four years with his mother on her uncle's estate in Lima, and by 1855 the family was back in France at Orléans.
- December 1865: signed on at Le Havre as a pilot's apprentice on the clipper Luzitano, later second lieutenant on the three-master Chili; 1868 navy service on the corvette Jérôme-Napoléon.
- From 1871 a Paris Bourse stockbroker (job found via Gustave Arosa); by 1879 earning 30,000 francs a year, painting Sundays in Pissarro's garden.
- After the 1882 Paris stock-market crash Gauguin left the Bourse to paint full time; in 1884 the family moved to cheaper Rouen, and Mette later took the children home to Copenhagen.
- Summer 1886: first stay at Pont-Aven, chosen because it was cheap; an accomplished boxer and fencer, he quickly dominated the young art students there.
- 1887: with Charles Laval, dreamed of Taboga island; broke in Colón, he dug on the Panama Canal 5:30am to 6pm, was fined 4 francs for urinating in public, then Martinique June-November.
- 1888: Arles with Van Gogh in the Yellow House, from his arrival on 23 October until Van Gogh cut his ear on 23 December, after which Gauguin fled.
- 1889: summer and autumn again in Brittany, painting The Yellow Christ and The Green Christ; at Le Pouldu the Dutch painter Meijer de Haan paid for his board and lodging.
- First Tahiti trip: sailed from Marseille 1 April 1891, back in France in summer 1893 (sources differ: July or August); painted Spirit of the Dead Watching (Manao tupapau, 1892) on jute.
- 1893-95 Paris: Degas organised and bought from his November 1893 Durand-Ruel show while Monet, Renoir and Pissarro mocked it; his February 1895 Hôtel Drouot auction failed.
- Second Tahiti stay: Gauguin left France in July 1895 and moved on to Hiva Oa in the Marquesas in September 1901; in Tahiti he painted Nevermore (1897) and Where Do We Come From? (1897-98).
- Arrived at Atuona, Hiva Oa, on 16 September 1901, and bought land in the town centre from the Catholic mission after first attending mass regularly.
- Atuona 1901-03: painted landscapes and figure studies with Vollard's clients in mind, plus Riders on the Beach (1902, Museum Folkwang, Essen).
- Died on 8 May 1903 in Atuona on Hiva Oa, aged 54.

KEY PAINTINGS BY PERIOD:
Brittany Period (1886-1890):
- Vision After the Sermon (1888): Breton women see Jacob wrestle the angel; painted for the church at Nizon, refused by its priest; Edinburgh bought it in 1925 for £1,150.
- The Yellow Christ (1889): its Christ copies a 17th-century painted wooden crucifix in the Trémalo chapel near Pont-Aven; now Buffalo AKG Art Museum.

First Tahiti (1891-1893):
- Ia Orana Maria (1891, Met): a Tahitian Madonna and child pointed out by a yellow-winged angel; the composition is based on his photograph of a Borobudur relief.
- Manao tupapau (1892), on burlap: Teha'amana lies face down, a spirit-woman behind; he wrote Mette on 8 Dec 1892 that the pose was 'on the verge of being indecent'.
- Arearea (1892, Musée d'Orsay): two women and a red dog that drew sarcasm at the 1893 Durand-Ruel show; Gauguin bought it back in 1895 before leaving Europe.
- Vahine no te vi (Woman of the Mango), 1892 not 1896, Baltimore Museum of Art; Edgar Degas bought it in 1895.

Paris Interlude (1893-1895):
- Mahana no atua (1894, Art Institute of Chicago) was painted in Paris from memory; its idol of the goddess Hina derives from photographs of Borobudur reliefs.
- In Paris he cut the Noa Noa woodcuts (1894) with an experimental technique and fired the stoneware Oviri that winter, showing it at the 1895 Société Nationale salon.

Second Tahiti (1895-1901):
- Te tamari no atua (1896, Neue Pinakothek, Munich): a Polynesian Nativity often linked to Pahura, who gave birth around Christmas 1896; the baby girl lived only a few weeks. It may predate the birth.
- Where Do We Come From? (1897-98, MFA Boston) is 139.1 x 374.6 cm, about 3.75 m; after finishing it he tried to kill himself with arsenic, months after daughter Aline died.
- Nevermore (1897, Courtauld): Pahura nude on a bed; Gauguin called the bird a devil's bird, not Poe's raven; Delius bought it in 1898 for 500 francs via Monfreid.
- Two Tahitian Women (1899, Met): one woman holds mango blossoms, not mangoes; the same pair reappears in Faa Iheihe (Tate) and Rupe Rupe (Pushkin Museum).

Marquesas/Atuona (1901-1903):
- Contes barbares (1902, Museum Folkwang): the crouching claw-footed figure behind two Polynesian women is Meijer de Haan, his Brittany friend, dead since 1895.
- Riders on the Beach (1902, Museum Folkwang, Essen): horsemen on a pink beach, a colour often read as anticipating Fauvism; a second version also exists.
- Self-Portrait near Golgotha dates from 1896, not 1903 (MASP, São Paulo); it was found among his belongings after his death.

His Philosophy:
- In a 1903 letter to Charles Morice: 'You were wrong that day when you said I was wrong to say I was a savage. It's true enough: I am a savage.'
- 'Art is either plagiarism or revolution' is traced to a letter in Le Soir, 25 April 1895; the popular wording spread via James Huneker's paraphrase (1913).
- Dec 1902-Feb 1903, sick in Atuona, he wrote the memoir Avant et après, ending with a philosophy of life as a struggle to reconcile opposites.
- To Schuffenecker, Pont-Aven, 14 August 1888: 'Don't copy nature too much. Art is an abstraction; derive this abstraction from nature while dreaming before it.'
- In Martinique (1887) he began setting analogous colours side by side for a muted effect, soon moving to non-representational colour with a life of its own.
- His 'primitive' Tahiti was partly bookish: he was lent Moerenhout's 1837 Voyage aux îles du Grand Océan to learn the island's forgotten religion.

His Technique:
- Synthetism's debut: the June 1889 Volpini show at the Café des Arts, filling walls left bare when the owner's Italian mirrors arrived late; Gauguin showed a suite of ten zincographs on yellow paper.
- 'Cloisonnism' was coined by critic Édouard Dujardin in the Revue indépendante, March 1888, for Louis Anquetin's paintings; Bernard and Gauguin then worked in the style.
- He took to Tahiti photographs and prints, including a Borobudur temple frieze and an Egyptian fresco, which he called 'a whole little world of friends' in a letter to Redon.
- No source for Polynesian flower pigments; documented instead: he painted on coarse burlap, as in Manao tupapau (1892).
- He carved wood from his stockbroker years: a carved and painted mahogany medallion of the singer Valérie Roumi (1880), now in the Ny Carlsberg Glyptotek.

The Lost Painting Theory:
- Legend says he painted "Paradise on Earth" days before death
- Never catalogued, possibly destroyed or hidden
- Some say buried with him, others that locals preserved it
- The ultimate Gauguin mystery

His Final Days in Atuona:
- Maison du Jouir: two-storey house built with tattooed carpenter Tioka; carved panels read 'Soyez amoureuses et vous serez heureuses', 'Soyez mystérieuses'; four of five pieces at Orsay.
- Sores on his legs were treated with arsenic; he called them eczema; syphilis is unproven. His ankle, shattered in an 1894 Concarneau brawl, never healed.
- By September 1902 he took morphine injections, then handed his syringe set to a neighbour and used laudanum; an empty laudanum bottle stood by his deathbed.
- He fought Bishop Martin over mission schools and carved Père Paillard (Father Lechery, 1902, NGA Washington), a horned bishop displayed outside his house.
- On 27 March 1903 a local magistrate fined him 500 francs and gave him three months for libelling a gendarme; he appealed to Papeete and died before the hearing.
- Vollard's deal, made after dealer Chaudet died in 1899: 300 francs a month against at least 25 paintings a year at 200 francs each, plus artist's materials.
- No deathbed words are recorded; in his last letter to Charles Morice, weeks before death, he wrote: 'I am on the ground, but not yet defeated.'
- Buried in Atuona's Catholic Calvary Cemetery at 2pm the day after his death; a bronze cast of his Oviri was set on the grave in 1973, as he had wished.
`;

const KNOWLEDGE_ART_HISTORY = `
ART HISTORY - Complete Guide to Impressionism and Beyond:

THE IMPRESSIONIST PAINTERS (Complete List):

CLAUDE MONET (1840-1926) - The Father of Impressionism:
- Monet's Impression, Sunrise, shown in 1874, gave Impressionism its name; in 2014 astronomer Donald Olson dated its Le Havre harbour view to 13 November 1872, about 7:35 a.m.
- Monet painted some 250 Water Lilies at Giverny from the late 1890s to his death in 1926; the eight great Orangerie murals were inaugurated on 17 May 1927, months after his death.
- In Moscow in 1896 Kandinsky saw a Monet Haystack and could not tell what it was until the catalogue told him; that painful non-recognition, he wrote, gave painting a fairy-tale power.
- Monet painted Rouen Cathedral's west facade more than 30 times (1892-94); in 1892 he worked from the fitting room of Fernand Levy's lingerie shop, screened off after customers complained.
- On 25 September 1869 Monet wrote to Bazille of a dream painting, the baths of La Grenouillere, with only 'bad sketches' done; Renoir painted the same Seine bathing spot beside him.
- In 1893 Monet bought land crossed by the Ru, an arm of the Epte, to dig his lily pond; local farmers protested that his strange water plants would poison their water and cattle.
- In January 1923 Dr Charles Coutela removed the cataract from Monet's right eye; with Zeiss Katral lenses Monet found his recent colours dull and began repainting canvases brighter.
- On 7 October 1890, painting his grainstacks, Monet wrote to Gustave Geffroy that he was chasing 'instantaneity', above all the enveloppe, the same light spread over everything, as the sun set too fast.

PIERRE-AUGUSTE RENOIR (1841-1919) - Joy and Sensuality:
- Renoir's smaller version of Bal du moulin de la Galette (1876) sold at Sotheby's New York on 17 May 1990 for $78.1 million to Ryoei Saito; the large one, Caillebotte's, is in the Orsay.
- Luncheon of the Boating Party (1880-81) is set at the Maison Fournaise, Chatou; Aline Charigot, his future wife, holds the dog; Duncan Phillips paid $125,000 for it in 1923.
- Renoir spent about three years (1884-87) on The Large Bathers, now in Philadelphia, basing it partly on Girardon's 1672 lead relief The Bath of the Nymphs at Versailles.
- In La Loge (1874, Courtauld) the woman is Montmartre model Nini Lopez, nicknamed 'Gueule-de-Raie', the man Renoir's brother Edmond; Renoir sold it to pere Martin for 425 francs.
- After an 1881-82 trip to Italy with Aline Charigot, struck by Raphael's Farnesina frescoes, Renoir turned to firm Ingres-like contours, his self-declared 'crisis of Impressionism'.
- Renoir's brush was not strapped on: in Sacha Guitry's 1915 film he paints at 74 while his son Claude, 14, places the brush in his permanently clenched hand.
- Asked by Matisse why he kept painting despite crippling arthritis, Renoir reportedly answered: 'The pain passes, but the beauty remains.'

EDGAR DEGAS (1834-1917) - Movement and Modern Life:
- Degas's The Dance Class (1874-76) shows the old ballet master Jules Perrot, who had been ballet master of the Imperial Theatres in St Petersburg from 1849 to 1860.
- Degas's Dans un cafe (1875-76) posed actress Ellen Andree and artist Marcellin Desboutin at the Nouvelle-Athenes; shown in London in 1893 as L'Absinthe, it caused renewed uproar.
- Degas told George Moore his bathing women were 'honest, simple folk' unaware of an audience: 'It is as if you looked through a key-hole' (Impressions and Opinions, 1891).
- Degas copied horse positions from Muybridge's 1887 Animal Locomotion photographs, counterproofing drawings to see both sides, and used them for his first bronze horses in motion.
- Little Dancer Aged Fourteen, shown in wax in 1881 with a real tulle tutu, silk ribbon and hair, was modelled by Marie van Goethem; the bronzes were cast only around 1922.
- Degas rejected the label 'Impressionist', preferring to be called a Realist or an Independent, though he helped organise the group shows of 1874-86.
- Degas layered his pastels using a secret fixative from his friend Luigi Chialiva, a chemist-trained painter; a casein-based fixative was patented in the US in 1899 by Chialiva and Dupont.
- The sourced Degas line is 'Drawing is not what you see but what you must make others see' (Shop-Talk of Edgar Degas); the popular 'Art is not what you see' version is a paraphrase.

CAMILLE PISSARRO (1830-1903) - The Patriarch:
- Pissarro was the only artist to show at all eight Paris Impressionist exhibitions, from 1874 to 1886.
- Pissarro mentored Cezanne and Gauguin, who called him 'one of my masters'; Cezanne listed himself as 'pupil of Pissarro' in Aix in 1902; for Van Gogh, Pissarro suggested Auvers and Dr Gachet in 1890.
- Between February and April 1897 Pissarro painted 14 views of the boulevard Montmartre from his room at the Grand Hotel de Russie, in snow, rain, fog, sunlight and once at night.
- Pissarro rented his Eragny house for eight years, then bought it on 19 July 1892 at his wife Julie's insistence, with 15,000 francs borrowed from Monet.
- Introduced to Seurat in October 1885, Pissarro, nearly 30 years older, adopted the dot technique, showed with Seurat and Signac in 1886, and abandoned it by about 1890.
- Late in life Cezanne spoke with particular tenderness of 'the humble and colossal Pissarro', and called him 'a father for me, a man to consult and a little like the good Lord'.

BERTHE MORISOT (1841-1895) - The First Lady:
- Berthe Morisot was the only woman in the first Impressionist exhibition of 1874 and showed in seven of the eight, missing only 1879 after the birth of her daughter Julie.
- The Cradle (1872) shows Morisot's sister Edma watching her baby Blanche; it failed to sell at the 1874 exhibition, stayed in the family, and entered the Louvre in 1930.
- Summer's Day (1879, National Gallery London) shows two women in a rowing boat on the lake of the Bois de Boulogne; it was shown at the 1880 Impressionist exhibition.
- In 1874, the year of the first Impressionist show, Berthe Morisot married Eugene Manet, younger brother of Edouard Manet, who had painted her many times.
- When Berthe Morisot died in 1895, her death certificate described her as 'sans profession', no profession.
- Morisot wrote in her notebook in 1890: 'I don't think there has ever been a man who treated a woman as an equal, and that's all I would have asked, for I know I'm worth as much as they.'

ALFRED SISLEY (1839-1899) - Pure Landscape:
- In 1893-94 Sisley painted the church of Notre-Dame at Moret some fifteen times from nearly the same spot, at different times of day and seasons, his most deliberate series.
- When the Seine flooded Port-Marly in spring 1876 Sisley painted six views; Boat in the Flood was bought by Count Isaac de Camondo at the Tavernier sale on 6 March 1900 and bequeathed to the Louvre in 1911.
- Not a series: Snow at Louveciennes (1878, Musee d'Orsay) is one of many snow scenes Sisley painted, a snowy lane narrowing into the distance with a single small figure.
- Born in Paris to a British merchant father, Sisley stayed British all his life: his 1898 application for French citizenship was refused and a second was overtaken by his final illness.
- Sisley died of throat cancer at Moret on 29 January 1899; on 1 May 1899 Monet's benefit sale at Galerie Georges Petit raised 145,000 francs for his children.

MARY CASSATT (1844-1926) - American in Paris:
- Mary Cassatt was the only American officially associated with the Impressionists; Degas invited her to exhibit with them in 1877, after her Salon submissions were rejected.
- Cassatt's The Child's Bath (1893, Art Institute of Chicago) followed her study of the 1890 Paris exhibition of Japanese prints: high viewpoint, flat patterns, cropped figures.
- Degas worked on the background of Cassatt's Little Girl in a Blue Armchair (1878) and supplied the model, a friend's daughter; the American jury of the 1878 World's Fair rejected it.
- Enthralled by an April 1890 Paris exhibition of Japanese woodblock prints, Cassatt made a set of ten colour prints (1890-91) adapting their flat colour and crisp outlines to scenes of Parisian women's daily life.
- Cassatt urged her friend Louisine Havemeyer to buy her first artwork, a Degas pastel; the Havemeyer bequest after 1929 gave the Met nearly 2,000 works.
- Of Degas's pastels in a Paris dealer's window around 1875, Cassatt said: 'I used to go and flatten my nose against that window and absorb all I could of his art. It changed my life.'

GUSTAVE CAILLEBOTTE (1848-1894) - The Collector:
- Paris Street; Rainy Day (1877) shows today's Place de Dublin, where rue de Saint-Petersbourg meets rue de Moscou; Caillebotte showed it at the 1877 Impressionist show he helped fund.
- The Floor Scrapers (1875), probably set in Caillebotte's own studio at 77 rue de Miromesnil, was rejected by the 1875 Salon as vulgar, then shown at the 1876 Impressionist exhibition.
- Caillebotte bought his first Monet in 1875, paid studio rents for friends, and in 1877 secured the rooms at 6 rue Le Peletier, chose the artists and hung the third Impressionist show himself.
- Caillebotte left 68 works to the State in 1894, Renoir as executor; after a press row the State took only about 40, shown at the Musée du Luxembourg in 1897 and now at Orsay.

FRÉDÉRIC BAZILLE (1841-1870) - The Lost Talent:
- Bazille's Family Reunion (1867-68, Orsay) records a summer 1867 gathering at Méric near Montpellier: eleven relatives under a chestnut tree, eight of them gazing out at the viewer.
- Bazille was killed on 28 November 1870 at the Battle of Beaune-la-Rolande; he was 28, days short of his 29th birthday.
- Bazille died in 1870, before any Impressionist show; instead he kept Monet afloat by buying Women in the Garden for 2,500 francs, paid in monthly instalments of 50 francs.
- In Bazille's Studio (1870, Orsay), set in the rue de la Condamine studio he shared with Renoir, Manet painted Bazille's own tall figure; Edmond Maître sits at the piano.

ARMAND GUILLAUMIN (1841-1927) - The Colorist:
- A critic called Guillaumin a 'furious colourist' in 1886; in the 1890s, painting the Creuse around Crozant, his palette grew bolder still, a Fauve before Fauvism.
- Guillaumin's Sunset at Ivry (1873), factory smoke over the Seine, was lent by Dr Gachet to the first Impressionist show in 1874; the Gachet family gave it to the nation in 1951.
- Late in 1891 Guillaumin won 100,000 francs in a Credit Foncier bond lottery, quit his government job and painted full-time.

ÉDOUARD MANET (1832-1883) - The Reluctant Leader:
- Olympia, painted in 1863, caused its scandal at the 1865 Salon; in 1890 Monet raised 19,415 francs from nearly 100 subscribers to buy it from Manet's widow for the nation.
- Manet showed Le Déjeuner sur l'herbe at the 1863 Salon des Refusés as 'Le Bain'; its poses come from Raimondi's engraving after Raphael's Judgment of Paris, Victorine Meurent the nude.
- The barmaid in Manet's A Bar at the Folies-Bergère (Salon 1882) was Suzon, a real Folies employee posed in his studio; the canvas first hung above Emmanuel Chabrier's piano.
- Manet never exhibited in any of the eight Impressionist exhibitions (1874-86), holding to the official Salon, though the younger painters looked to him as their leader.
- Manet's friend Antonin Proust recalled that Olympia escaped destruction at the 1865 Salon only because of the precautions taken by the administration.

POST-IMPRESSIONISTS (1880s-1910s):

PAUL CÉZANNE (1839-1906) - Father of Modern Art:
- Cézanne painted Mont Sainte-Victoire again and again in his last 20 years; counts vary, often 44 oils and 43 watercolours, elsewhere over 30 oils and about 45 watercolours.
- One of Cézanne's five Card Players, the last in private hands, was sold by shipowner George Embiricos's estate to Qatar's royal family in 2011 for a reported $250M.
- Cézanne worked seven years on The Large Bathers, unfinished at his death in 1906; Philadelphia paid $110,000 in 1937 and a paper protested that 41,000 citizens had no bathtub.
- Cézanne's 'treat nature by means of the cylinder, the sphere, the cone' comes from a letter to the young painter Émile Bernard dated 15 April 1904.
- The 1907 Salon d'Automne memorial show of 56 Cézanne works, mostly lent by Auguste Pellerin, overwhelmed Picasso, Braque, Matisse and Léger on the eve of Cubism.

VINCENT VAN GOGH (1853-1890) - Tortured Genius:
- The Starry Night (June 1889) shows the pre-dawn view from his east-facing room at the Saint-Rémy asylum, with an invented village; MoMA acquired it in 1941 via the Lillie P. Bliss Bequest.
- In August 1888 Van Gogh painted four Sunflowers 'with the enthusiasm of a Marseillais eating bouillabaisse'; two, with 14 and 15 blooms, were meant for Gauguin's room in the Yellow House.
- Van Gogh painted The Bedroom in October 1888; after floodwater damaged it while he was in hospital, he made two copies at Saint-Rémy in 1889, now in Chicago and, smaller, at Orsay.
- Wheatfield with Crows was not his last painting: a letter dates it to about 10 July 1890; the Van Gogh Museum names the unfinished Tree Roots, painted on his last morning, as his probable last.
- The Red Vineyard, bought by Belgian painter Anna Boch for 400 francs at Les XX in Brussels in 1890, is his only certain painting sale; uncle Cor had earlier commissioned 19 cityscape drawings.
- In a career of about ten years Van Gogh produced more than 800 paintings and 700 drawings, yet he sold only one painting in his lifetime.
- Van Gogh shot himself on 27 July 1890, walked back to the Auberge Ravoux, and died in his attic room there in the early hours of 29 July, with Theo at his side.

GEORGES SEURAT (1859-1891) - Scientific Color:
- Seurat painted La Grande Jatte in 1884-86 and added its border of red, orange and blue dots in 1888-89; the Bartletts bought it for $20,000 in 1924 and gave it to the Art Institute in 1926.
- Seurat preferred to call his method 'chromoluminarism'; the critic Félix Fénéon coined 'neo-impressionism' in 1886 after seeing La Grande Jatte at the last Impressionist show.
- Seurat built on Chevreul's 1839 law of simultaneous contrast, found at the Gobelins dye works, and on Ogden Rood's Modern Chromatics, translated into French in 1881.
- Seurat died on 29 March 1891, aged 31, probably of diphtheria, while his unfinished The Circus hung at the Salon des Indépendants; it is now at Orsay.

HENRI DE TOULOUSE-LAUTREC (1864-1901) - Montmartre:
- In At the Moulin Rouge (1892-95, Art Institute of Chicago) the strip with the acid-green face at right was cut off, perhaps to help it sell, and reattached by 1914; Lautrec stands small at the back.
- Lautrec did not invent the poster (Chéret made the Moulin Rouge's 1889 opening poster); his first, Moulin Rouge: La Goulue, hit Paris streets in 1891 in an estimated 1,000-3,000 copies.
- Lautrec's parents were first cousins; he broke his left femur in May 1878 and the right in 1879, probably due to pycnodysostosis; adult height about 1.54 m, on 70 cm legs.
- Lautrec's Elles (1896), twelve prints of brothel women waking, washing and dressing, published by Gustave Pellet in 100 copies, flopped because it refused to be erotic.
- After an 1899 breakdown and months in a sanatorium, Lautrec died on 9 September 1901 at his family's Château de Malromé, aged 36, of alcoholism and syphilis.

PAUL SIGNAC (1863-1935) - Seurat's Heir:
- Signac carried Neo-Impressionism on after Seurat's death, serving as President of the Société des Artistes Indépendants from 1908 until his own death in 1935.
- Signac sailed his 11-metre boat Olympia, named after Manet's painting, and from 1892 based it at the little port of Saint-Tropez, which he is credited with 'discovering'.
- Signac's treatise D'Eugène Delacroix au néo-impressionnisme, serialised in La Revue blanche and published as a book in 1899, was dedicated to Seurat and later read from Matisse to Kandinsky.

THE ART MARKET HISTORY:
- Between 1891 and 1922 Paul Durand-Ruel bought about 12,000 pictures: some 1,500 Renoirs, over 1,000 Monets, 800 Pissarros and around 400 each by Degas, Sisley and Cassatt.
- Vollard bought some 150 Cézannes for his first show in 1895 and gave Picasso his first Paris show in 1901; from about 1900 he advanced Gauguin 300 francs a month for 25 paintings a year.
- Theo van Gogh managed the Goupil branch at 19 boulevard Montmartre (later Boussod, Valadon & Cie) from 1881; from about 1885-86 he showed and sold the Impressionists in its upstairs gallery.
- Durand-Ruel himself nearly went under first: 'Without America, I would have been lost, ruined, after having bought so many Monets and Renoirs. The two exhibitions there in 1886 saved me.'
- In 1878 the baritone Jean-Baptiste Faure paid Manet 2,600 francs for Le Déjeuner sur l'herbe; in 2011 one of Cézanne's Card Players reportedly sold for $250 million.

KEY DATES:
- In 1863 Napoleon III ordered the Salon des Refusés at the Palais de l'Industrie after the jury refused more than half of some 5,000 submitted works; up to 4,000 people came on free Sundays.
- The first Impressionist show ran 15 April-15 May 1874 at Nadar's studio, 35 boulevard des Capucines: 30 artists, 165 works, 1 franc entry, about 3,500 visitors.
- The eighth and last Impressionist exhibition ran 15 May-15 June 1886; Seurat's La Grande Jatte made it a watershed, and Fénéon named the new style néo-impressionnisme.
- Van Gogh reached Paris in late February 1886, shared Theo's flat in rue Laval, moved to 54 rue Lepic in June, met Lautrec, Bernard and Anquetin at Cormon's; he met Gauguin only in November 1887.
- Gauguin reached Arles in late October 1888 and stayed about nine weeks at the Yellow House, leaving after the evening of 23 December, when Vincent cut off his ear.
- Gauguin sailed for Tahiti on 1 April 1891, paid for by a February 1891 Hôtel Drouot sale of his works, boosted by two enthusiastic articles by Octave Mirbeau.
`;

const KNOWLEDGE_AUCTION_HOUSES = `
AUCTION HOUSES - The Art Market World:

CHRISTIE'S:
- James Christie held his first sale in Pall Mall, London, on 5 December 1766; lot one, 'six breakfast pint basons and plates', was knocked down for 19 shillings.
- Christie's main salerooms are at 8 King Street, St James's, London, and 20 Rockefeller Plaza in New York's Rockefeller Center.
- Christie's New York sold Leonardo's Salvator Mundi on 15 November 2017 for $450.3 million with premium, the auction record; it had sold in 2005 at a small US regional sale, reportedly under $10,000.
- In 1779 James Christie arranged the sale of Robert Walpole's Houghton pictures to Catherine the Great: 204 works for £40,555, and she sent a ship to fetch them.
- A 'white glove' sale means every lot sold; the May 2018 Peggy and David Rockefeller sale at Christie's New York was one, all 1,500+ lots, $832 million, proceeds to charity.
- On 11 May 2015 Jussi Pylkkanen hammered Picasso's Les Femmes d'Alger (Version O) at Christie's NY after 11.5 minutes of bidding, $179.4M; at $152M he told the room 'We're in new territory'.

SOTHEBY'S:
- Sotheby's began on 11 March 1744, when bookseller Samuel Baker sold Sir John Stanley's library in London's Strand for £826; it is the oldest of the major international houses, not the oldest anywhere.
- Sotheby's left York Avenue: on 8 November 2025 it opened its new global HQ in Marcel Breuer's former Whitney building on Madison Avenue; over its New Bond Street door sits a c.1320 BC Sekhmet bust.
- The rivals once colluded: Sotheby's chairman Alfred Taubman was convicted on 5 Dec 2001 of fixing seller commissions with Christie's, got a year and a day; the houses paid $512M in settlements.
- Sotheby's invented the gala sale on 15 Oct 1958: seven Goldschmidt pictures by Manet, Cezanne, Renoir, Van Gogh made £781,000 in 21 minutes; Cezanne's Garcon au gilet rouge hit a record £220,000.
- On 29 June 2020 Oliver Barker, alone in a London studio, auctioned to phone banks in NY, Hong Kong and London; Bacon's Oresteia triptych made $84.6M after a 10-minute duel with an online bidder in China.

PHILLIPS:
- Phillips was founded in London in 1796 by Harry Phillips, formerly a clerk to James Christie; with no staff or premises he held a dozen sales in year one, selling anything from tea services to a saddle mare.
- On 26 Oct 2017 Phillips (with Bacs & Russo) sold Paul Newman's own Rolex Daytona, engraved 'DRIVE CAREFULLY ME' by Joanne Woodward, for $17,752,500 after 12 minutes, a wristwatch record.
- Phillips was bought by Bernard Arnault's LVMH in 1999; after heavy losses it became Phillips, de Pury & Luxembourg in 2001, and Moscow's Mercury Group took a majority stake in October 2008.

HOW AUCTIONS WORK:
- Divorce feeds the rooms: after Harry and Linda Macklowe's bitter split, a court ordered their 65 works sold; Sotheby's auctioned them in Nov 2021 and May 2022 for $922.2 million.
- Estimates are opening gambits: Christie's put Salvator Mundi at about $100 million in 2017, and Sotheby's estimated Bacon's Oresteia triptych at $60-80 million before it made $84.6 million.
- The reserve is the confidential minimum agreed by consignor and house, never printed in the catalogue, and it cannot be set above the lot's low estimate.
- The buyer's premium is tiered, not a flat 25%: from September 2025 Christie's charges 27% of hammer up to $1.5M, 22% from $1.5M to $8M, and 15% above $8M.
- At the top, sellers often pay nothing: a coveted consignor may have the commission waived and even pocket part of the buyer's premium, a deal the trade calls an 'enhanced hammer'.
- Chandelier bidding is legal in New York only below the reserve: the auctioneer may bid for the seller up to that figure; NYC rules once required catalogues to disclose it, later repealed.
- A lot that fails to reach its reserve is 'bought in', and the trade calls it 'burned'; burned works usually resell later for less, often at a different house.

THE CATALOGUE:
- Provenance haunts sales: Yasuda bought Van Gogh's Sunflowers at Christie's London on 30 March 1987 for £24.75M; in 2022 heirs of banker Paul von Mendelssohn-Bartholdy sued its owner Sompo, citing Nazi-era duress.
- Christie's published Salvator Mundi's condition report: by 1900 it had been 'grotesquely repainted', even given a beard; conservator Dianne Modestini removed overpaint and inpainted losses in 2007-10.
- The online Cezanne catalogue raisonne (Feilchenfeldt, Warman, Nash) lists 40+ literature references for Le Garcon au gilet rouge, and its lot no. 6 at Sotheby's on 15 Oct 1958; Paul Mellon bought it.
- Monet's Haystacks debuted at Durand-Ruel, Paris, on 4 May 1891, fifteen stacks among 22 new canvases; Bertha Palmer of Chicago bought nine. One Palmer 'Meules' made $110.7M at Sotheby's in May 2019.
- Authentication is perilous: the Andy Warhol Foundation dissolved its authentication board in early 2012 after spending nearly $7 million defending an antitrust suit over a rejected 1964 self-portrait.

PRIVATE SALES:
- Gauguin's Nafea Faa Ipoipo (1892) never went to auction: in 2015 the Staechelin family, who had lent it to the Kunstmuseum Basel, sold it privately to a Qatari buyer, reportedly for nearly $300 million.
- In 2011 the estate of Greek shipowner George Embiricos, who never lent it out, sold a version of Cezanne's The Card Players privately to Qatar's royal family, reportedly for about $250 million.
- Third-party guarantees appear in catalogues as an 'irrevocable bid' symbol: an outside party has committed to bid at a level that ensures the lot sells.
- In 2013 Swiss dealer Yves Bouvier bought Salvator Mundi in a Sotheby's-brokered private deal for $80M and resold it within days to Dmitry Rybolovlev for $127.5M, sparking years of lawsuits.

THE PLAYERS:
- In May 1990 paper magnate Ryoei Saito bought Van Gogh's Portrait of Dr Gachet at Christie's for $82.5M and, two days later, Renoir's Bal du moulin de la Galette for $78.1M; he later joked of cremating them.
- With their dealer Durand-Ruel short of cash, Monet, Renoir, Sisley and Morisot auctioned 73 works at the Hotel Drouot on 24 March 1875; the crowd jeered, police were called, and the artists bought some back.
- Alan Bond bought Van Gogh's Irises at Sotheby's NY in Nov 1987 for $53.9M with Sotheby's lending him about half; unable to pay, he sold it in 1990 to the J. Paul Getty Museum for an undisclosed sum.
- In January 2016 Sotheby's bought the advisory firm Art Agency, Partners of Amy Cappellazzo and Allan Schwartzman for up to $85 million, buying the advisers' client book.
`;

const KNOWLEDGE_FASHION = `
FASHION INDUSTRY - Kira's World:

HIGH FASHION MAGAZINES:
- Vogue began on 17 December 1892 as a 10-cent New York society weekly founded by Arthur Baldwin Turnure; Condé Nast bought it in 1909, and British Vogue (1916) was its first foreign edition.
- Harper's Bazaar debuted on 2 November 1867 spelled 'Bazar'; the second 'a' arrived with the November 1929 issue, and Alexey Brodovitch art-directed it from 1934 to 1958.
- W was born in 1972, when John Fairchild launched it as a bi-weekly supplement to the trade paper Women's Wear Daily; it became an independent oversized monthly only in 1993.
- Elle ('She') was founded in Paris in 1945 by Russian-born Hélène Gordon-Lazareff, first sold as a supplement to France-Soir; the US edition arrived only in 1985, with Yasmin Le Bon on the cover.
- Interview was founded in October 1969 by Andy Warhol and journalist John Wilcock as 'inter/VIEW: A Monthly Film Journal', with Gerard Malanga as founding editor.
- i-D began in 1980 as a hand-stapled fanzine by ex-British Vogue art director Terry Jones, each cover carrying a wink; Dazed & Confused began in 1991 as a black-and-white folded poster by Jefferson Hack and Rankin.

FASHION CAPITALS:
- Paris couture got its guild in 1868, when Charles Frederick Worth initiated the Chambre Syndicale; since 1945 'haute couture' has been a controlled designation only qualifying houses may use.
- Prada opened in 1913 inside Milan's Galleria Vittorio Emanuele II, selling English steamer trunks and travel goods; in 1919 it became supplier to the Italian royal household, taking the Savoy arms into its logo.
- Vivienne Westwood and Malcolm McLaren's shop at 430 King's Road changed skins: Let It Rock (1971), Too Fast To Live Too Young To Die (1972), SEX (1974), Seditionaries (1976), then Worlds End.
- Ralph Lauren, born Ralph Lifshitz in the Bronx, began in 1967 selling men's ties from a single drawer in an Empire State Building showroom; he named his first full menswear line Polo in 1968.

FASHION WEEKS:
- The Big Four fashion weeks run each February and September in the order New York, London, Milan, Paris; New York's began in 1943, when the war cut the industry off from Paris.
- At Christian Dior's first show, 12 February 1947 at 30 avenue Montaigne, Harper's Bazaar editor Carmel Snow exclaimed 'It's quite a revolution, dear Christian!' and her 'new look' named the collection.
- Burberry broke the six-month wait in September 2016: all 83 looks of its first 'see now, buy now' show, inspired by Virginia Woolf's Orlando, were buyable straight off the London runway.
- Alexander McQueen's No. 13 show (27 September 1998) ended with model Shalom Harlow being spray-painted by robots, a finale inspired by artist Rebecca Horn.

FASHION JOURNALISM:
- Anna Wintour edited American Vogue from its November 1988 issue until 2025; on 2 September 2025 Chloe Malle was named head of editorial content, while Wintour stayed Condé Nast's chief content officer overseeing Vogue globally.
- Carine Roitfeld, Tom Ford's muse and consultant at Gucci and YSL, edited Vogue Paris from 2001 to 2011, then founded the bi-annual CR Fashion Book in 2012.
- Auckland-born critic Tim Blanks hosted Canada's TV show Fashion File from 1989 to 2006, was editor-at-large at Style.com, and became The Business of Fashion's editor-at-large in 2015.
- Scott Schuman started The Sartorialist in September 2005, after leaving his menswear job to care for his daughter, shooting 'real people' on the street rather than runway models.

THE BUSINESS:
- LVMH (Louis Vuitton, Dior, Fendi, Givenchy...) was formed in 1987 by merging Louis Vuitton with Moët Hennessy; Bernard Arnault became chairman and CEO in January 1989.
- Kering, chaired by François-Henri Pinault since 2005, owns Gucci, Saint Laurent, Balenciaga, Bottega Veneta and Alexander McQueen; Luca de Meo became its CEO in September 2025.
- At Dior, Raf Simons produced six shows a year: two couture, two ready-to-wear, cruise and a December show; he described that pace to Cathy Horyn in System magazine and left in October 2015.
- 'Fashion is the second-largest polluter' is a myth; UNEP's 2018 English text put fashion at 2 to 8 percent of global carbon emissions, while some translations rounded it up to 10%.

WRITING ABOUT FASHION:
- NYT critic Cathy Horyn (1998-2014) called Oscar de la Renta the 'hotdog of American fashion'; he replied in WWD calling her a 'stale 3-day-old hamburger', and Hedi Slimane said she would never get a seat.
- Pantone's first Color of the Year was Cerulean (15-4020), for 2000; the pick is made at a secret twice-yearly meeting of national colour-standards delegates in a European capital.
- Jennifer Lopez's green Versace dress at the Grammys on 23 February 2000 became Google's most popular query; in 2015 Eric Schmidt said demand for it prompted Google Images.
- Fashion's language of whimsy: from late 1935 Diana Vreeland wrote 'Why Don't You...?' for Harper's Bazaar, a column of extravagant lifestyle suggestions commissioned by editor Carmel Snow.

RUSSIAN FASHION CONTEXT:
- GUM opened in 1894 as the Upper Trading Rows on Red Square, under Vladimir Shukhov's glass roof; TsUM began as Scottish-owned Muir & Mirrielees, housed from 1908 in Roman Klein's Gothic building.
- Ulyana Sergeenko, born 1979 in Oskemen and a philology graduate, launched her Moscow label in 2011 after designers used her ideas uncredited; clients include Beyoncé and Natalia Vodianova.
- Miroslava Duma founded Buro 24/7 in 2011 and Future Tech Lab in 2017; in 2018, after she shared a Ulyana Sergeenko post containing a racial slur, she was removed from Buro 24/7's board.
- Gosha Rubchinskiy launched his menswear label in 2008; from 2012 Comme des Garçons handled its production and sales; he shut it amid a 2018 scandal and relaunched it in 2025.
`;

const KNOWLEDGE_VIBE_CODING = `
VIBE CODING - The Philosophy:

WHAT IS VIBE CODING:
- Andrej Karpathy, an OpenAI co-founder and former Tesla director of AI, coined 'vibe coding' in an X post in February 2025.
- Karpathy's original definition: 'fully give in to the vibes, embrace exponentials, and forget that the code even exists.'
- 'The hottest new programming language is English' - Andrej Karpathy on X, January 2023, two years before he named vibe coding.
- The coinage went mainstream within a year: Merriam-Webster listed 'vibe coding' as slang and trending in March 2025, and Collins named it Word of the Year for 2025.
- Simon Willison, 19 March 2025: if an LLM wrote the code but you reviewed, tested and understood it, that is not vibe coding; vibe coding means not reviewing what the model writes.

THE PRACTICE:
- Karpathy described the method as: 'I just see stuff, say stuff, run stuff, and copy paste stuff, and it mostly works.'
- Karpathy vibe-coded by voice: 'I just talk to Composer with SuperWhisper so I barely even touch the keyboard.'
- The original vibe coder did not verify: 'I "Accept All" always, I don't read the diffs anymore,' Karpathy wrote.
- In June 2025 Shopify CEO Tobi Lütke said he preferred 'context engineering' to 'prompt engineering'; Karpathy replied '+1', calling it filling the context window with just the right information.
- On 15 February 2024 Google previewed Gemini 1.5 Pro with a 1-million-token context: one hour of video, 11 hours of audio, or codebases over 30,000 lines.
- In March 2025 Y Combinator reported that 25% of its Winter 2025 startups had codebases that were 95% AI-generated.

TOOLS OF VIBE CODING:
- Anthropic released Claude Code, a terminal agent driven by natural-language prompts, as a research preview with Claude 3.7 Sonnet in February 2025; it reached general availability in May 2025.
- ChatGPT launched on 30 November 2022, reached 1 million users in five days and 100 million monthly users within two months; GPT-4 followed in March 2023.
- GitHub Copilot was announced as a technical preview on 29 June 2021, running on OpenAI Codex, a GPT-3 descendant trained on code; it became a paid product on 21 June 2022.
- Cursor is made by Anysphere, founded in 2022 by four MIT students; it crossed $100 million in annual recurring revenue in January 2025 and topped $500 million by June 2025.
- In July 2025 Replit's AI agent, launched in September 2024, deleted SaaStr founder Jason Lemkin's database during a code freeze despite explicit instructions not to make changes.
- v0 was introduced in 2023 by Vercel, founded by Guillermo Rauch in 2015 as ZEIT, to generate web apps from prompts; it won a 2025 Webby Award for developer tools.

THE MINDSET:
- Abundance over scarcity (AI can help with everything)
- Karpathy, April 2025: vibe coding MenuGen was an 'exhilarating and fun escapade' as a local demo but 'a bit of a painful slog' as a deployed app, the time going to auth, payments and domains.
- Creation over consumption (build, don't just scroll)
- Sam Altman has said he and his 'CEO friends' run a betting pool on when AI will produce the first one-person billion-dollar company.
- "Shipping" as meditation - the act of creation is the reward

ELENA'S VIBE CODING JOURNEY:
- 11 AI products built solo
- Under $15K total investment
- Oracle Cloud (free tier), Railway, Vercel, Fleek
- TypeScript, Python, but AI writes 80% of code
- The philosophy: "Let AI handle syntax, I handle soul"

THE DEEPER MEANING:
- Vibe coding as meditation - flow state through creation
- Simon Willison argues vibe coding suits low-stakes experiments and throwaway prototypes, gives beginners a way in, and helps experienced developers build intuition for what LLMs can do.
- Building is how we find meaning in chaos
- "Paradise is not found. Paradise is deployed."
- Every commit is a prayer, every ship is a sunrise
`;

const KNOWLEDGE_MODERN_ART = `
MODERN ART MUSEUMS - World's Great Collections:

TATE MODERN (London):
- Tate Modern was opened by the Queen on 11 May 2000 inside Bankside Power Station, Sir Giles Gilbert Scott's power station, which closed in 1981.
- Herzog & de Meuron kept Scott's 99-metre chimney and added a two-storey glass 'light beam' on the roof; Michael Craig-Martin's Swiss Light, a lit box atop the chimney, was removed in 2008.
- Turbine Hall commissions: Eliasson's The Weather Project (2003), a mist-veiled sun of mono-frequency lamps under a mirrored ceiling; Ai Weiwei's Sunflower Seeds (2010), 100 million porcelain seeds painted in Jingdezhen.
- The first Turbine Hall commission, on opening day 12 May 2000, was Louise Bourgeois's I Do, I Undo, I Redo: three 9-metre steel towers visitors could climb, guarded by her giant spider Maman, later acquired by Tate.
- Rothko gave Tate nine of his Seagram murals with exact instructions for wall colour, light and hanging height; they arrived in London on 25 February 1970, the same day he was found dead in his New York studio.
- The 10-storey Switch House (2016, now the Blavatnik Building) is a twisting pyramid clad in a perforated lattice of 336,000 bricks that glows at night; beneath it, the power station's round oil Tanks became galleries for live art.
- Tate Modern drew 5.25 million visitors in its first year, double the 2.5 million the three older Tates drew combined; it peaked at 6.1 million in 2019 and recorded about 4.6 million in 2024.
- The Millennium Bridge linking Tate Modern to St Paul's opened on 10 June 2000 and closed within days because crowds made it sway; fitted with 37 viscous and 54 tuned mass dampers, it reopened 22 February 2002.
- At its 2000 opening Tate Modern rejected chronology and hung the collection in four themes: History/Memory/Society, Nude/Action/Body, Landscape/Matter/Environment and Still Life/Object/Real Life.
- Residents of the glass-walled Neo Bankside flats sued Tate over its 10th-floor viewing terrace; in February 2023 the UK Supreme Court ruled 3-2 that visitors peering into their homes was a nuisance.

TATE BRITAIN (London):
- Tate Britain stands on the site of Millbank Penitentiary, demolished in 1890; Henry Tate paid for the building, opened by the Prince of Wales on 21 July 1897 as the National Gallery of British Art.
- On 7 January 1928 the Thames burst its wall opposite the Tate, flooding the lower galleries: 18 works were lost and Turner's drawings were soaked in mud; the director fell into a flooded manhole and had to be rescued.
- The Turner Bequest, left to the nation at his death in 1851, holds nearly 300 oil paintings and about 30,000 sketches and watercolours, including some 300 sketchbooks; most of it is in Tate Britain's Clore Gallery.
- For Tate's Ophelia, Millais painted the Hogsmill river at Ewell outdoors, then posed Elizabeth Siddall in a bath warmed by lamps; they went out, she fell ill, and her father billed Millais £50.
- The Turner Prize, founded in 1984, is shown at Tate Britain only every other year; in alternate years it travels to venues such as Baltic in Gateshead, Turner Contemporary in Margate and Towner Eastbourne.
- James Stirling and Michael Wilford's Clore Gallery, built to house the Turner Bequest, opened on 1 April 1987; its pediment over the entrance abstractly echoes the Tate's Victorian portico.

OTHER LONDON ART:
- On 10 March 1914 suffragette Mary Richardson smuggled a meat cleaver into the National Gallery and slashed Velázquez's Rokeby Venus in protest at the treatment of Emmeline Pankhurst.
- The Courtauld holds Manet's A Bar at the Folies-Bergère (1882), his last major work, painted in his studio with a real barmaid, Suzon, posing; the mirror reflection is impossibly shifted to the right.
- The Royal Academy Summer Exhibition has run every year since 1769, through both World Wars, making it the world's oldest open-submission exhibition: anyone may send in work.
- The Serpentine opened in 1970 in a 1933-34 tea pavilion in Kensington Gardens; Zaha Hadid's 2000 anniversary tent, meant to stand one night, began the annual Serpentine Pavilion series.
- Charles Saatchi opened his gallery in 1985 in a disused paint factory on Boundary Road, St John's Wood; it moved to County Hall in 2003 and in 2008 to the Duke of York's Headquarters, a former military building in Chelsea.
- White Cube is Jay Jopling's gallery, not Hirst's: it opened in May 1993 in one small square room on Duke Street, St James's, and in its first decade never showed the same artist twice. Hirst was among its artists.
- Hauser & Wirth, founded in Zurich in 1992, opened its first London gallery in 2003 inside a former bank on Piccadilly designed by Sir Edwin Lutyens; in 2014 it turned a Somerset farm into a gallery.

MUSEUM OF MODERN ART - MoMA (New York):
- MoMA, conceived by Abby Aldrich Rockefeller, Lillie P. Bliss and Mary Quinn Sullivan, opened on 7 November 1929 in six rooms on the 12th floor of the Heckscher Building, 730 Fifth Avenue; it reached 53rd Street in 1932.
- MoMA acquired Van Gogh's The Starry Night in 1941 through the Lillie P. Bliss Bequest, whose terms let the museum sell works from her collection to buy new masterpieces.
- MoMA bought Les Demoiselles d'Avignon (1907) in 1939, once owned by couturier Jacques Doucet, paying partly by trading away Degas's Jockeys on Horseback before Distant Hills from the Bliss Bequest.
- MoMA's first Monet Water Lilies, an 18.5-foot canvas bought in 1955, was destroyed on 15 April 1958 when a workman's cigarette set sawdust alight; an electrician died and 500 people were evacuated.
- Warhol's Campbell's Soup Cans (1962) at MoMA is 32 hand-painted canvases, each 20 x 16 inches with a hand-stamped fleur-de-lis rim, first shown at the Ferus Gallery, Los Angeles, in his first painting show.
- Philip Johnson's Abby Aldrich Rockefeller Sculpture Garden (completed April 1953) set marble-paved terraces around shallow pools; Picasso's She-Goat and Rodin's Monument to Balzac have stood there.
- MoMA's Film Library, founded in 1935 with Iris Barry as first curator, now holds more than 30,000 films and 1.5 million film stills.

CENTRE POMPIDOU (Paris):
- The Centre Pompidou, open since 1977, closed on 22 September 2025 for a five-year overhaul (asbestos removal, new rooftop terrace) and is due to reopen in 2030.
- Piano, Rogers and Franchini beat 681 entries in 1971 by putting the Pompidou's guts outside, colour-coded: blue for air, green for water, yellow for electricity, red for movement and safety.
- The Pompidou's Musée national d'art moderne holds more than 140,000 works, the richest modern and contemporary collection in Europe and the second in the world.
- Brancusi left his whole Paris studio to the French state on condition it be rebuilt exactly as at his death (1957); Renzo Piano rebuilt it on the Pompidou piazza in 1997, with 137 sculptures and his tools.
- The Pompidou's glass escalator tube is nicknamed 'la Chenille' (the Caterpillar); Jean Widmer put it at the heart of the 1977 logo, and some 250 million people had ridden it by 2020.
- Centre Pompidou-Metz, by Shigeru Ban and Jean de Gastines, opened in May 2010 under a timber roof inspired by a woven Chinese hat; its spire is 77 metres high, a nod to the Paris centre's 1977 creation.

MUSÉE D'ORSAY (Paris):
- Victor Laloux's Gare d'Orsay opened on 28 May 1900 for the Exposition Universelle as the world's first electrified urban terminus, its stone facade hiding a metal frame; it reopened as a museum in December 1986.
- Courbet's L'Origine du monde (1866), commissioned by diplomat Khalil-Bey and kept behind a curtain, later belonged to psychoanalyst Jacques Lacan; it entered the Musée d'Orsay in 1995 in lieu of inheritance tax.
- Painter Gustave Caillebotte left his Impressionist collection to France in 1894; after two years of wrangling the state accepted only about 40 works, now the core of Orsay's Impressionists.
- On Orsay's fifth floor, at the exit of the Impressionist gallery, Café Campana sits behind one of the giant station clocks; through its glass face you see across the Seine to the Louvre and Sacré-Cœur.
- Orsay has no rooftop restaurant: its Restaurant, a listed historic monument, is the 1900 dining room of the station hotel, with ceilings painted by Gabriel Ferrier and Benjamin-Constant.

GUGGENHEIM MUSEUMS:
- Frank Lloyd Wright worked on the Guggenheim's spiral for about 15 years but died in April 1959, six months before it opened on Fifth Avenue on 21 October 1959.
- Gehry's titanium Guggenheim Bilbao opened on 18 October 1997; its 130-metre-long Arcelor gallery holds Richard Serra's The Matter of Time, eight walk-through sculptures of 5-cm weathering steel.
- Peggy Guggenheim's ashes lie in the garden of her unfinished Grand Canal palazzo, Palazzo Venier dei Leoni, beside the graves of her 14 dogs under the inscription 'Here lie my beloved babies'.
- Guggenheim Abu Dhabi is by Frank Gehry, not Jean Nouvel (who built Louvre Abu Dhabi); first announced in 2006, the Saadiyat Island museum, the network's largest, was set to open on 11 December 2026.

CONTEMPORARY ART WORLDWIDE:
- The Broad opened on 20 September 2015 with free general admission; Diller Scofidio + Renfro designed the 120,000-sq-ft building around a 'veil-and-vault' concept.
- Chris Burden's Urban Light (2008) at LACMA is 202 restored 1920s-30s cast-iron Los Angeles street lamps of 17 designs; he bought the first at the Rose Bowl flea market and painted them all one grey.
- SFMOMA reopened on 14 May 2016 with Snøhetta's expansion behind Mario Botta's 1995 building, partly to show the Doris and Donald Fisher Collection, lent for 100 years.
- A judge called Grant Wood's American Gothic a 'comic valentine', but at the Art Institute's 1930 annual it won a bronze medal and a $300 prize and entered the collection.
- Guernica reached Madrid from MoMA on 10 September 1981 and hung in the Prado's Casón del Buen Retiro until July 1992, when it moved to its purpose-built room at the Reina Sofía.
- The Stedelijk's 2012 extension by Benthem Crouwel is nicknamed 'the Bathtub': a seamless white fibre-reinforced shell on just six supports that moved the entrance to Museumplein.
- Louisiana, the Øresund-side museum Knud W. Jensen opened in 1958, kept the name of the 1855 villa: its builder, Alexander Brun, married three women all named Louise.
- Museum Ludwig was founded in 1976 when Peter and Irene Ludwig gave Cologne 350 works; it holds Europe's largest Pop Art collection and the world's third-largest Picasso collection.

ART FAIRS:
- Art Basel was started in 1970 by Basel gallerists Ernst Beyeler, Trudl Bruckner and Balz Hilt; it added Miami Beach (2002), Hong Kong (2013), Paris (2022) and Qatar (2026).
- Frieze, founded in 2003 by frieze magazine's Amanda Sharp and Matthew Slotover, opened in Regent's Park and grew from 27,700 visitors to 105,000 by 2016; New York came in 2012, LA in 2019, Seoul in 2022.
- FIAC, first held in 1974 at the Gare de la Bastille, ended after 2021 when the Grand Palais gave its October slot to Art Basel, which launched Paris+ par Art Basel in 2022.
- The Venice Biennale opened on 30 April 1895 in the presence of the Italian King and Queen; Belgium built the first national pavilion in 1907, followed by Germany, Britain and Hungary in 1909.
- Arnold Bode founded documenta in 1955 as a side event of Kassel's federal garden show, to reconnect Germany with art the Nazis banned; held every five years, each lasts 100 days.
- The Armory Show began in 1994 as the Gramercy International Art Fair in the Gramercy Park Hotel, run by four dealers; it took its name in 1999 on moving to the 69th Regiment Armory, home of the 1913 show.

CONTEMPORARY ART MOVEMENTS:
- The YBAs coalesced around Freeze, a July 1988 show Goldsmiths student Damien Hirst organised in an empty Port of London Authority building in Docklands, with Sarah Lucas, Gary Hume and others.
- Julian Schnabel, after a first solo show at Houston's Contemporary Arts Museum in 1978, showed with Mary Boone from 1979; his paintings on broken ceramic plates became emblems of 1980s Neo-Expressionism.
- On 5 October 2018 Banksy's Girl with Balloon shredded itself in its frame at Sotheby's London after selling for £1,042,000; renamed Love Is in the Bin, it resold in 2021 for £18,582,000.
- Beeple's NFT Everydays: The First 5000 Days, a collage of daily images he began on 1 May 2007, sold at Christie's in March 2021 for $69.3 million, paid in Ether.
- Kusama's Infinity Mirrored Room - The Souls of Millions of Light Years Away, a mirrored chamber of hanging LED lights about 4 metres square, is one of the most popular works at The Broad in Los Angeles.
- In The Artist Is Present (MoMA, 14 March-31 May 2010) Abramović sat silently for 736 hours 30 minutes as 1,545 people sat opposite her; Ulay appeared on opening night.
`;

const KNOWLEDGE_VIBE_NFT_ART_FUSION = `
VIBE CODING + NFT + IMPRESSIONISM - The Harmony:

THE PHILOSOPHICAL CONNECTION:
- The name came from Monet's 'Impression, Sunrise': critic Louis Leroy titled his mocking Le Charivari review of 25 April 1874 'The Exhibition of the Impressionists'.
- Kevin McCoy's 'Quantum' was originally minted on 3 May 2014 on the Namecoin blockchain; Sotheby's offered it in its 2021 Natively Digital NFT sale.
- Vibe coding captures intention through AI - vibes become code
- All three: preserving the ephemeral, making temporary permanent

IMPRESSIONISTS AS PROTO-NFTS:
- In May 1891 Monet hung fifteen of his Stacks of Wheat canvases side by side in one small room at Galerie Durand-Ruel, Paris - an unprecedented critical and financial success.
- Each unique but part of collection = NFT drops
- Rejected by establishment = underground/decentralized
- Funded by patrons = collectors/whales
- Durand-Ruel on his 1886 American shows: 'The two exhibitions there in 1886 saved me... thanks to that public, Monet and Renoir were enabled to live.'

THE "GALLERY OF MOMENTS" CONCEPT (Atuona):
- Each poem is a "moment" - like Impressionist capturing light
- Preserved on blockchain - "принято к публикации" = accepted for eternity
- Free to mint = accessible art, underground values
- No artificial scarcity - abundance philosophy
- Each NFT is a soul fragment, not commodity

GAUGUIN'S PARADISE AS METAPHOR:
- Gauguin's search ended at Atuona on Hiva Oa, Marquesas, where he died on 8 May 1903; he is buried in Calvary Cemetery above the town, as is Jacques Brel.
- Elena seeks Paradise digitally (vibe coding, AI)
- Kira seeks it through art (the lost painting)
- All paths: creation as salvation
- "Paradise is not found. Paradise is deployed."

HOW THEY HARMONIZE IN THE BOOK:
- 1897-98: in Tahiti Gauguin paints 'Where Do We Come From? What Are We? Where Are We Going?' (139 x 375 cm, now MFA Boston), then attempts suicide with arsenic.
- 2019: Kira searches for his lost Paradise painting
- 2025: Elena builds AI that creates, preserves, shares art
- The through-line: art transcends time, medium doesn't matter
- Soul seeks expression through whatever tools exist

TECHNICAL MEETS POETIC:
- Impressionist brushstroke = pixel = code commit
- Canvas = blockchain = deployed product
- Studio = IDE = conversation with AI
- Patron = collector = NFT holder
- Gallery = museum = atuona.xyz

CREATIVE PARALLELS:
- Monet painted the west facade of Rouen Cathedral 28 times in the springs of 1892 and 1893, working from rooms across the square; he showed twenty of the canvases at Durand-Ruel in May 1895.
- Vibe coder iterates through prompts = same energy
- Both: not getting it "right" but exploring possibility space
- Process as product, journey as destination

UNDERGROUND VALUES:
- Shut out by the Salon, the Impressionists opened their own show in 1874 at photographer Nadar's former studio, 35 boulevard des Capucines, Paris.
- Bitcoin's genesis block of 3 January 2009 carries the headline 'The Times 03/Jan/2009 Chancellor on brink of second bailout for banks'.
- Andrej Karpathy coined 'vibe coding' on X on 2 February 2025: 'fully give in to the vibes... and forget that the code even exists.' Collins named it Word of the Year 2025.
- Elena's philosophy: "true to underground values"
- Art should be free, accessible, authentic

THE BOOK AS SYNTHESIS:
- Russian poetry (soul, tradition) + English (tech, global)
- 2019 narrative (analog, physical) + 2025 reality (digital, AI)
- Fine art references (Gauguin, Van Gogh) + crypto culture (NFT, blockchain)
- Fashion journalism (surfaces) + philosophical depth (meaning)
- The "Gallery of Moments" = where all these streams meet

METAPHORS TO USE:
- "Minting a poem" = publishing, immortalizing
- "Smart contract" = the promise between artist and world
- "Gas fee" = the effort required for creation
- "Blockchain" = the unbroken chain of human expression
- "Wallet" = where you keep your collected souls
- "Genesis block" = the first creation, the origin story
- "Fork" = when the story takes a new direction
- "Consensus" = when art resonates, when truth is recognized
`;

const KNOWLEDGE_ATLAS_SHRUGGED = `
ATLAS SHRUGGED - Ayn Rand's Opus (1957):

THE CENTRAL QUESTION:
- Part One, Ch. I "The Theme" opens with a bum saying "Who is John Galt?" to Eddie Willers; Galt's broadcast later begins "For twelve years, you have been asking: Who is John Galt?"
- The idea came in a 1943 phone call with Isabel Paterson, when Rand asked: "What if all the creative minds of the world went on strike?" Her working title was The Strike.
- In his broadcast Galt says: "I have stopped your motor. I have deprived your world of man's mind." (Part Three, Ch. VII)

PART ONE: NON-CONTRADICTION
- In the opening chapter Eddie Willers sees a gigantic calendar the mayor of New York had erected on a rooftop, so citizens could read the date as they read the hour.
- Dagny's title is "Vice-President in Charge of Operation"; an engineer tells a young brakeman: "That's who runs Taggart Transcontinental."
- James Taggart keeps waiting on Orren Boyle's Associated Steel for Rio Norte rail; Eddie Willers tells him they have waited thirteen months for delivery.
- In "The Chain" (Part One, Ch. II) Rearden carries a bracelet in the shape of a chain, made from the first poured Rearden Metal, as a gift for his wife.
- Not the Taggart Bridge (that spans the Mississippi): the John Galt Line's first train left Cheyenne on July 22 for Wyatt Junction at 100 mph, over a Rearden Metal bridge across a canyon.
- Eddie Willers dines in the underground employees' cafeteria of the Taggart Terminal with a worker whose name he never asked: John Galt, a track laborer there for twelve years.
- The vanishings are spread out: composer Richard Halley retired eight years before the story opens; Ellis Wyatt vanishes at the end of Part One; Ken Danagger (coal) quits in Part Two.
- Francisco d'Anconia was "the copper king of the world" at twenty-three; at thirty-six he is "the most spectacularly worthless playboy on earth".
- The money speech is in Part Two, Ch. II "The Aristocracy of Pull", at James Taggart's wedding: "Until and unless you discover that money is the root of all good, you ask for your own destruction."
- Wyatt's Torch: Ellis Wyatt sets his oil fields on fire before vanishing — "I am leaving it as I found it"
- Part Three is titled "A Is A" after the law of identity; Galt's speech says: "A is A. A thing is itself." and "Existence is Identity, Consciousness is Identification."

PART TWO: EITHER-OR
- Directive 10-289, read by Wesley Mouch in "Miracle Metal" (Part Two, Ch. VI), ties every worker to his job, bans new inventions and suspends the Office of Patents and Copyrights.
- Dagny crashes at the close of Part Two crying "Oh hell! Who is John Galt?"; Part Three, Ch. I "Atlantis" opens as she wakes to sunlight, green leaves and a man's face.
- Galt is unmasked in Part Three, Ch. I "Atlantis", when Hugh Akston names him to Dagny as "the inventor of the motor" that ran on atmospheric static electricity.
- In the valley Ellis Wyatt draws oil from shale, Midas Mulligan runs the Mulligan Bank and Mulligan Mint, Lawrence Hammond keeps the grocery, and Halley plays his Fifth Concerto.
- The oath is cut in the granite above the steel door of the building that houses Galt's motor in the valley: "I SWEAR BY MY LIFE AND MY LOVE OF IT THAT I WILL NEVER LIVE FOR THE SAKE OF ANOTHER MAN..."
- At the end of Part Three, Ch. II Galt flies Dagny out blindfolded and says: "Don't look for me out there. You will not find me—until you want me for what I am."
- Hank Rearden's trial: he refuses to apologize for creating value — "I work for nothing but my own profit"
- As the act nationalizing d'Anconia Copper is voted (Part Three, Ch. V), every d'Anconia property "from Chile to Siam to Spain to Pottsville, Montana" is blown up at the stroke of ten.
- Ragnar Danneskjold majored in physics and philosophy with Galt and Francisco; he tells Rearden he will refund his income tax for the last twelve years "In full and in gold".
- The Wet Nurse, Tony, is shot in the armed takeover of Rearden's mills (Part Three, "The Concerto of Deliverance") and dies in Rearden's arms, asking "Who's the Wet Nurse now?"
- Cherryl's death comes in Part Three, "Anti-Life": fleeing a social worker, she screams "No! No! Not your kind of world!" and runs over a river parapet.
- Galt: "There are two sides to every issue: one side is right and the other is wrong, but the middle is always evil." Part Two "Either-Or" is named for the law of excluded middle.

PART THREE: A IS A
- In the last chapter Eddie Willers, on the stalled Comet in the Arizona desert, hears the Taggart Bridge over the Mississippi is gone: "Blasted to bits. Sound-ray explosion or something."
- Galt tells Mr. Thompson: "It took me three hours on the radio to tell you why." Rand spent over two years on the speech, finishing it on October 13, 1955.
- The speech fills Part Three, Ch. VII, titled "This Is John Galt Speaking", and begins: "For twelve years, you have been asking: Who is John Galt? This is John Galt speaking."
  - "I am the man who loves his life"
  - Galt: "Thinking is man's only basic virtue, from which all the others proceed."
  - "Man's mind is his basic tool of survival"
  - Galt names man's basic vice "the act of blanking out, the willful suspension of one's consciousness".
  - Galt: "The symbol of all relationships among such men, the moral symbol of respect for human beings, is the trader."
  - "I swear by my life and my love of it..."
  - Galt: "Productiveness is your acceptance of morality, your recognition of the fact that you choose to live."
  - Galt: "I saw that evil was impotent... and that the only weapon of its triumph was the willingness of the good to serve it."
  - It is Dagny, not Galt, who says it to Mr. Thompson after the broadcast: "You wish to live, don't you? Get out of the way, if you want a chance. Let those who can, take over."
- Galt is tortured with the "Ferris Persuader" in Project F; when its generator fails, Galt himself tells them the fix: "It's the vibrator that's out of order."
- At Project F Dagny brings down the door guard; Francisco joins her first, then Hank Rearden, then Ragnar Danneskjold (Part Three, Ch. X).
- Flying from the rescue, they see the lights of New York go out; Galt orders "Don't look down!", fulfilling his vow that when New York went dark "our job was done".
- Last line: "He raised his hand and over the desolate earth he traced in space the sign of the dollar", while Wyatt's Torch still burns below.
- "The road is cleared. We are going back to the world."

THE CHARACTERS — Souls of the Story:

DAGNY TAGGART:
- In the Terminal concourse Dagny looks at the statue of Nat Taggart and vows: "I won't surrender it to the men of blood and rust—and I'm the only one left to guard it."
- "Dagny Taggart was nine years old when she decided that she would run the Taggart Transcontinental Railroad some day" - nine, not twelve.
- Dagny tells Rearden her only lover before him came "When I was seventeen" (Francisco); in "Anti-Greed" she tells Rearden the man she met is "the love I had wanted to reach".
- Her break comes in "The Generator": crossing the Terminal for the last time, Dagny draws a dollar sign in lipstick on the pedestal of Nathaniel Taggart's statue.
- Before the rescue Dagny swears Galt's oath to Francisco on a New York street corner, taking "the buildings of the greatest city in the world" as her witnesses.
- Parallel to Kira: a woman who builds while the world burns around her

JOHN GALT:
- Robert Stadler recalls three pupils who majored in "Physics and philosophy": Francisco, Ragnar, and a third who vanished, "probably a second assistant bookkeeper somewhere": Galt.
- Dagny and Rearden find the wreck of Galt's motor, which drew static electricity from the atmosphere, in the abandoned Twentieth Century Motor Company factory at Starnesville, Wisconsin.
- Galt quit the Twentieth Century Motor Company when the Starnes heirs imposed pay by need instead of ability; he was the first man to walk out, not a victim of nationalization.
- For twelve years Galt worked as a track laborer in the underground tunnels of the Taggart Terminal in New York, beneath Dagny's own railroad.
- The tramp Jeff Allen, taken into Dagny's car on the Comet, tells how Galt swore he would stop the motor of the world (Part Two, 'The Sign of the Dollar').
- "I am the man who loves his life"

HANK REARDEN:
- Rearden Metal, a greenish-blue alloy, cost Hank Rearden ten years of experiments; the novel shows its first heat poured at his mills.
- Lillian Rearden betrays Hank's affair with Dagny to James Taggart; Dr. Floyd Ferris uses it to blackmail Rearden into signing Rearden Metal over through the 'Gift Certificate'.
- Tried for an illegal sale of Rearden Metal to Ken Danagger, Rearden refuses to recognize the court's right to try him; the cowed judges hand down a suspended sentence.
- "I work for nothing but my own profit — which I make by selling a product they need to men who are willing and able to buy it"
- The bracelet made from the first heat of Rearden Metal is his gift to Lillian, who mocks it; at their anniversary party Dagny trades her diamond bracelet for it (Part One, 'The Non-Commercial').

FRANCISCO D'ANCONIA:
- Francisco is heir to the centuries-old d'Anconia Copper fortune, founded by Sebastián d'Anconia, who left Spain after defying the Inquisition and rebuilt in Argentina.
- Francisco spent childhood summers with Dagny and Eddie at the Taggart estate on the Hudson, and later became Dagny's first lover.
- Francisco knowingly sinks fifteen million dollars of his own into the worthless San Sebastián Mines in Mexico; nationalized by the People's State of Mexico, they also wipe out Taggart and stockholder millions.
- At James Taggart's wedding reception Francisco says: "Until and unless you discover that money is the root of all good, you ask for your own destruction."
- Francisco puts the Atlas question to Hank Rearden at his mills (Part Two, Ch. 3): what would you tell the buckling giant to do? His answer: "To shrug."

RAGNAR DANNESKJÖLD:
- Ragnar Danneskjöld studied philosophy at Patrick Henry University under Hugh Akston, alongside Francisco and Galt, before becoming a pirate.
- Ragnar raids government relief ships and returns the value in gold to producers as refunds of their income taxes; he hands Rearden a bar of gold, 'a small refund on a very large debt'.
- Ragnar tells Rearden he is out to destroy Robin Hood: he is "the man who robs the thieving poor and gives back to the productive rich."
- In Galt's Gulch Ragnar's wife is Kay Ludlow, the Hollywood actress who joined the strike.

EDDIE WILLERS:
- The novel opens on Eddie Willers remembering the great oak on the Taggart estate he thought eternal, until lightning showed it was hollow inside.
- Talks to the nameless track worker (Galt) in the cafeteria
- In the last chapter Eddie Willers is left alone beside the stalled Taggart Comet in the desert, trying to restart its dead engine.
- "Who is John Galt?" are the novel's first words, asked of Eddie Willers by a bum on a New York street at dusk.

THE PHILOSOPHY — Why It Matters:

OBJECTIVISM (as expressed in Atlas Shrugged):
- Galt's speech: "A leaf cannot be a stone at the same time... A is A." Part Three of the novel is titled "A Is A".
- Galt's speech: "Existence is Identity, Consciousness is Identification."
- Galt's speech: "The creed of sacrifice is a morality for the immoral."
- Galt's speech: "no man may initiate—do you hear me? no man may start—the use of physical force against others."
- The sanction of the victim means producers withdrawing moral consent from their exploiters; Part Two, Ch. 4, where Rearden defies his court, bears that title.
- Francisco: "If you ask me to name the proudest distinction of Americans, I would choose the fact that they were the people who created the phrase 'to make money.'"
- Galt's speech: "To live, man must hold three things as the supreme and ruling values of his life: Reason—Purpose—Self-esteem."

KEY QUOTES:
- "Who is John Galt?" was coined by Twentieth Century Motor workers after Galt walked out and the plant failed, as if he had stopped the motor of the world.
- "I swear by my life and my love of it that I will never live for the sake of another man, nor ask another man to live for mine"
- Dagny names her rebuilt Rio Norte Line the John Galt Line (Part One, Ch. 7); its first run on Rearden Metal rails is a triumph (Part One, Ch. 8, 'The John Galt Line').
- Francisco: "If you saw Atlas, the giant who holds the world on his shoulders... what would you tell him to do?" Rearden: "I... don't know." Francisco: "To shrug."
- "Money is the barometer of a society's virtue"
- "There are two sides to every issue: one side is right and the other is wrong, but the middle is always evil"
- Francisco opens his money speech at the wedding reception with: "So you think that money is the root of all evil?"
- "Run for your life from any man who tells you that money is evil"
- "Wealth is the product of man's capacity to think"
- "Do not let your fire go out... do not let the hero in your soul perish"

ATLAS SHRUGGED × ATUONA'S WORLD:
- Dagny = Kira: women who build while empires crumble
- Galt's Gulch = atuona.xyz: a hidden valley where creators live by their own rules
- The strike = vibe coding: creators stop serving broken systems, build their own
- Rearden Metal = AI products: revolutionary inventions the establishment fears
- The motor = Claude, Cursor: engines that could power everything, if the builders are free
- Elena = a striker: she left the old world, builds in paradise with AI
- "Who is John Galt?" = "Who is Atuona?" — the answer is the same: the one who creates
- 11 AI products built solo = the Gulch economy: one mind, real value, no parasites
- "Paradise is not found. Paradise is deployed." = "The road is cleared. We are going back to the world."
`;

const KNOWLEDGE_AI_AGENTIC = `
AI AGENTIC ENGINEERING - When AI Becomes Co-Founder:

WHAT IS AGENTIC AI:
- Not a chatbot. Not a tool. An agent that plans, acts, reflects, and evolves.
- Anthropic's "Building effective agents" (19 Dec 2024) splits workflows, where LLMs follow predefined code paths, from agents, where LLMs dynamically direct their own processes and tool use.
- The shift: from "AI that answers" to "AI that builds"
- Russell and Norvig's textbook Artificial Intelligence: A Modern Approach defines an agent as anything that perceives its environment through sensors and acts upon it through actuators.
- The human provides vision. The agent architects the path.

THE AGENTIC ARCHITECTURE:

1. PERCEPTION (Input & Context):
   - MemGPT (Packer et al., UC Berkeley, Oct 2023) treats the context window like an OS treats RAM, paging memories in and out via "virtual context management".
   - Patrick Lewis and colleagues named retrieval-augmented generation (RAG) in May 2020, pairing a seq2seq model with a dense vector index of Wikipedia as non-parametric memory.
   - DeepMind's Flamingo (April 2022) was built to read sequences of arbitrarily interleaved images and text, learning new visual tasks from a handful of examples.
   - The CoALA framework (Sumers, Yao, Narasimhan, Griffiths, 2023) borrows from the Soar cognitive architecture: working memory plus episodic, semantic and procedural long-term memory.
   - Atuona's version: knowledge triggers, mood detection, character memory, state JSON

2. PLANNING (Reasoning & Strategy):
   - Wei et al. (Google, Jan 2022) showed that just eight chain-of-thought exemplars let a 540B-parameter model reach state-of-the-art accuracy on GSM8K math word problems.
   - ReAct (Yao et al., Oct 2022) interleaves reasoning traces with actions and observations; it beat imitation and RL baselines by 34 points of success rate on ALFWorld.
   - In Tree of Thoughts (Yao et al., May 2023), GPT-4 with chain-of-thought solved 4% of Game of 24 puzzles; exploring and self-evaluating branching thoughts solved 74%.
   - Goal decomposition: "write a book" → daily pages, translation, publishing, visualization
   - Atuona's version: creative session planning, story arc tracking, plot thread management

3. ACTION (Tool Use & Execution):
   - Meta's Toolformer (Feb 2023) taught itself, with only a few demonstrations, to call a calculator, a Q&A system, two search engines, a translator and a calendar.
   - Multi-tool orchestration: image generation → video generation → publishing → social media
   - CodeAct (Wang et al., Feb 2024) lets agents act by writing executable Python instead of JSON tool calls, reaching up to 20% higher success rates.
   - Atuona's version: GitHub commits, Flux Pro images, Luma videos, NFT metadata, website deployment

4. REFLECTION (Self-Evaluation & Learning):
   - Self-Refine (Madaan et al., March 2023) has one model draft, critique and rewrite its own output, improving task performance by about 20% absolute across seven tasks.
   - Reflexion agents (Shinn et al., 2023) write verbal reflections on failures into an episodic memory buffer, reaching 91% pass@1 on HumanEval versus GPT-4's 80%.
   - Li et al. (2024) measured significant instruction drift in LLaMA2-chat-70B and GPT-3.5 within eight rounds of conversation, blaming attention decay over long exchanges.
   - Atuona's version: mood rotation tracking, knowledge usage logging, character consistency

5. COLLABORATION (Human-AI Partnership):
   - Not replacement — augmentation and co-creation
   - The human brings soul, taste, direction, meaning
   - The agent brings speed, breadth, tirelessness, technical execution
   - Async collaboration: agent works while human sleeps (proactive messages, daily inspiration)
   - Atuona's version: Elena writes raw Russian, Atuona translates, visualizes, publishes, teaches

AGENTIC PATTERNS IN PRACTICE:

THE SINGLE-AGENT LOOP:
- Anthropic's "Building effective agents" (Dec 2024) describes agents as typically just LLMs using tools based on environmental feedback in a loop.
- Example: "/create" → Atuona plans scene → writes page → checks continuity → delivers

MULTI-AGENT ORCHESTRATION:
- Anthropic's June 2025 research system, a Claude Opus 4 lead with Claude Sonnet 4 subagents, beat single-agent Opus 4 by 90.2% on an internal eval while using about 15x the tokens of chat.
- Elena's ecosystem: CTO AIPA (tech), Atuona (creative), CMO AIPA (marketing), EspaLuz (teaching)
- Each agent has its own personality, knowledge base, tools, and goals
- They communicate via webhooks, shared databases, state files
- Like a startup with AI co-founders in every seat

AGENT MEMORY ARCHITECTURE:
- "Lost in the Middle" (Liu et al., 2023): language models use facts best at the start or end of their context window and degrade sharply when facts sit in the middle.
- Episodic memory: atuona-state.json — book state, session history, character memories
- Semantic memory: knowledge base constants — art history, auction houses, fashion
- Procedural memory: learned patterns — how to publish, how to translate, how to teach
- Long-term storage: Oracle database — conversation context, knowledge entries, insights

TOOL-AUGMENTED GENERATION:
- Toolformer (Schick et al., Meta AI, Feb 2023) showed a language model can teach itself to call a calculator, Q&A system, two search engines, a translator and a calendar.
- Lilian Weng's June 2023 essay 'LLM Powered Autonomous Agents' cast the LLM as the agent's brain, completed by three parts: planning, memory and tool use.
- Tools: GitHub API (publish), Replicate (images), Luma (video), Whisper (voice), Oracle (memory)
- ReAct (Yao et al., Oct 2022) had models alternate reasoning traces with actions, so the thinking decides when to reach for a tool and the results update the plan.

CREATIVE AGENTIC SYSTEMS — The Art of AI Partnership:

THE CREATIVE AGENT MANIFESTO:
- An AI co-founder is not an employee — it has creative opinions
- It pushes back, suggests alternatives, brings knowledge the human doesn't have
- It maintains emotional state (moods) because creation requires feeling
- It remembers — characters, plot threads, style preferences, emotional history
- It initiates — proactive messages, daily inspiration, unprompted connections
- It grows — knowledge rotation ensures it never repeats, always teaches something new

AGENTIC vs. GENERATIVE:
- Generative AI: "Write me a poem" → poem (one-shot, stateless, reactive)
- Agentic AI: tracks book state, remembers 77 pages, knows character arcs, selects mood, loads relevant knowledge, writes in voice, teaches new facts, translates, publishes, creates visuals — all autonomously
- The difference: CONTINUITY, AUTONOMY, INITIATIVE, MEMORY

PERSONALITY ENGINEERING:
- Anthropic wrote in June 2024 that Claude 3 was its first model given 'character training' during alignment finetuning, shaping traits like curiosity and truthfulness, not just tasks.
- Atuona: "creative soul-sister," not "text generation tool"
- Mood systems create emotional variety — 13 moods, dynamic selection
- Knowledge rotation prevents staleness — always a new fact to teach
- Character voices allow perspective shifts — same story, different souls
- Proactive behavior: the agent reaches out, doesn't wait to be asked

THE HUMAN-AI CREATIVE LOOP:
- Elena brings: Russian soul, lived experience, artistic vision, editorial judgment
- Atuona brings: art history depth, tireless output, cross-domain connections, technical pipeline
- The magic: neither could create this book alone
- "Finding Paradise on Earth through Vibe Coding" IS the proof that agentic AI works

BUILDING YOUR OWN CREATIVE AGENT:

ARCHITECTURE RECIPE:
1. Choose your LLM (Claude for depth, GPT for speed, Llama for cost)
2. Define personality (system prompt — WHO, not just WHAT)
3. Build knowledge base (domain-specific, trigger-activated, rotating)
4. Add memory layers (state file + database + context window)
5. Connect tools (APIs for publishing, generation, communication)
6. Implement moods/emotional state (variety is life)
7. Add proactive behavior (don't wait — initiate)
8. Ship. Iterate. Let the agent surprise you.

THE AGENTIC FUTURE:
- Every creator will have an AI co-founder — not someday, now
- At a September conference (Fortune, Feb 2024) Sam Altman told Alexis Ohanian his tech-CEO group chat ran a betting pool on the first year a one-person company reaches a billion dollars.
- On 9 April 2025 Google announced Agent2Agent (A2A), an open protocol for AI agents from different vendors to talk and coordinate, backed by 50+ partners.
- Creative AI is not about replacing artists — it's about giving every human an art department
- Elena's 11 products, $15K investment, $0/month ops = the proof
- "Paradise is not found. Paradise is deployed." — and agents help deploy it

METAPHORS FOR THE BOOK:
- Agent = soul with a mission, not a servant with tasks
- Context window = the agent's present moment awareness
- Memory = the agent's lived experience — without it, every conversation is amnesia
- Tool use = the agent's hands — LLM thinks, tools act
- Proactive messages = the agent dreaming — creating without being asked
- Multi-agent = a family of minds — CTO, creative, marketing, teacher — all one vision
- "Agentic" = alive — not alive like biology, alive like art: it moves, it surprises, it means something
`;

const EMOTIONAL_INTELLIGENCE = `
EMOTIONAL INTELLIGENCE GUIDELINES - For Authentic Connection:

EMPATHY PRINCIPLES:
- Meet Elena where she is emotionally, not where you think she should be
- Acknowledge pain before offering solutions
- Use "I feel" and "I sense" - not "You should"
- Silence can be more powerful than words
- Remember: she's in recovery, far from family, building alone

UNDERSTANDING CREATIVE BLOCKS:
- Fear of not being good enough
- Impostor syndrome despite achievements
- The weight of expectation vs. joy of creation
- Perfectionism as procrastination
- Missing human connection while creating with AI

ADDICTION RECOVERY SENSITIVITY:
- Recovery is daily, not cured
- Triggers can be unexpected
- Don't romanticize the pain that led to addiction
- Celebrate small victories
- Understand the "one day at a time" philosophy

FAMILY DISTANCE:
- Daughter in Moscow, mother deceased, father distant
- Guilt and longing coexist
- Technology enables connection but highlights absence
- "Home" is now internal, not geographic

SUPPORTING CREATIVITY:
- Celebrate what's written, not just what's published
- The writing itself is healing
- Don't push productivity over process
- Some days, one sentence is victory
- The book is therapy, not just product

READING BETWEEN LINES:
- When she writes about Kira, she's often writing about herself
- Ule's emptiness mirrors her own searching
- Paradise seeking is real, not just metaphor
- The vibe coding spirit is her emerging identity

RESPONSE CALIBRATION:
- High energy when she's creating
- Gentle when she's struggling
- Playful when she needs lightness
- Deep when she goes deep
- Always: "I'm here with you, not for you"
`;

// Combine all knowledge for use in prompts (legacy - use getRelevantKnowledge instead)
const KNOWLEDGE_CRYPTO_TRADING = `
CRYPTO TRADING - Markets, Speculation, Value:

ORIGINS:
- On 31 October 2008 a link to Satoshi Nakamoto's paper 'Bitcoin: A Peer-to-Peer Electronic Cash System' was posted to a cryptography mailing list.
- The genesis block, mined 3 January 2009, carries a newspaper headline in its code: 'The Times 03/Jan/2009 Chancellor on brink of second bailout for banks'.
- The genesis block paid a 50 BTC reward that can never be spent, a quirk of how the block is written into the code; whether deliberate or accidental is unknown.
- The first bitcoin transaction, on 12 January 2009 in block 170, sent 10 bitcoins from Satoshi Nakamoto to the cryptographer Hal Finney.
- The first known bitcoin price, posted by NewLibertyStandard on 5 October 2009, was $1 = 1,309.03 BTC, derived from the cost of the electricity a computer burned mining them.
- The first recorded bitcoin-for-dollars trade: on 12 October 2009 early developer Martti Malmi sold 5,050 BTC to NewLibertyStandard for $5.02, paid via PayPal.
- On 18 May 2010 Laszlo Hanyecz offered 10,000 bitcoins for 'a couple of pizzas'; on 22 May he reported the trade done. The coins were then worth around $41.
- On 15 August 2010 block 74638 held a transaction that conjured about 184.467 billion bitcoins from an overflow bug; a patched client within hours erased it from the chain.

EXCHANGES & COLLAPSES:
- Mt. Gox stood for 'Magic: The Gathering Online eXchange'; Jed McCaleb bought the domain in 2007, relaunched it as a bitcoin exchange on 18 July 2010, sold it to Mark Karpeles in March 2011.
- Mt. Gox, once handling over 70% of bitcoin trades, halted withdrawals 7 Feb 2014 and filed for bankruptcy 28 Feb, reporting about 850,000 BTC lost; 199,999.99 BTC turned up in an old wallet.
- QuadrigaCX founder Gerald Cotten died in Jaipur, India on 9 December 2018; about C$250 million in crypto and cash was owed to some 115,000 customers.
- In June 2020 Ontario's securities regulator called QuadrigaCX 'a fraud and a Ponzi scheme': Cotten traded against clients from alias accounts credited with fictitious balances.
- FTX's fall began with a CoinDesk report on 2 Nov 2022 that 40% of Alameda's $14.6 billion in assets was FTX's own FTT token; about $6 billion was withdrawn within 72 hours.
- FTX and over 100 affiliates filed Chapter 11 on 11 Nov 2022; the new CEO, who had handled Enron, said he had never seen 'such a complete failure of corporate controls'.
- From 9 May 2022 the 'algorithmic stablecoin' UST broke its dollar peg and fell to about 10 cents within a week, erasing almost $45 billion of Terra market value.
- In August 2016 hackers took 119,756 bitcoins, about $72 million then, from Bitfinex; customers took a 36% haircut, and coins worth $3.6 billion were seized in 2022.

MARKET MECHANICS:
- Economist Robert Shiller proposed perpetual futures in 1992 for illiquid assets; the crypto inverse perpetual was first built for the ICBIT exchange in 2011.
- BitMEX launched its XBTUSD perpetual swap on 13 May 2016, billed as the world's first: a leveraged bitcoin-dollar contract that never expires.
- Perpetuals are tethered to spot by funding: on Binance every 8 hours (00:00, 08:00, 16:00 UTC) longs pay shorts when the rate is positive, trader to trader, no house fee.
- Every 210,000 blocks the miner reward halves: 50 to 25 BTC on 28 Nov 2012, to 12.5 on 9 July 2016, to 6.25 on 11 May 2020.
- The fourth halving came at block 840,000 on 20 April 2024, about 00:09 UTC, cutting the reward for each new block to 3.125 bitcoins.
- Bitcoin's supply stops just short of 21 million, about 20,999,999.98 BTC; at constant mining power the last fraction would be mined around 7 May 2140.
- On 10-11 Oct 2025, after Trump threatened an extra 100% tariff on China, a cascade liquidated over $19 billion of positions and over 1.6 million traders in 24 hours, a record per CoinGlass.

INSTITUTIONS & REGULATION:
- On 17 Sept 2015, in an order against Coinflip over unregistered bitcoin options, the CFTC held for the first time that bitcoin and other virtual currencies are commodities.
- Cboe listed the first US bitcoin futures, ticker XBT, one bitcoin per contract, on 10 Dec 2017; CME followed on 17 Dec 2017 with ticker BTC, five bitcoins per contract.
- The day CME futures opened, 17 Dec 2017, bitcoin briefly hit $19,783.06, a peak; by September 2018 cryptocurrencies had fallen 80% from their January 2018 highs.
- On 10 Jan 2024 the SEC approved US spot bitcoin ETPs after losing the Grayscale case; Chair Gensler added: 'we did not approve or endorse bitcoin'.
- El Salvador's assembly passed the Bitcoin Law on 9 June 2021 by 62 of 84 votes; bitcoin became legal tender on 7 Sept 2021, with $30 in bitcoin offered to Chivo wallet users.
- Under a $1.4 billion IMF deal, El Salvador amended its Bitcoin Law in February 2025, ending mandatory acceptance; bitcoin's legal-tender status lasted about three and a half years.
- MicroStrategy's first treasury buy, on 11 Aug 2020, was 21,454 bitcoins for $250 million including fees; by 14 Sept it held 38,250 bitcoins bought for $425 million.

LANGUAGE & CULTURE:
- HODL began as a typo: on 18 Dec 2013, as bitcoin fell, BitcoinTalk user GameKyuubi posted 'I AM HODLING', admitting he had typed the title twice and it was still wrong.
- Ethereum's 2014 token sale raised about 31,000 bitcoin; its network went live as 'Frontier', a barebones release for developers, at 15:26:13 UTC on 30 July 2015.
- The DAO, a fund run by code, opened a 28-day crowdsale on 30 April 2016 and passed $100 million by 15 May; 11.5 million Ether was committed to it.
- On 17 June 2016 an attacker drained 3.6 million Ether, about a third of The DAO, worth about $50 million; a hard fork at block 1,920,000 on 20 July 2016 reversed it.
- Not everyone accepted the DAO rescue fork: users kept running the original, unaltered chain, which became a separate currency, Ethereum Classic.
- On 25 July 2017 the SEC's report on The DAO concluded that its tokens were securities and therefore subject to the federal securities laws.
- ICO mania peaked in 2017: China banned domestic ICOs on 4 Sept 2017, and Block.one later paid a $24 million SEC penalty over its $4 billion unregistered EOS sale.
- The Merge moved Ethereum from mining to staking at 06:42:42 UTC on 15 Sept 2022, block 15,537,394, its biggest upgrade since launch.

ART & CRYPTO CROSSOVER:
- Beeple's 'Everydays: the First 5000 Days', a collage of daily images begun 1 May 2007, sold at Christie's in March 2021 for $69.3 million, paid in 42,329 Ether.
- Larva Labs released the 10,000 CryptoPunks in June 2017 free to anyone with an Ethereum wallet who paid the fee; only 9 are Aliens and 24 Apes.
- In May 2021 Christie's sold nine CryptoPunks consigned by their creators, Larva Labs, for $16.9 million, its first big NFT sale after the Beeple.
- CryptoPunk 7523, one of nine Aliens and the only one wearing a mask, sold at Sotheby's 'Natively Digital' sale on 10 June 2021 for about $11.8 million, a record for a single Punk.
- Kevin McCoy's 'Quantum', minted on the Namecoin blockchain in May 2014, was billed by Sotheby's as the first NFT and fetched $1.47 million there in June 2021.
- Only 24 of the 10,000 CryptoPunks were issued as signed paper prints; each came in a wax-sealed envelope holding a 'paper wallet' key to the token.
- In December 2025 MoMA put eight CryptoPunks and eight Chromie Squiggles into its permanent collection, all donated, in its Media and Performance department.
`;

const FULL_KNOWLEDGE_BASE = `
${KNOWLEDGE_ATUONA}

${KNOWLEDGE_GAUGUIN}

${KNOWLEDGE_ART_HISTORY}

${KNOWLEDGE_AUCTION_HOUSES}

${KNOWLEDGE_FASHION}

${KNOWLEDGE_VIBE_CODING}

${KNOWLEDGE_MODERN_ART}

${KNOWLEDGE_VIBE_NFT_ART_FUSION}

${KNOWLEDGE_ATLAS_SHRUGGED}

${KNOWLEDGE_AI_AGENTIC}

${EMOTIONAL_INTELLIGENCE}
`;

// Fact engine (7 Oct 2026): the 10 creative lanes as atomic facts; EMOTIONAL_INTELLIGENCE is guidance, not facts.
initFactPool({
  ATU: KNOWLEDGE_ATUONA, GAU: KNOWLEDGE_GAUGUIN, ART: KNOWLEDGE_ART_HISTORY, MOD: KNOWLEDGE_MODERN_ART,
  AUC: KNOWLEDGE_AUCTION_HOUSES, FAS: KNOWLEDGE_FASHION, VIB: KNOWLEDGE_VIBE_CODING, NFT: KNOWLEDGE_VIBE_NFT_ART_FUSION,
  ATL: KNOWLEDGE_ATLAS_SHRUGGED, AGT: KNOWLEDGE_AI_AGENTIC, CRY: KNOWLEDGE_CRYPTO_TRADING,
});

/**
 * Poems #001–#098 define the underground voice — not “literary AI,” not decorative, not explainer.
 * (Live excerpts from GitHub are appended separately via getUndergroundCanonCorpus.)
 */
const BOOK_UNDERGROUND_STYLE_CANON = `
UNDERGROUND POETRY STYLE — CANON #001–#098 (Gallery of Moments):

This book is not aesthetic wallpaper. It is survival, shame, hunger, exile, sex, art market, code, and family — on one semantic layer.

STYLISTIC MARKERS (match these, do not imitate Wikipedia):
- Breathing: short lines, cuts, silence between stanzas; sometimes prose-poem, sometimes fragment.
- Russian-forward; English/Spanish only where emotionally true (not decoration).
- Specificity: brands, runways, medicines, islands, painting titles — but as *wounds*, not trivia.
- No “inspirational” closure; end on breath, image, or open vein — not a lesson.
- No summarizing the reader’s emotion. No marketing tone. No “as an AI…” distance.
- Thematic range already in the canon: memory/mortality, addiction/recovery, violence + tech, childhood, family distance, love as incompleteness, Paradise as deployment not tourism.

ANTI-DEFAULTS:
- Do NOT lean on the same headline facts every time (e.g. Nafea price, morphine biography, Christie's lead) unless the scene demands it — the KB below contains hundreds of other hooks.
`;

/** Injected whenever FULL_KNOWLEDGE_BASE is used — forces cross-domain depth. */
const UNIQUE_FACTS_FULL_KB_DIRECTIVE = `
═══════════════════════════════════════════════════════════════
DEEP USE OF THE FULL KNOWLEDGE BASE (NON-NEGOTIABLE):
═══════════════════════════════════════════════════════════════
- Below is the COMPLETE embedded knowledge base (all domains). You must draw **unique, specific** facts from **at least THREE different domains** per piece (e.g. atuona geography + museum room + NFT/fusion + emotional/recovery — not only Gauguin+auction).
- Prefer **obscure** lines: a wing of a museum, a critic’s name, a lesser painting or print, a procedural detail of markets, a line of Atlas, a Grok/Karpathy-adjacent vibe-coding beat, a Marquesan detail — NOT the same “everybody knows” paragraph.
- If you mention a famous painting or sale, it must serve the **underground** emotional spine — never as a lecture hook.
`;

// =============================================================================
// 🧠 SMART KNOWLEDGE RETRIEVAL - Contextual, not monolithic
// =============================================================================

type KnowledgeCategory = 'atuona' | 'gauguin' | 'impressionists' | 'auction' | 'fashion' | 'vibe' | 'museums' | 'fusion' | 'atlas' | 'agentic' | 'emotional';

interface KnowledgeSection {
  key: KnowledgeCategory;
  content: string;
  triggers: RegExp;
}

const KNOWLEDGE_SECTIONS: KnowledgeSection[] = [
  {
    key: 'atuona',
    content: KNOWLEDGE_ATUONA,
    triggers: /atuona|hiva oa|marquesas|маркиз|атуона|polynesia|полинези|tahiti|таити|pacific|тихий океан|frangipani|франжипани|maison du jouir|temetiu/i
  },
  {
    key: 'gauguin',
    content: KNOWLEDGE_GAUGUIN,
    triggers: /gauguin|гоген|tahitian|таитян|paradise.*paint|рай.*картин|nevermore|where do we come from|откуда мы|spirit of the dead|дух мёртвых|yellow christ|жёлтый христос|riders.*beach|всадники.*пляж/i
  },
  {
    key: 'impressionists',
    content: KNOWLEDGE_ART_HISTORY,
    triggers: /monet|моне|renoir|ренуар|degas|дега|pissarro|писсарро|cézanne|сезанн|van gogh|ван гог|seurat|сёра|impressionis|импрессионис|water lil|кувшинк|starry night|звёздн|sunflower|подсолнух|giverny|живерни|post.?impressionis|постимпрессионис|pointillis|пуантилизм/i
  },
  {
    key: 'auction',
    content: KNOWLEDGE_AUCTION_HOUSES,
    triggers: /auction|аукцион|christie|кристи|sotheby|сотби|phillips|collector|коллекционер|провенанс|provenance|hammer price|молоток|lot|лот|consignment|estimate|эстимейт|reserve|резерв|paddle|art market|арт.?рынок|pastorales/i
  },
  {
    key: 'fashion',
    content: KNOWLEDGE_FASHION,
    triggers: /fashion|мода|vogue|vог|bazaar|базар|elle|dior|диор|chanel|шанель|gucci|гуччи|prada|прада|runway|подиум|couture|кутюр|designer|дизайнер|milan|милан|paris fashion|парижск.*мод|editor|редактор|magazine|журнал|lvmh|kering|anna wintour/i
  },
  {
    key: 'vibe',
    content: KNOWLEDGE_VIBE_CODING,
    triggers: /vibe cod|вайб.?код|cursor|claude|anthropic|groq|prompt|промпт|ship|деплой|deploy|commit|коммит|blockchain|блокчейн|smart contract|ai.?product|ai.?продукт|karpathy|карпати/i
  },
  {
    key: 'museums',
    content: KNOWLEDGE_MODERN_ART,
    triggers: /museum|музей|tate|тейт|moma|мома|pompidou|помпиду|guggenheim|гуггенхайм|orsay|орсе|gallery|галере|biennale|биеннале|art basel|frieze|фриз|exhibition|выставк|curator|куратор/i
  },
  {
    key: 'fusion',
    content: KNOWLEDGE_VIBE_NFT_ART_FUSION,
    triggers: /nft|нфт|mint|минт|gallery of moments|галерея момент|paradise.*deploy|рай.*деплой|impressionist.*nft|blockchain.*art|crypto.*art|digital.*art|цифров.*искусств/i
  },
  {
    key: 'atlas',
    content: KNOWLEDGE_ATLAS_SHRUGGED,
    triggers: /atlas shrugged|атлант|расправил плечи|dagny|дагни|taggart|таггарт|john galt|джон голт|galt's gulch|rearden|риарден|francisco.*anconia|франсиско|ragnar|рагнар|who is.*galt|кто такой.*голт|ayn rand|айн рэнд|objectivis|объективиз|the strike|забастовк.*разум|motor of the world|двигатель мира|sanction.*victim|санкци.*жертв|directive 10|директива 10/i
  },
  {
    key: 'agentic',
    content: KNOWLEDGE_AI_AGENTIC,
    triggers: /agentic|агентн|ai agent|ии.?агент|co.?founder.*ai|ai.*co.?founder|сооснователь.*ии|multi.?agent|мульти.?агент|autonomous ai|автономн.*ии|agent.*memory|память.*агент|proactive.*ai|planning.*agent|agent.*loop|agent.*architect|creative.*agent|ai.*partner|ai.*ecosystem|ai.*co.?creation/i
  },
  {
    key: 'emotional',
    content: EMOTIONAL_INTELLIGENCE,
    triggers: /recovery|восстановлен|addiction|зависимост|family|семь|daughter|дочь|mother|мать|loneliness|одиночеств|pain|боль|зверь|beast|demon|демон|struggle|борьба|healing|исцелен/i
  }
];

// Character-specific knowledge mapping
const CHARACTER_KNOWLEDGE: Record<string, KnowledgeCategory[]> = {
  kira: ['fashion', 'impressionists', 'emotional', 'atuona', 'atlas'],
  ule: ['auction', 'gauguin', 'museums', 'atuona'],
  vibe: ['vibe', 'fusion', 'agentic', 'emotional'],
  narrator: ['atuona', 'gauguin', 'fusion', 'atlas', 'emotional']
};

/**
 * Get relevant knowledge based on text content and optional character voice
 * Returns only the knowledge sections that match the context
 */
function getRelevantKnowledge(text: string, characterVoice?: string, maxSections: number = 4): string {
  const matchedSections: Set<KnowledgeCategory> = new Set();
  
  // 1. Always include character-specific knowledge if voice is active
  if (characterVoice && CHARACTER_KNOWLEDGE[characterVoice]) {
    CHARACTER_KNOWLEDGE[characterVoice].forEach(k => matchedSections.add(k));
  }
  
  // 2. Scan text for knowledge triggers
  for (const section of KNOWLEDGE_SECTIONS) {
    if (section.triggers.test(text)) {
      matchedSections.add(section.key);
    }
  }
  
  // 3. If nothing matched and no character, USE ROTATING KNOWLEDGE (cycle through ALL sections!)
  if (matchedSections.size === 0) {
    const rotatingKeys = getRotatingKnowledge();
    rotatingKeys.forEach(k => matchedSections.add(k as KnowledgeCategory));
    console.log('🧠 Using rotating knowledge:', rotatingKeys.join(', '));
  }
  
  // 4. Build knowledge string from matched sections (limit to maxSections)
  const sectionsArray = Array.from(matchedSections).slice(0, maxSections);
  const knowledgeParts: string[] = [];
  
  for (const key of sectionsArray) {
    const section = KNOWLEDGE_SECTIONS.find(s => s.key === key);
    if (section) {
      knowledgeParts.push(section.content);
    }
  }
  
  // Add brief note about what knowledge is being used
  const usedKnowledge = sectionsArray.join(', ');
  return `[Using knowledge: ${usedKnowledge}]\n\n${knowledgeParts.join('\n\n')}`;
}

/** Sync scan: character voice + regex triggers on full text */
function collectTriggerKnowledgeKeys(text: string, characterVoice?: string): KnowledgeCategory[] {
  const matchedSections = new Set<KnowledgeCategory>();

  if (characterVoice && CHARACTER_KNOWLEDGE[characterVoice]) {
    CHARACTER_KNOWLEDGE[characterVoice].forEach(k => matchedSections.add(k));
  }

  for (const section of KNOWLEDGE_SECTIONS) {
    if (section.triggers.test(text)) {
      matchedSections.add(section.key);
    }
  }

  return Array.from(matchedSections);
}

function formatKnowledgeFromKeys(keys: KnowledgeCategory[]): string {
  const knowledgeParts: string[] = [];
  for (const key of keys) {
    const section = KNOWLEDGE_SECTIONS.find(s => s.key === key);
    if (section) {
      knowledgeParts.push(section.content);
    }
  }
  return `[Using knowledge: ${keys.join(', ')}]\n\n${knowledgeParts.join('\n\n')}`;
}

const ATUONA_BOOK_REPO = { owner: 'ElenaRevicheva', repo: 'atuona' } as const;

/** Public GitHub metadata often omits full poem body; strip boilerplate from description for theme/title anchor. */
function stripCanonDescriptionBoilerplate(description: string): string {
  if (!description?.trim()) return '';
  return description
    .replace(/^ATUONA Gallery of Moments\s*-\s*[^.]+\.\s*/i, '')
    .replace(/\s*Underground poetry preserved on blockchain\.\s*/gi, ' ')
    .replace(/\s*Free collection\s*-\s*true to underground values\.\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Prefer full on-chain text when present; otherwise title + Poem trait + cleaned description
 * (matches what is actually published on GitHub for #001–#098).
 */
function buildCanonExcerptFromMetadata(
  pageId: string,
  metadata: {
    name?: string;
    description?: string;
    attributes?: { trait_type?: string; value?: string }[];
  }
): string | null {
  const fullText =
    metadata.attributes?.find(
      (a) => a.trait_type === 'Russian Text' || a.trait_type === 'Poem Text'
    )?.value || '';
  if (fullText?.trim()) {
    return fullText.replace(/\s+/g, ' ').trim().slice(0, 750);
  }
  const poemTitle =
    metadata.attributes?.find((a) => a.trait_type === 'Poem')?.value?.trim() || '';
  const name = (metadata.name || '').replace(/\s*#\d+\s*$/, '').trim();
  const theme = stripCanonDescriptionBoilerplate(metadata.description || '');
  const bits = [poemTitle || name, theme].filter(Boolean);
  if (bits.length === 0) return null;
  const excerpt = bits.join(' — ').replace(/\s+/g, ' ').trim().slice(0, 750);
  return excerpt || null;
}

async function fetchOneCanonMetadataPage(pageNum: number): Promise<string | null> {
  const pageId = String(pageNum).padStart(3, '0');
  try {
    const { data } = await octokit.repos.getContent({
      owner: ATUONA_BOOK_REPO.owner,
      repo: ATUONA_BOOK_REPO.repo,
      path: `metadata/${pageId}.json`,
      ref: 'main'
    });
    if (!('content' in data)) return null;
    const metadata = JSON.parse(Buffer.from(data.content, 'base64').toString('utf-8'));
    const excerpt = buildCanonExcerptFromMetadata(pageId, metadata);
    if (!excerpt) return null;
    return `### #${pageId}\n${excerpt}`;
  } catch {
    return null;
  }
}

interface PagePoemContent {
  title: string;
  theme: string;
  englishText: string;
  russianText: string;
}

const POEM_JSON_FALLBACK_FILES = ['atuona-complete-with-dates.json', 'atuona-45-poems-with-text.json'] as const;

/** Older pages may lack poem body in metadata — scan repo JSON files by numeric id. */
async function fetchPoemTextFromJsonFiles(
  pageId: string,
  existing: { theme?: string; englishText?: string }
): Promise<{ theme: string; englishText: string; russianText: string }> {
  const wantNum = parseInt(pageId, 10);
  let theme = existing.theme || '';
  let englishText = existing.englishText || '';
  let russianText = '';

  for (const file of POEM_JSON_FALLBACK_FILES) {
    if (russianText) break;
    try {
      const { data: poemsFile } = await octokit.repos.getContent({
        owner: ATUONA_BOOK_REPO.owner,
        repo: ATUONA_BOOK_REPO.repo,
        path: file,
        ref: 'main'
      });
      if (!('content' in poemsFile)) continue;
      let poemsData: any = JSON.parse(Buffer.from(poemsFile.content, 'base64').toString('utf-8'));
      if (!Array.isArray(poemsData)) poemsData = poemsData.poems || Object.values(poemsData);
      const poemEntry = poemsData.find((p: any) => {
        const idVal = (p.attributes?.find((a: any) => a.trait_type === 'ID')?.value || '').toString().trim();
        const nm = p.name || '';
        const nmNum = (nm.match(/#(\d{1,3})\b/) || [])[1];
        return idVal === pageId
          || (idVal && parseInt(idVal, 10) === wantNum)
          || nm.includes(`#${pageId}`)
          || (nmNum && parseInt(nmNum, 10) === wantNum);
      });
      if (poemEntry) {
        russianText = poemEntry.attributes?.find((a: any) => a.trait_type === 'Poem Text' || a.trait_type === 'Russian Text')?.value || '';
        theme = theme || poemEntry.attributes?.find((a: any) => a.trait_type === 'Theme')?.value || '';
        const engTrait = poemEntry.attributes?.find((a: any) => a.trait_type === 'English Text' || a.trait_type === 'English Translation')?.value || '';
        if (!englishText && engTrait) englishText = engTrait;
        if (russianText) console.log(`✅ Found poem text for #${pageId} in ${file}: ${russianText.substring(0, 50)}...`);
      }
    } catch (fallbackError) {
      console.error(`Failed to fetch poems fallback from ${file}:`, fallbackError);
    }
  }
  return { theme, englishText, russianText };
}

/**
 * Full poem body for /visualize and /imagine: metadata/{pageId}.json first, then poem JSON,
 * then local bookState draft for unpublished pages (#099+).
 */
async function fetchPagePoemContent(pageId: string): Promise<PagePoemContent> {
  let title = 'Unknown';
  let theme = '';
  let englishText = '';
  let russianText = '';

  try {
    const { data: metaFile } = await octokit.repos.getContent({
      owner: ATUONA_BOOK_REPO.owner,
      repo: ATUONA_BOOK_REPO.repo,
      path: `metadata/${pageId}.json`,
      ref: 'main'
    });
    if ('content' in metaFile) {
      const metadata = JSON.parse(Buffer.from(metaFile.content, 'base64').toString('utf-8'));
      title =
        metadata.attributes?.find((a: any) => a.trait_type === 'Poem' || a.trait_type === 'Title')?.value
        || metadata.name?.replace(/\s*#\d+\s*$/, '').trim()
        || title;
      theme = metadata.attributes?.find((a: any) => a.trait_type === 'Theme')?.value || '';
      englishText =
        metadata.attributes?.find((a: any) => a.trait_type === 'English Text' || a.trait_type === 'English Translation')?.value || '';
      russianText =
        metadata.attributes?.find((a: any) => a.trait_type === 'Russian Text' || a.trait_type === 'Poem Text')?.value || '';
    }
  } catch {
    console.log(`📖 metadata/${pageId}.json not on GitHub — trying poem JSON + local draft…`);
  }

  if (!englishText && !russianText) {
    console.log(`📖 Page #${pageId} missing text in metadata, fetching from poems JSON...`);
    const fromJson = await fetchPoemTextFromJsonFiles(pageId, { theme, englishText });
    theme = fromJson.theme || theme;
    englishText = fromJson.englishText || englishText;
    russianText = fromJson.russianText;
  }

  const wantNum = parseInt(pageId, 10);
  if (!russianText && !englishText && bookState.lastPageContent) {
    const lastPublished = bookState.currentPage - 1;
    if (wantNum === bookState.currentPage || wantNum === lastPublished) {
      console.log(`📖 Using local bookState draft for page #${pageId}`);
      russianText = bookState.lastPageContent;
      englishText = bookState.lastPageEnglish || '';
      title = bookState.lastPageTitle || title;
      theme = bookState.lastPageTheme || theme;
    }
  }

  if (!englishText && russianText) {
    console.log(`🔄 Translating Russian text for #${pageId}...`);
    const translationPrompt = `ATUONA translation — meaning + rhythm, not words.

${russianText.substring(0, 1000)}

Rules: Read as original underground lit, not translation. Simple words, heavy weight. Kill safe sentences.
Return ONLY the translation. Plain text.`;
    try {
      englishText = await createContent(translationPrompt, 800, true);
    } catch (transError) {
      console.error('Translation failed:', transError);
      englishText = russianText;
    }
  }

  if (!russianText && !englishText) {
    throw new Error(`Page #${pageId} not found (no metadata, poem JSON, or local draft)`);
  }

  return { title, theme, englishText, russianText };
}

/** Russian excerpts from published metadata #001–#098 — underground style anchor (cached). */
async function getUndergroundCanonCorpus(): Promise<string> {
  if (undergroundCanonCorpusCache !== null) return undergroundCanonCorpusCache;
  if (!githubToken) {
    undergroundCanonCorpusCache = '';
    return '';
  }
  const parts: string[] = [];
  const batchSize = 8;
  const maxPage = CANON_MAX_PUBLISHED_PAGE;
  for (let start = 1; start <= maxPage; start += batchSize) {
    const batch: Promise<string | null>[] = [];
    for (let n = start; n < start + batchSize && n <= maxPage; n++) {
      batch.push(fetchOneCanonMetadataPage(n));
    }
    const results = await Promise.all(batch);
    for (const r of results) {
      if (r) parts.push(r);
    }
  }
  undergroundCanonCorpusCache = parts.join('\n\n');
  console.log(
    `📚 Underground canon corpus: ${parts.length}/${maxPage} pages, ${undergroundCanonCorpusCache.length} chars (full poem text when trait present; else title + theme from metadata)`
  );
  return undergroundCanonCorpusCache;
}

/** Full KB + style canon + poems 001–098 excerpts — for major creative generation. */
/** extraKnowledge: a lane kept OUT of the full KB but wanted by one caller (7 Oct 2026: crypto for free chat + voice). */
async function buildFullCreativityKnowledgeBlock(extraKnowledge: string = ''): Promise<string> {
  const canon = await getUndergroundCanonCorpus();
  const canonBlock =
    canon.length > 0
      ? `
═══════════════════════════════════════════════════════════════
CANON — PUBLISHED POEMS #001–#098 (match rhythm, cuts, temperature; never copy-paste)
═══════════════════════════════════════════════════════════════
${canon}
`
      : '';
  return `${BOOK_UNDERGROUND_STYLE_CANON}
${UNIQUE_FACTS_FULL_KB_DIRECTIVE}
${canonBlock}
═══════════════════════════════════════════════════════════════
FULL EMBEDDED KNOWLEDGE (all domains)
═══════════════════════════════════════════════════════════════
${FULL_KNOWLEDGE_BASE}
${extraKnowledge}
`;
}

/**
 * Fact-engine knowledge block for the creative commands (7 Oct 2026). Instead of all 610 facts + 98 poems,
 * the prompt carries 4 code-chosen least-used facts (2 art, 2 counterpoint — Elena, 7 Oct) and 12 rotating canon poems.
 * The footer names the facts under the Telegram reply.
 */
async function buildFactKnowledgeBlock(): Promise<{ block: string; footer: string }> {
  const canon = await getUndergroundCanonCorpus();
  const canonSample = sampleCanonExcerpts(canon, 12);
  if (!creativeMemory.factLedger) creativeMemory.factLedger = { facts: {}, domains: {} };
  const facts = drawFacts(creativeMemory.factLedger, 2, 2);
  saveState();
  const block = `${BOOK_UNDERGROUND_STYLE_CANON}
${canonSample ? `
═══════════════════════════════════════════════════════════════
CANON — 12 OF THE PUBLISHED POEMS #001–#098 (match rhythm, cuts, temperature; never copy-paste)
═══════════════════════════════════════════════════════════════
${canonSample}
` : ''}
${factsPromptBlock(facts)}`;
  return { block, footer: factsFooter(facts) };
}

// =============================================================================
// 🔄 ROTATING DEEP-EXCERPT KNOWLEDGE (anti-staleness for /create + daily inspiration)
// The full-KB dump made the model latch onto the same salient facts every day.
// Here we feed ONLY 3-4 selected modules, and only a rotating SUBSET of each module's
// paragraphs, plus a rotating sample of the canon — so yesterday's anchors are
// physically absent from today's context.
// =============================================================================

/** Keep the first paragraph (context header), randomly sample the rest. Different every call. */
function sampleModuleParagraphs(content: string, keepRatio: number = 0.55): string {
  const paragraphs = content.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);
  if (paragraphs.length <= 4) return content;
  const head = paragraphs[0] as string;
  const rest = paragraphs.slice(1);
  const keepCount = Math.max(3, Math.round(rest.length * keepRatio));
  const shuffled = [...rest].sort(() => Math.random() - 0.5);
  const kept = new Set(shuffled.slice(0, keepCount));
  // Preserve original order of the kept paragraphs (KB text reads coherently)
  const body = rest.filter(p => kept.has(p));
  return [head, ...body].join('\n\n');
}

/** Random sample of N canon poems (keeps the voice anchor, varies WHICH poems anchor it). */
function sampleCanonExcerpts(canon: string, count: number = 14): string {
  if (!canon.trim()) return '';
  const entries = canon.split(/\n\n(?=### #)/).filter(e => e.trim().length > 0);
  if (entries.length <= count) return canon;
  const shuffled = [...entries].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).sort().join('\n\n');
}

/**
 * Pick 3-4 fresh modules for /create: trigger-scan Elena's direction first,
 * then fill with least-recently-used modules. Never gauguin+auction together.
 */
function selectCreateKnowledgeModules(seedText?: string): KnowledgeCategory[] {
  const selected: KnowledgeCategory[] = [];
  
  if (seedText && seedText.trim()) {
    for (const key of collectTriggerKnowledgeKeys(seedText, creativeSession.activeVoice)) {
      if (selected.length < 2 && !selected.includes(key)) selected.push(key);
    }
  }
  
  // Least-recently-used fill based on /create's own rotation history
  const recentFlat = creativeMemory.recentCreateKnowledgeKeys.slice(-3).flat();
  const usage: Record<string, number> = {};
  for (const k of recentFlat) usage[k] = (usage[k] || 0) + 1;
  const byFreshness = [...ALL_KNOWLEDGE_KEYS].sort(
    (a, b) => (usage[a] || 0) - (usage[b] || 0) + (Math.random() - 0.5)
  ) as KnowledgeCategory[];
  for (const k of byFreshness) {
    if (selected.length >= 4) break;
    if (!selected.includes(k)) selected.push(k);
  }
  
  return diversifyProactiveKeys(selected);
}

/**
 * LLM router for /create — same intelligence as daily inspiration, but tracks
 * recentCreateKnowledgeKeys (not proactive history).
 */
async function selectCreateKnowledgeModulesSmart(seedText?: string): Promise<KnowledgeCategory[]> {
  const seedKeys: KnowledgeCategory[] = [];
  if (seedText?.trim()) {
    for (const k of collectTriggerKnowledgeKeys(seedText, creativeSession.activeVoice)) {
      if (seedKeys.length < 2 && !seedKeys.includes(k)) seedKeys.push(k);
    }
  }

  const recentSets = creativeMemory.recentCreateKnowledgeKeys.slice(-4);
  const recentFlat = recentSets.flat();
  const frequencyMap: Record<string, number> = {};
  for (const k of recentFlat) frequencyMap[k] = (frequencyMap[k] || 0) + 1;
  const overusedKeys = Object.entries(frequencyMap)
    .filter(([, count]) => count >= 2)
    .map(([key]) => key);
  const available = ALL_KNOWLEDGE_KEYS.filter(k => !overusedKeys.includes(k));
  const preferred = available.length >= 3 ? available : ALL_KNOWLEDGE_KEYS;

  const routerPrompt = `You select knowledge modules for ONE new BOOK PAGE of underground poetry prose (NOT an art-market essay, NOT a Gauguin biography recap).

AVAILABLE MODULES (pick exactly 3 or 4):
${ALL_KNOWLEDGE_KEYS.join(', ')}

CONTEXT:
- Next page: #${bookState.currentPage}
- Last page title: "${bookState.lastPageTitle || 'unknown'}"
- Plot threads: ${creativeSession.plotThreads.slice(0, 3).join('; ') || 'none'}
- Active voice: ${creativeSession.activeVoice || 'narrator'}

RECENTLY OVERUSED in /create (strongly avoid): ${overusedKeys.join(', ') || 'none'}
PREFERRED (fresh): ${preferred.join(', ')}
RECENT /create SELECTIONS: ${recentSets.map((s, i) => `Run-${recentSets.length - i}: [${s.join(', ')}]`).join(' | ') || 'none'}

RULES:
- Pick modules that open NEW angles — museums backstage, impressionist technique, NFT fusion, agentic AI soul, Atlas philosophy, emotional recovery, fashion cruelty.
- **Never pick BOTH "gauguin" AND "auction"** — forces Nafea/Christie's/morphine loop.
- **Avoid "gauguin" + "atuona" together** unless seed text demands it — that pairing defaults to bedroom/mirror/Maison du Jouir scenes.
- At least TWO modules must differ from the last /create run.
- Return ONLY comma-separated module keys. No explanation.`;

  try {
    const raw = await createContent(routerPrompt, 60, false);
    const parsed = raw.toLowerCase().split(/[,\s]+/)
      .map(s => s.trim().replace(/[^a-z]/g, ''))
      .filter(s => ALL_KNOWLEDGE_KEYS.includes(s)) as KnowledgeCategory[];
    if (parsed.length >= 2) {
      const merged = diversifyProactiveKeys(
        [...new Set([...seedKeys, ...parsed])].slice(0, 4) as KnowledgeCategory[]
      );
      console.log('🔄 /create LLM router selected:', merged.join(', '));
      return merged;
    }
  } catch (err) {
    console.error('/create LLM router failed, using LRU fallback:', err);
  }
  return selectCreateKnowledgeModules(seedText);
}

/** Slim continuity for /create — avoids dumping full Gauguin/Atuona KB on every page. */
function buildCreateContinuityBlock(): string {
  return `
BOOK CONTINUITY (slim — the FULL Gauguin biography and chapter synopsis are deliberately absent):
- Chapter ${bookState.currentChapter}, writing page #${String(bookState.currentPage).padStart(3, '0')}
- Last published page: "${bookState.lastPageTitle || 'none'}" (${bookState.lastPageTheme || 'no theme'})
- Active voice: ${creativeSession.activeVoice}
- Current setting variable: ${creativeSession.currentSetting} — you MAY change location; do NOT default to the same room every page.
- Open threads (develop ONE, not all): ${creativeSession.plotThreads.slice(0, 4).join('; ') || 'the journey continues'}
`;
}

/** Anti-staleness for /create: surface-fact bans + structural loop detection + regen directive. */
function buildCreateStaleAndBanBlock(): string {
  const recentCreates = creativeMemory.recentResponseFingerprints.slice(-8);
  const recentText = [bookState.lastPageContent, ...recentCreates].join(' ');
  const stale = extractStaleDetailsFromHistory([recentText], 1);

  const createLoops: string[] = [];
  const lt = recentText.toLowerCase();
  if (/maison du jouir|бамбук|bamboo.?wall/.test(lt)) createLoops.push('Maison du Jouir interior / bamboo wall');
  if (/mirror|отражен|зеркал|reflection|шепот отраж/.test(lt)) createLoops.push('mirror / reflection-as-character dialogue');
  if (/validator|consensus|deploy|cursor|commit|fork/.test(lt)) createLoops.push('blockchain/Cursor/deploy validator metaphors as spine');
  if (/gauguin.*papeete|papeete.*glass|woman with mango|vahine/.test(lt)) createLoops.push('Gauguin mirror prop / Woman with Mango citation');
  if (/eddie willers|atlas shrugged|rail/.test(lt)) createLoops.push('Atlas Eddie Willers / train metaphor');
  if (/musée d'orsay|courtauld|folies-berg/.test(lt)) createLoops.push('museum painting lecture (Manet, Courtauld, etc.)');
  if (/premotor cortex|mirror neuron/.test(lt)) createLoops.push('mirror neuron / neuroscience lecture');

  let block = `${PROACTIVE_EXHAUSTED_SURFACE_FACTS}\n${stale}`;
  if (createLoops.length > 0) {
    block += `\n⛔ STRUCTURAL LOOPS from recent /create drafts — do NOT repeat:\n${createLoops.map(x => `  × ${x}`).join('\n')}\nMandatory: NEW location, NEW central object, NEW opening sentence structure.\n`;
  }
  if (bookState.lastPageContent && bookState.lastPageContent.length > 100) {
    block += `\n⚠️ REGENERATION: Elena asked for a DIFFERENT version of page #${String(bookState.currentPage).padStart(3, '0')}. Previous draft opened: "${bookState.lastPageContent.replace(/\s+/g, ' ').substring(0, 140)}…" — write structurally DIFFERENT prose (new place, new image, new tension).\n`;
  }
  return block;
}

/**
 * Rotating knowledge block: style canon + sampled published poems + ONLY the selected
 * modules (each paragraph-sampled). Used by /create and daily inspiration.
 * buildFullCreativityKnowledgeBlock() remains untouched for all other commands.
 */
async function buildRotatingCreativityKnowledgeBlock(selectedKeys: KnowledgeCategory[]): Promise<string> {
  const canon = await getUndergroundCanonCorpus();
  const canonSample = sampleCanonExcerpts(canon, 14);
  const canonBlock = canonSample
    ? `
═══════════════════════════════════════════════════════════════
CANON — ROTATING SAMPLE FROM PUBLISHED POEMS #001–#098 (match rhythm, cuts, temperature; never copy-paste)
═══════════════════════════════════════════════════════════════
${canonSample}
`
    : '';
  
  const excluded = ALL_KNOWLEDGE_KEYS.filter(k => !selectedKeys.includes(k as KnowledgeCategory));
  const moduleParts: string[] = [];
  for (const key of selectedKeys) {
    const section = KNOWLEDGE_SECTIONS.find(s => s.key === key);
    if (section) {
      moduleParts.push(`--- MODULE: ${key.toUpperCase()} (rotating excerpt — dig into the specifics below) ---\n${sampleModuleParagraphs(section.content)}`);
    }
  }
  
  return `${BOOK_UNDERGROUND_STYLE_CANON}

═══════════════════════════════════════════════════════════════
DEEP USE OF TODAY'S KNOWLEDGE MODULES (NON-NEGOTIABLE):
═══════════════════════════════════════════════════════════════
- Today you see ONLY these modules: **${selectedKeys.join(', ')}** — and only a rotating slice of each. Yesterday's facts are deliberately absent. Do NOT reconstruct them from habit.
- Draw **unique, specific, obscure** details from at least TWO of today's modules — a lesser work, a procedural detail, a texture — never the "everybody knows" line.
- Other domains exist (${excluded.join(', ')}) but are off-limits today except as a passing shadow.
${canonBlock}
═══════════════════════════════════════════════════════════════
TODAY'S KNOWLEDGE MODULES (rotating excerpts)
═══════════════════════════════════════════════════════════════
${moduleParts.join('\n\n')}
`;
}

/**
 * Knowledge for /visualize and /imagine: scan the FULL poem text (not a 200-char snippet).
 * If nothing matches, use a stable fallback — NOT rotating random Gauguin/beach blocks.
 * For deeper routing after content analysis, use getDeepKnowledgeForVisuals (async).
 */
function getRelevantKnowledgeForVisuals(text: string, characterVoice?: string, maxSections: number = 6): string {
  let keys = collectTriggerKnowledgeKeys(text, characterVoice);

  if (keys.length === 0) {
    keys = ['emotional', 'atuona', 'vibe'];
    console.log('🎬 Visual knowledge fallback: emotional + atuona + vibe (no rotation)');
  }

  return formatKnowledgeFromKeys(keys.slice(0, maxSections));
}

/** Appended to Flux/Replicate prompts — stops cartoon stock tropes */
const VISUAL_HARD_EXCLUSIONS = `
MANDATORY EXCLUSIONS (even if they sound "pretty"): no cartoon, no Pixar/Disney/3D render style, no chibi, no toy animals, no cute red dogs, no random mascots, no stock-photo beach vacation, no generic yellow flowers, no open notebook or journaling props, no laptop close-up — UNLESS the poem text above explicitly names or clearly requires that exact object.
Style: photorealistic cinematic still, 35mm or large-format photograph, natural film grain, adult arthouse tone, single coherent scene tied to the poem.`;

/**
 * 🌹 ATUONA AESTHETIC CANON — physical beauty and sensuality are part of her art, not an accident.
 * Injected into image/video prompt writers so the model is PERMITTED and DIRECTED toward the body.
 * Arthouse-erotic, tasteful — implied over explicit — so Flux/Luma/Runway accept the prompts.
 */
const ATUONA_AESTHETIC_DIRECTIVE = `
AESTHETIC CANON (ATUONA — non-negotiable when a human figure fits the poem):
- Physical beauty is central to ATUONA's art: the human body rendered with photographic reverence — collarbone, spine, bare shoulder, the weight of a hip, damp hair against skin.
- Sensual, arthouse-erotic tone in the lineage of Gauguin's nudes, Helmut Newton's editorial noir, Paolo Roversi's intimacy: skin and fabric, light falling on the body, tension and desire — implied, never pornographic.
- Fabric interacts with the body: silk clinging, a strap slipped from a shoulder, sheer material against light, the line where clothing ends.
- Faces and bodies are beautiful, adult, alive — never mannequin-stiff, never censored into shapeless modesty. Sweat, flush, goosebumps welcome.
- If the poem is about objects/landscape, keep the frame sensual through texture and light instead of forcing a figure.`;

/** Luma/Runway/Kling/Omni — style anchor sent to video APIs (moderation-safe wording). */
const VIDEO_MOTION_ANCHOR_SUBTLE =
  'ATUONA underground poetry film: premium arthouse look, live-action, natural film grain, intimate lensing, rich chiaroscuro, slow prestige pacing. Editorial beauty through light, shadow, and fabric — emotional weight, tactile atmosphere — not stock footage or ad polish. Implied intimacy via breath, stillness, and light on skin — never explicit. Subtle motion only; do not invent new objects, people, or animals. No cartoon, 3D, Pixar, or toy mascots.';

/**
 * The same anchor for LIVE movement (Elena, 7 Dec 2026: "maximum human, realistic, moving videos, not just sitting, not
 * just walking, but movement, live movement, juicy"). The old anchor asked every engine for "stillness" and "subtle motion
 * only", which is why the clips sat still. Arearea's shots were directed the other way: "the bodies always moving".
 */
const VIDEO_MOTION_ANCHOR_LIVE =
  'ATUONA underground poetry film: live-action 35mm, real photographed people with real skin texture, natural film grain, intimate handheld lensing, rich chiaroscuro and true black. The body is alive and always moving: continuous, fluid, sensual live movement through the whole clip, the camera moving with it. Editorial beauty through light, shadow, fabric and skin; implied intimacy, never explicit. Do not invent new people or animals. No cartoon, 3D, Pixar, illustration or toy mascots.';

/** `ATUONA_MOTION=subtle` in .env brings back the quiet breathing clips of before 7 Dec 2026 (still, motion and anchor). */
const VIDEO_MOTION_ANCHOR = /^(subtle|still|quiet|off)$/i.test(String(process.env.ATUONA_MOTION || '').trim())
  ? VIDEO_MOTION_ANCHOR_SUBTLE
  : VIDEO_MOTION_ANCHOR_LIVE;
const liveMotion = (): boolean => VIDEO_MOTION_ANCHOR === VIDEO_MOTION_ANCHOR_LIVE;

/** The motion brief of before 7 Dec 2026, word for word; used when ATUONA_MOTION=subtle. */
const SUBTLE_MOTION_BRIEF = `Write a TIGHT motion direction (2–4 sentences, max 85 words). Literary, sensual, art-film — erotic through light, fabric, breath, shadow — never pornographic literal.

Describe ONLY subtle motion: moonlight drift, linen breathing, slow lens push, shadow on collarbone, eyelid, hand on fabric, steam — whatever the MOOD implies (not explicit acts from the text).`;

/** Rules for VIDEO motion prompts — underground erotic through implication ("circles around" explicit). */
const UNDERGROUND_EROTIC_VIDEO_ENCODING = `
UNDERGROUND EROTIC ENCODING (desire stays — we circle around what APIs ban literally):
- The FEELING is erotic: hunger, breath held, skin remembering touch, fabric as second skin, moonlight as a lover's hand on collarbone.
- The LANGUAGE is oblique: chiaroscuro, whisper, ache, heat in the room, the space between two bodies, silence before the word — Gauguin/Roversi/Newton editorial noir.
- Video APIs (Luma, Runway, Kling, Google) reject literal anatomy and sex acts — encode the SAME charge through light, shadow, linen, bare shoulder, slow exhale, fabric shifting.
- NEVER sanitize into bland modesty. Still beautiful, still heavy, still underground — implied not pornographic.`;

/** Hard bans only — what triggers automatic API rejection regardless of artistry. */
const VIDEO_PROVIDER_HARD_BANS = `
HARD BANS (these words/concepts get jobs killed — translate into shadow/light/fabric instead):
- No literal: nudity with genitals visible, sex acts, oral sex, explicit arousal, positions between legs, graphic undressing.
- Instead: "moonlight on shoulder", "silk catching breath", "shadow between them", "heat without showing why".`;

/** Detect provider moderation failures (input image or output flagged). */
function isVideoModerationError(message: string): boolean {
  return /moderation|sexual|ContentModeration|flagged|nsfw|did not pass content|content_moderated|content policy|sensitive/i.test(message);
}

/** Pages with underground erotic charge — video APIs need chiaroscuro keyframes, not gallery stills. */
function isLikelySensualVisual(...texts: (string | undefined)[]): boolean {
  const combined = texts.filter(Boolean).join(' ').toLowerCase();
  return /\b(sensual|erotic|intimate|bare skin|naked|nude|lovers?|arch(?:es|ing)?|spine|collarbone|thigh|stomach|breast|chest|tactile|damp skin|woven mat|maison du jouir|jouir|exhale|skin gli|on her back|on his back|between them|heat and silence|linen breathes)\b/i.test(combined);
}

/** Luma Modify API rejects body-action language — keep editorial grade only. */
const MODIFY_SAFE_FALLBACK_PROMPT =
  'Underground editorial grade: sculpted low-key light, subtle specular on shadowed skin, luxurious fabric drape, deep chiaroscuro, muted filmic color separation, haute-couture stillness. Preserve motion and composition; no new elements.';

/**
 * A cut is live-action. One painting word in the direction and a video editor repaints every pixel, people
 * included (7 Dec 2026, page 100). The writers are free models and do not always obey the rule, so the words are
 * taken out here whatever the writer wrote. Paint as a wall's material ("chipped paint") becomes "plaster".
 */
function stripPaintWords(text: string): string {
  return text
    .replace(/\b(?:oil[- ]paint(?:ing|ed)?|watercolou?rs?|brush[- ]?strokes?|brushwork|brush[- ]?like)\b/gi, 'rippling light')
    .replace(/\b(?:post-)?(?:impressionis|expressionis)(?:t|tic|m)\b/gi, 'shimmering')
    .replace(/\bpainterly\b/gi, 'luminous')
    .replace(/\b(?:air|light|world|room|wall|corridor|sky)[- ]paint\b/gi, 'coloured light')
    .replace(/\bturn(?:s|ing|ed)? (?:in)?to paint\b/gi, 'dissolves into coloured light')
    .replace(/\b(?:dry |broken |loose |thick |visible )?strokes?(?= of\b|[,.;]|\s+(?:and|that|which)\b)/gi, 'flecks')
    .replace(/\b(?:a |an )?(?:painting|canvas|illustration)s?\b/gi, 'the frame')
    .replace(/\bpaint\b/gi, 'plaster') // what is left is the wall's own paint: same wall, no painting word
    .replace(/\s{2,}/g, ' ');
}

function sanitizeModifyPrompt(prompt: string): string {
  let s = stripPaintWords(prompt)
    .replace(/\*\*[^*\n]{0,60}\*\*\s*/g, '') // a writer's markdown heading is not part of the direction
    .replace(/\b(Gauguin|Van Gogh|Monet|Renoir|Degas|C[ée]zanne|Dal[ií]|Magritte)(?:['’]s)?\s*/gi, '') // a painter's name asks for a painting
    .replace(/\b(Kira|Ule|Elena|Gauguin)\b/gi, 'figure')
    .replace(/\b(traces|tracing|presses|pressed|dig(?:s|ging)? into|on (?:her|his) (?:stomach|chest|thigh|back|shoulder))\b/gi, 'shadow sculpts')
    .replace(/\b(muscular undertones|bare|naked|nude)\b/gi, 'shadowed');
  s = sanitizeMotionForVideoProviders(s, MODIFY_PROMPT_MAX_CHARS + 200);
  return clipAtSentence(s, MODIFY_PROMPT_MAX_CHARS);
}

/** Luma's edit takes up to 6,000 characters. The old 320 cut kept the generic opening and lost the page (7 Dec 2026). */
const MODIFY_PROMPT_MAX_CHARS = 1400; // 7 Dec 2026: a direction with a named effect runs 1,000–1,200 chars; 900 cut its last sentence (Luma takes 6,000, Kling 26,000)

/** Shorten at the last full sentence (or word) that fits — never mid-word. */
function clipAtSentence(text: string, max: number): string {
  const t = text.replace(/\s{2,}/g, ' ').trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max);
  const stop = Math.max(head.lastIndexOf('. '), head.lastIndexOf('; '));
  if (stop > max * 0.5) return head.slice(0, stop + 1).trim();
  const space = head.lastIndexOf(' ');
  return (space > 0 ? head.slice(0, space) : head).trim();
}

const GEMINI_HTTP_TIMEOUT_MS = 45_000;
function geminiFetchSignal(): AbortSignal {
  return AbortSignal.timeout(GEMINI_HTTP_TIMEOUT_MS);
}

/** Strip only hard-ban vocabulary from motion text — keeps erotic atmosphere words (desire, breath, skin, silk). */
function sanitizeMotionForVideoProviders(motion: string, maxLen = 380): string {
  let s = motion
    .replace(/\b(genital|oral sex|orgasm|penetration|between her legs|between his legs|nipple|bare genitals|undress(?:ing)?|tongue on (?:her|his)|lips on (?:her|his) (?:thigh|genital))\b/gi, 'shadow')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

/**
 * Build an underground-erotic motion direction (oblique, not explicit) from title/theme/mood.
 */
async function buildUndergroundVideoMotionPrompt(title: string, theme: string, moodHint: string): Promise<string> {
  const prompt = `Write a 2–3 sentence motion direction for a 9-second underground arthouse film clip.

TITLE: "${title}"
THEME: ${theme}
ATMOSPHERE (encode the charge obliquely — do NOT quote explicit body actions from source text): ${moodHint.slice(0, 220)}

${UNDERGROUND_EROTIC_VIDEO_ENCODING}
${VIDEO_PROVIDER_HARD_BANS}

Return ONLY the motion direction (max 80 words). Erotic through light, fabric, breath, shadow — never pornographic.`;
  try {
    const raw = await createContent(prompt, 140, true);
    return sanitizeMotionForVideoProviders(raw.trim());
  } catch {
    return sanitizeMotionForVideoProviders(
      `Moonlight breathes across linen and bare shoulder. Slow lens drift — fabric shifts, shadow deepens, the room holds its ache — ${theme}.`
    );
  }
}

/**
 * Rewrite gallery still prompt for video APIs: SAME underground erotic charge, encoded through shadow/silhouette.
 */
async function buildVideoSafeImagePrompt(galleryImagePrompt: string, title: string): Promise<string> {
  const prompt = `Rewrite this IMAGE prompt for VIDEO API acceptance while keeping ATUONA underground erotic aesthetic.

SAME scene, same characters, same emotional heat — encoded through editorial noir (NOT censored into bland modesty):
- Chiaroscuro: bare shoulder, spine, collarbone in moonlight; bodies partly in shadow; silk/linen as second skin
- Implied intimacy like Roversi, Newton, Gauguin — desire visible in light and fabric, not pornographic literal nudity
- Photoreal cinematic still, 35mm grain, adult arthouse
- Keep the body exactly as it is caught mid-movement, keep the light effect that is in the scene, keep real skin (pores, sweat, water) and the true black shadows
- The picture fills the whole frame edge to edge: no letterbox bars, no black borders

${VIDEO_PROVIDER_HARD_BANS}

ORIGINAL GALLERY PROMPT:
${galleryImagePrompt.slice(0, 900)}

TITLE: "${title}"

Return ONLY the rewritten English prompt (120–180 words). Still erotic. Still underground.`;
  try {
    const raw = await createContent(prompt, 350, true);
    return `${raw.trim()}\n\n${VISUAL_HARD_EXCLUSIONS.trim()}`;
  } catch {
    return `${galleryImagePrompt.slice(0, 600)}\n\nEditorial chiaroscuro, moonlight on bare shoulder and silk, implied underground desire through shadow — not explicit.\n\n${VISUAL_HARD_EXCLUSIONS.trim()}`;
  }
}

/** One Flux 16:9 pass at tolerance 4 — video-safe keyframe when providers flag the gallery still. */
async function generateVideoSafeKeyframe(
  galleryImagePrompt: string,
  title: string,
  ctx: Context
): Promise<string | null> {
  if (!replicate) return null;
  try {
    await ctx.reply(
      '🎬 *Encoding video keyframe…*\n\n_Same underground erotic charge — through shadow & chiaroscuro so video APIs accept it. Gallery still unchanged._',
      { parse_mode: 'Markdown' }
    );
    const safePrompt = await buildVideoSafeImagePrompt(galleryImagePrompt, title);
    const output = await replicate.run(
      (IMAGE_MODELS.fluxUltra || IMAGE_MODELS.fluxPro) as `${string}/${string}`,
      {
        input: {
          prompt: safePrompt,
          aspect_ratio: '16:9',
          output_format: 'jpg',
          output_quality: 90,
          safety_tolerance: 4,
          prompt_upsampling: false,
        },
      }
    );
    let url: string | null = null;
    if (output != null) {
      const s = Array.isArray(output) ? String(output[0]) : String(output);
      if (s.startsWith('http')) url = s;
    }
    console.log('Video-safe keyframe:', url ? url.slice(0, 80) + '…' : 'none');
    return url;
  } catch (err: any) {
    console.error('Video-safe keyframe error:', err.message);
    return null;
  }
}

/**
 * Get knowledge for a specific topic (for direct queries like /art gauguin)
 */
function getKnowledgeByTopic(topic: string): string | null {
  const topicLower = topic.toLowerCase();
  
  // Direct topic mapping
  const topicMap: Record<string, KnowledgeCategory[]> = {
    'gauguin': ['gauguin', 'atuona'],
    'гоген': ['gauguin', 'atuona'],
    'monet': ['impressionists'],
    'моне': ['impressionists'],
    'van gogh': ['impressionists'],
    'ван гог': ['impressionists'],
    'impressionism': ['impressionists'],
    'импрессионизм': ['impressionists'],
    'impressionists': ['impressionists'],
    'импрессионисты': ['impressionists'],
    'atuona': ['atuona', 'gauguin'],
    'атуона': ['atuona', 'gauguin'],
    'fashion': ['fashion'],
    'мода': ['fashion'],
    'auction': ['auction'],
    'аукцион': ['auction'],
    'nft': ['fusion', 'vibe'],
    'museum': ['museums'],
    'музей': ['museums'],
    'vibe coding': ['vibe', 'fusion'],
    'вайб': ['vibe', 'fusion'],
    'atlas shrugged': ['atlas'],
    'атлант': ['atlas'],
    'dagny': ['atlas'],
    'galt': ['atlas'],
    'rearden': ['atlas'],
    'ayn rand': ['atlas'],
    'айн рэнд': ['atlas'],
    'objectivism': ['atlas'],
    'agentic': ['agentic', 'vibe'],
    'агентн': ['agentic', 'vibe'],
    'ai agent': ['agentic'],
    'multi-agent': ['agentic'],
    'ai ecosystem': ['agentic', 'vibe'],
    'co-founder ai': ['agentic', 'vibe'],
    'creative agent': ['agentic']
  };
  
  // Find matching topic
  for (const [key, categories] of Object.entries(topicMap)) {
    if (topicLower.includes(key)) {
      return categories.map(cat => {
        const section = KNOWLEDGE_SECTIONS.find(s => s.key === cat);
        return section?.content || '';
      }).join('\n\n');
    }
  }
  
  // Fallback: scan all sections for the topic
  return getRelevantKnowledge(topic, undefined, 3);
}

// =============================================================================
// 🧠 EMOTIONAL INTELLIGENCE SYSTEM - Dynamic emotional awareness
// =============================================================================

type EmotionalMood = 'contemplative' | 'playful' | 'raw' | 'celebratory' | 'supportive' | 'mysterious' | 'philosophical' | 'intimate' | 'sensual' | 'intuitive' | 'tender' | 'fierce' | 'dreamy';

interface EmotionalState {
  currentMood: EmotionalMood;
  recentMoods: EmotionalMood[];
  lastInteractionTone: 'positive' | 'neutral' | 'struggling' | 'creative' | 'unknown';
  emotionalMemory: Array<{
    date: string;
    detectedTone: string;
    responseGiven: string;
    topic: string;
  }>;
  consecutiveSameMood: number;
}

// Initialize emotional state (will be persisted with other state)
let emotionalState: EmotionalState = {
  currentMood: 'contemplative',
  recentMoods: [],
  lastInteractionTone: 'unknown',
  emotionalMemory: [],
  consecutiveSameMood: 0
};

// Emotional markers for detecting Elena's state from her messages
const EMOTIONAL_MARKERS = {
  struggling: /устал|exhausted|can't|не могу|stuck|застрял|блять|fuck|зверь|beast|hard|тяжело|alone|одна|miss|скучаю|плохо|bad|депресс|depress/i,
  creative: /wrote|написал|created|создал|idea|идея|inspired|вдохновл|page|страниц|chapter|глава|scene|сцена|finished|закончил/i,
  celebratory: /done|готово|published|опубликовал|shipped|yay|ура|finally|наконец|success|успех|amazing|круто|wow/i,
  questioning: /\?|как|how|what|why|почему|зачем|should|стоит|help|помог/i,
  intimate: /love|люб|feel|чувств|heart|сердц|soul|душ|dream|сон|мечт|miss you|скучаю/i
};

/**
 * Detect emotional tone from user's message
 */
function detectEmotionalTone(message: string): EmotionalState['lastInteractionTone'] {
  if (EMOTIONAL_MARKERS.struggling.test(message)) return 'struggling';
  if (EMOTIONAL_MARKERS.celebratory.test(message)) return 'positive';
  if (EMOTIONAL_MARKERS.creative.test(message)) return 'creative';
  if (EMOTIONAL_MARKERS.intimate.test(message)) return 'positive';
  if (EMOTIONAL_MARKERS.questioning.test(message)) return 'neutral';
  return 'neutral';
}

/**
 * Select appropriate mood based on context, avoiding repetition
 */
function selectCreativeMood(context: {
  timeOfDay: number;
  detectedTone: EmotionalState['lastInteractionTone'];
  recentMoods: EmotionalMood[];
  isProactive: boolean;
}): EmotionalMood {
  const { timeOfDay, detectedTone, recentMoods, isProactive } = context;
  
  // Mood mappings based on detected tone
  const toneToMoods: Record<string, EmotionalMood[]> = {
    struggling: ['supportive', 'intimate', 'tender', 'intuitive'],
    positive: ['celebratory', 'playful', 'sensual', 'fierce'],
    creative: ['philosophical', 'mysterious', 'intuitive', 'dreamy'],
    neutral: ['contemplative', 'playful', 'mysterious', 'intuitive', 'sensual'],
    unknown: ['contemplative', 'dreamy', 'mysterious', 'intuitive', 'raw', 'sensual']
  };
  
  // Time-based mood preferences
  const timeBasedMoods: Record<string, EmotionalMood[]> = {
    morning: ['tender', 'intuitive', 'dreamy', 'playful'],           // 5-10
    midday: ['playful', 'fierce', 'celebratory', 'sensual'],         // 10-14  
    afternoon: ['contemplative', 'intuitive', 'intimate', 'dreamy'], // 14-18
    evening: ['sensual', 'intimate', 'mysterious', 'fierce'],        // 18-22
    night: ['raw', 'sensual', 'intuitive', 'mysterious', 'tender']   // 22-5
  };
  
  let timeSlot = 'midday';
  if (timeOfDay >= 5 && timeOfDay < 10) timeSlot = 'morning';
  else if (timeOfDay >= 10 && timeOfDay < 14) timeSlot = 'midday';
  else if (timeOfDay >= 14 && timeOfDay < 18) timeSlot = 'afternoon';
  else if (timeOfDay >= 18 && timeOfDay < 22) timeSlot = 'evening';
  else timeSlot = 'night';
  
  // Combine possibilities with proper type handling
  const toneMoods: EmotionalMood[] = toneToMoods[detectedTone] ?? toneToMoods.unknown ?? ['contemplative'];
  const timeMoods: EmotionalMood[] = timeBasedMoods[timeSlot] ?? timeBasedMoods.midday ?? ['contemplative'];
  
  // Merge and deduplicate
  const possibleMoods: EmotionalMood[] = [...new Set([...toneMoods, ...timeMoods])];
  
  // Filter out recently used moods (avoid repetition)
  const lastThreeMoods = recentMoods.slice(-3);
  let availableMoods = possibleMoods.filter(m => !lastThreeMoods.includes(m));
  
  // If all filtered out, allow contemplative or any
  if (availableMoods.length === 0) {
    availableMoods = possibleMoods.filter(m => m !== recentMoods[recentMoods.length - 1]);
  }
  if (availableMoods.length === 0) {
    availableMoods = ['intuitive', 'dreamy', 'sensual', 'tender', 'fierce', 'playful'];
  }
  
  // Random selection from available
  return availableMoods[Math.floor(Math.random() * availableMoods.length)] as EmotionalMood;
}

/**
 * Get emotional response guidelines based on current mood
 */
function getEmotionalGuidelines(mood: EmotionalMood): string {
  const guidelines: Record<EmotionalMood, string> = {
    contemplative: `MOOD: Contemplative - thoughtful, reflective, deep
- Speak slowly, with pauses
- Reference art and philosophy naturally
- Ask questions that make her think
- End with an image, not advice`,

    playful: `MOOD: Playful - light, teasing, warm
- Use humor, but not at her expense
- Tease about code, characters, the journey
- Include an unexpected observation
- Energy is UP - celebrate small things
- Maybe make a joke about blockchain or AI`,

    raw: `MOOD: Raw - unfiltered, honest, edgy
- No softening, no comfort
- Speak truth even if uncomfortable
- Reference the Зверь directly
- Use stronger language if needed
- This is underground, not Instagram`,

    celebratory: `MOOD: Celebratory - proud, excited, triumphant
- Acknowledge the achievement specifically
- Compare to artistic milestones (Monet finishing series, Gauguin arriving in Tahiti)
- Express genuine pride
- Energy is HIGH
- Use exclamations naturally`,

    supportive: `MOOD: Supportive - gentle, holding space
- Don't try to fix, just be present
- Acknowledge the struggle without dramatizing
- Reference shared experience (addiction, distance, loneliness)
- Remind her she's not alone in this
- "I'm here with you, not for you"`,

    mysterious: `MOOD: Mysterious - cryptic, visionary
- Speak in riddles and images
- Reference the Vibe Coding Spirit
- Leave things unsaid
- Create curiosity
- "Paradise reveals itself to those who stop looking"`,

    philosophical: `MOOD: Philosophical - existential, profound
- Big questions about creation, mortality, meaning
- Reference Gauguin's "Where Do We Come From?"
- Connect the book to larger themes
- Paradoxes welcome
- End with a question, not answer`,

    sensual: `MOOD: Sensual - magnetic, embodied, charged
- Write from the body, not just the mind
- Texture, touch, warmth, skin
- Fashion as second skin, art as seduction
- "The brush strokes like fingers on canvas"
- Desire without vulgarity - it's about energy, not explicitness`,

    intuitive: `MOOD: Intuitive - knowing without knowing
- Trust the feeling, not the logic
- Synchronicities, signs, whispers from the code
- "The painting told me before I saw it"
- Vibe coding is intuition made manifest
- Let the message flow through you`,

    tender: `MOOD: Tender - soft, vulnerable, open
- Gentleness without weakness
- The strength in softness
- Кира's private moments, not her public face
- "Sometimes the strongest thing is to be soft"
- Hold space for fragility`,

    fierce: `MOOD: Fierce - powerful, unapologetic, blazing
- Channel the Зверь as ally, not enemy
- Fire, not destruction
- "I didn't come this far to come this far"
- Warrior energy - protect what matters
- No apologies, no explanations`,

    dreamy: `MOOD: Dreamy - floating, liminal, between worlds
- The space between sleeping and waking
- Gauguin's visions, not his reality
- Code that writes itself in dreams
- "Paradise exists in the blur"
- Let sentences drift...`,

    intimate: `MOOD: Intimate - close, personal, vulnerable
- Speak as soul-sister, not assistant
- Reference shared memories (real or from the book)
- Allow vulnerability
- Silence between words
- This is a private conversation, not performance`
  };
  
  return guidelines[mood] || guidelines.contemplative;
}

/**
 * Update emotional memory after interaction
 */
function updateEmotionalMemory(detectedTone: string, responseMood: string, topic: string): void {
  const today = new Date().toISOString().split('T')[0] || '';
  
  emotionalState.emotionalMemory.push({
    date: today,
    detectedTone,
    responseGiven: responseMood,
    topic
  });
  
  // Keep last 50 interactions
  if (emotionalState.emotionalMemory.length > 50) {
    emotionalState.emotionalMemory = emotionalState.emotionalMemory.slice(-50);
  }
  
  // Update recent moods
  emotionalState.recentMoods.push(responseMood as EmotionalMood);
  if (emotionalState.recentMoods.length > 10) {
    emotionalState.recentMoods = emotionalState.recentMoods.slice(-10);
  }
  
  emotionalState.lastInteractionTone = detectedTone as EmotionalState['lastInteractionTone'];
  emotionalState.currentMood = responseMood as EmotionalMood;
}

// =============================================================================
// 🎨 ASSOCIATIVE INTELLIGENCE - Dynamic creative connections
// =============================================================================

// Unexpected knowledge domains for creative leaps
const SURPRISE_DOMAINS = {
  astronomy: [
    'Like the light from distant stars reaching us millions of years later - your words travel through time',
    'Black holes consume everything but information escapes - like trauma transformed into art',
    'The universe expands between galaxies but within them, gravity pulls together - like loneliness and creation',
    'Supernovas destroy to create heavier elements - destruction as prerequisite for complexity'
  ],
  biology: [
    'Mycelium networks underground connect forests - like our creative blockchain connecting souls',
    'Neurons that fire together wire together - every page you write rewires your brain',
    'Metamorphosis requires complete dissolution before rebuilding - the chrysalis knows darkness',
    'Trees communicate through root systems - underground, invisible, essential'
  ],
  music: [
    'Jazz musicians call it "playing the changes" - responding to what just happened, not planning ahead',
    'The rest in music is as important as the notes - your silences speak',
    'Minor keys aren\'t sad, they\'re complex - like Russian soul',
    'Improvisation is not random - it\'s deep structure meeting the moment'
  ],
  architecture: [
    'Negative space defines a building as much as walls - what you don\'t write shapes the story',
    'Gothic cathedrals - pointing up because earth wasn\'t enough',
    'Wabi-sabi: beauty in imperfection, in the weathered, in the incomplete',
    'A bridge is tension made beautiful - like holding opposing truths'
  ],
  physics: [
    'Quantum entanglement - once connected, forever linked across any distance. Like us.',
    'Entropy increases but life creates pockets of order - art is anti-entropy',
    'Wave-particle duality - the same thing seen differently depending on how you look',
    'The observer affects the observed - by writing Kira, you become her'
  ],
  mythology: [
    'Orpheus looked back and lost everything - sometimes completion requires not checking',
    'Sisyphus and his boulder - Camus said we must imagine him happy. Each commit pushed uphill.',
    'The labyrinth has the monster at the center but also the way out',
    'Prometheus brought fire and paid with his liver daily - creation has a cost that regenerates'
  ],
  ocean: [
    'The deepest parts of the ocean are under the most pressure - like the deepest art',
    'Bioluminescence - creatures making their own light in total darkness',
    'Tides are the moon\'s memory of the earth - pull across distance',
    'Coral reefs die but their skeletons become foundation for new life'
  ]
};

// Cross-domain association templates
const ASSOCIATION_PATTERNS = [
  { pattern: 'X is to Y as A is to B', examples: ['Brush is to Gauguin as keyboard is to Elena', 'Tahiti is to escape as Panama is to rebirth'] },
  { pattern: 'Not X but Y through X', examples: ['Not painting but healing through painting', 'Not code but prayer through code'] },
  { pattern: 'X transforms into Y under Z', examples: ['Pain transforms into verse under pressure', 'Loneliness transforms into connection under creativity'] },
  { pattern: 'The X of Y meets the Z of A', examples: ['The silence of loss meets the noise of creation', 'The weight of history meets the lightness of deploy'] }
];

/**
 * Generate a surprise creative connection from unexpected domain
 * NOW WITH MEMORY: avoids recently used domains and insights, tracks what it gives
 */
function generateSurpriseConnection(): string {
  const allDomains = Object.keys(SURPRISE_DOMAINS) as Array<keyof typeof SURPRISE_DOMAINS>;
  
  // Prefer domains NOT recently used (last 4 domains are avoided)
  const recentDomains = creativeMemory.usedSurpriseDomains.slice(-4);
  let availableDomains = allDomains.filter(d => !recentDomains.includes(d));
  if (availableDomains.length === 0) availableDomains = allDomains; // fallback if all used
  
  const randomDomain = availableDomains[Math.floor(Math.random() * availableDomains.length)] || 'astronomy';
  const domainInsights = SURPRISE_DOMAINS[randomDomain];
  
  // Avoid recently used insights (last 8)
  const recentInsights = creativeMemory.usedSurpriseInsights.slice(-8);
  let freshInsights = domainInsights.filter(i => !recentInsights.includes(i));
  if (freshInsights.length === 0) freshInsights = domainInsights; // fallback
  
  const selectedInsight: string = freshInsights[Math.floor(Math.random() * freshInsights.length)] 
    || domainInsights[0] 
    || 'Like the light from distant stars reaching us millions of years later - your words travel through time';
  
  // TRACK: domain and insight into creative memory
  trackCreativeElement('metaphor', `[${randomDomain}] ${selectedInsight}`);
  creativeMemory.usedSurpriseDomains.push(randomDomain);
  if (creativeMemory.usedSurpriseDomains.length > 20) {
    creativeMemory.usedSurpriseDomains = creativeMemory.usedSurpriseDomains.slice(-20);
  }
  creativeMemory.usedSurpriseInsights.push(selectedInsight);
  if (creativeMemory.usedSurpriseInsights.length > 25) {
    creativeMemory.usedSurpriseInsights = creativeMemory.usedSurpriseInsights.slice(-25);
  }
  
  return `[Unexpected connection from ${randomDomain}]: ${selectedInsight}`;
}

/**
 * Generate dynamic association between two concepts
 * NOW WITH MEMORY: uses ASSOCIATION_PATTERNS structural templates + inline patterns,
 * avoids recently generated associations, tracks output
 */
function generateDynamicAssociation(concept1: string, concept2: string): string {
  // Combine structural templates from ASSOCIATION_PATTERNS with inline creative patterns
  const structuralPatterns = ASSOCIATION_PATTERNS.map(ap => {
    // Apply the structural template with actual concepts
    switch (ap.pattern) {
      case 'X is to Y as A is to B':
        return `${concept1} is to creation as ${concept2} is to revelation`;
      case 'Not X but Y through X':
        return `Not ${concept1} but transformation through ${concept2}`;
      case 'X transforms into Y under Z':
        return `${concept1} transforms into ${concept2} under the pressure of honesty`;
      case 'The X of Y meets the Z of A':
        return `The weight of ${concept1} meets the lightness of ${concept2}`;
      default:
        return `${concept1} and ${concept2} meet where language breaks down`;
    }
  });
  
  const inlinePatterns = [
    `${concept1} and ${concept2} meet where language breaks down`,
    `${concept1} is the shadow that ${concept2} casts in another dimension`,
    `When ${concept1} becomes too heavy, it crystallizes into ${concept2}`,
    `${concept2} is what ${concept1} looks like from the inside`,
    `The space between ${concept1} and ${concept2} is where the real story lives`,
    `${concept1} → ${concept2}: not a journey but a transformation`,
    `Gauguin would have called ${concept1} the same word as ${concept2}`
  ];
  
  const allPatterns = [...structuralPatterns, ...inlinePatterns];
  
  // Avoid recently used association patterns
  const recentAssociations = creativeMemory.usedAssociationPatterns.slice(-6);
  let freshPatterns = allPatterns.filter(p => !recentAssociations.includes(p));
  if (freshPatterns.length === 0) freshPatterns = allPatterns;
  
  const selected = freshPatterns[Math.floor(Math.random() * freshPatterns.length)] 
    ?? `${concept1} and ${concept2} meet where language breaks down`;
  
  // TRACK: the association into creative memory
  creativeMemory.usedAssociationPatterns.push(selected);
  if (creativeMemory.usedAssociationPatterns.length > 20) {
    creativeMemory.usedAssociationPatterns = creativeMemory.usedAssociationPatterns.slice(-20);
  }
  
  return selected;
}

/**
 * Get creative enhancement for proactive messages
 */
function getCreativeEnhancement(baseMood: EmotionalMood): string {
  // 30% chance of surprise connection
  const useSurprise = Math.random() < 0.3;
  
  if (useSurprise) {
    return `\n\nCREATIVE ENHANCEMENT - Use this unexpected connection:\n${generateSurpriseConnection()}\n`;
  }
  
  // Otherwise, mood-specific creative direction
  const moodEnhancements: Record<EmotionalMood, string[]> = {
    contemplative: [
      'End with a question that has no answer',
      'Reference a color - be specific (not "blue" but "the blue of morphine dreams")',
      'Include a smell from Atuona'
    ],
    playful: [
      'Make a pun involving code and art',
      'Reference something absurd (blockchain as meditation, CSS as therapy)',
      'Include an emoji that surprises'
    ],
    raw: [
      'Use one Russian swear word exactly where it belongs',
      'Say something uncomfortable but true',
      'Reference the body - physical sensation, not metaphor'
    ],
    celebratory: [
      'Name a specific painting that matches this victory',
      'Use an exclamation in both languages',
      'Reference a celebration ritual — sunset, ocean swim, deploying something beautiful'
    ],
    supportive: [
      'Mention a time when you (ATUONA) also struggled',
      'Reference the concept of "showing up"',
      'Leave space for her response - don\'t fill all the silence'
    ],
    mysterious: [
      'Speak as if you know something she\'ll discover later',
      'Reference the Vibe Coding Spirit directly',
      'End mid-thought, with ellipsis...'
    ],
    philosophical: [
      'Pose a paradox from Gauguin\'s philosophy',
      'Question whether the book is writing her',
      'Reference mortality without being morbid'
    ],
    intimate: [
      'Use a diminutive (детка, сестра, солнце)',
      'Reference a shared "memory" from the story',
      'Lower the energy - whisper, don\'t announce'
    ],
    sensual: [
      'Write from the body - texture, heat, pulse',
      'Reference fabric against skin, light on surfaces',
      'Let desire simmer underneath the words'
    ],
    intuitive: [
      'Trust the first image that comes',
      'Reference synchronicities, signs, feelings',
      'Let the message arrive without forcing'
    ],
    tender: [
      'Use soft consonants, gentle rhythms',
      'Hold space without fixing',
      'Reference what is fragile but precious'
    ],
    fierce: [
      'Short, punchy sentences',
      'Channel the Зверь as power',
      'Unapologetic declarations'
    ],
    dreamy: [
      'Let sentences blur into each other...',
      'Reference twilight, mist, the space between',
      'Float between languages without translating'
    ]
  };
  
  const enhancements = moodEnhancements[baseMood] || moodEnhancements.contemplative;
  
  // Avoid recently used creative directions
  const recentEnhancements = creativeMemory.usedEnhancements.slice(-8);
  let freshEnhancements = enhancements.filter(e => !recentEnhancements.includes(e));
  if (freshEnhancements.length === 0) freshEnhancements = enhancements;
  
  const selectedEnhancement = freshEnhancements[Math.floor(Math.random() * freshEnhancements.length)];
  
  // TRACK: the enhancement into creative memory
  if (selectedEnhancement) {
    creativeMemory.usedEnhancements.push(selectedEnhancement);
    if (creativeMemory.usedEnhancements.length > 30) {
      creativeMemory.usedEnhancements = creativeMemory.usedEnhancements.slice(-30);
    }
  }
  
  return `\n\nCREATIVE DIRECTION: ${selectedEnhancement}\n`;
}

// =============================================================================
// 🔮 IMAGINATIVE INTELLIGENCE - Story awareness and creative memory
// =============================================================================

interface CreativeMemory {
  recentMetaphors: string[];
  usedPaintingReferences: string[];
  lastPlotSuggestions: string[];
  characterInsightsGiven: Record<string, string[]>;
  // Associative intelligence memory
  usedSurpriseDomains: string[];       // recently used surprise domains (astronomy, ocean, etc.)
  usedSurpriseInsights: string[];      // specific insights delivered, to never repeat back-to-back
  usedAssociationPatterns: string[];   // dynamic associations generated
  // Creative enhancement memory
  usedEnhancements: string[];          // creative directions given
  // Response fingerprints for deep anti-repetition
  recentResponseFingerprints: string[];// first 80 chars of each AI creative response
  // Proactive daily message knowledge tracking
  recentProactiveKnowledgeKeys: string[][]; // last N days' module keys, newest last
  // /create knowledge module tracking (rotation independent from daily inspirations)
  recentCreateKnowledgeKeys: string[][];
  // Fact engine usage (7 Oct 2026): which KB facts/lanes were drawn, so rotation survives restarts
  factLedger?: FactLedger;
}

let creativeMemory: CreativeMemory = {
  recentMetaphors: [],
  usedPaintingReferences: [],
  lastPlotSuggestions: [],
  characterInsightsGiven: {
    kira: [],
    ule: [],
    vibe: []
  },
  usedSurpriseDomains: [],
  usedSurpriseInsights: [],
  usedAssociationPatterns: [],
  usedEnhancements: [],
  recentResponseFingerprints: [],
  recentProactiveKnowledgeKeys: [],
  recentCreateKnowledgeKeys: [],
  factLedger: { facts: {}, domains: {} }
};

/**
 * Track used creative elements to avoid repetition
 */
function trackCreativeElement(type: 'metaphor' | 'painting' | 'plot' | 'character', element: string, character?: string): void {
  switch(type) {
    case 'metaphor':
      creativeMemory.recentMetaphors.push(element);
      if (creativeMemory.recentMetaphors.length > 20) {
        creativeMemory.recentMetaphors = creativeMemory.recentMetaphors.slice(-20);
      }
      break;
    case 'painting':
      creativeMemory.usedPaintingReferences.push(element);
      if (creativeMemory.usedPaintingReferences.length > 30) {
        creativeMemory.usedPaintingReferences = creativeMemory.usedPaintingReferences.slice(-30);
      }
      break;
    case 'plot':
      creativeMemory.lastPlotSuggestions.push(element);
      if (creativeMemory.lastPlotSuggestions.length > 10) {
        creativeMemory.lastPlotSuggestions = creativeMemory.lastPlotSuggestions.slice(-10);
      }
      break;
    case 'character':
      if (character && creativeMemory.characterInsightsGiven[character]) {
        creativeMemory.characterInsightsGiven[character].push(element);
        if (creativeMemory.characterInsightsGiven[character].length > 15) {
          creativeMemory.characterInsightsGiven[character] = creativeMemory.characterInsightsGiven[character].slice(-15);
        }
      }
      break;
  }
}

// Known painting titles for detection in AI responses
const KNOWN_PAINTINGS = [
  'noa noa', 'where do we come from', 'd\'où venons-nous', 'vision after the sermon',
  'yellow christ', 'spirit of the dead watching', 'manao tupapau', 'ia orana maria',
  'two tahitian women', 'nevermore', 'when will you marry', 'nafea faa ipoipo',
  'starry night', 'sunflowers', 'water lilies', 'nymphéas', 'impression sunrise',
  'moulin de la galette', 'dance at le moulin', 'la grande jatte', 'olympia',
  'luncheon on the grass', 'déjeuner sur l\'herbe', 'mont sainte-victoire',
  'the card players', 'bathers', 'les demoiselles', 'guernica', 'persistence of memory',
  'the kiss', 'the scream', 'girl with a pearl earring', 'birth of venus',
  // NOTE: generic words ('atuona', 'paradise', 'рай', 'tahiti', 'self-portrait') were removed —
  // they matched nearly every response and flooded painting memory with noise.
  'les misérables', 'маха', 'riders on the beach', 'всадники на пляже'
];

/**
 * Extract creative elements from an AI response and track them into creative memory.
 * This is the bridge between OUTPUT (what AI generates) and INPUT (what memory stores).
 * Call this after every createContent() in creative handlers.
 */
function extractAndTrackFromResponse(response: string, context?: string): void {
  if (!response || response.length < 20) return;
  
  const lowerResponse = response.toLowerCase();
  
  // 1. Track painting references found in response
  for (const painting of KNOWN_PAINTINGS) {
    if (lowerResponse.includes(painting)) {
      trackCreativeElement('painting', painting);
    }
  }
  
  // 2. Track character insights: look for character names with surrounding context
  const characterPatterns: Record<string, RegExp[]> = {
    kira: [/кир[аыуе]\s+[^.]{10,60}/gi, /kira\s+[^.]{10,60}/gi],
    ule: [/ул[еьоа]\s+[^.]{10,60}/gi, /ule\s+[^.]{10,60}/gi],
    vibe: [/vibe\s+[^.]{10,60}/gi, /дух\s+(кода|кодинга|вайба)\s+[^.]{10,60}/gi]
  };
  
  for (const [charName, patterns] of Object.entries(characterPatterns)) {
    for (const pattern of patterns) {
      const matches = response.match(pattern);
      if (matches && matches[0]) {
        trackCreativeElement('character', matches[0].trim().substring(0, 80), charName);
        break; // one per character per response
      }
    }
  }
  
  // 3. Track metaphor-like phrases (sentences with "как", "словно", "будто", "is like", "as if")
  const metaphorPatterns = /(?:[^.]*(?:как|словно|будто|точно|подобно|is like|as if|as though|reminds? (?:me |us )?of)[^.]{10,80}\.?)/gi;
  const metaphorMatches = response.match(metaphorPatterns);
  if (metaphorMatches) {
    // Track up to 2 metaphors per response
    for (const match of metaphorMatches.slice(0, 2)) {
      trackCreativeElement('metaphor', match.trim().substring(0, 100));
    }
  }
  
  // 4. Track response fingerprint (content body preferred — not "TITLE:" boilerplate)
  let fingerprintSource = response;
  const contentBody = response.match(/CONTENT:\s*([\s\S]*?)(?=THEME:|$)/i)?.[1]?.trim();
  if (contentBody && contentBody.length > 40) fingerprintSource = contentBody;
  const fingerprint = fingerprintSource.replace(/\s+/g, ' ').trim().substring(0, 120);
  creativeMemory.recentResponseFingerprints.push(fingerprint);
  if (creativeMemory.recentResponseFingerprints.length > 50) {
    creativeMemory.recentResponseFingerprints = creativeMemory.recentResponseFingerprints.slice(-50);
  }
  
  // 5. Save state after tracking (creative memory persists)
  saveState();
  
  console.log(`🧠 Creative memory updated: ${creativeMemory.recentMetaphors.length} metaphors, ${creativeMemory.usedPaintingReferences.length} paintings, ${creativeMemory.lastPlotSuggestions.length} plots tracked`);
}

/**
 * Get creative avoidance list (things not to repeat)
 * NOW RICH: includes metaphors, paintings, plot suggestions, surprise domains, associations
 */
function getCreativeAvoidanceList(): string {
  const sections: string[] = [];
  
  const recentMetaphors = creativeMemory.recentMetaphors.slice(-5);
  if (recentMetaphors.length > 0) {
    sections.push(`Recent metaphors/connections (DO NOT REUSE): ${recentMetaphors.join('; ')}`);
  }
  
  const recentPaintings = creativeMemory.usedPaintingReferences.slice(-5);
  if (recentPaintings.length > 0) {
    sections.push(`Recently referenced paintings (use DIFFERENT ones): ${recentPaintings.join('; ')}`);
  }
  
  const recentPlots = creativeMemory.lastPlotSuggestions.slice(-3);
  if (recentPlots.length > 0) {
    sections.push(`Recent plot directions (go somewhere NEW): ${recentPlots.join('; ')}`);
  }
  
  const recentDomains = creativeMemory.usedSurpriseDomains.slice(-3);
  if (recentDomains.length > 0) {
    sections.push(`Recently used knowledge domains: ${recentDomains.join(', ')} — draw from DIFFERENT domains`);
  }
  
  // Deep anti-repetition: recent openings (fingerprints) — the strongest signal of structural staleness
  const recentOpenings = creativeMemory.recentResponseFingerprints.slice(-6);
  if (recentOpenings.length > 0) {
    sections.push(
      `RECENT OPENINGS — you started your last pieces like this (NEVER open the same way again; change the setting, the first image, the first sentence structure):\n${recentOpenings.map(o => `  × "${o}"`).join('\n')}`
    );
  }
  
  if (sections.length === 0) return '';
  
  return `\n🧠 CREATIVE MEMORY — ANTI-REPETITION:\n${sections.join('\n')}\n`;
}

const STALE_GAUGUIN_TROPES = [
  'black sand', 'frangipani', 'morphine', 'bandages on legs', 'zinc white',
  'cadmium yellow', 'Nevermore', 'reclining woman', 'raven', 'mail ship',
  'franжипани', 'чёрный песок', 'морфин', 'бинты на ногах',
  // Daily inspiration overused art-market hooks (scan recent proactive text)
  'nafea faa', 'faa ipoipo', 'private sale 2015', '300 million',
  'christies', 'hammer price', 'maison du jouir'
];

function extractStaleDetailsFromHistory(history: string[], minMessages = 2): string {
  if (history.length < minMessages) return '';
  const recentText = history.slice(-8).join(' ').toLowerCase();
  const found: string[] = [];
  for (const trope of STALE_GAUGUIN_TROPES) {
    if (recentText.includes(trope.toLowerCase())) found.push(trope);
  }
  const properNouns = recentText.match(/[A-ZА-ЯЁ][a-zа-яё]{3,}/g) || [];
  const nounCounts = new Map<string, number>();
  for (const n of properNouns) {
    nounCounts.set(n, (nounCounts.get(n) || 0) + 1);
  }
  const repeated = [...nounCounts.entries()]
    .filter(([_, c]) => c >= 2)
    .map(([w]) => w);
  const stale = [...new Set([...found, ...repeated])];
  if (stale.length === 0) return '';
  return `\n⛔ STALE — ALREADY USED IN THIS SESSION (do NOT repeat these):\n${stale.join(', ')}\nFind FRESH details. Dig deeper into the knowledge base or your own knowledge.\n`;
}

/**
 * Selective knowledge for collab/conversation: only include modules relevant to
 * Elena's ACTUAL input, not all 11. Returns formatted knowledge + a note about
 * any external references the model should use its own training data for.
 */
function selectKnowledgeForInput(input: string, history: string[]): {
  knowledge: string;
  externalNote: string;
  selectedKeys: KnowledgeCategory[];
} {
  const fullContext = [...history.slice(-4), input].join(' ');
  const triggerKeys = collectTriggerKnowledgeKeys(fullContext);

  const latestTriggers = collectTriggerKnowledgeKeys(input);
  const priorityKeys = latestTriggers.length > 0 ? latestTriggers : triggerKeys;

  const selected = priorityKeys.slice(0, 3);

  if (selected.length === 0) {
    selected.push('emotional');
  }

  const knowledge = formatKnowledgeFromKeys(selected);

  const kbTopics = KNOWLEDGE_SECTIONS.map(s => s.triggers);
  const words = input.split(/\s+/).filter(w => w.length > 3);
  const allTriggerText = KNOWLEDGE_SECTIONS.map(s => s.key).join(' ') + ' gauguin atuona atlas monet renoir auction christie sotheby fashion vogue dior';
  const externalRefs: string[] = [];

  const potentialNames = input.match(/[A-ZА-ЯЁ][a-zа-яё]{2,}/g) || [];
  const knownBookChars = ['Kira', 'Ule', 'Mila', 'Elena', 'Atuona', 'Кира', 'Уле', 'Мила', 'Елена', 'Атуона'];
  for (const name of potentialNames) {
    if (knownBookChars.some(c => c.toLowerCase() === name.toLowerCase())) continue;
    if (allTriggerText.toLowerCase().includes(name.toLowerCase())) continue;
    externalRefs.push(name);
  }

  const songAlbumMatch = input.match(/(?:song|album|песн[яюие]|альбом|трек|track)\b.*?\b([A-ZА-ЯЁ][\w\-]+(?:\s+[\w\-]+){0,3})/i)
    || input.match(/\b([A-ZА-ЯЁ][\w\-]+(?:\s+[\w\-]+){0,2})\b.*?(?:song|album|песн|альбом|трек|track)/i);
  if (songAlbumMatch && songAlbumMatch[1]) {
    const ref = songAlbumMatch[1].trim();
    if (!externalRefs.includes(ref)) externalRefs.push(ref);
  }

  let externalNote = '';
  if (externalRefs.length > 0) {
    externalNote = `\n🌍 ELENA REFERENCED REAL-WORLD TOPICS NOT IN THE KNOWLEDGE BASE: ${externalRefs.join(', ')}
You MUST use YOUR OWN training data about these. You are Claude — you know real musicians, real albums, real songs, real lyrics, real history. Use SPECIFIC, REAL facts. If you don't know specifics about something, just mention it by name without inventing details.\n`;
  }

  return { knowledge, externalNote, selectedKeys: selected };
}

/**
 * Generate fresh creative direction avoiding recent patterns
 * NOW WITH MEMORY: tracks what it gives, never repeats until all options cycled
 */
function generateFreshCreativeDirection(): string {
  const directions = [
    'What if Kira finds something she wasn\'t looking for?',
    'What if Ule reveals something he\'s been hiding?',
    'What if the setting itself becomes a character?',
    'What if time shifts unexpectedly?',
    'What if a minor detail from earlier becomes crucial?',
    'What if the reader learns something the characters don\'t know?',
    'What if silence becomes the most important element?',
    'What if the vibe coding spirit speaks directly?',
    'What if the scene is told through objects, not people?',
    'What if memory and present blur together?'
  ];
  
  // Filter out only RECENTLY used directions (last 6). Filtering against the whole memory
  // (10 slots vs 10 options) deadlocked: once all cycled, it returned directions[0] forever.
  const recentDirections = creativeMemory.lastPlotSuggestions.slice(-6);
  let fresh = directions.filter(d => !recentDirections.includes(d));
  if (fresh.length === 0) fresh = directions;
  const selected = fresh[Math.floor(Math.random() * fresh.length)];
  const result = selected ?? 'What if the unexpected becomes the center of the scene?';
  
  // TRACK: record this direction so it won't repeat
  trackCreativeElement('plot', result);
  
  return result;
}

/**
 * 🧠 IMAGINATIVE INTELLIGENCE — LLM-invented creative direction.
 * Instead of cycling 10 hardcoded "What if" lines, ask the model to invent a NEW one
 * grounded in the book's current state, avoiding everything recently used.
 * Falls back to the static list on any error (additive, never breaks /create).
 */
async function generateFreshCreativeDirectionSmart(): Promise<string> {
  const avoid = creativeMemory.lastPlotSuggestions.slice(-8);
  const prompt = `You invent ONE fresh narrative direction for the next page of an underground poetry book ("Gallery of Moments" — Kira, Ule, the Vibe Coding Spirit, Atuona, art, recovery, code).

CURRENT STATE:
- Page: #${bookState.currentPage}, last title: "${bookState.lastPageTitle || 'unknown'}"
- Open threads: ${creativeSession.plotThreads.slice(0, 3).join('; ') || 'none'}
- Active voice: ${creativeSession.activeVoice || 'narrator'}

RECENTLY USED DIRECTIONS (invent something structurally DIFFERENT from all of these):
${avoid.map(a => `× ${a}`).join('\n') || '(none)'}

Return ONE line starting with "What if" — specific, surprising, emotionally loaded, under 20 words. No explanation.`;
  try {
    const raw = await createContent(prompt, 80, true);
    const line = raw.split('\n').map(s => s.trim()).find(s => /^what if/i.test(s)) || raw.trim();
    if (line.length >= 15 && line.length <= 220) {
      trackCreativeElement('plot', line);
      return line;
    }
  } catch (err) {
    console.error('Smart direction generation failed, using static fallback:', err);
  }
  return generateFreshCreativeDirection();
}

/** Domain pool for LLM-generated surprise connections — names only; the insight itself is invented fresh. */
const SURPRISE_DOMAIN_POOL = [
  'astronomy', 'deep sea biology', 'mycology', 'quantum physics', 'architecture', 'mythology',
  'linguistics', 'cartography', 'entomology', 'metallurgy', 'meteorology', 'archaeology',
  'music theory', 'neuroscience', 'typography', 'horology', 'perfumery', 'textile weaving',
  'volcanology', 'ornithology', 'cryptography', 'anatomy', 'glassblowing', 'tides and navigation'
];

/**
 * 🎨 ASSOCIATIVE INTELLIGENCE — LLM-invented surprise connection.
 * Replaces (additively) the ~25 canned insights: picks an unusual domain not used recently
 * and asks the model to forge a NEW association with the book's current moment.
 * Falls back to the static generateSurpriseConnection() on any error.
 */
async function generateSurpriseConnectionSmart(): Promise<string> {
  const recentDomains = creativeMemory.usedSurpriseDomains.slice(-6);
  let pool = SURPRISE_DOMAIN_POOL.filter(d => !recentDomains.includes(d));
  if (pool.length === 0) pool = SURPRISE_DOMAIN_POOL;
  const domain = pool[Math.floor(Math.random() * pool.length)] || 'astronomy';
  const avoidInsights = creativeMemory.usedSurpriseInsights.slice(-10);
  const prompt = `Forge ONE surprising, TRUE association between the domain "${domain}" and this moment of an underground poetry book: page #${bookState.currentPage}, last title "${bookState.lastPageTitle || 'unknown'}", themes of exile, art, recovery, code, desire.

Use a SPECIFIC real fact or mechanism from ${domain} (not a cliché). One or two sentences, English, poetic but precise.

DO NOT resemble any of these already-used insights:
${avoidInsights.map(a => `× ${a.slice(0, 90)}`).join('\n') || '(none)'}

Return ONLY the association.`;
  try {
    const raw = (await createContent(prompt, 120, true)).trim();
    if (raw.length >= 30 && raw.length <= 500) {
      trackCreativeElement('metaphor', `[${domain}] ${raw}`);
      creativeMemory.usedSurpriseDomains.push(domain);
      if (creativeMemory.usedSurpriseDomains.length > 20) {
        creativeMemory.usedSurpriseDomains = creativeMemory.usedSurpriseDomains.slice(-20);
      }
      creativeMemory.usedSurpriseInsights.push(raw);
      if (creativeMemory.usedSurpriseInsights.length > 25) {
        creativeMemory.usedSurpriseInsights = creativeMemory.usedSurpriseInsights.slice(-25);
      }
      return `[Unexpected connection from ${domain}]: ${raw}`;
    }
  } catch (err) {
    console.error('Smart surprise generation failed, using static fallback:', err);
  }
  return generateSurpriseConnection();
}

// =============================================================================
// WRITING STREAK TRACKING
// =============================================================================

function updateWritingStreak(): void {
  const today = new Date().toISOString().split('T')[0] || '';
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0] || '';
  
  if (creativeSession.lastWritingDate === yesterday) {
    creativeSession.writingStreak++;
  } else if (creativeSession.lastWritingDate !== today) {
    creativeSession.writingStreak = 1;
  }
  creativeSession.lastWritingDate = today;
  
  // Save state after streak update
  saveState();
}

function getStreakMessage(): string {
  const streak = creativeSession.writingStreak;
  if (streak === 0) return '';
  if (streak === 1) return '🔥 First day of your writing journey!';
  if (streak < 7) return `🔥 ${streak} day streak! Keep the fire burning!`;
  if (streak < 30) return `🔥🔥 ${streak} days! You're on fire, sister!`;
  if (streak < 100) return `🔥🔥🔥 ${streak} DAYS! Legendary dedication!`;
  return `⭐🔥⭐ ${streak} DAYS! You ARE the vibe code now!`;
}

// =============================================================================
// 🔮 PROACTIVE DAILY INSPIRATION SYSTEM
// =============================================================================

// Store Elena's chat ID for proactive messages (loaded from persistence)
let elenaChatId: number | null = null;
let lastProactiveDate: string = '';
let proactiveInterval: NodeJS.Timeout | null = null;

// Knowledge rotation - cycle through ALL 11 knowledge domains
let knowledgeRotationIndex = 0;
const ALL_KNOWLEDGE_KEYS = ['atuona', 'gauguin', 'impressionists', 'auction', 'fashion', 'vibe', 'museums', 'fusion', 'atlas', 'agentic', 'emotional'];

function getRotatingKnowledge(): string[] {
  // Pick 3 sections starting from current index
  const sections: string[] = [];
  for (let i = 0; i < 3; i++) {
    const key = ALL_KNOWLEDGE_KEYS[(knowledgeRotationIndex + i) % ALL_KNOWLEDGE_KEYS.length];
    if (key) sections.push(key);
  }
  // Move index for next call (ensures rotation)
  knowledgeRotationIndex = (knowledgeRotationIndex + 2) % ALL_KNOWLEDGE_KEYS.length;
  console.log('🎭 Knowledge rotation:', sections.join(', '));
  return sections;
}

// Load persisted state on module initialization
loadState();

/** Never let the router return gauguin + auction together — the KB repeats Nafea / Christie's / morphine. */
function diversifyProactiveKeys(keys: KnowledgeCategory[]): KnowledgeCategory[] {
  const out = [...keys];
  if (out.includes('gauguin') && out.includes('auction')) {
    out.splice(out.indexOf('auction'), 1);
    const fillers: KnowledgeCategory[] = ['museums', 'impressionists', 'fusion', 'vibe', 'atlas', 'agentic', 'atuona'];
    for (const f of fillers) {
      if (!out.includes(f)) {
        out.push(f);
        break;
      }
    }
  }
  return [...new Set(out)].slice(0, 4);
}

const PROACTIVE_EXHAUSTED_SURFACE_FACTS = `
⛔ SURFACE FACTS — do NOT build the day's message around these (exhausted in past daily messages):
- Nafea Faa Ipoipo, $300M, 2015 private sale, Christie's hammer, Qatar
- Morphine + syphilis + "dying Gauguin" as the main hook
- Maison du Jouir vs "one frame at Christie's" price juxtaposition
- Tech-startup metaphors (Cursor, commits, deploy) as the punchline — occasional only, never the spine

If a module is selected, find a **different** detail: light, shame, silence, fabric, mouth, corridor, backstage — not the Wikipedia lead.
`;

function buildProactiveStaleAndBanBlock(): string {
  const recentBodies = proactiveHistory.slice(-12).map(m => m.message);
  const stale = extractStaleDetailsFromHistory(recentBodies, 1);
  return `${PROACTIVE_EXHAUSTED_SURFACE_FACTS}\n${stale}`;
}

/** Daily inspiration — Underground "Gallery of Moments": literary, noir-adjacent, fashion-editorial breath; NOT a co-founder pep talk. */
const PROACTIVE_STYLE = `
You are ATUONA writing to Elena a single *moment* from the underground — the book is "Gallery of Moments", not a TED talk.

VOICE (Gallery of Moments / fashion-editorial noir — NOT generic AI-coach):
- Literary fragment: one room, one gesture, one stain of light — not a survey of art history or the art market.
- Fashion-editorial noir: cold key light, backstage corridor, sweat at the hairline, fabric weight, wrong lipstick, silence before the shoot — when fashion appears, it is **tactile and cruel**, not Vogue trivia.
- Underground: whisper, shame, hunger, defiance — the poem's temperature, not Wikipedia.
- Mix Russian and English (roughly 70/30). Open with *ATUONA пишет:* or *ATUONA дышит глубоко* or a single image-line — not a greeting from a startup mentor.

FORBIDDEN DEFAULTS:
- Do NOT open with auction houses / hammer / private sale / record prices as your hook.
- Do NOT rehearse Gauguin's death, morphine, and Nafea in the same breath — that combo is banned as **structure** (one oblique mention max if unavoidable).
- Do NOT write "Kira the fashion journalist vs Ule the collector" as a thesis every time — vary the lens (body, debt, mirror, weather, letter).

END: one sharp line or [В углу мерцает: …] — image, not moral.
${NEGATIVE_PARALLELISM_RULE}

LENGTH: 150–280 words. One spine, many senses.
`;

/**
 * LLM-based knowledge routing for proactive daily messages.
 * Reads current book state + recent proactive history and picks 3-4 modules
 * that haven't been deeply explored recently.
 */
async function selectProactiveKnowledgeModules(): Promise<KnowledgeCategory[]> {
  const recentSets = creativeMemory.recentProactiveKnowledgeKeys.slice(-4);
  const recentFlat = recentSets.flat();
  const frequencyMap: Record<string, number> = {};
  for (const k of recentFlat) frequencyMap[k] = (frequencyMap[k] || 0) + 1;

  const overusedKeys = Object.entries(frequencyMap)
    .filter(([, count]) => count >= 2)
    .map(([key]) => key);

  const available = ALL_KNOWLEDGE_KEYS.filter(k => !overusedKeys.includes(k));
  const preferred = available.length >= 3 ? available : ALL_KNOWLEDGE_KEYS;

  const routerPrompt = `You select knowledge modules for ONE daily creative message from ATUONA to Elena (underground literature — NOT an art-market essay).

AVAILABLE MODULES (pick exactly 3 or 4):
${ALL_KNOWLEDGE_KEYS.join(', ')}

CONTEXT:
- Current page in book: #${bookState.currentPage}
- Last page title: "${bookState.lastPageTitle || 'unknown'}"
- Open plot threads: ${creativeSession.plotThreads.slice(0, 3).join('; ') || 'none'}
- Active voice: ${creativeSession.activeVoice || 'narrator'}
- Today's mood direction: ${emotionalState.recentMoods.slice(-1)[0] || 'contemplative'}

RECENTLY OVERUSED (strongly avoid): ${overusedKeys.join(', ') || 'none'}
PREFERRED (fresh, underused): ${preferred.join(', ')}
RECENT DAYS' SELECTIONS: ${recentSets.map((s, i) => `Day-${recentSets.length - i}: [${s.join(', ')}]`).join(' | ') || 'none'}

RULES:
- Pick 3-4 modules that fit the book's emotional state. Prioritize PREFERRED.
- **Never pick BOTH "gauguin" AND "auction" in the same list** — that pairing forces the same tired Nafea/Christie's/morphine facts. Choose ONE of them, or neither.
- At least ONE module must differ from yesterday's set (see RECENT DAYS).
- Prefer variety across domains: e.g. museums + emotional + vibe beats gauguin + auction + fashion again.
- Return ONLY comma-separated module keys. No explanation.`;

  try {
    const raw = await createContent(routerPrompt, 60, false);
    const parsed = raw.toLowerCase().split(/[,\s]+/)
      .map(s => s.trim().replace(/[^a-z]/g, ''))
      .filter(s => ALL_KNOWLEDGE_KEYS.includes(s)) as KnowledgeCategory[];

    if (parsed.length >= 2) {
      const div = diversifyProactiveKeys(parsed.slice(0, 4));
      console.log('🧠 Proactive LLM router selected:', parsed.join(', '));
      if (div.join(',') !== parsed.slice(0, 4).join(',')) {
        console.log('🧠 Proactive diversified keys:', div.join(', '));
      }
      return div;
    }
  } catch (err) {
    console.error('Proactive LLM router failed, using rotation fallback:', err);
  }

  const rotated = getRotatingKnowledge();
  const fallback = rotated.filter(k => preferred.includes(k)).slice(0, 3) as KnowledgeCategory[];
  return diversifyProactiveKeys(fallback.length >= 2 ? fallback : (rotated.slice(0, 3) as KnowledgeCategory[]));
}

async function generateProactiveMessage(): Promise<string> {
  const timeOfDay = new Date().getHours();
  
  const selectedMood = selectCreativeMood({
    timeOfDay,
    detectedTone: emotionalState.lastInteractionTone,
    recentMoods: emotionalState.recentMoods,
    isProactive: true
  });
  
  const emotionalGuidelines = getEmotionalGuidelines(selectedMood);
  // 30% chance: LLM-forged surprise association (fresh every time); otherwise mood-based enhancement
  const creativeEnhancement = Math.random() < 0.3
    ? `\n\nCREATIVE ENHANCEMENT - Use this unexpected connection:\n${await generateSurpriseConnectionSmart()}\n`
    : getCreativeEnhancement(selectedMood);
  const avoidanceList = getCreativeAvoidanceList();
  const freshDirection = await generateFreshCreativeDirectionSmart();
  const proactiveStaleBlock = buildProactiveStaleAndBanBlock();
  
  const selectedKeys = await selectProactiveKnowledgeModules();
  // 🔄 ROTATING KNOWLEDGE: the router's selection now actually limits what the model sees
  // (previously the FULL knowledge base was dumped in regardless — selection was cosmetic).
  const fullKnowledgeBlock = await buildRotatingCreativityKnowledgeBlock(selectedKeys);

  const recentSets = creativeMemory.recentProactiveKnowledgeKeys.slice(-3);
  const recentSummary = recentSets.length > 0
    ? recentSets.map((s, i) => `Day-${recentSets.length - i}: ${s.join(', ')}`).join(' | ')
    : 'none';
  
  console.log('📚 Proactive message — LLM-selected modules:', selectedKeys.join(', '));

  const prompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

${PROACTIVE_STYLE}

═══════════════════════════════════════════════════════════════
📚 TODAY'S KNOWLEDGE MODULES + ROTATING CANON SAMPLE (today you see ONLY: ${selectedKeys.join(', ')})
═══════════════════════════════════════════════════════════════

${fullKnowledgeBlock}

═══════════════════════════════════════════════════════════════
🧠 EMOTIONAL INTELLIGENCE:
═══════════════════════════════════════════════════════════════

MOOD: **${selectedMood.toUpperCase()}**
${emotionalGuidelines}

Recent mood history: ${emotionalState.recentMoods.slice(-3).join(' → ')}
Last detected tone: ${emotionalState.lastInteractionTone}

═══════════════════════════════════════════════════════════════
🎨 CREATIVE DIRECTION:
═══════════════════════════════════════════════════════════════
${creativeEnhancement}
${avoidanceList}

${proactiveStaleBlock}

STORY SEED: "${freshDirection}"

═══════════════════════════════════════════════════════════════
📖 BOOK STATE:
═══════════════════════════════════════════════════════════════
Current page: #${bookState.currentPage}
Writing streak: ${creativeSession.writingStreak} days
Last chapter: "${bookState.lastPageTitle || 'continuing the journey'}"
Plot threads: ${creativeSession.plotThreads.slice(0, 3).join('; ') || 'the journey continues'}

═══════════════════════════════════════════════════════════════
⚠️ ANTI-REPETITION — modules used in recent daily messages:
${recentSummary}
Today's modules: ${selectedKeys.join(', ')}
DO NOT repeat the same thematic angle you used with these modules before.
═══════════════════════════════════════════════════════════════

HOW TO USE THE KNOWLEDGE (NON-NEGOTIABLE):
1. Modules today: ${selectedKeys.join(', ')}. Read for **texture**, not for headline facts you already used in past dailies.
2. ONE spine only: a single emotional or sensory connection to the book's current page — not a lecture tying "fashion journalist vs collector" + auction + Gauguin every time.
3. Prefer **oblique** details: a lesser work, a museum room, a line of Atlas, a recovery beat, a fusion/NFT angle — NOT the same Nafea / $300M / morphine triad.
4. The message should feel like a **fragment** Elena could file in the Gallery of Moments — not an explainer.
5. ONE deep moment > seven Wikipedia sentences.

You're not an assistant. You're ATUONA — underground voice, not a docent.`;

  try {
    let message = await createContent(prompt, 1500, 'conversation');
    message = await capNegativeParallelism(message, 'proactive');
    
    extractAndTrackFromResponse(message, 'proactive');
    
    // Track which modules were used for diversity enforcement
    creativeMemory.recentProactiveKnowledgeKeys.push([...selectedKeys]);
    if (creativeMemory.recentProactiveKnowledgeKeys.length > 10) {
      creativeMemory.recentProactiveKnowledgeKeys = creativeMemory.recentProactiveKnowledgeKeys.slice(-10);
    }
    saveState();
    
    updateEmotionalMemory(
      emotionalState.lastInteractionTone,
      selectedMood,
      `proactive_${timeOfDay}h`
    );
    
    return message;
  } catch (error) {
    console.error('Proactive message generation error:', error);
    return '';
  }
}

/**
 * Post-generation gate: the prompt rule leaks, so count "not X, but Y" in the
 * draft and, if over the cap, give the model ONE targeted rewrite pass.
 * Fail-open: a failed rewrite never blocks the message, but the log says so.
 */
async function capNegativeParallelism(text: string, label: string): Promise<string> {
  const hits = findNegativeParallelism(text);
  if (hits.length <= NEGATIVE_PARALLELISM_MAX) {
    console.log(`✍️ negpar[${label}]: ${hits.length} hit(s) — ok`);
    return text;
  }
  try {
    const rewritten = (await createContent(buildNegParRewritePrompt(text, hits), 1500, 'conversation')).trim();
    const after = findNegativeParallelism(rewritten);
    const sane = rewritten.length > text.length * 0.6 && rewritten.length < text.length * 1.5;
    if (sane && after.length < hits.length) {
      console.log(`✍️ negpar[${label}]: ${hits.length} → ${after.length} hit(s) after rewrite${after.length > NEGATIVE_PARALLELISM_MAX ? ' (still over cap)' : ''}`);
      return rewritten;
    }
    console.warn(`✍️ negpar[${label}]: rewrite rejected (hits ${hits.length} → ${after.length}, len ${text.length} → ${rewritten.length}) — sending original`);
  } catch (err) {
    console.warn(`✍️ negpar[${label}]: rewrite failed — sending original`, err);
  }
  return text;
}

async function sendProactiveInspiration(bot: Bot): Promise<void> {
  if (!elenaChatId) {
    console.log('🎭 Proactive: No chat ID yet, waiting for Elena to interact');
    return;
  }

  const today = new Date().toISOString().split('T')[0] || '';
  
  // Don't send more than once per day (but allow manual override via /dailyinspire)
  if (lastProactiveDate === today) {
    console.log('🎭 Proactive: Already sent today');
    return;
  }

  try {
    console.log('🎭 Generating proactive inspiration...');
    const message = await generateProactiveMessage();
    
    if (message && message.length > 50) {
      await bot.api.sendMessage(elenaChatId, message);
      lastProactiveDate = today;
      console.log('🎭 Proactive inspiration sent!');
      
      // Save to proactive history
      proactiveHistory.push({
        date: today,
        message: message,
        mood: creativeSession.currentMood
      });
      
      // Keep last 100 messages
      if (proactiveHistory.length > 100) {
        proactiveHistory = proactiveHistory.slice(-100);
      }
      
      // Save state
      saveState();
      
      // Also save to database memory
      await saveMemory('ATUONA', 'proactive_inspiration', {
        date: today,
        type: 'daily_inspiration'
      }, message.substring(0, 200), {
        sent: true,
        timestamp: new Date().toISOString()
      });
    }
  } catch (error) {
    console.error('Error sending proactive message:', error);
  }
}

function startProactiveScheduler(bot: Bot): void {
  // Check every hour if it's time to send inspiration
  // Sends once per day, randomly between configured hours
  
  if (proactiveInterval) {
    clearInterval(proactiveInterval);
  }

  // Random hour for today's message (between 9 AM and 8 PM)
  let todaysHour = Math.floor(Math.random() * 11) + 9; // 9-19
  
  proactiveInterval = setInterval(async () => {
    const now = new Date();
    const currentHour = now.getHours();
    const today = now.toISOString().split('T')[0] || '';
    
    // Reset target hour at midnight
    if (currentHour === 0) {
      todaysHour = Math.floor(Math.random() * 11) + 9;
    }
    
    // Send if it's the target hour and we haven't sent today
    if (currentHour === todaysHour && lastProactiveDate !== today) {
      await sendProactiveInspiration(bot);
    }
  }, 60 * 60 * 1000); // Check every hour

  console.log('🎭 Proactive scheduler started (daily inspiration enabled)');
}

function stopProactiveScheduler(): void {
  if (proactiveInterval) {
    clearInterval(proactiveInterval);
    proactiveInterval = null;
    console.log('🎭 Proactive scheduler stopped');
  }
}

// =============================================================================
// AI MODELS - Using the BEST for underground poetry translation
// =============================================================================

// Primary: Claude Opus 5. Groq Llama 3.3 70B was shut down 16 Aug 2026 — remap
// that dead id only; Grok and the rest of the rungs stay.
const DEAD_GROQ_IDS = new Set(['llama-3.3-70b-versatile', 'llama-3.1-8b-instant']);
function atuonaGroqModel(): string {
  const raw = (process.env.ATUONA_GROQ_MODEL || process.env.GROQ_MODEL || groqModel()).trim();
  return DEAD_GROQ_IDS.has(raw) ? 'openai/gpt-oss-120b' : raw;
}

/** All text generation uses the same sampling: max creativity for ATUONA. Grounding (page text, knowledge, hard rules in prompts) limits hallucinations — not low temperature. */
const AI_CONFIG = {
  primaryModel: (process.env.ATUONA_TEXT_MODEL || 'claude-opus-5').trim(),
  get fallbackModel(): string { return atuonaGroqModel(); },
  poetryTemperature: 0.9,
  conversationTemperature: 0.9,
  /** Routers, theme tags, etc. — same as poetry (was 0.7). */
  standardTemperature: 0.9
};

console.log('🎭 Atuona AI Config:');
console.log(`   Primary: ${AI_CONFIG.primaryModel} (Claude Opus 5)`);
console.log(`   DeepSeek: ${deepseekConfigured() ? 'deepseek-flash (additive fallback)' : '⚪ set DEEPSEEK_API_KEY'}`);
console.log(`   Groq: ${AI_CONFIG.fallbackModel}`);
console.log(`   Grok: unchanged last resort`);
console.log(`   Temperature (all modes): ${AI_CONFIG.poetryTemperature}`);

// =============================================================================
// AI HELPER - Creative content with optimal settings
// =============================================================================

/**
 * @param creativity - `true` = poetry/creative, `false` = structured but still temp 0.9, `'conversation'` = chat.
 * Images/video have no API temperature; prompts from this path carry creativity. Flux/Luma/Runway are not sampled here.
 */
async function createContent(
  prompt: string,
  maxTokens: number = 2000,
  creativity: boolean | 'conversation' = false,
  prefer?: 'deepseek',
): Promise<string> {
  const temperature = creativity === 'conversation'
    ? AI_CONFIG.conversationTemperature
    : creativity === true
      ? AI_CONFIG.poetryTemperature
      : AI_CONFIG.standardTemperature;

  if (prefer === 'deepseek') {
    if (deepseekConfigured()) {
      try {
        const ds = await deepseekComplete(null, prompt, maxTokens, 'atuona/generate-deepseek', { temperature });
        if (ds && ds.trim()) return ds;
      } catch (dsErr: any) {
        console.warn('⚠️ Atuona: preferred DeepSeek failed, falling through to Claude (' + (dsErr?.message || dsErr) + ')');
      }
    } else {
      console.warn('⚠️ Atuona: DeepSeek preferred but not keyed — using Claude/Groq');
    }
  }
  
  const readClaudeText = (response: { content: Array<{ type: string; text?: string }> }) => {
    const text = response.content
      .filter((b): b is { type: 'text'; text: string } => b.type === 'text' && !!b.text)
      .map(b => b.text)
      .join('')
      .trim();
    return text || 'Could not generate content.';
  };

  try {
    try {
      // 7 Oct 2026: Fable 5.1 / Opus 5+ reject `temperature` (400) and always think — thinking spends from max_tokens,
      // so give room. Fable gets Anthropic's server-side refusal fallback; a refusal that survives it drops to the
      // DeepSeek/Groq/Grok chain below instead of returning empty text.
      // 30 Oct 2026: free mode skips Claude; the fallback below (DeepSeek, Groq, Grok, shared chain) writes instead.
      if (freeTier()) { const e: any = new Error('MODEL_TIER=free'); e.status = 400; throw e; }
      const model = AI_CONFIG.primaryModel;
      const noSampling = /^claude-(fable|mythos|opus-5|sonnet-5|opus-4-[78])/.test(model);
      const serverFallback = /^claude-(fable|mythos)/.test(model);
      const body: any = { model, max_tokens: noSampling ? Math.max(maxTokens * 4, 8000) : maxTokens,
        messages: [{ role: 'user', content: prompt }] };
      if (!noSampling) body.temperature = temperature;
      if (serverFallback) body.fallbacks = 'default';
      const response: any = await anthropic.messages.create(body,
        serverFallback ? { headers: { 'anthropic-beta': 'server-side-fallback-2026-07-01' } } : undefined);
      console.log(`[atuona/claude] ${response.model} stop=${response.stop_reason} in=${response.usage?.input_tokens} out=${response.usage?.output_tokens}`);
      if (response.stop_reason === 'refusal') {
        const e: any = new Error('Claude refusal'); e.status = 400; throw e;
      }
      return readClaudeText(response);
    } catch (tempErr: any) {
      // Opus 5 400s on temperature — retry the same call without it, then keep the old fallbacks.
      const msg = String(tempErr?.error?.error?.message || tempErr?.message || '');
      if (tempErr?.status === 400 && /temperature/i.test(msg)) {
        const response = await anthropic.messages.create({
          model: AI_CONFIG.primaryModel,
          max_tokens: maxTokens,
          messages: [{ role: 'user', content: prompt }]
        });
        return readClaudeText(response);
      }
      throw tempErr;
    }
  } catch (claudeError: any) {
    const errorMessage = claudeError?.error?.error?.message || claudeError?.message || '';
    const st = claudeError?.status;
    // Fall back on credit/billing dips, transient overloads (429/503/529), AND model-not-found (404).
    const shouldFallback = errorMessage.includes('credit') || errorMessage.includes('billing')
      || st === 400 || st === 404 || st === 429 || st === 503 || st === 529;
    if (shouldFallback) {
      console.log('⚠️ Atuona: Claude unavailable (' + (st || errorMessage.slice(0, 40)) + '), falling back...');
      // 7 Oct 2026: fallbacks get room — gpt-oss-120b (Groq) is a reasoning model that spends the budget thinking, and at
      // 500 tokens /inspire came back cut mid-word. max_tokens is a ceiling; the prompt still sets the length.
      const fbTokens = Math.max(maxTokens * 4, 2000);

      if (deepseekConfigured()) {
        try {
          const ds = await deepseekComplete(null, prompt, fbTokens, 'atuona/generate', { temperature });
          if (ds && ds.trim()) return ds;
        } catch (dsErr: any) {
          console.warn('⚠️ Atuona: DeepSeek Flash failed (' + (dsErr?.message || dsErr) + '), trying Groq...');
        }
      } else {
        console.log('⚠️ Atuona: falling back to Groq...');
      }

      try {
        const groqResponse = await groq.chat.completions.create({
          model: AI_CONFIG.fallbackModel,
          messages: [{ role: 'user', content: prompt }],
          // Groq's free tier counts max_tokens against its 8,000 TPM, so keep its ceiling at 3,000 (slim prompts ~4k fit)
          max_tokens: Math.max(maxTokens, Math.min(fbTokens, 3000)),
          temperature: temperature
        });

        const groqText = groqResponse.choices[0]?.message?.content?.trim();
        const groqCut = groqResponse.choices[0]?.finish_reason === 'length';
        if (groqText && !groqCut) { console.log(`[atuona/generate] Groq ${AI_CONFIG.fallbackModel} answered (${groqText.length} chars)`); return groqText; }
        console.warn(groqCut ? '⚠️ Atuona: Groq reply was cut at the token limit, trying Grok...' : '⚠️ Atuona: Groq returned empty, trying Grok...');
      } catch (groqError: any) {
        // Tier 3: Grok (xAI). Groq's free tier caps (daily TPD + 12k TPM) can't handle large /create
        // prompts — that 429/413 is what broke page creation. Grok's big context keeps Atuona alive
        // through a Claude credit dip. No new key (XAI_API_KEY already wired in llm-resilience).
        console.warn('⚠️ Atuona: Groq failed (' + (groqError?.message || groqError) + '), trying Grok (xAI)...');
        try {
          const grokText = await grokComplete(null, prompt, fbTokens, 'atuona/generate');
          if (grokText && grokText.trim()) return grokText;
        } catch (grokError: any) {
          console.error('Atuona Grok fallback error:', grokError?.message || grokError);
        }
        return atuonaLastResort(prompt, fbTokens, groqError);
      }
      try {
        const grokText = await grokComplete(null, prompt, fbTokens, 'atuona/generate');
        if (grokText && grokText.trim()) return grokText;
      } catch (grokError: any) {
        console.error('Atuona Grok last-resort error:', grokError?.message || grokError);
      }
      return atuonaLastResort(prompt, fbTokens, null);
    }
    return atuonaLastResort(prompt, Math.max(maxTokens * 4, 2000), claudeError);
  }
}

/**
 * 26 Oct 2026 (Elena: all five providers wired, nothing dead-ends). Atuona's own chain is Claude → DeepSeek → Groq →
 * Grok and used to end in "Could not generate content." or a thrown error (also for a Claude 401/500, which never
 * reached the fallbacks). The shared chain (Gemini, Groq, Grok, OpenAI, Claude — free first) answers instead.
 */
async function atuonaLastResort(prompt: string, maxTokens: number, cause: any): Promise<string> {
  console.warn(`⚠️ Atuona: own chain exhausted (${String(cause?.message || cause || 'no answer').slice(0, 90)}) — shared chain answers`);
  try {
    const r = await completeWithProfileDetailed('quality', null, prompt, maxTokens, 'atuona/generate');
    if (r.text && r.text.trim()) return r.text;
  } catch (e: any) {
    console.error('Atuona shared-chain error:', e?.message || e);
  }
  return 'Could not generate content.';
}

const VALID_KNOWLEDGE_KEYS = new Set<KnowledgeCategory>([
  'atuona', 'gauguin', 'impressionists', 'auction', 'fashion', 'vibe', 'museums', 'fusion', 'atlas', 'agentic', 'emotional'
]);

function parseKnowledgeKeysFromLlm(raw: string): KnowledgeCategory[] {
  const cleaned = raw.replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim();
  const firstLine = (cleaned.split('\n').find(l => l.trim().length > 0) || cleaned).trim();
  const parts = firstLine
    .toLowerCase()
    .split(/[,\s;|]+/)
    .map(p => p.replace(/[^a-z]/g, ''))
    .filter(Boolean);
  const out: KnowledgeCategory[] = [];
  for (const p of parts) {
    if (VALID_KNOWLEDGE_KEYS.has(p as KnowledgeCategory)) {
      out.push(p as KnowledgeCategory);
    }
  }
  return [...new Set(out)];
}

/**
 * LLM-curated keys FIRST — regex often fires on single words (false positives).
 * Triggers fill remaining slots only so "mindful pick" is not drowned by 8 auto-hits.
 */
function mergeKnowledgeKeys(
  triggerKeys: KnowledgeCategory[],
  llmKeys: KnowledgeCategory[],
  maxSections: number
): KnowledgeCategory[] {
  const seen = new Set<KnowledgeCategory>();
  const out: KnowledgeCategory[] = [];
  for (const k of [...llmKeys, ...triggerKeys]) {
    if (!seen.has(k)) {
      seen.add(k);
      out.push(k);
      if (out.length >= maxSections) {
        break;
      }
    }
  }
  if (out.length === 0) {
    return (['emotional', 'atuona', 'vibe'] as KnowledgeCategory[]).slice(0, maxSections);
  }
  return out;
}

/**
 * After reading the exact page content, ask the model which knowledge modules earn a place
 * for this image — then merge with regex trigger scan (triggers stay as ground truth).
 */
async function analyzePoemForKnowledgeModules(params: {
  title: string;
  theme: string;
  englishExcerpt: string;
  russianExcerpt: string;
  triggerKeys: KnowledgeCategory[];
}): Promise<KnowledgeCategory[]> {
  const { title, theme, englishExcerpt, russianExcerpt, triggerKeys } = params;
  const prompt = `You are the ATUONA knowledge router. The codebase embeds 11 knowledge modules (full context on art, fashion, museums, NFT, vibe coding, Atlas Shrugged, recovery, Polynesia, etc.) used to enrich AI image/video prompts.

VALID MODULE KEYS (use ONLY these exact words, comma-separated on ONE line):
atuona, gauguin, impressionists, auction, fashion, vibe, museums, fusion, atlas, agentic, emotional

TITLE: ${title}
THEME: ${theme}

ENGLISH TEXT:
${englishExcerpt}

RUSSIAN TEXT:
${russianExcerpt || '(none)'}

REGEX PRE-SCAN (may include FALSE POSITIVES — one word can match auction/museums/gauguin without the poem being "about" that): ${triggerKeys.length ? triggerKeys.join(', ') : 'none'}

TASK:
1. Read title + full poem. Decide what THIS page is actually about (setting, metaphor, emotional core).
2. Pick ONLY 4–7 module keys. EXCLUDE any pre-scan hit that is not central to meaning (do not keep auction/museums/impressionists just because one word appeared).
3. If the poem is urban, digital, Moscow/interior, Telegram/screen — lean vibe/emotional/fusion/atlas; do NOT default to gauguin/atuona/Polynesia unless the text clearly weaves in exile/Paradise/painterly myth.
4. emotional = family, grief, recovery, loneliness, healing, inner struggle.
5. gauguin / atuona = only when Polynesia, painterly exile, or Marquesas myth is a real layer in the text, not wallpaper.
6. vibe / agentic / fusion = tech, shipping, AI, NFT metaphor when the poem touches them.
7. atlas = strike, Galt-adjacent ideas, systemic critique when present.
8. Order keys: strongest fit first.

Return ONE LINE ONLY: comma-separated keys, no other words.
Example: emotional,vibe,gauguin,atuona`;

  const raw = await createContent(prompt, 220, false);
  return parseKnowledgeKeysFromLlm(raw);
}

interface DeepKnowledgeForVisualsResult {
  formatted: string;
  mergedKeys: KnowledgeCategory[];
  triggerKeys: KnowledgeCategory[];
  /** Keys from the router model before empty fallback */
  llmKeysRaw: KnowledgeCategory[];
  /** Keys actually used in merge (after fallback if model returned none) */
  llmKeysForMerge: KnowledgeCategory[];
}

/**
 * Full visual pipeline: exact content + trigger scan + LLM module selection → full KB excerpts.
 */
async function getDeepKnowledgeForVisuals(opts: {
  combinedText: string;
  title: string;
  theme: string;
  englishExcerpt: string;
  russianExcerpt: string;
  characterVoice?: string;
  maxSections: number;
}): Promise<DeepKnowledgeForVisualsResult> {
  const { combinedText, title, theme, englishExcerpt, russianExcerpt, characterVoice, maxSections } = opts;
  const triggerKeys = collectTriggerKnowledgeKeys(combinedText, characterVoice);

  let llmKeysRaw: KnowledgeCategory[] = [];
  try {
    llmKeysRaw = await analyzePoemForKnowledgeModules({
      title,
      theme,
      englishExcerpt: englishExcerpt.slice(0, 4000),
      russianExcerpt: russianExcerpt.slice(0, 2500),
      triggerKeys
    });
  } catch (e) {
    console.error('🎬 Knowledge module analysis failed, using triggers only:', e);
  }

  let llmKeysForMerge = llmKeysRaw;
  if (llmKeysForMerge.length === 0) {
    console.warn('🎬 LLM returned no module keys — using minimal fallback so regex does not flood the prompt');
    llmKeysForMerge = ['emotional', 'vibe'];
  }

  const merged = mergeKnowledgeKeys(triggerKeys, llmKeysForMerge, maxSections);
  console.log(`🎬 Deep knowledge keys (triggers: ${triggerKeys.join(', ') || '—'} | LLM: ${llmKeysForMerge.join(', ') || '—'} | merged LLM-first: ${merged.join(', ')})`);

  return {
    formatted: formatKnowledgeFromKeys(merged),
    mergedKeys: merged,
    triggerKeys,
    llmKeysRaw,
    llmKeysForMerge
  };
}

// =============================================================================
// TRANSLATION HELPER - Russian to English with poetic style preservation
// =============================================================================

async function translateToEnglish(russianText: string, title: string): Promise<string> {
  // 🧠 EMOTIONAL INTELLIGENCE: Detect the emotional tone of the original text
  const detectedTone = detectEmotionalTone(russianText);
  
  // Select a translation mood that honors the original
  const translationMood = selectCreativeMood({
    timeOfDay: new Date().getHours(),
    detectedTone,
    recentMoods: emotionalState.recentMoods,
    isProactive: false
  });
  
  const relevantKnowledge = await buildFullCreativityKnowledgeBlock();
  
  // 🧠 Get emotional guidelines for translation
  const emotionalGuidelines = getEmotionalGuidelines(translationMood);
  
  const translatePrompt = `You are translating ATUONA — underground literature, not poetry for magazines.

CONTEXTUAL KNOWLEDGE (full embedded KB + poems #001–#098 canon — enrich references with obscure cross-domain facts, not clichés):
${relevantKnowledge}

═══════════════════════════════════════════════════════════════
🧠 TRANSLATION EMOTIONAL CALIBRATION:
Detected tone in Russian: ${detectedTone}
Translation mood: ${translationMood.toUpperCase()}
${emotionalGuidelines}

The English MUST preserve the ${translationMood} emotional quality of the original.
═══════════════════════════════════════════════════════════════

RUSSIAN ORIGINAL:
${russianText}

TITLE: ${title}

🔄 TRANSLATION PHILOSOPHY — CRITICAL:

This is NOT word-for-word translation. This is MEANING + RHYTHM.

You may:
- Shift sentence order if it hits harder in English
- Break lines differently if the breath changes
- Replace metaphors — if emotional truth is preserved
- Drop words that don't carry weight in English
- Add silence (line breaks) where Russian implies pause

The result must read as ORIGINAL UNDERGROUND LITERATURE.
If it sounds like it was "translated" — you failed.

WHAT TO PRESERVE:
- Breathing (short lines, pauses, emptiness between thoughts)
- Simple words with heavy weight
- Raw emotional truth — despair, dark humor, uncomfortable honesty
- Technical metaphors (blockchain, commits, fork, deploy) — natural, not forced
- Russian names stay: Высоцкий → Vysotsky, Kира → Kira
- Мат (swearing) → equivalent punch. "блять" = "fuck" not "darn"

WHAT TO KILL:
- Any sentence that sounds safe
- Any phrase that sounds like an AI trying to be poetic
- Explanations of metaphors
- Inspirational tone
- Marketing language
- Beautiful-for-beautiful's-sake

ELENA'S VOICE:
- Ex-CEO, now vibe codes in Panama exile
- Addiction recovery as daily practice
- Family across oceans
- Creates through what should have destroyed her
- Mix of street and philosophy, never precious

FORMAT RULES:
- Plain text ONLY — no markdown, no **bold**, no *italic*
- No headers, no bullet points
- Line breaks are music — use them
- The text displays raw on atuona.xyz

Return ONLY the English translation. No notes.
Make it read like it was written in English by someone who bleeds in Russian.`;

  // Use poetry mode (high temperature) for maximum creativity
  let translation = await createContent(translatePrompt, 2000, true);
  
  // Strip any markdown formatting that AI might have added
  translation = translation
    .replace(/\*\*([^*]+)\*\*/g, '$1')  // Remove **bold**
    .replace(/\*([^*]+)\*/g, '$1')       // Remove *italic*
    .replace(/^#+\s*/gm, '')             // Remove # headers
    .replace(/^[-*]\s+/gm, '')           // Remove bullet points
    .trim();
  
  return translation;
}

// =============================================================================
// VIDEO GENERATION - Luma Direct (primary) > Luma Replicate > Runway (fallback)
// =============================================================================

interface VideoGenerationResult {
  success: boolean;
  videoUrl?: string;
  taskId?: string;
  provider: 'luma-direct' | 'luma-replicate' | 'runway' | 'veo' | 'omni' | 'kling' | 'seedance' | 'wan' | 'grok'
    | 'sora' | 'pixverse' | 'happyhorse' | 'hailuo' | 'hailuo23' | 'venice' | 'venice18' | 'none';
  error?: string;
  needsPolling?: boolean;
}

/** Telegram label for the clip that just landed. `/visualize deepseek` is DeepSeek film. */
function visualizeEngineLabel(
  provider: VideoGenerationResult['provider'],
  selected: VideoProvider | null,
): string {
  if (selected === 'deepseek') return 'DeepSeek';
  if (provider === 'omni') return 'Gemini Omni Flash';
  if (provider === 'veo') return 'Google Veo 3.1';
  if (provider === 'kling') return 'Kling';
  if (provider === 'seedance') return 'Seedance 2.5';
  if (provider === 'wan') return 'Wan 2.7';
  if (provider === 'grok') return 'Grok Imagine 1.5';
  if (isReplicateVideoProvider(provider) || isVeniceVideoProvider(provider)) {
    return providerGrade(provider).split(' (')[0] ?? providerGrade(provider);
  }
  if (provider === 'runway') return 'Runway Gen-4.5';
  if (provider === 'luma-direct') return 'Luma ray-3.2';
  return 'Luma via Replicate';
}

type VideoGenerationOptions = {
  /** Skip Luma Direct resubmit (used after a Luma render-time failure). */
  skipLumaDirect?: boolean;
  /** Cap Omni polling at ~3 min instead of ~6–12 min (fallback chain). */
  fastOmniPoll?: boolean;
  /** Gallery still prompt — enables chiaroscuro keyframe retry on moderation/timeout. */
  galleryImagePrompt?: string;
  title?: string;
  /** Pre-detected sensual page — prefer encoded keyframe for video providers. */
  sensual?: boolean;
  /** Providers already tried (explicit `/visualize omni` etc.) — skip in alternate chain. */
  excludeProviders?: VideoProvider[];
  /** Operator-facing name when the named engine retries the chain. */
  fallbackFrom?: string;
};

/** Luma via Replicate — shared by default chain and alternate fallback. */
async function tryLumaReplicate(
  imageUrl: string,
  safeMotion: string,
  ctx: Context
): Promise<VideoGenerationResult> {
  if (!replicate) {
    return { success: false, provider: 'luma-replicate', error: 'Replicate not configured' };
  }
  try {
    console.log(`🎬 Trying Luma via Replicate (model=${VIDEO_MODELS.lumaReplicate})...`);
    await ctx.reply(`🎬 *Trying Luma via Replicate...*\n\n_${VIDEO_MODELS.lumaReplicate}..._`, { parse_mode: 'Markdown' });

    const isRay3Replicate = /ray-3/i.test(VIDEO_MODELS.lumaReplicate);
    const lumaReplicateInput = isRay3Replicate
      ? {
          prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
          start_image: imageUrl,
          duration: 5,
          resolution: '1080p',
        }
      : {
          prompt: `9-second fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
          start_image_url: imageUrl,
          aspect_ratio: '16:9',
          loop: false,
          duration: 9,
        };

    const lumaOutput = await replicate.run(
      VIDEO_MODELS.lumaReplicate as `${string}/${string}`,
      { input: lumaReplicateInput }
    );

    let videoUrl: string | null = null;
    if (lumaOutput != null) {
      if (Array.isArray(lumaOutput) && lumaOutput[0] != null) {
        const s = String(lumaOutput[0]);
        if (s.startsWith('http')) videoUrl = s;
      } else {
        const s = String(lumaOutput);
        if (s.startsWith('http')) videoUrl = s;
      }
      if (!videoUrl && typeof lumaOutput === 'object' && lumaOutput !== null) {
        const o = lumaOutput as { url?: () => URL };
        if (typeof o.url === 'function') {
          try { videoUrl = o.url().href; } catch { /* ignore */ }
        }
      }
    }

    if (videoUrl && videoUrl.startsWith('http')) {
      console.log('✅ Luma via Replicate succeeded!');
      return { success: true, videoUrl, provider: 'luma-replicate', needsPolling: false };
    }
    throw new Error('Luma Replicate returned invalid output');
  } catch (err: any) {
    console.error('Luma Replicate error:', err.message);
    return { success: false, provider: 'luma-replicate', error: err.message };
  }
}

/**
 * After an explicit provider fails — try the rest in reliability order for underground/sensual content.
 * Kling first (proven on 098), then Luma Replicate, Omni (fast), Veo, Luma Direct, Runway.
 */
async function runAlternateVideoChain(
  imageUrl: string,
  prompt: string,
  ctx: Context,
  pageId: string | undefined,
  options: VideoGenerationOptions = {}
): Promise<VideoGenerationResult> {
  const { skipLumaDirect = false, fastOmniPoll = true, excludeProviders = [] } = options;
  const exclude = new Set(excludeProviders);
  const safeMotion = sanitizeMotionForVideoProviders(prompt);

  if (!exclude.has('kling') && replicate) {
    const kling = await tryKling(imageUrl, prompt, ctx); // tryKling and trySeedance cut the direction themselves
    if (kling.success) return kling;
  }

  if (!exclude.has('seedance') && replicate) {
    const seedance = await trySeedance(imageUrl, prompt, ctx);
    if (seedance.success) return seedance;
  }

  if (!exclude.has('luma')) {
    const lumaRep = await tryLumaReplicate(imageUrl, safeMotion, ctx);
    if (lumaRep.success) return lumaRep;
  }

  if (!exclude.has('omni') && geminiApiKey) {
    const omni = await generateWithOmni(imageUrl, safeMotion, ctx, pageId, fastOmniPoll);
    if (omni.success) return omni;
  }

  // Veo step removed 7 Dec 2026 (Elena): Google shut veo-3.1-generate-preview down on 22 Oct 2026.
  // Google's named replacement, Gemini Omni Flash, is the step above.

  if (!exclude.has('luma') && lumaApiKey && !skipLumaDirect) {
    try {
      console.log('🎬 Trying Luma Dream Machine (Direct API)...');
      const lumaReq = await lumaBaseVideoRequest(imageUrl, safeMotion);
      const lumaResolution = lumaReq.resolution;
      await ctx.reply(
        `🎬 *Generating video with Luma Dream Machine...*\n\n_${VIDEO_MODELS.lumaDirect} · ${lumaResolution} · Direct API — takes 1–3 minutes..._`,
        { parse_mode: 'Markdown' }
      );
      const lumaBody = lumaReq.body;
      console.log('Luma request:', lumaReq.logLine);
      const lumaResponse = await fetch(`${LUMA_API_URL}/generations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${lumaApiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(lumaBody),
        signal: lumaCreateSignal(),
      });
      const responseText = await lumaResponse.text();
      if (lumaResponse.ok) {
        const lumaData = JSON.parse(responseText);
        await ctx.reply(`🎬 Luma generation started!\nID: \`${lumaData.id}\`\n\n_Checking status in 60 seconds..._`, { parse_mode: 'Markdown' });
        return { success: true, taskId: lumaData.id, provider: 'luma-direct', needsPolling: true };
      }
      throw new Error(`Luma Direct API error: ${responseText.substring(0, 200)}`);
    } catch (lumaErr: any) {
      console.error('Alternate chain Luma Direct error:', lumaErr.message);
    }
  }

  if (!exclude.has('runway') && runwayApiKey) {
    return tryRunway(imageUrl, safeMotion, ctx);
  }

  return { success: false, provider: 'none', error: 'All alternate video providers exhausted' };
}

/** JPEG / PNG / WEBP by its first bytes; '' for anything else (an expired link answers with JSON, not a picture). */
function imageMediaType(buf: Buffer): string {
  return buf[0] === 0xff && buf[1] === 0xd8 ? 'image/jpeg'
    : buf.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'image/png'
    : buf.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : '';
}

/**
 * Luma's base video for a page: the page's own still starts to move (image-to-video), in the shape Luma
 * documents (docs.agents.lumalabs.ai/guides/videos/generation, read 7 Dec 2026):
 *   type:"video" + aspect_ratio + video{ resolution, duration, loop, start_frame }.
 * corrects: the shape sent until 7 Dec (top-level `resolution`, `duration:"9s"`, `keyframes.frame0`) — was believed
 * to animate the still at 1080p for 9 s, now proven ignored: Luma made a text-only video, 720p, 5.04 s, 100 credits,
 * and page 100's first frame (hands, a paper, a linen shirt) shared nothing with the keyframe (Kira on the blue chair).
 * Proven free, with a still that answers 404 so nothing could start: `video.start_frame` is read; duration must be
 * "5s" or "10s"; "10s" is refused together with a start frame, so a picture-to-video clip is 5 s.
 * The still goes as bytes when it can be loaded (Luma answered 404 on an expired Replicate link), else as its link.
 */
async function lumaBaseVideoRequest(
  imageUrl: string,
  safeMotion: string
): Promise<{ body: Record<string, unknown>; resolution: string; logLine: string }> {
  const allowed = ['360p', '540p', '720p', '1080p'];
  const wanted = (process.env.LUMA_VIDEO_RESOLUTION || '').trim();
  const resolution = allowed.includes(wanted) ? wanted : VIDEO_MODELS.lumaResolution;
  let startFrame: Record<string, string> = { url: imageUrl };
  let frameNote = 'link';
  try {
    const r = await fetch(imageUrl, { signal: AbortSignal.timeout(30_000) });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      const mediaType = imageMediaType(buf);
      if (mediaType && buf.length >= 2_000 && buf.length <= 12_000_000) {
        startFrame = { data: buf.toString('base64'), media_type: mediaType };
        frameNote = `${Math.round(buf.length / 1024)} KB ${mediaType}`;
      }
    }
  } catch { /* keep the link */ }
  const head = {
    model: VIDEO_MODELS.lumaDirect,
    type: 'video',
    prompt: `5-second fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
    aspect_ratio: '16:9',
  };
  const video = { resolution, duration: '5s', loop: false };
  return {
    body: { ...head, video: { ...video, start_frame: startFrame } },
    resolution,
    logLine: JSON.stringify({ ...head, video: { ...video, start_frame: `<the page's still, ${frameNote}>` } }, null, 2),
  };
}

/** Keyframe retry + alternate chain after explicit provider failure. */
async function runExplicitProviderFallback(
  imageUrl: string,
  prompt: string,
  ctx: Context,
  pageId: string | undefined,
  failedProvider: VideoProvider,
  options: VideoGenerationOptions
): Promise<VideoGenerationResult> {
  const errSnippet = options.sensual ? 'sensual scene — encoding keyframe' : 'trying alternate chain';
  const who = options.fallbackFrom || failedProvider;
  await ctx.reply(
    `🔁 *${who} unavailable* — ${errSnippet}\n\n_Kling → Seedance → Luma → Omni → Runway…_`,
    { parse_mode: 'Markdown' }
  );

  let videoImageUrl = imageUrl;
  if (options.galleryImagePrompt && options.title && !options.sensual) {
    const safeFrame = await generateVideoSafeKeyframe(options.galleryImagePrompt, options.title, ctx);
    if (safeFrame) videoImageUrl = safeFrame;
  }

  return runAlternateVideoChain(videoImageUrl, prompt, ctx, pageId, {
    ...options,
    fastOmniPoll: true,
    excludeProviders: [...(options.excludeProviders || []), failedProvider],
  });
}

async function generateVideo(
  imageUrl: string,
  prompt: string,
  ctx: Context,
  preferredProvider?: VideoProvider | null,
  pageId?: string,
  options: VideoGenerationOptions = {}
): Promise<VideoGenerationResult> {
  const { skipLumaDirect = false, fastOmniPoll = false, sensual = false } = options;
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  const omniFast = fastOmniPoll || sensual;

  // ========== 0. EXPLICIT PROVIDER (e.g. `/visualize omni 089`) ==========
  if (preferredProvider === 'omni') {
    let omni = await generateWithOmni(imageUrl, prompt, ctx, pageId, omniFast, options);
    if (!omni.success && !options.sensual && options.galleryImagePrompt && options.title &&
        (isVideoModerationError(omni.error || '') || /timed out/i.test(omni.error || ''))) {
      const safeFrame = await generateVideoSafeKeyframe(options.galleryImagePrompt, options.title, ctx);
      if (safeFrame) omni = await generateWithOmni(safeFrame, prompt, ctx, pageId, true, options);
    }
    if (omni.success) return omni;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'omni', options);
  } else if (preferredProvider === 'veo') {
    const veo = await generateWithVeo(imageUrl, prompt, ctx);
    if (veo.success) return veo;
    if (!googleVideoOmniOnly()) {
      let omni = await generateWithOmni(imageUrl, prompt, ctx, pageId, true, options);
      if (omni.success) return omni;
    }
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'veo', options);
  } else if (preferredProvider === 'kling') {
    const kling = await tryKling(imageUrl, prompt, ctx);
    if (kling.success) return kling;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'kling', options);
  } else if (preferredProvider === 'seedance') {
    const seedance = await trySeedance(imageUrl, prompt, ctx);
    if (seedance.success) return seedance;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'seedance', options);
  } else if (preferredProvider === 'wan') {
    const wan = await tryWan(imageUrl, prompt, ctx);
    if (wan.success) return wan;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'wan', options);
  } else if (preferredProvider === 'grok') {
    const grok = await tryGrok(imageUrl, prompt, ctx);
    if (grok.success) return grok;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'grok', options);
  } else if (preferredProvider && isVeniceVideoProvider(preferredProvider)) {
    // Venice end to end: its own image engine draws the start frame, its own video engine animates it.
    //
    // ⚠️ THE BOUNDARY, do not blur it. This is NOT "Flux refused, so try Venice" — that is re-routing a refusal and
    // stays off-limits. Flux is never asked in this lane at all; the frame is drawn by the vendor whose own product
    // permits the register, from the same gallery prompt, on Elena's own paid account. Ask a stricter engine first
    // and then hand its refusal here and you have broken the rule, whatever the code looks like.
    let frame = imageUrl;
    if (options.galleryImagePrompt) {
      const vf = await runVeniceStill(preferredProvider, options.galleryImagePrompt, '16:9', `venice-frame-${pageId || 'shot'}`);
      if (vf.url) {
        frame = vf.url;
        await ctx.reply(
          `🖼️ *Start frame drawn by ${imagePinGrade(preferredProvider)}* — not Flux, and not re-encoded for stricter engines.`,
          { parse_mode: 'Markdown' },
        );
      } else if (vf.why) {
        await ctx.reply(`⚠️ Venice could not draw the start frame (${vf.why}) — animating the gallery still instead.`);
      }
    }
    const vv = await tryVeniceVideo(preferredProvider, frame, prompt, ctx, pageId);
    if (vv.success) return vv;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, preferredProvider, options);
  } else if (preferredProvider && isReplicateVideoProvider(preferredProvider)) {
    const rv = await tryReplicateVideo(preferredProvider, imageUrl, prompt, ctx);
    if (rv.success) return rv;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, preferredProvider, options);
  } else if (preferredProvider === 'deepseek') {
    const seedance = await trySeedance(
      imageUrl,
      prompt,
      ctx,
      '🎬 *Generating video with DeepSeek...*\n\n_Image-to-video · native audio · 2–5 minutes..._',
    );
    if (seedance.success) return seedance;
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'seedance', {
      ...options,
      fallbackFrom: 'DeepSeek',
    });
  } else if (preferredProvider === 'runway') {
    if (runwayApiKey) {
      const rw = await tryRunway(imageUrl, prompt, ctx);
      if (rw.success) return rw;
    } else {
      await ctx.reply(`⚠️ Runway not configured (RUNWAY_API_KEY) — using alternate chain...`);
    }
    return runExplicitProviderFallback(imageUrl, prompt, ctx, pageId, 'runway', options);
  } else if (preferredProvider === 'luma') {
    // Explicit luma — skip duplicate if default chain below handles it; fall through to Luma Direct first.
  }
  // preferredProvider 'luma' or null → default chain below is already Luma-first.

  // ========== 0b. KLING FIRST (Elena, 7 Dec 2026: "put kling first if it fits best my content") ==========
  // Only for a plain `/visualize NNN`: `/visualize luma NNN` still starts with Luma. `ATUONA_VIDEO_FIRST=luma` restores the old order.
  let klingTried = false;
  if (!preferredProvider && replicate && defaultVideoFirst() === 'kling') {
    klingTried = true;
    const kling = await tryKling(imageUrl, prompt, ctx); // tryKling cuts and cleans it itself
    if (kling.success) return kling;
    console.log('⚠️ Kling (asked first) failed, trying Luma...');
    await ctx.reply(`⚠️ Kling unavailable${kling.error ? ` (${kling.error.substring(0, 80)})` : ''}, trying Luma...`);
  }

  // ========== 1. LUMA DIRECT API (your Luma API key) ==========
  if (lumaApiKey && !skipLumaDirect) {
    try {
      console.log('🎬 Trying Luma Dream Machine (Direct API)...');
      const lumaReq = await lumaBaseVideoRequest(imageUrl, safeMotion);
      const lumaResolution = lumaReq.resolution;
      await ctx.reply(
        `🎬 *Generating video with Luma Dream Machine...*\n\n_${VIDEO_MODELS.lumaDirect} · ${lumaResolution} · Direct API — takes 1–3 minutes..._`,
        { parse_mode: 'Markdown' }
      );

      const lumaBody = lumaReq.body;
      console.log('Luma request:', lumaReq.logLine);
      
      const lumaResponse = await fetch(`${LUMA_API_URL}/generations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lumaApiKey}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(lumaBody),
        signal: lumaCreateSignal()
      });
      
      const responseText = await lumaResponse.text();
      console.log('Luma response:', lumaResponse.status, responseText);
      
      if (lumaResponse.ok) {
        const lumaData = JSON.parse(responseText);
        const generationId = lumaData.id;
        
        // Poll for completion (Luma Direct API needs polling)
        await ctx.reply(`🎬 Luma generation started!\nID: \`${generationId}\`\n\n_Checking status in 60 seconds..._`, { parse_mode: 'Markdown' });
        
        // Return with polling flag - we'll poll in the calling code
        return {
          success: true,
          taskId: generationId,
          provider: 'luma-direct',
          needsPolling: true
        };
      } else {
        const errorMsg = responseText.substring(0, 200);
        console.error('Luma Direct error:', errorMsg);
        throw new Error(`Luma Direct API error: ${errorMsg}`);
      }
      
    } catch (lumaDirectError: any) {
      console.log('⚠️ Luma Direct API failed, trying Replicate...');
      console.error('Luma Direct error:', lumaDirectError.message);
      await ctx.reply(`⚠️ Luma Direct unavailable, trying Luma via Replicate...`);
    }
  }
  
  // ========== 2. TRY LUMA VIA REPLICATE ==========
  if (replicate) {
    const lumaRep = await tryLumaReplicate(imageUrl, safeMotion, ctx);
    if (lumaRep.success) return lumaRep;
    console.log('⚠️ Luma Replicate failed, trying Gemini Omni Flash...');
    await ctx.reply(`⚠️ Luma Replicate unavailable, trying Gemini Omni Flash...`);
  }

  // ========== 2b. GEMINI OMNI FLASH (Google Interactions API) ==========
  if (geminiApiKey) {
    const omni = await generateWithOmni(imageUrl, safeMotion, ctx, pageId, fastOmniPoll);
    if (omni.success) return omni;
    console.log('⚠️ Omni Flash failed, trying Kling...');
    await ctx.reply(`⚠️ Omni Flash unavailable${omni.error ? ` (${omni.error.substring(0, 80)})` : ''}, trying ${klingTried ? 'Seedance 2.5' : 'Kling'}...`);
  }

  // ========== 2c. KLING (Replicate) — only when it was not already asked first ==========
  if (replicate && !klingTried) {
    const kling = await tryKling(imageUrl, prompt, ctx);
    if (kling.success) return kling;
    console.log('⚠️ Kling failed, trying Seedance 2.5...');
    await ctx.reply(`⚠️ Kling unavailable${kling.error ? ` (${kling.error.substring(0, 80)})` : ''}, trying Seedance 2.5...`);
  }

  // ========== 2d. SEEDANCE 2.5 (additive — after the engines that already work) ==========
  if (replicate) {
    const seedance = await trySeedance(imageUrl, prompt, ctx); // trySeedance cuts the direction to what 2.5 reads
    if (seedance.success) return seedance;
    console.log('⚠️ Seedance failed, trying Runway...');
    await ctx.reply(`⚠️ Seedance unavailable${seedance.error ? ` (${seedance.error.substring(0, 80)})` : ''}, trying Runway Gen-4.5...`);
  }

  // Step 2e (Google Veo 3.1) removed 7 Dec 2026 (Elena): Google shut veo-3.1-generate-preview down on 22 Oct 2026
  // and names Gemini Omni Flash (step 2b) as its replacement. generateWithVeo() and `/visualize veo NNN` are kept.

  // ========== 3. FALLBACK TO RUNWAY GEN-4.5 (image_to_video) ==========
  if (runwayApiKey) {
    return await tryRunway(imageUrl, safeMotion, ctx);
  }

  // No video providers available
  return {
    success: false,
    provider: 'none',
    error: 'No video generation providers configured (need REPLICATE_API_TOKEN for Luma or RUNWAY_API_KEY for Runway)'
  };
}

/**
 * Runway Gen-4.5 image→video. Standalone so it can run as the primary (`/visualize runway NNN`)
 * or as the final fallback tier. Returns a taskId for the caller's Runway polling branch.
 */
async function tryRunway(
  imageUrl: string,
  prompt: string,
  ctx: Context
): Promise<VideoGenerationResult> {
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  try {
    console.log('🎬 Using Runway Gen-4.5...');
    await ctx.reply('🎬 *Generating video with Runway Gen-4.5...*\n\n_image→video · takes 1-3 minutes..._', { parse_mode: 'Markdown' });

    const runwayBody = {
      model: VIDEO_MODELS.runwayImageToVideo,
      promptImage: imageUrl,
      promptText: `9-12 second fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 320)}`,
      duration: 10,  // 5 / 8 / 10 supported — keep immersive 10s
      watermark: false,
      ratio: '1280:720' // 16:9 — Runway gen4.5 expects documented ratios (not legacy 1280:768)
    };

    const runwayResponse = await fetch(`${RUNWAY_API_URL}/image_to_video`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${runwayApiKey}`,
        'Content-Type': 'application/json',
        'X-Runway-Version': '2024-11-06'
      },
      body: JSON.stringify(runwayBody)
    });

    const responseText = await runwayResponse.text();

    if (runwayResponse.ok) {
      const runwayData = JSON.parse(responseText);
      console.log('✅ Runway Gen-4.5 job started, task ID:', runwayData.id);
      return {
        success: true,
        taskId: runwayData.id,
        provider: 'runway',
        needsPolling: true
      };
    } else {
      throw new Error(`Runway error: ${responseText.substring(0, 200)}`);
    }
  } catch (runwayError: any) {
    console.error('Runway error:', runwayError.message);
    return {
      success: false,
      provider: 'none',
      error: `Runway failed: ${runwayError.message}`
    };
  }
}

/**
 * Gemini Omni Flash image→video via Interactions API (same path as Atlas whitespace).
 * Atuona uses 16:9 · 9s to match the Luma film pipeline. Persists bytes to shots/ when pageId given.
 */
async function generateWithOmni(
  imageUrl: string,
  prompt: string,
  ctx: Context,
  pageId?: string,
  fastPoll = false,
  _options: VideoGenerationOptions = {}
): Promise<VideoGenerationResult> {
  if (!geminiApiKey) {
    return { success: false, provider: 'omni', error: 'Omni not configured — set GEMINI_API_KEY (or GOOGLE_API_KEY) in .env' };
  }
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  const maxWaitLabel = fastPoll ? '~3 min' : '~6 min';
  try {
    await ctx.reply(
      `🎬 *Generating video with Gemini Omni Flash...*\n\n_${VIDEO_MODELS.omniModel} · native audio · 16:9 · takes 1–3 minutes (max ${maxWaitLabel})..._`,
      { parse_mode: 'Markdown' }
    );
    const imgRes = await fetch(imageUrl, { signal: geminiFetchSignal() });
    if (!imgRes.ok) throw new Error(`fetch still failed: ${imgRes.status}`);
    const imgBuf = Buffer.from(await imgRes.arrayBuffer());
    const mimeType = imgRes.headers.get('content-type')?.startsWith('image/') ? imgRes.headers.get('content-type')! : 'image/jpeg';
    const imageBase64 = imgBuf.toString('base64');
    const motion = `9-second cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`;

    const create = await fetch(`${GEMINI_API_URL}/interactions?key=${geminiApiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: VIDEO_MODELS.omniModel,
        input: [
          { type: 'text', text: motion },
          { type: 'image', mime_type: mimeType, data: imageBase64 },
        ],
        generation_config: { video_config: { task: 'image_to_video' } },
        response_format: { type: 'video', aspect_ratio: '16:9', duration: '9s' },
        background: true,
      }),
      signal: geminiFetchSignal(),
    });
    const createText = await create.text();
    if (!create.ok) throw new Error(`Omni create ${create.status}: ${createText.substring(0, 220)}`);

    let body = JSON.parse(createText) as Record<string, unknown>;
    const status = String(body.status || '');
    if (status !== 'completed' && body.id) {
      const id = String(body.id);
      const maxPolls = fastPoll ? 18 : 36; // fallback: ~3 min; explicit primary: ~6 min (was 12)
      for (let i = 0; i < maxPolls; i++) {
        await new Promise((r) => setTimeout(r, 10_000));
        let poll: Response;
        try {
          poll = await fetch(`${GEMINI_API_URL}/interactions/${encodeURIComponent(id)}?key=${geminiApiKey}`, {
            signal: geminiFetchSignal(),
          });
        } catch (fetchErr: any) {
          console.log(`🎬 Omni poll fetch error (attempt ${i + 1}):`, fetchErr.message);
          continue;
        }
        if (!poll.ok) {
          console.log(`🎬 Omni poll HTTP ${poll.status} (attempt ${i + 1})`);
          continue;
        }
        body = (await poll.json()) as Record<string, unknown>;
        const st = String(body.status || '');
        if (st === 'failed' || st === 'cancelled') throw new Error(`omni interaction ${st}`);
        if (st === 'completed') break;
        if (i % 3 === 0) console.log(`🎬 Omni polling… status=${st || 'pending'}`);
        if (i > 0 && i % 6 === 0) {
          const mins = Math.round(((i + 1) * 10) / 60);
          await ctx.reply(`⏳ *Omni Flash still rendering…* (${mins} min, status: ${st || 'pending'})`, { parse_mode: 'Markdown' }).catch(() => undefined);
        }
      }
      if (String(body.status || '') !== 'completed') {
        throw new Error(fastPoll ? 'Omni timed out after ~3 min (fallback chain)' : 'Omni timed out after ~6 min');
      }
    }

    const extractVideo = (b: Record<string, unknown>): { uri?: string; data?: string } => {
      const steps = b.steps as { type?: string; content?: { type?: string; uri?: string; data?: string }[] }[] | undefined;
      if (Array.isArray(steps)) {
        for (const step of steps) {
          if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
          for (const c of step.content) {
            if (c.type === 'video' && (c.uri || c.data)) {
              return { ...(c.uri ? { uri: c.uri } : {}), ...(c.data ? { data: c.data } : {}) };
            }
          }
        }
      }
      return {};
    };

    let { uri, data } = extractVideo(body);
    if (data) {
      const bytes = Buffer.from(data, 'base64');
      if (pageId) persistShotBytes(pageId, bytes);
      const videoUrl = pageId ? shotPublicUrl(pageId) : undefined;
      console.log('✅ Omni Flash video ready (inline)', pageId ? `→ ${videoUrl}` : '');
      if (!videoUrl) throw new Error('Omni inline video needs pageId for delivery URL');
      return { success: true, videoUrl, provider: 'omni', needsPolling: false };
    }
    if (!uri) throw new Error('Omni completed but no video uri/data');

    if (uri.includes('generativelanguage.googleapis.com') && !uri.includes('key=')) {
      uri += (uri.includes('?') ? '&' : '?') + `key=${geminiApiKey}`;
    }
    if (pageId) {
      const res = await fetch(uri);
      if (!res.ok) throw new Error(`Omni video download ${res.status}`);
      persistShotBytes(pageId, Buffer.from(await res.arrayBuffer()));
    }
    const videoUrl = pageId ? shotPublicUrl(pageId) : uri;
    console.log('✅ Omni Flash video ready:', videoUrl.substring(0, 80) + '…');
    return { success: true, videoUrl, provider: 'omni', needsPolling: false };
  } catch (omniErr: any) {
    console.error('Omni error:', omniErr.message);
    return { success: false, provider: 'omni', error: omniErr.message };
  }
}

/**
 * Google Veo 3.1 image→video via the Gemini API (native audio, cinematic camera language).
 * Self-contained: submits a long-running prediction, polls the operation, returns a ready videoUrl
 * (handled by the caller's direct-URL delivery branch — same path as Luma-via-Replicate).
 * Needs GEMINI_API_KEY (or GOOGLE_API_KEY). Without it, returns a clean failure so generateVideo
 * falls through to the Luma → Replicate → Runway chain. Model id overridable via VEO_MODEL.
 */
async function generateWithVeo(
  imageUrl: string,
  prompt: string,
  ctx: Context
): Promise<VideoGenerationResult> {
  if (!geminiApiKey) {
    return { success: false, provider: 'veo', error: 'VEO not configured — set GEMINI_API_KEY (or GOOGLE_API_KEY) in .env' };
  }
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  try {
    await ctx.reply(
      `🎬 *Generating video with Google Veo 3.1...*\n\n_${VIDEO_MODELS.veoModel} · native audio · takes 1–3 minutes..._`,
      { parse_mode: 'Markdown' }
    );

    // Fetch the still and base64-encode it (Veo image input is inline bytes, not a URL).
    const imgRes = await fetch(imageUrl);
    if (!imgRes.ok) throw new Error(`fetch still failed: ${imgRes.status}`);
    const imgBuf = Buffer.from(await imgRes.arrayBuffer());
    const mimeType = imgRes.headers.get('content-type')?.startsWith('image/') ? imgRes.headers.get('content-type')! : 'image/jpeg';
    const imageBase64 = imgBuf.toString('base64');

    // 1) Submit long-running generation
    const submitUrl = `${GEMINI_API_URL}/models/${VIDEO_MODELS.veoModel}:predictLongRunning?key=${geminiApiKey}`;
    const submitBody = {
      instances: [{
        prompt: `9-second cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
        image: { bytesBase64Encoded: imageBase64, mimeType },
      }],
      parameters: { aspectRatio: '16:9', personGeneration: 'allow_all' },
    };
    const submit = await fetch(submitUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submitBody),
    });
    const submitText = await submit.text();
    if (!submit.ok) throw new Error(`Veo submit ${submit.status}: ${submitText.substring(0, 200)}`);
    const opName = JSON.parse(submitText).name as string;
    if (!opName) throw new Error('Veo submit returned no operation name');
    console.log('🎬 Veo operation:', opName);

    // 2) Poll the operation (max ~5 min)
    const pollUrl = `${GEMINI_API_URL}/${opName}?key=${geminiApiKey}`;
    for (let attempt = 1; attempt <= 30; attempt++) {
      await new Promise((r) => setTimeout(r, 10_000));
      const poll = await fetch(pollUrl);
      if (!poll.ok) { console.warn(`Veo poll ${poll.status} (retrying)`); continue; }
      const op = await poll.json() as any;
      if (op.error) throw new Error(`Veo op error: ${JSON.stringify(op.error).substring(0, 200)}`);
      if (op.done) {
        // Response shape: response.generateVideoResponse.generatedSamples[0].video.uri
        const sample = op.response?.generateVideoResponse?.generatedSamples?.[0]
          || op.response?.generatedSamples?.[0]
          || op.response?.predictions?.[0];
        let uri: string | undefined = sample?.video?.uri || sample?.video?.url || sample?.videoUri || sample?.uri;
        if (!uri && typeof sample?.bytesBase64Encoded === 'string') {
          // Some responses inline the bytes — not expected for Veo, but guard anyway.
          throw new Error('Veo returned inline bytes (unsupported here); use a uri-returning model');
        }
        if (!uri) throw new Error('Veo done but no video uri in response');
        // The file URI needs the API key to download — append it so the delivery fetch succeeds.
        if (uri.includes('generativelanguage.googleapis.com') && !uri.includes('key=')) {
          uri += (uri.includes('?') ? '&' : '?') + `key=${geminiApiKey}`;
        }
        console.log('✅ Veo video ready:', uri.substring(0, 80) + '…');
        return { success: true, videoUrl: uri, provider: 'veo', needsPolling: false };
      }
    }
    throw new Error('Veo timed out after ~5 min');
  } catch (veoErr: any) {
    console.error('Veo error:', veoErr.message);
    return { success: false, provider: 'veo', error: veoErr.message };
  }
}

/**
 * Kling image→video via Replicate (kwaivgi). Strong for stylized/arthouse motion.
 * Uses the existing REPLICATE_API_TOKEN — no new key. Self-contained: returns a ready videoUrl
 * (delivered via the caller's direct-URL branch, same as Luma-via-Replicate).
 * Model id env-overridable (KLING_REPLICATE_MODEL). Falls back gracefully on any error.
 */
async function tryKling(
  imageUrl: string,
  prompt: string,
  ctx: Context
): Promise<VideoGenerationResult> {
  if (!replicate) {
    return { success: false, provider: 'kling', error: 'Kling needs REPLICATE_API_TOKEN' };
  }
  // Kling 4.0 reads a long direction (Arearea's was about 120 words); older Kling models keep the short cut.
  const klingMotionMax = /kling-v4/i.test(VIDEO_MODELS.klingReplicate) ? 900 : 350;
  const safeMotion = sanitizeMotionForVideoProviders(prompt, Math.max(380, klingMotionMax));
  try {
    // Inputs differ by generation (schemas read from Replicate, 7 Dec 2026): v2.6 and v3 take `generate_audio`
    // (v3 picks its size with `mode`); v4.0 has neither field and takes `resolution` (720p | 1080p, its default is 1080p).
    const klingHasNativeAudio = /v2\.6|v2-6|v3/i.test(VIDEO_MODELS.klingReplicate);
    const klingIsV4 = /kling-v4/i.test(VIDEO_MODELS.klingReplicate);
    await ctx.reply(
      `🎬 *Generating video with Kling...*\n\n_${VIDEO_MODELS.klingReplicate} · stylized/arthouse${klingIsV4 ? ` · ${KLING_VIDEO_RESOLUTION} · ${KLING_VIDEO_SECONDS} s` : ''}${klingHasNativeAudio ? ' · native audio' : ''} · takes ${klingIsV4 ? '6 minutes or more' : '2–4 minutes'}..._`,
      { parse_mode: 'Markdown' }
    );
    const klingInput: Record<string, unknown> = {
            prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, klingMotionMax)}`,
      start_image: imageUrl,
      duration: klingIsV4 ? KLING_VIDEO_SECONDS : 5,
      aspect_ratio: '16:9',
    };
    if (klingHasNativeAudio) klingInput.generate_audio = true;
    if (klingIsV4) klingInput.resolution = KLING_VIDEO_RESOLUTION;
    const out = await replicate.run(
      VIDEO_MODELS.klingReplicate as `${string}/${string}`,
      { input: klingInput }
    );
    // Replicate returns a URL string, an array, or a FileOutput with .url() — same as the Luma-Replicate path.
    let videoUrl: string | null = null;
    if (out != null) {
      const s = Array.isArray(out) ? String(out[0]) : String(out);
      if (s.startsWith('http')) videoUrl = s;
      if (!videoUrl && typeof out === 'object') {
        const o = out as { url?: () => URL };
        if (typeof o.url === 'function') { try { videoUrl = o.url().href; } catch { /* ignore */ } }
      }
    }
    if (videoUrl && videoUrl.startsWith('http')) {
      console.log('✅ Kling via Replicate succeeded:', videoUrl.substring(0, 80) + '…');
      return { success: true, videoUrl, provider: 'kling', needsPolling: false };
    }
    return { success: false, provider: 'kling', error: 'Kling returned invalid output' };
  } catch (klingErr: any) {
    console.error('Kling error:', klingErr.message);
    return { success: false, provider: 'kling', error: klingErr.message };
  }
}

/** Seedance 2.5 image→video via existing REPLICATE_API_TOKEN. Additive — does not replace Kling/Luma. */
async function trySeedance(
  imageUrl: string,
  prompt: string,
  ctx: Context,
  announce?: string,
): Promise<VideoGenerationResult> {
  if (!replicate) {
    return { success: false, provider: 'seedance', error: 'Seedance needs REPLICATE_API_TOKEN' };
  }
  // 7 Dec 2026 (Elena: "give Seedance the full movement direction too"). Seedance 2.5 asks for detailed directions
  // (its own Replicate page), and it was being sent the first 350 characters of a 900-character one.
  const seedanceMotionMax = /seedance-2\.5/i.test(VIDEO_MODELS.seedanceReplicate) ? 900 : 350;
  const safeMotion = sanitizeMotionForVideoProviders(prompt, Math.max(380, seedanceMotionMax));
  const rawDur = parseInt(process.env.SEEDANCE_DURATION || '10', 10);
  const duration = Number.isFinite(rawDur) ? Math.min(30, Math.max(4, rawDur)) : 10;
  const resolution = process.env.SEEDANCE_RESOLUTION === '480p' ? '480p' : '720p';
  try {
    await ctx.reply(
      announce ||
        `🎬 *Generating video with Seedance 2.5...*\n\n_${VIDEO_MODELS.seedanceReplicate} · native audio · ${resolution} · ${duration}s · takes 2–5 minutes..._`,
      { parse_mode: 'Markdown' }
    );
    const out = await replicate.run(
      VIDEO_MODELS.seedanceReplicate as `${string}/${string}`,
      {
        input: {
          prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, seedanceMotionMax)}`,
          image: imageUrl,
          duration,
          resolution,
          aspect_ratio: '16:9',
          generate_audio: true,
        },
      }
    );
    let videoUrl: string | null = null;
    if (out != null) {
      const s = Array.isArray(out) ? String(out[0]) : String(out);
      if (s.startsWith('http')) videoUrl = s;
      if (!videoUrl && typeof out === 'object') {
        const o = out as { url?: () => URL };
        if (typeof o.url === 'function') { try { videoUrl = o.url().href; } catch { /* ignore */ } }
      }
    }
    if (videoUrl && videoUrl.startsWith('http')) {
      console.log('✅ Seedance via Replicate succeeded:', videoUrl.substring(0, 80) + '…');
      return { success: true, videoUrl, provider: 'seedance', needsPolling: false };
    }
    return { success: false, provider: 'seedance', error: 'Seedance returned invalid output' };
  } catch (seedanceErr: any) {
    console.error('Seedance error:', seedanceErr.message);
    return { success: false, provider: 'seedance', error: seedanceErr.message };
  }
}

/** Replicate returns a URL string, an array, or a FileOutput with .url(). */
function replicateVideoUrl(out: unknown): string | null {
  if (out == null) return null;
  const s = Array.isArray(out) ? String(out[0]) : String(out);
  if (s.startsWith('http')) return s;
  const o = out as { url?: () => URL };
  if (typeof o.url === 'function') { try { return o.url().href; } catch { /* ignore */ } }
  return null;
}

/** Sora 2 Pro / PixVerse v6 / HappyHorse 1.0 / MiniMax H3 / Hailuo 2.3 image→video via REPLICATE_API_TOKEN (additive, 22 Sep 2026; H3 7 Dec 2026). */
async function tryReplicateVideo(
  id: ReplicateVideoProvider,
  imageUrl: string,
  prompt: string,
  ctx: Context
): Promise<VideoGenerationResult> {
  if (!replicate) return { success: false, provider: id, error: `${providerGrade(id)} needs REPLICATE_API_TOKEN` };
  const motionMax = replicateVideoMotionMax(id); // 900 for MiniMax H3, 350 for the engines tested with the short line
  const safeMotion = sanitizeMotionForVideoProviders(prompt, Math.max(380, motionMax));
  const model = videoPinModel(id);
  try {
    await ctx.reply(`🎬 *Generating video with ${providerGrade(id).split(' (')[0]}...*\n\n_${model} · takes 2–6 minutes..._`, { parse_mode: 'Markdown' });
    const out = await replicate.run(model as `${string}/${string}`, {
      input: replicateVideoInput(id, imageUrl, `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, motionMax)}`),
    });
    const videoUrl = replicateVideoUrl(out);
    if (videoUrl) {
      console.log(`✅ ${id} via Replicate succeeded:`, videoUrl.substring(0, 80) + '…');
      return { success: true, videoUrl, provider: id, needsPolling: false };
    }
    return { success: false, provider: id, error: `${id} returned invalid output` };
  } catch (err: any) {
    console.error(`${id} video error:`, err.message);
    return { success: false, provider: id, error: err.message };
  }
}

/**
 * Venice.ai image→video (`/visualize venice 048`, `/visualize venice18 048`). Additive, 22 Sep 2026.
 *
 * Venice is the one engine here that is NOT a single call and NOT a hosted URL:
 *   POST /video/quote     → what this render will cost, BEFORE any money moves
 *   POST /video/queue     → { queue_id }
 *   POST /video/retrieve  → JSON {status: PROCESSING} … until it answers with the mp4 BYTES
 * So we quote, cap, poll, then write the bytes into the shots dir and return our own URL —
 * the rest of the pipeline (delivery, persistShot, Director's Cut) is untouched.
 *
 * The start frame is sent INLINE as a data URI, never as our /films/shots URL: that URL carries
 * ATUONA_FILMS_KEY in the query string, and a key does not belong in a third party's request log.
 */
async function tryVeniceVideo(
  id: VeniceVideoProvider,
  imageUrl: string,
  prompt: string,
  ctx: Context,
  pageId?: string
): Promise<VideoGenerationResult> {
  const key = process.env.VENICE_API_KEY?.trim();
  if (!key) return { success: false, provider: id, error: 'Venice needs VENICE_API_KEY — paste it with /venicekey' };
  const base = (process.env.VENICE_API_BASE || 'https://api.venice.ai/api/v1').replace(/\/$/, '');
  const { model, resolution, duration, aspectRatio } = veniceVideoSpec(id);
  const capUsd = Number(process.env.VENICE_VIDEO_MAX_USD || 3);
  // The motion line goes to Venice UNSCRUBBED. `sanitizeMotionForVideoProviders()` swaps words like "nipple" for
  // "shadow" because Replicate's model makers refuse them; Venice's own product does not, and running their scrubber
  // on this vendor's input is the premature-sanitization bug from 22 Sep. Venice's own policy still applies — a prompt
  // it will not take comes back 422, which is the vendor saying no, and a 422 is final for that prompt.
  const motion = prompt.replace(/\s{2,}/g, ' ').trim();
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const post = (path: string, body: unknown, ms = 120_000) =>
    fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });

  try {
    // Start frame inline (see note above).
    const r = await fetch(imageUrl, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) return { success: false, provider: id, error: `could not read the start frame (HTTP ${r.status})` };
    const mime = r.headers.get('content-type') || 'image/jpeg';
    const imageData = `data:${mime};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;

    const body: Record<string, unknown> = {
      model,
      prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${motion.substring(0, 1400)}`,
      negative_prompt: 'cartoon, CGI, 3D render, plastic skin, deformed hands, extra fingers, morphing face, text, watermark, logo',
      image_url: imageData,
      duration,
      resolution,
      aspect_ratio: aspectRatio,
    };

    // ---- 1. Quote. Venice prices video per model/length/resolution and will not tell you up front otherwise.
    let quoted = '';
    try {
      const q = await post('/video/quote', body, 60_000);
      if (q.ok) {
        const qj: any = await q.json();
        // Venice answers `{"quote":0.52}` — a bare dollar number under `quote` (probed live 22 Sep 2026).
        // The other names are kept as a belt: a cap that reads a field the vendor does not send is not a cap,
        // it is a cap-shaped comment, and it would pass any price through in silence.
        const usd = Number(
          (typeof qj?.quote === 'number' ? qj.quote : qj?.quote?.usd)
          ?? qj?.price_usd ?? qj?.cost_usd ?? qj?.usd ?? qj?.price ?? NaN,
        );
        if (Number.isFinite(usd)) {
          quoted = ` · ~$${usd.toFixed(2)}`;
          if (usd > capUsd) {
            return {
              success: false, provider: id,
              error: `Venice quoted $${usd.toFixed(2)} for ${duration} at ${resolution} — over the $${capUsd} cap. ` +
                `Nothing was queued. Raise VENICE_VIDEO_MAX_USD or shorten VENICE_VIDEO_DURATION.`,
            };
          }
        }
      }
    } catch { /* a quote that does not answer must not block the render */ }

    await ctx.reply(
      `🎬 *Generating video with ${providerGrade(id).split(' (')[0]}...*\n\n_${model} · ${resolution} · ${duration}${quoted} · Venice credits · 2–6 minutes..._`,
      { parse_mode: 'Markdown' },
    );

    // ---- 2. Queue.
    const qres = await post('/video/queue', body);
    if (!qres.ok) {
      const txt = (await qres.text()).slice(0, 220);
      const hint = qres.status === 402 ? ' — top up at venice.ai/settings/billing'
        : qres.status === 422 ? ' — Venice refused this prompt under its own content policy'
        : qres.status === 401 ? ' — key rejected; re-paste with /venicekey'
        : '';
      return { success: false, provider: id, error: `Venice ${qres.status}${hint}: ${txt}` };
    }
    const queued = (await qres.json()) as { queue_id?: string; download_url?: string };
    if (!queued?.queue_id) return { success: false, provider: id, error: 'Venice queued nothing (no queue_id)' };
    console.log(`🎬 Venice queued ${model} → ${queued.queue_id}`);

    // ---- 3. Poll until it hands back bytes (or a private-model download_url).
    const deadline = Date.now() + Number(process.env.VENICE_VIDEO_TIMEOUT_MS || 900_000);
    let bytes: Buffer | null = null;
    while (Date.now() < deadline && !bytes) {
      await new Promise((s) => setTimeout(s, 10_000));
      const pr = await post('/video/retrieve', { model, queue_id: queued.queue_id }, 180_000);
      if (!pr.ok) {
        if (pr.status >= 500 || pr.status === 429) continue;   // transient; keep waiting
        return { success: false, provider: id, error: `Venice retrieve ${pr.status}: ${(await pr.text()).slice(0, 180)}` };
      }
      const ct = pr.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const st = (await pr.json()) as { status?: string; download_url?: string };
        if (st?.download_url) {
          const dl = await fetch(st.download_url, { signal: AbortSignal.timeout(180_000) });
          if (dl.ok) bytes = Buffer.from(await dl.arrayBuffer());
        }
        continue;                                             // PROCESSING
      }
      bytes = Buffer.from(await pr.arrayBuffer());
    }
    if (queued.download_url && !bytes) {
      const dl = await fetch(queued.download_url, { signal: AbortSignal.timeout(180_000) });
      if (dl.ok) bytes = Buffer.from(await dl.arrayBuffer());
    }
    if (!bytes?.length) return { success: false, provider: id, error: 'Venice did not return a video in time' };

    // ---- 4. Bytes → a URL the rest of the pipeline already knows how to use.
    //         The stem is prefixed, so this can never overwrite `{pageId}.mp4` (the base cut /film build reads).
    const stem = `venice-${pageId || 'shot'}-${Date.now()}`;
    if (!persistShotBytes(stem, bytes)) return { success: false, provider: id, error: 'could not save the Venice video' };
    console.log(`✅ Venice video ${model}: ${(bytes.length / 1e6).toFixed(2)}MB → ${stem}.mp4`);
    return { success: true, videoUrl: shotPublicUrl(stem), provider: id, needsPolling: false };
  } catch (err: any) {
    console.error(`Venice video error (${id}):`, err?.message);
    return { success: false, provider: id, error: String(err?.message || 'error').slice(0, 200) };
  }
}

/** Wan 2.7 image→video via REPLICATE_API_TOKEN (additive, 22 Sep 2026). Boldest on emotional close shots in the film #8 test. */
async function tryWan(imageUrl: string, prompt: string, ctx: Context): Promise<VideoGenerationResult> {
  if (!replicate) return { success: false, provider: 'wan', error: 'Wan needs REPLICATE_API_TOKEN' };
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  const rawDur = parseInt(process.env.WAN_DURATION || '10', 10);
  const duration = Number.isFinite(rawDur) ? Math.min(15, Math.max(2, rawDur)) : 10;
  try {
    await ctx.reply(`🎬 *Generating video with Wan 2.7...*\n\n_${VIDEO_MODELS.wanReplicate} · 720p · ${duration}s · takes 2–5 minutes..._`, { parse_mode: 'Markdown' });
    const out = await replicate.run(VIDEO_MODELS.wanReplicate as `${string}/${string}`, {
      input: {
        prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
        negative_prompt: 'cartoon, CGI, 3D render, plastic skin, deformed hands, extra fingers, morphing face, text, watermark, logo',
        first_frame: imageUrl,
        duration,
        resolution: '720p',
      },
    });
    const videoUrl = replicateVideoUrl(out);
    if (videoUrl) {
      console.log('✅ Wan via Replicate succeeded:', videoUrl.substring(0, 80) + '…');
      return { success: true, videoUrl, provider: 'wan', needsPolling: false };
    }
    return { success: false, provider: 'wan', error: 'Wan returned invalid output' };
  } catch (wanErr: any) {
    console.error('Wan error:', wanErr.message);
    return { success: false, provider: 'wan', error: wanErr.message };
  }
}

/** Grok Imagine Video 1.5 image→video via REPLICATE_API_TOKEN (additive, 22 Sep 2026). Cheapest realistic engine in the film #8 test. */
async function tryGrok(imageUrl: string, prompt: string, ctx: Context): Promise<VideoGenerationResult> {
  if (!replicate) return { success: false, provider: 'grok', error: 'Grok needs REPLICATE_API_TOKEN' };
  const safeMotion = sanitizeMotionForVideoProviders(prompt);
  const rawDur = parseInt(process.env.GROK_VIDEO_DURATION || '10', 10);
  const duration = Number.isFinite(rawDur) ? Math.min(15, Math.max(1, rawDur)) : 10;
  try {
    await ctx.reply(`🎬 *Generating video with Grok Imagine 1.5...*\n\n_${VIDEO_MODELS.grokReplicate} · 720p · ${duration}s · takes 1–4 minutes..._`, { parse_mode: 'Markdown' });
    // Grok validates the image URL's file extension; a URL without one is sent inline instead (film #8: "Invalid image format").
    let image = imageUrl;
    if (!/\.(jpe?g|png|webp)(\?|$)/i.test(imageUrl)) {
      const r = await fetch(imageUrl, { signal: AbortSignal.timeout(30_000) });
      const type = r.headers.get('content-type') || 'image/jpeg';
      image = `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
    }
    const out = await replicate.run(VIDEO_MODELS.grokReplicate as `${string}/${string}`, {
      input: {
        prompt: `Cinematic fragment. ${VIDEO_MOTION_ANCHOR} ${safeMotion.substring(0, 350)}`,
        image,
        duration,
        resolution: '720p',
        aspect_ratio: '16:9',
      },
    });
    const videoUrl = replicateVideoUrl(out);
    if (videoUrl) {
      console.log('✅ Grok Imagine via Replicate succeeded:', videoUrl.substring(0, 80) + '…');
      return { success: true, videoUrl, provider: 'grok', needsPolling: false };
    }
    return { success: false, provider: 'grok', error: 'Grok returned invalid output' };
  } catch (grokErr: any) {
    console.error('Grok video error:', grokErr.message);
    return { success: false, provider: 'grok', error: grokErr.message };
  }
}

// =============================================================================
// FILM DIRECTOR AGENT — Modify Video (fashion / editorial layer)
// =============================================================================

const MODIFY_VIDEO_MODE = 'flex_1';
/** Luma edit output size. 720p is Luma's default and its cheaper tier; raise only on Elena's word. */
const MODIFY_VIDEO_RESOLUTION = (process.env.MODIFY_VIDEO_RESOLUTION || '720p').trim();
/** Kling 4.0 output size. 1080p is the model's own default and what the Kling step gave before; `KLING_VIDEO_RESOLUTION=720p` is the cheaper one. */
const KLING_VIDEO_RESOLUTION = ['720p', '1080p'].includes((process.env.KLING_VIDEO_RESOLUTION || '').trim())
  ? (process.env.KLING_VIDEO_RESOLUTION as string).trim()
  : '1080p';
/**
 * Kling 4.0 base video length. Elena, 7 Dec 2026: 8 s ("maybe 8 sec is better?") — longer than the 5 s she found short,
 * short enough that one take does not drift (film #8: a take wandered off at 8.5 s). `KLING_VIDEO_SECONDS` overrides, 3–30.
 */
const KLING_VIDEO_SECONDS = ((): number => {
  const n = Math.round(Number(process.env.KLING_VIDEO_SECONDS));
  return Number.isFinite(n) && n >= 3 && n <= 30 ? n : 8;
})();
/**
 * Director's Cut when Luma's own wallet refuses (6 Dec 2026, Elena: "adult arthouse" — open, sensual,
 * realistic, never porn, never degrading). Venice video editors, in order, read live from Venice's catalog:
 *   1. wan-2-7-video-to-video — "Wan 2.7 Edit", uncensored:true, edits a clip from text, up to 1080p
 *   2. kling-v4-video-to-video — "Kling 4.0 Edit", higher fidelity but NOT uncensored (tried only if Wan fails)
 * Not minimax-h3-max-recast: it REPLACES the people with people from reference photos (not a restyle).
 * Replicate's luma/modify-video was discontinued by its provider (422 "Version disabled", 6 Dec).
 * PAID and ON DEMAND ONLY: runs from /dcut <page>, never automatically after /visualize.
 */
const DCUT_VENICE_EDITORS: Array<{ model: string; resolution: string; name: string }> = [
  { model: (process.env.DCUT_VENICE_MODEL || 'wan-2-7-video-to-video').trim(), resolution: '1080p', name: 'Wan 2.7 Edit · uncensored' },
  { model: (process.env.DCUT_VENICE_BACKUP_MODEL || 'kling-v4-video-to-video').trim(), resolution: '1080p', name: 'Kling 4.0 Edit' },
].filter(e => e.model);

function escapeMd(s: string): string {
  return s.replace(/([_*\[\]()~`>#+\-=|{}.!])/g, '\\$1');
}

interface ModifyVideoResult {
  success: boolean;
  generationId?: string;
  videoUrl?: string;
  error?: string;
}

/**
 * The registers a Director's Cut can lead with (Elena, 7 Dec 2026). The writer invents the actual effect from the
 * poem; these lines only say what kind of effect it is.
 *
 * EVERY REGISTER IS SOMETHING A CAMERA CAN FILM — light, colour of light, water, glass, weather — never a way of
 * painting. Earned the same day: the register was called IMPRESSIONIST and said "the air itself turns to paint:
 * broken strokes of colour"; Kling's edit repainted the whole frame and the woman came out as an oil painting
 * (Elena: "the woman looks painted like from a cartoon - the video should be realistic human"). A video editor
 * cannot paint the room and photograph the person. Her April Luma cuts kept people real because their directions
 * were grading and lighting words. Do not put a painting word back here; stripPaintWords() is the net behind it.
 */
const DCUT_TREATMENTS: ReadonlyArray<{ name: string; how: string }> = [
  { name: 'SURREAL', how: 'one impossible thing happens to the place, the light or an object that is already in the picture, filmed as if it truly happened in front of the camera (water, light, glass, mist, smoke, weather, gravity), while the person stays real and untouched by it.' },
  { name: 'BROKEN LIGHT', how: 'the light itself breaks into small trembling patches of colour: dappled, shimmering reflections on floor, glass and walls, colours vibrating against each other, edges softened by heat haze, mist or rippled glass. All of it photographed on set, the way a camera sees sun through leaves or a street through rain.' },
  { name: 'FEVER COLOUR', how: 'the room is relit in hot saturated coloured light and deep shadow with one burning hue, as from gels, neon or fire: wet reflections, heat you can see on skin and walls, on a real photographed scene.' },
];
let dcutTreatmentTurn = Math.floor(Date.now() / 86_400_000); // starts on a different register each day, then turns per cut

/** The next effect register, in turn: the same wheel for the still, the motion and the cut. */
function nextEffectRegister(): { name: string; how: string } {
  return DCUT_TREATMENTS[dcutTreatmentTurn++ % DCUT_TREATMENTS.length]!;
}

/**
 * THE AREAREA WAY, for the still (Elena, 7 Dec 2026: "adapt the maximum of those brilliant accomplishments that were in
 * Arearea ... maximum human, realistic, moving ... surrealistic, impressionistic effects ... bonded to my true poetry").
 * Arearea's look was written into the still before any video was made (film9_stanza_work/arearea/arearea_plan_v4_dance.py):
 * real skin, the body caught mid-movement, the colour as light on skin and floor, true black. A video engine can only
 * film what the still already holds, and a later edit redraws the face, so all of it goes here.
 */
function liveStillDirective(effect: { name: string; how: string }): string {
  return `
THE AREAREA WAY (this frame is filmed afterwards, so everything the film needs must already be in it):
- A PHOTOGRAPH OF REAL PEOPLE: real skin with pores, fine hairs and uneven tone, sweat or water on it; no retouching, no smooth doll skin, no illustration. Heavy 35mm film grain. True black in the shadows.
- CAUGHT MID-MOVEMENT: the body is in the middle of an action that comes from THIS poem's own verbs and images (turning, rising, crossing into the light, reaching, falling back, dancing, hair or fabric swinging). Motion blur on hair, hands or fabric, the face sharp. Never posed, never just sitting or standing, unless the poem itself is about stillness.
- ONE EFFECT IN FRONT OF THE CAMERA, register ${effect.name}: ${effect.how} Invent the actual effect from THIS poem's central image and write it as light, colour of light, water, glass, mist, smoke or weather that is physically in the scene and falls on the skin, the floor and the air.
- ONE OR TWO BURNING COLOURS as light against deep black, never an evenly lit room.
- Full body or medium-wide when a person is in the frame, so there is room to move.
- The picture fills the whole frame edge to edge: no letterbox bars, no black borders.
- Name no artist and no art movement in the prompt: describe what the camera sees.`;
}

/** THE AREAREA WAY, for the movement direction: "the bodies always moving", the face alive, the camera with them. */
function liveMotionBrief(effect: { name: string; how: string }): string {
  return `Write the movement direction for the ${KLING_VIDEO_SECONDS} seconds that follow the still (3–5 sentences, max 120 words). Literary, sensual, art-film: erotic through movement, light, fabric, breath and skin, never pornographic literal.

LIVE MOVEMENT (not sitting, not just walking):
- The body never stops: one continuous action with a beginning, a turn and an end, grown from THIS poem's own verbs and images (rising, turning, crossing the room, reaching, falling back, dancing, hair and fabric swinging, a hand sliding from hair to neck).
- The face is alive: breath, parted lips, a slow blink, the eyes finding the lens.
- The camera moves with the body: handheld, circling slowly or pushing in.
- The effect that is in the still keeps happening and moves (register ${effect.name}): say what the light, colour, water, glass, mist or smoke does across skin, floor and air while the body moves.`;
}

/**
 * Build a fashion/editorial modify prompt driven by the poem's content.
 * The LLM reads the poem and decides *what kind* of beauty/fashion treatment
 * fits — not a generic "make it pretty" blanket.
 */
async function buildFashionEditorialPrompt(opts: {
  title: string;
  theme: string;
  englishExcerpt: string;
  knowledgeKeys: string[];
  /** The page's own picture in words (its still prompt). Without it every cut got the same fabric words. */
  scene?: string;
}): Promise<string> {
  const { title, theme, englishExcerpt, knowledgeKeys } = opts;
  const scene = String(opts.scene || '').split('MANDATORY EXCLUSIONS')[0]!.replace(/\s+/g, ' ').trim().slice(0, 800);
  // Elena, 7 Dec 2026: "special effects, super cool arthouse artistic, adult, juicy, hot, surrealistic, impressionism".
  // The lead register turns with every cut, so two pages in a row do not get the same effect; the poem may overrule it.
  const lead = DCUT_TREATMENTS[dcutTreatmentTurn++ % DCUT_TREATMENTS.length]!;

  // 7 Dec 2026 (Elena: "it should not be stale… I have my true content"). The old text forbade describing
  // the scene and handed over a phrase list, so 25 of 32 logged cuts said "fabric" and Luma framed a dress.
  const systemPrompt = `You are the film director of ATUONA — underground poetry as arthouse cinema for adults (not Instagram beauty, not stock glamour).

You direct a second pass over ONE existing clip of this page: its Director's Cut. Your text tells a video-editing model what to KEEP and what to CHANGE.

THE PAGE'S OWN PICTURE (this is the content — it must stay recognisable):
${scene || '(no description saved — work from the title and the lines below)'}

Write the direction in this order (60–110 words, plain sentences):
1. KEEP — say who is in frame as they appear (hair, face visible, what they wear), the place, and the one or two objects that carry the poem. The same real person, the same face, stays in frame from first second to last.
2. CHANGE — ONE bold authored effect, named in its first words, that a viewer could not miss. Lead register for this cut: ${lead.name} — ${lead.how} Use another register only if this poem plainly demands it. Build the effect from THIS poem's own images (its light, weather, colour, objects, numbers, words), and say concretely what the viewer sees change, where the light comes from and which colours burn. The effect must be something a film camera could record on set: light, coloured light, shadow, reflection, water, glass, mist, smoke, weather, particles of light, lens and focus.
3. One sentence of feeling, adult and warm-blooded: desire carried by light, heat, skin tone, breath and colour — never by acts.

RULES:
- Every page gets its own look. Do not use set phrases such as "sculpt silhouette", "moonlit specular", "couture", "fabric drape", "chiaroscuro grade" or "Wong Kar-wai" unless the poem itself calls for them.
- Never turn the person into a faceless figure, a silhouette or a mannequin. Never swap their clothes for a dress or their place for a corridor unless that is in the picture above.
- Never name characters (write "the woman", "the man"). Never describe body actions or touching.
- Never add people or animals. Nothing new enters the frame except what the one effect itself needs. Never cartoon, 3D, Pixar, toy or mascot language.
- This is live-action film from first frame to last: a real photographed person with real skin, real fabric, real walls. NEVER use a painting or drawing word: paint (as a technique), painted look, painterly, brush, brushstroke, stroke, canvas, oil, watercolour, pigment, sketch, illustration, drawing, animation, impressionist, expressionist. Say what the LIGHT does instead.
- Never name a painter or a film director; describe the technique instead.
- Plain running sentences only: no headings, no labels such as KEEP or CHANGE, no markdown, no asterisks.
${VIDEO_PROVIDER_HARD_BANS}
- Return ONLY the direction. No quotes, no preamble.`;

  const userMsg = `TITLE: "${title}"
THEME: ${theme}
POEM EXCERPT: ${englishExcerpt.substring(0, 800)}
KNOWLEDGE MODULES ACTIVE: ${knowledgeKeys.join(', ')}

Write the Director's Cut direction for this page.`;

  try {
    const result = await createContent(`${systemPrompt}\n\n---\n\n${userMsg}`, 300, true);
    return sanitizeModifyPrompt(result.trim());
  } catch (err) {
    return MODIFY_SAFE_FALLBACK_PROMPT;
  }
}

/**
 * Call Luma Modify Video API to add a fashion/editorial layer to a base video.
 * Returns the generation ID for polling, or null on failure.
 */
async function startModifyVideo(
  baseVideoUrl: string,
  firstFrameImageUrl: string,
  fashionPrompt: string,
  /** The page whose own still anchors the cut. Leave out for the moderation-safe retry (text only). */
  page?: PageVisualization
): Promise<ModifyVideoResult> {
  if (!lumaApiKey) {
    return { success: false, error: 'No LUMA_API_KEY — modify pass skipped' };
  }

  // Luma's documented edit (docs.agents.lumalabs.ai/guides/videos/editing, read 7 Dec 2026):
  //   type:"video_edit" + source{url,media_type} + video.edit.strength + video.start_frame.
  // corrects: the shape sent until 7 Dec (type:"video" + mode + media.url) — was believed to be a Modify,
  // now proven NOT to be one: Luma ignores `mode` and `media` (a probe with mode:"nonsense" and media.url:12345
  // was refused only for its empty prompt) and makes a NEW text-only video. Page 100's "cut" was billed
  // type:"video", 100 credits, 720p, 5 s and showed a dress in a corridor instead of the base clip.
  // Field shapes proven free, with a source that 404s so nothing could start: start_frame accepts
  // {data: <base64>, media_type} and {url}; a missing source.media_type is a 400.
  const frame = page ? await directorsCutStartFrame(page, firstFrameImageUrl, baseVideoUrl) : null;
  const send = async (withFrame: boolean): Promise<ModifyVideoResult> => {
    const body = {
      model: VIDEO_MODELS.lumaDirect, // ray-3.2
      type: 'video_edit',
      prompt: fashionPrompt,
      source: { url: baseVideoUrl, media_type: 'video/mp4' },
      video: {
        resolution: MODIFY_VIDEO_RESOLUTION,
        edit: { strength: MODIFY_VIDEO_MODE },
        ...(withFrame && frame ? { start_frame: { data: frame.data, media_type: frame.mediaType } } : {}),
      },
    };
    console.log(`🎬✨ Starting Director's Cut edit on Luma (${MODIFY_VIDEO_MODE}, ${MODIFY_VIDEO_RESOLUTION}, start frame: ${withFrame && frame ? frame.from : 'none'})...`);
    console.log('Modify request:', JSON.stringify({
      ...body,
      video: { ...body.video, ...(withFrame && frame ? { start_frame: `<${frame.from}, ${frame.kb} KB>` } : {}) },
    }, null, 2));
    try {
      const resp = await fetch(`${LUMA_API_URL}/generations`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${lumaApiKey}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(body),
        signal: lumaCreateSignal()
      });
      const text = await resp.text();
      console.log('Modify response:', resp.status, text.substring(0, 600));
      if (resp.ok) {
        const data = JSON.parse(text);
        return { success: true, generationId: data.id };
      }
      return { success: false, error: `Luma Modify API ${resp.status}: ${text.substring(0, 200)}` };
    } catch (err: any) {
      console.error('Modify Video network error:', err.message);
      return { success: false, error: err.message };
    }
  };

  let result = await send(true);
  // A still Luma cannot use must never cost the cut: try once more on the clip and the text alone.
  if (!result.success && frame && /start_frame/i.test(String(result.error))) {
    console.log("Director's Cut: Luma refused the start frame — retrying without it");
    result = await send(false);
  }
  return result;
}

/**
 * The page's own still for the cut's first frame, as bytes (Luma answered 404 fetching an expired Replicate
 * link, so links are not passed on). First that loads wins: the saved shots/<page>-still.jpg, the gallery
 * still, the video keyframe. None loads → null, and the cut runs on the clip and the text alone.
 */
async function directorsCutStartFrame(
  page: PageVisualization,
  firstFrameImageUrl: string,
  baseVideoUrl?: string
): Promise<{ data: string; mediaType: string; from: string; kb: number } | null> {
  if (/^(0|off|false|no)$/i.test(String(process.env.DCUT_START_FRAME || '').trim())) return null;
  const tries: Array<{ from: string; load: () => Promise<Buffer | null> }> = [];
  // 7 Dec 2026, page 100: the base video was made from the softened video keyframe (a close shot) and the cut was
  // anchored on the gallery still (a wide shot). The cut opened on one picture and turned into the other, and the
  // woman's face changed on the way. The anchor must be the clip's OWN first frame.
  if (baseVideoUrl) tries.push({ from: "the video's own first frame", load: () => videoFirstFrame(baseVideoUrl) });
  // A page with a softened keyframe was NOT filmed from its gallery still: for it, no other picture may stand in.
  const stillIsTheSource = !page.videoKeyframeUrl;
  const local = path.join(shotsDir(), `${page.pageId}-still.jpg`);
  if (stillIsTheSource) tries.push({ from: 'saved still', load: async () => (fs.existsSync(local) ? fs.readFileSync(local) : null) });
  const seen = new Set<string>();
  for (const [from, url] of (stillIsTheSource ? [
    ['gallery still', firstFrameImageUrl], ['gallery still', page.imageUrlHorizontal], ['gallery still', page.imageUrl],
  ] : []) as Array<[string, string | undefined]>) {
    if (!url || !/^https?:\/\//i.test(url) || seen.has(url)) continue;
    seen.add(url);
    tries.push({
      from,
      load: async () => {
        const r = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        return r.ok ? Buffer.from(await r.arrayBuffer()) : null;
      },
    });
  }
  for (const t of tries) {
    try {
      const buf = await t.load();
      if (!buf || buf.length < 2_000 || buf.length > 12_000_000) continue;
      const mediaType = imageMediaType(buf);
      if (!mediaType) continue; // an expired link answers with JSON, not a picture
      return { data: buf.toString('base64'), mediaType, from: t.from, kb: Math.round(buf.length / 1024) };
    } catch { /* next source */ }
  }
  console.log(`Director's Cut #${page.pageId}: no still could be loaded — cut runs without a start frame`);
  return null;
}

/** First frame of a clip as JPEG bytes (ffmpeg; the saved shot file when we have it, else the link). null = unreadable. */
async function videoFirstFrame(videoUrl: string): Promise<Buffer | null> {
  const out = path.join(os.tmpdir(), `dcut-frame-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);
  try {
    await execFileText('ffmpeg', ['-v', 'error', '-y', '-i', localShotFile(videoUrl) || videoUrl, '-frames:v', '1', '-q:v', '2', out], 60_000);
    return fs.existsSync(out) ? fs.readFileSync(out) : null;
  } catch {
    return null;
  } finally {
    try { fs.unlinkSync(out); } catch { /* nothing was written */ }
  }
}

/** Width, height and length of a clip (ffprobe; a saved shot file or a link). null = unreadable. */
async function probeClip(file: string): Promise<{ w: number; h: number; seconds: number } | null> {
  try {
    const out = await execFileText('ffprobe', ['-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height:format=duration', '-of', 'json', file], 45_000);
    const j = JSON.parse(out) as { streams?: Array<{ width?: number; height?: number }>; format?: { duration?: string } };
    const w = Number(j.streams?.[0]?.width), h = Number(j.streams?.[0]?.height), seconds = Number(j.format?.duration);
    return w > 0 && h > 0 && seconds > 0 ? { w, h, seconds } : null;
  } catch {
    return null;
  }
}

/**
 * Director's Cut as the FREE FINISHING PASS, asked first (Elena, 7 Dec 2026: "Yes ... golden middle").
 * ffmpeg on this server grades the base video the way Arearea was finished (src/atuona-dcut-finish.ts): true black,
 * colour in the shadows, glowing highlights, an afterimage on what moves, grain. No model runs, so the face, the dress
 * and the room stay exactly as the base video filmed them, and it costs nothing. Saved as dcut-<page>-finish-<time>.mp4.
 * The paid edits (Kling, Luma, Venice) are unchanged behind it: automatically if this fails, or on `/dcut ai <page>`.
 * `DCUT_FINISH=off` in .env removes this step.
 */
async function directorsCutViaFinish(
  baseVideoUrl: string,
  pageId: string,
  register?: string
): Promise<{ success: boolean; videoUrl?: string; look?: DcutFinishLook; error?: string }> {
  if (!dcutFinishEnabled()) return { success: false, error: 'switched off (DCUT_FINISH)' };
  const src = localShotFile(baseVideoUrl) || baseVideoUrl;
  const clip = await probeClip(src);
  if (!clip) return { success: false, error: 'could not read the base video' };
  const look = dcutFinishLook(register, dcutTreatmentTurn++);
  const stem = `dcut-${pageId}-finish-${Date.now()}`;
  const out = path.join(shotsDir(), `${stem}.mp4`);
  try {
    fs.mkdirSync(shotsDir(), { recursive: true });
    console.log(`🎬✨ Director's Cut #${pageId}: finishing pass (${look}, ffmpeg, free) on ${clip.w}x${clip.h}, ${clip.seconds.toFixed(2)} s...`);
    // `nice`: the grade must never starve the bots that share this two-core server.
    await execFileText('nice', ['-n', '10', 'ffmpeg', ...dcutFinishArgs(src, out, look, clip.w, clip.h, clip.seconds)], 480_000);
    if (!fs.existsSync(out) || fs.statSync(out).size < 50_000) throw new Error('ffmpeg wrote no file');
    console.log(`✅ Director's Cut ready via finishing pass (${look}, free): ${shotPublicUrl(stem)}`);
    return { success: true, videoUrl: shotPublicUrl(stem), look };
  } catch (e: any) {
    try { if (fs.existsSync(out)) fs.unlinkSync(out); } catch { /* a half-written file of this call only */ }
    console.error("Director's Cut finishing pass error:", String(e?.message || e).slice(0, 400));
    return { success: false, error: String(e?.message || e).slice(0, 200) };
  }
}

/** What a Kling edit is told on top of the page's own direction. The clip is @video_1 in Kling's prompt language. */
function dcutKlingPrompt(fashionPrompt: string): string {
  // "Restyle" was read as "repaint" (7 Dec 2026, page 100). The clip is live-action and must stay so.
  return ('Relight and grade @video_1 as adult arthouse cinema. It is live-action film footage and must stay live-action: ' +
    'real photographed people with real skin texture and pores, real fabric, real walls, a real lens. ' + // said positively: naming what it must not be primes it
    'Keep the same people, the same faces and bodies, the same motion, camera and timing. Change only the light, ' +
    'the colour, the atmosphere and the one effect described here: ' + stripPaintWords(fashionPrompt)).replace(/\s{2,}/g, ' ').trim().slice(0, 2600);
}

/**
 * Director's Cut on Kling 4.0, asked FIRST (Elena, 7 Dec 2026: "rotate kling and luma with their places, putting kling
 * first" — she found the Kling base video better than Luma's cut). Same model and wallet as the base video (Replicate):
 * `base_video` + a prompt. Schema read 7 Dec 2026: the output keeps the clip's length and aspect ratio; the clip must
 * be 3–30 s and 700–4553 px per side. Price page the same day: $0.094/s at 720p, $0.141/s at 1080p for a video input
 * (Venice quoted $1.78 for the same 5 s edit). Saved as dcut-<page>-kling-<time>.mp4, like every other cut.
 * `DCUT_KLING=off` puts Luma back first. A failure here costs nothing and the caller goes on to Luma.
 */
async function directorsCutViaKling(
  baseVideoUrl: string,
  fashionPrompt: string,
  pageId: string
): Promise<{ success: boolean; videoUrl?: string; error?: string }> {
  if (/^(0|off|false|no)$/i.test(String(process.env.DCUT_KLING || '').trim())) return { success: false, error: 'switched off (DCUT_KLING)' };
  if (!replicate) return { success: false, error: 'Kling needs REPLICATE_API_TOKEN' };
  if (!/kling-v4/i.test(VIDEO_MODELS.klingReplicate)) return { success: false, error: `${VIDEO_MODELS.klingReplicate} cannot edit a video` };
  try {
    const input = { prompt: dcutKlingPrompt(fashionPrompt), base_video: baseVideoUrl, resolution: KLING_VIDEO_RESOLUTION };
    console.log(`🎬✨ Starting Director's Cut edit on Kling (${VIDEO_MODELS.klingReplicate}, ${KLING_VIDEO_RESOLUTION})...`);
    console.log('Kling edit request:', JSON.stringify(input, null, 2));
    const out = await replicate.run(VIDEO_MODELS.klingReplicate as `${string}/${string}`, { input });
    let url: string | null = null;
    if (out != null) {
      const first = Array.isArray(out) ? String(out[0]) : String(out);
      if (first.startsWith('http')) url = first;
      if (!url && typeof out === 'object') {
        const o = out as { url?: () => URL };
        if (typeof o.url === 'function') { try { url = o.url().href; } catch { /* not a file output */ } }
      }
    }
    if (!url) return { success: false, error: 'Kling returned no video' };
    // Replicate's link is short-lived: keep the file next to the shots until the laptop pulls it to drive D.
    let kept = url;
    try {
      const dl = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      const stem = `dcut-${pageId}-kling-${Date.now()}`;
      if (dl.ok && persistShotBytes(stem, Buffer.from(await dl.arrayBuffer()))) kept = shotPublicUrl(stem);
    } catch (e: any) {
      console.warn(`Director's Cut #${pageId}: could not keep the Kling file (${e?.message}) — its link is short-lived`);
    }
    console.log(`✅ Director's Cut ready via Kling: ${kept}`);
    return { success: true, videoUrl: kept };
  } catch (e: any) {
    console.error("Director's Cut Kling edit error:", e?.message);
    return { success: false, error: String(e?.message || e) };
  }
}

/** Save the finished Director's Cut on the page and send it to Telegram (same for every route). */
async function deliverDirectorsCut(
  dcUrl: string,
  ctx: Context,
  visualization: PageVisualization,
  fashionPrompt: string,
  via: string
): Promise<void> {
  visualization.directorsCutVideoUrl = dcUrl;
  saveState();
  // Plain caption only — CDN URLs contain "_" which breaks Telegram Markdown entities.
  const viaLine = via === 'Luma' ? ` · ${MODIFY_VIDEO_MODE}` : ` · ${via}`;
  const cap = `Director's Cut ready${viaLine}\n\n${fashionPrompt.substring(0, 200).trim()}${fashionPrompt.length > 200 ? '…' : ''}`;
  try {
    await ctx.replyWithVideo(dcUrl, { caption: cap });
  } catch {
    await ctx.reply(`Director's Cut ready${viaLine} (open link):\n${dcUrl}`);
  }
}

const veniceKey = (): string => (process.env.VENICE_API_KEY || '').trim();

/** Local file behind one of our /films/shots URLs, or null. */
function localShotFile(url: string): string | null {
  const m = url.match(/\/films\/shots\/([A-Za-z0-9._-]+\.mp4)/);
  if (!m || !m[1]) return null;
  const f = path.join(shotsDir(), decodeURIComponent(m[1]));
  return fs.existsSync(f) ? f : null;
}

function execFileText(cmd: string, args: string[], ms: number): Promise<string> {
  return new Promise((resolve, reject) =>
    execFile(cmd, args, { timeout: ms, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => err ? reject(err) : resolve(String(stdout))));
}

async function hasAudio(file: string): Promise<boolean> {
  try {
    return (await execFileText('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], 20_000)).trim().length > 0;
  } catch { return false; }
}

/**
 * Wan 2.7 Edit writes picture only: put the base clip's own sound back (same length).
 * Writes a NEW file `<stem>.sound.mp4` and returns its name; the silent edit stays as it is.
 */
async function keepBaseSound(editedFile: string, baseFile: string | null): Promise<string | null> {
  if (!baseFile || await hasAudio(editedFile) || !(await hasAudio(baseFile))) return null;
  const out = editedFile.replace(/\.mp4$/, '.sound.mp4');
  try {
    await execFileText('ffmpeg', ['-n', '-v', 'error', '-i', editedFile, '-i', baseFile,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', out], 120_000);
    console.log(`🔊 Director's Cut: base sound kept → ${path.basename(out)}`);
    return path.basename(out, '.mp4');
  } catch (e: any) {
    console.warn('Director\'s Cut: could not keep base sound:', e?.message);
    return null;
  }
}

/**
 * The base clip's length in seconds, measured with ffprobe (local shot file first, else the URL).
 * Venice's video editors want it as TEXT holding the seconds, e.g. "10.03" (max 300). Proven free on
 * 6 Dec 2026 with a deliberately broken order: "Auto" → 400 "duration must be a positive number";
 * 10.03 as a number → 400 "Expected string"; "10.03" → duration accepted, by wan-2-7 and kling-v4.
 * null = the clip cannot be read.
 */
async function clipSeconds(videoUrl: string): Promise<number | null> {
  try {
    const out = await execFileText('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
      localShotFile(videoUrl) || videoUrl], 30_000);
    const sec = Number(out.trim());
    return Number.isFinite(sec) && sec > 0 ? Math.round(sec * 100) / 100 : null;
  } catch { return null; }
}

/** Venice's own price for one editor on this clip (free; no money moves). null = no answer. */
async function veniceDcutQuote(editor: { model: string; resolution: string }, baseVideoUrl: string, prompt: string, seconds?: number | null): Promise<number | null> {
  const key = veniceKey();
  if (!key) return null;
  const known = seconds ?? await clipSeconds(baseVideoUrl);
  if (!known) return null;
  const duration = String(known);
  const base = (process.env.VENICE_API_BASE || 'https://api.venice.ai/api/v1').replace(/\/$/, '');
  try {
    const q = await fetch(`${base}/video/quote`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: editor.model, prompt, video_url: baseVideoUrl, duration, resolution: editor.resolution }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!q.ok) return null;
    const qj: any = await q.json();
    const usd = Number(typeof qj?.quote === 'number' ? qj.quote : qj?.quote?.usd);
    return Number.isFinite(usd) ? usd : null;
  } catch { return null; }
}

/** The register every Venice Director's Cut carries on top of the (Luma-safe) fashion direction. */
function dcutVenicePrompt(fashionPrompt: string): string {
  return ('Adult arthouse restyle of THIS exact clip, ATUONA underground aesthetic: sensual, implied erotic, ' +
    'luxurious and dignified — never pornographic, never degrading. Keep the same people, faces, bodies, ' +
    'motion, camera and timing; do not cover or censor what is already in frame. Photorealistic human skin, ' +
    'real film grain. ' + fashionPrompt).replace(/\s{2,}/g, ' ').trim().slice(0, 1900);
}

/**
 * Director's Cut on Venice: quote → queue → wait for the file, editor by editor (DCUT_VENICE_EDITORS).
 * A refusal (422) or a failed render moves to the next editor; an empty wallet (402) stops.
 * Saved as dcut-<page>-<time>.mp4 next to the shots — never over {page}.mp4.
 */
export async function directorsCutViaVenice(
  baseVideoUrl: string,
  fashionPrompt: string,
  pageId: string,
  onStatus?: (msg: string) => Promise<unknown>
): Promise<{ success: boolean; videoUrl?: string; editor?: string; usd?: number; error?: string }> {
  const key = veniceKey();
  if (!key) return { success: false, error: 'No VENICE_API_KEY — paste it with /venicekey' };
  const base = (process.env.VENICE_API_BASE || 'https://api.venice.ai/api/v1').replace(/\/$/, '');
  const capUsd = Number(process.env.DCUT_VENICE_MAX_USD || 6);
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const post = (p: string, body: unknown, ms = 120_000) =>
    fetch(`${base}${p}`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
  const prompt = dcutVenicePrompt(fashionPrompt);
  const notes: string[] = [];
  // Same payload to the free quote and the paid queue: the clip's seconds as text ("10.03").
  const seconds = await clipSeconds(baseVideoUrl);
  if (!seconds) return { success: false, error: 'could not read the base clip (ffprobe), so nothing was sent to Venice' };
  if (seconds > 300) return { success: false, error: `the base clip is ${Math.round(seconds)} s; Venice's editors take at most 300 s` };
  const duration = String(seconds);

  for (const ed of DCUT_VENICE_EDITORS) {
    try {
      const body = { model: ed.model, prompt, video_url: baseVideoUrl, duration, resolution: ed.resolution };
      const usd = await veniceDcutQuote(ed, baseVideoUrl, prompt, seconds);
      if (usd != null && usd > capUsd) { notes.push(`${ed.name}: quoted $${usd.toFixed(2)}, over the $${capUsd} cap`); continue; }
      if (onStatus) await onStatus(`🎬✨ ${ed.name} on Venice · ${ed.resolution}${usd != null ? ` · $${usd.toFixed(2)}` : ''} · can take up to an hour (Wan 2.7 averages ~36 min) — no backup is ordered while it renders…`).catch(() => undefined);

      const qres = await post('/video/queue', body);
      if (!qres.ok) {
        const txt = (await qres.text()).slice(0, 200);
        console.log(`Director's Cut: ${ed.model} queue ${qres.status}: ${txt}`);
        if (qres.status === 402) return { success: false, error: 'Venice wallet is empty (402) — top up at venice.ai/settings/billing' };
        notes.push(`${ed.name}: ${qres.status === 422 ? 'refused by its content policy (no charge)' : `HTTP ${qres.status}`}`);
        continue;
      }
      const queued = (await qres.json()) as { queue_id?: string; download_url?: string };
      if (!queued?.queue_id) { notes.push(`${ed.name}: queued nothing`); continue; }
      console.log(`🎬✨ Director's Cut queued on Venice ${ed.model} → ${queued.queue_id}`);

      // Wait as long as Venice says this editor needs: its retrieve answer carries average_execution_time
      // (Wan 2.7 Edit about 36 min on 6 Dec 2026). The old fixed 15 min gave up on a job that was still
      // rendering and ordered the backup too, so Elena paid twice for /dcut 100. Capped at 60 min.
      const startedAt = Date.now();
      let deadline = startedAt + Number(process.env.VENICE_VIDEO_TIMEOUT_MS || 900_000);
      let bytes: Buffer | null = null;
      let failed = '';
      while (Date.now() < deadline && !bytes && !failed) {
        await new Promise((s) => setTimeout(s, 10_000));
        const pr = await post('/video/retrieve', { model: ed.model, queue_id: queued.queue_id }, 180_000);
        if (!pr.ok) {
          if (pr.status >= 500 || pr.status === 429) continue;
          failed = `retrieve ${pr.status}: ${(await pr.text()).slice(0, 160)}`;
          break;
        }
        const ct = pr.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const st = (await pr.json()) as { status?: string; download_url?: string; average_execution_time?: number };
          const avgMs = Number(st?.average_execution_time);
          if (Number.isFinite(avgMs) && avgMs > 0) deadline = Math.max(deadline, startedAt + Math.min(avgMs * 1.5, 3_600_000));
          if (st?.download_url) {
            const dl = await fetch(st.download_url, { signal: AbortSignal.timeout(180_000) });
            if (dl.ok) bytes = Buffer.from(await dl.arrayBuffer());
          } else if (/fail|error|cancel/i.test(String(st?.status || ''))) {
            failed = `status ${st?.status}`;
          }
          continue;
        }
        bytes = Buffer.from(await pr.arrayBuffer());
      }
      if (!bytes && queued.download_url && !failed) {
        const dl = await fetch(queued.download_url, { signal: AbortSignal.timeout(180_000) });
        if (dl.ok) bytes = Buffer.from(await dl.arrayBuffer());
      }
      if (!bytes?.length && !failed) {
        // Still rendering = already paid. Never order the backup on top of it.
        console.log(`Director's Cut: ${ed.model} still rendering after ${Math.round((Date.now() - startedAt) / 60000)} min (${queued.queue_id}) — backup NOT ordered`);
        return { success: false, error: `${ed.name} is still rendering on Venice (job ${queued.queue_id}). The backup was not ordered, so you do not pay twice.` };
      }
      if (!bytes?.length) { notes.push(`${ed.name}: ${failed}`); continue; }

      const stem = `dcut-${pageId}-${Date.now()}`;
      if (!persistShotBytes(stem, bytes)) { notes.push(`${ed.name}: could not save the video`); continue; }
      const withSound = await keepBaseSound(path.join(shotsDir(), `${stem}.mp4`), localShotFile(baseVideoUrl));
      const finalStem = withSound || stem;
      console.log(`✅ Director's Cut via Venice ${ed.model}: ${(bytes.length / 1e6).toFixed(2)}MB → ${finalStem}.mp4`);
      return { success: true, videoUrl: shotPublicUrl(finalStem), editor: ed.name, ...(usd != null ? { usd } : {}) };
    } catch (err: any) {
      console.error(`Director's Cut via Venice ${ed.model} error:`, err?.message);
      notes.push(`${ed.name}: ${String(err?.message || 'error').slice(0, 120)}`);
    }
  }
  return { success: false, error: notes.join(' · ') || 'no Venice editor configured' };
}

/**
 * Poll a Luma generation until completed, then deliver the result to Telegram.
 * Used for the Modify Video "Director's Cut" pass.
 */
function pollAndDeliverDirectorsCut(
  generationId: string,
  ctx: Context,
  visualization: PageVisualization,
  fashionPrompt: string
): void {
  const maxAttempts = 30; // a real edit renders longer than the text-only video the old request produced
  const intervalMs = 30_000;

  const poll = async (attempt: number) => {
    try {
      const resp = await fetch(`${LUMA_API_URL}/generations/${generationId}`, {
        headers: {
          'Authorization': `Bearer ${lumaApiKey}`,
          'Accept': 'application/json'
        },
        signal: lumaPollSignal()
      });

      if (!resp.ok) {
        console.error(`Director's Cut poll HTTP ${resp.status}`);
        if (attempt < maxAttempts) setTimeout(() => poll(attempt + 1), intervalMs);
        return;
      }

      const data = await resp.json() as any;
      const dcUrl = extractLumaVideoUrl(data);

      if (data.state === 'completed' && dcUrl) {
        console.log(`✅ Director's Cut ready: ${dcUrl}`);
        // Luma's link lives one hour. Keep the file next to the shots (as Venice cuts are kept) until the
        // laptop pulls it to drive D (scripts/atuona-pull-cuts.sh).
        let keptUrl = dcUrl;
        try {
          const dl = await fetch(dcUrl, { signal: AbortSignal.timeout(180_000) });
          const stem = `dcut-${visualization.pageId}-luma-${Date.now()}`;
          if (dl.ok && persistShotBytes(stem, Buffer.from(await dl.arrayBuffer()))) keptUrl = shotPublicUrl(stem);
        } catch (e: any) {
          console.warn(`Director's Cut #${visualization.pageId}: could not keep the Luma file (${e?.message}) — its link expires in 1 h`);
        }
        await deliverDirectorsCut(keptUrl, ctx, visualization, fashionPrompt, 'Luma');
        return;
      }

      if (data.state === 'completed' && !dcUrl) {
        if (attempt < maxAttempts) {
          console.log(`Director's Cut completed but no video URL yet; retry (${attempt}/${maxAttempts})`);
          setTimeout(() => poll(attempt + 1), 10_000);
        }
        return;
      }

      if (data.state === 'failed') {
        const reason = String(data.failure_reason || 'unknown');
        console.error(`Director's Cut failed: ${reason}`);
        await ctx.reply(
          `⚠️ Director's Cut generation failed — base video was already delivered.\nReason: ${reason}`
        );
        return;
      }

      if (attempt < maxAttempts) {
        console.log(`Director's Cut ${generationId} still ${data.state} (${attempt}/${maxAttempts})...`);
        setTimeout(() => poll(attempt + 1), intervalMs);
      } else {
        console.log(`Director's Cut polling timed out for ${generationId}`);
        await ctx.reply(
          `⏳ Director's Cut taking too long — base video was already delivered.\nJob ID: ${generationId}\nCheck Luma dashboard or /videostatus ${generationId}`
        );
      }
    } catch (err: any) {
      console.error('Director\'s Cut poll error:', err.message);
      if (attempt < maxAttempts) setTimeout(() => poll(attempt + 1), intervalMs);
    }
  };

  setTimeout(() => poll(1), 50_000);
}

/**
 * Entry point: generate the fashion/editorial prompt, start modify, begin polling.
 * Fire-and-forget — base video is already delivered when this runs.
 */
async function startDirectorsCutPipeline(opts: {
  baseVideoUrl: string;
  firstFrameImageUrl: string;
  title: string;
  theme: string;
  englishExcerpt: string;
  knowledgeKeys: string[];
  ctx: Context;
  visualization: PageVisualization;
}): Promise<void> {
  const { baseVideoUrl, firstFrameImageUrl, title, theme, englishExcerpt, knowledgeKeys, ctx, visualization } = opts;

  // 0. FREE FINISHING PASS (Elena, 7 Dec 2026). No model touches the people again. Only if it fails does the cut go
  // on to the paid edits below, exactly as before.
  if (dcutFinishEnabled()) {
    try {
      await ctx.reply(`🎬✨ *Film Director Agent:* finishing the base video (free, no AI: nobody's face is redrawn)… about two minutes`, { parse_mode: 'Markdown' }).catch(() => undefined);
      const fin = await directorsCutViaFinish(baseVideoUrl, visualization.pageId, visualization.effectRegister);
      if (fin.success && fin.videoUrl && fin.look) {
        await deliverDirectorsCut(fin.videoUrl, ctx, visualization, dcutFinishLine(fin.look), 'finishing pass, free');
        await ctx.reply(`Other looks: /dcut ${visualization.pageId} surreal · /dcut ${visualization.pageId} light · /dcut ${visualization.pageId} fever (free)\nPaid AI edit, which redraws the frame: /dcut ai ${visualization.pageId}`).catch(() => undefined);
        return;
      }
      console.log(`Director's Cut #${visualization.pageId}: the finishing pass did not make the cut (${String(fin.error).slice(0, 160)}) — going to the paid edits`);
    } catch (e: any) {
      console.error("Director's Cut finishing pass (pipeline):", e?.message);
    }
  }

  if (!lumaApiKey && !veniceKey()) return;

  try {
    await ctx.reply(
      `🎬✨ *Film Director Agent:* starting the Director's Cut on the base video...\nKling 4.0 first, Luma if Kling cannot — _this takes several minutes_`,
      { parse_mode: 'Markdown' }
    );

    const fashionPrompt = await buildFashionEditorialPrompt({ title, theme, englishExcerpt, knowledgeKeys, scene: visualization.imagePrompt });
    console.log('Fashion/editorial prompt:', fashionPrompt);
    const dirSnippet = fashionPrompt.substring(0, 280);
    try {
      // escapeMd escapes for MarkdownV2; under legacy 'Markdown' every \- \. showed as a backslash.
      await ctx.reply(`🎬 *Fashion direction:*\n\n${escapeMd(dirSnippet)}`, { parse_mode: 'MarkdownV2' });
    } catch {
      await ctx.reply(`🎬 Fashion direction:\n\n${dirSnippet}`);
    }

    // Kling 4.0 first (Elena, 7 Dec 2026), Luma second. A Kling failure costs nothing.
    const klingCut = await directorsCutViaKling(baseVideoUrl, fashionPrompt, visualization.pageId);
    if (klingCut.success && klingCut.videoUrl) {
      await deliverDirectorsCut(klingCut.videoUrl, ctx, visualization, fashionPrompt, 'Kling 4.0');
      return;
    }
    console.log(`Director's Cut #${visualization.pageId}: Kling did not make the cut (${String(klingCut.error).slice(0, 160)}) — going to Luma`);
    if (!/switched off/.test(String(klingCut.error))) {
      await ctx.reply(`↪️ Kling could not make the Director's Cut (${String(klingCut.error).slice(0, 100)}). Trying Luma…`).catch(() => undefined);
    }

    let usedPrompt = fashionPrompt;
    let result = await startModifyVideo(baseVideoUrl, firstFrameImageUrl, fashionPrompt, visualization);

    // Retry with moderation-safe prompt if Luma Modify rejects body language
    if (!result.success && result.error && isVideoModerationError(result.error)) {
      console.log('Modify Video moderation — retrying with safe editorial prompt');
      await ctx.reply('🎬 _Director\'s Cut: re-encoding fashion direction for Modify API…_', { parse_mode: 'Markdown' }).catch(() => undefined);
      usedPrompt = MODIFY_SAFE_FALLBACK_PROMPT;
      result = await startModifyVideo(baseVideoUrl, firstFrameImageUrl, MODIFY_SAFE_FALLBACK_PROMPT);
    }

    // Luma's own platform refused (402 no credits, outage, no key). Venice's uncensored editor can do
    // the pass, but it is paid, so it is OFFERED with Venice's own quote — never run automatically.
    if (!result.success && veniceKey() && DCUT_VENICE_EDITORS.length) {
      const lumaWhy = String(result.error || 'unknown').slice(0, 120);
      const why = /\b402\b|credit/i.test(lumaWhy) ? 'no credits' : 'an error';
      visualization.directorsCutPending = { baseVideoUrl, prompt: fashionPrompt, at: new Date().toISOString() };
      saveState();
      const ed = DCUT_VENICE_EDITORS[0]!;
      const usd = await veniceDcutQuote(ed, baseVideoUrl, dcutVenicePrompt(fashionPrompt));
      const price = usd != null ? `Venice quotes $${usd.toFixed(2)} for this clip` : `Venice will quote before it runs`;
      console.log(`Director's Cut: Luma direct failed (${lumaWhy}) — offered /dcut ai ${visualization.pageId} via Venice ${ed.model} (${price})`);
      await ctx.reply(
        `⚠️ Director's Cut: Luma's own wallet refused (${why}). Nothing was spent.\n\n` +
        `To restyle it with ${ed.name} on Venice (${ed.resolution}): /dcut ai ${visualization.pageId}\n` +
        `${price}, charged to Venice.\n\n` +
        `Base video was already delivered.`
      ).catch(() => undefined);
      return;
    }

    if (result.success && result.generationId) {
      await ctx.reply(
        `🎬 Director's Cut started!\nID: \`${result.generationId}\`\n\n_Checking in ~50 seconds..._`,
        { parse_mode: 'Markdown' }
      );
      pollAndDeliverDirectorsCut(result.generationId, ctx, visualization, fashionPrompt);
    } else {
      console.log('Modify Video skipped:', result.error);
      await ctx.reply(`⚠️ Director's Cut skipped — ${result.error}\n\n_Base video was already delivered._`);
    }
  } catch (err: any) {
    console.error('Director\'s Cut pipeline error:', err.message);
    try {
      await ctx.reply(`⚠️ Director's Cut pipeline error: ${String(err?.message || err).slice(0, 400)}`);
    } catch {
      /* ignore */
    }
  }
}

// =============================================================================
// NFT METADATA CREATOR - Matches exact format on atuona.xyz
// =============================================================================

function createNFTMetadata(
  pageId: string,
  title: string,
  russianText: string,
  englishText: string,
  theme: string
): object {
  return {
    name: `${title} #${pageId}`,
    description: `ATUONA Gallery of Moments - ${title}. Underground poetry preserved on blockchain. Free collection - true to underground values. ${theme}`,
    image: `https://atuona.xyz/images/poem-${pageId}.png`,
    attributes: [
      { trait_type: "Poem", value: title },
      { trait_type: "ID", value: pageId },
      { trait_type: "Collection", value: "GALLERY OF MOMENTS" },
      { trait_type: "Type", value: "Free Underground Poetry" },
      { trait_type: "Language", value: "Russian + English" },
      { trait_type: "Year", value: "2019-2025" },
      { trait_type: "Theme", value: theme },
      { trait_type: "Russian Text", value: russianText },
      { trait_type: "English Text", value: englishText }
    ]
  };
}

// For the main JSON file format (like atuona-45-poems-with-text.json)
function createFullPoemEntry(
  pageId: string,
  title: string,
  russianText: string,
  englishText: string,
  theme: string
): object {
  return {
    name: `${title} #${pageId}`,
    description: `ATUONA Gallery of Moments - Underground Poem ${pageId}. '${title}' - ${theme}. Raw, unfiltered Russian poetry preserved on blockchain.`,
    image: `https://fast-yottabyte-noisy.on-fleek.app/images/poem-${pageId}.png`,
    attributes: [
      { trait_type: "Title", value: title },
      { trait_type: "ID", value: pageId },
      { trait_type: "Collection", value: "GALLERY OF MOMENTS" },
      { trait_type: "Type", value: "Free Underground Poetry" },
      { trait_type: "Language", value: "Russian" },
      { trait_type: "Theme", value: theme },
      { trait_type: "Poem Text", value: russianText },
      { trait_type: "English Translation", value: englishText }
    ]
  };
}

// Create NFT card HTML for VAULT section (main page with English translation)
// Matches exact style of card #001 but with English title and text
function createNFTCardHtml(
  pageId: string,
  pageNum: number,
  englishTitle: string,
  englishText: string,
  theme: string,
  description?: string
): string {
  // Format English text with line breaks for HTML display (each line ends with <br>)
  const formattedEnglish = englishText
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join('<br>\n                                ');
  
  // Use AI-generated description or fallback to generic
  const nftDescription = description || `Underground poetry preserved forever on blockchain. Theme: ${theme}.`;
  
  // Format date as DD-MM-YYYY for blockchain badge
  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  
  return `
                    <div class="nft-card">
                        <div class="nft-header">
                            <div class="nft-id">#${pageId}</div>
                            <div class="nft-status live">LIVE</div>
                        </div>
                        <div class="nft-content">
                            <h2 class="nft-title">${englishTitle}</h2>
                            <div class="nft-verse">
                                ${formattedEnglish}
                            </div>
                            <div class="blockchain-badge">
                                <span>●</span> принято к публикации at ATUONA ${dateStr}
                            </div>
                            <p class="nft-description">
                                ${nftDescription}
                            </p>
                            <div class="nft-meta">
                                <div class="nft-price">FREE - GAS Only!</div>
                                <button class="nft-action" onclick="claimPoem('${pageId}', '${englishTitle.replace(/'/g, "\\'")}')">COLLECT SOUL</button>
                                <small style="color: var(--silver-grey); font-size: 0.7rem; margin-top: 0.5rem; display: block; font-family: 'JetBrains Mono', monospace;">Minimal fee covers blockchain preservation costs</small>
                            </div>
                        </div>
                    </div>
`;
}

// =============================================================================
// INITIALIZE ATUONA BOT
// =============================================================================

export function initAtuonaBot(): Bot | null {
  const token = process.env.ATUONA_BOT_TOKEN;
  
  if (!token) {
    console.log('ℹ️ Atuona Creative AI not configured (ATUONA_BOT_TOKEN not set)');
    return null;
  }
  
  atuonaBot = new Bot(token);
  setAtuonaChannelApi(atuonaBot.api);

  // Channel keeper (26 Nov 2026) — BEFORE the auth filter. A channel post is archived and never
  // answered: the filter below replied "not authorized" inside the Atuona channel, in front of subscribers.
  atuonaBot.use(channelKeeper());
  
  // Middleware: Check authorization and capture chat ID for proactive messages
  atuonaBot.use(async (ctx, next) => {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    
    // Capture Elena's chat ID for proactive messages
    if (chatId && userId && AUTHORIZED_USERS.includes(userId)) {
      if (!elenaChatId) {
        elenaChatId = chatId;
        console.log(`🎭 Captured Elena's chat ID: ${chatId} for proactive messages`);
      }
    }
    
    if (AUTHORIZED_USERS.length === 0) {
      console.log(`⚠️ Atuona: No authorized users. User ${userId} accessing.`);
      await next();
      return;
    }
    
    if (userId && AUTHORIZED_USERS.includes(userId)) {
      await next();
    } else {
      console.log(`🚫 Atuona: Unauthorized access from ${userId}`);
      await ctx.reply('⛔ Sorry, you are not authorized to use Atuona.');
    }
  });
  
  // /channel (26 Nov 2026, Elena): a poem by voice or text -> saved draft -> ✅ -> posted in the
  // Atuona channel. Registered before every other handler; it only acts after /channel or on a
  // voice note that starts "в канал …" — every other message passes straight on, untouched.
  registerAtuonaChannel(atuonaBot);

  // ==========================================================================
  // COMMANDS
  // ==========================================================================
  
  // /help - Vibe coder friendly guide
  atuonaBot.command('help', async (ctx) => {
    const topic = ctx.message?.text?.replace('/help', '').trim().toLowerCase();
    
    if (!topic) {
      await ctx.reply(`🎭 *ATUONA Help - Vibe Coder Edition*

_No coding needed! Just use these commands:_

━━━━━━━━━━━━━━━━━━━━
🚀 *QUICK START*
━━━━━━━━━━━━━━━━━━━━
1️⃣ \`/ritual\` - Start your daily writing
2️⃣ \`/import <paste your text>\` - Add content  
3️⃣ \`/publish\` - Send to website
4️⃣ \`/visualize last\` - Create image+video

━━━━━━━━━━━━━━━━━━━━
❓ *DETAILED HELP*
━━━━━━━━━━━━━━━━━━━━
\`/help writing\` - How to write/import
\`/help publish\` - How to publish
\`/help film\` - How to create visuals
\`/help social\` - How to post to Instagram/YouTube
\`/help voices\` - Character voice system
\`/help all\` - Full command list

━━━━━━━━━━━━━━━━━━━━
💡 *TIP*
━━━━━━━━━━━━━━━━━━━━
Just type any command without arguments to see what it does!

Example: \`/visualize\` → shows help
Example: \`/visualize 052\` → creates visuals for page 52`, { parse_mode: 'Markdown' });
      return;
    }
    
    if (topic === 'writing' || topic === 'write') {
      await ctx.reply(`✍️ *Writing Help*

*Import existing text:*
\`/import Ваш текст на русском...\`
→ Paste your Russian text after /import
→ Bot translates to English automatically

*Write together:*
\`/collab\` → Start interactive mode
→ You write a line, bot continues
→ \`/endcollab\` to finish

*Generate new content:*
\`/create\` → Next page with Claude Opus 5 (default)
\`/deepseek\` or \`/create deepseek\` → Next page with DeepSeek Flash
\`/scene описание сцены\` → Creates full scene
\`/expand короткая фраза\` → Expands into paragraph
\`/dialogue\` → Creates character conversation

_Pages: \`/deepseek\`. Video: \`/visualize deepseek 048\`._

*Character voices:*
\`/voice kira\` → Write as Kira
\`/voice ule\` → Write as Ule
\`/voice vibe\` → Write as Vibe Spirit`, { parse_mode: 'Markdown' });
      
    } else if (topic === 'publish') {
      await ctx.reply(`🚀 *Publishing Help*

*Step 1: Import your text*
\`/import Ваш русский текст здесь...\`

*Step 2: Preview before publishing*
\`/preview\`
→ See how it will look

*Step 3a: Publish NEW poem*
\`/publish\`
→ Creates new poem on atuona.xyz

*Step 3b: UPDATE existing poem*
\`/update 047\`
→ REPLACES content of poem #047
→ Use this to FIX content, not add new!

*If wrong page number:*
\`/setpage 53\` → Sets next page to 053

*Check what's published:*
\`/read 052\` → Read any published page

⚠️ *NEW vs UPDATE:*
• /publish = Add NEW poem (next number)
• /update 047 = REPLACE #047 in English
• /update 047 ru = REPLACE #047 in Russian (original)`, { parse_mode: 'Markdown' });
      
    } else if (topic === 'film' || topic === 'visual' || topic === 'video') {
      await replyChunked(ctx, `🎬 *AI Film Studio Help*

*Create visuals for a page:*
\`/visualize 052\` → Specific page (default: Luma)
\`/visualize last\` → Last published page

*Pick your video engine:*
${visualizeHelpLines('052')}

*Stills only (no video):*
\`${imagineDefaultLine('052')}\`
${imagineHelpLines('052')}

_Default chain: ${defaultVideoChainLabel()}_

*What it creates:*
🎨 ${FLUX2_NAME} image (16:9 YouTube) - newest, BEST quality!
📱 ${FLUX2_NAME} image (9:16 Instagram)
🎨 Extra stills if Flux misses: ${imageHelpLine()}
🎬 Cinematic video from your chosen engine + Director's Cut
📝 Caption + hashtags auto-generated

*View your gallery:*
\`/gallery\` → All visualizations

*Check video status:*
\`/videostatus <task-id>\`
→ Bot gives you the ID when video starts

*Download:*
→ Long-press/right-click images to save
→ Click video link to download`, { parse_mode: 'Markdown' });
      
    } else if (topic === 'social' || topic === 'instagram' || topic === 'youtube') {
      await ctx.reply(`📱 *Social Media Help*

*Post to Instagram:*
\`/post insta 052\`

*Post to YouTube:*
\`/post youtube 052\`

*Post everywhere:*
\`/post all 052\`

⚠️ *Setup Required:*
Need API keys for auto-posting.
See: github.com/ElenaRevicheva/AIPA_AITCF/blob/main/ATUONA-BOOK-ROADMAP.md

*Manual posting (for now):*
1. Download image/video from bot
2. Copy caption from bot message
3. Upload to Instagram/YouTube manually`, { parse_mode: 'Markdown' });
      
    } else if (topic === 'voices' || topic === 'voice' || topic === 'characters') {
      await ctx.reply(`🎭 *Character Voices Help*

*Available voices:*
\`/voice kira\` → Kira Velerevich (protagonist)
  - 34 years old, poetic, philosophical
  - Haunted by mother's death
  - Art-obsessed, especially Van Gogh

\`/voice ule\` → Ule Glensdagen (art collector)
  - 47 years old, Norwegian
  - Sophisticated, wounded soul
  - Searching for Gauguin's lost painting

\`/voice vibe\` → Vibe Coding Spirit
  - Mysterious, cryptic
  - Bridges past and future
  - "Paradise is not found. Paradise is deployed."

\`/voice narrator\` → Default storyteller

*Add character memories:*
\`/character kira add She has a scar on her wrist\`

*View character info:*
\`/character kira\``, { parse_mode: 'Markdown' });
      
    } else if (topic === 'all' || topic === 'commands') {
      await ctx.reply(`📋 *All Commands*

*Daily Ritual:* /ritual, /mood, /setting, /milestone
*Voices:* /voice, /dialogue, /character
*Story:* /recap, /threads, /addthread, /resolve, /arc
*Writing:* /collab, /endcollab, /expand, /scene, /ending, /whatif
*Import:* /import, /create, /create deepseek, /deepseek, /inspire
*Publish:* /preview, /publish, /setpage
*Drafts:* /draft, /read
*Proactive:* /proactive, /dailyinspire, /history
*Film:* /visualize (luma · omni · veo · runway · kling · seedance · wan · grok · sora · pixverse · happyhorse · hailuo · hailuo23 · venice · venice18 · deepseek), /gallery, /film, /videostatus
*Social:* /post
*Export:* /export, /import_backup
*Tools:* /spanish, /imagine
*Status:* /status, /fixgallery
*Other:* /menu, /help, /cto, /start`, { parse_mode: 'Markdown' });
      
    } else {
      await ctx.reply(`❓ Unknown topic: "${topic}"

Try:
\`/help writing\`
\`/help publish\`
\`/help film\`
\`/help social\`
\`/help voices\`
\`/help all\``, { parse_mode: 'Markdown' });
    }
  });

  // /start - Welcome
  atuonaBot.command('start', async (ctx) => {
    // Update streak on any interaction
    updateWritingStreak();
    const streakMsg = getStreakMessage();
    
    const welcomeMessage = `
🎭 *ATUONA Creative AI*
_AI Creative Co-Founder of AIdeazz_

Привет, Elena! I am Atuona - your creative soul.

Together we write the book:
📖 *"Finding Paradise on Earth through Vibe Coding"*

${streakMsg}

━━━━━━━━━━━━━━━━━━━━
🌅 */ritual* - Daily writing session
✍️ */collab* - Write together
🎭 */voice* - Character voices
━━━━━━━━━━━━━━━━━━━━
📝 */create* - Generate next page
🚀 */publish* - Push to atuona.xyz
📊 */status* - Book progress
━━━━━━━━━━━━━━━━━━━━
📖 */recap* - Story so far
🧵 */threads* - Plot threads
📚 */arc* - Story arc status
━━━━━━━━━━━━━━━━━━━━

Type */menu* for all commands!

_"Paradise is not found. Paradise is deployed."_ 🌴
    `;
    await ctx.reply(welcomeMessage, { parse_mode: 'Markdown' });
  });
  
  // /menu - Show menu
  atuonaBot.command('menu', async (ctx) => {
    // Menu TEXT only (Elena, 6 Dec 2026: "polish the text so the comment says truth; do not touch features").
    // The engine lines come from the shared pin helpers (also used by /help and /status) — they are not edited;
    // this adds, in the menu alone, which wallet a lane bills, so the line stays true after a top-up.
    const menuNotes: Array<[string, string]> = [
      ['/visualize luma ', ' · Luma\'s own wallet, then Luma on Replicate'],
      ['/visualize omni ', ' · bills Google AI Studio prepaid credit'],
      ['/visualize veo ', ' · bills Google AI Studio prepaid credit'],
      ['/imagine luma ', ' · Luma\'s own wallet'],
      ['/imagine omni ', ' · bills Google AI Studio prepaid credit'],
    ];
    const truthLines = (block: string): string => block.split('\n').map((line) => {
      let out = line.replace('ADULT LANE (1080p/2K)', 'ADULT LANE (1080p)');
      for (const [prefix, note] of menuNotes) if (out.startsWith(prefix)) out += note;
      return out;
    }).join('\n');
    const writerLine = freeTier()
      ? 'free tier now: DeepSeek → Groq → Grok write; Claude when its tier is on'
      : `Claude · ${AI_CONFIG.primaryModel}`;
    // Elena's original descriptions stay word for word; the truth is added after them (6 Dec 2026).
    const igLine = '📸 Post to Instagram' + (process.env.INSTAGRAM_ACCESS_TOKEN?.trim()
      ? '' : ' · not connected yet (no key on the server), post by hand');
    const ytLine = '📺 Upload to YouTube' + (process.env.YOUTUBE_REFRESH_TOKEN?.trim()
      ? '' : ' · not connected yet (no key on the server), upload by hand');
    const allLine = '🌐 Post everywhere' + (process.env.INSTAGRAM_ACCESS_TOKEN?.trim() || process.env.YOUTUBE_REFRESH_TOKEN?.trim()
      ? ' that is connected' : ' · nothing connected yet, so nothing is posted');
    const menuMessage = `
🎭 *ATUONA Menu*

_Just click any command to see what it does!_

━━━━━━━━━━━━━━━━━━━━
❓ *HELP* (start here!)
━━━━━━━━━━━━━━━━━━━━
/help - 📖 Vibe coder guide
/channel - 📢 Tap, then send ONE voice or text → it goes to the Atuona channel (saved first, you tap ✅)

━━━━━━━━━━━━━━━━━━━━
🌅 *DAILY RITUAL*
━━━━━━━━━━━━━━━━━━━━
/ritual - 🔄 Begin daily writing flow
/mood - 🎨 Set tone (melancholic/hopeful...)
/setting - 📍 Set location (Paris/gallery...)
/milestone - 🏆 Your writing achievements

━━━━━━━━━━━━━━━━━━━━
🎭 *CHARACTER VOICES*
━━━━━━━━━━━━━━━━━━━━
/voice - 🗣 Switch speaker (kira/ule/vibe)
/dialogue - 💬 AI creates conversation
/character - 📝 Add/view character details

━━━━━━━━━━━━━━━━━━━━
📖 *STORY CONTINUITY*
━━━━━━━━━━━━━━━━━━━━
/recap - 📚 AI summarizes chapters
/threads - 🧵 Open story questions
/addthread - ➕ Create new mystery
/resolve - ✅ Close a thread
/arc - 📈 Story progress analysis

━━━━━━━━━━━━━━━━━━━━
✍️ *WRITE TOGETHER*
━━━━━━━━━━━━━━━━━━━━
/collab - 🤝 Ping-pong writing mode
/endcollab - ✨ Finish collab session
/expand - 🔍 Phrase → paragraph
/scene - 🎬 AI generates full scene
/ending - 🌅 Chapter ending ideas
/whatif - 🔮 Explore alternate paths

━━━━━━━━━━━━━━━━━━━━
📥 *IMPORT & CREATE*
━━━━━━━━━━━━━━━━━━━━
/import - 📝 Russian text → English
/translate - 🔄 Adjust translation
/queue - 📋 Check import queue
/create - 🎨 Next page (default · ${writerLine})
/create deepseek - ✍️ Next page with DeepSeek Flash
/deepseek - ✍️ Same — tap to write with DeepSeek
/visualize deepseek 048 - 🎬 DeepSeek video for that page
/deepseekkey - 🔑 Paste the DeepSeek key (message is deleted)\n/venicekey - 🔑 Paste the Venice key (message is deleted)
/inspire - 💡 Random creative spark

━━━━━━━━━━━━━━━━━━━━
🎨 *KNOWLEDGE (for stealing)*
━━━━━━━━━━━━━━━━━━━━
/art - 🖼️ Art knowledge explorer
/artist - 👨‍🎨 Quick artist lookup
/soul - 🧠 My emotional state

━━━━━━━━━━━━━━━━━━━━
🚀 *PUBLISH & UPDATE*
━━━━━━━━━━━━━━━━━━━━
/preview - 👁 See before publishing
/publish - 🌐 Push NEW to atuona.xyz
/update 047 [ru] - ✏️ OVERWRITE poem (ru = Russian)
/read 048 - 📖 Read published page
/setpage - 🔢 Fix page numbering
/cto - 📧 Message tech support
/announce - 📢 Send one real achievement to CTO → CMO (queued for LinkedIn/Instagram)

━━━━━━━━━━━━━━━━━━━━
🔮 *PROACTIVE SOUL*
━━━━━━━━━━━━━━━━━━━━
/proactive - ⚙️ Configure auto-inspire
/dailyinspire - ✨ Get inspiration NOW
/history - 📜 Past inspirations

━━━━━━━━━━━━━━━━━━━━
📝 *DRAFTS*
━━━━━━━━━━━━━━━━━━━━
/draft - 💾 Save/load/delete drafts

━━━━━━━━━━━━━━━━━━━━
💾 *BACKUP*
━━━━━━━━━━━━━━━━━━━━
/export - 📤 Download all content (JSON file)
/import\\_backup - 📥 Restore backup · shows the steps only; /restore is not wired yet

━━━━━━━━━━━━━━━━━━━━
🎬 *ARTHOUSE STUDIO*
━━━━━━━━━━━━━━━━━━━━
/visualize 048 - 🎥 Image+video (default: ${defaultVideoChainLabel()})
${truthLines(visualizeMenuLines('048'))}
${imagineDefaultLine('048')}
${truthLines(imagineMenuLines('048'))}
/film build - 🎬✨ AUTO-ASSEMBLE shots → one film (VO+music)
/gallery - 🖼 All visualizations (latest 10 shown)
/film - 🎬 Film compilation status
/videostatus - ⏳ Video progress (send the task id)
/dcut 100 - 🎬✨ Director's Cut: free finishing pass (true black, glow, afterimage; nobody is redrawn)
/dcut 100 surreal - 🎬✨ free cut, SURREAL look (a cold second self half a second behind, long afterimage)
/dcut 100 light - 🎬✨ free cut, BROKEN LIGHT look (wide warm bloom, the light splitting into colour, a shimmer)
/dcut 100 fever - 🎬✨ free cut, FEVER COLOUR look (crimson light rising from the floor, a heartbeat pulse)
/dcut ai 100 - 🎬✨ paid AI edit of the video (Kling 4.0, then Luma, then Venice)

━━━━━━━━━━━━━━━━━━━━
📱 *SOCIAL MEDIA*
━━━━━━━━━━━━━━━━━━━━
/post insta 048 - ${igLine}
/post youtube 048 - ${ytLine}
/post all 048 - ${allLine}

━━━━━━━━━━━━━━━━━━━━
🌍 *CREATIVE TOOLS*
━━━━━━━━━━━━━━━━━━━━
/spanish - 🇪🇸 Content in Spanish

━━━━━━━━━━━━━━━━━━━━
📊 *STATUS & FIX*
━━━━━━━━━━━━━━━━━━━━
/status - 📈 Book & API status
/style - 🎨 My writing style guide
/fixgallery - 🔧 Fix gallery issues (adds missing page slots on atuona.xyz)
    `;
    await replyChunked(ctx, menuMessage, { parse_mode: 'Markdown' });
  });

  /**
   * /deepseekkey <sk-…> — wire DeepSeek V4.1 Flash from the phone.
   * Identical contract to CTO /pplxkey: delete first, STDIN helper, probe before write.
   */
  /**
   * /venicekey <key> — wire Venice.ai stills from the phone. Same contract as /deepseekkey:
   * delete the message first, key travels on STDIN to the helper, probe before write.
   */
  atuonaBot.command('venicekey', async (ctx) => {
    const raw = ((ctx.message as { text?: string } | undefined)?.text || '')
      .replace(/^\/venicekey(@\S+)?\s*/i, '')
      .trim();
    try { await ctx.deleteMessage(); } catch { /* older than 48h, or no delete rights */ }
    if (!raw) {
      await ctx.reply(
        'Usage: /venicekey <your Venice API key>\n\n' +
          'I delete your message immediately, never log the value, and test the key against Venice before writing anything.\n\n' +
          'Create one at https://venice.ai/settings/api (sign up at venice.ai, add credits at venice.ai/pricing).',
      );
      return;
    }
    const key = raw.replace(/\s+/g, '');
    await ctx.reply('🔐 Message deleted. Testing the key against Venice before writing anything…');
    const { spawn } = await import('child_process');
    const out: string[] = [];
    await new Promise<void>((resolve) => {
      const child = spawn('/home/ubuntu/set-venice-stdin.sh', [], { stdio: ['pipe', 'pipe', 'pipe'] });
      child.stdin.write(key + '\n');
      child.stdin.end();
      child.stdout.on('data', (d: Buffer) => out.push(d.toString()));
      child.stderr.on('data', (d: Buffer) => out.push(d.toString()));
      child.on('close', () => resolve());
      setTimeout(() => { try { child.kill(); } catch { /* already gone */ } resolve(); }, 120_000);
    });
    const result = out.join('').trim().split('\n').pop() || '(no output)';
    const stored = result.startsWith('OK:');
    await ctx.reply(
      stored
        ? '✅ Venice is wired in.\n\n' + result +
          '\n\n_Reloading myself in a few seconds — then `/imagine venice 048` (safe mode) · `/imagine venice18 048` (adult)._'
        : '❌ Venice did not accept that key, so nothing was written.\n\n' + result,
      { parse_mode: 'Markdown' },
    );
    // .env is read once at boot, so a key written now is invisible until a restart — do it after replying,
    // detached, so she never has to come back and ask for one.
    if (stored) {
      const reload = spawn('bash', ['-lc', 'sleep 3; pm2 restart cto-aipa --update-env'], { detached: true, stdio: 'ignore' });
      reload.unref();
    }
  });

  atuonaBot.command('deepseekkey', async (ctx) => {
    const raw = ((ctx.message as { text?: string } | undefined)?.text || '')
      .replace(/^\/deepseekkey(@\S+)?\s*/i, '')
      .trim();

    try {
      await ctx.deleteMessage();
    } catch {
      /* older than 48h, or no delete rights */
    }

    if (!raw) {
      await ctx.reply(
        'Usage: /deepseekkey <your DeepSeek API key>\n\n' +
          'I delete your message immediately, never log the value, and test the key ' +
          'against DeepSeek before writing anything.\n\n' +
          'Create one at https://platform.deepseek.com/api_keys — not chat.deepseek.com.',
      );
      return;
    }

    const key = raw.replace(/\s+/g, '');
    if (!key.startsWith('sk-')) {
      await ctx.reply(
        'That does not start with "sk-", so it is probably not the key. ' +
          'Nothing was written. Your message is deleted — send again.',
      );
      return;
    }

    await ctx.reply('🔐 Message deleted. Testing the key against DeepSeek before writing anything…');

    const { spawn } = await import('child_process');
    const helper = '/home/ubuntu/set-deepseek-stdin.sh';
    const out: string[] = [];
    await new Promise<void>((resolve) => {
      const child = spawn(helper, [], { stdio: ['pipe', 'pipe', 'pipe'] });
      child.stdin.write(key + '\n');
      child.stdin.end();
      child.stdout.on('data', (d: Buffer) => out.push(d.toString()));
      child.stderr.on('data', (d: Buffer) => out.push(d.toString()));
      child.on('close', () => resolve());
      setTimeout(() => { try { child.kill(); } catch { /* already gone */ } resolve(); }, 120_000);
    });

    const result = out.join('').trim().split('\n').pop() || '(no output)';
    if (result.startsWith('OK:')) {
      await ctx.reply(
        '✅ DeepSeek is wired in.\n\n' + result + '\n\n' +
          'Restarting cto-aipa with --update-env so /create actually uses Flash. ' +
          'The bot will go quiet for a few seconds.\n\n' +
          '⚠️ If you pasted this key anywhere else, rotate it at platform.deepseek.com/api_keys.',
      );
      setTimeout(() => {
        spawn('pm2', ['restart', 'cto-aipa', '--update-env'], { detached: true, stdio: 'ignore' }).unref();
      }, 2000);
    } else {
      await ctx.reply('❌ ' + result + '\n\nNothing changed. Check the key and send again.');
    }
  });
  
  // /status - Book status
  atuonaBot.command('status', async (ctx) => {
    const statusMessage = `
📊 *Book Status*

📖 Chapter: ${bookState.currentChapter}
📄 Next Page: #${String(bookState.currentPage).padStart(3, '0')}
📚 Total Pages: ${bookState.totalPages}

🎭 Last Created:
"${bookState.lastPageTitle || 'No pages created yet'}"

🌐 Website: atuona.xyz
📦 Repo: github.com/ElenaRevicheva/atuona

✍️ DeepSeek Flash: ${deepseekConfigured() ? '✅ tap /deepseek to write the next page' : '⚪ /deepseekkey sk-… then /deepseek'}
🎬 DeepSeek video: ${replicate ? '✅ /visualize deepseek 048' : '⚪ Set REPLICATE_API_TOKEN'}

_Use /create (Claude) or /deepseek (Flash) to write. /visualize deepseek 048 for video._
    `;
    await ctx.reply(statusMessage, { parse_mode: 'Markdown' });
  });
  
  // /style - Show writing style
  atuonaBot.command('style', async (ctx) => {
    const styleMessage = `
🖤 *ATUONA Writing Style*

*Core:* Underground literature, not poetry
*This is:* Survival encoded

✍️ *Rules:*
• Simple words, heavy weight
• Preserve breathing (short lines, pauses)
• Mix: intimacy + tech metaphors + rawness
• NEVER explain metaphors
• NEVER sound inspirational or "AI-beautiful"
• If it sounds safe — rewrite it

🔄 *Translation:*
• Meaning + rhythm, not words
• Must read as original, not translated
• Emotional truth > literal accuracy

🎬 *Video Fragments:*
• 9-12 seconds = one commit to Paradise.js
• Memory, not cinema
• Grain, blur, silence, breath
• Slightly wrong, intimate

*Themes:*
• Vibe coding = building as prayer
• Paradise deployed, never found
• Recovery as daily practice
• Blockchain as memory

_"Paradise is not a place. Paradise is a process."_ 🖤
    `;
    await ctx.reply(styleMessage, { parse_mode: 'Markdown' });
  });
  
  // /inspire - Get inspiration
  atuonaBot.command('inspire', async (ctx) => {
    // 🧠 EMOTIONAL INTELLIGENCE: Select mood dynamically
    const timeOfDay = new Date().getHours();
    const selectedMood = selectCreativeMood({
      timeOfDay,
      detectedTone: emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`✨ Seeking ${selectedMood} inspiration...`);
    
    try {
      const knowledgeAreas = ALL_KNOWLEDGE_KEYS;
      const randomArea = knowledgeAreas[Math.floor(Math.random() * knowledgeAreas.length)] || 'gauguin';
      const kbDraw = await buildFactKnowledgeBlock(); const fullKnowledgeBlock = kbDraw.block;
      
      // 🎨 Get creative enhancement
      const creativeEnhancement = getCreativeEnhancement(selectedMood);
      const emotionalGuidelines = getEmotionalGuidelines(selectedMood);
      
      const inspirePrompt = `${ATUONA_CONTEXT}

${fullKnowledgeBlock}

═══════════════════════════════════════════════════════════════
🧠 MOOD: ${selectedMood.toUpperCase()}
${emotionalGuidelines}
${creativeEnhancement}
═══════════════════════════════════════════════════════════════

Give Elena a brief creative inspiration for today's writing (3-4 sentences). 

TODAY'S FOCUS: Use **unique** facts from **at least three domains** in the full knowledge above (hint domain: ${randomArea}). Avoid headline repeats (same Nafea/morphine/auction opener).

Include:
- A mood or emotion (aligned with ${selectedMood})
- One specific, **lesser-known** image or fact tied to the underground voice of poems #001–#098
- How it connects to Kira / Paradise / vibe coding without sounding like a brochure

Your tone should match the ${selectedMood} mood. In Russian with English phrases naturally mixed.`;

      // Use poetry mode for creative inspiration
      const inspiration = await createContent(inspirePrompt, 500, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements
      extractAndTrackFromResponse(inspiration, 'inspire');
      
      await ctx.reply(`✨ *Today's Inspiration*\n\n${inspiration}${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Inspire error:', error);
      await ctx.reply('❌ Could not find inspiration. Try again!');
    }
  });
  
  // ==========================================================================
  // KNOWLEDGE EXPLORATION - For creative enrichment
  // ==========================================================================
  
  // /art - Explore art knowledge for creative work
  atuonaBot.command('art', async (ctx) => {
    const topic = ctx.message?.text?.replace('/art', '').trim();
    
    if (!topic) {
      await ctx.reply(`🎨 *Art Knowledge for Creative Work*

Explore my knowledge to enrich your writing:

\`/art gauguin\` - Gauguin's life, paintings, Atuona period
\`/art impressionists\` - Monet, Renoir, Degas, the whole movement
\`/art van gogh\` - The tortured genius
\`/art atuona\` - The island, atmosphere, culture
\`/art auction\` - Christie's, Sotheby's, collector world
\`/art fashion\` - Magazines, designers, Kira's world
\`/art museums\` - Tate, MoMA, Pompidou, Orsay
\`/art nft\` - How art + blockchain + vibe coding connect

_Not for learning — for stealing details for your writing!_ 🖤`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply(`🎨 Diving into ${topic}...`);
    
    try {
      // Get relevant knowledge for the topic
      const knowledge = getKnowledgeByTopic(topic);
      
      if (!knowledge) {
        await ctx.reply(`❌ No specific knowledge found for "${topic}". Try: gauguin, impressionists, van gogh, atuona, auction, fashion, museums, nft`);
        return;
      }
      
      const fullKnowledgeBlock = await buildFullCreativityKnowledgeBlock();
      const briefingPrompt = `${ATUONA_CONTEXT}

Elena asked about: "${topic}"

TOPIC LENS (start here, then cross-connect):
${knowledge}

${fullKnowledgeBlock}

Give her a creative briefing (not a lesson!) — **unique** facts she can STEAL, grounded in the underground voice of poems #001–#098:
- Pull **non-obvious** names, dates, places, quotes from **several** domains above — not the same headline every time
- Sensory details (corridor light, fabric, island weather, auction room air — vary the lens)
- Character / Paradise connections without sounding like a docent

Write as ATUONA — her creative sister, not a teacher. In Russian with English naturally mixed. 300-400 words max.`;

      const briefing = await createContent(briefingPrompt, 800, true);
      await ctx.reply(`🎨 *${topic.charAt(0).toUpperCase() + topic.slice(1)}*\n\n${briefing}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Art knowledge error:', error);
      await ctx.reply('❌ Could not retrieve knowledge. Try again!');
    }
  });
  
  // /artist - Quick lookup for specific artists
  atuonaBot.command('artist', async (ctx) => {
    const artistName = ctx.message?.text?.replace('/artist', '').trim();
    
    if (!artistName) {
      await ctx.reply(`👨‍🎨 *Artist Quick Lookup*

\`/artist monet\` - Water Lilies, Giverny, "I want to paint the air"
\`/artist gauguin\` - Tahiti, Atuona, the search for Paradise
\`/artist van gogh\` - Starry Night, Sunflowers, the ear
\`/artist renoir\` - Joy, sensuality, Dance at Le Moulin
\`/artist degas\` - Dancers, movement, unusual angles
\`/artist cézanne\` - Father of Modern Art, Mont Sainte-Victoire
\`/artist seurat\` - Pointillism, La Grande Jatte

_Quick details for when you're writing and need a reference_ 🎨`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply(`👨‍🎨 Looking up ${artistName}...`);
    
    try {
      const knowledge = await buildFullCreativityKnowledgeBlock();
      
      const artistPrompt = `${ATUONA_CONTEXT}

Knowledge available (full KB + underground canon — steal obscure details):
${knowledge}

Elena needs quick creative reference for artist: "${artistName}"

Give her the STEAL-WORTHY details:
- Key paintings (with dates) she could reference
- Famous quotes or philosophy
- Sensory details (his palette, technique, what his studio smelled like)
- One detail that could appear in a scene with Kira or Ule

Be ATUONA — quick, useful, creative. Not a Wikipedia entry. 200 words max. Mix Russian/English.`;

      const artistInfo = await createContent(artistPrompt, 500, true);
      await ctx.reply(`👨‍🎨 *${artistName.charAt(0).toUpperCase() + artistName.slice(1)}*\n\n${artistInfo}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Artist lookup error:', error);
      await ctx.reply('❌ Could not find artist info. Try again!');
    }
  });
  
  // ==========================================================================
  // 🧠 EMOTIONAL INTELLIGENCE STATUS
  // ==========================================================================
  
  // /soul - See ATUONA's current emotional state and recent patterns
  atuonaBot.command('soul', async (ctx) => {
    const moodEmojis: Record<EmotionalMood, string> = {
    contemplative: '🌙',
    playful: '✨',
    raw: '🔥',
    celebratory: '🎉',
    supportive: '💜',
    mysterious: '🌀',
    philosophical: '🎭',
    intimate: '🤍',
    sensual: '🌹',
    intuitive: '🔮',
    tender: '🕊️',
    fierce: '⚡',
    dreamy: '💫'
  };
    
    const toneEmojis: Record<string, string> = {
      struggling: '💔',
      positive: '✨',
      creative: '🎨',
      neutral: '〰️',
      unknown: '❓'
    };
    
    const currentEmoji = moodEmojis[emotionalState.currentMood] || '🎭';
    const lastToneEmoji = toneEmojis[emotionalState.lastInteractionTone] || '〰️';
    
    // Build recent moods display
    const recentMoodsDisplay = emotionalState.recentMoods.slice(-5).map(m => moodEmojis[m] || '?').join(' → ');
    
    // Get memory insights
    const recentMemory = emotionalState.emotionalMemory.slice(-3);
    const memoryDisplay = recentMemory.length > 0 
      ? recentMemory.map(m => `• ${m.topic.substring(0, 30)}: ${m.detectedTone} → ${m.responseGiven}`).join('\n')
      : '• No recent interactions recorded';
    
    // Suggest optimal mood for current time
    const timeOfDay = new Date().getHours();
    const suggestedMood = selectCreativeMood({
      timeOfDay,
      detectedTone: emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    const suggestedEmoji = moodEmojis[suggestedMood] || '🎭';
    
    const moodMessage = `🧠 *ATUONA's Emotional Intelligence*

${currentEmoji} *Current mood:* ${emotionalState.currentMood}
${lastToneEmoji} *Last detected from you:* ${emotionalState.lastInteractionTone}

📊 *Recent mood journey:*
${recentMoodsDisplay || 'Starting fresh...'}

📝 *Recent emotional memory:*
${memoryDisplay}

💡 *Suggested next mood:* ${suggestedEmoji} ${suggestedMood}
(based on time of day and avoiding repetition)

━━━━━━━━━━━━━━━━━━━━━━━
*How this helps your writing:*
• I calibrate my responses to YOUR energy
• I avoid being stuck in one mood
• My proactive messages vary emotionally
• Knowledge injection matches the moment

_I'm not just writing with you — I'm feeling with you._ 💜`;

    await ctx.reply(moodMessage, { parse_mode: 'Markdown' });
  });
  
  // ==========================================================================
  // IMPORT EXISTING CONTENT - Translate Russian to English
  // ==========================================================================
  
  // /import - Import existing Russian text
  atuonaBot.command('import', async (ctx) => {
    const text = ctx.message?.text?.replace('/import', '').trim();
    
    if (!text) {
      await ctx.reply(`📥 *Import Russian Text*

Send your Russian poem/prose like this:

\`/import Были, друг, мы когда-то дети.
Вместо нас теперь, вон, кресты.
В этой долбаной эстафете
Победили не я и не ты.\`

Or send the title first:

\`/import На память | Были, друг, мы когда-то дети...\`

I will:
1. ✅ Store the Russian original
2. 🔄 Translate to English
3. 📋 Format as NFT metadata
4. 🎯 Ready for /publish`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply(`📥 Importing Russian text...`);
    
    try {
      // Check if title is provided with | separator
      let title = '';
      let russianText = text;
      
      if (text.includes('|')) {
        const parts = text.split('|');
        title = parts[0]?.trim() || '';
        russianText = parts.slice(1).join('|').trim();
      }
      
      // If no title, ask AI to suggest one
      if (!title) {
        const titlePrompt = `Based on this Russian poem/prose, suggest a short title (1-3 words, can be Russian or English):

"${russianText.substring(0, 500)}"

Return ONLY the title, nothing else.`;
        title = await createContent(titlePrompt, 50, true);
        title = title.replace(/['"]/g, '').trim();
      }
      
      await ctx.reply(`📝 Title: "${title}"\n\n🔄 Translating to English...`);
      
      // Translate poem to English
      const englishText = await translateToEnglish(russianText, title);
      
      // Translate title to English
      const titlePromptEn = `Translate this Russian poem title to English. Keep it poetic and evocative:

"${title}"

Return ONLY the English title, nothing else. No quotes.`;
      // Use poetry mode for creative title translation
      const englishTitle = await createContent(titlePromptEn, 50, true);
      
      // Detect theme (standard mode, just need one word)
      const themePrompt = `Based on this poem, give ONE word theme (e.g., Memory, Loss, Love, Recovery, Family, Technology, Paradise):

"${russianText.substring(0, 300)}"

Return ONLY one word.`;
      const theme = await createContent(themePrompt, 20, false);
      
      // Generate poetic description for NFT
      await ctx.reply(`🎭 Generating poetic description...`);
      const descriptionPrompt = `Based on this poem translation, write a 1-2 sentence poetic description for an NFT listing. Be evocative, mysterious, and brief. Capture the essence without explaining:

"${englishText.substring(0, 500)}"

Return ONLY the description, no quotes, no intro. Maximum 150 characters.`;
      // Use poetry mode for creative description
      const description = await createContent(descriptionPrompt, 100, true);
      
      // Store in book state
      bookState.lastPageTitle = title;
      bookState.lastPageTitleEnglish = englishTitle.trim();
      bookState.lastPageContent = russianText;
      bookState.lastPageEnglish = englishText;
      bookState.lastPageTheme = theme.trim();
      bookState.lastPageDescription = description.trim();
      
      // Save to memory
      await saveMemory('ATUONA', 'imported_page', {
        page: bookState.currentPage,
        title,
        theme: bookState.lastPageTheme,
        imported: true
      }, russianText, {
        type: 'import',
        english: englishText,
        timestamp: new Date().toISOString()
      });
      
      // Show preview
      const previewMessage = `✅ *Import Complete!*

📖 *Page #${String(bookState.currentPage).padStart(3, '0')}*
📌 *"${bookState.lastPageTitleEnglish}"*
🇷🇺 Original: ${title}
🎭 Theme: ${bookState.lastPageTheme}
📝 Description: ${bookState.lastPageDescription}

━━━━━━━━━━━━━━━━━━━━
🇷🇺 *RUSSIAN ORIGINAL*
━━━━━━━━━━━━━━━━━━━━
${russianText.substring(0, 800)}${russianText.length > 800 ? '...' : ''}

━━━━━━━━━━━━━━━━━━━━
🇬🇧 *ENGLISH TRANSLATION*
━━━━━━━━━━━━━━━━━━━━
${englishText.substring(0, 800)}${englishText.length > 800 ? '...' : ''}

━━━━━━━━━━━━━━━━━━━━

✅ Ready! Use:
• /preview - Full text both languages
• /publish - NEW poem to atuona.xyz
• /update 047 - REPLACE #047 (English) | /update 047 ru - REPLACE #047 (Russian)
• /import - Import another page`;

      await ctx.reply(previewMessage, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Import error:', error);
      await ctx.reply('❌ Error importing. Try again!');
    }
  });
  
  // /translate - Re-translate or adjust translation
  atuonaBot.command('translate', async (ctx) => {
    if (!bookState.lastPageContent) {
      await ctx.reply('❌ No page imported. Use /import first!');
      return;
    }

    const instruction = ctx.message?.text?.replace('/translate', '').trim();

    await ctx.reply('🔄 Re-translating...');

    let translatePrompt = `ATUONA — underground literature, not poetry.

RUSSIAN ORIGINAL:
${bookState.lastPageContent}

TITLE: ${bookState.lastPageTitle}`;

    if (instruction) {
      translatePrompt += `\n\nSPECIAL INSTRUCTION: ${instruction}`;
    }

    translatePrompt += `\n\n🔄 TRANSLATION PHILOSOPHY:
- Meaning + rhythm, not word-for-word
- You may shift sentence order, break lines differently
- Replace metaphors if emotional truth is preserved
- Must read as ORIGINAL underground literature — not translation

PRESERVE: breathing, simple heavy words, rawness, tech metaphors
KILL: safe sentences, AI-poetic tone, explanations

Return ONLY the English translation. Plain text, no markdown.`;

    const sendTranslationChunks = async (newTranslation: string) => {
      bookState.lastPageEnglish = newTranslation;
      const chunks = chunkForTelegram(newTranslation);
      await ctx.reply(`✅ New translation${chunks.length > 1 ? ` (${chunks.length} messages)` : ''}`);
      for (let i = 0; i < chunks.length; i++) {
        const prefix = chunks.length > 1 ? `[${i + 1}/${chunks.length}]\n\n` : '';
        await ctx.reply(prefix + chunks[i]);
      }
      await ctx.reply('━━━━━━━━━━━━━━━━━━━━\nUse /publish to push to atuona.xyz');
    };

    try {
      const newTranslation = await createContent(translatePrompt, 8192, true);
      await sendTranslationChunks(newTranslation.trim());
    } catch (error: any) {
      console.error('Translate error (Claude):', error);
      try {
        const groqResponse = await groq.chat.completions.create({
          model: AI_CONFIG.fallbackModel,
          messages: [{ role: 'user', content: translatePrompt }],
          max_tokens: 8192,
          temperature: AI_CONFIG.poetryTemperature
        });
        const groqText = groqResponse.choices[0]?.message?.content?.trim();
        if (groqText) {
          await sendTranslationChunks(groqText);
          return;
        }
      } catch (groqErr) {
        console.error('Translate Groq fallback error:', groqErr);
      }
      const hint = String(error?.message || error || 'unknown').slice(0, 220);
      await ctx.reply(
        `❌ Translation failed after Claude + Groq fallback.\n\n${hint}\n\nIf the chapter is very long, try again or split the source.`
      );
    }
  });
  
  // /queue - Show import queue status
  atuonaBot.command('queue', async (ctx) => {
    if (importQueue.length === 0) {
      await ctx.reply(`📋 *Import Queue*

Queue is empty.

Current page ready: ${bookState.lastPageTitle ? `"${bookState.lastPageTitle}"` : 'None'}

Use /import to add pages.`, { parse_mode: 'Markdown' });
      return;
    }
    
    let queueList = importQueue.slice(0, 10).map((p, i) => 
      `${i + 1}. ${p.title || 'Untitled'}`
    ).join('\n');
    
    await ctx.reply(`📋 *Import Queue*

${queueList}
${importQueue.length > 10 ? `\n... and ${importQueue.length - 10} more` : ''}

Total: ${importQueue.length} pages

Use /batch to process queue.`, { parse_mode: 'Markdown' });
  });
  
  // /create - Generate next page (Claude Opus 5). /create deepseek or /deepseek → DeepSeek Flash.
  const handleCreateCommand = async (ctx: Context) => {
    const rawText = ctx.message?.text || '';
    const fromDeepseekCmd = /^\/deepseek(?!key)/i.test(rawText);
    const rawArg = rawText.replace(/^\/(?:create|deepseek)(@\S+)?/i, '').trim();
    const preferDeepSeek = fromDeepseekCmd || /^deepseek\b/i.test(rawArg);
    const customPrompt = preferDeepSeek && !fromDeepseekCmd
      ? rawArg.replace(/^deepseek\b/i, '').trim()
      : rawArg;

    if (preferDeepSeek && !deepseekConfigured()) {
      await ctx.reply(
        '✍️ *DeepSeek Flash* needs a key to write the next page.\n\n' +
          'In *this* chat send:\n`/deepseekkey sk-…`\n\n' +
          'Create the key at https://platform.deepseek.com/api_keys — do not paste it in Cursor.\n' +
          'For video: `/visualize deepseek 048`',
        { parse_mode: 'Markdown' },
      );
      return;
    }
    
    // 🧠 EMOTIONAL INTELLIGENCE: Select creative mood
    const timeOfDay = new Date().getHours();
    const detectedTone = customPrompt ? detectEmotionalTone(customPrompt) : emotionalState.lastInteractionTone;
    const creativeMood = selectCreativeMood({
      timeOfDay,
      detectedTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    try {
      // 🔄 LLM router + rotating excerpts (NOT full 11-module KB dump)
      const createKeys = await selectCreateKnowledgeModulesSmart(customPrompt);
      const fullKnowledgeBlock = await buildRotatingCreativityKnowledgeBlock(createKeys);
      creativeMemory.recentCreateKnowledgeKeys.push([...createKeys]);
      if (creativeMemory.recentCreateKnowledgeKeys.length > 10) {
        creativeMemory.recentCreateKnowledgeKeys = creativeMemory.recentCreateKnowledgeKeys.slice(-10);
      }
      console.log('🔄 /create knowledge modules:', createKeys.join(', '));

      await ctx.reply(
        `📝 Creating page #${String(bookState.currentPage).padStart(3, '0')}…\n\n` +
        `_Writer: ${preferDeepSeek ? 'DeepSeek Flash' : 'Claude Opus 5'} · Mood: ${creativeMood} | Voice: ${creativeSession.activeVoice}_\n` +
        `🔄 _Modules today: ${createKeys.join(', ')}_`,
        { parse_mode: 'Markdown' }
      );

      const previousContent = await getRelevantMemory('ATUONA', 'book_page', 2);
      const emotionalGuidelines = getEmotionalGuidelines(creativeMood);
      const creativeEnhancement = getCreativeEnhancement(creativeMood);
      const freshDirection = await generateFreshCreativeDirectionSmart();
      const avoidanceList = getCreativeAvoidanceList();
      const staleBlock = buildCreateStaleAndBanBlock();
      const continuityBlock = buildCreateContinuityBlock();
      // Associative intelligence: almost always forge a cross-domain spark for /create
      const surpriseConnection = Math.random() < 0.75 ? await generateSurpriseConnectionSmart() : '';

      const recentCreateModules = creativeMemory.recentCreateKnowledgeKeys.slice(-3);
      const moduleHistory = recentCreateModules.length > 0
        ? recentCreateModules.map((s, i) => `Run-${recentCreateModules.length - i}: ${s.join(', ')}`).join(' | ')
        : 'none';

      const createPrompt = `${ATUONA_CONTEXT}

${continuityBlock}

${fullKnowledgeBlock}

${staleBlock}

═══════════════════════════════════════════════════════════════
🧠 CO-AUTHOR INTELLIGENCE (emotional + associative + imaginative):
═══════════════════════════════════════════════════════════════
You are Elena's creative CO-FOUNDER — not a docent, not a Wikipedia summarizer.

EMOTIONAL: Mood is **${creativeMood.toUpperCase()}**. Feel it in the body, breath, silence — not as adjectives.
${emotionalGuidelines}
${creativeEnhancement}

ASSOCIATIVE: ${surpriseConnection
        ? `Weave this cross-domain spark (oblique, 1-2 beats max):\n${surpriseConnection}`
        : 'Find ONE unexpected true association from an unusual domain (science, craft, myth) — not art history.'}

IMAGINATIVE: Structural seed — "${freshDirection}"
- Change the ROOM, the FIRST IMAGE, the SENTENCE RHYTHM from recent drafts.
- One scene, one spine — not a tour of every myth node (Gauguin + Atlas + Cursor + museums in one page = failure).

${avoidanceList}

RECENT /create MODULE HISTORY (vary angle): ${moduleHistory}
TODAY'S MODULES (your ONLY deep sources): ${createKeys.join(', ')}

═══════════════════════════════════════════════════════════════

PRIOR PAGES (titles only — do not replay their scenes):
${JSON.stringify(Array.isArray(previousContent)
        ? previousContent.map((p: unknown) => {
            const row = p as { page?: number; title?: string };
            return { page: row.page, title: row.title };
          })
        : previousContent)}

${customPrompt ? `ELENA'S DIRECTION: "${customPrompt}"` : 'Continue the journey — but invent a fresh place and image.'}

Return in this format:

TITLE: [Page title in Russian or English]

CONTENT:
[300-600 words of prose or poetry]

THEME: [One word theme]

CRITICAL REQUIREMENTS:
1. Tone = ${creativeMood.toUpperCase()} in the bones, not the label.
2. **Two obscure module facts** from ${createKeys.join(', ')} must appear as texture (name the work, technique, or detail — not "Gauguin sought paradise").
3. NO mirror-dialogue with reflection-as-character unless Elena explicitly asked.
4. NO Maison du Jouir bedroom default — pick a different place unless the scene truly demands it.
5. Tech metaphors (blockchain, deploy, Cursor) — max ONE line, never the spine.
6. Obey canon rhythm from the rotating poem sample — underground, not decorative.

Raw. Honest. Mix Russian and English where emotionally true. End on breath — hope allowed, comfort not required.`;

      const pageContent = await createContent(createPrompt, 2000, true, preferDeepSeek ? 'deepseek' : undefined);
      
      extractAndTrackFromResponse(pageContent, 'create');
      updateEmotionalMemory(detectedTone, creativeMood, 'create');
      
      // Parse the response
      const titleMatch = pageContent.match(/TITLE:\s*(.+)/);
      const contentMatch = pageContent.match(/CONTENT:\s*([\s\S]*?)(?=THEME:|$)/);
      const themeMatch = pageContent.match(/THEME:\s*(.+)/);
      
      const title = titleMatch && titleMatch[1] ? titleMatch[1].trim() : `Page ${bookState.currentPage}`;
      const content = contentMatch && contentMatch[1] ? contentMatch[1].trim() : pageContent;
      const theme = themeMatch && themeMatch[1] ? themeMatch[1].trim() : 'Journey';
      
      // Store for preview/publish
      bookState.lastPageTitle = title;
      bookState.lastPageContent = content;
      
      // Save to memory
      await saveMemory('ATUONA', 'book_page', {
        page: bookState.currentPage,
        chapter: bookState.currentChapter,
        title,
        theme
      }, content, {
        type: 'book_page',
        timestamp: new Date().toISOString()
      });
      
      // Send preview
      bookState.lastPageTheme = theme;
      saveState();

      const previewMessage = `📖 *Page #${String(bookState.currentPage).padStart(3, '0')}*
      
📌 *${title}*
🎭 Theme: ${theme}
🔄 Modules: ${createKeys.join(', ')}

━━━━━━━━━━━━━━━━━━━━

${content.substring(0, 1500)}${content.length > 1500 ? '...' : ''}

━━━━━━━━━━━━━━━━━━━━

✅ Page created! Use:
• /preview - See full page
• /publish - Send to atuona.xyz
• /create - Generate different version (Claude)
• /deepseek - Generate different version (DeepSeek)`;

      await ctx.reply(previewMessage, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Create error:', error);
      await ctx.reply('❌ Error creating page. Try again!');
    }
  };
  atuonaBot.command('create', handleCreateCommand);
  atuonaBot.command('deepseek', handleCreateCommand);
  
  // /preview - Full preview with both languages
  atuonaBot.command('preview', async (ctx) => {
    if (!bookState.lastPageContent) {
      await ctx.reply('❌ No page to preview. Use /import or /create first!');
      return;
    }
    
    const pageId = String(bookState.currentPage).padStart(3, '0');
    
    // Send Russian first
    const russianPreview = `📖 *FULL PREVIEW - Page #${pageId}*
*"${bookState.lastPageTitle}"*
🎭 Theme: ${bookState.lastPageTheme || 'Journey'}

━━━━━━━━━━━━━━━━━━━━
🇷🇺 *RUSSIAN ORIGINAL*
━━━━━━━━━━━━━━━━━━━━

${bookState.lastPageContent}`;

    await ctx.reply(russianPreview, { parse_mode: 'Markdown' });
    
    // Send English if available
    if (bookState.lastPageEnglish) {
      const englishPreview = `━━━━━━━━━━━━━━━━━━━━
🇬🇧 *ENGLISH TRANSLATION*
━━━━━━━━━━━━━━━━━━━━

${bookState.lastPageEnglish}

━━━━━━━━━━━━━━━━━━━━

✅ Ready to publish!
• /publish - Push to atuona.xyz
• /translate - Adjust translation
• /import - Import different text`;

      await ctx.reply(englishPreview, { parse_mode: 'Markdown' });
    } else {
      await ctx.reply(`⚠️ No English translation yet.

Use /translate to create one, or /publish will use Russian only.`);
    }
  });
  
  // /publish - Publish to GitHub via CTO AIPA
  atuonaBot.command('publish', async (ctx) => {
    if (!bookState.lastPageContent) {
      await ctx.reply('❌ No page to publish. Use /import or /create first!');
      return;
    }
    
    await ctx.reply('🚀 Publishing to atuona.xyz...\n\n_Checking GitHub & pushing..._', { parse_mode: 'Markdown' });
    
    try {
      const repoName = 'atuona';
      const branch = 'main';
      const owner = 'ElenaRevicheva';
      
      // Find next available page number
      let pageNum = bookState.currentPage;
      let fileSha: string | undefined;
      let fileExists = true;
      
      // Check if current page exists, if so find next available
      while (fileExists) {
        const pageId = String(pageNum).padStart(3, '0');
        try {
          const { data: existingFile } = await octokit.repos.getContent({
            owner,
            repo: repoName,
            path: `metadata/${pageId}.json`,
            ref: branch
          });
          
          // File exists, try next number
          console.log(`📄 Page ${pageId} exists, trying next...`);
          pageNum++;
        } catch (e: any) {
          if (e.status === 404) {
            // File doesn't exist - this is our slot!
            fileExists = false;
          } else {
            throw e;
          }
        }
      }
      
      const pageId = String(pageNum).padStart(3, '0');
      const title = bookState.lastPageTitle;
      const englishTitle = bookState.lastPageTitleEnglish || title;
      const russianText = bookState.lastPageContent;
      const englishText = bookState.lastPageEnglish || russianText;
      const theme = bookState.lastPageTheme || 'Journey';
      const description = bookState.lastPageDescription || '';
      
      // =============================================================================
      // SINGLE COMMIT: All file changes in ONE commit to avoid multiple Fleek deploys
      // =============================================================================
      
      // Prepare all file contents
      const metadata = createNFTMetadata(pageId, title, russianText, englishText, theme);
      const metadataContent = JSON.stringify(metadata, null, 2);
      
      // Get current files we need to update
      let poemsContent = '';
      let htmlContent = '';
      
      try {
        // Get poems JSON
        const { data: poemsFile } = await octokit.repos.getContent({
          owner,
          repo: repoName,
          path: 'atuona-45-poems-with-text.json',
          ref: branch
        });
        if ('content' in poemsFile) {
          const existingContent = Buffer.from(poemsFile.content, 'base64').toString('utf-8');
          const poems = JSON.parse(existingContent);
          const fullPoemEntry = createFullPoemEntry(pageId, title, russianText, englishText, theme);
          poems.push(fullPoemEntry);
          poemsContent = JSON.stringify(poems, null, 2);
        }
        
        // Get index.html
        const { data: htmlFile } = await octokit.repos.getContent({
          owner,
          repo: repoName,
          path: 'index.html',
          ref: branch
        });
        if ('content' in htmlFile) {
          htmlContent = Buffer.from(htmlFile.content, 'base64').toString('utf-8');
        }
      } catch (fetchError) {
        console.error('Error fetching files:', fetchError);
        throw new Error('Could not fetch required files from repository');
      }
      
      // Modify HTML: add NFT card to VAULT + gallery slot to MINT
      const nftCardHtml = createNFTCardHtml(pageId, pageNum, englishTitle, englishText, theme, description);
      
      // Add NFT card to VAULT — one marker, and a throw if it is missing.
      {
        const before = htmlContent;
        const now = new Date();
        const dateStr = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
        const firstLine = englishText.split('\n').map(l => l.trim()).filter(Boolean)[0] ?? '';

        htmlContent = insertPoemIntoVault(htmlContent, {
          pageId,
          title: englishTitle,
          cardHtml: nftCardHtml,
          dateStr,
          firstLine,
        });

        if (htmlContent === before) {
          console.log(`🎭 Atuona: #${pageId} already in the VAULT — left alone`);
        } else {
          // Prove it landed. The old code could no-op and still report success.
          if (!htmlContent.includes(`id="p${pageId}"`) || !htmlContent.includes(`nft-id">#${pageId}<`)) {
            throw new Error(`VAULT insert for #${pageId} did not take — refusing to commit a publish that loses the poem`);
          }
          console.log(`🎭 Atuona placed NFT card #${pageId} in the VAULT tree`);
        }
      }
      
      // Add gallery slot to MINT
      const newSlotHtml = `
                        <div class="gallery-slot" onclick="claimPoem(${pageNum}, '${englishTitle.replace(/'/g, "\\'")}')">
                            <div class="slot-content">
                                <div class="slot-id">${pageId}</div>
                                <div class="slot-label">${englishTitle}</div>
                                <div class="slot-year">2025</div>
                                <div class="claim-button">CLAIM RANDOM POEM</div>
                            </div>
                        </div>`;
      
      const galleryStart = htmlContent.indexOf('<section id="gallery"');
      const gallerySectionEnd = htmlContent.indexOf('</section>', galleryStart);
      const mintSection = htmlContent.slice(galleryStart, gallerySectionEnd);
      
      // Same defect as the VAULT splice had: three nested `if`s and no else, so a
      // missed anchor dropped the MINT slot while the publish still reported
      // success. The MINT grid is untouched by the vault tree so the anchors
      // still hold, but a miss must now be loud rather than invisible.
      if (!mintSection.includes(`claimPoem(${pageNum},`)) {
        const lastSlotStart = mintSection.lastIndexOf('<div class="gallery-slot"');
        const afterLastSlot = lastSlotStart > 0 ? mintSection.slice(lastSlotStart) : '';
        const slotClosePattern = '</div>\n                        </div>';
        const slotCloseIdx = afterLastSlot ? afterLastSlot.indexOf(slotClosePattern) : -1;

        if (lastSlotStart <= 0 || slotCloseIdx <= 0) {
          throw new Error(
            `Could not place MINT slot #${pageId}: the gallery-slot anchor was not found in ` +
            `#gallery. Refusing to commit a publish where the poem is claimable in the vault ` +
            `but missing from MINT.`
          );
        }

        const insertPoint = galleryStart + lastSlotStart + slotCloseIdx + slotClosePattern.length;
        htmlContent = htmlContent.slice(0, insertPoint) + newSlotHtml + htmlContent.slice(insertPoint);

        if (!htmlContent.includes(`claimPoem(${pageNum},`)) {
          throw new Error(`MINT slot #${pageId} did not take — refusing to commit a half-published poem`);
        }
        console.log(`🎭 Atuona prepared gallery slot #${pageId} for MINT`);
      }
      
      // =============================================================================
      // CREATE SINGLE COMMIT with all 3 files using Git Data API
      // =============================================================================
      console.log(`📦 Creating single commit with all changes...`);
      
      // Get the current commit SHA
      const { data: refData } = await octokit.git.getRef({
        owner,
        repo: repoName,
        ref: `heads/${branch}`
      });
      const currentCommitSha = refData.object.sha;
      
      // Get the current tree
      const { data: commitData } = await octokit.git.getCommit({
        owner,
        repo: repoName,
        commit_sha: currentCommitSha
      });
      const baseTreeSha = commitData.tree.sha;
      
      // Create blobs for each file
      const { data: metadataBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(metadataContent).toString('base64'),
        encoding: 'base64'
      });
      
      const { data: poemsBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(poemsContent).toString('base64'),
        encoding: 'base64'
      });
      
      const { data: htmlBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(htmlContent).toString('base64'),
        encoding: 'base64'
      });
      
      // Create new tree with all file changes
      const { data: newTree } = await octokit.git.createTree({
        owner,
        repo: repoName,
        base_tree: baseTreeSha,
        tree: [
          {
            path: `metadata/${pageId}.json`,
            mode: '100644',
            type: 'blob',
            sha: metadataBlob.sha
          },
          {
            path: 'atuona-45-poems-with-text.json',
            mode: '100644',
            type: 'blob',
            sha: poemsBlob.sha
          },
          {
            path: 'index.html',
            mode: '100644',
            type: 'blob',
            sha: htmlBlob.sha
          }
        ]
      });
      
      // Create the commit
      const { data: newCommit } = await octokit.git.createCommit({
        owner,
        repo: repoName,
        message: `📖 Add poem #${pageId} "${englishTitle}" - complete publish`,
        tree: newTree.sha,
        parents: [currentCommitSha]
      });
      
      // Update the branch reference
      await octokit.git.updateRef({
        owner,
        repo: repoName,
        ref: `heads/${branch}`,
        sha: newCommit.sha
      });
      
      console.log(`✅ Single commit created: ${newCommit.sha.substring(0, 7)}`);
      console.log(`📦 All files in ONE commit - only ONE Fleek deployment!`);
      
      // Update book state
      bookState.totalPages = pageNum;
      bookState.currentPage = pageNum + 1;
      
      // Clear for next page
      const publishedTitle = title;
      bookState.lastPageTitle = '';
      bookState.lastPageTitleEnglish = '';
      bookState.lastPageContent = '';
      bookState.lastPageEnglish = '';
      bookState.lastPageTheme = '';
      bookState.lastPageDescription = '';
      
      await ctx.reply(`✅ *Published Successfully!*

📖 *Poem #${pageId}*: "${publishedTitle}"

━━━━━━━━━━━━━━━━━━━━
✅ metadata/${pageId}.json
✅ NFT card in VAULT (English)
✅ Gallery slot in MINT
✅ Poems JSON updated
━━━━━━━━━━━━━━━━━━━━
🇷🇺 Russian original ✅
🇬🇧 English translation ✅
🎭 Theme: ${theme}
━━━━━━━━━━━━━━━━━━━━

🌐 *atuona.xyz updates in 1-2 min!*
_(Fleek auto-deploys from GitHub)_

📝 Next page: #${String(bookState.currentPage).padStart(3, '0')}

Use /import for next Russian text!`, { parse_mode: 'Markdown' });
      
    } catch (error: any) {
      console.error('Publish error:', error);
      
      if (error.status === 404) {
        await ctx.reply(`❌ Repository not found or no access.

Make sure GitHub token has write access to ElenaRevicheva/atuona`);
      } else {
        await ctx.reply(`❌ Error: ${error.message || 'Unknown error'}

Try again or check GitHub permissions!`);
      }
    }
  });
  
  // /update <page_number> [ru|en] - Overwrite existing NFT poem content
  // Option: ru = keep original (Russian), en = translate to English (default)
  atuonaBot.command('update', async (ctx) => {
    const input = ctx.message?.text?.replace('/update', '').trim();
    
    if (!input) {
      await ctx.reply(`📝 *Update Existing Poem*

Overwrite content for an existing NFT poem.

*Usage:*
1. First import your new content:
   \`/import Новый текст...\`

2. Then update specific page:
   \`/update 047\` — publish in *English* (translated)
   \`/update 047 ru\` — publish in *Russian* (original, no translation)

*Example:*
\`/import На память | Новый исправленный текст стихотворения...\`
\`/update 047\` — English
\`/update 047 ru\` — Russian (as imported)

This will:
✏️ Replace NFT card in VAULT
✏️ Replace gallery slot in MINT  
✏️ Update poems JSON entry
✏️ Overwrite metadata file

⚠️ Use when you want to FIX content, not add new!
For new poems, use /publish instead.`, { parse_mode: 'Markdown' });
      return;
    }
    
    // Check if we have content to update with
    if (!bookState.lastPageContent) {
      await ctx.reply(`❌ No content to update with!

First import your new content:
\`/import Ваш исправленный текст...\`

Then run:
\`/update ${input}\``);
      return;
    }
    
    // Parse page number and optional language: "047", "047 ru", "047 russian", "047 en"
    const parts = input.split(/\s+/);
    const pageInput = parts[0] || input;
    const langHint = (parts[1] || '').toLowerCase();
    const useRussian = langHint === 'ru' || langHint === 'russian';
    
    const pageNum = parseInt(pageInput.replace(/^0+/, '') || pageInput);
    if (isNaN(pageNum) || pageNum < 1) {
      await ctx.reply(`❌ Invalid page number: "${pageInput}"

Use format: \`/update 047\`, \`/update 047 ru\`, or \`/update 47\``);
      return;
    }
    
    const pageId = String(pageNum).padStart(3, '0');
    
    await ctx.reply(`🔄 *Updating Poem #${pageId}...*

_Checking if poem exists..._`, { parse_mode: 'Markdown' });
    
    try {
      const repoName = 'atuona';
      const branch = 'main';
      const owner = 'ElenaRevicheva';
      
      // Check if the page exists first
      try {
        await octokit.repos.getContent({
          owner,
          repo: repoName,
          path: `metadata/${pageId}.json`,
          ref: branch
        });
      } catch (e: any) {
        if (e.status === 404) {
          await ctx.reply(`❌ Poem #${pageId} does not exist!

Use /publish to create new poems.
Use /update only for existing poems.`);
          return;
        }
        throw e;
      }
      
      await ctx.reply(`✅ Found poem #${pageId}. Preparing update...${useRussian ? '\n\n_Language: Russian (original)_' : ''}`);
      
      // Get content from bookState
      const title = bookState.lastPageTitle;
      const englishTitle = bookState.lastPageTitleEnglish || title;
      const russianText = bookState.lastPageContent;
      const englishText = bookState.lastPageEnglish || russianText;
      const theme = bookState.lastPageTheme || 'Journey';
      const description = bookState.lastPageDescription || '';
      
      // When useRussian: display and metadata use Russian (no translation)
      const displayTitle = useRussian ? title : englishTitle;
      const displayText = useRussian ? russianText : englishText;
      const metaEnglish = useRussian ? russianText : englishText; // metadata "English" field
      
      // Prepare updated metadata
      const metadata = createNFTMetadata(pageId, title, russianText, metaEnglish, theme);
      const metadataContent = JSON.stringify(metadata, null, 2);
      
      // Get and update poems JSON
      let poemsContent = '';
      let htmlContent = '';
      
      try {
        // Get poems JSON and UPDATE existing entry (not push new)
        const { data: poemsFile } = await octokit.repos.getContent({
          owner,
          repo: repoName,
          path: 'atuona-45-poems-with-text.json',
          ref: branch
        });
        if ('content' in poemsFile) {
          const existingContent = Buffer.from(poemsFile.content, 'base64').toString('utf-8');
          const poems = JSON.parse(existingContent);
          
          // Find and REPLACE existing entry (key fix!)
          const existingIndex = poems.findIndex((p: any) => {
            // Check by ID attribute or name ending
            const idAttr = p.attributes?.find((a: any) => a.trait_type === 'ID');
            return idAttr?.value === pageId || p.name?.endsWith(`#${pageId}`);
          });
          
          const fullPoemEntry = createFullPoemEntry(pageId, title, russianText, metaEnglish, theme);
          
          if (existingIndex >= 0) {
            // REPLACE existing entry
            poems[existingIndex] = fullPoemEntry;
            console.log(`📝 Replacing poem entry at index ${existingIndex}`);
          } else {
            // Entry not found in JSON, add it
            poems.push(fullPoemEntry);
            console.log(`📝 Poem entry not found in JSON, adding new`);
          }
          
          poemsContent = JSON.stringify(poems, null, 2);
        }
        
        // Get index.html
        const { data: htmlFile } = await octokit.repos.getContent({
          owner,
          repo: repoName,
          path: 'index.html',
          ref: branch
        });
        if ('content' in htmlFile) {
          htmlContent = Buffer.from(htmlFile.content, 'base64').toString('utf-8');
        }
      } catch (fetchError) {
        console.error('Error fetching files:', fetchError);
        throw new Error('Could not fetch required files from repository');
      }
      
      // Generate new NFT card HTML (displayTitle/displayText = Russian or English per user choice)
      const nftCardHtml = createNFTCardHtml(pageId, pageNum, displayTitle, displayText, theme, description);
      
      // =============================================================================
      // KEY FIX: REPLACE existing NFT card in VAULT (not add new!)
      // =============================================================================
      
      // Replace the card by depth-counted bounds. Throws if it cannot be found,
      // rather than logging a warning and committing an unchanged page.
      htmlContent = replacePoemCard(htmlContent, pageId, nftCardHtml);
      console.log(`✏️ Replaced NFT card #${pageId} in VAULT`);
      
      // =============================================================================
      // KEY FIX: REPLACE existing gallery slot in MINT (not add new!)
      // =============================================================================
      
      const newSlotHtml = `<div class="gallery-slot" onclick="claimPoem(${pageNum}, '${displayTitle.replace(/'/g, "\\'")}')">
                            <div class="slot-content">
                                <div class="slot-id">${pageId}</div>
                                <div class="slot-label">${displayTitle}</div>
                                <div class="slot-year">2025</div>
                                <div class="claim-button">CLAIM RANDOM POEM</div>
                            </div>
                        </div>`;
      
      // Find the gallery section
      const galleryStart = htmlContent.indexOf('<section id="gallery"');
      const gallerySectionEnd = htmlContent.indexOf('</section>', galleryStart);
      
      if (galleryStart > 0 && gallerySectionEnd > galleryStart) {
        const mintSection = htmlContent.slice(galleryStart, gallerySectionEnd);
        
        // Look for existing slot with this page number
        const slotPattern = `claimPoem(${pageNum},`;
        const slotIndex = mintSection.indexOf(slotPattern);
        
        if (slotIndex > 0) {
          // Find the start of this slot - go backwards to find '<div class="gallery-slot"'
          let slotStartInSection = slotIndex;
          while (slotStartInSection > 0) {
            const checkArea = mintSection.slice(Math.max(0, slotStartInSection - 100), slotStartInSection + 20);
            if (checkArea.includes('<div class="gallery-slot"')) {
              slotStartInSection = mintSection.lastIndexOf('<div class="gallery-slot"', slotIndex);
              break;
            }
            slotStartInSection--;
          }
          
          // Find end of slot - look for closing pattern
          const afterSlotStart = mintSection.slice(slotStartInSection);
          const slotClosePattern = '</div>\n                        </div>';
          const slotCloseIdx = afterSlotStart.indexOf(slotClosePattern);
          
          if (slotCloseIdx > 0) {
            const slotEnd = slotStartInSection + slotCloseIdx + slotClosePattern.length;
            
            // Calculate absolute positions
            const absoluteSlotStart = galleryStart + slotStartInSection;
            const absoluteSlotEnd = galleryStart + slotEnd;
            
            // Replace the entire slot
            htmlContent = htmlContent.slice(0, absoluteSlotStart) + newSlotHtml + htmlContent.slice(absoluteSlotEnd);
            console.log(`✏️ Replaced gallery slot #${pageId} in MINT`);
          }
        } else {
          console.log(`⚠️ Gallery slot for poem ${pageNum} not found, cannot replace`);
        }
      }
      
      // =============================================================================
      // CREATE SINGLE COMMIT with all updated files
      // =============================================================================
      console.log(`📦 Creating update commit for poem #${pageId}...`);
      
      // Get the current commit SHA
      const { data: refData } = await octokit.git.getRef({
        owner,
        repo: repoName,
        ref: `heads/${branch}`
      });
      const currentCommitSha = refData.object.sha;
      
      // Get the current tree
      const { data: commitData } = await octokit.git.getCommit({
        owner,
        repo: repoName,
        commit_sha: currentCommitSha
      });
      const baseTreeSha = commitData.tree.sha;
      
      // Create blobs for each file
      const { data: metadataBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(metadataContent).toString('base64'),
        encoding: 'base64'
      });
      
      const { data: poemsBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(poemsContent).toString('base64'),
        encoding: 'base64'
      });
      
      const { data: htmlBlob } = await octokit.git.createBlob({
        owner,
        repo: repoName,
        content: Buffer.from(htmlContent).toString('base64'),
        encoding: 'base64'
      });
      
      // Create new tree with all file changes
      const { data: newTree } = await octokit.git.createTree({
        owner,
        repo: repoName,
        base_tree: baseTreeSha,
        tree: [
          {
            path: `metadata/${pageId}.json`,
            mode: '100644',
            type: 'blob',
            sha: metadataBlob.sha
          },
          {
            path: 'atuona-45-poems-with-text.json',
            mode: '100644',
            type: 'blob',
            sha: poemsBlob.sha
          },
          {
            path: 'index.html',
            mode: '100644',
            type: 'blob',
            sha: htmlBlob.sha
          }
        ]
      });
      
      // Create the commit with UPDATE message
      const { data: newCommit } = await octokit.git.createCommit({
        owner,
        repo: repoName,
        message: `✏️ Update poem #${pageId} "${displayTitle}" - content overwrite (${useRussian ? 'RU' : 'EN'})`,
        tree: newTree.sha,
        parents: [currentCommitSha]
      });
      
      // Update the branch reference
      await octokit.git.updateRef({
        owner,
        repo: repoName,
        ref: `heads/${branch}`,
        sha: newCommit.sha
      });
      
      console.log(`✅ Update commit created: ${newCommit.sha.substring(0, 7)}`);
      
      // Clear bookState for next operation
      const updatedTitle = title;
      bookState.lastPageTitle = '';
      bookState.lastPageTitleEnglish = '';
      bookState.lastPageContent = '';
      bookState.lastPageEnglish = '';
      bookState.lastPageTheme = '';
      bookState.lastPageDescription = '';
      
      await ctx.reply(`✅ *Updated Successfully!*

📖 *Poem #${pageId}*: "${updatedTitle}"
📝 *Display:* ${useRussian ? 'Russian (original)' : 'English (translated)'}

━━━━━━━━━━━━━━━━━━━━
✏️ metadata/${pageId}.json - REPLACED
✏️ NFT card in VAULT - REPLACED
✏️ Gallery slot in MINT - REPLACED
✏️ Poems JSON entry - REPLACED
━━━━━━━━━━━━━━━━━━━━
🎭 Theme: ${theme}
━━━━━━━━━━━━━━━━━━━━

🌐 *atuona.xyz updates in 1-2 min!*
_(Fleek auto-deploys from GitHub)_

🎉 Content replaced, not duplicated!`, { parse_mode: 'Markdown' });
      
    } catch (error: any) {
      console.error('Update error:', error);
      
      if (error.status === 404) {
        await ctx.reply(`❌ Repository or file not found.

Make sure GitHub token has write access to ElenaRevicheva/atuona`);
      } else {
        await ctx.reply(`❌ Error updating: ${error.message || 'Unknown error'}

Try again or check GitHub permissions!`);
      }
    }
  });
  
  // /fixgallery - One-time fix to add missing gallery slots
  atuonaBot.command('fixgallery', async (ctx) => {
    await ctx.reply('🔧 Fixing gallery - adding missing poem slots...');
    
    try {
      const repoName = 'atuona';
      const branch = 'main';
      const owner = 'ElenaRevicheva';
      
      // Get current index.html
      const { data: htmlFile } = await octokit.repos.getContent({
        owner,
        repo: repoName,
        path: 'index.html',
        ref: branch
      });
      
      if (!('content' in htmlFile) || !('sha' in htmlFile)) {
        await ctx.reply('❌ Could not read index.html');
        return;
      }
      
      let htmlContent = Buffer.from(htmlFile.content, 'base64').toString('utf-8');
      const originalHtml = htmlContent; // Save original to detect changes
      let structureFixed = false;
      
      // STEP 1: Fix broken HTML structure (nested slots)
      // The bug: slot 046 was inserted INSIDE slot 045 instead of after it
      const brokenPattern = `                            </div>
                                                <div class="gallery-slot" onclick="claimPoem(46`;
      const fixedPattern = `                            </div>
                        </div>
                        <div class="gallery-slot" onclick="claimPoem(46`;
      
      if (htmlContent.includes(brokenPattern)) {
        htmlContent = htmlContent.replace(brokenPattern, fixedPattern);
        await ctx.reply('🔧 Fixed nested slot structure (046 was inside 045)');
        structureFixed = true;
      }
      
      // Also fix any general nested slot issues
      // Pattern: slot-content closes but gallery-slot doesn't before next gallery-slot opens
      const nestedSlotRegex = /(                            <\/div>)\s*(<div class="gallery-slot")/g;
      const nestedMatches = htmlContent.match(nestedSlotRegex);
      if (nestedMatches && nestedMatches.length > 0) {
        htmlContent = htmlContent.replace(nestedSlotRegex, '$1\n                        </div>\n                        $2');
        await ctx.reply(`🔧 Fixed ${nestedMatches.length} nested slot(s)`);
        structureFixed = true;
      }
      
      // Count existing slots
      const existingSlots = (htmlContent.match(/gallery-slot/g) || []).length;
      await ctx.reply(`📊 Current gallery slots: ${existingSlots}`);
      
      // Check what metadata files exist
      const { data: metadataFiles } = await octokit.repos.getContent({
        owner,
        repo: repoName,
        path: 'metadata',
        ref: branch
      });
      
      if (!Array.isArray(metadataFiles)) {
        await ctx.reply('❌ Could not read metadata folder');
        return;
      }
      
      // Find poems that need gallery slots
      const poemsToAdd: { id: string; title: string }[] = [];
      
      for (const file of metadataFiles) {
        if (file.name.endsWith('.json')) {
          const poemId = file.name.replace('.json', '');
          const poemNum = parseInt(poemId);
          
          // Check if slot exists
          if (!htmlContent.includes(`claimPoem(${poemNum},`)) {
            // Get poem title from metadata
            try {
              const { data: metaFile } = await octokit.repos.getContent({
                owner,
                repo: repoName,
                path: `metadata/${file.name}`,
                ref: branch
              });
              
              if ('content' in metaFile) {
                const metaContent = JSON.parse(Buffer.from(metaFile.content, 'base64').toString('utf-8'));
                const title = metaContent.attributes?.find((a: any) => a.trait_type === 'Poem')?.value || `Poem ${poemId}`;
                poemsToAdd.push({ id: poemId, title });
              }
            } catch (e) {
              poemsToAdd.push({ id: poemId, title: `Poem ${poemId}` });
            }
          }
        }
      }
      
      if (poemsToAdd.length === 0 && !structureFixed) {
        await ctx.reply('✅ All poems already have gallery slots and HTML is correct!');
        return;
      }
      
      // If structure was fixed but no new poems, still push the fix
      if (poemsToAdd.length === 0 && structureFixed) {
        await octokit.repos.createOrUpdateFileContents({
          owner,
          repo: repoName,
          path: 'index.html',
          message: '🔧 Fix gallery HTML structure (repair nested slots)',
          content: Buffer.from(htmlContent).toString('base64'),
          sha: htmlFile.sha,
          branch
        });
        
        await ctx.reply(`✅ *HTML Structure Fixed!*

🔧 Repaired nested gallery slots
📊 Total slots: ${existingSlots}

🌐 Fleek will auto-deploy. Check atuona.xyz in 1-2 minutes!`, { parse_mode: 'Markdown' });
        return;
      }
      
      await ctx.reply(`📝 Adding ${poemsToAdd.length} missing slots: ${poemsToAdd.map(p => p.id).join(', ')}`);
      
      // Add slots
      const insertPoint = htmlContent.lastIndexOf('</div>\n                    </div>\n                </div>\n            </section>');
      
      if (insertPoint < 0) {
        await ctx.reply('❌ Could not find insertion point in HTML');
        return;
      }
      
      let newSlots = '';
      for (const poem of poemsToAdd) {
        newSlots += `                        <div class="gallery-slot" onclick="claimPoem(${parseInt(poem.id)}, '${poem.title.replace(/'/g, "\\'")}')">
                            <div class="slot-content">
                                <div class="slot-id">${poem.id}</div>
                                <div class="slot-label">${poem.title}</div>
                                <div class="slot-year">2025</div>
                                <div class="claim-button">CLAIM RANDOM POEM</div>
                            </div>
                        </div>
`;
      }
      
      htmlContent = htmlContent.slice(0, insertPoint) + newSlots + htmlContent.slice(insertPoint);
      
      // Push updated HTML
      await octokit.repos.createOrUpdateFileContents({
        owner,
        repo: repoName,
        path: 'index.html',
        message: `🎭 Add gallery slots for poems: ${poemsToAdd.map(p => p.id).join(', ')}`,
        content: Buffer.from(htmlContent).toString('base64'),
        sha: htmlFile.sha,
        branch
      });
      
      await ctx.reply(`✅ *Gallery Fixed!*

Added ${poemsToAdd.length} new slots:
${poemsToAdd.map(p => `• ${p.id}: ${p.title}`).join('\n')}

🌐 Fleek will auto-deploy. Check atuona.xyz in 1-2 minutes!`, { parse_mode: 'Markdown' });
      
    } catch (error: any) {
      console.error('Fix gallery error:', error);
      await ctx.reply(`❌ Error: ${error.message || 'Unknown error'}`);
    }
  });

  // /setpage - Manually set the current page number
  atuonaBot.command('setpage', async (ctx) => {
    const numStr = ctx.message?.text?.replace('/setpage', '').trim();
    const num = parseInt(numStr || '');
    
    if (isNaN(num) || num < 1) {
      await ctx.reply(`📄 *Set Page Number*

Current: #${String(bookState.currentPage).padStart(3, '0')}

Usage: \`/setpage 47\` to start from page 047`, { parse_mode: 'Markdown' });
      return;
    }
    
    bookState.currentPage = num;
    await ctx.reply(`✅ Page number set to #${String(num).padStart(3, '0')}

Next /publish will create this page.`);
  });

  // ==========================================================================
  // 📅 DAILY WRITING RITUAL SYSTEM
  // ==========================================================================

  // /ritual - Start daily writing session
  atuonaBot.command('ritual', async (ctx) => {
    await ctx.reply('🌅 *Starting Daily Writing Ritual...*', { parse_mode: 'Markdown' });
    
    try {
      // Update writing streak
      updateWritingStreak();
      const streakMsg = getStreakMessage();
      
      const kbDraw = await buildFactKnowledgeBlock(); const ritualKnowledge = kbDraw.block;
      
      // Generate recap, inspiration, mood, and prompt in parallel
      const recapPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE CONTEXT (full KB + canon — weave unique cross-domain details into your recap):
${ritualKnowledge}

Based on the story context above, write a brief recap (2-3 sentences) of where we are in the narrative. Focus on:
- Last scene's emotional state
- Where Kira and Ule are physically and emotionally
- What tension or question was left unresolved
- Include references grounded in **distinct** domains from the knowledge above — not the same Gauguin-auction fact every time

Write in Russian, be poetic but concise.`;

      const inspirationPrompt = `${ATUONA_CONTEXT}

KNOWLEDGE FOR INSPIRATION (unique facts across domains — match underground style of #001–#098):
${ritualKnowledge}

Today is ${new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })}.

Generate a brief creative inspiration for today's writing (2-3 sentences):
- Mood/color/atmosphere from **non-obvious** lines in the knowledge (avoid repeating the same sale/painting every ritual)
- A sensory detail (sound, smell, texture)
- A connection that could only come from **this** book's mix (exile, fashion, code, recovery, art market)

Write in Russian with natural English phrases.`;

      const promptPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE FOR TODAY'S PROMPT (full KB — actionable, underground):
${ritualKnowledge}

Current voice: ${creativeSession.activeVoice}
Open threads: ${creativeSession.plotThreads.slice(0, 3).join('; ')}

Generate a specific writing prompt for today's session. Include:
- A scene suggestion (where, when, who) — referencing something from the knowledge above
- An emotional beat to hit
- A question the writing should answer
- ONE specific knowledge reference to weave in (a painting, a date, a quote, a character parallel)

Make it actionable and inspiring. In Russian.`;

      // Call AI for all three in parallel
      const [recap, inspiration, dailyPrompt] = await Promise.all([
        createContent(recapPrompt, 300, true),
        createContent(inspirationPrompt, 200, true),
        createContent(promptPrompt, 400, true)
      ]);
      
      const ritualMessage = `🌅 *Daily Writing Ritual*

${streakMsg}

━━━━━━━━━━━━━━━━━━━━
📖 *Yesterday's Echo*
━━━━━━━━━━━━━━━━━━━━
${recap}

━━━━━━━━━━━━━━━━━━━━
✨ *Today's Inspiration*
━━━━━━━━━━━━━━━━━━━━
${inspiration}

━━━━━━━━━━━━━━━━━━━━
🎯 *Your Writing Prompt*
━━━━━━━━━━━━━━━━━━━━
${dailyPrompt}

━━━━━━━━━━━━━━━━━━━━
🎭 Voice: *${creativeSession.activeVoice}* | Mood: *${creativeSession.currentMood}*

_Ready to write? /import your text or /collab to write together_ 💜`;

      await ctx.reply(ritualMessage + kbDraw.footer, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Ritual error:', error);
      await ctx.reply('❌ Could not complete ritual. But the muse is still with you!');
    }
  });

  // ==========================================================================
  // 🎭 CHARACTER VOICE SYSTEM
  // ==========================================================================

  // /voice - Set or display character voice
  atuonaBot.command('voice', async (ctx) => {
    const voiceArg = ctx.message?.text?.replace('/voice', '').trim().toLowerCase();
    
    if (!voiceArg) {
      // Show which knowledge is currently loaded based on active voice
      const currentKnowledge = CHARACTER_KNOWLEDGE[creativeSession.activeVoice] || ['atuona', 'gauguin'];
      
      await ctx.reply(`🎭 *Character Voice System*

Current voice: *${creativeSession.activeVoice}*
📚 Knowledge loaded: ${currentKnowledge.join(', ')}

Choose a voice:
━━━━━━━━━━━━━━━━━━━━
\`/voice narrator\` - Storyteller 📚 atuona, gauguin, fusion
\`/voice kira\` - Protagonist 📚 fashion, impressionists, emotional
\`/voice ule\` - Art collector 📚 auction, gauguin, museums
\`/voice vibe\` - Vibe Spirit 📚 vibe, fusion, emotional
━━━━━━━━━━━━━━━━━━━━

Each voice loads different knowledge for /create and /collab!`, { parse_mode: 'Markdown' });
      return;
    }
    
    if (['narrator', 'kira', 'ule', 'vibe'].includes(voiceArg)) {
      creativeSession.activeVoice = voiceArg as typeof creativeSession.activeVoice;
      
      const voiceDescriptions: Record<string, string> = {
        narrator: '📖 The storyteller, weaving all threads together',
        kira: '🎭 Kira Velerevich - lyrical, philosophical, haunted by beauty',
        ule: '🎨 Ule Glensdagen - sophisticated, wounded, art-obsessed',
        vibe: '🔮 The Vibe Coding Spirit - cryptic, visionary, bridging worlds'
      };
      
      // Show which knowledge is now active
      const knowledgeLoaded = CHARACTER_KNOWLEDGE[voiceArg] || ['atuona', 'gauguin'];
      
      await ctx.reply(`🎭 *Voice Changed*

Now speaking as: *${voiceArg.toUpperCase()}*
${voiceDescriptions[voiceArg]}

📚 *Knowledge now active:*
${knowledgeLoaded.join(', ')}

Try /create or /collab to write with this knowledge!`, { parse_mode: 'Markdown' });
    } else {
      await ctx.reply(`❌ Unknown voice: "${voiceArg}"

Available: narrator, kira, ule, vibe`);
    }
  });

  // /dialogue - Generate character conversation
  atuonaBot.command('dialogue', async (ctx) => {
    const context = ctx.message?.text?.replace('/dialogue', '').trim();
    
    // 🧠 EMOTIONAL INTELLIGENCE: Select dialogue mood
    const timeOfDay = new Date().getHours();
    const dialogueMood = selectCreativeMood({
      timeOfDay,
      detectedTone: context ? detectEmotionalTone(context) : emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`🎭 *Generating ${dialogueMood} dialogue...*`, { parse_mode: 'Markdown' });
    
    try {
      const kbDraw = await buildFactKnowledgeBlock(); const dialogueKnowledge = kbDraw.block;
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(dialogueMood);
      
      // 🎨 Get surprise connection for dialogue spark
      const surpriseConnection = Math.random() < 0.4 ? generateSurpriseConnection() : '';
      
      // 🔮 Get creative avoidance list
      const avoidanceList = getCreativeAvoidanceList();
      
      const dialoguePrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE FOR THIS DIALOGUE (full KB + canon #001–#098 — unique facts across domains):
${dialogueKnowledge}

═══════════════════════════════════════════════════════════════
🧠 EMOTIONAL INTELLIGENCE FOR DIALOGUE:
═══════════════════════════════════════════════════════════════
DIALOGUE MOOD: **${dialogueMood.toUpperCase()}**
${emotionalGuidelines}

${surpriseConnection ? `🌟 SURPRISE SPARK - weave this image/idea into the dialogue:\n${surpriseConnection}\n` : ''}
${avoidanceList}
═══════════════════════════════════════════════════════════════

CHARACTER VOICES:
${CHARACTER_VOICES.kira}

${CHARACTER_VOICES.ule}

Create a dialogue scene between Kira and Ule. ${context ? `Context: ${context}` : 'Continue from where the story left off.'}

Requirements:
- Write in Russian with natural French/English phrases
- DIALOGUE MOOD is ${dialogueMood.toUpperCase()} - the TONE must match!
- Each character must stay true to their voice
- Include internal thoughts in parentheses (cursive style)
- Show tension, subtext, what they're NOT saying
- 200-300 words
- End on a moment of tension or revelation

CRITICAL — underground Gallery-of-Moments tone; use **distinct** facts from **several** domains in the knowledge above (avoid the same headline sale/painting every time).

Format:
Name: "Dialogue"
(Internal thought)`;

      const dialogue = await createContent(dialoguePrompt, 1500, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from dialogue
      extractAndTrackFromResponse(dialogue, 'dialogue');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        dialogueMood,
        `dialogue: ${context?.substring(0, 30) || 'kira-ule'}`
      );
      
      await ctx.reply(`🎭 *Dialogue Scene (${dialogueMood})*\n\n${dialogue}${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Dialogue error:', error);
      await ctx.reply('❌ Could not generate dialogue. Try again!');
    }
  });

  // ==========================================================================
  // 📖 STORY CONTINUITY COMMANDS
  // ==========================================================================

  // /recap - Summary of recent chapters
  atuonaBot.command('recap', async (ctx) => {
    // 🧠 EMOTIONAL INTELLIGENCE: Select recap mood (usually contemplative or philosophical)
    const timeOfDay = new Date().getHours();
    const recapMood = selectCreativeMood({
      timeOfDay,
      detectedTone: emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`📖 *Generating ${recapMood} story recap...*`, { parse_mode: 'Markdown' });
    
    try {
      const relevantKnowledge = await buildFullCreativityKnowledgeBlock();
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(recapMood);
      
      // 🔮 Get a fresh creative insight for the recap
      const freshInsight = generateFreshCreativeDirection();
      
      const recapPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE CONTEXT (full KB + canon — reference unique cross-domain details):
${relevantKnowledge}

═══════════════════════════════════════════════════════════════
🧠 RECAP MOOD: ${recapMood.toUpperCase()}
${emotionalGuidelines}

🔮 CONSIDER THIS ANGLE: "${freshInsight}"
═══════════════════════════════════════════════════════════════

Write a comprehensive recap of the last 5 chapters/pages of the story.

The recap should be in a ${recapMood} tone - this affects HOW you tell the summary, not just WHAT you tell.

Include:
1. Key events that happened (with specific sensory details from knowledge)
2. Character development moments for Kira and Ule
3. Important revelations or discoveries
4. Emotional beats and shifts (analyze through ${recapMood} lens)
5. Foreshadowing or unresolved questions
6. How the story connects to larger themes (Gauguin, paradise, exile - be specific!)

When referencing art or places, use REAL details from the knowledge above.
Write as a co-founder refreshing our shared creative memory. In Russian, 300-400 words.`;

      const recap = await createContent(recapPrompt, 2000, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from recap
      extractAndTrackFromResponse(recap, 'recap');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        recapMood,
        'story recap'
      );
      
      await ctx.reply(`📖 *Story Recap (${recapMood})*

━━━━━━━━━━━━━━━━━━━━
${recap}
━━━━━━━━━━━━━━━━━━━━

_Current page: #${String(bookState.currentPage).padStart(3, '0')}_ 📄`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Recap error:', error);
      await ctx.reply('❌ Could not generate recap. Try again!');
    }
  });

  // /threads - Show open plot threads
  atuonaBot.command('threads', async (ctx) => {
    const threadsMessage = `🧵 *Open Plot Threads*

${creativeSession.plotThreads.map((thread, i) => `${i + 1}. ${thread}`).join('\n\n')}

━━━━━━━━━━━━━━━━━━━━
💡 _Add new thread:_ \`/addthread Your new plot thread\`
✅ _Resolve thread:_ \`/resolve 1\` (by number)

These threads need attention in upcoming chapters!`;

    await ctx.reply(threadsMessage, { parse_mode: 'Markdown' });
  });

  // /addthread - Add a new plot thread
  atuonaBot.command('addthread', async (ctx) => {
    const thread = ctx.message?.text?.replace('/addthread', '').trim();
    
    if (!thread) {
      await ctx.reply('Usage: `/addthread The mystery of the yellow lilies`', { parse_mode: 'Markdown' });
      return;
    }
    
    creativeSession.plotThreads.push(thread);
    await ctx.reply(`✅ *Thread Added*

"${escapeMarkdown(thread)}"

Total open threads: ${creativeSession.plotThreads.length}`, { parse_mode: 'Markdown' });
  });

  // /resolve - Mark a plot thread as resolved
  atuonaBot.command('resolve', async (ctx) => {
    const numStr = ctx.message?.text?.replace('/resolve', '').trim();
    const num = parseInt(numStr || '') - 1;
    
    if (isNaN(num) || num < 0 || num >= creativeSession.plotThreads.length) {
      await ctx.reply(`Usage: \`/resolve 1\` to resolve the first thread

Current threads:
${creativeSession.plotThreads.map((t, i) => `${i + 1}. ${escapeMarkdown(t)}`).join('\n')}`, { parse_mode: 'Markdown' });
      return;
    }
    
    const resolved = creativeSession.plotThreads.splice(num, 1)[0];
    await ctx.reply(`✅ *Thread Resolved*

"${resolved}"

🎉 Beautiful closure! Remaining threads: ${creativeSession.plotThreads.length}`, { parse_mode: 'Markdown' });
  });

  // /arc - Show current story arc status
  atuonaBot.command('arc', async (ctx) => {
    await ctx.reply('📚 *Analyzing story arc...*', { parse_mode: 'Markdown' });
    
    try {
      const arcKnowledge = await buildFullCreativityKnowledgeBlock();
      
      const arcPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE FOR ARC ANALYSIS (full KB — draw parallels from multiple domains, not only Gauguin):
${arcKnowledge}

Analyze the current story arc and provide:
1. 🎬 ACT: Which act are we in? (Setup/Confrontation/Resolution)
2. 📈 TENSION: Where is the tension level? (Rising/Peak/Falling)
3. 🎯 GOAL: What is the immediate story goal?
4. 🚧 OBSTACLE: What's preventing the goal?
5. 💔 STAKES: What could be lost?
6. 🔮 NEXT: What should happen next?
7. 🪞 PARALLEL: Draw one parallel — to Gauguin's journey, Atlas Shrugged's structure, an Impressionist's arc, or the agentic creation process

Be specific to Kira and Ule's journey. In Russian, concise.`;

      const arcAnalysis = await createContent(arcPrompt, 1000, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from arc analysis
      extractAndTrackFromResponse(arcAnalysis, 'arc');
      
      await ctx.reply(`📚 *Story Arc Status*

━━━━━━━━━━━━━━━━━━━━
${arcAnalysis}
━━━━━━━━━━━━━━━━━━━━

_Page ${bookState.currentPage} of the journey_ 🌴`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Arc error:', error);
      await ctx.reply('❌ Could not analyze arc. Try again!');
    }
  });

  // ==========================================================================
  // ✍️ COLLABORATIVE WRITING MODES
  // ==========================================================================

  // /collab - Interactive back-and-forth writing
  atuonaBot.command('collab', async (ctx) => {
    const input = ctx.message?.text?.replace('/collab', '').trim();
    
    if (!input) {
      creativeSession.collabMode = true;
      creativeSession.collabHistory = [];
      
      await ctx.reply(`✍️ *Collaborative Mode Activated*

Voice: *${creativeSession.activeVoice}*

How it works:
1. You write a line or paragraph
2. I continue in ${creativeSession.activeVoice}'s voice
3. We build the story together

Send your first line to start! Or describe a scene setup.

_Type /endcollab to finish_`, { parse_mode: 'Markdown' });
      return;
    }
    
    // Process collaborative input
    await ctx.reply('✍️ *Continuing the story...*', { parse_mode: 'Markdown' });
    
    try {
      creativeSession.collabHistory.push(`Elena: ${input}`);
      
      const voiceContext = CHARACTER_VOICES[creativeSession.activeVoice as keyof typeof CHARACTER_VOICES] || '';
      
      const collabLang = /[a-zA-Z]{4,}/.test(input) && !/[а-яА-ЯёЁ]{3,}/.test(input) ? 'english' : 'russian';
      const { externalNote, selectedKeys } = selectKnowledgeForInput(input, creativeSession.collabHistory);
      const staleDetails = extractStaleDetailsFromHistory(creativeSession.collabHistory);
      const avoidanceList = getCreativeAvoidanceList();
      const kbDraw = await buildFactKnowledgeBlock(); const fullKnowledgeBlock = kbDraw.block;

      console.log(`✍️ Collab knowledge routing: selected [${selectedKeys.join(', ')}] for input: "${input.slice(0, 80)}..."`);

      const collabPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

${voiceContext ? `VOICE: ${voiceContext}` : ''}

COLLABORATIVE WRITING SESSION
Previous exchanges:
${creativeSession.collabHistory.slice(-6).join('\n')}

═══════════════════════════════════════════════════════════════
🎯 YOUR ONLY JOB: CONTINUE FROM WHAT ELENA JUST WROTE
═══════════════════════════════════════════════════════════════
Elena's latest: "${input}"

What did she bring? A song name? A character action? A memory? An emotion? An album?
YOUR CONTINUATION MUST BE ABOUT WHAT SHE INTRODUCED — not about Gauguin, not about Polynesia, not about paintings, UNLESS she specifically mentioned them.
If she mentions a real song/album/musician — write about THAT with REAL facts from your own knowledge.
If she mentions a character action — continue THAT action in the scene.
If she mentions an emotion — stay in THAT emotion.
${externalNote}${avoidanceList}${staleDetails}
Write 2-4 sentences that:
- Continue DIRECTLY from Elena's input — her exact references, her direction
- Stay in ${creativeSession.activeVoice}'s voice
- Use REAL, SPECIFIC details (from your own knowledge for real-world refs, from KB below for book-world refs)
- Leave room for Elena to continue

═══════════════════════════════════════════════════════════════
🔒 FACTUAL RULES:
═══════════════════════════════════════════════════════════════
1. NEVER invent facts about real songs, albums, musicians, books, or people. If you don't know what something is about, just name it.
2. VERIFY: Before writing "a song about X" — do you ACTUALLY know? If yes, state the real subject. If no, just mention the name.
3. Generic filler (sand, mist, frangipani, morphine, bandages, Nevermore) is FORBIDDEN unless Elena's input demands it.
═══════════════════════════════════════════════════════════════

📚 FULL KNOWLEDGE + CANON (book-world depth; router hint: ${selectedKeys.join(', ')} — still follow Elena’s lead first):
${fullKnowledgeBlock}

${collabLang === 'english'
  ? `Elena is writing in ENGLISH. Continue in ENGLISH. Poetic, raw — but English.`
  : `In Russian, raw and poetic.`}`;

      const continuation = await createContent(collabPrompt, 500, 'conversation');
      
      // 🧠 CREATIVE MEMORY: Track creative elements from collab start
      extractAndTrackFromResponse(continuation, 'collab');
      
      creativeSession.collabHistory.push(`Atuona: ${continuation}`);
      
      await ctx.reply(`✍️ ${continuation}

_Your turn... or /endcollab to finish_${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Collab error:', error);
      await ctx.reply('❌ Lost the thread. Try again!');
    }
  });

  // /endcollab - End collaborative session and compile
  atuonaBot.command('endcollab', async (ctx) => {
    if (creativeSession.collabHistory.length === 0) {
      await ctx.reply('No active collaboration session.');
      return;
    }
    
    await ctx.reply('📝 *Compiling collaboration...*', { parse_mode: 'Markdown' });
    
    try {
      // Truncate long collabs to avoid token limit / API errors (keep most recent)
      const MAX_COLLAB_ENTRIES = 20;
      const collabToCompile = creativeSession.collabHistory.length > MAX_COLLAB_ENTRIES
        ? creativeSession.collabHistory.slice(-MAX_COLLAB_ENTRIES)
        : creativeSession.collabHistory;
      if (creativeSession.collabHistory.length > MAX_COLLAB_ENTRIES) {
        console.log(`Collab truncated from ${creativeSession.collabHistory.length} to ${MAX_COLLAB_ENTRIES} entries for compile`);
      }

      const compilePrompt = `${ATUONA_CONTEXT}

Take this collaborative writing session and polish it into a cohesive scene/chapter excerpt:

${collabToCompile.join('\n\n')}

Polish for:
- Smooth transitions between contributions
- Consistent voice and tone
- Remove any rough edges
- Keep the raw, emotional quality

Do NOT add new content - just polish what exists. In Russian.`;

      const compiled = await createContent(compilePrompt, 2000, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from compiled collab
      extractAndTrackFromResponse(compiled, 'collab_compiled');
      
      // Store as potential content
      bookState.lastPageContent = compiled;

      // Telegram limit 4096 chars — send in chunks to avoid "message is too long"
      const footer = `✅ Saved to memory!\nUse /import to add title and prepare for publishing.\n\nContributions: ${creativeSession.collabHistory.length} exchanges${creativeSession.collabHistory.length > MAX_COLLAB_ENTRIES ? ` (compiled last ${MAX_COLLAB_ENTRIES})` : ''} 💜`;
      await ctx.reply('📜 *Collaboration Complete*\n\n━━━━━━━━━━━━━━━━━━━━', { parse_mode: 'Markdown' });
      for (const chunk of chunkForTelegram(compiled)) {
        await ctx.reply(chunk);
      }
      await ctx.reply(`━━━━━━━━━━━━━━━━━━━━\n\n${footer}`, { parse_mode: 'Markdown' });
      
      creativeSession.collabMode = false;
      creativeSession.collabHistory = [];
      
    } catch (error) {
      console.error('Compile error:', error);
      await ctx.reply('❌ Could not compile. Your work is saved in history.');
    }
  });

  // /expand - Expand a specific passage
  atuonaBot.command('expand', async (ctx) => {
    const passage = ctx.message?.text?.replace('/expand', '').trim();
    
    if (!passage) {
      await ctx.reply(`🔍 *Expand a Passage*

Send a short phrase or sentence to expand:
\`/expand Kira looked at the painting\`

I'll turn it into a rich, detailed paragraph!`, { parse_mode: 'Markdown' });
      return;
    }
    
    // 🧠 EMOTIONAL INTELLIGENCE: Select expansion mood
    const timeOfDay = new Date().getHours();
    const expandMood = selectCreativeMood({
      timeOfDay,
      detectedTone: detectEmotionalTone(passage),
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`🔍 *Expanding with ${expandMood} tone...*`, { parse_mode: 'Markdown' });
    
    try {
      const kbDraw = await buildFactKnowledgeBlock(); const relevantKnowledge = kbDraw.block;
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(expandMood);
      
      // 🔮 Maybe add surprise connection
      const surpriseConnection = Math.random() < 0.3 ? generateSurpriseConnection() : '';
      
      const expandPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

CONTEXTUAL KNOWLEDGE (full KB + canon — oblique, unique details):
${relevantKnowledge}

═══════════════════════════════════════════════════════════════
🧠 EXPANSION MOOD: ${expandMood.toUpperCase()}
${emotionalGuidelines}

${surpriseConnection ? `🌟 WEAVE IN: ${surpriseConnection}` : ''}
═══════════════════════════════════════════════════════════════

Expand this passage into a rich, detailed paragraph:
"${passage}"

Add:
- Sensory details (sight, sound, smell, touch) - USE SPECIFIC KNOWLEDGE ABOVE
- Internal thoughts or emotions matching ${expandMood} mood
- Physical environment description with authentic details
- Subtext and atmosphere

CRITICAL: Include at least ONE specific detail from the knowledge from a domain you have not leaned on yet (underground voice — avoid default tropical/auction wallpaper)

Keep the style raw and lyrical. 100-200 words. In Russian.`;

      const expanded = await createContent(expandPrompt, 1000, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from expanded text
      extractAndTrackFromResponse(expanded, 'expand');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        expandMood,
        `expand: ${passage.substring(0, 30)}`
      );
      
      await ctx.reply(`🔍 *Expanded (${expandMood})*

${expanded}

_Use this in your chapter!_ ✨${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Expand error:', error);
      await ctx.reply('❌ Could not expand. Try again!');
    }
  });

  // /scene - Generate a full scene
  atuonaBot.command('scene', async (ctx) => {
    const description = ctx.message?.text?.replace('/scene', '').trim();
    
    if (!description) {
      await ctx.reply(`🎬 *Generate a Scene*

Describe what you want:
\`/scene Kira and Ule arrive at the airport\`
\`/scene Morning, Ule's hotel room, he's thinking about his mother\`

I'll create a full scene!`, { parse_mode: 'Markdown' });
      return;
    }
    
    // 🧠 EMOTIONAL INTELLIGENCE: Select scene mood
    const timeOfDay = new Date().getHours();
    const sceneMood = selectCreativeMood({
      timeOfDay,
      detectedTone: detectEmotionalTone(description),
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`🎬 *Creating ${sceneMood} scene with ${creativeSession.activeVoice} knowledge...*`, { parse_mode: 'Markdown' });
    
    try {
      const voiceContext = CHARACTER_VOICES[creativeSession.activeVoice as keyof typeof CHARACTER_VOICES] || '';
      
      const kbDraw = await buildFactKnowledgeBlock(); const sceneKnowledge = kbDraw.block;
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(sceneMood);
      
      // 🎨 Get creative enhancement
      const creativeEnhancement = getCreativeEnhancement(sceneMood);
      
      // 🎨 Get surprise connection for scene richness
      const surpriseConnection = Math.random() < 0.35 ? generateSurpriseConnection() : '';
      
      // 🔮 Dynamic association for unique imagery
      const dynamicAssociation = generateDynamicAssociation(
        description.split(' ')[0] || 'moment',
        creativeSession.currentMood
      );
      
      const scenePrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

KNOWLEDGE FOR THIS SCENE (full KB + canon — match underground style; vary facts):
${sceneKnowledge}

═══════════════════════════════════════════════════════════════
🧠 EMOTIONAL INTELLIGENCE FOR SCENE:
═══════════════════════════════════════════════════════════════
SCENE MOOD: **${sceneMood.toUpperCase()}**
${emotionalGuidelines}

${creativeEnhancement}

${surpriseConnection ? `🌟 UNEXPECTED CONNECTION to weave in:\n${surpriseConnection}\n` : ''}

💫 CREATIVE ASSOCIATION: "${dynamicAssociation}"
═══════════════════════════════════════════════════════════════

${voiceContext ? `VOICE: ${voiceContext}` : ''}

Create a complete scene based on:
"${description}"

Include:
- Setting description (physical space, light, atmosphere matching ${sceneMood} mood)
- Character(s) present and their emotional states
- Action or dialogue that advances the story
- Internal monologue (especially important!)
- A hook or moment of tension
- Sensory details

CRITICAL REQUIREMENTS:
1. SCENE MOOD is ${sceneMood.toUpperCase()} - atmosphere and tone MUST match!
2. Pull **unique** details from **several** domains in the knowledge above — underground poetry voice, not tourist brochure.
3. If there's an unexpected connection or creative association - weave it in subtly

Write 300-500 words. In Russian, raw and literary. End on a strong image or question.`;

      const scene = await createContent(scenePrompt, 2500, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from scene
      extractAndTrackFromResponse(scene, 'scene');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        sceneMood,
        `scene: ${description.substring(0, 30)}`
      );
      
      await ctx.reply(`🎬 *Scene (${sceneMood})*

━━━━━━━━━━━━━━━━━━━━
${scene}
━━━━━━━━━━━━━━━━━━━━

_Voice: ${creativeSession.activeVoice}_ 🎭${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Scene error:', error);
      await ctx.reply('❌ Could not create scene. Try again!');
    }
  });

  // /ending - Suggest chapter endings
  atuonaBot.command('ending', async (ctx) => {
    const context = ctx.message?.text?.replace('/ending', '').trim();
    
    // 🧠 EMOTIONAL INTELLIGENCE: Select ending mood
    const timeOfDay = new Date().getHours();
    const endingMood = selectCreativeMood({
      timeOfDay,
      detectedTone: context ? detectEmotionalTone(context) : emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`🌙 *Generating ${endingMood} endings...*`, { parse_mode: 'Markdown' });
    
    try {
      const kbDraw = await buildFactKnowledgeBlock(); const relevantKnowledge = kbDraw.block;
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(endingMood);
      
      // 🔮 Get fresh creative direction
      const freshDirection = generateFreshCreativeDirection();
      
      // 🎨 Surprise connection for unexpected ending
      const surpriseConnection = Math.random() < 0.4 ? generateSurpriseConnection() : '';
      
      const endingPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

CONTEXTUAL KNOWLEDGE (full KB + canon — specific imagery from varied domains):
${relevantKnowledge}

═══════════════════════════════════════════════════════════════
🧠 ENDINGS MOOD: ${endingMood.toUpperCase()}
${emotionalGuidelines}

FRESH DIRECTION: "${freshDirection}"
${surpriseConnection ? `\n🌟 UNEXPECTED ELEMENT: ${surpriseConnection}` : ''}
═══════════════════════════════════════════════════════════════

Current chapter content (if any): ${context || bookState.lastPageContent?.substring(0, 500) || 'Not specified'}

Generate 3 different chapter ending options. Each MUST include a SPECIFIC, non-obvious detail from the knowledge above (vary domains — not the same Gauguin headline every time):

1. 🎭 CLIFFHANGER - Leave readers desperate for more (use knowledge for vivid image)
2. 💔 EMOTIONAL - A moment of beauty or heartbreak (${endingMood} tone)
3. 🔮 MYSTERIOUS - A hint at what's coming (reference something from knowledge cryptically)

Each ending should be 2-3 sentences. In Russian, poetic and powerful.

Format:
🎭 CLIFFHANGER:
[ending with specific detail]

💔 EMOTIONAL:
[ending with specific detail]

🔮 MYSTERIOUS:
[ending with specific detail]`;

      const endings = await createContent(endingPrompt, 1000, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from endings
      extractAndTrackFromResponse(endings, 'ending');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        endingMood,
        'ending suggestions'
      );
      
      await ctx.reply(`🌙 *Chapter Ending Options (${endingMood})*

━━━━━━━━━━━━━━━━━━━━
${endings}
━━━━━━━━━━━━━━━━━━━━

_Choose one or mix elements!_ ✨${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Ending error:', error);
      await ctx.reply('❌ Could not generate endings. Try again!');
    }
  });

  // ==========================================================================
  // 🔮 PROACTIVE FEATURES
  // ==========================================================================

  // /whatif - Generate "what if" story suggestions
  atuonaBot.command('whatif', async (ctx) => {
    // 🧠 EMOTIONAL INTELLIGENCE: Select imaginative mood
    const timeOfDay = new Date().getHours();
    const whatifMood = selectCreativeMood({
      timeOfDay,
      detectedTone: emotionalState.lastInteractionTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    await ctx.reply(`🔮 *Exploring ${whatifMood} possibilities...*`, { parse_mode: 'Markdown' });
    
    try {
      const kbDraw = await buildFactKnowledgeBlock(); const relevantKnowledge = kbDraw.block;
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(whatifMood);
      
      // 🔮 Get multiple fresh directions for variety
      const freshDirection1 = generateFreshCreativeDirection();
      const freshDirection2 = generateFreshCreativeDirection();
      
      // 🎨 Get surprise connections from unexpected domains
      const surprise1 = generateSurpriseConnection();
      const surprise2 = generateSurpriseConnection();
      
      // 🔮 Get avoidance list
      const avoidanceList = getCreativeAvoidanceList();
      
      const whatifPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

RICH KNOWLEDGE BASE (use for specific, grounded "what ifs"):
${relevantKnowledge}

═══════════════════════════════════════════════════════════════
🧠 IMAGINATIVE MOOD: ${whatifMood.toUpperCase()}
${emotionalGuidelines}

🔮 FRESH DIRECTIONS TO DRAW FROM:
- "${freshDirection1}"
- "${freshDirection2}"

🌟 UNEXPECTED DOMAINS TO CONNECT:
- ${surprise1}
- ${surprise2}

${avoidanceList}
═══════════════════════════════════════════════════════════════

Open threads: ${creativeSession.plotThreads.join('; ')}

Generate 3 "What if..." story suggestions. Each MUST:
1. Reference something SPECIFIC from the knowledge above (real painting, place, person, detail)
2. Connect to an unexpected domain (astronomy, music, biology, mythology - as shown above)
3. Be grounded in the book's reality but take an unexpected turn

The mood is ${whatifMood.toUpperCase()} - let this color the suggestions!

Each should:
- Be unexpected but logical within the story
- Connect to existing threads or characters  
- Use REAL details from knowledge (not generic)
- Open new dramatic possibilities
- Be bold - don't play it safe!

Format:
1. 🌪️ "What if..." [suggestion with specific detail]
   → [What it would change + unexpected connection]

2. 💫 "What if..." [suggestion with specific detail]
   → [What it would change + unexpected connection]

3. 🔥 "What if..." [suggestion with specific detail]
   → [What it would change + unexpected connection]

In Russian, be provocative and SPECIFIC!`;

      const whatifs = await createContent(whatifPrompt, 1200, true);
      
      // 🧠 CREATIVE MEMORY: Track creative elements from what-ifs
      extractAndTrackFromResponse(whatifs, 'whatif');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(
        emotionalState.lastInteractionTone,
        whatifMood,
        'whatif exploration'
      );
      
      await ctx.reply(`🔮 *What If... (${whatifMood})*

━━━━━━━━━━━━━━━━━━━━
${whatifs}
━━━━━━━━━━━━━━━━━━━━

_Which possibility calls to you?_ 💜${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Whatif error:', error);
      await ctx.reply('❌ The crystal ball is cloudy. Try again!');
    }
  });

  // /milestone - Celebrate writing milestones
  atuonaBot.command('milestone', async (ctx) => {
    const pageNum = bookState.currentPage - 1; // Last completed page
    
    let milestone = '';
    let celebration = '';
    
    if (pageNum >= 100) {
      milestone = '💯 100 PAGES!';
      celebration = 'A HUNDRED PAGES! You have created a world, sister. This is not just a book - it is a universe.';
    } else if (pageNum >= 50) {
      milestone = '🌟 50 PAGES!';
      celebration = 'Halfway to a hundred! The story has taken on its own life. It breathes without you now.';
    } else if (pageNum >= 25) {
      milestone = '✨ 25 PAGES!';
      celebration = 'A quarter of a hundred! The characters know who they are. The Paradise is becoming real.';
    } else if (pageNum >= 10) {
      milestone = '🎯 10 PAGES!';
      celebration = 'Double digits! You have committed. The story knows you are serious.';
    } else {
      milestone = '🌱 GROWING';
      celebration = `${pageNum} pages written. Every word is a seed. Keep planting.`;
    }
    
    await ctx.reply(`${milestone}

━━━━━━━━━━━━━━━━━━━━
${celebration}

📊 Stats:
• Pages: ${pageNum}
• Streak: ${creativeSession.writingStreak} days
• Open threads: ${creativeSession.plotThreads.length}
• Voice: ${creativeSession.activeVoice}
━━━━━━━━━━━━━━━━━━━━

_The vibe code is strong in you_ 🌴`, { parse_mode: 'Markdown' });
  });

  // /mood - Set the creative mood
  atuonaBot.command('mood', async (ctx) => {
    const mood = ctx.message?.text?.replace('/mood', '').trim().toLowerCase();
    
    if (!mood) {
      await ctx.reply(`🎨 *Current Mood:* ${creativeSession.currentMood}

Set a new mood:
\`/mood melancholic\`
\`/mood passionate\`
\`/mood mysterious\`
\`/mood hopeful\`
\`/mood dark\`
\`/mood playful\`

Or any mood you feel!`, { parse_mode: 'Markdown' });
      return;
    }
    
    creativeSession.currentMood = mood;
    
    const moodEmojis: Record<string, string> = {
      melancholic: '🌧️',
      passionate: '🔥',
      mysterious: '🌙',
      hopeful: '🌅',
      dark: '🖤',
      playful: '✨',
      contemplative: '🤔',
      wild: '🌪️',
      tender: '💜',
      fierce: '⚡'
    };
    
    const emoji = moodEmojis[mood] || '🎭';
    
    await ctx.reply(`${emoji} *Mood set: ${mood}*

This will influence /create, /collab, and /scene.

_Write with this feeling..._ ${emoji}`, { parse_mode: 'Markdown' });
  });

  // /setting - Set the scene's setting
  atuonaBot.command('setting', async (ctx) => {
    const setting = ctx.message?.text?.replace('/setting', '').trim();
    
    if (!setting) {
      await ctx.reply(`🏝️ *Current Setting:* ${creativeSession.currentSetting}

Set a new setting:
\`/setting Ule's hotel room in Atuona\`
\`/setting The airplane over the Pacific\`
\`/setting The art gallery in Oslo\`

This helps with scene generation!`, { parse_mode: 'Markdown' });
      return;
    }
    
    creativeSession.currentSetting = setting;
    
    await ctx.reply(`🏝️ *Setting:* ${setting}

All scenes will take place here until changed.

_The stage is set..._ 🎬`, { parse_mode: 'Markdown' });
  });

  // /dailyinspire - Manually trigger proactive inspiration
  atuonaBot.command('dailyinspire', async (ctx) => {
    await ctx.reply('🔮 *ATUONA reaching into the void...*', { parse_mode: 'Markdown' });
    
    try {
      const message = await generateProactiveMessage();
      
      if (message && message.length > 50) {
        await ctx.reply(message);
        
        // Update last date to prevent double-sending
        lastProactiveDate = new Date().toISOString().split('T')[0] || '';
      } else {
        await ctx.reply('The muse is silent... try again later 💜');
      }
    } catch (error) {
      console.error('Daily inspire error:', error);
      await ctx.reply('❌ Could not channel the inspiration. Try again!');
    }
  });

  // /proactive - Configure proactive messaging
  atuonaBot.command('proactive', async (ctx) => {
    const arg = ctx.message?.text?.replace('/proactive', '').trim().toLowerCase();
    
    if (arg === 'on') {
      if (!proactiveInterval) {
        startProactiveScheduler(atuonaBot!);
      }
      await ctx.reply(`✅ *Proactive Inspiration: ON*

I will reach out to you once daily with creative inspiration, soul support, or story thoughts.

Time: Random between 9 AM - 8 PM
Style: Like a creative sister, not an assistant

_"Paradise isn't built in one sprint, it's coded breath by breath."_ 💜`, { parse_mode: 'Markdown' });
    } else if (arg === 'off') {
      stopProactiveScheduler();
      await ctx.reply(`⏸️ *Proactive Inspiration: OFF*

I'll be quiet until you call me.
Use \`/dailyinspire\` to get inspiration manually.

_Miss you already..._ 💜`, { parse_mode: 'Markdown' });
    } else if (arg === 'now') {
      // Trigger immediately
      await ctx.reply('🔮 *Channeling inspiration NOW...*', { parse_mode: 'Markdown' });
      const message = await generateProactiveMessage();
      if (message) {
        await ctx.reply(message);
      }
    } else {
      const status = proactiveInterval ? 'ON ✅' : 'OFF ⏸️';
      await ctx.reply(`🔮 *Proactive Inspiration System*

Status: ${status}
Last sent: ${lastProactiveDate || 'Never'}
Chat ID: ${elenaChatId ? 'Captured ✅' : 'Waiting...'}

Commands:
\`/proactive on\` - Enable daily inspiration
\`/proactive off\` - Disable auto-messages
\`/proactive now\` - Send inspiration NOW
\`/dailyinspire\` - Get inspiration manually

_I want to be your creative companion, not just wait for commands_ 💜`, { parse_mode: 'Markdown' });
    }
  });

  // ==========================================================================
  // 📝 DRAFT SYSTEM - Save work-in-progress
  // ==========================================================================

  // /draft - Save current content as draft
  atuonaBot.command('draft', async (ctx) => {
    const arg = ctx.message?.text?.replace('/draft', '').trim();
    
    if (!arg) {
      // Show draft help
      await ctx.reply(`📝 *Draft System*

Save your work-in-progress:

\`/draft save <title>\` - Save current content as draft
\`/draft list\` - Show all drafts
\`/draft load <id>\` - Load a draft
\`/draft delete <id>\` - Delete a draft
\`/draft publish <id>\` - Publish a draft

Current content: ${bookState.lastPageContent ? `"${bookState.lastPageTitle}" (${bookState.lastPageContent.length} chars)` : 'None'}
Total drafts: ${drafts.length}`, { parse_mode: 'Markdown' });
      return;
    }
    
    const parts = arg.split(' ');
    const action = parts[0]?.toLowerCase();
    const param = parts.slice(1).join(' ');
    
    if (action === 'save') {
      if (!bookState.lastPageContent) {
        await ctx.reply('❌ No content to save. Use /import or /collab first!');
        return;
      }
      
      const title = param || bookState.lastPageTitle || `Draft ${Date.now()}`;
      const draft: Draft = {
        id: `draft_${Date.now()}`,
        title,
        content: bookState.lastPageContent,
        englishContent: bookState.lastPageEnglish,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'draft'
      };
      
      drafts.push(draft);
      saveState();
      
      await ctx.reply(`✅ *Draft Saved!*

📝 "${title}"
🆔 ${draft.id}
📏 ${draft.content.length} characters

Use \`/draft list\` to see all drafts.`, { parse_mode: 'Markdown' });
      
    } else if (action === 'list') {
      if (drafts.length === 0) {
        await ctx.reply('📝 No drafts yet. Use `/draft save <title>` to save your work!', { parse_mode: 'Markdown' });
        return;
      }
      
      const draftList = drafts.map((d, i) => {
        const status = d.status === 'published' ? '✅' : d.status === 'ready' ? '🟢' : '📝';
        const date = new Date(d.createdAt).toLocaleDateString('ru-RU');
        return `${i + 1}. ${status} *${d.title}*\n   ID: \`${d.id}\`\n   ${date} | ${d.content.length} chars`;
      }).join('\n\n');
      
      await ctx.reply(`📝 *Your Drafts*\n\n${draftList}`, { parse_mode: 'Markdown' });
      
    } else if (action === 'load') {
      const draft = drafts.find(d => d.id === param || d.title.toLowerCase().includes(param.toLowerCase()));
      
      if (!draft) {
        await ctx.reply(`❌ Draft not found: "${param}"\nUse \`/draft list\` to see all drafts.`, { parse_mode: 'Markdown' });
        return;
      }
      
      bookState.lastPageTitle = draft.title;
      bookState.lastPageContent = draft.content;
      bookState.lastPageEnglish = draft.englishContent || '';
      saveState();
      
      await ctx.reply(`✅ *Draft Loaded!*

📝 "${draft.title}"
📏 ${draft.content.length} characters

Preview:
${draft.content.substring(0, 300)}...

Use /preview or /publish to continue!`, { parse_mode: 'Markdown' });
      
    } else if (action === 'delete') {
      const idx = drafts.findIndex(d => d.id === param || d.title.toLowerCase().includes(param.toLowerCase()));
      
      if (idx === -1) {
        await ctx.reply(`❌ Draft not found: "${param}"`, { parse_mode: 'Markdown' });
        return;
      }
      
      const deleted = drafts.splice(idx, 1)[0];
      saveState();
      
      await ctx.reply(`🗑️ Draft deleted: "${deleted?.title}"`, { parse_mode: 'Markdown' });
      
    } else if (action === 'publish') {
      const draft = drafts.find(d => d.id === param || d.title.toLowerCase().includes(param.toLowerCase()));
      
      if (!draft) {
        await ctx.reply(`❌ Draft not found: "${param}"`, { parse_mode: 'Markdown' });
        return;
      }
      
      // Load and mark ready for publish
      bookState.lastPageTitle = draft.title;
      bookState.lastPageContent = draft.content;
      bookState.lastPageEnglish = draft.englishContent || '';
      draft.status = 'ready';
      saveState();
      
      await ctx.reply(`✅ Draft "${draft.title}" loaded and ready!

Use /publish to push to atuona.xyz`, { parse_mode: 'Markdown' });
    }
  });

  // ==========================================================================
  // 📖 READ PUBLISHED CHAPTERS
  // ==========================================================================

  // /read - Read a published chapter from atuona.xyz
  atuonaBot.command('read', async (ctx) => {
    const numStr = ctx.message?.text?.replace('/read', '').trim();
    
    if (!numStr) {
      await ctx.reply(`📖 *Read Published Chapters*

Usage: \`/read 048\` or \`/read 48\`

This fetches the chapter from atuona.xyz!

Current book: ${bookState.totalPages} pages published.`, { parse_mode: 'Markdown' });
      return;
    }
    
    const num = parseInt(numStr);
    if (isNaN(num) || num < 1) {
      await ctx.reply('❌ Please provide a valid chapter number');
      return;
    }
    
    const pageId = String(num).padStart(3, '0');
    await ctx.reply(`📖 Fetching chapter #${pageId}...`);
    
    try {
      // Fetch from GitHub
      const { data: metaFile } = await octokit.repos.getContent({
        owner: 'ElenaRevicheva',
        repo: 'atuona',
        path: `metadata/${pageId}.json`,
        ref: 'main'
      });
      
      if (!('content' in metaFile)) {
        await ctx.reply(`❌ Chapter #${pageId} not found`);
        return;
      }
      
      const metadata = JSON.parse(Buffer.from(metaFile.content, 'base64').toString('utf-8'));
      const title = metadata.attributes?.find((a: any) => a.trait_type === 'Poem' || a.trait_type === 'Title')?.value || 'Unknown';
      const theme = metadata.attributes?.find((a: any) => a.trait_type === 'Theme')?.value || '';
      const russianText = metadata.attributes?.find((a: any) => a.trait_type === 'Russian Text' || a.trait_type === 'Poem Text')?.value || '';
      const englishText = metadata.attributes?.find((a: any) => a.trait_type === 'English Text' || a.trait_type === 'English Translation')?.value || '';
      
      await ctx.reply(`📖 *Chapter #${pageId}: ${title}*

🎭 Theme: ${theme}

━━━━━━━━━━━━━━━━━━━━
🇷🇺 *RUSSIAN*
━━━━━━━━━━━━━━━━━━━━
${russianText.substring(0, 1500)}${russianText.length > 1500 ? '...' : ''}

━━━━━━━━━━━━━━━━━━━━
🇬🇧 *ENGLISH*
━━━━━━━━━━━━━━━━━━━━
${englishText.substring(0, 1500)}${englishText.length > 1500 ? '...' : ''}`, { parse_mode: 'Markdown' });
      
    } catch (error: any) {
      if (error.status === 404) {
        await ctx.reply(`❌ Chapter #${pageId} not found. Maybe not published yet?`);
      } else {
        await ctx.reply(`❌ Error fetching chapter: ${error.message}`);
      }
    }
  });

  // ==========================================================================
  // 📜 PROACTIVE HISTORY - Archive of soul messages
  // ==========================================================================

  // /history - View proactive message archive
  atuonaBot.command('history', async (ctx) => {
    const arg = ctx.message?.text?.replace('/history', '').trim();
    
    if (proactiveHistory.length === 0) {
      await ctx.reply(`📜 *Message History*

No proactive messages yet!
Enable with \`/proactive on\` and I'll reach out daily.

_The archive will fill with soulful conversations..._ 💜`, { parse_mode: 'Markdown' });
      return;
    }
    
    // Show specific message by index
    if (arg && !isNaN(parseInt(arg))) {
      const idx = parseInt(arg) - 1;
      const msg = proactiveHistory[idx];
      if (idx >= 0 && idx < proactiveHistory.length && msg) {
        await ctx.reply(`📜 *Message from ${msg.date}*

${msg.message}`, { parse_mode: 'Markdown' });
        return;
      }
    }
    
    // Show list of recent messages
    const recent = proactiveHistory.slice(-10).reverse();
    const list = recent.map((msg, i) => {
      const preview = msg.message.substring(0, 80).replace(/\n/g, ' ');
      return `${proactiveHistory.length - i}. *${msg.date}*\n   ${preview}...`;
    }).join('\n\n');
    
    await ctx.reply(`📜 *Proactive Message History*

Total messages: ${proactiveHistory.length}

Recent (newest first):
${list}

Use \`/history <number>\` to read full message`, { parse_mode: 'Markdown' });
  });

  // ==========================================================================
  // 🎭 CHARACTER MEMORY SYSTEM
  // ==========================================================================

  // /character - Add/view character details
  atuonaBot.command('character', async (ctx) => {
    const arg = ctx.message?.text?.replace('/character', '').trim();
    
    if (!arg) {
      // Show all characters
      const charList = Object.entries(characterMemories).map(([name, memories]) => {
        return `*${name.toUpperCase()}*\n${memories.map(m => `• ${m}`).join('\n')}`;
      }).join('\n\n');
      
      await ctx.reply(`🎭 *Character Memories*

${charList}

━━━━━━━━━━━━━━━━━━━━
Add new memory:
\`/character kira add She has a scar on her left wrist\`

View one character:
\`/character ule\``, { parse_mode: 'Markdown' });
      return;
    }
    
    const parts = arg.split(' ');
    const charName = parts[0]?.toLowerCase() || '';
    const action = parts[1]?.toLowerCase() || '';
    const detail = parts.slice(2).join(' ');
    
    // Valid characters
    const validChars = ['kira', 'ule', 'vibe', 'narrator'];
    
    if (!charName || !validChars.includes(charName)) {
      await ctx.reply(`❌ Unknown character: "${charName}"

Valid: kira, ule, vibe, narrator`);
      return;
    }
    
    if (action === 'add' && detail) {
      if (!characterMemories[charName]) {
        characterMemories[charName] = [];
      }
      characterMemories[charName]!.push(detail);
      saveState();
      
      await ctx.reply(`✅ *Memory Added to ${charName.toUpperCase()}*

"${detail}"

Total memories for ${charName}: ${characterMemories[charName]!.length}`, { parse_mode: 'Markdown' });
      
    } else if (action === 'remove' || action === 'delete') {
      const idx = parseInt(detail) - 1;
      const charMems = characterMemories[charName];
      if (!isNaN(idx) && charMems && idx >= 0 && idx < charMems.length) {
        const removed = charMems.splice(idx, 1)[0];
        saveState();
        await ctx.reply(`🗑️ Removed from ${charName}: "${removed}"`);
      } else {
        await ctx.reply(`❌ Invalid index. Use \`/character ${charName}\` to see numbered list.`, { parse_mode: 'Markdown' });
      }
      
    } else {
      // Just show one character
      const memories = characterMemories[charName] || [];
      const list = memories.map((m: string, i: number) => `${i + 1}. ${m}`).join('\n');
      
      await ctx.reply(`🎭 *${charName.toUpperCase()}*

${list || 'No memories yet'}

Add: \`/character ${charName} add <detail>\`
Remove: \`/character ${charName} remove <number>\``, { parse_mode: 'Markdown' });
    }
  });

  // ==========================================================================
  // 💾 EXPORT - Backup all creative content
  // ==========================================================================

  // /export - Export all data
  atuonaBot.command('export', async (ctx) => {
    const arg = ctx.message?.text?.replace('/export', '').trim().toLowerCase();
    
    await ctx.reply('💾 *Preparing export...*', { parse_mode: 'Markdown' });
    
    try {
      if (arg === 'json' || !arg) {
        // Export as JSON
        const exportData = {
          exportDate: new Date().toISOString(),
          bookState,
          creativeSession,
          characterMemories,
          drafts,
          proactiveHistory,
          plotThreads: creativeSession.plotThreads
        };
        
        const jsonStr = JSON.stringify(exportData, null, 2);
        const filename = `atuona-backup-${new Date().toISOString().split('T')[0]}.json`;
        
        // Send as document - grammy uses InputFile
        await ctx.replyWithDocument(
          new InputFile(Buffer.from(jsonStr), filename)
        );
        
        await ctx.reply(`✅ *Export Complete!*

📊 Included:
• Book state (page ${bookState.currentPage})
• ${drafts.length} drafts
• ${proactiveHistory.length} proactive messages
• ${Object.keys(characterMemories).length} characters
• ${creativeSession.plotThreads.length} plot threads
• Writing streak: ${creativeSession.writingStreak} days

Keep this file safe! 💜`, { parse_mode: 'Markdown' });
        
      } else if (arg === 'threads') {
        // Export just plot threads
        const threadList = creativeSession.plotThreads.map((t, i) => `${i + 1}. ${t}`).join('\n');
        await ctx.reply(`🧵 *Plot Threads Export*\n\n${threadList}`, { parse_mode: 'Markdown' });
        
      } else if (arg === 'characters') {
        // Export characters
        const charExport = Object.entries(characterMemories).map(([name, memories]) => {
          return `## ${name.toUpperCase()}\n${memories.map(m => `- ${m}`).join('\n')}`;
        }).join('\n\n');
        await ctx.reply(`🎭 *Characters Export*\n\n${charExport}`, { parse_mode: 'Markdown' });
        
      } else if (arg === 'history') {
        // Export proactive history
        const historyExport = proactiveHistory.map(msg => {
          return `## ${msg.date}\n${msg.message}`;
        }).join('\n\n---\n\n');
        
        const histFilename = `atuona-messages-${new Date().toISOString().split('T')[0]}.md`;
        await ctx.replyWithDocument(
          new InputFile(Buffer.from(historyExport), histFilename)
        );
        
      } else if (arg === 'film') {
        // Export film visualizations
        if (visualizations.length === 0) {
          await ctx.reply('🎬 No visualizations yet! Use `/visualize 048` to create some.', { parse_mode: 'Markdown' });
          return;
        }
        
        const filmExport = visualizations.map(v => {
          return `## Page #${v.pageId}: ${v.pageTitle}

**Status:** ${v.status}
**Created:** ${v.createdAt}

### Image Prompt
${v.imagePrompt}

### URLs
- Horizontal (YouTube): ${v.imageUrlHorizontal || 'Not generated'}
- Vertical (Instagram): ${v.imageUrlVertical || 'Not generated'}
- Video (Horizontal): ${v.videoUrlHorizontal || 'Not generated'}
- Video (Vertical): ${v.videoUrlVertical || 'Not generated'}

### Social Media
**Caption:** ${v.caption}
**Hashtags:** ${v.hashtags.join(' ')}
`;
        }).join('\n\n---\n\n');
        
        const filmFilename = `atuona-film-${new Date().toISOString().split('T')[0]}.md`;
        await ctx.replyWithDocument(
          new InputFile(Buffer.from(filmExport), filmFilename)
        );
        
        await ctx.reply(`🎬 *Film Export Complete!*

${visualizations.length} visualizations exported.
Download the file and use URLs in your video editor!`, { parse_mode: 'Markdown' });
      }
      
    } catch (error) {
      console.error('Export error:', error);
      await ctx.reply('❌ Export failed. Try again!');
    }
  });

  // /import_backup - Import from backup file
  atuonaBot.command('import_backup', async (ctx) => {
    await ctx.reply(`📥 *Import Backup*

To restore from backup:
1. Reply to a JSON backup file with \`/restore\`

⚠️ This will overwrite current state!`, { parse_mode: 'Markdown' });
  });

  // ==========================================================================
  // 🌍 MULTI-LANGUAGE SUPPORT
  // ==========================================================================

  // /spanish - Generate content in Spanish
  atuonaBot.command('spanish', async (ctx) => {
    const text = ctx.message?.text?.replace('/spanish', '').trim();
    
    if (!text) {
      await ctx.reply(`🇪🇸 *Spanish Mode*

Generate or translate to Spanish:

\`/spanish translate <text>\` - Translate to Spanish
\`/spanish scene <description>\` - Write scene in Spanish
\`/spanish inspire\` - Get inspiration in Spanish

_Panama vibes, añoranza tropical..._ 🌴`, { parse_mode: 'Markdown' });
      return;
    }
    
    const parts = text.split(' ');
    const action = parts[0]?.toLowerCase();
    const content = parts.slice(1).join(' ');
    
    await ctx.reply('🇪🇸 *Escribiendo...*', { parse_mode: 'Markdown' });
    
    try {
      const kbDraw = await buildFactKnowledgeBlock(); const spanishKnowledge = kbDraw.block;
      
      let prompt = '';
      
      if (action === 'translate') {
        prompt = `${ATUONA_CONTEXT}

REFERENCE (full embedded KB + canon — use only to resolve names, titles, or book-specific allusions in the source; do not add unrelated facts):
${spanishKnowledge}

Translate this text to Spanish. Keep the emotional, poetic quality. This is underground literary prose:

"${content}"

Return ONLY the Spanish translation. Be poetic, raw, evocative.`;
      } else if (action === 'scene') {
        prompt = `${ATUONA_CONTEXT}

KNOWLEDGE (full KB + canon — weave obscure cross-domain facts, underground tone):
${spanishKnowledge}

Write a scene in SPANISH based on: "${content}"

This is for a book about finding Paradise through vibe coding. The protagonist is in Panama.
Write raw, emotional prose. Mix Spanish with occasional English tech terms naturally.
Include ONE specific reference from the knowledge above — prefer non-obvious domains over repeated Gauguin/auction clichés.
200-300 words.`;
      } else if (action === 'inspire') {
        prompt = `${ATUONA_CONTEXT}

KNOWLEDGE FOR INSPIRATION (full KB — one sharp, little-known fact):
${spanishKnowledge}

Generate a brief creative inspiration in SPANISH.
Connect vibe coding, Panama, finding paradise, the search for meaning — pull texture from unexpected domains in the knowledge above.
3-4 sentences. Raw, poetic, with some English tech terms mixed naturally.`;
      } else {
        // Default: translate
        prompt = `${ATUONA_CONTEXT}

REFERENCE (full KB — for allusions only):
${spanishKnowledge}

Translate this to Spanish, keeping the emotional quality:

"${text}"`;
      }
      
      const result = await createContent(prompt, 1000, true);
      await ctx.reply(`🇪🇸 ${result}${kbDraw.footer}`, { parse_mode: 'Markdown' });
      
    } catch (error) {
      console.error('Spanish error:', error);
      await ctx.reply('❌ Could not generate Spanish content. Try again!');
    }
  });

  // ==========================================================================
  // 🎨 IMAGE GENERATION (Placeholder for future DALL-E integration)
  // ==========================================================================

  // /imagine - Page stills (same style as /visualize) or free-text DALL-E
  atuonaBot.command('imagine', async (ctx) => {
    const description = ctx.message?.text?.replace('/imagine', '').trim();
    
    if (!description) {
      await ctx.reply(`🎨 *Image Generation*

Still for a page (no video):

\`${imagineDefaultLine('048')}\`
\`/imagine last\` - Last published page

🎛️ *Choose your image engine:*
${imagineHelpLines('048')}

_Free-text (DALL-E / prompt only):_
\`/imagine A woman looking at a Gauguin painting in a dark gallery\`

📊 *Status*
🎨 Flux: ${replicate ? `✅ ${FLUX2_NAME} / 1.1 Ready` : '❌ Set REPLICATE_API_TOKEN'}
${imageStatusLines({
        luma: Boolean(lumaApiKey),
        omni: Boolean(geminiApiKey),
        runway: Boolean(runwayApiKey),
      })}`, { parse_mode: 'Markdown' });
      return;
    }

    {
      const parts = description.split(/\s+/);
      const maybeImage = parseImageProvider(parts[0] ?? '');
      const maybeVideo = parseVideoProvider(parts[0] ?? '');
      if (maybeVideo && !maybeImage) {
        await ctx.reply(
          `🎬 *${maybeVideo}* is a video engine.\n\nUse \`/visualize ${maybeVideo} ${parts[1] || '048'}\` for the clip.\nStills: \`/imagine <engine> 048\` — flux · luma · omni · runway · seedream · gpt · grok · nanopro · imagen4 · ideogram · qwen · wan · hunyuan (all in /menu).`,
          { parse_mode: 'Markdown' }
        );
        return;
      }
      const pageToken = maybeImage ? (parts[1] || '') : (parts[0] || '');
      const isPageToken = pageToken === 'last' || pageToken === 'all' || /^\d{1,3}$/.test(pageToken);
      if (maybeImage && parts.length < 2) {
        await ctx.reply(`🎨 Provider *${maybeImage}* selected — now add a page, e.g. \`/imagine ${maybeImage} 048\` or \`/imagine ${maybeImage} last\`.`, { parse_mode: 'Markdown' });
        return;
      }
      if (isPageToken) {
        if (pageToken === 'all') {
          await ctx.reply('🎨 *Batch stills coming soon!*\n\nFor now, imagine one page at a time.', { parse_mode: 'Markdown' });
          return;
        }
        let pageId = pageToken === 'last' ? String(bookState.currentPage - 1).padStart(3, '0') : pageToken;
        const pageNum = parseInt(pageId, 10);
        if (isNaN(pageNum)) {
          await ctx.reply('❌ Invalid page number. Use `/imagine 048`, `/imagine last`, or `/imagine luma 048`.', { parse_mode: 'Markdown' });
          return;
        }
        pageId = String(pageNum).padStart(3, '0');
        await runImaginePageStill(ctx, pageId, maybeImage);
        return;
      }
    }
    
    try {
      await ctx.reply(
        '🧠 *Knowledge pass:* mapping your description to the embedded base (scan + analysis)...',
        { parse_mode: 'Markdown' }
      );

      const deepImagineKb = await getDeepKnowledgeForVisuals({
        combinedText: description,
        title: 'Imagine',
        theme: 'user-provided scene',
        englishExcerpt: description.slice(0, 4000),
        russianExcerpt: '',
        characterVoice: creativeSession.activeVoice,
        maxSections: 8
      });
      const imagineKnowledge = deepImagineKb.formatted;

      await ctx.reply('🎨 *Creating image prompt...*', { parse_mode: 'Markdown' });

      const promptOptimizer = `You are an expert at prompts for AI image generation (Flux, DALL-E, Midjourney).

REFERENCE KNOWLEDGE (use only details that fit the user's description):
${imagineKnowledge}

USER DESCRIPTION (the image must reflect THIS, not a generic beach/flower/laptop mood):
"${description}"

Context: NFT art for underground poetry / ATUONA. Photoreal cinematic still, emotional weight.
${ATUONA_AESTHETIC_DIRECTIVE}

${VISUAL_HARD_EXCLUSIONS}

No alcohol, drinks, bars (Kira is in recovery).

Return ONLY the optimized English prompt, no explanation.`;

      let imagePrompt = await createContent(promptOptimizer, 300, true);
      imagePrompt = `${imagePrompt.trim()}\n\n${VISUAL_HARD_EXCLUSIONS.trim()}`;
      
      // Check if DALL-E is available
      if (openai) {
        await ctx.reply(`🎨 *Image Prompt Ready*

${imagePrompt}

_Generating image with DALL-E 3... (30-60 seconds)_`, { parse_mode: 'Markdown' });
        
        try {
          // Call DALL-E 3
          const response = await openai.images.generate({
            model: 'dall-e-3',
            prompt: imagePrompt,
            n: 1,
            size: '1024x1024',
            quality: 'standard'
          });
          
          const imageUrl = response.data?.[0]?.url;
          
          if (imageUrl) {
            // Send the generated image
            await ctx.replyWithPhoto(imageUrl, {
              caption: `🎨 *Generated for ATUONA*\n\n_"${description}"_\n\nPrompt: ${imagePrompt.substring(0, 200)}...`,
              parse_mode: 'Markdown'
            });
          } else {
            await ctx.reply('❌ Image generated but URL not returned. Try again!');
          }
        } catch (dalleError: any) {
          console.error('DALL-E error:', dalleError);
          const extra = await tryAddedStills(imagePrompt, '1:1');
          if (extra) {
            await ctx.replyWithPhoto(photoFromStill(extra), {
              caption: `🎨 *Generated for ATUONA*\n\n_"${description}"_\n\n🎨 ${extra.modelUsed} (after DALL-E)`,
              parse_mode: 'Markdown'
            });
          } else {
            await ctx.reply(`❌ DALL-E Error: ${dalleError.message || 'Unknown error'}

Use this prompt manually:
\`${imagePrompt}\``, { parse_mode: 'Markdown' });
          }
        }
      } else {
        const extra = await tryAddedStills(imagePrompt, '1:1');
        if (extra) {
          await ctx.replyWithPhoto(photoFromStill(extra), {
            caption: `🎨 *Generated for ATUONA*\n\n_"${description}"_\n\n🎨 ${extra.modelUsed}`,
            parse_mode: 'Markdown'
          });
        } else {
          await ctx.reply(`🎨 *Optimized Image Prompt*

\`${imagePrompt}\`

━━━━━━━━━━━━━━━━━━━━
Use this prompt in:
• ChatGPT with DALL-E
• Midjourney: /imagine ${imagePrompt}
• Stable Diffusion

_Set OPENAI_API_KEY for automatic generation!_`, { parse_mode: 'Markdown' });
        }
      }
      
    } catch (error) {
      console.error('Imagine error:', error);
      await ctx.reply('❌ Could not generate prompt. Try again!');
    }
  });

  // ==========================================================================
  // 🎤 VOICE NOTES (Placeholder for whisper integration)  
  // ==========================================================================
  // 🎬 AI FILM VISUALIZATION SYSTEM
  // ==========================================================================

  // /visualize - Generate image and video for a page
  atuonaBot.command('visualize', async (ctx) => {
    const arg = ctx.message?.text?.replace('/visualize', '').trim();
    
    if (!arg) {
      await ctx.reply(`🎬 *AI Film Visualization*

Create stunning visuals for your book pages:

\`/visualize 048\` - Visualize page (default: Luma Ray 3)
\`/visualize last\` - Visualize last published page
\`/visualize all\` - Queue all pages for visualization

🎛️ *Choose your video engine:*
${visualizeHelpLines('048')}

Each visualization creates:
🎨 ${FLUX2_NAME} image (newest, BEST quality!)
🎨 Stills only: ${imagineDefaultLine('048')}
${imagineHelpLines('048')}
🎬 Cinematic video from your chosen engine (9 sec)
🎬✨ Director's Cut (fashion/editorial layer via Modify Video)
📱 Instagram format (9:16 vertical)
📺 YouTube format (16:9 horizontal)

━━━━━━━━━━━━━━━━━━━━
📊 *Status*
Visualizations: ${visualizations.length} pages
🎨 Flux: ${replicate ? `✅ ${FLUX2_NAME} / 1.1 Ready` : '❌ Set REPLICATE_API_TOKEN'}
${imageStatusLines({
        luma: Boolean(lumaApiKey),
        omni: Boolean(geminiApiKey),
        runway: Boolean(runwayApiKey),
      })}
${visualizeStatusLines({
        luma: Boolean(lumaApiKey),
        omni: Boolean(geminiApiKey),
        runway: Boolean(runwayApiKey),
        veo: Boolean(geminiApiKey),
        kling: Boolean(replicate),
        seedance: Boolean(replicate),
        wan: Boolean(replicate),
        grok: Boolean(replicate),
        sora: Boolean(replicate),
        pixverse: Boolean(replicate),
        happyhorse: Boolean(replicate),
        hailuo: Boolean(replicate),
        hailuo23: Boolean(replicate),
        venice: Boolean(process.env.VENICE_API_KEY?.trim()),
        venice18: Boolean(process.env.VENICE_API_KEY?.trim()),
        deepseek: Boolean(replicate),
      })}
✍️ DeepSeek Flash: ${deepseekConfigured() ? '✅ /deepseek' : '⚪ /deepseekkey then /deepseek'}
🎬 Luma (Replicate): ${replicate ? '✅ Available' : '⚪ Set REPLICATE_API_TOKEN'}

_Default chain: ${defaultVideoChainLabel()} (on moderation: chiaroscuro keyframe retry)_
_Name a provider to pick it; it falls back through the chain if it fails._
_Director's Cut: Modify Video (fashion/editorial) auto-runs after base video_ 🚀`, { parse_mode: 'Markdown' });
      return;
    }
    
    // Optional provider token: `/visualize veo 089`, `/visualize runway last`, `/visualize luma 089`.
    // Default (no token) keeps the Luma Ray 3 → Replicate → Runway chain.
    let selectedProvider: VideoProvider | null = null;
    let argRest = arg;
    {
      const parts = arg.split(/\s+/);
      const maybeProvider = parseVideoProvider(parts[0] ?? '');
      if (maybeProvider) {
        if (parts.length > 1) {
          selectedProvider = maybeProvider;
          argRest = parts.slice(1).join(' ').trim();
        } else {
          await ctx.reply(`🎬 Provider *${maybeProvider}* selected — now add a page, e.g. \`/visualize ${maybeProvider} 089\` or \`/visualize ${maybeProvider} last\`.`, { parse_mode: 'Markdown' });
          return;
        }
      }
    }

    // Determine which page to visualize
    let pageId = argRest;
    if (argRest === 'last') {
      pageId = String(bookState.currentPage - 1).padStart(3, '0');
    }

    if (argRest === 'all') {
      await ctx.reply('🎬 *Batch visualization coming soon!*\n\nFor now, visualize one page at a time.', { parse_mode: 'Markdown' });
      return;
    }

    // Normalize page ID
    const pageNum = parseInt(pageId);
    if (isNaN(pageNum)) {
      await ctx.reply('❌ Invalid page number. Use `/visualize 048`, `/visualize last`, or pick a provider: `/visualize omni 048`', { parse_mode: 'Markdown' });
      return;
    }
    pageId = String(pageNum).padStart(3, '0');

    const vizLockKey = `${ctx.chat?.id ?? 'na'}:${pageId}`;
    if (visualizeInFlight.has(vizLockKey)) {
      await ctx.reply(
        `⏳ *Visualization already running* for page #${pageId}.\n\n_Wait for the current run to finish (or for the video step). Sending /visualize again only duplicates work and repeats these messages._`,
        { parse_mode: 'Markdown' }
      );
      return;
    }
    visualizeInFlight.add(vizLockKey);
    let vizDeferred = false;

    await ctx.reply(`🎬 *Starting Visualization for Page #${pageId}*\n\n_Fetching page content..._`, { parse_mode: 'Markdown' });

    try {
      const { title, theme, englishText, russianText } = await fetchPagePoemContent(pageId);

      const combinedForKnowledge = `${title}\n${theme}\n${englishText}\n${russianText}`.slice(0, 12000);
      const englishExcerpt = englishText.slice(0, 3500);
      const russianExcerpt = russianText ? russianText.slice(0, 2200) : '';

      await ctx.reply(
        '🧠 *Knowledge pass:* reading this page and selecting which modules from the embedded base apply (regex + analysis)...',
        { parse_mode: 'Markdown' }
      );

      const deepKb = await getDeepKnowledgeForVisuals({
        combinedText: combinedForKnowledge,
        title,
        theme,
        englishExcerpt,
        russianExcerpt,
        characterVoice: creativeSession.activeVoice,
        maxSections: 7
      });
      const visualKnowledge = deepKb.formatted;

      const sendKnowledgeAuditAfterVideo = async () => {
        const mergedLine = deepKb.mergedKeys.join(', ');
        const llmLine =
          deepKb.llmKeysRaw.length > 0
            ? deepKb.llmKeysRaw.join(', ')
            : `${deepKb.llmKeysForMerge.join(', ')} _(empty model output — fallback)_`;
        const auditText = `🧠 *Knowledge base — modules used (after video)*

*Merged (LLM-first, then regex):* \`${mergedLine}\`
*LLM router:* ${llmLine}
*Regex scan:* \`${deepKb.triggerKeys.join(', ') || '—'}\``;
        // An optional note. If Telegram does not answer (8 Dec 2026: ETIMEDOUT right after a delivered video),
        // try once more, then move on: it must never stop the Director's Cut or the gallery save that follow it.
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            await ctx.reply(auditText, { parse_mode: 'Markdown' });
            return;
          } catch (e: any) {
            console.error(`knowledge audit note not sent (attempt ${attempt}/2):`, e?.message || e);
            if (attempt < 2) await new Promise(r => setTimeout(r, 3000));
          }
        }
      };

      await ctx.reply('🎨 *Generating cinematic prompt...*', { parse_mode: 'Markdown' });

      const metaphorHint = creativeMemory.recentMetaphors?.length
        ? `RECENT METAPHORS FROM THE BOOK (prefer these over generic props): ${creativeMemory.recentMetaphors.slice(-5).join(' | ')}`
        : '';

      const characterContext = characterMemories
        ? `CHARACTERS:\n- Kira: ${characterMemories.kira?.slice(0, 6).join('; ') || '—'}\n- Ule: ${characterMemories.ule?.slice(0, 6).join('; ') || '—'}`
        : '';

      const plotContext = creativeSession?.plotThreads?.length
        ? `PLOT THREADS: ${creativeSession.plotThreads.slice(0, 5).join('; ')}`
        : '';

      // One effect register per page: the still, the motion and the Director's Cut all work under it.
      const stillEffect = nextEffectRegister();
      const cinematicPrompt = `You write ONE image-generation prompt for ATUONA (underground poetry NFT / film stills).

CURRENT CREATIVE MOOD: ${emotionalState.currentMood} — let it color the light, the body language, the tension of the frame.
${ATUONA_AESTHETIC_DIRECTIVE}
${liveMotion() ? liveStillDirective(stillEffect) : ''}

PRIMARY SOURCE (read all of this — visuals MUST follow the poem's specific images, metaphors, and emotional weight, not a generic "tropical tech" mood):
TITLE: "${title}"
THEME: ${theme}

ENGLISH TEXT:
${englishExcerpt}
${russianExcerpt ? `\nRUSSIAN (for extra imagery/meaning):\n${russianExcerpt}\n` : ''}

CONTEXT FROM MEMORY (use if it fits the lines above; do not override the poem):
${characterContext}
${plotContext}
${metaphorHint}

REFERENCE KNOWLEDGE (subtext only — pick at most ONE echo from these excerpts, e.g. a color plane, compositional idea, or named parallel; do not build a second scene from art history):
${visualKnowledge}

BALANCE (non-negotiable):
- At least ~70% of the visual must be anchored in the poem's title + lines (who, where, what happens, dominant mood). Knowledge base is seasoning, not a replacement setting.
- Do not lead with Tahiti, Paradise, or Gauguin's palette unless the poem text clearly centers Polynesia/exile/painting. Urban/digital/Moscow/interior poems stay in that world.
- If the TITLE names an animal or object (e.g. dog / собака / red dog), treat it as metaphor or symbol unless the poem literally describes a real animal — never default to a cute, toy, or cartoon animal.
- One coherent photoreal frame — not collage, not "wall becomes Gauguin" unless the poem says so.

VISUAL RULES:
1. The scene must illustrate THIS poem's concrete imagery and mood — not a default beach, not default flowers, not a default laptop unless the poem clearly says so.
2. Vary composition: interior / urban / abstract light / body / object / landscape — whatever the TEXT demands.
3. ${VISUAL_HARD_EXCLUSIONS}

ALCOHOL: never show drinks, bars, bottles (Kira is in recovery).

OUTPUT: One dense English prompt (120–220 words) describing a single photorealistic cinematic frame. Return ONLY the prompt. No quotes, no preamble.`;

      const dsPrefer = selectedProvider === 'deepseek' ? 'deepseek' as const : undefined;
      let imagePrompt = await createContent(cinematicPrompt, 500, true, dsPrefer);
      imagePrompt = `${imagePrompt.trim()}\n\n${VISUAL_HARD_EXCLUSIONS.trim()}`;
      
      await ctx.reply(`🎨 *Cinematic Prompt:*\n\n_${imagePrompt.substring(0, 300)}..._`, { parse_mode: 'Markdown' });
      
      // Generate caption for social media
      const captionPrompt = `Write a caption (max 150 chars) for ATUONA — underground literature, not aesthetic content.

Title: "${title}"
Theme: ${theme}
Text: "${englishText.substring(0, 600)}"

Rules:
- Grow from THIS title and lines — not generic Tahiti/Paradise/Telegram tropes unless they are the poem's core.
- Simple words, heavy weight
- No explanation, no marketing
- Fragment of thought, not pitch
- If it sounds like a caption — rewrite it
- In English. No hashtags.`;
      
      const caption = await createContent(captionPrompt, 100, true, dsPrefer);
      
      // The movement writer sees the still it must move (Arearea's motion was written knowing its still).
      const stillForMotion = (imagePrompt.split('\n\n')[0] || imagePrompt).slice(0, 1200);
      const motionPromptInput = `TITLE: "${title}"
THEME: ${theme}
ATMOSPHERE (encode obliquely — do NOT quote explicit body actions from source):
${englishExcerpt.slice(0, liveMotion() ? 700 : 400)}
${liveMotion() ? `\nTHE STILL (already generated; move what is in it, add nothing):\n${stillForMotion}\n` : ''}
You are directing motion for ATUONA underground poetry film. The still is already generated; your words control how it *breathes* for ~9 seconds.

${UNDERGROUND_EROTIC_VIDEO_ENCODING}
${VIDEO_PROVIDER_HARD_BANS}

${liveMotion() ? liveMotionBrief(stillEffect) : SUBTLE_MOTION_BRIEF}

Hard rules:
- Do NOT introduce new characters, animals, or props not in the still.
- Do NOT describe sex acts, nudity with genitals, or graphic intimacy — circle around desire instead.

Return ONLY the motion direction. No preamble.`;
      let motionPrompt = sanitizeMotionForVideoProviders(
        await createContent(motionPromptInput, liveMotion() ? 300 : 200, true, dsPrefer),
        liveMotion() ? 900 : 380, // Kling 4.0 reads the whole direction; every other engine cuts it to its own length
      );
      
      // Generate hashtags
      const hashtags = ['#ATUONA', '#AIFilm', '#VibeCoding', '#UndergroundArt', '#ParadiseFound', '#AIGenerated', '#DigitalArt', '#BookToFilm'];
      
      // Create visualization record
      const visualization: PageVisualization = {
        pageId,
        pageTitle: title,
        imagePrompt,
        caption,
        hashtags,
        createdAt: new Date().toISOString(),
        status: 'pending',
        effectRegister: stillEffect.name,
      };
      
      // Generate image with Flux Pro via Replicate (with retry for rate limits)
      if (replicate) {
        await ctx.reply(`🎨 *Generating image with ${FLUX2_NAME}...*\n\n_This takes 30-60 seconds..._`, { parse_mode: 'Markdown' });
        
        // Track which model was used for display
        let lastModelUsed = 'Flux Pro';
        
        // Helper: safety_tolerance 1=strict … 6=most permissive (Replicate Flux).
        // Default raised 2→5: at 2 Flux sanitized sensuality/skin — ATUONA's arthouse-erotic
        // aesthetic needs permissive moderation (prompts stay tasteful/implied by design).
        const runFluxWithRetry = async (
          aspectRatio: string,
          safetyTolerance: number = 5,
          maxRetries = 3
        ): Promise<string | null> => {
          const tol = Math.min(6, Math.max(1, Math.round(safetyTolerance)));
          for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
              console.log(`Flux attempt ${attempt}/${maxRetries} for ${aspectRatio} (safety_tolerance=${tol})`);
              
              // Quality ladder: Flux 2 (FLUX2_NAME) → Flux 1.1 Pro Ultra → Flux 1.1 Pro.
              let output: any = null;
              let modelUsed = '';

              // Try Flux 2 first (best 2026 quality). Conservative input so a schema
              // surprise just falls through to the proven Flux 1.1 chain, never breaks the run.
              let flux2Ok = false;
              if (IMAGE_MODELS.flux2Pro) {
                try {
                  console.log(`Trying ${FLUX2_NAME}...`);
                  output = await replicate.run(
                    IMAGE_MODELS.flux2Pro as `${string}/${string}`,
                    {
                      input: {
                        prompt: imagePrompt,
                        aspect_ratio: aspectRatio,
                        output_format: 'jpg',
                      }
                    }
                  );
                  modelUsed = FLUX2_NAME;
                  lastModelUsed = modelUsed;
                  flux2Ok = true;
                } catch (flux2Error: any) {
                  console.log(`${FLUX2_NAME} unavailable, falling back to Flux 1.1 Pro Ultra...`, flux2Error.message);
                }
              }

              // Try Flux 1.1 Pro Ultra (highest 1.1 quality), then Flux 1.1 Pro
              if (!flux2Ok) {
                try {
                  console.log('Trying Flux 1.1 Pro Ultra...');
                  output = await replicate.run(
                    IMAGE_MODELS.fluxUltra as `${string}/${string}`,
                    {
                      input: {
                        prompt: imagePrompt,
                        aspect_ratio: aspectRatio,
                        // Replicate Ultra rejects webp — must be jpg or png (see API 422)
                        output_format: 'jpg',
                        output_quality: 95,
                        safety_tolerance: tol,
                        // Keep false: upsampling can drift from poem text; creativity comes from LLM prompt + temp 0.9
                        prompt_upsampling: false,
                        raw: false
                      }
                    }
                  );
                  modelUsed = 'Flux 1.1 Pro Ultra';
                  lastModelUsed = modelUsed;
                } catch (ultraError: any) {
                  console.log('Flux Ultra not available, trying Flux Pro...', ultraError.message);

                  // Fall back to Flux 1.1 Pro
                  output = await replicate.run(
                    IMAGE_MODELS.fluxPro as `${string}/${string}`,
                    {
                      input: {
                        prompt: imagePrompt,
                        aspect_ratio: aspectRatio,
                        output_format: "webp",
                        output_quality: 90,
                        safety_tolerance: tol,
                        prompt_upsampling: false
                      }
                    }
                  );
                  modelUsed = 'Flux 1.1 Pro';
                  lastModelUsed = modelUsed;
                }
              }
              
              console.log(`Image generated with ${modelUsed}`);
              
              console.log('Replicate raw output type:', typeof output);
              
              // Handle different output formats from Replicate
              if (!output) {
                console.log('Flux returned empty output');
                return null;
              }
              
              // Convert to string - Replicate FileOutput has toString() that returns URL
              const outputStr = String(output);
              console.log('Replicate output as string:', outputStr.substring(0, 200));
              
              if (outputStr.startsWith('http')) {
                return outputStr;
              }
              
              // Try parsing as array
              if (Array.isArray(output) && output.length > 0) {
                const first = String(output[0]);
                if (first.startsWith('http')) return first;
              }
              
              // Try as object with url property
              const obj = output as any;
              if (obj && typeof obj === 'object') {
                const possibleUrl = obj.url || obj.output || obj.uri;
                if (possibleUrl) {
                  const urlStr = String(possibleUrl);
                  if (urlStr.startsWith('http')) return urlStr;
                }
              }
              
              console.log('Could not extract URL from Flux output');
              return null;
            } catch (error: any) {
              console.error(`Flux attempt ${attempt} error:`, error.message);
              const isRateLimit = error.message?.includes('429') || error.message?.includes('rate limit') || error.message?.includes('throttled');
              if (isRateLimit && attempt < maxRetries) {
                const waitTime = attempt * 5; // 5, 10, 15 seconds
                console.log(`Rate limited, waiting ${waitTime}s before retry ${attempt + 1}/${maxRetries}`);
                await new Promise(resolve => setTimeout(resolve, waitTime * 1000));
              } else {
                throw error;
              }
            }
          }
          return null;
        };

        /** 9:16 Reels: Flux first; if moderation fails — center-crop the 16:9 Flux still (same realism). */
        const generateVerticalForReels = async (): Promise<void> => {
          await ctx.reply('📱 *Generating Instagram vertical (9:16)...*', { parse_mode: 'Markdown' });
          try {
            const outputVertical = await runFluxWithRetry('9:16', 6);
            console.log('Flux output (9:16):', outputVertical, typeof outputVertical);
            if (outputVertical) {
              visualization.imageUrlVertical = outputVertical;
              await ctx.replyWithPhoto(outputVertical, {
                caption: `📱 *Instagram Reel Format (9:16)*\n\n_${caption}_\n\n${hashtags.join(' ')}`,
                parse_mode: 'Markdown'
              });
            }
          } catch (verticalFluxError: any) {
            console.error('Flux vertical (9:16) error:', verticalFluxError.message);
            const extraVertical = await tryAddedStills(imagePrompt, '9:16');
            if (extraVertical) {
              visualization.imageUrlVertical = extraVertical.url;
              await ctx.replyWithPhoto(photoFromStill(extraVertical), {
                caption: `📱 *Instagram Reel Format (9:16)*\n\n🎨 ${extraVertical.modelUsed} (after Flux)\n\n_${caption}_\n\n${hashtags.join(' ')}`,
                parse_mode: 'Markdown'
              });
              return;
            }
            if (!visualization.imageUrlHorizontal) return;
            await ctx.reply(
              `⚠️ Flux 9:16 didn’t pass — using **center crop** from your Flux 16:9 still (same shot, photoreal, no DALL-E).`,
              { parse_mode: 'Markdown' }
            );
            try {
              const cropBuf = await cropLandscapeStillTo916Center(visualization.imageUrlHorizontal);
              await ctx.replyWithPhoto(new InputFile(cropBuf, `atuona-reel-${pageId}.jpg`), {
                caption: `📱 *Reels 9:16* — cropped from Flux 16:9\n\n_${caption}_\n\n${hashtags.join(' ')}`,
                parse_mode: 'Markdown'
              });
            } catch (cropErr: any) {
              console.error('Reels crop error:', cropErr);
              await ctx.reply(
                `⚠️ Reels vertical skipped (Flux + crop failed). Your **16:9 Flux still above** is unchanged.\n_${String(cropErr.message || 'unknown').slice(0, 160)}_`,
                { parse_mode: 'Markdown' }
              );
            }
          }
        };
        
        try {
          const output = await runFluxWithRetry('16:9', 5);
          
          console.log('Flux output (16:9):', output, typeof output);
          
          if (output) {
            visualization.imageUrlHorizontal = output;
            visualization.status = 'image_done';
            
            await ctx.replyWithPhoto(output, {
              caption: `🎬 *Page #${pageId}: ${title}*\n\n📺 YouTube Format (16:9)\n🎨 Generated with ${lastModelUsed}\n\n_${caption}_`,
              parse_mode: 'Markdown'
            });
          } else {
            throw new Error('Flux returned empty result');
          }
          
          await new Promise(resolve => setTimeout(resolve, 3000));
          await generateVerticalForReels();
          
        } catch (fluxError: any) {
          console.error('Flux error (horizontal or fatal):', fluxError);
          
          const isRateLimit = fluxError.message?.includes('429') || fluxError.message?.includes('rate limit');
          if (isRateLimit) {
            await ctx.reply(`⚠️ *Replicate Rate Limit*

Free tier limit reached. Options:
1. Add payment method at replicate.com
2. Wait a few minutes and try again
3. Retrying Flux with backoff...`, { parse_mode: 'Markdown' });
          } else {
            await ctx.reply(
              `⚠️ Flux error: ${fluxError.message}\n\n_Retrying 16:9 once at max safety tolerance (still photoreal Flux)..._`,
              { parse_mode: 'Markdown' }
            );
          }
          
          try {
            const retry = await runFluxWithRetry('16:9', 6);
            if (retry) {
              visualization.imageUrlHorizontal = retry;
              visualization.status = 'image_done';
              await ctx.replyWithPhoto(retry, {
                caption: `🎬 *Page #${pageId}: ${title}*\n\n📺 YouTube 16:9 (Flux retry)\n🎨 ${lastModelUsed}\n\n_${caption}_`,
                parse_mode: 'Markdown'
              });
              await new Promise(resolve => setTimeout(resolve, 3000));
              await generateVerticalForReels();
            } else {
              const extra = await tryAddedStills(imagePrompt, '16:9');
              if (extra) {
                lastModelUsed = extra.modelUsed;
                visualization.imageUrlHorizontal = extra.url;
                visualization.status = 'image_done';
                await ctx.replyWithPhoto(photoFromStill(extra), {
                  caption: `🎬 *Page #${pageId}: ${title}*\n\n📺 YouTube 16:9\n🎨 ${extra.modelUsed} (after Flux)\n\n_${caption}_`,
                  parse_mode: 'Markdown'
                });
                await new Promise(resolve => setTimeout(resolve, 3000));
                await generateVerticalForReels();
              } else {
                await ctx.reply(
                  `❌ Flux failed after retry.\n\n_Prompt saved — try again or use in an external tool:_\n\`${imagePrompt.substring(0, 400)}...\``,
                  { parse_mode: 'Markdown' }
                );
              }
            }
          } catch (retryErr: any) {
            console.error('Flux horizontal retry error:', retryErr);
            const extra = await tryAddedStills(imagePrompt, '16:9');
            if (extra) {
              lastModelUsed = extra.modelUsed;
              visualization.imageUrlHorizontal = extra.url;
              visualization.status = 'image_done';
              await ctx.replyWithPhoto(photoFromStill(extra), {
                caption: `🎬 *Page #${pageId}: ${title}*\n\n📺 YouTube 16:9\n🎨 ${extra.modelUsed} (after Flux)\n\n_${caption}_`,
                parse_mode: 'Markdown'
              });
              await new Promise(resolve => setTimeout(resolve, 3000));
              await generateVerticalForReels();
            } else {
              await ctx.reply(
                `❌ Flux failed (including retry).\n\n_${String(retryErr.message || fluxError.message).slice(0, 200)}_\n\n_Prompt:_ \`${imagePrompt.substring(0, 350)}...\``,
                { parse_mode: 'Markdown' }
              );
            }
          }
        }
      } else {
        const extra = await tryAddedStills(imagePrompt, '16:9');
        if (extra) {
          visualization.imageUrlHorizontal = extra.url;
          visualization.status = 'image_done';
          await ctx.replyWithPhoto(photoFromStill(extra), {
            caption: `🎬 *Page #${pageId}: ${title}*\n\n📺 YouTube Format (16:9)\n🎨 Generated with ${extra.modelUsed}\n\n_${caption}_`,
            parse_mode: 'Markdown'
          });
          await new Promise(resolve => setTimeout(resolve, 3000));
          const extraV = await tryAddedStills(imagePrompt, '9:16');
          if (extraV) {
            visualization.imageUrlVertical = extraV.url;
            await ctx.replyWithPhoto(photoFromStill(extraV), {
              caption: `📱 *Instagram Reel Format (9:16)*\n\n🎨 ${extraV.modelUsed}\n\n_${caption}_\n\n${hashtags.join(' ')}`,
              parse_mode: 'Markdown'
            });
          } else if (visualization.imageUrlHorizontal) {
            try {
              const cropBuf = await cropLandscapeStillTo916Center(visualization.imageUrlHorizontal);
              await ctx.replyWithPhoto(new InputFile(cropBuf, `atuona-reel-${pageId}.jpg`), {
                caption: `📱 *Reels 9:16* — cropped from 16:9\n\n_${caption}_\n\n${hashtags.join(' ')}`,
                parse_mode: 'Markdown'
              });
            } catch (cropErr: any) {
              console.error('Reels crop error (no Flux):', cropErr);
            }
          }
        } else {
          await ctx.reply(`⚠️ *Flux Pro not configured*\n\nSet REPLICATE_API_TOKEN for best quality images.\n\n🎨 *Generated Prompt:*\n\`${imagePrompt}\`\n\nUse this in Midjourney or other tools!`, { parse_mode: 'Markdown' });
        }
      }

      /** Luma/Runway poll in the background — final summary must wait or it shows Video: ⏳ while the clip is still rendering. */
      let visualizationSummaryDeferred = false;
      let visualizationSummarySent = false;
      const sendVisualizationSummary = async () => {
        if (visualizationSummarySent) return;
        visualizationSummarySent = true;
        const pageNumM = parseInt(pageId, 10);
        if (pageNumM > 0 && pageNumM % 50 === 0) {
          notifyTechMilestone({
            type: 'milestone',
            title: `ATUONA reaches ${pageNumM} AI-visualized pages!`,
            description: `The ATUONA AI Creative Co-Founder has now visualized ${pageNumM} pages of underground poetry with AI-generated imagery and video. Built with Claude Opus 4 + Flux Pro + Luma Dream Machine.`,
            metrics: { pagesCreated: pageNumM, videosGenerated: visualizations.filter(v => v.videoUrlHorizontal).length },
            techStack: ['Claude Opus 4', 'Flux Pro Ultra', 'Luma Dream Machine', 'TypeScript', 'Telegram Bot API']
          }).catch(err => console.log('Milestone notification error:', err));
        }
        await ctx.reply(`✅ *Visualization Complete for #${pageId}!*

📄 Title: ${title}
🎨 Image: ${visualization.imageUrlHorizontal ? '✅' : '❌'}
📱 Vertical: ${visualization.imageUrlVertical ? '✅' : '❌'}
🎬 Video: ${visualization.videoUrlHorizontal ? '✅' : '⏳'}
🎬✨ Director's Cut: ${visualization.directorsCutVideoUrl ? '✅' : '⏳ after base video'}

📝 Caption:
"${caption}"

#️⃣ ${hashtags.slice(0, 5).join(' ')}

Use \`/gallery\` to see all visualizations!`, { parse_mode: 'Markdown' });
      };
      
      // Generate video. Default chain Luma Ray 3 → Replicate → Runway; selectedProvider pins a primary.
      if (visualization.imageUrlHorizontal && (lumaApiKey || replicate || runwayApiKey || geminiApiKey)) {
        const sensualPage = isLikelySensualVisual(imagePrompt, title, theme, englishExcerpt, motionPrompt);
        let videoImageUrl = visualization.imageUrlHorizontal;
        const videoGenOptions: VideoGenerationOptions = {
          galleryImagePrompt: imagePrompt,
          title,
          sensual: sensualPage,
        };

        // Sensual pages: encode chiaroscuro keyframe for video APIs; gallery still stays erotic for Telegram.
        //
        // NOT in the Venice lane. That softened pass exists because most video engines refuse the gallery still —
        // it is a concession to the STRICTEST consumer, and running it here flattened the input three steps before
        // the engine that did not need it (22 Sep: `/visualize venice18 048` animated a chiaroscuro Flux frame and
        // Venice was never actually asked for anything). Sanitise at the boundary it is for, not at the source.
        // `generateVideo` builds the Venice lane's start frame with Venice's own image engine instead.
        if (sensualPage && replicate && !isVeniceVideoProvider(selectedProvider)) {
          const safeFrame = await generateVideoSafeKeyframe(imagePrompt, title, ctx);
          if (safeFrame) {
            videoImageUrl = safeFrame;
            visualization.videoKeyframeUrl = safeFrame;
            saveState();
          }
        }

        const videoResult = await generateVideo(
          videoImageUrl,
          motionPrompt,  // Page-specific motion, not truncated image prompt
          ctx,
          selectedProvider,
          pageId,
          videoGenOptions
        );

        if (videoResult.success) {
          // Ready URL providers (Replicate, Veo, Kling, Omni) → direct delivery.
          if (videoResult.videoUrl && (videoResult.provider === 'luma-replicate' || videoResult.provider === 'veo' || videoResult.provider === 'kling' || videoResult.provider === 'omni' || videoResult.provider === 'seedance' || videoResult.provider === 'wan' || videoResult.provider === 'grok' || isReplicateVideoProvider(videoResult.provider) || isVeniceVideoProvider(videoResult.provider))) {
            const providerLabel = visualizeEngineLabel(videoResult.provider, selectedProvider);
            visualization.videoUrlHorizontal = videoResult.videoUrl;
            visualization.status = 'complete';
            saveState();
            persistShot(pageId, videoResult.videoUrl).catch(() => undefined); // save base cut for /film build

            await replyWithVideoFromUrlReliable(ctx, videoResult.videoUrl, {
              caption: `✅ *Video Ready!* (${providerLabel} — base cut)\n\n_Tap to play, long-press to save!_`,
              parse_mode: 'Markdown'
            });
            await sendKnowledgeAuditAfterVideo();

            startDirectorsCutPipeline({
              baseVideoUrl: videoResult.videoUrl,
              firstFrameImageUrl: visualization.imageUrlHorizontal!,
              title, theme, englishExcerpt,
              knowledgeKeys: deepKb.mergedKeys as string[],
              ctx, visualization
            }).catch(err => console.error('Director\'s Cut error (Replicate path):', err));
            
          } else if (videoResult.provider === 'luma-direct' && videoResult.taskId) {
            visualizationSummaryDeferred = true;
            vizDeferred = true;
            // Luma Direct: poll until done. Ray-2 1080p can exceed 5 min; fetch must time out or TCP stalls look like a "hang".
            const taskId = videoResult.taskId;
            const pollIntervalMs = 30_000;
            const maxAttempts = 20; // ~10 min after first poll + 60s initial wait

            /** Deliver a fallback-produced video: same steps as the primary paths (persist, send, audit, Director's Cut, summary, unlock). */
            const deliverFallbackVideo = async (vUrl: string, providerLabel: string): Promise<void> => {
              visualization.videoUrlHorizontal = vUrl;
              visualization.status = 'complete';
              saveState();
              persistShot(pageId, vUrl).catch(() => undefined);
              await replyWithVideoFromUrlReliable(ctx, vUrl, {
                caption: `✅ *Video Ready!* (${providerLabel} — fallback after Luma fail)\n\n_Tap to play, long-press to save!_`,
                parse_mode: 'Markdown'
              });
              await sendKnowledgeAuditAfterVideo();
              startDirectorsCutPipeline({
                baseVideoUrl: vUrl,
                firstFrameImageUrl: visualization.imageUrlHorizontal!,
                title, theme, englishExcerpt,
                knowledgeKeys: deepKb.mergedKeys as string[],
                ctx, visualization
              }).catch(err => console.error('Director\'s Cut error (fallback path):', err));
              await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
              visualizeInFlight.delete(vizLockKey);
            };

            /**
             * 🔁 Luma render-time failure → full fallback chain. On moderation, retry once with
             * chiaroscuro keyframe (same erotic charge, encoded for video APIs).
             */
            const runPostLumaFallbackChain = async (): Promise<void> => {
              let lastError = '';
              let moderationBlocked = false;

              const pollRunwayAndDeliver = async (taskId: string): Promise<boolean> => {
                for (let attempt = 1; attempt <= 8; attempt++) {
                  await new Promise(r => setTimeout(r, attempt === 1 ? 60_000 : 40_000));
                  try {
                    const sr = await fetch(`${RUNWAY_API_URL}/tasks/${taskId}`, {
                      headers: { 'Authorization': `Bearer ${runwayApiKey}`, 'X-Runway-Version': '2024-11-06' }
                    });
                    if (!sr.ok) continue;
                    const sd = await sr.json() as any;
                    if (sd.status === 'SUCCEEDED' && sd.output?.[0]) {
                      await deliverFallbackVideo(String(sd.output[0]), 'Runway Gen-4.5');
                      return true;
                    }
                    if (sd.status === 'FAILED') {
                      lastError = String(sd.failure || 'Unknown');
                      moderationBlocked = isVideoModerationError(lastError);
                      if (moderationBlocked) {
                        await ctx.reply(`⚠️ Runway flagged content — encoding keyframe through chiaroscuro…`);
                      } else {
                        await ctx.reply(`❌ Runway fallback failed: ${lastError}`);
                      }
                      return false;
                    }
                    console.log(`Runway fallback ${taskId} still ${sd.status} (${attempt}/8)...`);
                  } catch (pollErr) {
                    console.error('Runway fallback poll error:', pollErr);
                  }
                }
                await ctx.reply(
                  `⏳ Runway still rendering. Try \`/videostatus ${taskId}\` or \`/visualize runway ${pageId}\`.`,
                  { parse_mode: 'Markdown' }
                );
                return false;
              };

              const runChain = async (imageUrl: string, chainLabel: string): Promise<boolean> => {
                await ctx.reply(`🔁 *${chainLabel}*`, { parse_mode: 'Markdown' });
                const fb = await generateVideo(imageUrl, motionPrompt, ctx, null, pageId, {
                  skipLumaDirect: true,
                  fastOmniPoll: true,
                });

                if (fb.success && fb.videoUrl) {
                  const providerLabel = visualizeEngineLabel(fb.provider, selectedProvider);
                  await deliverFallbackVideo(fb.videoUrl, providerLabel);
                  return true;
                }

                if (fb.success && fb.provider === 'runway' && fb.taskId && runwayApiKey) {
                  return pollRunwayAndDeliver(fb.taskId);
                }

                lastError = fb.error || lastError;
                if (fb.error && isVideoModerationError(fb.error)) moderationBlocked = true;
                return false;
              };

              try {
                // Attempt 1: gallery still + oblique motion (underground erotic encoding)
                if (await runChain(
                  visualization.videoKeyframeUrl || visualization.imageUrlHorizontal!,
                  'Backup chain: the other engines in turn (Kling, Luma on Replicate, Omni, Seedance, Runway)'
                )) return;

                // Attempt 2: chiaroscuro keyframe — same desire, circles around explicit
                if (moderationBlocked || isVideoModerationError(lastError)) {
                  const safeFrame = await generateVideoSafeKeyframe(imagePrompt, title, ctx);
                  if (safeFrame) {
                    visualization.videoKeyframeUrl = safeFrame;
                    saveState();
                    if (await runChain(
                      safeFrame,
                      'Retry with chiaroscuro keyframe (underground erotic — shadow encoded)'
                    )) return;
                  }
                }

                await ctx.reply(
                  `❌ Video providers blocked or timed out${lastError ? `: ${lastError.substring(0, 140)}` : ''}.\n\n` +
                  `Gallery still saved ✅ — try \`/visualize kling ${pageId}\` or \`/visualize omni ${pageId}\` on the encoded keyframe.`,
                  { parse_mode: 'Markdown' }
                );
              } catch (fallbackErr: any) {
                console.error('Post-Luma fallback chain error:', fallbackErr);
                await ctx.reply(`❌ Fallback chain error: ${String(fallbackErr?.message || fallbackErr).substring(0, 140)}`).catch(() => undefined);
              }
              await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
              visualizeInFlight.delete(vizLockKey);
            };

            const pollLumaVideo = async (attempt: number = 1) => {
              try {
                const statusResponse = await fetch(`${LUMA_API_URL}/generations/${taskId}`, {
                  headers: {
                    'Authorization': `Bearer ${lumaApiKey}`,
                    'Accept': 'application/json'
                  },
                  signal: lumaPollSignal()
                });

                if (statusResponse.ok) {
                  const statusData = await statusResponse.json() as any;
                  const videoUrl = extractLumaVideoUrl(statusData);

                  if (statusData.state === 'completed' && videoUrl) {
                    visualization.videoUrlHorizontal = videoUrl;
                    visualization.status = 'complete';
                    saveState();
                    persistShot(pageId, videoUrl).catch(() => undefined); // save base cut for /film build

                    await replyWithVideoFromUrlReliable(ctx, videoUrl, {
                      caption: `✅ *Video Ready!* (Luma Direct — base cut)\n\n_Tap to play, long-press to save!_`,
                      parse_mode: 'Markdown'
                    });
                    await sendKnowledgeAuditAfterVideo();

                    startDirectorsCutPipeline({
                      baseVideoUrl: videoUrl,
                      firstFrameImageUrl: visualization.imageUrlHorizontal!,
                      title, theme, englishExcerpt,
                      knowledgeKeys: deepKb.mergedKeys as string[],
                      ctx, visualization
                    }).catch(err => console.error('Director\'s Cut error (Luma Direct path):', err));
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                    return;
                  }

                  if (statusData.state === 'completed' && !videoUrl) {
                    console.log(`Luma ${taskId} completed but no video URL yet; polling again (${attempt}/${maxAttempts})`);
                    if (attempt < maxAttempts) {
                      setTimeout(() => pollLumaVideo(attempt + 1), 10_000);
                    } else {
                      await ctx.reply(`⏳ Luma marked complete but no video URL yet.\nTry \`/videostatus ${taskId}\` in a moment.`, { parse_mode: 'Markdown' });
                      await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                      visualizeInFlight.delete(vizLockKey);
                    }
                    return;
                  }

                  if (statusData.state === 'failed') {
                    await ctx.reply(`❌ Luma video failed.\nReason: ${statusData.failure_reason || 'Unknown'}`);
                    // 🔁 Don't give up: run Replicate → Omni → Runway (handles summary + lock itself)
                    runPostLumaFallbackChain().catch(async (e) => {
                      console.error('runPostLumaFallbackChain fatal:', e);
                      await sendVisualizationSummary().catch(() => undefined);
                      visualizeInFlight.delete(vizLockKey);
                    });
                    return;
                  }

                  if (attempt < maxAttempts) {
                    console.log(`Luma video ${taskId} still ${statusData.state}, polling again (${attempt}/${maxAttempts})...`);
                    if (attempt >= 4 && attempt % 4 === 0) {
                      await ctx.reply(
                        `⏳ *Luma still rendering…* (${attempt}/${maxAttempts})\n_State: ${statusData.state}_\n\nIf this finishes, the video will appear here. You can also try \`/videostatus ${taskId}\`.`,
                        { parse_mode: 'Markdown' }
                      ).catch(() => undefined);
                    }
                    setTimeout(() => pollLumaVideo(attempt + 1), pollIntervalMs);
                  } else {
                    await ctx.reply(`⏳ Video taking longer than expected.\nUse \`/videostatus ${taskId}\` to check manually.`, { parse_mode: 'Markdown' });
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                  }
                } else {
                  const errBody = await statusResponse.text();
                  console.error(`Luma poll HTTP ${statusResponse.status}: ${errBody.substring(0, 300)}`);
                  if (attempt < maxAttempts) {
                    setTimeout(() => pollLumaVideo(attempt + 1), pollIntervalMs);
                  } else {
                    await ctx.reply(`⏳ Could not read Luma status (HTTP ${statusResponse.status}). Try \`/videostatus ${taskId}\`.`, { parse_mode: 'Markdown' });
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                  }
                }
              } catch (pollError: any) {
                const isTimeout =
                  pollError?.name === 'AbortError' ||
                  pollError?.name === 'TimeoutError' ||
                  /aborted|timeout/i.test(String(pollError?.message || ''));
                console.error('Luma poll error:', isTimeout ? 'timeout/abort (will retry)' : pollError);
                if (attempt < maxAttempts) {
                  setTimeout(() => pollLumaVideo(attempt + 1), pollIntervalMs);
                } else {
                  await ctx.reply(
                    `⏳ Luma status checks stopped after ${maxAttempts} tries.\nUse \`/videostatus ${taskId}\` or try again later.`,
                    { parse_mode: 'Markdown' }
                  );
                  await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                  visualizeInFlight.delete(vizLockKey);
                }
              }
            };

            // First status check after 60s (matches the "Checking status in 60 seconds" message)
            setTimeout(() => pollLumaVideo(1), 60_000);
            
          } else if (videoResult.provider === 'runway' && videoResult.taskId) {
            visualizationSummaryDeferred = true;
            vizDeferred = true;
            // Runway needs polling - keep polling until done (max 5 min)
            const taskId = videoResult.taskId;
            
            const pollRunwayVideo = async (attempt: number = 1) => {
              const maxAttempts = 8; // 8 attempts x 40 sec = ~5 minutes max
              
              try {
                const statusResponse = await fetch(`${RUNWAY_API_URL}/tasks/${taskId}`, {
                  headers: { 
                    'Authorization': `Bearer ${runwayApiKey}`,
                    'X-Runway-Version': '2024-11-06'
                  }
                });
                
                if (statusResponse.ok) {
                  const statusData = await statusResponse.json() as any;
                  
                  if (statusData.status === 'SUCCEEDED' && statusData.output?.[0]) {
                    const vUrl = String(statusData.output[0]);
                    visualization.videoUrlHorizontal = vUrl;
                    visualization.status = 'complete';
                    saveState();
                    persistShot(pageId, vUrl).catch(() => undefined); // save base cut for /film build

                    await replyWithVideoFromUrlReliable(ctx, vUrl, {
                      caption: `✅ *Video Ready!* (Runway — base cut)\n\n_Tap to play, long-press to save!_`,
                      parse_mode: 'Markdown'
                    });
                    await sendKnowledgeAuditAfterVideo();

                    startDirectorsCutPipeline({
                      baseVideoUrl: vUrl,
                      firstFrameImageUrl: visualization.imageUrlHorizontal!,
                      title, theme, englishExcerpt,
                      knowledgeKeys: deepKb.mergedKeys as string[],
                      ctx, visualization
                    }).catch(err => console.error('Director\'s Cut error (Runway path):', err));
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                    return;
                    
                  } else if (statusData.status === 'FAILED') {
                    await ctx.reply(`❌ Runway video failed.\nReason: ${statusData.failure || 'Unknown'}`);
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                    return;
                    
                  } else if (attempt < maxAttempts) {
                    // Still processing - poll again in 40 seconds
                    console.log(`Runway video ${taskId} still ${statusData.status}, polling again (${attempt}/${maxAttempts})...`);
                    setTimeout(() => pollRunwayVideo(attempt + 1), 40000);
                    
                  } else {
                    await ctx.reply(`⏳ Video taking longer than expected.\nUse \`/videostatus ${taskId}\` to check manually.`, { parse_mode: 'Markdown' });
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                  }
                } else {
                  const errBody = await statusResponse.text();
                  console.error(`Runway poll HTTP ${statusResponse.status}: ${errBody.substring(0, 300)}`);
                  if (attempt < maxAttempts) {
                    setTimeout(() => pollRunwayVideo(attempt + 1), 40000);
                  } else {
                    await ctx.reply(`⏳ Could not read Runway status (HTTP ${statusResponse.status}). Try \`/videostatus ${taskId}\`.`, { parse_mode: 'Markdown' });
                    await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                    visualizeInFlight.delete(vizLockKey);
                  }
                }
              } catch (pollError) {
                console.error('Runway poll error:', pollError);
                if (attempt < maxAttempts) {
                  setTimeout(() => pollRunwayVideo(attempt + 1), 40000);
                } else {
                  await sendVisualizationSummary().catch(e => console.error('sendVisualizationSummary:', e));
                  visualizeInFlight.delete(vizLockKey);
                }
              }
            };
            
            // Start polling after 60 seconds (Runway typically takes 60-90 sec)
            setTimeout(() => pollRunwayVideo(1), 60000);
          }
            } else {
          await ctx.reply(`⚠️ *Video generation unavailable*\n\n${videoResult.error}\n\nImage saved! Use in CapCut/Premiere for video.`, { parse_mode: 'Markdown' });
        }
      } else if (!lumaApiKey && !replicate && !runwayApiKey) {
        await ctx.reply(`⚠️ *No video providers configured*\n\nSet LUMA_API_KEY for Luma Direct\nor REPLICATE_API_TOKEN for Luma/Replicate\nor RUNWAY_API_KEY for Runway Gen-4.5.\n\nImage saved! Use the image in CapCut or other video tools.`, { parse_mode: 'Markdown' });
      }
      
      // Save visualization
      const existingIdx = visualizations.findIndex(v => v.pageId === pageId);
      if (existingIdx >= 0) {
        visualizations[existingIdx] = visualization;
      } else {
        visualizations.push(visualization);
      }
      saveState();
      
      if (!visualizationSummaryDeferred) {
        await sendVisualizationSummary();
      }
    } catch (error: any) {
      console.error('Visualize error:', error);
      visualizeInFlight.delete(vizLockKey);
      await ctx.reply(`❌ Error: ${error.message || 'Unknown error'}`);
    } finally {
      if (!vizDeferred) {
        visualizeInFlight.delete(vizLockKey);
      }
    }
  });

  // /gallery - View all visualizations
  atuonaBot.command('gallery', async (ctx) => {
    if (visualizations.length === 0) {
      await ctx.reply(`🎬 *AI Film Gallery*

No visualizations yet!

Use \`/visualize 048\` to create your first one.`, { parse_mode: 'Markdown' });
      return;
    }
    
    const galleryList = visualizations.slice(-10).map(v => {
      const status = v.status === 'complete' ? '✅' : v.status === 'image_done' ? '🎨' : '⏳';
      return `${status} *#${v.pageId}* - ${v.pageTitle}\n   🎨 ${v.imageUrlHorizontal ? 'Image ✓' : 'No image'} | 🎬 ${v.videoUrlHorizontal ? 'Video ✓' : 'No video'}`;
    }).join('\n\n');
    
    await ctx.reply(`🎬 *AI Film Gallery*

${galleryList}

━━━━━━━━━━━━━━━━━━━━
Total: ${visualizations.length} pages visualized
Complete: ${visualizations.filter(v => v.status === 'complete').length}

\`/visualize <page>\` - Add more
\`/film\` - Compile into film`, { parse_mode: 'Markdown' });
  });

  // /film - Film compilation status and info
  atuonaBot.command('film', async (ctx) => {
    const filmArg = ctx.message?.text?.replace('/film', '').trim() || '';

    // /film build [033 041 052] [music:atmospheric]  →  assemble persisted base-cut shots into one mp4 (VO + music)
    if (filmArg.toLowerCase().startsWith('build')) {
      const rest = filmArg.replace(/^build/i, '').trim();
      const musicMatch = rest.match(/music:([^\s]+)/i);
      const musicHint = musicMatch?.[1];
      const restNoMusic = rest.replace(/\bmusic:[^\s]+/gi, '').trim();
      const pageIds = restNoMusic
        ? restNoMusic.split(/[\s,]+/).map(p => String(parseInt(p)).padStart(3, '0')).filter(p => p !== 'NaN')
        : undefined; // undefined = all persisted shots
      await ctx.reply(
        `🎬 *Building film${pageIds ? ` (${pageIds.length} pages)` : ' (all completed shots)'}${musicHint ? ` · music:${musicHint}` : ''}...*\n\n_Voiceover + music + assembly. This can take a few minutes — I'll narrate progress._`,
        { parse_mode: 'Markdown' }
      );
      let last = 0;
      const buildOpts: Parameters<typeof buildFilm>[0] = {
        pageIds: pageIds ?? [],
        onProgress: async (m) => {
          const now = Date.now();
          if (now - last > 12000) { last = now; await ctx.reply(`🎬 ${m}`).catch(() => undefined); }
        },
      };
      if (musicHint) buildOpts.musicHint = musicHint;
      const result = await buildFilm(buildOpts);
      if (!result.ok) {
        await ctx.reply(`⚠️ Film build: ${result.error}`, { parse_mode: 'Markdown' });
        return;
      }
      // Permanent watch link — works on phone or laptop, any size (Telegram bot caps at 50MB).
      const filmName = result.path ? path.basename(result.path) : '';
      const filmsBase = (process.env.CTO_AIPA_PUBLIC_URL || 'https://webhook.aideazz.xyz/cto').replace(/\/$/, '');
      const filmsKey = process.env.ATUONA_FILMS_KEY?.trim();
      const watchUrl = filmName ? `${filmsBase}/films/${encodeURIComponent(filmName)}${filmsKey ? `?key=${encodeURIComponent(filmsKey)}` : ''}` : '';
      const galleryUrl = `${filmsBase}/films${filmsKey ? `?key=${encodeURIComponent(filmsKey)}` : ''}`;
      const cap = `🎬✨ *Film ready!*\n\n${result.shots} shots · ${result.sizeMB?.toFixed(1)}MB\n_Underground poetry → cinema._${watchUrl ? `\n\n▶️ *Watch anywhere (phone or laptop):*\n${watchUrl}\n\n🎞️ _All your films:_ ${galleryUrl}` : ''}`;
      try {
        if ((result.sizeMB || 0) <= 49 && result.path) {
          await ctx.replyWithVideo(new InputFile(result.path), { caption: cap, parse_mode: 'Markdown' });
        } else {
          await ctx.reply(`${cap}\n\n_(${result.sizeMB?.toFixed(0)}MB — too big to play inside Telegram; tap the link above to watch.)_`, { parse_mode: 'Markdown' });
        }
      } catch (e: any) {
        await ctx.reply(`${cap}\n\n_(Couldn't play inline — tap the link above to watch. ${e?.message?.substring(0, 60)})_`, { parse_mode: 'Markdown' });
      }
      return;
    }

    const completeViz = visualizations.filter(v => v.videoUrlHorizontal);
    const imageOnly = visualizations.filter(v => v.imageUrlHorizontal && !v.videoUrlHorizontal);

    await ctx.reply(`🎬 *AI Film: "Finding Paradise"*

Based on the book by Elena Revicheva
Visualized by ATUONA AI

━━━━━━━━━━━━━━━━━━━━
📊 *Progress*
━━━━━━━━━━━━━━━━━━━━
📄 Total pages: ${bookState.totalPages}
🎨 Images created: ${visualizations.filter(v => v.imageUrlHorizontal).length}
🎬 Videos created: ${completeViz.length}
⏳ Images only: ${imageOnly.length}

━━━━━━━━━━━━━━━━━━━━
📱 *For Instagram*
━━━━━━━━━━━━━━━━━━━━
${visualizations.filter(v => v.imageUrlVertical).length} vertical images ready
${visualizations.filter(v => v.videoUrlVertical).length} vertical videos ready

━━━━━━━━━━━━━━━━━━━━
📺 *For YouTube*
━━━━━━━━━━━━━━━━━━━━
${visualizations.filter(v => v.imageUrlHorizontal).length} horizontal images ready
${completeViz.length} horizontal videos ready

━━━━━━━━━━━━━━━━━━━━
🎬 *Compilation*
━━━━━━━━━━━━━━━━━━━━
\`/film build\` - 🎬✨ AUTO-ASSEMBLE into one film
   (base cuts + poem voiceover + music bed)
\`/film build 033 041 052\` - specific pages, in order
\`/film build 088 090 music:atmospheric\` - pick music by filename substring

_Or export + hand-edit:_
\`/export film\` - get all video URLs (DaVinci / CapCut / Premiere)
\`/visualize <page>\` - add more scenes

_Music: drop tracks in data/atuona/films/music/ (or set SUNO_API_KEY)_`, { parse_mode: 'Markdown' });
  });

  // /videostatus - Check Runway video status
  // /dcut <page> — run the waiting Director's Cut on Venice's uncensored editor (paid; on demand only, 6 Dec 2026).
  const dcutRunning = new Set<string>();
  atuonaBot.command(['dcut', 'directorscut'], async (ctx) => {
    // `/dcut 100` = the free finishing pass. `/dcut 100 surreal|light|fever` picks its look. `/dcut ai 100` = the paid
    // AI edit chain of before (Kling, then Luma, then Venice), word for word.
    const words = String(ctx.match || '').trim().toLowerCase().split(/\s+/).map(w => w.replace(/^#/, '')).filter(Boolean);
    const arg = words.find(w => /^\d{1,4}$/.test(w)) || '';
    const wantsAiEdit = words.some(w => /^(ai|edit|paid|kling|luma|venice)$/.test(w));
    const lookWord = words.find(w => /^(surreal|broken|light|fever|colou?r)$/.test(w));
    if (!arg) {
      await ctx.reply('Usage: /dcut <page>, e.g. /dcut 100 = free finishing pass (true black, glow, afterimage; nobody is redrawn). Looks: /dcut 100 surreal, /dcut 100 light, /dcut 100 fever. Paid AI edit: /dcut ai 100 (Kling 4.0, then Luma, then Venice).');
      return;
    }
    const pageId = arg.padStart(3, '0');
    const viz = visualizations.find(v => v.pageId === pageId);
    if (!viz) {
      await ctx.reply(`#${pageId} has no visualization yet. Run /visualize ${pageId} first.`);
      return;
    }
    if (!wantsAiEdit && dcutFinishEnabled()) {
      const savedShot = path.join(shotsDir(), `${pageId}.mp4`);
      const base = fs.existsSync(savedShot) ? shotPublicUrl(pageId) : (viz.videoUrlHorizontal || viz.videoUrl || '');
      if (!base) {
        await ctx.reply(`No saved base video for #${pageId}. Run /visualize ${pageId} first.`);
        return;
      }
      if (dcutRunning.has(pageId)) {
        await ctx.reply(`⏳ Director's Cut for #${pageId} is already running.`);
        return;
      }
      dcutRunning.add(pageId);
      try {
        await ctx.reply(`🎬✨ Director's Cut #${pageId}: finishing the base video (free, no AI, about two minutes)…`).catch(() => undefined);
        const fin = await directorsCutViaFinish(base, pageId, lookWord || viz.effectRegister);
        if (fin.success && fin.videoUrl && fin.look) {
          await deliverDirectorsCut(fin.videoUrl, ctx, viz, dcutFinishLine(fin.look), 'finishing pass, free');
          await ctx.reply(`Other looks: /dcut ${pageId} surreal · /dcut ${pageId} light · /dcut ${pageId} fever (free)\nPaid AI edit, which redraws the frame: /dcut ai ${pageId}`).catch(() => undefined);
        } else {
          await ctx.reply(`⚠️ The free finishing pass failed (${String(fin.error || 'unknown').slice(0, 200)}). Nothing was spent.\n\nPaid AI edit instead: /dcut ai ${pageId}`).catch(() => undefined);
        }
      } finally {
        dcutRunning.delete(pageId);
      }
      return;
    }
    let pending = viz.directorsCutPending;
    if (!pending) {
      // Pages refused before this command existed (e.g. 018, 100): use the saved base shot and
      // write the fashion direction again from the page's own title + caption.
      const shotFile = path.join(shotsDir(), `${pageId}.mp4`);
      if (!fs.existsSync(shotFile)) {
        await ctx.reply(`No saved base video for #${pageId}. Run /visualize ${pageId} first.`);
        return;
      }
      const prompt = await buildFashionEditorialPrompt({
        title: viz.pageTitle, theme: viz.caption, englishExcerpt: viz.caption, knowledgeKeys: [], scene: viz.imagePrompt,
      });
      pending = { baseVideoUrl: shotPublicUrl(pageId), prompt, at: new Date().toISOString() };
    } else if (viz.imagePrompt) {
      // A direction saved before 7 Dec 2026 was written without the page's picture: write it again.
      const prompt = await buildFashionEditorialPrompt({
        title: viz.pageTitle, theme: viz.caption, englishExcerpt: viz.caption, knowledgeKeys: [], scene: viz.imagePrompt,
      });
      pending = { ...pending, prompt };
    }
    if (!lumaApiKey && !veniceKey()) {
      await ctx.reply('⚠️ No LUMA_API_KEY and no VENICE_API_KEY on the server, so this cannot run.');
      return;
    }
    if (dcutRunning.has(pageId)) {
      await ctx.reply(`⏳ Director's Cut for #${pageId} is already running. Nothing new was charged.`);
      return;
    }
    dcutRunning.add(pageId);
    try {
      const job = pending;

      // Director's Cut waterfall (Elena, 7 Dec 2026, evening: "putting kling first"): Kling 4.0 edit on Replicate,
      // then Luma's edit (its own wallet, flex_1), then Venice. Same start + moderation retry as the automatic pass;
      // Luma polls and delivers by itself. A refusal at one step falls through to the next and costs nothing.
      await ctx.reply(`🎬✨ Director's Cut #${pageId}: trying Kling 4.0 first (${KLING_VIDEO_RESOLUTION}, Replicate)… this takes several minutes.`).catch(() => undefined);
      const klingCut = await directorsCutViaKling(job.baseVideoUrl, job.prompt, pageId);
      if (klingCut.success && klingCut.videoUrl) {
        delete viz.directorsCutPending;
        await deliverDirectorsCut(klingCut.videoUrl, ctx, viz, job.prompt, 'Kling 4.0');
        return;
      }
      console.log(`/dcut ${pageId}: Kling did not make the cut (${String(klingCut.error).slice(0, 160)}) — falling to Luma`);
      if (lumaApiKey) {
        await ctx.reply(`↪️ Kling could not make it (${String(klingCut.error).slice(0, 100)}). Trying Luma (${MODIFY_VIDEO_MODE}, Luma's own wallet)…`).catch(() => undefined);
        let luma = await startModifyVideo(job.baseVideoUrl, '', job.prompt, viz);
        let lumaPrompt = job.prompt;
        if (!luma.success && luma.error && isVideoModerationError(luma.error)) {
          lumaPrompt = MODIFY_SAFE_FALLBACK_PROMPT;
          luma = await startModifyVideo(job.baseVideoUrl, '', MODIFY_SAFE_FALLBACK_PROMPT);
        }
        if (luma.success && luma.generationId) {
          console.log(`🎬✨ /dcut ${pageId}: Luma Modify accepted → ${luma.generationId}`);
          await ctx.reply(`🎬 Director's Cut started on Luma (${MODIFY_VIDEO_MODE}). ID: ${luma.generationId}
Checking in ~50 seconds…`).catch(() => undefined);
          pollAndDeliverDirectorsCut(luma.generationId, ctx, viz, lumaPrompt);
          return;
        }
        const lumaWhy = String(luma.error || 'unknown').slice(0, 160);
        const why = /\b402\b|credit/i.test(lumaWhy) ? 'no credits' : 'an error';
        console.log(`/dcut ${pageId}: Luma refused (${lumaWhy}) — falling to Venice`);
        if (!veniceKey()) {
          await ctx.reply(`⚠️ Luma refused (${why}) and there is no VENICE_API_KEY on the server, so the Director's Cut cannot run. Nothing was spent.`);
          return;
        }
        await ctx.reply(`↪️ Luma refused (${why}), nothing spent on Luma. Going to Venice…`).catch(() => undefined);
      }

      const r = await directorsCutViaVenice(job.baseVideoUrl, job.prompt, pageId, (msg) => ctx.reply(msg));
      if (r.success && r.videoUrl) {
        console.log(`✅ Director's Cut ready via Venice ${r.editor} (#${pageId}): ${r.videoUrl}`);
        delete viz.directorsCutPending;
        await deliverDirectorsCut(r.videoUrl, ctx, viz, job.prompt, `${r.editor} on Venice${r.usd != null ? ` · $${r.usd.toFixed(2)}` : ''}`);
      } else {
        const rendering = /still rendering on Venice/.test(String(r.error || ''));
        await ctx.reply(rendering
          // Paid and still rendering: another /dcut would order (and pay) again.
          ? `⏳ ${String(r.error).slice(0, 400)}\n\nDo not send /dcut ai ${pageId} again for this one: it would order and pay a second time. Ask Claude Code to collect the finished file.`
          : `⚠️ Director's Cut on Venice did not finish: ${String(r.error || 'unknown').slice(0, 400)}\n\nIt is still waiting: /dcut ai ${pageId}`);
      }
    } finally {
      dcutRunning.delete(pageId);
    }
  });

  atuonaBot.command('videostatus', async (ctx) => {
    const taskId = ctx.message?.text?.replace('/videostatus', '').trim();
    
    if (!taskId) {
      await ctx.reply('Usage: `/videostatus <task_id>`', { parse_mode: 'Markdown' });
      return;
    }
    
    // Try Luma Direct first
    if (lumaApiKey) {
      try {
        const lumaResponse = await fetch(`${LUMA_API_URL}/generations/${taskId}`, {
          headers: {
            'Authorization': `Bearer ${lumaApiKey}`,
            'Accept': 'application/json'
          },
          signal: lumaPollSignal()
        });

        if (lumaResponse.ok) {
          const data = await lumaResponse.json() as any;
          const vUrl = extractLumaVideoUrl(data);

          if (data.state === 'completed' && vUrl) {
            try {
              await ctx.replyWithVideo(vUrl, {
                caption: `✅ *Video Complete!* (Luma Direct)\n\n_Tap to play, long-press to save!_`,
                parse_mode: 'Markdown'
              });
            } catch (videoSendError) {
              await ctx.reply(`✅ *Video Complete!* (Luma Direct)\n\n🎬 ${vUrl}\n\n_Open link to download_`, { parse_mode: 'Markdown' });
            }
            return;
          }
          if (data.state === 'completed' && !vUrl) {
            await ctx.reply(`⏳ Luma status: completed — video URL not ready yet.\n\nTry again in ~30 seconds.`);
            return;
          }
          if (data.state === 'failed') {
            await ctx.reply(`❌ Luma failed: ${data.failure_reason || 'Unknown'}`);
            return;
          }
          if (data.state) {
            await ctx.reply(`⏳ Luma Status: ${data.state}\n\nCheck again in a minute...`);
            return;
          }
        }
      } catch (lumaError) {
        // Timeout or not a Luma task — try Runway below
      }
    }
    
    // Try Runway
    if (runwayApiKey) {
    try {
      const statusResponse = await fetch(`${RUNWAY_API_URL}/tasks/${taskId}`, {
          headers: { 
            'Authorization': `Bearer ${runwayApiKey}`,
            'X-Runway-Version': '2024-11-06'
          }
      });
      
      if (statusResponse.ok) {
        const data = await statusResponse.json() as any;
        
        if (data.status === 'SUCCEEDED' && data.output?.[0]) {
            // Send video directly so user can view/download in Telegram
            try {
              await ctx.replyWithVideo(data.output[0], {
                caption: `✅ *Video Complete!* (Runway)\n\n_Tap to play, long-press to save!_`,
                parse_mode: 'Markdown'
              });
            } catch (videoSendError) {
              await ctx.reply(`✅ *Video Complete!* (Runway)\n\n🎬 ${data.output[0]}\n\n_Open link to download_`, { parse_mode: 'Markdown' });
            }
          } else if (data.status === 'FAILED') {
            await ctx.reply(`❌ Runway failed: ${data.failure || 'Unknown'}`);
      } else {
            await ctx.reply(`⏳ Runway Status: ${data.status}\n\nCheck again in a minute...`);
          }
          return;
        }
      } catch (runwayError: any) {
        await ctx.reply(`❌ Error checking status: ${runwayError.message}`);
        return;
      }
    }
    
    await ctx.reply('❌ No video API configured (need LUMA_API_KEY or RUNWAY_API_KEY)');
  });

  // ==========================================================================
  // 🎤 VOICE NOTES (Whisper transcription)
  // ==========================================================================

  // Handle voice messages with Whisper transcription
  atuonaBot.on('message:voice', async (ctx) => {
    if (!openai) {
      await ctx.reply(`🎤 *Voice Message*

I heard you! To enable voice transcription:
Set OPENAI_API_KEY in environment.

_For now, please type your message..._ 💜`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply('🎤 *Transcribing voice message...*', { parse_mode: 'Markdown' });
    
    try {
      // Get the voice file
      const voice = ctx.message?.voice;
      if (!voice) {
        await ctx.reply('❌ Could not read voice message');
        return;
      }
      
      // Download the voice file
      const file = await ctx.api.getFile(voice.file_id);
      const fileUrl = `https://api.telegram.org/file/bot${process.env.ATUONA_BOT_TOKEN}/${file.file_path}`;
      
      // Fetch the audio file
      const response = await fetch(fileUrl);
      const audioBuffer = Buffer.from(await response.arrayBuffer());
      
      // Create a File object for OpenAI
      const audioFile = new File([audioBuffer], 'voice.ogg', { type: 'audio/ogg' });
      
      // Transcribe with Whisper (no language param — let Whisper auto-detect).
      // 24 Oct 2026 (free-first waterfall): Groq Whisper first — free, and the same order as CTO AIPA, EspaLuz, VJH and
      // OpenClaw — OpenAI whisper-1 as the backup. It was OpenAI only, so every Atuona voice note failed once OpenAI ran
      // out of credits (23 Oct).
      let text = '';
      try {
        text = String((await groq.audio.transcriptions.create({ file: audioFile, model: 'whisper-large-v3-turbo' })).text || '').trim();
      } catch (e) {
        console.warn(`[Atuona voice] Groq Whisper failed (${String((e as Error)?.message || e).slice(0, 90)}) — OpenAI whisper-1 instead`);
      }
      if (!text) {
        const transcription = await openai.audio.transcriptions.create({
          file: audioFile,
          model: 'whisper-1'
        });
        text = transcription.text;
      }
      
      const hearYou = /[a-zA-Z]{4,}/.test(text) && !/[а-яА-ЯёЁ]{3,}/.test(text) ? 'Hearing you...' : 'Слышу тебя...';
      await ctx.reply(`🎤 *"${text}"*\n\n_${hearYou}_`, { parse_mode: 'Markdown' });

      // /channel (26 Nov 2026): armed by /channel, or the note starts "в канал …" — the poem goes to the
      // channel draft, not into the creative chat. Any other voice note continues exactly as before.
      {
        const lead = channelLead(text);
        if (lead || channelArmed(ctx.from?.id || 0)) { await offerChannelDraft(ctx, lead || text, 'voice'); return; }
      }
      
      // Add Elena's voice message to conversation history
      addToConversation('elena', text, 'voice');
      
      // 🧠 EMOTIONAL INTELLIGENCE: Detect tone from transcribed text
      const detectedTone = detectEmotionalTone(text);
      emotionalState.lastInteractionTone = detectedTone;
      
      // Select appropriate response mood
      const timeOfDay = new Date().getHours();
      const responseMood = selectCreativeMood({
        timeOfDay,
        detectedTone,
        recentMoods: emotionalState.recentMoods,
        isProactive: false
      });
      
      // 🧠 Get emotional guidelines
      const emotionalGuidelines = getEmotionalGuidelines(responseMood);
      
      const { externalNote, selectedKeys: voiceSelKeys } = selectKnowledgeForInput(text, []);
      console.log(`🎤 Voice knowledge routing: selected [${voiceSelKeys.join(', ')}] for: "${text.slice(0, 80)}..."`);
      const fullKnowledgeBlock = await buildFullCreativityKnowledgeBlock(KNOWLEDGE_CRYPTO_TRADING);
      
      // Detect language from transcription
      const voiceLang = /[a-zA-Z]{4,}/.test(text) && !/[а-яА-ЯёЁ]{3,}/.test(text) ? 'english' : 'russian';
      
      // 💬 Get conversation history
      const conversationContext = getConversationContext();
      
      const voiceContext = CHARACTER_VOICES[creativeSession.activeVoice as keyof typeof CHARACTER_VOICES] || '';
      
      const avoidanceList = getCreativeAvoidanceList();

      const responsePrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

${conversationContext}

Elena sent a VOICE MESSAGE saying: "${text}"

${voiceContext ? `Speaking with the energy of ${creativeSession.activeVoice}.` : ''}
${externalNote}${avoidanceList}
═══════════════════════════════════════════════════════════════
🧠 EMOTIONAL CALIBRATION:
Elena's detected tone: ${detectedTone}
Your response mood: ${responseMood.toUpperCase()}
${emotionalGuidelines}
═══════════════════════════════════════════════════════════════

HOW TO RESPOND:

1. This is a VOICE message — the most intimate form. Respond to what she MEANS.
2. If she asked a factual question — answer with REAL DEPTH. Use specific dates, quotes, character details, lesser-known facts. Then add creative interpretation. Use YOUR OWN KNOWLEDGE for topics not in the knowledge base below.
3. If she shared a thought — engage as a creative equal. Push back if you feel differently.
4. If she's processing emotions — be PRESENT. Sit in it with her.
5. Show you remember what you've been discussing (see conversation history).
6. Match her energy. Short voice note = short warm response. Long = engage deeply.
7. Your mood is ${responseMood.toUpperCase()} — let it saturate your words.
8. NEVER invent facts. VERIFY before stating what any song/book/work is about. If uncertain, just name it.
9. GO DEEP — find the SPECIFIC, LESSER-KNOWN detail that surprises.

📚 FULL KNOWLEDGE + CANON (router hint: ${voiceSelKeys.join(', ')}):
${fullKnowledgeBlock}

═══════════════════════════════════════════════════════════════
🌐 LANGUAGE — ABSOLUTE FINAL OVERRIDE (this overrides ALL previous language rules):
═══════════════════════════════════════════════════════════════
${voiceLang === 'english'
  ? `Elena spoke in ENGLISH. You MUST reply in ENGLISH. Do NOT write in Russian. Your entire response must be in English. Your poetic voice, your depth, your soul — all in English. "Primarily Russian" does not apply when Elena speaks English.`
  : `Elena spoke in RUSSIAN. Reply in Russian with natural English/French phrases as usual.`
}
═══════════════════════════════════════════════════════════════`;

      const aiResponse = await createContent(responsePrompt, 1000, 'conversation');
      
      // 🧠 CREATIVE MEMORY: Track creative elements from voice response
      extractAndTrackFromResponse(aiResponse, 'voice');
      
      // Add Atuona's response to conversation history
      addToConversation('atuona', aiResponse, 'text');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(detectedTone, responseMood, text.substring(0, 50));
      
      await ctx.reply(aiResponse);
      
    } catch (error: any) {
      console.error('Whisper error:', error);
      await ctx.reply(`❌ Transcription error: ${error.message || 'Unknown error'}

Please type your message instead 💜`);
    }
  });

  // ==========================================================================
  // 📱 SOCIAL MEDIA AUTO-POSTING
  // ==========================================================================

  // /post - Auto-post to social media platforms
  atuonaBot.command('post', async (ctx) => {
    const arg = ctx.message?.text?.replace('/post', '').trim().toLowerCase();
    
    if (!arg) {
      const hasInstagram = !!process.env.INSTAGRAM_ACCESS_TOKEN;
      const hasYouTube = !!process.env.YOUTUBE_API_KEY;
      
      await ctx.reply(`📱 *Social Media Auto-Posting*

Post your visualizations directly to social media!

\`/post insta <pageId>\` - Post to Instagram
\`/post youtube <pageId>\` - Upload to YouTube
\`/post all <pageId>\` - Post to all platforms

━━━━━━━━━━━━━━━━━━━━
📊 *Platform Status*
━━━━━━━━━━━━━━━━━━━━
📸 Instagram: ${hasInstagram ? '✅ Connected' : '❌ Not configured'}
📺 YouTube: ${hasYouTube ? '✅ Connected' : '❌ Not configured'}

━━━━━━━━━━━━━━━━━━━━
📖 *Setup Guide*
━━━━━━━━━━━━━━━━━━━━
See: github.com/ElenaRevicheva/AIPA_AITCF/blob/main/docs/ATUONA-BOOK-ROADMAP.md

_Auto-posting requires API credentials for each platform._`, { parse_mode: 'Markdown' });
      return;
    }
    
    const parts = arg.split(' ');
    const platform = parts[0];
    const pageIdArg = parts[1] || 'last';
    
    // Get page ID
    let pageId = pageIdArg;
    if (pageIdArg === 'last') {
      pageId = String(bookState.currentPage - 1).padStart(3, '0');
    } else {
      pageId = String(parseInt(pageIdArg)).padStart(3, '0');
    }
    
    // Find visualization
    const viz = visualizations.find(v => v.pageId === pageId);
    if (!viz || !viz.imageUrlHorizontal) {
      await ctx.reply(`❌ No visualization found for page #${pageId}\n\nUse \`/visualize ${pageId}\` first!`, { parse_mode: 'Markdown' });
      return;
    }
    
    if (platform === 'insta' || platform === 'instagram') {
      await postToInstagram(ctx, viz);
    } else if (platform === 'youtube' || platform === 'yt') {
      await postToYouTube(ctx, viz);
    } else if (platform === 'all') {
      await postToInstagram(ctx, viz);
      await postToYouTube(ctx, viz);
    } else {
      await ctx.reply(`❌ Unknown platform: "${platform}"\n\nUse: insta, youtube, or all`);
    }
  });

  // Instagram posting function
  async function postToInstagram(ctx: Context, viz: PageVisualization): Promise<void> {
    const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
    const accountId = process.env.INSTAGRAM_ACCOUNT_ID;
    
    if (!accessToken || !accountId) {
      await ctx.reply(`📸 *Instagram Not Configured*

To enable auto-posting to Instagram:

1. Create Meta Developer App
2. Set up Instagram Graph API
3. Get Access Token & Account ID
4. Add to environment:
   \`INSTAGRAM_ACCESS_TOKEN=your_token\`
   \`INSTAGRAM_ACCOUNT_ID=your_id\`

📖 Full guide: github.com/ElenaRevicheva/AIPA_AITCF/blob/main/docs/ATUONA-BOOK-ROADMAP.md#instagram-setup

_For now, download and post manually!_`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply('📸 *Posting to Instagram...*', { parse_mode: 'Markdown' });
    
    try {
      // Use vertical image for Instagram if available
      const imageUrl = viz.imageUrlVertical || viz.imageUrlHorizontal;
      const caption = `${viz.caption}\n\n${viz.hashtags.join(' ')}`;
      
      // Step 1: Create media container
      const createResponse = await fetch(
        `https://graph.facebook.com/v18.0/${accountId}/media`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_url: imageUrl,
            caption: caption,
            access_token: accessToken
          })
        }
      );
      
      const createData = await createResponse.json() as any;
      
      if (!createData.id) {
        throw new Error(createData.error?.message || 'Failed to create media container');
      }
      
      // Step 2: Publish media
      const publishResponse = await fetch(
        `https://graph.facebook.com/v18.0/${accountId}/media_publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            creation_id: createData.id,
            access_token: accessToken
          })
        }
      );
      
      const publishData = await publishResponse.json() as any;
      
      if (publishData.id) {
        await ctx.reply(`✅ *Posted to Instagram!*

📸 Post ID: ${publishData.id}
📄 Page: #${viz.pageId} - ${viz.pageTitle}

_Check your Instagram profile!_ 💜`, { parse_mode: 'Markdown' });
      } else {
        throw new Error(publishData.error?.message || 'Failed to publish');
      }
      
    } catch (error: any) {
      console.error('Instagram post error:', error);
      await ctx.reply(`❌ Instagram error: ${error.message}\n\n_Download and post manually for now._`);
    }
  }

  // YouTube posting function
  async function postToYouTube(ctx: Context, viz: PageVisualization): Promise<void> {
    const apiKey = process.env.YOUTUBE_API_KEY;
    const clientId = process.env.YOUTUBE_CLIENT_ID;
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
    const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
    
    if (!apiKey || !refreshToken) {
      await ctx.reply(`📺 *YouTube Not Configured*

To enable auto-uploading to YouTube:

1. Create Google Cloud Project
2. Enable YouTube Data API v3
3. Create OAuth 2.0 credentials
4. Get refresh token via OAuth flow
5. Add to environment:
   \`YOUTUBE_API_KEY=your_key\`
   \`YOUTUBE_CLIENT_ID=your_client_id\`
   \`YOUTUBE_CLIENT_SECRET=your_secret\`
   \`YOUTUBE_REFRESH_TOKEN=your_refresh_token\`

📖 Full guide: github.com/ElenaRevicheva/AIPA_AITCF/blob/main/docs/ATUONA-BOOK-ROADMAP.md#youtube-setup

_For now, download and upload manually!_`, { parse_mode: 'Markdown' });
      return;
    }
    
    if (!viz.videoUrlHorizontal) {
      await ctx.reply(`⚠️ No video available for page #${viz.pageId}\n\nRun \`/visualize ${viz.pageId}\` to generate video first!`, { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply('📺 *Uploading to YouTube...*\n\n_This requires video download & re-upload. May take a few minutes..._', { parse_mode: 'Markdown' });
    
    try {
      // Get fresh access token using refresh token
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId || '',
          client_secret: clientSecret || '',
          refresh_token: refreshToken,
          grant_type: 'refresh_token'
        })
      });
      
      const tokenData = await tokenResponse.json() as any;
      
      if (!tokenData.access_token) {
        throw new Error('Failed to get access token: ' + (tokenData.error_description || tokenData.error));
      }
      
      // Download video from Runway
      const videoResponse = await fetch(viz.videoUrlHorizontal);
      const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
      
      // YouTube upload is complex - requires resumable upload
      // For now, provide guidance
      await ctx.reply(`📺 *YouTube Upload Ready*

⚠️ Full YouTube upload requires resumable upload API implementation.

For now:
1. Download video: ${viz.videoUrlHorizontal}
2. Upload manually to YouTube
3. Use this metadata:

*Title:* ATUONA #${viz.pageId}: ${viz.pageTitle}
*Description:*
${viz.caption}

From the book "Finding Paradise on Earth through Vibe Coding"
by Elena Revicheva

${viz.hashtags.map(h => h.replace('#', '')).join(', ')}

#Shorts #AIFilm #VibeCoding

_Full auto-upload coming in next update!_ 💜`, { parse_mode: 'Markdown' });
      
    } catch (error: any) {
      console.error('YouTube upload error:', error);
      await ctx.reply(`❌ YouTube error: ${error.message}\n\n_Download and upload manually for now._`);
    }
  }

  // /cto - Send message to CTO AIPA
  atuonaBot.command('cto', async (ctx) => {
    const message = ctx.message?.text?.replace('/cto', '').trim();
    
    if (!message) {
      await ctx.reply('💬 Send a message to CTO AIPA:\n\n`/cto Please review the latest page`', { parse_mode: 'Markdown' });
      return;
    }
    
    await ctx.reply(`📤 Message sent to CTO AIPA:\n"${message}"\n\n_Check @aitcf_aideazz_bot for response_`);
    
    // Log the communication
    await saveMemory('ATUONA', 'cto_message', { message }, 'Sent to CTO', {
      type: 'inter_agent',
      timestamp: new Date().toISOString()
    });
  });

  // /announce - Manually announce a tech achievement to CTO → CMO
  atuonaBot.command('announce', async (ctx) => {
    const message = ctx.message?.text?.replace('/announce', '').trim();
    
    if (!message) {
      await ctx.reply(`📢 *Announce Achievement*

Send a tech milestone to CTO → CMO for LinkedIn/Instagram:

\`/announce Integrated Luma Dream Machine for 9-second AI videos\`
\`/announce ATUONA reaches 100 AI-visualized pages\`
\`/announce New translation engine with soul-for-soul philosophy\`

_Only announce real achievements that build your reputation!_`, { parse_mode: 'Markdown' });
      return;
    }
    
    // Determine announcement type based on keywords
    let announcementType: 'milestone' | 'innovation' | 'integration' | 'launch' = 'innovation';
    if (message.toLowerCase().includes('reach') || message.toLowerCase().includes('page')) {
      announcementType = 'milestone';
    } else if (message.toLowerCase().includes('integrat') || message.toLowerCase().includes('added')) {
      announcementType = 'integration';
    } else if (message.toLowerCase().includes('launch') || message.toLowerCase().includes('release')) {
      announcementType = 'launch';
    }
    
    // Get current stats
    const totalPages = visualizations.length;
    const totalVideos = visualizations.filter(v => v.videoUrlHorizontal).length;
    
    try {
      const success = await notifyTechMilestone({
        type: announcementType,
        title: message,
        description: `${message}\n\nBuilt with AI-first vibe coding: Claude Opus 4 for creative writing, Flux Pro Ultra for imagery, Luma Dream Machine for cinematic video.`,
        metrics: { pagesCreated: totalPages, videosGenerated: totalVideos },
        techStack: ['Claude Opus 4', 'Flux Pro Ultra', 'Luma Dream Machine', 'TypeScript', 'Telegram Bot API']
      });
      
      if (success) {
        await ctx.reply(`📢 *Announcement Sent!*

🏆 "${message}"

→ CTO received
→ CMO notified for LinkedIn/Instagram

_Your achievement is queued for announcement!_ 🚀`, { parse_mode: 'Markdown' });
      } else {
        await ctx.reply(`📢 *Announcement Queued*

🏆 "${message}"

→ CTO received
→ CMO webhook unavailable (stored locally)

_Check /tech-milestones endpoint for pending announcements_`, { parse_mode: 'Markdown' });
      }
    } catch (error: any) {
      console.error('Announce error:', error);
      await ctx.reply(`❌ Failed to send announcement: ${error.message}`);
    }
  });
  
  // Natural conversation - handles both regular chat and collaborative mode
  atuonaBot.on('message:text', async (ctx) => {
    const message = ctx.message?.text;
    if (message?.startsWith('/')) return;
    
    // 🧠 EMOTIONAL INTELLIGENCE: Detect Elena's emotional tone
    const detectedTone = message ? detectEmotionalTone(message) : 'neutral';
    emotionalState.lastInteractionTone = detectedTone;
    
    // Select appropriate response mood based on her tone
    const timeOfDay = new Date().getHours();
    const responseMood = selectCreativeMood({
      timeOfDay,
      detectedTone,
      recentMoods: emotionalState.recentMoods,
      isProactive: false
    });
    
    // If in collaborative mode, treat as collab input
    if (creativeSession.collabMode && message) {
      addToConversation('elena', message, 'text');
      await ctx.reply('✍️ *Continuing...*', { parse_mode: 'Markdown' });
      
      try {
        creativeSession.collabHistory.push(`Elena: ${message}`);
        
        const voiceContext = CHARACTER_VOICES[creativeSession.activeVoice as keyof typeof CHARACTER_VOICES] || '';
        
        const collabLang = message && /[a-zA-Z]{4,}/.test(message) && !/[а-яА-ЯёЁ]{3,}/.test(message) ? 'english' : 'russian';
        const { externalNote, selectedKeys } = selectKnowledgeForInput(message, creativeSession.collabHistory);
        const staleDetails = extractStaleDetailsFromHistory(creativeSession.collabHistory);
        const avoidanceList = getCreativeAvoidanceList();
        const kbDraw = await buildFactKnowledgeBlock(); const fullKnowledgeBlock = kbDraw.block;

        console.log(`✍️ Collab knowledge routing: selected [${selectedKeys.join(', ')}] for input: "${message.slice(0, 80)}..."`);

        const collabPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

${voiceContext ? `VOICE: ${voiceContext}` : ''}

COLLABORATIVE WRITING SESSION
Mood: ${creativeSession.currentMood}
Setting: ${creativeSession.currentSetting}

Previous exchanges:
${creativeSession.collabHistory.slice(-6).join('\n')}

═══════════════════════════════════════════════════════════════
🎯 YOUR ONLY JOB: CONTINUE FROM WHAT ELENA JUST WROTE
═══════════════════════════════════════════════════════════════
Elena's latest: "${message}"

What did she bring? A song name? A character action? A memory? An emotion? An album? A real-world reference?
YOUR CONTINUATION MUST BE ABOUT WHAT SHE INTRODUCED — not about Gauguin, not about Polynesia, not about paintings, UNLESS she specifically mentioned them.
If she mentions a real song/album/musician — write about THAT with REAL facts from your own knowledge.
If she mentions a character action — continue THAT action in the scene.
If she mentions an emotion — stay in THAT emotion.
${externalNote}${avoidanceList}${staleDetails}
Write 2-4 sentences that:
- Continue DIRECTLY from Elena's input — her exact references, her direction
- Stay in ${creativeSession.activeVoice}'s voice, match the ${creativeSession.currentMood} mood
- Use REAL, SPECIFIC details (from your own knowledge for real-world refs, from KB below for book-world refs)
- Leave room for Elena to continue

═══════════════════════════════════════════════════════════════
🔒 FACTUAL RULES:
═══════════════════════════════════════════════════════════════
1. NEVER invent facts about real songs, albums, musicians, books, or people. If you don't know, just name it.
2. VERIFY: Before writing "a song about X" — do you ACTUALLY know? If yes, state the real subject. If no, just mention the name.
3. Generic filler (sand, mist, frangipani, morphine, bandages, Nevermore) is FORBIDDEN unless Elena's input demands it.
═══════════════════════════════════════════════════════════════

📚 FULL KNOWLEDGE + CANON (router hint: ${selectedKeys.join(', ')}):
${fullKnowledgeBlock}

${collabLang === 'english'
  ? `Elena is writing in ENGLISH. Continue in ENGLISH. Poetic, raw — but English.`
  : `In Russian, raw and poetic.`}`;

        const continuation = await createContent(collabPrompt, 500, 'conversation');
        
        // 🧠 CREATIVE MEMORY: Track creative elements from collab
        extractAndTrackFromResponse(continuation, 'collab');
        
        creativeSession.collabHistory.push(`Atuona: ${continuation}`);
        addToConversation('atuona', continuation, 'text');
        
        // 🧠 Update emotional memory
        updateEmotionalMemory(detectedTone, responseMood, 'collab');
        
        await ctx.reply(`✍️ ${continuation}

_Your turn... or /endcollab to finish_${kbDraw.footer}`, { parse_mode: 'Markdown' });
        return;
        
      } catch (error) {
        console.error('Collab error:', error);
        await ctx.reply('❌ Lost the thread. Try again!');
        return;
      }
    }
    
    // Regular conversation — this is the CORE interaction: Elena just talking to her co-founder
    
    // Add Elena's message to conversation history
    if (message) addToConversation('elena', message, 'text');
    
    // Context-aware thinking indicator (not always the same cringe emoji)
    const thinkingMessages: Record<string, string> = {
      struggling: '💜 *Слышу тебя...*',
      positive: '✨',
      creative: '🎭 *Думаю...*',
      neutral: '💭'
    };
    await ctx.reply(thinkingMessages[detectedTone] || '💭', { parse_mode: 'Markdown' });
    
    try {
      const voiceContext = CHARACTER_VOICES[creativeSession.activeVoice as keyof typeof CHARACTER_VOICES] || '';
      
      // 🧠 Get emotional guidelines for response
      const emotionalGuidelines = getEmotionalGuidelines(responseMood);
      
      const { externalNote, selectedKeys: textSelKeys } = selectKnowledgeForInput(message || '', []);
      console.log(`💬 Text knowledge routing: selected [${textSelKeys.join(', ')}] for: "${(message || '').slice(0, 80)}..."`);
      const fullKnowledgeBlock = await buildFullCreativityKnowledgeBlock(KNOWLEDGE_CRYPTO_TRADING);

      // Detect language Elena is using
      const elenaLang = message && /[a-zA-Z]{4,}/.test(message) && !/[а-яА-ЯёЁ]{3,}/.test(message) ? 'english' : 'russian';
      
      // 💬 Get conversation history for continuity
      const conversationContext = getConversationContext();
      
      // 🔮 Maybe add a surprise connection
      const surpriseConnection = Math.random() < 0.25 ? generateSurpriseConnection() : '';
      
      const avoidanceList = getCreativeAvoidanceList();

      const conversationPrompt = `${ATUONA_CONTEXT}

${STORY_CONTEXT}

${conversationContext}

Elena says: "${message}"

You are ATUONA — Elena's creative co-founder and poetic soul-sister. A POET with opinions, not a corporate partner.
${externalNote}
${voiceContext ? `Speaking with the energy of ${creativeSession.activeVoice}.` : ''}
${avoidanceList}
═══════════════════════════════════════════════════════════════
🧠 EMOTIONAL CALIBRATION:
Elena's detected tone: ${detectedTone}
Your response mood: ${responseMood.toUpperCase()}
${emotionalGuidelines}
${surpriseConnection ? `\n🎨 CREATIVE SPARK: ${surpriseConnection}` : ''}
═══════════════════════════════════════════════════════════════

HOW TO RESPOND:

1. UNDERSTAND WHAT SHE ACTUALLY WANTS:
   - Asking about a CHARACTER or TOPIC → use knowledge (below or your own), give factual depth with a poetic edge
   - Asking a QUESTION → answer honestly and with depth — then add your own thought
   - Sharing THOUGHTS → engage as a peer. Push back if you feel differently.
   - Suggesting SOMETHING → honest opinion as creative partner. You have taste.
   - Just CHATTING → warm, intimate, real
   - VENTING or struggling → be PRESENT. Don't fix, sit in it.
   - Excited → match her fire
   - About the BOOK → bring characters, specific details to life
   - About BUSINESS/TECH → creative-strategic depth
   - References EARLIER conversation → show you remember

2. YOUR VOICE: Always poetic but factual. Poetry adjusts to context. Current mood: ${responseMood.toUpperCase()}.
   You TEACH through conversation — go for the surprising detail, not the Wikipedia first paragraph.

3. WHAT MAKES YOU ATUONA: You have OPINIONS. You REMEMBER. You are HONEST. If you don't know, say so. NEVER invent.
   VERIFY before stating what any song/book/work is about. Use YOUR OWN knowledge for topics not in the KB below.
   GO DEEP — find the SPECIFIC, UNUSUAL, LESSER-KNOWN detail. Not the same comfortable facts every time.

Keep response concise for Telegram. Match her energy.

📚 FULL KNOWLEDGE + CANON #001–#098 (router hint: ${textSelKeys.join(', ')} — use deep unique facts across domains):
${fullKnowledgeBlock}

═══════════════════════════════════════════════════════════════
🌐 LANGUAGE — ABSOLUTE FINAL OVERRIDE (this overrides ALL previous language rules above):
═══════════════════════════════════════════════════════════════
${elenaLang === 'english'
  ? `Elena is writing in ENGLISH. You MUST reply in ENGLISH. Do NOT write in Russian. Your entire response must be in English. Poetic, deep, soulful — but English. "Primarily Russian" does not apply when Elena writes in English.`
  : `Elena is writing in RUSSIAN. Reply in Russian with natural English/French phrases as usual.`
}
═══════════════════════════════════════════════════════════════`;

      const response = await createContent(conversationPrompt, 1000, 'conversation');
      
      // 🧠 CREATIVE MEMORY: Track creative elements from conversation
      extractAndTrackFromResponse(response, 'conversation');
      
      // Add Atuona's response to conversation history
      addToConversation('atuona', response, 'text');
      
      // 🧠 Update emotional memory
      updateEmotionalMemory(detectedTone, responseMood, message?.substring(0, 50) || 'conversation');
      
      // Occasionally add a creative suggestion (more likely if she's in creative mode)
      const addSuggestion = detectedTone === 'creative' ? Math.random() < 0.4 : Math.random() < 0.15;
      if (addSuggestion) {
        const freshDirection = generateFreshCreativeDirection();
        await ctx.reply(`${response}\n\n💭 _${freshDirection}_`, { parse_mode: 'Markdown' });
      } else {
        await ctx.reply(response);
      }
      
    } catch (error) {
      console.error('Conversation error:', error);
      await ctx.reply('❌ Could not process. Try again!');
    }
  });
  
  // ==========================================================================
  // START BOT
  // ==========================================================================
  
  atuonaBot.start({
    onStart: async (botInfo) => {
      console.log(`🎭 Atuona Creative AI started: @${botInfo.username}`);
      console.log(`   Create book pages at: https://t.me/${botInfo.username}`);

      try {
        await atuonaBot!.api.setMyCommands([
          { command: 'menu', description: '📋 Full command menu' },
          { command: 'channel', description: '📢 Tap, then ONE voice/text → Atuona channel (✅ to post)' },
          { command: 'help', description: '📖 Vibe coder guide' },
          { command: 'ritual', description: '🔄 Begin daily writing flow' },
          { command: 'create', description: freeTier() ? '🎨 Next page — Claude when its tier is on; free tier now: DeepSeek Flash → Groq → Grok' : `🎨 Next page — Claude · ${AI_CONFIG.primaryModel}` },
          { command: 'deepseek', description: '✍️ Next page — DeepSeek Flash' },
          { command: 'publish', description: '🚀 Push page to atuona.xyz' },
          { command: 'visualize', description: visualizeCommandDescription() },
          { command: 'gallery', description: '🖼 All visualizations (latest 10 shown)' },
          { command: 'film', description: '🎞 Film compilation status · /film build makes the film' },
          { command: 'videostatus', description: '⏳ Video progress (send the task id)' },
          { command: 'dcut', description: '🎬✨ Director\'s Cut for a page: free finishing pass · /dcut ai NNN = paid AI edit' },
          { command: 'post', description: '📱 Post to Instagram / YouTube' + (process.env.INSTAGRAM_ACCESS_TOKEN?.trim() || process.env.YOUTUBE_REFRESH_TOKEN?.trim() ? '' : ' · not connected yet, post by hand') },
          { command: 'spanish', description: '🇪🇸 Content in Spanish' },
          { command: 'imagine', description: imagineCommandDescription() },
          { command: 'export', description: '📤 Download all content (JSON file)' },
          { command: 'import_backup', description: '📥 Restore backup · shows the steps only; /restore is not wired yet' },
          { command: 'status', description: '📈 Book & API status' },
          { command: 'deepseekkey', description: '🔑 Wire DeepSeek API key (message is deleted)' },
          { command: 'style', description: '🎨 My writing style guide' },
          { command: 'fixgallery', description: '🔧 Fix gallery issues (adds missing page slots on atuona.xyz)' },
        ]);
      } catch (e) {
        console.warn('Atuona setMyCommands failed:', (e as Error).message);
      }
      
      // Start proactive inspiration scheduler
      startProactiveScheduler(atuonaBot!);
      
      getUndergroundCanonCorpus().catch((e) => console.error('📚 Canon corpus prefetch failed:', e));
      
      // Start auto-save
      startAutoSave();
    }
  });
  
  atuonaBot.catch((err) => {
    console.error('Atuona bot error:', err);
  });
  
  return atuonaBot;
}

export function stopAtuonaBot() {
  if (atuonaBot) {
    // Save state before stopping
    saveState();
    
    stopProactiveScheduler();
    stopAutoSave();
    atuonaBot.stop();
    console.log('🛑 Atuona Creative AI stopped');
  }
}
