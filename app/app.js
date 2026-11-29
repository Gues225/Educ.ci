/* Educ.ci — MVP app (offline-first, CP1 only) */
const DATA = window.EDUC_DATA;
const STORAGE_KEY = 'educ_state_v1';

/* ---------- state ---------- */
function defaultState(){
  const s = { palier:'CP1', obstacles:{} };
  DATA.obstacles.forEach(o => {
    const epr = {};
    o.epreuves.forEach(e => { epr[e.id] = { stars:0, mastery:0, done:false, attempts:0, lastScore:0 }; });
    s.obstacles[o.obstacle] = { epreuves:epr, done:false, unlocked: o.obstacle===1 };
  });
  return s;
}
function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw){ const s=JSON.parse(raw); if(s && s.obstacles) return s; }
  } catch(e){}
  const s = defaultState(); saveState(s); return s;
}
function saveState(s){ localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }

let state = loadState();
let current = { obstacle:null, epreuve:null, index:0, results:[] };

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
function speak(text){
  try {
    if('speechSynthesis' in window){
      const synth = window.speechSynthesis;
      const doSpeak = (attempt) => {
        try {
          const u = new SpeechSynthesisUtterance(text.length <= 2 ? (text + '. ' + text + '. ' + text + '.') : text);
          u.lang = 'fr-FR';
          u.rate = 0.8;
          u.pitch = 1.0;
          u.volume = 1.0;
          const voices = synth.getVoices();
          const fr = voices.find(v => v.lang && v.lang.toLowerCase().startsWith('fr'));
          if(fr) u.voice = fr;
          u.onend = () => {};
          u.onerror = (e) => { if(attempt < 2) setTimeout(()=>doSpeak(attempt+1), 200); };
          synth.speak(u);
        } catch(e){ if(attempt < 2) setTimeout(()=>doSpeak(attempt+1), 200); }
      };
      // avoid cancel() which can drop the next speak on some browsers
      if(synth.speaking){ synth.cancel(); }
      if(synth.getVoices().length === 0){
        synth.onvoiceschanged = () => { doSpeak(0); synth.onvoiceschanged = null; };
        setTimeout(()=>doSpeak(0), 400);
      } else {
        doSpeak(0);
      }
    }
  } catch(e){ console.warn('TTS error', e); }
}
function starsStr(n){ return '★'.repeat(n) + '☆'.repeat(3-n); }
function totalStars(){
  let t=0;
  Object.values(state.obstacles).forEach(o => Object.values(o.epreuves).forEach(e=> t+=e.stars));
  return t;
}
function updateTopStars(){ $('topStars').textContent = '★ ' + totalStars(); }

/* ---------- navigation ---------- */
function showView(name){
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  $('view'+name.charAt(0).toUpperCase()+name.slice(1)).classList.add('active');
  document.querySelectorAll('.bottomnav button').forEach(b=>b.classList.toggle('active', b.dataset.view===name));
}
document.querySelectorAll('.bottomnav button').forEach(b=>{
  b.addEventListener('click', ()=> showView(b.dataset.view));
});

/* ---------- map ---------- */
const VILLAGES = [
  {id:'PS', name:'Petite section', sub:'Couleurs et formes', locked:true},
  {id:'MS', name:'Moyenne section', sub:'Compter et écouter', locked:true},
  {id:'GS', name:'Grande section', sub:'Sons et syllabes', locked:true},
  {id:'CP1', name:'CP1', sub:'Les premières syllabes', locked:false, playable:true},
  {id:'CP2', name:'CP2', sub:'Lecture courante', locked:true},
  {id:'CE1', name:'CE1', sub:'Récits et opérations', locked:true},
  {id:'CE2', name:'CE2', sub:'Grammaire et problèmes', locked:true},
  {id:'CM1', name:'CM1', sub:'Fractions et conjugaison', locked:true},
  {id:'CM2', name:'CM2', sub:'Synthèse et brevet', locked:true},
];
function renderMap(){
  const c = $('mapContainer'); c.innerHTML='';
  VILLAGES.forEach((v,i)=>{
    const el = document.createElement('div');
    el.className = 'village' + (v.locked?' locked':'') + (v.playable && state.obstacles[1] && state.obstacles[1].done ? ' done':'');
    el.innerHTML = `<div class="icon">${v.playable?'📖':'🔒'}</div>
      <div><div class="name">${v.name}</div><div class="sub">${v.sub}</div></div>
      ${v.playable?`<div class="badge">${totalStars()}★</div>`:''}`;
    if(v.playable){
      el.addEventListener('click', ()=> openObstacleList());
    }
    c.appendChild(el);
    if(i < VILLAGES.length-1){ const cn=document.createElement('div'); cn.className='connector'; c.appendChild(cn); }
  });
  // MVP note
  const note = document.createElement('div');
  note.className='empty';
  note.textContent = 'MVP : seul le palier CP1 est jouable pour le test.';
  c.appendChild(note);
}
function openObstacleList(){
  showView('obstacle');
  $('backFromObstacle').onclick = ()=> showView('map');
  renderObstacleList();
}
function renderObstacleList(){
  const c = $('epreuveList'); c.innerHTML='';
  const obs = DATA.obstacles;
  $('obstacleTitle').textContent = 'CP1 — Le sentier';
  $('obstacleSub').textContent = '5 obstacles · 25 épreuves · 150 exercices';
  obs.forEach(o => {
    const ost = state.obstacles[o.obstacle];
    const unlocked = ost.unlocked;
    const done = ost.done;
    const stars = Object.values(ost.epreuves).reduce((a,e)=>a+e.stars,0);
    const maxStars = o.epreuves.length*3;
    const card = document.createElement('div');
    card.className = 'epreuve' + (unlocked?'':' locked') + (done?' done':'');
    card.innerHTML = `<div class="row">
      <div style="flex:1">
        <div class="title">Obstacle ${o.obstacle} — ${o.titre}</div>
        <div class="meta">${o.epreuves.length} épreuves · ${o.nb_exercices} exercices</div>
      </div>
      <div class="stars">${stars}★</div>
    </div>
    ${unlocked?`<button data-obs="${o.obstacle}">Jouer</button>`:''}`;
    c.appendChild(card);
  });
  c.querySelectorAll('button[data-obs]').forEach(b=>{
    b.addEventListener('click', ()=> openObstacle(Number(b.dataset.obs)));
  });
}

/* ---------- obstacle detail ---------- */
function openObstacle(obsId){
  current.obstacle = obsId;
  const o = DATA.obstacles.find(x=>x.obstacle===obsId);
  const ost = state.obstacles[obsId];
  $('obstacleTitle').textContent = `Obstacle ${obsId} — ${o.titre}`;
  $('obstacleSub').textContent = o.competence_fil_rouge;
  const c = $('epreuveList'); c.innerHTML='';
  o.epreuves.forEach(e => {
    const est = ost.epreuves[e.id];
    const locked = !est.unlocked && e.id !== o.epreuves[0].id && !ost.epreuves[o.epreuves[0].id].done;
    // unlock sequentially
    const idx = o.epreuves.indexOf(e);
    const prevDone = idx===0 || ost.epreuves[o.epreuves[idx-1].id].done;
    const isLocked = !prevDone && !est.done;
    const card = document.createElement('div');
    card.className = 'epreuve' + (isLocked?' locked':'') + (est.done?' done':'');
    card.innerHTML = `<div class="row">
      <div style="flex:1">
        <div class="title">${e.id} — ${e.titre}</div>
        <div class="meta">${e.exercices.length} exercices · ${e.duree_cible_min} min</div>
      </div>
      <div class="stars">${starsStr(est.stars)}</div>
    </div>
    ${!isLocked?`<button data-ep="${e.id}">${est.done?'Rejouer':'Commencer'}</button>`:''}`;
    c.appendChild(card);
  });
  c.querySelectorAll('button[data-ep]').forEach(b=>{
    b.addEventListener('click', ()=> startEpreuve(b.dataset.ep));
  });
}

/* ---------- exercise flow ---------- */
function startEpreuve(epId){
  current.epreuve = epId;
  current.index = 0;
  current.results = [];
  showView('exercise');
  $('backFromExercise').onclick = ()=> { openObstacle(current.obstacle); };
  renderExercise();
}
function currentObstacle(){ return DATA.obstacles.find(x=>x.obstacle===current.obstacle); }
function currentEpreuve(){ return currentObstacle().epreuves.find(e=>e.id===current.epreuve); }
function currentExercise(){ return currentEpreuve().exercices[current.index]; }

function renderExercise(){
  const ex = currentExercise();
  const host = $('exerciseHost');
  host.innerHTML = '';
  const total = currentEpreuve().exercices.length;
  const prog = document.createElement('div');
  prog.className='progress';
  prog.textContent = `Exercice ${current.index+1} / ${total}`;
  host.appendChild(prog);

  const q = document.createElement('div');
  q.className='q';
  q.textContent = ex.prompt;
  host.appendChild(q);

  // stimulus à lire (syllabe / mot / phrase) pour les exercices de lecture
  const stim = ex.syllabe_affichee || ex.mot_affiche || ex.phrase_affichee;
  if(stim){
    const box = document.createElement('div');
    box.style.cssText = 'margin:12px 0 18px;padding:18px;border-radius:16px;background:var(--bg);text-align:center;font-size:34px;font-weight:800;letter-spacing:.02em;color:var(--ink);border:2px solid rgba(23,18,15,.08)';
    box.textContent = stim;
    host.appendChild(box);
    // bouton audio pour lire le stimulus
    const ab = document.createElement('div');
    ab.className='prompt-audio';
    const btn = document.createElement('button');
    btn.className='audio-btn'; btn.textContent='🔊';
    btn.addEventListener('click', ()=> speak(stim));
    ab.appendChild(btn);
    const lbl = document.createElement('span');
    lbl.style.fontSize='16px'; lbl.style.color='var(--muted)';
    lbl.textContent = 'Écoute le mot';
    ab.appendChild(lbl);
    host.appendChild(ab);
  }
  if(ex.audio){
    const ab = document.createElement('div');
    ab.className='prompt-audio';
    const btn = document.createElement('button');
    btn.className='audio-btn'; btn.textContent='🔊';
    btn.addEventListener('click', ()=> speak(ex.audio));
    ab.appendChild(btn);
    const lbl = document.createElement('span');
    lbl.style.fontSize='18px'; lbl.style.color='var(--ink)'; lbl.style.fontWeight='700';
    lbl.textContent = 'Écoute : ' + ex.audio;
    ab.appendChild(lbl);
    host.appendChild(ab);
    // auto-speak once (may be blocked by browser until user gesture)
    setTimeout(()=> speak(ex.audio), 600);
  }

  const fb = document.createElement('div');
  fb.className='feedback';
  fb.id='feedback';

  const type = ex.type;
  if(type==='qcm_audio' || type==='qcm_texte'){
    const opts = document.createElement('div');
    opts.className='options';
    ex.options.forEach(o => {
      const b = document.createElement('button');
      b.className='opt'; b.textContent=o;
      b.addEventListener('click', ()=> handleChoice(b, o, ex.reponse));
      opts.appendChild(b);
    });
    host.appendChild(opts);
  } else if(type==='appariement'){
    renderPairing(host, ex);
  } else if(type==='glisser_deposer'){
    renderDrag(host, ex);
  } else if(type==='saisie_courte'){
    const inp = document.createElement('input');
    inp.className='answer'; inp.type='text'; inp.placeholder='Ta réponse…';
    inp.autocapitalize='none';
    host.appendChild(inp);
    const btn = document.createElement('button');
    btn.className='submit'; btn.textContent='Valider';
    btn.addEventListener('click', ()=> handleInput(inp.value.trim(), ex.reponse));
    host.appendChild(btn);
    inp.addEventListener('keydown', e=>{ if(e.key==='Enter') handleInput(inp.value.trim(), ex.reponse); });
  } else if(type==='comptage'){
    const opts = document.createElement('div');
    opts.className='options';
    ex.options.forEach(o => {
      const b = document.createElement('button');
      b.className='opt'; b.textContent=o;
      b.addEventListener('click', ()=> handleChoice(b, o, ex.reponse));
      opts.appendChild(b);
    });
    host.appendChild(opts);
  } else if(type==='trace'){
    const zone = document.createElement('div');
    zone.className='trace-zone';
    zone.textContent = ex.lettre || '?';
    host.appendChild(zone);
    const btn = document.createElement('button');
    btn.className='submit'; btn.textContent='J\'ai tracé ✓';
    btn.addEventListener('click', ()=> handleTrace(ex));
    host.appendChild(btn);
  }
  host.appendChild(fb);
  // allow first tap anywhere to trigger audio (browsers require user gesture)
  if(ex.audio){
    const once = () => { speak(ex.audio); host.removeEventListener('click', once); };
    host.addEventListener('click', once, { once: true });
  }
}

function handleChoice(btn, chosen, correct){
  const host = $('exerciseHost');
  const opts = host.querySelectorAll('.opt');
  opts.forEach(o=> o.disabled=true);
  const fb = $('feedback');
  if(chosen === correct){
    btn.classList.add('correct');
    fb.textContent = '✓ Bravo !';
    fb.className = 'feedback show ok';
    recordResult(true);
    setTimeout(nextOrFinish, 900);
  } else {
    btn.classList.add('wrong');
    opts.forEach(o=>{ if(o.textContent===correct) o.classList.add('correct'); });
    fb.textContent = '✗ ' + (currentExercise().indice || 'Essaie encore.');
    fb.className = 'feedback show ko';
    recordResult(false);
    // allow retry? spec: second try allowed. We'll just mark wrong and move on after delay
    setTimeout(nextOrFinish, 1600);
  }
}
function handleInput(val, correct){
  const fb = $('feedback');
  if(val.toLowerCase() === correct.toLowerCase()){
    fb.textContent='✓ Bravo !'; fb.className='feedback show ok';
    recordResult(true); setTimeout(nextOrFinish,900);
  } else {
    fb.textContent = '✗ ' + (currentExercise().indice || 'La réponse était : '+correct);
    fb.className = 'feedback show ko';
    recordResult(false); setTimeout(nextOrFinish,1600);
  }
}
function handleTrace(ex){
  const fb = $('feedback');
  fb.textContent='✓ Bien tracé !'; fb.className='feedback show ok';
  recordResult(true); setTimeout(nextOrFinish,900);
}
function recordResult(ok){
  current.results.push(ok);
}

function renderPairing(host, ex){
  // simple: show left items, tap to select, then tap right
  const zone = document.createElement('div');
  zone.className='pair-zone';
  const left = document.createElement('div');
  const right = document.createElement('div');
  left.style.display='flex'; left.style.flexDirection='column'; left.style.gap='8px';
  right.style.display='flex'; right.style.flexDirection='column'; right.style.gap='8px';
  let selectedLeft = null;
  const pairs = ex.paires;
  const leftItems = pairs.map(p=>p.gauche);
  const rightItems = pairs.map(p=>p.droite).sort(()=>Math.random()-.5);
  const matched = new Set();
  leftItems.forEach(l => {
    const b = document.createElement('button');
    b.className='pair-item'; b.textContent=l; b.dataset.side='L'; b.dataset.val=l;
    b.addEventListener('click', ()=>{
      if(matched.has(l)) return;
      host.querySelectorAll('.pair-item[data-side="L"]').forEach(x=>x.style.outline='none');
      host._selectedLeft = l; b.style.outline='3px solid var(--terra)';
    });
    left.appendChild(b);
  });
  rightItems.forEach(r => {
    const b = document.createElement('button');
    b.className='pair-item'; b.textContent=r; b.dataset.side='R'; b.dataset.val=r;
    b.addEventListener('click', ()=>{
      const selectedLeft = host._selectedLeft;
      if(!selectedLeft) return;
      const pair = pairs.find(p=>p.gauche===selectedLeft);
      const chosen = b.dataset.val;
      if(pair && pair.droite===chosen){
        matched.add(selectedLeft);
        const lb = [...host.querySelectorAll('.pair-item[data-side="L"]')].find(x=>x.dataset.val===selectedLeft);
        b.style.background='#E6F4EA'; b.style.color='#1E6B3A';
        if(lb){ lb.style.background='#E6F4EA'; lb.style.color='#1E6B3A'; }
        host._selectedLeft = null;
        if(matched.size===pairs.length){
          const fb=$('feedback'); fb.textContent='✓ Toutes les paires trouvées !'; fb.className='feedback show ok';
          recordResult(true); setTimeout(nextOrFinish,900);
        }
      } else {
        const fb=$('feedback'); fb.textContent='✗ '+(ex.indice||'Réessaie.'); fb.className='feedback show ko';
        recordResult(false);
        host._selectedLeft = null;
      }
    });
    right.appendChild(b);
  });
  zone.appendChild(left); zone.appendChild(right);
  host.appendChild(zone);
  const fb = $('feedback');
  if(fb){ fb.className='feedback'; }
}

function renderDrag(host, ex){
  const zone = document.createElement('div');
  zone.className='drag-zone';
  const items = [...ex.elements].sort(()=>Math.random()-.5);
  const chosen = [];
  const drop = document.createElement('div');
  drop.className='drop';
  items.forEach(it => {
    const chip = document.createElement('button');
    chip.className='chip'; chip.textContent=it;
    chip.addEventListener('click', ()=>{
      if(chip.disabled) return;
      chip.disabled=true; chip.style.opacity='.3';
      chosen.push(it);
      const c = document.createElement('span');
      c.textContent=it; c.style.fontWeight='700'; c.style.fontSize='18px';
      drop.appendChild(c);
      if(chosen.length===ex.elements.length){
        const ok = chosen.join('')===ex.cible || chosen.join(' ' )===ex.cible || chosen.join('-')===ex.cible;
        // flexible: compare joined without separator
        const joined = chosen.join('');
        const target = ex.cible.replace(/\s/g,'');
        if(joined===target){
          const fb=$('feedback'); fb.textContent='✓ Bravo !'; fb.className='feedback show ok';
          recordResult(true); setTimeout(nextOrFinish,900);
        } else {
          const fb=$('feedback'); fb.textContent='✗ '+(ex.indice||'La réponse était : '+ex.cible); fb.className='feedback show ko';
          recordResult(false); setTimeout(nextOrFinish,1600);
        }
      }
    });
    zone.appendChild(chip);
  });
  host.appendChild(zone);
  host.appendChild(drop);
  const fb = $('feedback');
  if(fb){ fb.className='feedback'; }
}

function nextOrFinish(){
  current.index++;
  if(current.index < currentEpreuve().exercices.length){
    renderExercise();
  } else {
    finishEpreuve();
  }
}

function finishEpreuve(){
  const epr = currentEpreuve();
  const ost = state.obstacles[current.obstacle];
  const est = ost.epreuves[current.epreuve];
  const correct = current.results.filter(Boolean).length;
  const total = current.results.length;
  const ratio = correct/total;
  let stars = 1;
  if(ratio >= 0.7) stars = 2;
  if(ratio >= 0.9 && current.results.every(Boolean)) stars = 3;
  // spec: 3 stars requires no hint used; we approximate by all-correct
  est.stars = Math.max(est.stars, stars);
  est.done = true;
  est.attempts += 1;
  est.lastScore = Math.round(ratio*100);
  // mastery update (simple): maîtrise' = maîtrise + k*(result - maîtrise), averaged
  const k = 0.35;
  const avg = ratio;
  est.mastery = Math.round(est.mastery + k*(avg*100 - est.mastery));
  saveState(state);
  updateTopStars();

  // unlock next epreuve
  const obs = currentObstacle();
  const idx = obs.epreuves.findIndex(e=>e.id===current.epreuve);
  if(idx < obs.epreuves.length-1){
    const nextId = obs.epreuves[idx+1].id;
    state.obstacles[current.obstacle].epreuves[nextId].unlocked = true;
  }
  // obstacle done if all epreuves done
  const allDone = obs.epreuves.every(e=> state.obstacles[current.obstacle].epreuves[e.id].done);
  if(allDone){
    state.obstacles[current.obstacle].done = true;
    // unlock next obstacle
    const nextObs = current.obstacle+1;
    if(state.obstacles[nextObs]){ state.obstacles[nextObs].unlocked = true; }
    saveState(state);
    showReward(obs, true);
  } else {
    saveState(state);
    showReward(obs, false);
  }
}

function showReward(obs, obstacleDone){
  updateTopStars();
  showView('reward');
  const host = $('rewardHost');
  host.innerHTML = '';
  if(obstacleDone){
    const epNum = current.obstacle;
    const title = document.createElement('h2');
    title.textContent = 'Obstacle franchi !';
    host.appendChild(title);
    const sub = document.createElement('div');
    sub.className='episode';
    sub.textContent = `Épisode ${epNum} débloqué`;
    host.appendChild(sub);
    // video
    const vid = document.createElement('video');
    vid.src = `../out/02-conte-ep0${epNum}.mp4`;
    vid.controls = true; vid.autoplay = true; vid.playsInline = true;
    host.appendChild(vid);
    const badge = document.createElement('div');
    badge.className='badge';
    badge.textContent = `Conte débloqué · épisode ${epNum} sur 5`;
    host.appendChild(badge);
    // fragment (image + phrase) — placeholder text
    const frag = document.createElement('div');
    frag.className='fragment';
    frag.textContent = `Fragment : « ${obs.epreuves[0].titre} » — une image du conte s'ajoute à ton carnet.`;
    host.appendChild(frag);
  } else {
    const title = document.createElement('h2');
    title.textContent = 'Épreuve réussie !';
    host.appendChild(title);
    const sub = document.createElement('div');
    sub.className='episode';
    sub.textContent = currentEpreuve().titre;
    host.appendChild(sub);
    const stars = document.createElement('div');
    stars.style.fontSize='32px'; stars.style.color='var(--gold)';
    const est = state.obstacles[current.obstacle].epreuves[current.epreuve];
    stars.textContent = starsStr(est.stars);
    host.appendChild(stars);
    const frag = document.createElement('div');
    frag.className='fragment';
    frag.textContent = `Fragment ajouté au carnet : une image et une phrase du conte.`;
    host.appendChild(frag);
  }
  const btn = document.createElement('button');
  btn.textContent = obstacleDone ? 'Retour à la carte' : 'Continuer';
  btn.addEventListener('click', ()=>{
    if(obstacleDone){ showView('map'); renderMap(); updateTopStars(); }
    else { openObstacle(current.obstacle); showView('obstacle'); }
  });
  host.appendChild(btn);
}

/* ---------- parent space ---------- */
function renderParent(){
  const host = $('parentHost'); host.innerHTML='';
  DATA.obstacles.forEach(o => {
    const ost = state.obstacles[o.obstacle];
    const p = document.createElement('div');
    p.className='parent';
    const stars = Object.values(ost.epreuves).reduce((a,e)=>a+e.stars,0);
    const done = Object.values(ost.epreuves).filter(e=>e.done).length;
    p.innerHTML = `<h3>Obstacle ${o.obstacle} — ${o.titre}</h3>
      <div class="row"><span>Épreuves terminées</span><span>${done}/${o.epreuves.length}</span></div>
      <div class="row"><span>Étoiles</span><span>${stars} / ${o.epreuves.length*3}</span></div>
      <div class="row"><span>Obstacle franchi</span><span>${ost.done?'Oui':'Non'}</span></div>
      <div class="row"><span>Épisode débloqué</span><span>${ost.done?'Oui':'Non'}</span></div>`;
    host.appendChild(p);
  });
  const tot = document.createElement('div');
  tot.className='parent';
  tot.innerHTML = `<h3>Total</h3>
    <div class="row"><span>Étoiles totales</span><span>${totalStars()}</span></div>
    <div class="row"><span>Obstacles franchis</span><span>${Object.values(state.obstacles).filter(o=>o.done).length}/5</span></div>`;
  host.appendChild(tot);
  const reset = document.createElement('button');
  reset.style.cssText='margin-top:12px;padding:10px 16px;border-radius:12px;background:#FDECEA;color:#A52714;font-weight:700;font-size:13px';
  reset.textContent='Réinitialiser la progression (test)';
  reset.addEventListener('click', ()=>{ if(confirm('Effacer toute la progression ?')){ localStorage.removeItem(STORAGE_KEY); state=defaultState(); saveState(state); renderMap(); renderParent(); updateTopStars(); }});
  host.appendChild(reset);
}

/* ---------- init ---------- */
document.addEventListener('DOMContentLoaded', ()=>{
  // ensure unlocked flags
  DATA.obstacles.forEach((o,i)=>{
    if(i===0) state.obstacles[o.obstacle].unlocked = true;
  });
  saveState(state);
  renderMap();
  updateTopStars();
  $('backFromObstacle').addEventListener('click', ()=>{ showView('map'); renderMap(); });
  $('backFromExercise').addEventListener('click', ()=>{ openObstacle(current.obstacle); showView('obstacle'); });
  // nav parent render
  document.querySelector('[data-view="parent"]').addEventListener('click', ()=>{ setTimeout(renderParent,50); });
});
