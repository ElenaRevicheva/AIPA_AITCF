// Add a deliberate spoken voiceover (OpenAI onyx, slowed) to the cached "Between Compile
// and Run" body: stanzas read one at a time with a real breath between, music low underneath,
// and the film gently extended (slow-mo visuals) so nothing is rushed.
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
const execFileP = promisify(execFile);

const W = '/home/ubuntu/atuona-compile/work';
const VODIR = '/home/ubuntu/atuona-compile/vo';
const BODY = path.join(W, 'body.mp4');
const MUSIC = '/home/ubuntu/cto-aipa/data/atuona/films/music/light-in-the-void-pixabay.mp3';
const OUTDIR = '/home/ubuntu/cto-aipa/data/atuona/films/out';
const SPEED = 0.9;   // OpenAI TTS speed — < 1 = more deliberate, natural (no pitch change)
const GAP = 1.6;     // seconds of silence between stanzas
const START = 3.0;
function readEnvKey(n){ try { const l=fs.readFileSync('/home/ubuntu/cto-aipa/.env','utf8').split('\n').find(x=>x.startsWith(n+'=')); return l?l.slice(n.length+1).trim().replace(/^["']|["']$/g,''):''; } catch { return ''; } }
const KEY=(process.env.OPENAI_API_KEY||readEnvKey('OPENAI_API_KEY')).trim();

const STANZAS = [
  'Every moment arrives already leaving — a drop, then the place where the drop has been.',
  'We do not keep time. Time accumulates in us like paint on canvas, layer over layer.',
  'Between compile and run there is a second. Pure. Naked. Nobody knows yet.',
  'The hand remembers what the screen forgets — warmth, weight, the grain of the hour.',
  'Somewhere a clock still measures the old world in minutes nobody asked for.',
  'Salt in the air. Red earth. The first light is the first commit of the day.',
  'I loved you the way one loves an error message — repeated until it became a mantra.',
  'Gauguin’s shadow still walks the black rock, looking for the last clean canvas.',
  'The small machinery of staying: the wrist, the watch, tick, tick, tick.',
  'We are distributed now between servers, markets, memory — the soul, sharded.',
  'Too much body. Too little distance. We keep polishing what was already enough.',
  'A one-day flower. Red, not black. It knows what it is for.',
  'The city breathes in glass. Every window a frame someone forgot to close.',
  'Debug yourself until you compile. Forgive the syntax of being human.',
  'And if paradise exists, we will not find it. We will commit it.',
  'Drops of moments. Drops, then the dark. Drops, then the next light.',
];

async function dur(f){ try { const {stdout}=await execFileP('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',f]); const d=parseFloat(stdout.trim()); return d>0?d:5; } catch { return 5; } }

async function tts(text,out){
  const body=out+'.json'; fs.writeFileSync(body,JSON.stringify({model:'tts-1',voice:'onyx',input:text,response_format:'mp3',speed:SPEED}));
  let last='';
  for(let a=0;a<4;a++){
    try { await execFileP('curl',['-sS','--fail-with-body','-m','60','-o',out,'https://api.openai.com/v1/audio/speech','-H',`Authorization: Bearer ${KEY}`,'-H','Content-Type: application/json','-d',`@${body}`],{timeout:70000});
      if(fs.existsSync(out)&&fs.statSync(out).size>1000){ try{fs.unlinkSync(body);}catch{} return; } last='small'; }
    catch(e){ last='curl '+(e&&e.code!=null?e.code:'?'); }
    await new Promise(r=>setTimeout(r,2000));
  }
  try{fs.unlinkSync(body);}catch{} throw new Error('tts failed: '+last);
}

async function main(){
  fs.mkdirSync(VODIR,{recursive:true});
  const vo=[];
  for(let j=0;j<STANZAS.length;j++){
    const out=path.join(VODIR,`cvo_${String(j).padStart(2,'0')}.mp3`);
    if(!(fs.existsSync(out)&&fs.statSync(out).size>1000)) await tts(STANZAS[j],out);
    vo.push({file:out, d: await dur(out)});
    await new Promise(r=>setTimeout(r,150));
  }
  // sequence stanzas with a real breath between; never overlap
  let tcur=START;
  vo.forEach((v,j)=>{ v.t=+tcur.toFixed(2); tcur+=v.d+GAP; process.stderr.write(`vo ${j+1}/${vo.length} @${v.t}s d=${v.d.toFixed(1)}\n`); });
  const narrationEnd=tcur-GAP;

  const LEN=await dur(BODY);
  const targetLen=Math.max(LEN, +(narrationEnd+2.0).toFixed(2));
  const factor=(targetLen/LEN).toFixed(4);
  process.stderr.write(`film ${LEN.toFixed(1)}s -> ${targetLen.toFixed(1)}s (x${factor} slow-mo), narration ends ${narrationEnd.toFixed(1)}s\n`);

  // gently extend visuals to fit the deliberate narration
  const slowBody=path.join(W,'slow_body.mp4');
  await execFileP('ffmpeg',['-y','-v','error','-i',BODY,'-filter:v',`setpts=${factor}*PTS`,'-an','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p',slowBody],{maxBuffer:1<<27,timeout:240000});

  // mix: low music (side-chain ducked), voice clearly on top, soft fades
  let fc=`[1:a]aformat=sample_rates=44100:channel_layouts=stereo,volume=0.30,afade=t=in:st=0:d=2,afade=t=out:st=${(targetLen-3).toFixed(2)}:d=3[music];`;
  const vlabs=[];
  vo.forEach((v,k)=>{ const idx=k+2; fc+=`[${idx}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(v.t*1000)}:all=1[v${k}];`; vlabs.push(`[v${k}]`); });
  fc+=`${vlabs.join('')}amix=inputs=${vlabs.length}:normalize=0:dropout_transition=0,volume=1.9,asplit=2[vsc][vmix];`;
  fc+=`[music][vsc]sidechaincompress=threshold=0.02:ratio=10:attack=5:release=300[ducked];`;
  fc+=`[ducked][vmix]amix=inputs=2:normalize=0:dropout_transition=0[premix];`;
  fc+=`[premix]loudnorm=I=-16:TP=-1.5:LRA=11[a]`;

  const inputs=['-i',slowBody,'-stream_loop','-1','-i',MUSIC]; vo.forEach(v=>inputs.push('-i',v.file));
  const stamp=new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);
  const final=path.join(OUTDIR,`between-compile-and-run-${stamp}.mp4`);
  process.stderr.write('mixing voiceover + score...\n');
  await execFileP('ffmpeg',['-y','-v','error',...inputs,'-filter_complex',fc,'-map','0:v','-map','[a]','-t',targetLen.toFixed(2),'-c:v','copy','-c:a','aac','-ar','44100','-b:a','192k',final],{maxBuffer:1<<27,timeout:240000});
  console.log(`DONE ${path.basename(final)} (${(fs.statSync(final).size/1e6).toFixed(1)}MB, ${targetLen.toFixed(0)}s)`);
}
main().catch(e=>{ console.error('VO FAIL:', e.stderr?String(e.stderr).slice(-400):e.message); process.exit(1); });
