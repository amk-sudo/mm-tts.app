PAGE = """<!doctype html>
<html lang="my"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Myanmar TTS Engine</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar:wght@400;500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
 :root{--bg:#0a0c11;--card:#12161f;--line:#232a3a;--text:#e9ecf2;--muted:#8b93a7;--accent:#7c5cff;--accent2:#22d3ee;--ok:#34d399;--warn:#fbbf24}
 *{box-sizing:border-box}
 body{margin:0;background:radial-gradient(1100px 560px at 12% -10%,#1b2140 0%,var(--bg) 58%);
  color:var(--text);font-family:'Noto Sans Myanmar','Inter',system-ui,sans-serif;min-height:100vh}
 button,input,label,textarea,select{font-family:inherit}
 .wrap{max-width:900px;margin:0 auto;padding:40px 20px 64px}
 header{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}
 header h1{font-size:24px;margin:0;letter-spacing:-.02em}
 header h1 b{background:linear-gradient(90deg,var(--accent),var(--accent2));-webkit-background-clip:text;background-clip:text;color:transparent}
 header span{color:var(--muted);font-size:13px}
 .grid{display:grid;grid-template-columns:1fr;gap:18px;margin-top:22px}
 .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px}
 .card h2{font-size:12.5px;letter-spacing:.04em;color:var(--muted);margin:0 0 12px;font-weight:500}
 .engines{display:flex;gap:10px;flex-wrap:wrap}
 .engine{flex:1 1 240px;text-align:left;border:1px solid var(--line);background:#0e121a;border-radius:12px;padding:12px 14px;color:var(--text);cursor:pointer;transition:.15s}
 .engine:hover{border-color:#39415a}
 .engine.on{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset;background:linear-gradient(180deg,#1a1533,#0e121a)}
 .engine .name{font-size:15px;font-weight:600}
 .engine .note{font-size:11px;color:var(--muted);margin-top:5px;line-height:1.5}
 .badge{display:inline-block;font-size:10px;padding:2px 7px;border-radius:99px;margin-top:8px;letter-spacing:.03em}
 .badge.ok{background:rgba(52,211,153,.12);color:var(--ok);border:1px solid rgba(52,211,153,.3)}
 .badge.warn{background:rgba(251,191,36,.12);color:var(--warn);border:1px solid rgba(251,191,36,.3)}
 .voices{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:9px}
 .voice{border:1px solid var(--line);background:#0e121a;border-radius:10px;padding:10px 12px;color:var(--text);cursor:pointer;font-size:14px}
 .voice.on{border-color:var(--accent2);box-shadow:0 0 0 1px var(--accent2) inset}
 textarea{width:100%;min-height:140px;padding:13px;border-radius:12px;border:1px solid var(--line);background:#0e121a;color:var(--text);font-size:16px;line-height:1.75;resize:vertical}
 textarea:focus{outline:none;border-color:var(--accent)}
 .row{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin-top:14px}
 .field{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted)}
 .field input[type=number]{width:84px;padding:7px 9px;border-radius:8px;border:1px solid var(--line);background:#0e121a;color:var(--text)}
 .check{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--muted);cursor:pointer}
 button.go{margin-left:auto;padding:11px 24px;border:0;border-radius:11px;font-size:15px;font-weight:600;color:#fff;cursor:pointer;background:linear-gradient(135deg,var(--accent),#4f46e5)}
 button.go:disabled{opacity:.55;cursor:progress}
 .hidden{display:none}
 audio{width:100%;margin-top:16px;filter:invert(.92) hue-rotate(180deg)}
 .meta{display:flex;gap:14px;align-items:center;margin-top:10px;font-size:13px;color:var(--muted);flex-wrap:wrap}
 .meta a{color:var(--accent2);text-decoration:none}
 .bar{height:3px;background:#1b2130;border-radius:99px;overflow:hidden;margin-top:14px}
 .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--accent),var(--accent2));transition:width .4s}
 .hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
 .hist li{display:flex;gap:10px;align-items:center;font-size:13px;color:var(--muted);border-bottom:1px solid #1a2030;padding-bottom:8px}
 .hist b{color:var(--text);font-weight:500}
 .hist button{margin-left:auto;background:none;border:1px solid var(--line);color:var(--accent2);border-radius:8px;padding:5px 10px;cursor:pointer;font-size:12px}
 footer{margin-top:24px;font-size:12px;line-height:1.8;color:#6b7385}
 footer a{color:#8b93a7}
 .clone{border:1px dashed var(--line);border-radius:12px;padding:14px;margin-top:14px}
 .clone p{margin:0 0 10px;font-size:12px;color:var(--muted);line-height:1.6}
 .clone input[type=file]{font-size:12px;color:var(--muted)}
 .clone input[type=text]{width:100%;margin-top:10px;padding:9px 11px;border-radius:8px;border:1px solid var(--line);background:#0e121a;color:var(--text);font-size:13px}
</style></head><body>
<div class="wrap">
 <header>
  <h1>Myanmar TTS <b>Engine</b></h1>
  <span id="version"></span>
 </header>

 <div class="grid">
  <div class="card">
   <h2>Engine</h2>
   <div class="engines" id="engines"></div>
  </div>

  <div class="card">
   <h2>Voice</h2>
   <div class="voices" id="voices"></div>
   <div class="clone hidden" id="clone">
    <p>ကိုယ့်အသံ ကူးယူရန် — အသံ ၃–၅ စက္ကန့် (WAV) နှင့် အတိအကျ စာသားထည့်ပါ။</p>
    <input type="file" id="refFile" accept="audio/*">
    <input type="text" id="refText" placeholder="Reference audio ထဲက စာသား (မဖြစ်မနေ)">
   </div>
  </div>

  <div class="card">
   <h2>Text</h2>
   <textarea id="text">မင်္ဂလာပါ။ ဒီအသံက မြန်မာ TTS အင်ဂျင်က ထုတ်ပေးတာပါ။ ကျွန်တော် ၂၀၂၆ ခုနှစ်မှာ စကားပြောနေပါတယ်။</textarea>
   <div class="row">
    <div class="field hidden" id="speedField">အမြန်နှုန်း<input type="number" id="speed" value="1.0" min="0.5" max="2.0" step="0.1"></div>
    <div class="field hidden" id="stepsField">steps<input type="number" id="steps" value="50" min="4" max="64" step="1"></div>
    <label class="check"><input type="checkbox" id="norm" checked> ဂဏန်း ဖတ်ပုံပြောင်း</label>
    <button class="go" id="go">အသံ ထုတ်မယ်</button>
   </div>
   <div class="bar"><i id="bar"></i></div>
   <audio id="player" controls></audio>
   <div class="meta" id="meta"></div>
  </div>

  <div class="card">
   <h2>Recent</h2>
   <ul class="hist" id="hist"><li>မရှိသေးပါ</li></ul>
  </div>
 </div>

 <footer id="footer"></footer>
</div>
<script>
const S={engine:null,voice:null,engines:[],items:[]};
const $=id=>document.getElementById(id);

function el(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!==undefined)e.innerHTML=html;return e;}

function renderEngines(){
  const box=$('engines'); box.innerHTML='';
  S.engines.forEach(en=>{
    const b=el('button','engine'+(en.id===S.engine?' on':''));
    b.innerHTML='<div class="name">'+en.label+'</div><div class="note">'+en.note+'</div>'+
      '<span class="badge '+(en.commercial_use?'ok':'warn')+'">'+en.license+(en.commercial_use?' · commercial OK':' · non-commercial')+'</span>';
    b.onclick=()=>selectEngine(en.id);
    box.appendChild(b);
  });
}

function selectEngine(id){
  S.engine=id; const en=S.engines.find(e=>e.id===id);
  S.voice=en.voices[0].id;
  renderEngines(); renderVoices();
  $('clone').classList.toggle('hidden',!en.supports_cloning);
  $('speedField').classList.toggle('hidden',!en.supports_speed);
  $('stepsField').classList.toggle('hidden',!en.supports_cloning);
  $('norm').parentElement.classList.toggle('hidden',!en.id.startsWith('nara'));
}

function renderVoices(){
  const en=S.engines.find(e=>e.id===S.engine), box=$('voices'); box.innerHTML='';
  en.voices.forEach(v=>{
    const b=el('button','voice'+(v.id===S.voice?' on':''),v.label);
    b.onclick=()=>{S.voice=v.id;renderVoices();};
    box.appendChild(b);
  });
}

function renderFooter(){
  const parts=S.engines.map(en=>'<b>'+en.label+'</b> — '+en.license);
  $('footer').innerHTML='Engines: '+parts.join(' · ')+
   '<br>Nara Mini v1 by Nara contributors (<a href="https://naraaudio.app">naraaudio.app</a>), Apache 2.0 · '+
   'F5-TTS Burmese v2 (<a href="https://huggingface.co/freococo/F5-Myanmar-TTS">HF</a>), CC BY-NC 4.0 · '
   +'<a href="/download/myanmar-tts-1.0.apk">Android APK</a> · <a href="/design">Design spec</a>';
}

function renderHistory(){
  const box=$('hist');
  if(!S.items.length){box.innerHTML='<li>မရှိသေးပါ</li>';return;}
  box.innerHTML='';
  S.items.slice().reverse().forEach(it=>{
    const li=el('li');
    li.innerHTML='<b>'+it.voice+'</b> · '+it.dur+'s · '+(it.cached?'cache':'new')+
      ' <span style="opacity:.6">'+it.text.slice(0,38)+(it.text.length>38?'…':'')+'</span>';
    const b=el('button',null,'ဖွင့်'); b.onclick=()=>{ $('player').src=it.url; $('player').play(); };
    li.appendChild(b); box.appendChild(li);
  });
}

async function generate(){
  const go=$('go'),bar=$('bar'),meta=$('meta');
  const en=S.engines.find(e=>e.id===S.engine);
  const text=$('text').value.trim();
  if(!text){meta.textContent='စာသား ထည့်ပါ';return;}
  const refFile=$('refFile').files[0];
  const clone=en.supports_cloning&&refFile;

  go.disabled=true; bar.style.width='8%'; meta.textContent='တန်းစီနေသည်...';
  const t0=performance.now();
  try{
    let res;
    if(clone){
      const fd=new FormData();
      fd.append('text',text); fd.append('engine',S.engine); fd.append('voice',S.voice);
      fd.append('speed',$('speed').value); fd.append('steps',$('steps').value);
      fd.append('normalize_numbers','false');
      fd.append('ref_text',$('refText').value);
      fd.append('ref_audio',refFile);
      bar.style.width='35%'; meta.textContent='အသံ ကူးယူ ထုတ်လုပ်နေသည်...';
      res=await fetch('/v1/synthesize/clone',{method:'POST',body:fd});
    }else{
      const job=await (await fetch('/v1/jobs',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text,engine:S.engine,voice:S.voice,
          speed:parseFloat($('speed').value),steps:parseInt($('steps').value),
          normalize_numbers:$('norm').checked})})).json();
      bar.style.width='45%'; meta.textContent='ထုတ်လုပ်နေသည်...';
      let st=job;
      while(st.status==='queued'||st.status==='running'){
        await new Promise(r=>setTimeout(r,700));
        st=await (await fetch('/v1/jobs/'+job.id)).json();
      }
      if(st.status!=='done') throw new Error(st.error||st.status);
      bar.style.width='85%';
      res=await fetch('/v1/jobs/'+job.id+'/audio');
      res._cached=st.cached; res._dur=st.duration;
    }
    if(!res.ok) throw new Error((await res.json()).detail||res.statusText);
    const blob=await res.blob(), url=URL.createObjectURL(blob);
    const dur=res.headers.get('X-Duration')||res._dur||'?';
    const cached=(res.headers.get('X-Cache')==='hit')||!!res._cached;
    $('player').src=url; $('player').play();
    bar.style.width='100%';
    const secs=((performance.now()-t0)/1000).toFixed(2);
    meta.innerHTML='အသံ '+dur+' စက္ကန့် · ထုတ်လုပ်ချိန် '+secs+' စက္ကန့် · '+(cached?'cache မှ':'အသစ်')+
      ' · <a href="'+url+'" download="myanmar-tts-'+S.voice+'.wav">WAV ဒေါင်းလုပ်</a>';
    S.items.push({voice:S.voice,dur,text,url,cached}); renderHistory();
    setTimeout(()=>bar.style.width='0',1200);
  }catch(e){
    meta.textContent='Error: '+e.message; bar.style.width='0';
  }finally{ go.disabled=false; }
}

$('go').onclick=generate;
fetch('/v1/engines').then(r=>r.json()).then(list=>{
  S.engines=list; $('version').textContent='v'+list.length+' engines';
  selectEngine(list[0].id); renderFooter();
});
fetch('/v1/health').then(r=>r.json()).then(h=>{ $('version').textContent='v'+h.version+' · '+h.loaded.length+' engine loaded'; });
</script></body></html>"""
