/**
 * Director's Cut as a FINISHING PASS (Elena, 7 Dec 2026: "Yes ... adapt the maximum of those brilliant accomplishments
 * that were in Arearea ... maximum human, realistic").
 *
 * Why: a video-to-video edit (Kling, Luma, Venice) draws every pixel again, the face included, so each pass moves the
 * person further from a photograph (page 100, 7 Dec: painted, then airbrushed with a changed dress). Arearea never did
 * that. Its look was decided in the still, filmed once, and FINISHED with ffmpeg on the laptop for $0.
 *
 * This file is that finishing recipe, taken from the scripts that made Arearea
 * (docs/atuona/film9_stanza_work/arearea/ghost.sh and grade_24b.sh): deeper blacks, a colour in the shadows,
 * halation (the brightest parts bloom), an afterimage on what moves, grain, vignette. No model runs, so nothing here
 * can change a face, a dress or a prop. Pure text in, ffmpeg arguments out: no network, no state, safe to require.
 *
 * Three looks, named like the effect registers of the still (DCUT_TREATMENTS in atuona-creative-ai.ts), so a page
 * filmed under FEVER COLOUR is finished as FEVER COLOUR.
 */

export const DCUT_FINISH_LOOKS = ['SURREAL', 'BROKEN LIGHT', 'FEVER COLOUR'] as const;
export type DcutFinishLook = (typeof DCUT_FINISH_LOOKS)[number];

/** `DCUT_FINISH=off` in .env puts the paid edits (Kling, then Luma, then Venice) back as the automatic cut. */
export function dcutFinishEnabled(): boolean {
  return !/^(0|off|false|no)$/i.test(String(process.env.DCUT_FINISH || '').trim());
}

/** A register name as stored on a page -> one of the three looks; anything unknown turns with `turn`. */
export function dcutFinishLook(name: string | undefined, turn = 0): DcutFinishLook {
  const n = String(name || '').toUpperCase();
  if (/SURREAL/.test(n)) return 'SURREAL';
  if (/BROKEN|LIGHT/.test(n)) return 'BROKEN LIGHT';
  if (/FEVER|COLOU?R/.test(n)) return 'FEVER COLOUR';
  return DCUT_FINISH_LOOKS[Math.abs(Math.trunc(turn)) % DCUT_FINISH_LOOKS.length]!;
}

const even = (n: number): number => Math.max(2, Math.round(n / 2) * 2);
const sec = (n: number): string => (Math.round(n * 1000) / 1000).toString();

/**
 * The ffmpeg filter graph for one look. `w`/`h` are the clip's own size (kept), `seconds` its length.
 * Costly blurs run on a quarter-size copy and the bottom glow is drawn tiny and scaled up, because the server has two cores.
 */
export function dcutFinishFilter(look: DcutFinishLook, w: number, h: number, seconds: number): string {
  const W = even(w), H = even(h), D = sec(Math.max(1, seconds));
  const qw = even(W / 4), qh = even(H / 4);
  // lub-dub, about 62 beats a minute (grade_24b.sh): 0..1.6
  const BEAT = '(0.5+0.5*cos(2*PI*t*1.033))^14+0.6*(0.5+0.5*cos(2*PI*(t-0.22)*1.033))^14';
  // underground grade shared by all three: more contrast and colour, blacks pulled down to true black, skin tones kept
  const CURVE = "curves=all='0/0 0.10/0.04 0.5/0.50 1/1'";
  const halo = (tint: string, threshold: string, sigma: number): string =>
    `scale=${qw}:${qh}:flags=bilinear,curves=all='0/0 ${threshold}/0 1/1',gblur=sigma=${sigma},colorchannelmixer=${tint},scale=${W}:${H}:flags=bicubic`;

  let fc = '';
  if (look === 'FEVER COLOUR') {
    // one burning hue: crimson in the highlights and rising from the floor, the room pulsing like a heartbeat
    fc += `[0:v]fps=24,scale=${W}:${H},format=gbrp,split=2[a][h0];`;
    fc += `[h0]${halo('rr=1.0:gg=0.42:bb=0.30', '0.55', 6)}[halo];`;
    fc += `[a]eq=contrast=1.16:saturation=1.45:gamma=1.10,colorbalance=rs=-0.02:bs=0.06:rm=0.08:gm=-0.02:bm=-0.05:rh=0.12:gh=0.0:bh=-0.08,${CURVE}[gr];`;
    fc += `[gr][halo]blend=all_mode=screen:all_opacity=0.70[v1];`;
    fc += `color=c=black:s=64x36:r=24:d=${D},format=gbrp,geq=r='255*pow(max(0\\,(Y-H*0.55)/(H*0.45))\\,2.0)*0.7':g='14*pow(max(0\\,(Y-H*0.55)/(H*0.45))\\,2.0)':b='18*pow(max(0\\,(Y-H*0.55)/(H*0.45))\\,2.0)',scale=${W}:${H}:flags=bicubic[under];`;
    fc += `[v1][under]blend=all_mode=screen:all_opacity=0.35[v2];`;
    fc += `[v2]format=yuv420p,eq=brightness='0.03*(${BEAT})-0.015':eval=frame,vignette=angle=PI/6,noise=alls=6:allf=t,lagfun=decay=0.5,format=yuv420p[v]`;
  } else if (look === 'SURREAL') {
    // the other one: a second, slightly larger, cold copy of everything, 0.42 s late, and a long afterimage on what moves
    fc += `[0:v]fps=24,scale=${W}:${H},format=gbrp,split=3[a][g0][h0];`;
    fc += `[g0]tpad=start_duration=0.42:start_mode=clone,trim=duration=${D},setpts=PTS-STARTPTS,scale=${even(W * 1.06)}:${even(H * 1.06)},crop=${W}:${H},colorchannelmixer=rr=0.55:gg=0.78:bb=1.15,gblur=sigma=2[g];`;
    fc += `[a][g]blend=all_mode=screen:all_opacity=0.20[ag];`;
    fc += `[h0]${halo('rr=0.82:gg=0.92:bb=1.0', '0.58', 6)}[halo];`;
    fc += `[ag]eq=contrast=1.16:saturation=1.30:gamma=1.10,colorbalance=rs=-0.05:gs=0.0:bs=0.10:rm=0.02:bm=0.02:rh=0.06:gh=0.0:bh=-0.04,${CURVE}[gr];`;
    fc += `[gr][halo]blend=all_mode=screen:all_opacity=0.60[v1];`;
    fc += `[v1]format=yuv420p,vignette=angle=PI/6,noise=alls=6:allf=t,lagfun=decay=0.82,format=yuv420p[v]`;
  } else {
    // BROKEN LIGHT: the light itself splits and trembles: wide warm bloom, a fine colour split on every edge, a shimmer
    fc += `[0:v]fps=24,scale=${W}:${H},format=gbrp,split=2[a][h0];`;
    fc += `[h0]${halo('rr=1.0:gg=0.82:bb=0.50', '0.50', 8)}[halo];`;
    fc += `[a]eq=contrast=1.14:saturation=1.50:gamma=1.10,colorbalance=rs=-0.04:gs=0.01:bs=0.08:rm=0.03:bm=-0.02:rh=0.09:gh=0.03:bh=-0.07,${CURVE}[gr];`;
    fc += `[gr][halo]blend=all_mode=screen:all_opacity=0.80[v1];`;
    fc += `[v1]format=yuv420p,eq=brightness='0.018*sin(2*PI*t*3.1)+0.012*sin(2*PI*t*7.3)':eval=frame,rgbashift=rh=-4:bh=4:rv=1:bv=-1,vignette=angle=PI/6,noise=alls=6:allf=t,lagfun=decay=0.4,format=yuv420p[v]`;
  }
  return fc;
}

/**
 * Full ffmpeg argument list: input -> finished file. The clip's own sound is copied when it has one.
 * The bitrate is capped so an 8 to 10 second cut stays under the 20 MB that Telegram accepts by link.
 */
export function dcutFinishArgs(input: string, output: string, look: DcutFinishLook, w: number, h: number, seconds: number): string[] {
  return [
    '-v', 'error', '-y', '-i', input,
    '-filter_complex', dcutFinishFilter(look, w, h, seconds),
    '-map', '[v]', '-map', '0:a?',
    '-t', sec(Math.max(1, seconds)),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-maxrate', '12M', '-bufsize', '24M', '-pix_fmt', 'yuv420p',
    '-c:a', 'copy', '-movflags', '+faststart', '-threads', '2',
    output,
  ];
}

/** One line for Telegram: what the look does, in plain words. */
export function dcutFinishLine(look: DcutFinishLook): string {
  if (look === 'FEVER COLOUR') return 'FEVER COLOUR: true black, crimson in the light and rising from the floor, the room pulsing like a heartbeat';
  if (look === 'SURREAL') return 'SURREAL: true black, a cold second self half a second behind, an afterimage on everything that moves';
  return 'BROKEN LIGHT: true black, wide warm bloom, the light splitting into colour on every edge and trembling';
}
