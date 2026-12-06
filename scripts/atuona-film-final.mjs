// "Between Compile and Run" — definitive build. Each clip is extended to fit its OWN stanza's
// voiceover (hold last frame), text + voice locked to the same clip, deliberate pace, real
// breaths, dark score low underneath. Outro card only after the last line finishes.
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const execFileP = promisify(execFile);

const CLIPS = '/home/ubuntu/atuona-compile/clips';
const W = '/home/ubuntu/atuona-compile/work';
const VODIR = '/home/ubuntu/atuona-compile/vo';
const OUTDIR = '/home/ubuntu/cto-aipa/data/atuona/films/out';
const MUSIC = '/home/ubuntu/cto-aipa/data/atuona/films/music/light-in-the-void-pixabay.mp3';
const FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf';
const FONT_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf';
const XFADE_D = 1.3, LEAD = 0.7, TAIL = 1.9, SPEED = 0.9;
const TITLE = 'BETWEEN COMPILE AND RUN', SUBTITLE = 'an underground poetry film';
function readEnvKey(n){ try { const l=fs.readFileSync('/home/ubuntu/cto-aipa/.env','utf8').split('\n').find(x=>x.startsWith(n+'=')); return l?l.slice(n.length+1).trim().replace(/^["']|["']$/g,''):''; } catch { return ''; } }
const KEY=(process.env.OPENAI_API_KEY||readEnvKey('OPENAI_API_KEY')).trim();

// [clip file, on-screen poem (line breaks), spoken line]  (atuona-base4 removed)
const SEQ = [
  ['atuona-base.mp4',  'Every moment\narrives already leaving —\na drop, then the place\nwhere the drop has been.', 'Every moment arrives already leaving — a drop, then the place where the drop has been.'],
  ['atuona-base1.mp4', 'We do not keep time.\nTime accumulates in us\nlike paint on canvas,\nlayer over layer.', 'We do not keep time. Time accumulates in us like paint on canvas, layer over layer.'],
  ['atuona-base2.mp4', 'Between compile and run\nthere is a second.\nPure. Naked.\nNobody knows yet.', 'Between compile and run there is a second. Pure. Naked. Nobody knows yet.'],
  ['atuona-base3.mp4', 'The hand remembers\nwhat the screen forgets —\nwarmth, weight,\nthe grain of the hour.', 'The hand remembers what the screen forgets — warmth, weight, the grain of the hour.'],
  ['atuona-base5.mp4', 'Somewhere a clock\nstill measures the old world\nin minutes\nnobody asked for.', 'Somewhere a clock still measures the old world in minutes nobody asked for.'],
  ['atuona-base6.mp4', 'Salt in the air.\nRed earth.\nThe first light\nis the first commit of the day.', 'Salt in the air. Red earth. The first light is the first commit of the day.'],
  ['atuona-base7.mp4', 'I loved you the way\none loves an error message —\nrepeated until\nit became a mantra.', 'I loved you the way one loves an error message — repeated until it became a mantra.'],
  ['atuona-base8.mp4', 'Gauguin’s shadow\nstill walks the black rock,\nlooking for the last\nclean canvas.', 'Gauguin’s shadow still walks the black rock, looking for the last clean canvas.'],
  ['_4yA81jD.mp4',     'The small machinery\nof staying:\nthe wrist, the watch,\ntick, tick, tick.', 'The small machinery of staying: the wrist, the watch, tick, tick, tick.'],
  ['7WX2HL3q.mp4',     'We are distributed now\nbetween servers, markets,\nmemory —\nthe soul, sharded.', 'We are distributed now between servers, markets, memory — the soul, sharded.'],
  ['cCLYn_93.mp4',     'Too much body.\nToo little distance.\nWe keep polishing\nwhat was already enough.', 'Too much body. Too little distance. We keep polishing what was already enough.'],
  ['ebNTs-gY.mp4',     'A one-day flower.\nRed, not black.\nIt knows\nwhat it is for.', 'A one-day flower. Red, not black. It knows what it is for.'],
  ['n4SJCtgK.mp4',     'The city breathes in glass.\nEvery window\na frame someone\nforgot to close.', 'The city breathes in glass. Every window a frame someone forgot to close.'],
  ['oOwWKWa3.mp4',     'Debug yourself\nuntil you compile.\nForgive the syntax\nof being human.', 'Debug yourself until you compile. Forgive the syntax of being human.'],
  ['vMdBxEcn.mp4',     'And if paradise exists,\nwe will not find it.\nWe will\ncommit it.', 'And if paradise exists, we will not find it. We will commit it.'],
  ['TfEHtOnu.mp4',     'Drops of moments.\nDrops, then the dark.\nDrops,\nthen the next light.', 'Drops of moments. Drops, then the dark. Drops, then the next light.'],
];

function stripMd(s){ return (s||'').replace(/\r/g,'').replace(/[*_`]+/g,''); }
function wrap(s,maxCols,maxLines){ const out=[]; for(const raw of stripMd(s).split('\n')){ const words=raw.trim().split(/\s+/).filter(Boolean); if(!words.length){out.push('');continue;} let cur=''; for(const w of words){ if(cur&&(cur.length+1+w.length)>maxCols){out.push(cur);cur=w;} else cur=cur?`${cur} ${w}`:w; } if(cur)out.push(cur);} while(out.length&&out[out.length-1]==='')out.pop(); while(out.length&&out[0]==='')out.shift(); return out.slice(0,maxLines).join('\n'); }
async function dur(f){ try { const {stdout}=await execFileP('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',f]); const d=parseFloat(stdout.trim()); return d>0?d:5; } catch { return 5; } }
async function tts(text,out){ const body=out+'.json'; fs.writeFileSync(body,JSON.stringify({model:'tts-1',voice:'onyx',input:text,response_format:'mp3',speed:SPEED})); let last=''; for(let a=0;a<4;a++){ try { await execFileP('curl',['-sS','--fail-with-body','-m','60','-o',out,'https://api.openai.com/v1/audio/speech','-H',`Authorization: Bearer ${KEY}`,'-H','Content-Type: application/json','-d',`@${body}`],{timeout:70000}); if(fs.existsSync(out)&&fs.statSync(out).size>1000){try{fs.unlinkSync(body);}catch{} return;} last='small'; } catch(e){ last='curl '+(e&&e.code!=null?e.code:'?'); } await new Promise(r=>setTimeout(r,2000)); } try{fs.unlinkSync(body);}catch{} throw new Error('tts '+last); }

async function makeCard(title,sub,outFile,d){ const tFile=outFile+'_t.txt'; fs.writeFileSync(tFile,wrap(title,24,3)); let draw=`drawtext=fontfile=${FONT_BOLD}:textfile=${tFile}:expansion=none:fontcolor=white:fontsize=56:line_spacing=12:x=(w-text_w)/2:y=(h-text_h)/2-28`; if(sub){const sFile=outFile+'_s.txt';fs.writeFileSync(sFile,wrap(sub,48,2));draw+=`,drawtext=fontfile=${FONT}:textfile=${sFile}:expansion=none:fontcolor=0xBBBBBB:fontsize=26:line_spacing=8:x=(w-text_w)/2:y=(h/2)+40`;} const vf=`${draw},fade=t=in:st=0:d=0.8,fade=t=out:st=${(d-0.8).toFixed(2)}:d=0.8,format=yuv420p`; await execFileP('ffmpeg',['-y','-f','lavfi','-i',`color=c=black:s=1280x720:r=30:d=${d.toFixed(2)}`,'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=44100','-filter_complex',`[0:v]${vf}[v]`,'-map','[v]','-map','1:a','-t',d.toFixed(2),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2',outFile],{maxBuffer:1<<26,timeout:60000}); return outFile; }

async function main(){
  fs.mkdirSync(W,{recursive:true}); fs.mkdirSync(VODIR,{recursive:true}); fs.mkdirSync(OUTDIR,{recursive:true});
  const seq=[]; const clipMeta=[]; // {clipDur, vd}
  seq.push(await makeCard(TITLE,SUBTITLE,path.join(W,'card_intro.mp4'),4.0));

  for(let i=0;i<SEQ.length;i++){
    const [name,poem]=SEQ[i];
    const src=path.join(CLIPS,name);
    const voFile=path.join(VODIR,`cvo_${String(i).padStart(2,'0')}.mp3`);
    if(!(fs.existsSync(voFile)&&fs.statSync(voFile).size>1000)) await tts(SEQ[i][2],voFile);
    const vd=await dur(voFile);
    const nat=await dur(src);
    const clipDur=Math.max(nat, LEAD+vd+TAIL);
    const factor=(clipDur/nat).toFixed(5);   // SLOW the clip to fill its time — motion never freezes
    const txt=path.join(W,`p_${i}.txt`); fs.writeFileSync(txt,wrap(poem,50,7));
    const fo=(clipDur-1.0).toFixed(2);
    const alpha=`if(lt(t,0.7),t/0.7,if(gt(t,${fo}),max(0,(${clipDur.toFixed(2)}-t)/1.0),1))`;
    const draw=`,drawtext=fontfile=${FONT}:textfile=${txt}:expansion=none:fontcolor=white:fontsize=22:line_spacing=6:box=1:boxcolor=black@0.5:boxborderw=14:x=(w-text_w)/2:y=h-text_h-30:alpha='${alpha}'`;
    const vf=`scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:black,setpts=${factor}*PTS,fps=30,format=yuv420p${draw}`;
    const clip=path.join(W,`fc_${String(i).padStart(2,'0')}.mp4`);
    await execFileP('ffmpeg',['-y','-i',src,'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=44100','-filter_complex',`[0:v]${vf}[v]`,'-map','[v]','-map','1:a','-t',clipDur.toFixed(2),'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2',clip],{maxBuffer:1<<26,timeout:150000});
    seq.push(clip); clipMeta.push({clipDur,vd}); process.stderr.write(`clip ${i+1}/${SEQ.length} ${name} dur=${clipDur.toFixed(1)} vo=${vd.toFixed(1)}\n`);
  }
  seq.push(await makeCard('ATUONA','poems · Elena Revicheva',path.join(W,'card_outro.mp4'),4.2));

  // seg durations + each clip's start in the crossfade timeline; VO at clipStart+LEAD
  const durs=[]; for(const c of seq) durs.push(await dur(c));
  const segStart=k=>{ let s=0; for(let i=0;i<k;i++) s+=durs[i]; return Math.max(0,s-k*XFADE_D); };
  const voAt=[]; for(let j=0;j<SEQ.length;j++) voAt.push(+(segStart(j+1)+LEAD).toFixed(2));

  // crossfade chain
  const inputs=seq.flatMap(c=>['-i',c]); let fc=''; let vlab='0:v',alab='0:a',merged=durs[0];
  for(let k=1;k<seq.length;k++){ const ofs=Math.max(0,merged-XFADE_D).toFixed(3); fc+=`[${vlab}][${k}:v]xfade=transition=fade:duration=${XFADE_D}:offset=${ofs}[vc${k}];`; fc+=`[${alab}][${k}:a]acrossfade=d=${XFADE_D}[ac${k}];`; vlab=`vc${k}`; alab=`ac${k}`; merged+=durs[k]-XFADE_D; }
  const body=path.join(W,'fbody.mp4');
  await execFileP('ffmpeg',['-y',...inputs,'-filter_complex',fc.replace(/;$/,''),'-map',`[${vlab}]`,'-map',`[${alab}]`,'-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-ar','44100','-ac','2',body],{maxBuffer:1<<27,timeout:300000});

  // mix: low music (ducked) + each voice line at its clip
  const LEN=await dur(body);
  let mf=`[1:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.30,afade=t=in:st=0:d=2,afade=t=out:st=${(LEN-3).toFixed(2)}:d=3[music];`;
  const vl=[];
  voAt.forEach((t,k)=>{ const idx=k+2; mf+=`[${idx}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(t*1000)}:all=1[v${k}];`; vl.push(`[v${k}]`); });
  mf+=`${vl.join('')}amix=inputs=${vl.length}:normalize=0:dropout_transition=0,volume=1.9,asplit=2[vsc][vmix];`;
  mf+=`[music][vsc]sidechaincompress=threshold=0.02:ratio=10:attack=5:release=300[ducked];`;
  mf+=`[ducked][vmix]amix=inputs=2:normalize=0:dropout_transition=0[premix];[premix]loudnorm=I=-16:TP=-1.5:LRA=11[a]`;
  const mixIn=['-i',body,'-stream_loop','-1','-i',MUSIC]; SEQ.forEach((_,k)=>mixIn.push('-i',path.join(VODIR,`cvo_${String(k).padStart(2,'0')}.mp3`)));
  const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
  const final=path.join(OUTDIR,`between-compile-and-run-${stamp}.mp4`);
  process.stderr.write('final mix...\n');
  await execFileP('ffmpeg',['-y','-v','error',...mixIn,'-filter_complex',mf,'-map','0:v','-map','[a]','-t',LEN.toFixed(2),'-c:v','copy','-c:a','aac','-ar','44100','-b:a','192k',final],{maxBuffer:1<<27,timeout:240000});
  console.log(`DONE ${path.basename(final)} (${(fs.statSync(final).size/1e6).toFixed(1)}MB, ${LEN.toFixed(0)}s)`);
}
main().catch(e=>{ console.error('FAIL:', e.stderr?String(e.stderr).slice(-400):e.message); process.exit(1); });
