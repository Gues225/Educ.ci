/* Educ.ci — MVP app (offline-first, CP1 only) */
const DATA = window.EDUC_DATA;
const STORAGE_KEY = 'educ_state_v1';
const APP_VERSION = '1.1.1';

/* ---------- state ---------- */
function defaultState(){
  const s = { palier:'CP1', obstacles:{}, meta:{ created:Date.now(), sessions:0, lastSession:null, history:[] } };
  DATA.obstacles.forEach(o => {
    const epr = {};
    o.epreuves.forEach(e => { epr[e.id] = { stars:0, mastery:0, done:false, attempts:0, lastScore:0 }; });
    s.obstacles[o.obstacle] = { epreuves:epr, done:false, unlocked: o.obstacle===1 };
  });
  return s;
}
function mergeState(stored){
  const base = defaultState();
  if(!stored || !stored.obstacles) return base;
  if(stored.meta && typeof stored.meta === 'object'){
    base.meta.created = Number(stored.meta.created) || base.meta.created;
    base.meta.sessions = Math.max(0, Number(stored.meta.sessions) || 0);
    base.meta.lastSession = stored.meta.lastSession || null;
    base.meta.history = Array.isArray(stored.meta.history) ? stored.meta.history.slice(-300) : [];
  }
  for(const key of Object.keys(base.obstacles)){
    const old = stored.obstacles[key];
    if(!old) continue;
    base.obstacles[key].done = !!old.done;
    base.obstacles[key].unlocked = !!old.unlocked || key === '1';
    const oldEpr = old.epreuves || {};
    for(const eid of Object.keys(base.obstacles[key].epreuves)){
      const se = oldEpr[eid];
      if(!se) continue;
      const t = base.obstacles[key].epreuves[eid];
      t.stars = Math.min(3, Math.max(0, Number(se.stars) || 0));
      t.mastery = Math.min(100, Math.max(0, Number(se.mastery) || 0));
      t.done = !!se.done;
      t.attempts = Math.max(0, Number(se.attempts) || 0);
      t.lastScore = Math.min(100, Math.max(0, Number(se.lastScore) || 0));
    }
  }
  return base;
}
function loadState(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw){ return mergeState(JSON.parse(raw)); }
  } catch(e){}
  const s = defaultState(); saveState(s); return s;
}
let storageFull = false;
function saveState(s){
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    storageFull = false;
  } catch(e){
    // quota atteint ou stockage désactivé : on continue la session en mémoire
    storageFull = true;
  }
}

let state = loadState();
let current = { obstacle:null, epreuve:null, index:0, results:[], answered:false };

// point d'entrée pour les tests automatisés (aucun effet sur l'interface)
window.EDUC_DEBUG = {
  DATA,
  get state(){ return state; },
  get current(){ return current; },
  totalStars,
  jump(epId, idx = 0){
    const [o] = String(epId).split('.');
    current.obstacle = Number(o);
    current.epreuve = epId;
    current.index = idx;
    current.results = [];
    current.answered = false;
    current.startedAt = Date.now();
    showView('exercise');
    renderExercise();
  },
  reward(obsIndex, done){ current.obstacle = obsIndex; showReward(DATA.obstacles[obsIndex - 1], !!done); },
  save(){ saveState(state); },
  refresh(){ renderMap(); renderCarnet(); renderParent(); updateTopStars(); },
};

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);

/* ---------- audio ----------
   1) clip MP3 enregistré (fiable, sortie haut-parleur, hors-ligne)
   2) synthèse vocale du navigateur en secours                            */
let audioPlayer = null;
function playRecorded(text){
  const src = window.EDUC_AUDIO && window.EDUC_AUDIO[text];
  if(!src) return false;
  try {
    if(audioPlayer){ audioPlayer.pause(); audioPlayer.currentTime = 0; }
    audioPlayer = new Audio(src);
    audioPlayer.preload = 'auto';
    audioPlayer.volume = 1;
    const p = audioPlayer.play();
    if(p && typeof p.catch === 'function') p.catch(()=> speakTTS(text));
    return true;
  } catch(e){ return false; }
}
function speakTTS(text){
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
          u.onerror = () => { if(attempt < 2) setTimeout(()=>doSpeak(attempt+1), 200); };
          synth.speak(u);
        } catch(e){ if(attempt < 2) setTimeout(()=>doSpeak(attempt+1), 200); }
      };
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
function speak(text){ if(!playRecorded(text)) speakTTS(text); }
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
  const cp1Done = Object.values(state.obstacles).filter(o=>o.done).length === DATA.obstacles.length;
  VILLAGES.forEach((v,i)=>{
    const el = document.createElement('div');
    el.className = 'village' + (v.locked?' locked':'') + (v.playable && cp1Done ? ' done':'');
    el.innerHTML = `<div class="icon">${v.playable?'📖':'🔒'}</div>
      <div><div class="name">${v.name}</div><div class="sub">${v.sub}</div></div>
      ${v.playable?`<div class="badge">${totalStars()}★</div>`:''}`;
    if(v.playable){
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', `${v.name} — ${v.sub}. ${totalStars()} étoiles. Ouvrir le sentier.`);
      const open = () => openObstacleList();
      el.addEventListener('click', open);
      el.addEventListener('keydown', e => {
        if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(); }
      });
    } else {
      el.setAttribute('aria-label', `${v.name} — ${v.sub}. Bientôt disponible.`);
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
const FRAGMENTS = [
  { n:1, titre:"Le départ", phrase:"Ananzè partit. Ses huit pattes ne tremblaient pas.", img:"../out/posters/02-conte-ep01.png" },
  { n:2, titre:"La rivière", phrase:"Ananzè tissa un fil d'argent et marcha sur l'eau.", img:"../out/posters/02-conte-ep02.png" },
  { n:3, titre:"Le génie", phrase:"Le génie sourit : « Tu es différente des autres. »", img:"../out/posters/02-conte-ep03.png" },
  { n:4, titre:"Le serpent", phrase:"Le serpent se réveilla. Trop tard.", img:"../out/posters/02-conte-ep04.png" },
  { n:5, titre:"Le tambour", phrase:"Ananzè sourit. Elle n'avait plus faim.", img:"../out/posters/02-conte-ep05.png" },
];

function renderCarnet(){
  const host = $('carnetHost');
  host.innerHTML = '';
  let unlocked = 0;
  FRAGMENTS.forEach(f => {
    const done = !!(state.obstacles[f.n] && state.obstacles[f.n].done);
    if(done) unlocked++;
    const card = document.createElement('div');
    card.className = 'fragment-card' + (done ? '' : ' locked');
    if(done){
      const img = document.createElement('img');
      img.src = f.img; img.alt = 'Image du conte, épisode ' + f.n; img.loading = 'lazy';
      card.appendChild(img);
      const body = document.createElement('div');
      body.className = 'fc-body';
      body.innerHTML = `<div class="fc-kicker">Épisode ${f.n} sur 5 · ${f.titre}</div>
        <div class="fc-phrase">« ${f.phrase} »</div>`;
      card.appendChild(body);
    } else {
      const lock = document.createElement('div');
      lock.className = 'fc-lock';
      lock.textContent = '🔒';
      card.appendChild(lock);
      const body = document.createElement('div');
      body.className = 'fc-body';
      body.innerHTML = `<div class="fc-kicker">Épisode ${f.n} sur 5</div>
        <div class="fc-phrase">Termine l'obstacle ${f.n} pour révéler ce fragment.</div>`;
      card.appendChild(body);
    }
    host.appendChild(card);
  });
  const note = document.createElement('div');
  note.className = 'empty';
  note.textContent = `${unlocked} fragment${unlocked > 1 ? 's' : ''} sur 5`;
  host.appendChild(note);
}

function openObstacleList(){
  current.obstacle = null;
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
  current.answered = false;
  current.startedAt = Date.now();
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
  current.answered = false; // un seul enregistrement par exercice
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
    box.className = 'stimulus';
    box.textContent = stim;
    host.appendChild(box);
    // bouton audio pour lire le stimulus
    const kind = ex.syllabe_affichee ? 'la syllabe' : (ex.mot_affiche ? 'le mot' : 'la phrase');
    const ab = document.createElement('div');
    ab.className='prompt-audio';
    const btn = document.createElement('button');
    btn.className='audio-btn'; btn.textContent='🔊';
    btn.setAttribute('aria-label', 'Écouter ' + kind);
    btn.addEventListener('click', ()=> speak(stim));
    ab.appendChild(btn);
    const lbl = document.createElement('span');
    lbl.className = 'audio-label';
    lbl.textContent = 'Écouter ' + kind;
    ab.appendChild(lbl);
    host.appendChild(ab);
  }
  if(ex.audio){
    const ab = document.createElement('div');
    ab.className='prompt-audio';
    const btn = document.createElement('button');
    btn.className='audio-btn'; btn.textContent='🔊';
    // ne jamais nommer le son : c'est souvent la réponse de l'exercice
    btn.setAttribute('aria-label', 'Écouter le son');
    btn.addEventListener('click', ()=> speak(ex.audio));
    ab.appendChild(btn);
    const lbl = document.createElement('span');
    lbl.className = 'audio-label';
    lbl.textContent = 'Écouter le son';
    ab.appendChild(lbl);
    host.appendChild(ab);
    // tentative de lecture automatique (peut être bloquée sans geste utilisateur)
    setTimeout(()=> speak(ex.audio), 600);
  }

  const fb = document.createElement('div');
  fb.className='feedback';
  fb.id='feedback';
  fb.setAttribute('aria-live', 'polite');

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
    renderTrace(host, ex);
  }
  host.appendChild(fb);
}

function handleChoice(btn, chosen, correct){
  if(current.answered) return;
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
  if(current.answered) return;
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
  if(current.answered) return;
  const fb = $('feedback');
  fb.textContent='✓ Bien tracé !'; fb.className='feedback show ok';
  recordResult(true); setTimeout(nextOrFinish,900);
}
function recordResult(ok){
  if(current.answered) return false;
  current.answered = true;
  current.results.push(ok);
  return true;
}

function renderTrace(host, ex){
  const wrap = document.createElement('div');
  wrap.className = 'trace-wrap';
  const canvas = document.createElement('canvas');
  canvas.className = 'trace-canvas';
  canvas.setAttribute('aria-label', 'Zone de tracé de la lettre ' + (ex.lettre || ''));
  wrap.appendChild(canvas);
  const hint = document.createElement('div');
  hint.className = 'trace-hint';
  hint.textContent = 'Trace avec ton doigt dans le cadre';
  wrap.appendChild(hint);
  const srHint = document.createElement('span');
  srHint.className = 'sr-only';
  srHint.id = 'traceHelp';
  srHint.textContent = 'Au clavier, utilise les flèches pour tracer, puis Entrée pour valider.';
  wrap.appendChild(srHint);
  canvas.setAttribute('aria-describedby', 'traceHelp');
  host.appendChild(wrap);

  let ctx = null, drawing = false, dirty = false;
  const setup = () => {
    const r = canvas.getBoundingClientRect();
    if(!r.width || !r.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#16305C';
    ctx.save();
    ctx.globalAlpha = .14;
    ctx.fillStyle = '#17120F';
    ctx.font = `700 ${Math.round(r.height * 0.6)}px 'Arial Black', 'Segoe UI Black', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ex.lettre || '?', r.width / 2, r.height / 2);
    ctx.restore();
    dirty = false;
  };
  requestAnimationFrame(setup);

  const pos = e => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const start = e => {
    if(!ctx) return;
    e.preventDefault();
    drawing = true;
    dirty = true;
    btn.disabled = false;
    try { canvas.setPointerCapture(e.pointerId); } catch(_) {}
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const move = e => {
    if(!drawing || !ctx) return;
    e.preventDefault();
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };
  const end = () => { drawing = false; };
  canvas.addEventListener('pointerdown', start);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // tracé au clavier : les flèches déplacent un crayon virtuel
  canvas.tabIndex = 0;
  let pen = null;
  canvas.addEventListener('keydown', e => {
    const step = 14;
    const delta = { ArrowLeft:[-step,0], ArrowRight:[step,0], ArrowUp:[0,-step], ArrowDown:[0,step] }[e.key];
    if(delta){
      e.preventDefault();
      if(!ctx){ setup(); if(!ctx) return; }
      const r = canvas.getBoundingClientRect();
      if(!pen) pen = { x: r.width/2, y: r.height/2 };
      ctx.beginPath();
      ctx.moveTo(pen.x, pen.y);
      pen.x = Math.max(2, Math.min(r.width-2, pen.x + delta[0]));
      pen.y = Math.max(2, Math.min(r.height-2, pen.y + delta[1]));
      ctx.lineTo(pen.x, pen.y);
      ctx.stroke();
      dirty = true;
      btn.disabled = false;
      return;
    }
    if((e.key === 'Enter' || e.key === ' ') && dirty){ e.preventDefault(); btn.click(); }
  });

  const actions = document.createElement('div');
  actions.className = 'trace-actions';

  const clear = document.createElement('button');
  clear.className = 'ghost-btn';
  clear.textContent = 'Effacer';
  clear.addEventListener('click', ()=>{
    if(!ctx) return;
    const r = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, r.width, r.height);
    setup();
    btn.disabled = true;
  });

  const btn = document.createElement('button');
  btn.className = 'submit';
  btn.textContent = 'J\'ai tracé ✓';
  btn.disabled = true;
  btn.addEventListener('click', ()=> handleTrace(ex));

  actions.appendChild(clear);
  actions.appendChild(btn);
  host.appendChild(actions);
}


function renderPairing(host, ex){
  // simple: show left items, tap to select, then tap right
  const zone = document.createElement('div');
  zone.className='pair-zone';
  const left = document.createElement('div');
  const right = document.createElement('div');
  left.style.display='flex'; left.style.flexDirection='column'; left.style.gap='8px';
  right.style.display='flex'; right.style.flexDirection='column'; right.style.gap='8px';
  const pairs = ex.paires;
  const leftItems = pairs.map(p=>p.gauche);
  // plusieurs mots peuvent partager le même son : on dédoublonne la colonne droite
  const rightItems = [...new Set(pairs.map(p=>p.droite))].sort(()=>Math.random()-.5);
  const matched = new Set();
  let mistakes = 0; // une erreur de liaison ne crée pas une question supplémentaire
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
        setTimeout(()=>{ b.style.background=''; b.style.color=''; }, 650);
        if(lb){ lb.style.background='#E6F4EA'; lb.style.color='#1E6B3A'; lb.disabled = true; lb.style.opacity='.75'; }
        host._selectedLeft = null;
        if(matched.size===pairs.length){
          const ok = mistakes === 0;
          const fb=$('feedback');
          fb.textContent = ok
            ? '✓ Toutes les paires trouvées !'
            : '✗ Paires trouvées, mais avec ' + mistakes + ' erreur(s). ' + (ex.indice || '');
          fb.className = 'feedback show ' + (ok ? 'ok' : 'ko');
          recordResult(ok);
          setTimeout(nextOrFinish, ok ? 900 : 1600);
        }
      } else {
        mistakes += 1;
        const fb=$('feedback'); fb.textContent='✗ '+(ex.indice||'Réessaie.'); fb.className='feedback show ko';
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
  let chosen = [];
  const drop = document.createElement('div');
  drop.className='drop';
  drop.setAttribute('aria-live','polite');
  const chips = [];
  let timer = null;
  let recordedHere = false;

  const reset = () => {
    // annuler l'avance déjà programmée et retirer le résultat enregistré
    if(timer){ clearTimeout(timer); timer = null; }
    if(recordedHere){ current.results.pop(); recordedHere = false; }
    current.answered = false;
    chosen = [];
    drop.innerHTML = '';
    chips.forEach(c => { c.disabled = false; c.style.opacity = '1'; });
    const fb = $('feedback');
    if(fb){ fb.className = 'feedback'; fb.textContent = ''; }
  };
  const schedule = (ok) => {
    recordedHere = recordResult(ok);
    if(!recordedHere) return;
    timer = setTimeout(()=>{ timer = null; nextOrFinish(); }, ok ? 900 : 1600);
  };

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
        const joined = chosen.join('');
        const target = ex.cible.replace(/\s/g,'');
        const fb=$('feedback');
        if(joined===target){
          fb.textContent='✓ Bravo !'; fb.className='feedback show ok';
          schedule(true);
        } else {
          fb.textContent='✗ '+(ex.indice||'La réponse était : '+ex.cible); fb.className='feedback show ko';
          schedule(false);
        }
      }
    });
    chips.push(chip);
    zone.appendChild(chip);
  });
  host.appendChild(zone);
  host.appendChild(drop);

  const again = document.createElement('button');
  again.className = 'ghost-btn';
  again.textContent = 'Recommencer';
  again.addEventListener('click', reset);
  host.appendChild(again);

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
  const ost = state.obstacles[current.obstacle];
  const est = ost.epreuves[current.epreuve];
  const total = current.results.length;
  const correct = current.results.filter(Boolean).length;
  const ratio = total ? correct/total : 0;
  const need = Math.max(1, Math.ceil(total * 0.6)); // 4 bonnes réponses sur 6
  const seconds = Math.max(1, Math.round((Date.now() - (current.startedAt || Date.now())) / 1000));
  est.attempts += 1;
  est.lastScore = Math.round(ratio*100);
  est.lastDurationSec = seconds;

  // Échec : ni étoile ni déblocage, l'enfant réessaie l'épreuve.
  if(correct < need){
    state.meta.history.push({ ep: current.epreuve, at: Date.now(), correct, total, seconds, stars: 0 });
    if(state.meta.history.length > 300) state.meta.history = state.meta.history.slice(-300);
    saveState(state);
    showReward(currentObstacle(), false, { failed:true, correct, total, need });
    return;
  }

  let stars = 1;
  if(correct >= total - 1) stars = 2;
  if(correct === total) stars = 3;
  est.stars = Math.max(est.stars, stars);
  est.done = true;
  state.meta.history.push({ ep: current.epreuve, at: Date.now(), correct, total, seconds, stars });
  if(state.meta.history.length > 300) state.meta.history = state.meta.history.slice(-300);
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

function showReward(obs, obstacleDone, info){
  updateTopStars();
  showView('reward');
  const host = $('rewardHost');
  host.innerHTML = '';
  if(info && info.failed){
    const title = document.createElement('h2');
    title.textContent = 'Presque !';
    host.appendChild(title);
    const sub = document.createElement('div');
    sub.className='episode';
    sub.textContent = `${info.correct} bonne(s) réponse(s) sur ${info.total}`;
    host.appendChild(sub);
    const hint = document.createElement('div');
    hint.className='fragment';
    hint.textContent = `Il en faut ${info.need} pour franchir l'épreuve. Écoute bien, puis réessaie.`;
    host.appendChild(hint);
    const actions = document.createElement('div');
    actions.className = 'reward-actions';
    const again = document.createElement('button');
    again.textContent = 'Réessayer';
    again.addEventListener('click', ()=> startEpreuve(current.epreuve));
    actions.appendChild(again);
    const back = document.createElement('button');
    back.className = 'ghost';
    back.textContent = 'Retour au sentier';
    back.addEventListener('click', ()=>{ showView('obstacle'); openObstacle(current.obstacle); });
    actions.appendChild(back);
    host.appendChild(actions);
    return;
  }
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
    // fragment réel : image de l'épisode + phrase du conte
    const fragData = FRAGMENTS[epNum - 1];
    if(fragData){
      const frag = document.createElement('div');
      frag.className = 'fragment fragment-unlocked';
      const img = document.createElement('img');
      img.src = fragData.img;
      img.alt = 'Fragment du conte, épisode ' + epNum;
      frag.appendChild(img);
      const p = document.createElement('p');
      p.textContent = '« ' + fragData.phrase + ' »';
      frag.appendChild(p);
      host.appendChild(frag);
    }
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
    const remaining = obs.epreuves.filter(e => !state.obstacles[current.obstacle].epreuves[e.id].done).length;
    frag.textContent = `${est.lastScore} % de réussite — encore ${remaining} épreuve(s) avant l'épisode.`;
    host.appendChild(frag);
  }
  const actions = document.createElement('div');
  actions.className = 'reward-actions';
  const btn = document.createElement('button');
  btn.textContent = obstacleDone ? 'Voir mon carnet' : 'Continuer';
  btn.addEventListener('click', ()=>{
    if(obstacleDone){ showView('carnet'); renderCarnet(); }
    else { openObstacle(current.obstacle); showView('obstacle'); }
  });
  actions.appendChild(btn);
  if(obstacleDone){
    const back = document.createElement('button');
    back.className = 'ghost';
    back.textContent = 'Retour à la carte';
    back.addEventListener('click', ()=>{ showView('map'); renderMap(); updateTopStars(); });
    actions.appendChild(back);
  }
  host.appendChild(actions);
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
  const totalMinutes = Math.round((state.meta.history || []).reduce((a, h) => a + (h.seconds || 0), 0) / 60);
  tot.innerHTML = `<h3>Total</h3>
    <div class="row"><span>Étoiles totales</span><span>${totalStars()}</span></div>
    <div class="row"><span>Obstacles franchis</span><span>${Object.values(state.obstacles).filter(o=>o.done).length}/5</span></div>
    <div class="row"><span>Épreuves jouées</span><span>${(state.meta.history || []).length}</span></div>
    <div class="row"><span>Temps de jeu cumulé</span><span>${totalMinutes} min</span></div>
    <div class="row"><span>Sessions ouvertes</span><span>${state.meta.sessions}</span></div>`;
  host.appendChild(tot);

  const tools = document.createElement('div');
  tools.className = 'parent-actions';

  const exportBtn = document.createElement('button');
  exportBtn.className = 'primary-btn';
  exportBtn.textContent = 'Exporter les données (JSON)';
  exportBtn.addEventListener('click', exportData);
  tools.appendChild(exportBtn);

  const reset = document.createElement('button');
  reset.className = 'danger-btn';
  reset.textContent = 'Réinitialiser la progression (test)';
  reset.addEventListener('click', ()=>{
    if(confirm('Effacer toute la progression ?')) {
      localStorage.removeItem(STORAGE_KEY);
      state = defaultState();
      saveState(state);
      renderMap(); renderCarnet(); renderParent(); updateTopStars();
    }
  });
  tools.appendChild(reset);
  host.appendChild(tools);

  const version = document.createElement('div');
  version.className = 'version';
  version.textContent = `Educ.ci ${APP_VERSION} · données stockées uniquement sur cet appareil`;
  host.appendChild(version);
  if(storageFull){
    const warn = document.createElement('div');
    warn.className = 'version';
    warn.style.color = '#A52714';
    warn.textContent = '⚠ Stockage de l\'appareil plein : la progression de cette session ne sera pas conservée.';
    host.appendChild(warn);
  }
}

function exportData(){
  const payload = {
    app: 'Educ.ci',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    palier: state.palier,
    meta: state.meta,
    obstacles: state.obstacles,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  a.href = url;
  a.download = `educ-ci-donnees-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=> URL.revokeObjectURL(url), 2000);
}

/* ---------- init ---------- */
document.addEventListener('DOMContentLoaded', ()=>{
  // ensure unlocked flags
  DATA.obstacles.forEach((o,i)=>{
    if(i===0) state.obstacles[o.obstacle].unlocked = true;
  });
  state.meta.sessions = (state.meta.sessions || 0) + 1;
  state.meta.lastSession = Date.now();
  saveState(state);
  renderMap();
  updateTopStars();
  $('backFromObstacle').addEventListener('click', ()=>{ showView('map'); renderMap(); });
  $('backFromExercise').addEventListener('click', ()=>{ openObstacle(current.obstacle); showView('obstacle'); });
  // rendu des vues secondaires à l'ouverture
  document.querySelector('[data-view="map"]').addEventListener('click', ()=>{ renderMap(); updateTopStars(); });
  document.querySelector('[data-view="parent"]').addEventListener('click', ()=>{ setTimeout(renderParent,50); });
  document.querySelector('[data-view="carnet"]').addEventListener('click', ()=>{ setTimeout(renderCarnet,50); });
});
