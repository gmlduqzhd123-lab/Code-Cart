'use strict';
/* =========================================================
   코드 카트 레이서 : 순차 · 반복 · 선택 구조 학습용 블록 코딩 게임
   - 외부 라이브러리/개인정보 사용 없음.
   - 파일 나눔: stages.js(스테이지 내용) → game.js(저장·편집기·실행기·그리기, 이 파일)
     → app.js(선생님·기록 기능, 버튼 연결, 처음 실행). 설치·QR(ys-install.js, ys-qr.js), 오프라인(sw.js).
   ========================================================= */
const $ = s => document.querySelector(s);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* 화면 읽기 프로그램에 알려 줄 말 (눈에는 안 보임) */
let srTimer = null;
function announce(msg){ const el = $('#sr'); if(!el) return; el.textContent = ''; clearTimeout(srTimer); srTimer = setTimeout(() => { el.textContent = msg; }, 60); }
const LANE = ['위', '가운데', '아래'];
const TNAME = {H:'구덩이', R:'바위', B:'바나나', C:'코인', I:'아이템 상자', '.':'빈칸', W:'도로 끝'};
const SAVE_KEY = 'codeKartRacer.v1';

/* ---------------- 데이터 ---------------- */
const CHARS = [
  {e:'🐰', p:'rabbit', n:'토끼',   c:'#ff6f9f'},
  {e:'🐻', p:'bear', n:'곰',     c:'#c0813f'},
  {e:'🐱', p:'cat', n:'고양이', c:'#ffa53a'},
  {e:'🐧', p:'penguin', n:'펭귄',   c:'#4c9be3'},
  {e:'🦊', p:'fox', n:'여우',   c:'#ff7433'},
  {e:'🐸', p:'frog', n:'개구리', c:'#43b84f'},
];

const ACT = {
  forward:{icon:'➡️', text:'앞으로 가기',   desc:'1칸 앞으로',               cat:'move'},
  jump:   {icon:'⤴️', text:'점프하기',      desc:'앞 칸을 넘어 2칸 앞으로',    cat:'move'},
  up:     {icon:'↗️', text:'위 차선으로',   desc:'위 차선의 앞 칸으로',        cat:'move'},
  down:   {icon:'↘️', text:'아래 차선으로', desc:'아래 차선의 앞 칸으로',      cat:'move'},
  dodge:  {icon:'↕️', text:'옆으로 피하기', desc:'안전한 옆 차선 앞 칸으로',   cat:'move'},
  item:   {icon:'🚀', text:'아이템 쓰기',   desc:'가진 로켓을 보스에게 발사',  cat:'item'},
  repeat: {icon:'🔁', text:'반복하기',      desc:'안의 블록을 여러 번',        cat:'rep'},
  if:     {icon:'🤔', text:'만약 ~라면',    desc:'조건에 따라 다르게 실행',    cat:'if'},
};
const CAT_CLASS = {move:'move', item:'item', rep:'rep', if:'if'};

const COND = {
  hole:  {icon:'🕳️', text:'앞에 구덩이가 있다'},
  rock:  {icon:'🪨', text:'앞에 바위가 있다'},
  banana:{icon:'🍌', text:'앞에 바나나가 있다'},
  item:  {icon:'🎁', text:'아이템을 가지고 있다'},
  shield:{icon:'🛡️', text:'보스 방패가 꺼져 있다'},
};

const LEGEND = {
  H:['🕳️','구덩이','점프로 넘어요. 그냥 들어가면 빠져요.'],
  R:['🪨','바위','차선을 바꿔서 피해요. 너무 높아서 점프로는 못 넘어요.'],
  B:['🍌','바나나','점프하거나 옆으로 피해요. 밟으면 미끄러져요.'],
  C:['🪙','코인','그 칸에 도착하면 얻어요. 점프로 건너뛴 칸의 코인은 못 얻어요.'],
  I:['❓','아이템 상자','지나가면 🚀로켓을 얻어요. (한 번에 1개만)'],
  F:['🏁','결승선','맨 오른쪽 줄에 도착하면 성공!'],
  W:['🚧','도로 끝','맨 위·맨 아래 차선 바깥으로는 나갈 수 없어요.'],
};

/* 스테이지 내용(코스·미션·힌트·정답 예시)은 stages.js 에 있다 */

/* ---------------- 그림 (index.html 맨 앞의 그림 모음을 화면·캔버스에서 함께 쓴다) ----------------
   그림을 못 찾거나(옛 HTML) 아직 못 읽었으면 이모지로 대신한다 */
const TILE_PIC = {H:'t-hole', R:'t-rock', B:'t-banana', C:'t-coin', I:'t-item', F:'t-flag', W:'t-stop'};
const picTag = (id, emo) => document.getElementById(id) ? `<svg class="pic" width="1.3em" height="1.3em" aria-hidden="true"><use href="#${id}"/></svg>` : emo;
const tilePic = t => picTag(TILE_PIC[t], LEGEND[t][0]);
const racerPic = () => { const c = CHARS[save.char] || CHARS[0]; return picTag('r-' + c.p, c.e); };
/* 설명 글 속의 이모지를 같은 그림으로. 글자 노드만 바꿔서 입력 칸·속성 값은 건드리지 않는다 */
const PIC_OF = {'🕳️':'t-hole', '🕳':'t-hole', '🪨':'t-rock', '🍌':'t-banana', '🪙':'t-coin', '❓':'t-item', '🐲':'t-dragon', '🚀':'t-rocket', '🏁':'t-flag', '🚧':'t-stop'};
const PIC_RE = /🕳️|🕳|🪨|🍌|🪙|🐲|🚀|🏁|🚧|❓(?=아이템)/gu;
function picify(el){
  if(!el || !document.getElementById('t-rock')) return;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), list = [];
  while(w.nextNode()){ PIC_RE.lastIndex = 0; if(PIC_RE.test(w.currentNode.data) && !w.currentNode.parentElement.closest('option,textarea')) list.push(w.currentNode); }
  list.forEach(n => {
    const f = document.createDocumentFragment(); let at = 0;
    n.data.replace(PIC_RE, (m, i) => { f.append(n.data.slice(at, i)); const d = document.createElement('template'); d.innerHTML = picTag(PIC_OF[m], m); f.append(d.content); at = i + m.length; return m; });
    f.append(n.data.slice(at)); n.replaceWith(f);
  });
}
/* 캔버스용: 그림을 한 번 그려 크기별로 저장해 두고 찍는다 (매 프레임 다시 그리지 않게) */
const PICS = {};
document.querySelectorAll('symbol[id]').forEach(s => {
  const vb = s.getAttribute('viewBox'), [, , w, h] = vb.split(' ').map(Number), im = new Image();
  im.onload = () => { PICS[s.id] = {im, k:h/w, n:0, at:{}}; clearTimeout(PICS_T); PICS_T = setTimeout(() => { if(world && stage) drawMini(); }, 30); };
  im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w*4}" height="${h*4}">${s.innerHTML}</svg>`);
});
let PICS_T = 0;
function pic(c, id, x, y, w){ // (x, y)가 가운데, w가 너비. 아직 못 그리면 false
  const p = PICS[id]; if(!p) return false;
  const px = Math.max(8, Math.ceil(w*DPR/8)*8);
  let cv = p.at[px];
  if(!cv){
    if(++p.n > 24){ p.at = {}; p.n = 1; }
    cv = p.at[px] = document.createElement('canvas'); cv.width = px; cv.height = Math.max(1, Math.round(px*p.k));
    cv.getContext('2d').drawImage(p.im, 0, 0, cv.width, cv.height);
  }
  c.drawImage(cv, x - w/2, y - w*p.k/2, w, w*p.k); return true;
}

/* ---------------- 저장 ----------------
   - 사람(이름)마다 따로 저장: 이름 없이 하면 codeKartRacer.v1, 이름이 있으면 codeKartRacer.v1@이름
   - 이 컴퓨터의 브라우저에만 저장하고 어디에도 보내지 않는다 */
const PEOPLE_KEY = 'codeKartRacer.people', CLASS_KEY = 'codeKartRacer.class';
const saveKey = name => name ? SAVE_KEY + '@' + name : SAVE_KEY;
/* 🎪 체험 모드(?mode=demo): 행사 부스처럼 여러 사람이 한 기기를 쓸 때. 아무것도 브라우저에 저장하지 않고
   (새로고침하면 처음부터), 이름 추가·모두의 기록을 숨긴다 */
const DEMO = new URLSearchParams(location.search).get('mode') === 'demo';
const memStore = {};
const readJSON = k => { try{ return JSON.parse((DEMO ? memStore[k] : localStorage.getItem(k)) || 'null'); }catch(e){ return null; } };
/* 저장이 안 되면(저장 공간이 꽉 참·브라우저가 막음) 조용히 넘어가지 않고 한 번 알려 준다 → storeWarn() */
let storeBroken = false;
// 저장했으면 true, 못 했으면 false (되살리기·불러오기는 이 결과로 성공 여부를 알린다)
const writeJSON = (k, v) => { try{ if(DEMO) memStore[k] = JSON.stringify(v); else localStorage.setItem(k, JSON.stringify(v)); return true; }catch(e){ if(!storeBroken){ storeBroken = true; setTimeout(storeWarn, 0); } return false; } };
const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const NOTE_MAX = 300;
/* 시도 기록: {스테이지 id: {run:실행 횟수, fail:실패 횟수, first:처음 성공한 실행 번째(아직이면 0)}} */
function cleanTries(t){
  const out = {}, num = v => Number.isInteger(v) && v >= 0 && v < 1e6 ? v : 0;
  for(const [id, r] of Object.entries(t)) if(isObj(r)) out[id] = {run:num(r.run), fail:num(r.fail), first:num(r.first)};
  return out;
}
const triesOf = (sv, id) => sv.tries[id] || (sv.tries[id] = {run:0, fail:0, first:0});
function loadSave(name){ return cleanSave(readJSON(saveKey(name))); }
/* 저장 내용을 검사해 알맞은 것만 남긴다 (이 기기의 저장, 백업 파일 모두) */
function cleanSave(s){
  const sv = {char:0, stars:{}, programs:{}, peek:{}, tries:{}, notes:{}, best:{}, sound:true, speed:580}; // best: 스테이지별 내 최소 블록 수
  if(isObj(s)){
    if(Number.isInteger(s.char) && s.char >= 0 && s.char < CHARS.length) sv.char = s.char;
    if(isObj(s.stars)) for(const [id, n] of Object.entries(s.stars)) if(Number.isInteger(n) && n >= 1 && n <= 3) sv.stars[id] = n; // 범위를 벗어난 별은 화면을 멈추게 한다
    if(isObj(s.programs)) sv.programs = s.programs;
    if(isObj(s.peek)) sv.peek = s.peek;   // 정답을 본 스테이지
    if(isObj(s.tries)) sv.tries = cleanTries(s.tries); // 스테이지별 실행·실패 횟수
    if(isObj(s.notes)) for(const [id, t] of Object.entries(s.notes)) if(typeof t === 'string' && t.trim()) sv.notes[id] = t.slice(0, NOTE_MAX); // 생각해 보기 답
    if(isObj(s.best)) for(const [id, n] of Object.entries(s.best)) if(Number.isInteger(n) && n > 0 && n < 100) sv.best[id] = n;
    if(typeof s.sound === 'boolean') sv.sound = s.sound;
    if([950, 580, 280, 140].includes(s.speed)) sv.speed = s.speed;
  }
  return sv;
}
const people = {list:[], cur:'', wiped:0}; // wiped: 🧹 모두 지우기를 한 때 (다른 탭도 따라 비우게)
const cleanPeople = p => isObj(p) && Array.isArray(p.list) ? p.list.filter(n => typeof n === 'string' && n && n.length <= 16).slice(0, 80) : [];
{
  const p = readJSON(PEOPLE_KEY);
  people.list = cleanPeople(p);
  if(isObj(p) && people.list.includes(p.cur)) people.cur = p.cur;
  if(isObj(p) && p.wiped > 0) people.wiped = p.wiped;
}
let save = loadSave(people.cur);
function persist(){ writeJSON(saveKey(people.cur), save); }
/* 수업 설정 (이 기기 전체)
   - hideAnswer: 정답 보기 숨기기, inOrder: 앞 스테이지를 깨야 다음이 열림, range: 오늘 할 스테이지 [처음 번호, 끝 번호]
   - pin: 선생님 비밀번호(숫자 4자리). 있으면 ⚙️ 수업 설정을 열 때 물어본다.
   - 주소로도 정할 수 있다: ?answer=off|on  ?order=on|off  ?stages=1-4|all  (?class=reset 은 비밀번호까지 모두 처음으로) */
const classSet = {hideAnswer:false, inOrder:false, range:null, pin:'', kidCourse:false}; // kidCourse: 학생도 🛠️ 내 코스 만들기
const validRange = r => Array.isArray(r) && r.length === 2 && r.every(n => Number.isInteger(n) && n >= 1 && n <= STAGES.length) && r[0] <= r[1];
/* 저장된 수업 설정을 읽어 classSet에 담는다 (처음 열 때, 다른 탭에서 바꿨을 때) */
function readClass(){
  const c = readJSON(CLASS_KEY);
  if(isObj(c)){
    classSet.range = null; classSet.pin = '';
    if(typeof c.hideAnswer === 'boolean') classSet.hideAnswer = c.hideAnswer;
    if(typeof c.inOrder === 'boolean') classSet.inOrder = c.inOrder;
    if(typeof c.kidCourse === 'boolean') classSet.kidCourse = c.kidCourse;
    // 오늘 할 스테이지는 스테이지 id로 저장한다(스테이지가 늘어 번호가 바뀌어도 같은 스테이지). 예전 저장은 번호(range)
    const byId = id => STAGES.find(s => s.id === id);
    if(Array.isArray(c.rangeIds) && c.rangeIds.length === 2 && c.rangeIds.every(byId)){
      const r = c.rangeIds.map(id => byId(id).no).sort((x, y) => x - y);
      if(validRange(r)) classSet.range = r;
    } else if(validRange(c.range)) classSet.range = c.range;
    if(typeof c.pin === 'string' && /^\d{4}$/.test(c.pin)) classSet.pin = c.pin;
  }
}
readClass();
{
  const q = new URLSearchParams(location.search);
  let changed = false;
  if(q.get('class') === 'reset'){ Object.assign(classSet, {hideAnswer:false, inOrder:false, range:null, pin:'', kidCourse:false}); changed = true; }
  const a = q.get('answer'); if(a === 'off' || a === 'on'){ classSet.hideAnswer = a === 'off'; changed = true; }
  const o = q.get('order'); if(o === 'on' || o === 'off'){ classSet.inOrder = o === 'on'; changed = true; }
  const st = q.get('stages');
  if(st === 'all'){ classSet.range = null; changed = true; }
  else if(st){
    const m = /^(\d+)(?:-(\d+))?$/.exec(st), r = m && [+m[1], +(m[2] || m[1])];
    if(r && validRange(r)){ classSet.range = r; changed = true; }
  }
  if(changed) saveClass();
  if(q.has('class')){ // 처음으로 되돌리기는 한 번만: 주소에 남겨 두면 새로고침할 때마다 새로 정한 비밀번호까지 지워진다
    q.delete('class');
    try{ const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash); }catch(e){}
  }
}
function saveClass(){
  const {range, ...rest} = classSet;
  writeJSON(CLASS_KEY, {...rest, rangeIds: range ? range.map(n => STAGES[n - 1].id) : null});
}
/* 오늘 할 스테이지(범위)와 순서대로 열기 */
const visibleStages = () => classSet.range ? STAGES.filter(s => s.no >= classSet.range[0] && s.no <= classSet.range[1]) : STAGES;
function isLocked(s){
  if(!classSet.inOrder) return false;
  const v = visibleStages(), i = v.indexOf(s);
  return i > 0 && !(save.stars[v[i - 1].id] > 0);
}
/* 칭호와 배지 */
const totalStars = sv => STAGES.reduce((t, s) => t + (sv.stars[s.id] || 0), 0);
/* 칭호: 모을 수 있는 별(스테이지 수 × 3)에 비례한 기준. 스테이지가 늘어도 알맞게 바뀐다 */
const RANKS = [[0, '🔰', '새내기 레이서'], [.15, '🚗', '루키 레이서'], [.36, '🏎️', '프로 레이서'], [.6, '🏆', '에이스 레이서'], [.85, '👑', '마스터 레이서'], [1, '🌟', '전설의 레이서']]
  .map(([f, icon, name]) => [Math.round(f * STAGES.length * 3), icon, name]);
const rankOf = n => RANKS.filter(r => n >= r[0]).pop();
const BADGES = [['seq', '순차'], ['rep', '반복'], ['if', '선택'], ['boss', '보스']];
const badgeOn = (sv, cc) => STAGES.filter(s => s.cc === cc).every(s => (sv.stars[s.id] || 0) > 0);

/* ---------------- 소리 (브라우저 합성음) ---------------- */
let AC = null, soundOn = save.sound;
function ac(){ if(!AC){ const C = window.AudioContext || window.webkitAudioContext; if(C) AC = new C(); } return AC; }
function tone(f, d, type='square', v=0.06, f2=null, delay=0){
  if(!soundOn) return; const a = ac(); if(!a) return;
  const t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if(f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + 0.03);
}
function noise(d, v=0.15, delay=0){
  if(!soundOn) return; const a = ac(); if(!a) return;
  const len = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, len, a.sampleRate), ch = buf.getChannelData(0);
  for(let i = 0; i < len; i++) ch[i] = (Math.random()*2 - 1) * (1 - i/len);
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = buf; g.gain.value = v;
  s.connect(g).connect(a.destination); s.start(a.currentTime + delay);
}
const SFX = {
  click: () => tone(660, 0.05, 'sine', 0.05),
  move:  () => tone(200, 0.09, 'triangle', 0.06, 260),
  jump:  () => tone(280, 0.28, 'square', 0.05, 760),
  coin:  () => { tone(988, 0.07, 'square', 0.04); tone(1319, 0.16, 'square', 0.04, null, 0.07); },
  item:  () => [523,659,784,1047].forEach((f,i) => tone(f, 0.1, 'square', 0.04, null, i*0.06)),
  crash: () => { noise(0.3, 0.22); tone(160, 0.35, 'sawtooth', 0.07, 50); },
  fall:  () => tone(700, 0.6, 'triangle', 0.07, 80),
  slip:  () => tone(900, 0.4, 'sine', 0.06, 200),
  cond:  y => tone(y ? 740 : 370, 0.08, 'sine', 0.05),
  loop:  () => tone(520, 0.05, 'triangle', 0.035),
  rocket:() => tone(180, 0.5, 'sawtooth', 0.04, 1000),
  hit:   () => { noise(0.35, 0.3); tone(130, 0.45, 'square', 0.08, 40); },
  block: () => tone(1200, 0.2, 'triangle', 0.07, 300),
  phase: () => { tone(90, 1.4, 'sawtooth', 0.09, 35); noise(1.0, 0.16); },
  win:   () => [523,659,784,1047,784,1047,1319].forEach((f,i) => tone(f, 0.16, 'square', 0.05, null, i*0.12)),
  fail:  () => [392,330,262,196].forEach((f,i) => tone(f, 0.22, 'triangle', 0.07, null, i*0.17)),
  empty: () => tone(240, 0.15, 'square', 0.04, 180),
};

/* ---------------- 화면 전환 ---------------- */
function show(id){
  const prev = (document.querySelector('.screen.active') || {}).id;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  if(id === 'screen-game') resize(); else if(coachStep === 3) coachDone(); else coachHide();
  navGuard(id);
  if(prev === id) return;
  settingsOpenUntil = 0; // 화면을 옮기면 선생님 비밀번호를 다시 묻는다 (선생님이 보던 기기를 학생이 이어받을 때)
  $('#printSheet').textContent = ''; // 인쇄했던 리포트가 남아 다음 사람이 인쇄하지 않게
  if(id === 'screen-select' && prev === 'screen-title') announce('스테이지 선택 화면이에요');
  // 화면이 바뀌면 맨 위부터 (긴 스테이지 목록 아래쪽에서 들어가도 게임 화면이 중간부터 보이지 않게).
  // 게임에서 스테이지 고르기로 돌아오면 방금 하던 스테이지 카드로 데려다 준다
  const card = id === 'screen-select' && prev === 'screen-game' && stage && document.querySelector(`.stage-card[data-id="${stage.id}"]`);
  if(card){ card.scrollIntoView({block:'center'}); card.focus({preventScroll:true}); }
  else scrollTo(0, 0);
}
/* 브라우저·휴대폰의 ‘뒤로’ 단추: 첫 화면이 아닐 때 기록을 하나 더 쌓아 두어, 뒤로를 눌러도 앱 밖으로 나가지 않고
   게임 → 스테이지 고르기 → 첫 화면 순서로 돌아오게 한다 (돌아오는 일은 app.js 의 popstate) */
const navGuarded = () => !!(history.state && history.state.ccGuard);
function pushGuard(){ if(!navGuarded()) try{ history.pushState({ccGuard:1}, ''); }catch(e){} }
function navGuard(id){ if(id !== 'screen-title') pushGuard(); } // 첫 화면에서는 창을 열 때만 쌓는다 (showModal, QR·설치 안내)
function storeWarn(){
  const n = $('#storeNote'); if(n) n.hidden = false;
  toast('⚠️ 이 브라우저에는 기록이 저장되지 않아요. 창을 닫거나 이름을 바꾸기 전에 📤 내 기록 보내기로 파일을 받아 두세요');
  announce('이 브라우저에는 기록이 저장되지 않아요');
}

/* ---------- 처음 온 친구 3단계 안내 (STAGE 1에서 한 번만) ---------- */
const COACH_KEY = 'codeKartRacer.coach';
let coachStep = 0, coachTimer = 0;
const COACH_TXT = [, '① <b>노란 테두리</b> 안의 블록을 눌러 <b>내 프로그램</b>에 넣어 보세요', '② <b>▶ 실행</b>을 눌러 카트를 움직여 보세요', '③ 카트가 블록대로 움직여요. <b>결승선</b>에 닿으면 성공!'];
function coachTarget(){
  if(coachStep === 1) return $('#palette');
  if(coachStep === 2) return isPhone() ? $('#mRun') : $('#btnRun');
  return $('#game');
}
function coachPlace(){
  const box = $('#coach'), t = coachTarget(); if(box.hidden || !t) return;
  const r = t.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight, vw = innerWidth, vh = innerHeight;
  if(coachStep < 3 && isPhone()){ // 휴대폰: 블록·실행 단추가 든 아래 띠 전체의 위에 (단추를 가리지 않게)
    box.style.left = Math.max(8, (vw - bw) / 2) + 'px'; box.style.top = Math.max(8, $('.palette').getBoundingClientRect().top - bh - 10) + 'px';
    return;
  }
  let top = r.bottom + 10 + bh <= vh ? r.bottom + 10 : Math.max(8, r.top - bh - 10); // 대상을 가리지 않게 아래, 안 되면 위
  if(coachStep === 1 && !isPhone() && r.bottom + 10 + bh > vh) top = Math.min(Math.max(8, r.top), vh - bh - 8), box.style.left = Math.min(vw - bw - 8, r.right + 12) + 'px'; // 넓은 화면에서 아래 자리가 없으면 블록 칸 오른쪽
  else if(coachStep === 1 && !isPhone()) box.style.left = Math.max(8, r.left) + 'px';
  else box.style.left = Math.max(8, Math.min(vw - bw - 8, r.left + r.width / 2 - bw / 2)) + 'px';
  box.style.top = top + 'px';
}
function coachShow(step){
  coachStep = step; clearTimeout(coachTimer);
  document.querySelectorAll('.coach-on').forEach(e => e.classList.remove('coach-on'));
  $('#coachTxt').innerHTML = COACH_TXT[step];
  $('#coach').hidden = false;
  const t = coachTarget(); if(t) t.classList.add('coach-on');
  coachPlace();
  if(step === 3) coachTimer = setTimeout(coachDone, 5000);
}
function coachHide(){
  clearTimeout(coachTimer); $('#coach').hidden = true;
  document.querySelectorAll('.coach-on').forEach(e => e.classList.remove('coach-on'));
}
// 안내를 본 사람: 이름 없이 하는 사람은 예전처럼 1, 이름이 있으면 {이름:1} (한 기기를 여럿이 쓰면 처음 온 친구마다 한 번씩 보여 준다)
const coachSeen = () => { const c = readJSON(COACH_KEY); return isObj(c) ? !!c[people.cur] : !people.cur && !!c; };
function coachDone(){
  coachStep = 0; coachHide();
  if(!people.cur){ const c = readJSON(COACH_KEY); if(!isObj(c)) writeJSON(COACH_KEY, 1); else { c[''] = 1; writeJSON(COACH_KEY, c); } return; }
  const c = readJSON(COACH_KEY), o = isObj(c) ? c : c ? {'':1} : {};
  o[people.cur] = 1; writeJSON(COACH_KEY, o);
}
function coachStart(){ if(stage && stage.id === 1 && !stage.custom && !save.stars[1] && !coachSeen() && !program.length) coachShow(1); }
function coachNext(ev){ // ev: 'insert' 블록을 넣음, 'run' 실행을 시작함
  if(!coachStep) return;
  if(ev === 'insert' && coachStep === 1) coachShow(2);
  else if(ev === 'run' && coachStep <= 2) coachShow(3);
}
$('#coachX').onclick = () => { SFX.click(); coachDone(); };
addEventListener('resize', coachPlace);

/* 휴대폰: 코스 지도는 접어 두고 필요할 때 펼친다 (예측 스테이지는 처음부터 펼침) */
let miniOpen = false;
function setMini(open){
  const row = $('.mini-row'), tg = $('#miniTg');
  row.classList.toggle('open', open);
  tg.setAttribute('aria-expanded', String(open));
  tg.textContent = open ? '🗺️ 접기' : '🗺️ 지도';
  tg.setAttribute('aria-label', open ? '코스 지도 접기' : '코스 지도 보기');
  if($('#screen-game').classList.contains('active')) requestAnimationFrame(resize);
}
$('#miniTg').onclick = () => { miniOpen = !miniOpen; SFX.click(); setMini(miniOpen); };
addEventListener('scroll', coachPlace, {passive:true, capture:true});

function renderChars(){
  const box = $('#chars'); box.innerHTML = '';
  document.querySelectorAll('#kartRacer,.kart-racer').forEach(k => k.setAttribute('href', '#r-' + (CHARS[save.char] || CHARS[0]).p)); // 고른 레이서가 첫 화면·스테이지 고르기의 카트에 탄다 (서버 오류로 옛 HTML이 열렸을 때는 없다)
  CHARS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'char' + (save.char === i ? ' sel' : '');
    b.innerHTML = `<span class="ce" aria-hidden="true"><svg><use href="#r-${c.p}"/></svg></span><span>${c.n}</span>`;
    b.setAttribute('aria-pressed', save.char === i ? 'true' : 'false');
    b.onclick = () => { save.char = i; persist(); SFX.click(); renderChars(); box.children[i].focus(); announce(`${c.n} 레이서를 골랐어요`); };
    box.appendChild(b);
  });
}
const stageName = s => s.custom ? s.concept : s.boss ? '보스전' : 'STAGE ' + s.no;
/* 🛠️ 선생님이 만든 코스 (?course= 주소로 받는다. 기록·별은 저장하지 않는다) */
let customStage = null;
const findStage = id => STAGES.find(s => s.id === id) || (customStage && customStage.id === id ? customStage : null);
function starStr(n){ return '⭐'.repeat(n) + '<span style="filter:grayscale(1);opacity:.3">' + '⭐'.repeat(3-n) + '</span>'; }
/* 별이 1~2개인 스테이지: 남은 별을 받으려면 무엇을 하면 되는지 한 줄로.
   별 수와 내 최소 블록 기록으로 알아낸다 (예전 기록처럼 알 수 없으면 두 조건을 모두 적는다) */
function starTodo(s){
  const n = save.stars[s.id] || 0;
  if(!n || n >= (save.peek[s.id] ? 2 : 3)) return '';
  if(s.predict) return '처음 예측에 바로 맞히기';
  const block = `블록 ${s.target}개 이하`, other = s.random ? '3번 연속 성공' : s.boss ? '하트 2개 이상' : '코인 모두 모으기';
  const best = save.best[s.id];
  if(n === 2 && best) return best <= s.target ? `${block}로 ${other}` : block + '로 성공';
  return `${other} · ${block}`;
}
function renderSelect(){
  const g = $('#stageGrid'); g.innerHTML = '';
  const r = classSet.range, nm = n => n === STAGES.length ? '보스전' : 'STAGE ' + n;
  $('#todayNote').hidden = !r && !classSet.inOrder;
  $('#todayNote').textContent = [r ? `📅 오늘 할 스테이지: ${nm(r[0])}${r[1] > r[0] ? ' ~ ' + nm(r[1]) : ''}` : '', classSet.inOrder ? '🔒 앞 스테이지를 깨면 다음 스테이지가 열려요' : ''].filter(Boolean).join(' · ');
  renderRank();
  if(customStage){
    const s = customStage, b = document.createElement('button');
    b.className = 'stage-card custom'; b.dataset.id = s.id;
    b.innerHTML = `<span class="tag" style="background:#0b6b5f">${s.concept}</span><div class="num">🛠️ ${s.concept}</div><div class="ttl">${esc(s.title)}</div><div class="ds">${esc(s.short)}</div>`;
    b.onclick = () => { SFX.click(); openStage(s.id); };
    g.appendChild(b);
  }
  // ④ 구조별 묶음 제목(깬 수)과 ▶ 이어서 하기(아직 못 깬 다음 스테이지)
  const vis = visibleStages(), GROUP = {seq:'① 순차', rep:'② 반복', if:'③ 선택', boss:'👑 보스전'};
  // 다 깼으면: 별 3개가 아닌 스테이지(정답을 본 곳은 2개가 끝이라 뺀다)에 다시 도전
  const allClear = STAGES.every(s => save.stars[s.id]);
  const nextUp = vis.find(s => !save.stars[s.id] && !isLocked(s)), more = !nextUp && vis.find(s => save.stars[s.id] < 3 && !save.peek[s.id]);
  const cb = $('#btnContinue');
  cb.hidden = !nextUp && !more;
  if(nextUp || more){
    cb.textContent = nextUp ? (Object.keys(save.stars).length ? `▶ 이어서 하기 · ${stageName(nextUp)}` : `▶ ${stageName(nextUp)}부터 시작하기`) : `⭐ 별 더 받기 · ${stageName(more)}`;
    cb.onclick = () => { SFX.click(); openStage((nextUp || more).id); };
  }
  $('#allClear').hidden = !allClear;
  if(allClear){
    const left = STAGES.filter(s => save.stars[s.id] < 3).length;
    $('#allClearTxt').textContent = left ? `⭐ 별 ${totalStars(save)} / ${STAGES.length * 3} · 별 3개가 아닌 스테이지 ${left}개에 다시 도전해 보세요` : `⭐ 별 ${STAGES.length * 3}개를 모두 모았어요! 이제 친구에게 도전장을 보내 볼까요?`;
  }
  $('#btnCourse2').hidden = !classSet.kidCourse;
  $('#btnMyCourse').hidden = !classSet.kidCourse;
  let lastCc = null;
  vis.forEach(s => {
    if(s.cc !== lastCc){
      lastCc = s.cc;
      const list = vis.filter(x => x.cc === s.cc), won = list.filter(x => save.stars[x.id]).length;
      const h = document.createElement('div'); h.className = 'sg-head';
      h.innerHTML = `<span>${GROUP[s.cc] || s.concept}</span><span class="sg-n">${won} / ${list.length} 깸</span>`;
      g.appendChild(h);
    }
    const b = document.createElement('button');
    const locked = isLocked(s);
    b.className = 'stage-card' + (s.boss ? ' boss' : '') + (locked ? ' locked' : ''); b.dataset.id = s.id;
    const color = {seq:'var(--move)', rep:'var(--rep)', if:'var(--if)', boss:'#8b3fd9'}[s.cc];
    b.innerHTML = `<span class="tag" style="background:${color}">${s.concept}</span>
      <div><span class="num">${s.boss ? '👑 BOSS' : 'STAGE ' + s.no}</span>${s.predict ? '<span class="kind">🔮 코드 읽기</span>' : s.debug ? '<span class="kind dbg">🐞 디버깅</span>' : ''}</div>
      <div class="ttl">${s.title}</div><div class="ds">${s.short}</div>
      <div class="stars"><span aria-hidden="true">${starStr(save.stars[s.id] || 0)}</span><span class="sr-only">별 3개 중 ${save.stars[s.id] || 0}개</span>${save.best[s.id] ? `<span class="mybest" title="내 최소 블록 수"><span class="sr-only">, 내 최소 블록 </span><span aria-hidden="true">🏅 </span>${save.best[s.id]}개</span>` : ''}${save.peek[s.id] ? '<span class="peek" aria-hidden="true" title="정답을 봤어요">🔑</span><span class="sr-only">, 정답을 봤어요</span>' : ''}</div>`;
    const todo = locked ? '' : starTodo(s);
    if(s.boss && !locked) b.querySelector('.stars').insertAdjacentHTML('beforeend', picTag('t-dragon', '').replace('"pic"', '"boss-pic"'));
    if(todo) b.insertAdjacentHTML('beforeend', `<div class="todo">⭐ 남은 별: ${todo}</div>`);
    if(locked){
      b.querySelector('.stars').innerHTML = '🔒 <span class="lk">앞 스테이지를 깨면 열려요</span>';
      b.setAttribute('aria-disabled', 'true');
      b.onclick = () => { SFX.empty(); toast('🔒 앞 스테이지를 먼저 깨 보세요!'); };
    } else b.onclick = () => { SFX.click(); openStage(s.id); };
    g.appendChild(b);
  });
}

/* =========================================================
   프로그램(블록) 편집기
   ========================================================= */
let stage = STAGES[0];
let program = [], cursor = {key:'root', index:0}, uid = 1, labels = {}, selBlock = 0; // selBlock: 마지막으로 누른 블록 (▲▼✕를 보여 준다)

function newBlock(type){
  const b = {id: uid++, type};
  if(type === 'repeat'){ b.count = stage.untilLabel && !stage.countFirst ? 'until' : 2; b.body = []; }
  if(type === 'if'){ b.cond = stage.conds[0]; b.body = []; b.elseBody = []; }
  return b;
}
function findBlock(id, list = program){
  for(const b of list){
    if(b.id === id) return b;
    if(b.body){ const r = findBlock(id, b.body); if(r) return r; }
    if(b.elseBody){ const r = findBlock(id, b.elseBody); if(r) return r; }
  }
  return null;
}
function getList(key){
  if(key === 'root') return program;
  const [id, br] = key.split(':'); const b = findBlock(+id);
  if(!b) return null;
  return br === 'body' ? b.body : b.elseBody;
}
function findParent(id, list = program, key = 'root'){
  for(let i = 0; i < list.length; i++){
    const b = list[i];
    if(b.id === id) return {list, index:i, key};
    if(b.body){ const r = findParent(id, b.body, b.id + ':body'); if(r) return r; }
    if(b.elseBody){ const r = findParent(id, b.elseBody, b.id + ':else'); if(r) return r; }
  }
  return null;
}
function countBlocks(list = program){ let n = 0; for(const b of list){ n++; if(b.body) n += countBlocks(b.body); if(b.elseBody) n += countBlocks(b.elseBody); } return n; }
function usesUntil(list = program){ return list.some(b => (b.type === 'repeat' && b.count === 'until') || (b.body && usesUntil(b.body)) || (b.elseBody && usesUntil(b.elseBody))); }
function uses(type, list = program){ return list.some(b => b.type === type || (b.body && uses(type, b.body)) || (b.elseBody && uses(type, b.elseBody))); }
function editable(){ return !stage.predict && !['running','ending'].includes(game.state); } // 🔮 예측 스테이지는 프로그램을 고칠 수 없다

/* 프로그램 ↔ 저장용 목록 (정답 예시와 같은 모양: 'forward' / ['repeat', 횟수, 안] / ['if', 조건, 맞을 때, 아니면]) */
function toSpec(list){ return list.map(b => b.type === 'repeat' ? ['repeat', b.count, toSpec(b.body)] : b.type === 'if' ? ['if', b.cond, toSpec(b.body), toSpec(b.elseBody)] : b.type); }
function validSpec(spec, st){
  return Array.isArray(spec) && spec.every(x => {
    if(typeof x === 'string') return st.blocks.includes(x) && x !== 'repeat' && x !== 'if';
    if(!Array.isArray(x) || !st.blocks.includes(x[0])) return false;
    if(x[0] === 'repeat') return ((x[1] === 'until' && !!st.untilLabel) || (Number.isInteger(x[1]) && x[1] >= 2 && x[1] <= 10)) && validSpec(x[2], st);
    return x[0] === 'if' && st.conds.includes(x[1]) && validSpec(x[2], st) && validSpec(x[3] || [], st);
  });
}
/* 1) 스테이지마다 자동 저장 */
let customPrograms = {}; // 선생님·친구 코스는 기록을 남기지 않지만, 목록에 다녀와도 만들던 프로그램은 남게 (새로고침하면 사라진다)
function persistProgram(){
  if(stage.predict) return;
  if(stage.custom){ if(program.length) customPrograms[stage.id] = toSpec(program); else delete customPrograms[stage.id]; return; }
  if(program.length) save.programs[stage.id] = toSpec(program); else delete save.programs[stage.id];
  persist();
}
function loadProgram(){
  const spec = (stage.custom ? customPrograms : save.programs)[stage.id];
  if(!validSpec(spec, stage) || (stage.maxBlocks && countBlocks(buildSolution(spec)) > stage.maxBlocks)) return [];
  return buildSolution(spec);
}
/* 2) 되돌리기: 바꾸기 직전 모습을 쌓아 둔다 */
let undoStack = [];
function snapshot(){ undoStack.push(JSON.stringify(toSpec(program))); if(undoStack.length > 50) undoStack.shift(); }
function undo(){
  if(!editable() || !undoStack.length) return;
  program = buildSolution(JSON.parse(undoStack.pop())); cursor = {key:'root', index:program.length};
  clearMarks(); SFX.click(); onProgramChanged(); toast('↶ 되돌렸어요');
}

/* 실행 중(잠깐 멈춤 포함)이라 프로그램을 바꿀 수 없을 때: 이유를 알려 주고 true */
function busyNotice(){
  if(editable()) return false;
  if(!stage.predict){ toast('▶ 실행 중에는 블록을 바꿀 수 없어요. ⏹ 처음 자리로 돌아가면 고칠 수 있어요'); SFX.empty(); }
  return true;
}
function insertBlock(type){
  if(busyNotice()) return;
  if(stage.maxBlocks && countBlocks() >= stage.maxBlocks){ toast(`블록은 최대 ${stage.maxBlocks}개까지! ` + (uses('repeat') ? '반복 횟수나 안의 블록을 바꿔 보세요' : '🔁 반복을 써 보세요')); SFX.empty(); return; }
  snapshot(); coachNext('insert');
  let list = getList(cursor.key);
  if(!list){ cursor = {key:'root', index:program.length}; list = program; }
  const b = newBlock(type);
  list.splice(Math.min(cursor.index, list.length), 0, b);
  cursor.index = Math.min(cursor.index, list.length - 1) + 1;
  if(type === 'repeat' || type === 'if'){
    cursor = {key: b.id + ':body', index:0};
    toast(type === 'repeat' ? '🔁 반복할 블록을 안에 넣어요' : '🤔 조건이 맞을 때 할 블록을 넣어요');
  }
  SFX.click(); onProgramChanged(); revealCursor();
  if(type !== 'repeat' && type !== 'if') announce(`${ACT[type].text} 블록을 넣었어요. 블록 ${countBlocks()}개`);
}
/* 블록을 넣은 자리(노란 점선)가 화면과 프로그램 칸 안에 보이게 */
function revealCursor(){ const c = document.querySelector('#program .cursor'); if(c) c.scrollIntoView({block:'nearest', behavior: reduceMotion ? 'auto' : 'smooth'}); }
/* 키보드로 넣을 자리를 정했으면 바로 명령 블록을 고를 수 있게 초점을 옮긴다 */
function focusPalette(){ const b = document.querySelector('#palette .pal-btn:not(.off)'); if(b) b.focus({preventScroll:true}); }
function removeBlock(id){
  const p = findParent(id); if(!p) return;
  snapshot();
  const [gone] = p.list.splice(p.index, 1);
  if(selBlock === id) selBlock = 0;
  if(!getList(cursor.key)) cursor = {key:p.key, index:p.index};
  else if(cursor.key === p.key && cursor.index > p.index) cursor.index--;
  SFX.click(); onProgramChanged();
  if(countBlocks([gone]) > 1) toast('안에 든 블록까지 지웠어요. 실수였다면 ↶ 되돌리기');
  else announce(`${gone.type === 'repeat' ? '반복하기' : gone.type === 'if' ? '만약' : ACT[gone.type].text} 블록을 지웠어요`);
}
/* 3) ▲▼: 화면에 보이는 순서대로 한 칸씩 옮긴다. 옆이 반복·만약이면 그 안으로 들어가고, 안쪽 맨 끝이면 밖으로 나온다 */
function moveBlock(id, dir){
  const p = findParent(id); if(!p) return;
  const isBox = x => x && (x.type === 'repeat' || x.type === 'if');
  const nb = p.list[p.index + dir];
  let dest = null, msg = '';
  if(nb && isBox(nb)){
    const br = dir < 0 && nb.type === 'if' ? 'else' : 'body', list = br === 'else' ? nb.elseBody : nb.body;
    dest = {key:nb.id + ':' + br, index: dir < 0 ? list.length : 0};
    msg = nb.type === 'repeat' ? '🔁 반복 안으로 넣었어요' : br === 'else' ? '🤔 만약의 ‘아니면’ 칸으로 넣었어요' : '🤔 만약의 ‘맞을 때’ 칸으로 넣었어요';
  } else if(nb){
    dest = {key:p.key, index:p.index + dir};
  } else if(p.key !== 'root'){
    const [pid, br] = p.key.split(':'), P = findBlock(+pid);
    if(dir < 0 && br === 'else'){ dest = {key:P.id + ':body', index:P.body.length}; msg = '🤔 만약의 ‘맞을 때’ 칸으로 옮겼어요'; }
    else if(dir > 0 && br === 'body' && P.type === 'if'){ dest = {key:P.id + ':else', index:0}; msg = '🤔 만약의 ‘아니면’ 칸으로 옮겼어요'; }
    else { const pp = findParent(P.id); dest = {key:pp.key, index:pp.index + (dir > 0 ? 1 : 0)}; msg = (P.type === 'repeat' ? '🔁 반복' : '🤔 만약') + ' 블록 밖으로 나왔어요'; }
  }
  if(!dest) return;
  snapshot();
  const [b] = p.list.splice(p.index, 1);
  getList(dest.key).splice(dest.index, 0, b); selBlock = b.id;
  cursor = {key:dest.key, index:dest.index + 1};
  SFX.click(); onProgramChanged(); revealCursor();
  if(msg) toast(msg); else announce(dir < 0 ? '위로 옮겼어요' : '아래로 옮겼어요');
}
/* ---------- 블록 끌어다 놓기 (마우스: 6px 움직이면, 터치: 0.35초 꾹 누른 뒤) ----------
   누르기·키보드로 넣는 방법은 그대로 두고, 끌어서 넣거나 옮길 수도 있게 한다 */
let drag = null, dropSuppress = 0;
function dragDown(e, src){
  if(!editable() || e.button > 0 || drag) return;
  if(e.target.closest('select, .pctl')) return;
  drag = {...src, x:e.clientX, y:e.clientY, pid:e.pointerId, on:false, touch:e.pointerType !== 'mouse', target:null};
  if(drag.touch) drag.timer = setTimeout(() => { if(drag && !drag.on) dragStart(); }, 350);
}
function dragName(){ return drag.type ? ACT[drag.type] : ACT[findBlock(drag.id).type]; }
function dragStart(){
  if(!editable() || (drag.id && !findBlock(drag.id))){ drag = null; return; }
  drag.on = true;
  const a = dragName(), g = document.createElement('div');
  g.className = 'drag-ghost'; g.setAttribute('aria-hidden', 'true');
  g.textContent = `${a.icon} ${drag.id ? (findBlock(drag.id).type === 'repeat' ? '반복하기' : findBlock(drag.id).type === 'if' ? '만약' : a.text) : a.text}`;
  document.body.appendChild(g); drag.ghost = g;
  if(drag.id){ const h = document.querySelector(`.phead[data-id="${drag.id}"]`); if(h) h.parentElement.classList.add('dragging'); }
  document.body.classList.add('drag-on');
  if(navigator.vibrate && drag.touch) try{ navigator.vibrate(15); }catch(e){}
  dragMove(drag.x, drag.y);
}
function dragMove(x, y){
  drag.x = x; drag.y = y;
  drag.ghost.style.transform = `translate(${x + 12}px, ${y + 10}px)`;
  const sw = $('.stage-wrap'), edge = getComputedStyle(sw).position === 'sticky' && isPhone() ? Math.max(0, sw.getBoundingClientRect().bottom) : 0; // 위에 붙은 코스 그림 바로 아래도 위쪽 끝으로 본다
  if(y < edge + 50 && (!edge || scrollY > 0)) scrollBy(0, -14); else if(y > innerHeight - 50) scrollBy(0, 14);
  const t = dragTarget(x, y), line = $('#dropLine');
  drag.target = t;
  if(!t){ line.hidden = true; return; }
  const r = t.rect; line.hidden = false;
  line.style.cssText = `left:${r.left}px;top:${t.y - 2}px;width:${r.width}px`;
}
/* 손가락(마우스) 밑의 가장 안쪽 블록 목록과 그 안의 자리 */
function dragTarget(x, y){
  const prog = $('#program'), pr = prog.getBoundingClientRect();
  if(x < pr.left - 20 || x > pr.right + 20 || y < pr.top - 20 || y > pr.bottom + 20) return null;
  let el = document.elementFromPoint(Math.min(Math.max(x, pr.left + 2), pr.right - 2), Math.min(Math.max(y, pr.top + 2), pr.bottom - 2));
  if(el && el.closest('.stage-wrap')) return null; // 코스 그림 뒤에 가려진 자리에는 놓지 않는다
  let wrap = el && el.closest('#program .plist');
  if(!wrap) wrap = prog.querySelector('.plist');
  if(!wrap) return null;
  const key = wrap.dataset.key;
  if(drag.id && key !== 'root'){ const mv = findBlock(drag.id); if(findBlock(+key.split(':')[0], [mv])) return null; } // 자기 안으로는 못 넣는다
  const kids = [...wrap.children].filter(c => c.classList.contains('pblock'));
  let index = kids.length, ly = null;
  for(const k of kids){ const r = k.getBoundingClientRect(); if(y < r.top + r.height/2){ index = +k.dataset.idx; ly = r.top - 3; break; } }
  if(ly === null){ const last = kids[kids.length - 1]; ly = last ? last.getBoundingClientRect().bottom + 2 : wrap.getBoundingClientRect().top + 2; }
  return {key, index, y:ly, rect:wrap.getBoundingClientRect()};
}
function dragEnd(drop){
  const d = drag; drag = null;
  clearTimeout(d.timer);
  if(!d.on) return;
  dropSuppress = performance.now() + 400;
  d.ghost.remove(); $('#dropLine').hidden = true; document.body.classList.remove('drag-on');
  document.querySelectorAll('.pblock.dragging').forEach(x => x.classList.remove('dragging'));
  const t = d.target;
  if(!drop || !t || !editable()) return;
  if(d.type){ cursor = {key:t.key, index:t.index}; insertBlock(d.type); return; }
  const p = findParent(d.id); if(!p) return;
  let index = t.index;
  if(p.key === t.key && index > p.index) index--;
  if(p.key === t.key && index === p.index) return;
  snapshot();
  const [b] = p.list.splice(p.index, 1);
  const list = getList(t.key) || program;
  list.splice(Math.min(index, list.length), 0, b);
  cursor = {key:t.key, index:Math.min(index, list.length - 1) + 1};
  SFX.click(); onProgramChanged(); announce('블록을 옮겼어요');
}
document.addEventListener('pointermove', e => {
  if(!drag || e.pointerId !== drag.pid) return;
  if(!drag.on){
    const dist = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    if(drag.touch){ if(dist > 10){ clearTimeout(drag.timer); drag = null; } } // 꾹 누르기 전에 움직이면 화면 넘기기
    else if(dist > 6) dragStart();
    return;
  }
  e.preventDefault(); dragMove(e.clientX, e.clientY);
});
document.addEventListener('touchmove', e => { if(drag && drag.on) e.preventDefault(); }, {passive:false});
document.addEventListener('pointerup', e => { if(drag && e.pointerId === drag.pid) dragEnd(true); });
document.addEventListener('pointercancel', e => { if(drag && e.pointerId === drag.pid) dragEnd(false); });
document.addEventListener('click', e => { if(e.isTrusted && performance.now() < dropSuppress){ e.stopPropagation(); e.preventDefault(); dropSuppress = 0; } }, true);
document.addEventListener('contextmenu', e => { if(drag) e.preventDefault(); });
document.addEventListener('keydown', e => { if(drag && drag.on && e.key === 'Escape'){ e.stopPropagation(); dragEnd(false); } }, true);

function onProgramChanged(){
  clearMarks();
  renderProgram(); renderPseudo(); renderPalette();
  persistProgram(); updateRunButtons();
}

function renderProgram(){
  const el = $('#program');
  // 다시 그려도 키보드 초점이 같은 단추에 남게
  const af = document.activeElement, fk = af && af !== el && el.contains(af) ? (af.dataset.focus || '') : null;
  el.innerHTML = ''; labels = {};
  el.appendChild(renderList(program, 'root', '', 'num'));
  if(fk !== null){ const t = fk && el.querySelector(`[data-focus="${fk}"]`); (t || el).focus({preventScroll:true}); }
  const n = countBlocks(), bc = $('#blockCount');
  bc.textContent = stage.maxBlocks ? `블록 ${n} / 최대 ${stage.maxBlocks}개` : `블록 ${n}개`;
  bc.classList.toggle('full', !!stage.maxBlocks && n >= stage.maxBlocks);
  el.classList.toggle('locked', !editable());
}
function renderList(list, key, prefix, style){
  const wrap = document.createElement('div'); wrap.className = 'plist'; wrap.dataset.key = key;
  const KOR = '가나다라마바사아자차카타파하';
  list.forEach((b, i) => {
    if(cursor.key === key && cursor.index === i) wrap.appendChild(cursorEl());
    const lab = prefix + (style === 'kor' ? KOR[i % KOR.length] : (i + 1));
    wrap.appendChild(renderBlock(b, key, i, lab));
  });
  if(cursor.key === key && cursor.index >= list.length) wrap.appendChild(cursorEl());
  else {
    const s = document.createElement('button'); s.type = 'button'; s.className = 'slot'; s.dataset.focus = 'slot:' + key;
    s.textContent = list.length ? '＋ 여기 끝에 넣기' : (key === 'root' ? '왼쪽 블록을 눌러 프로그램을 시작해요' : '여기를 누르고 블록을 넣어요');
    s.onclick = e => { e.stopPropagation(); if(!editable()) return; cursor = {key, index:list.length}; SFX.click(); renderProgram();
      if(e.detail === 0){ announce('여기에 넣을 준비가 됐어요. 명령 블록을 고르세요'); focusPalette(); } };
    wrap.appendChild(s);
  }
  return wrap;
}
function cursorEl(){ const d = document.createElement('div'); d.className = 'cursor'; d.textContent = '▶ 여기에 들어가요'; d.setAttribute('aria-label', '블록이 들어갈 자리'); return d; }

function renderBlock(b, key, idx, lab){
  labels[b.id] = lab;
  const info = ACT[b.type];
  const el = document.createElement('div');
  el.className = 'pblock t-' + CAT_CLASS[info.cat]; el.dataset.idx = idx;
  const head = document.createElement('div'); head.className = 'phead' + (b.id === selBlock ? ' sel' : ''); head.dataset.id = b.id;
  const name = b.type === 'repeat' ? '반복하기' : b.type === 'if' ? '만약' : info.text;
  head.innerHTML = `<button type="button" class="pnum" data-focus="num:${b.id}" aria-label="${lab}: ${name}, 누르면 이 블록 아래가 넣을 자리">${lab}</button><span class="picon" aria-hidden="true">${info.icon}</span>`;

  if(b.type === 'repeat'){
    const sel = document.createElement('select');
    for(let n = 2; n <= 10; n++) sel.add(new Option(n + '번', n));
    if(stage.untilLabel) sel.add(new Option(stage.untilLabel, 'until'));
    sel.value = String(b.count); sel.disabled = !editable(); // 실행 중에 바꾸면 돌고 있는 프로그램이 달라진다
    sel.onchange = () => { snapshot(); b.count = sel.value === 'until' ? 'until' : +sel.value; renderPseudo(); clearMarks(); persistProgram(); updateRunButtons(); };
    sel.onclick = e => e.stopPropagation(); sel.dataset.focus = 'sel:' + b.id; sel.setAttribute('aria-label', `${lab}번 반복 횟수`);
    head.appendChild(sel);
    head.insertAdjacentHTML('beforeend', `<span>반복하기</span><span class="iter"></span>`);
  } else if(b.type === 'if'){
    head.insertAdjacentHTML('beforeend', `<span>만약</span>`);
    const sel = document.createElement('select');
    stage.conds.forEach(c => sel.add(new Option(COND[c].icon + ' ' + COND[c].text, c)));
    sel.value = b.cond; sel.disabled = !editable();
    sel.onchange = () => { snapshot(); b.cond = sel.value; renderPseudo(); clearMarks(); persistProgram(); updateRunButtons(); };
    sel.onclick = e => e.stopPropagation(); sel.dataset.focus = 'sel:' + b.id; sel.setAttribute('aria-label', `${lab}번 만약 조건`);
    head.appendChild(sel);
    head.insertAdjacentHTML('beforeend', `<span>이면</span><span class="res"></span>`);
  } else {
    head.insertAdjacentHTML('beforeend', `<span>${info.text}</span>`);
  }
  const ctl = document.createElement('span'); ctl.className = 'pctl';
  [['▲', () => moveBlock(b.id, -1), '위로 옮기기 (반복·만약 안팎으로도)', 'up'], ['▼', () => moveBlock(b.id, 1), '아래로 옮기기 (반복·만약 안팎으로도)', 'down'], ['✕', () => removeBlock(b.id), '지우기', 'del']].forEach(([t, fn, ti, k]) => {
    const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = t; bt.title = ti;
    bt.dataset.focus = k + ':' + b.id; bt.setAttribute('aria-label', `${lab}번 ${name} ${ti}`);
    bt.onclick = e => { e.stopPropagation(); if(editable()) fn(); };
    ctl.appendChild(bt);
  });
  head.appendChild(ctl);
  head.addEventListener('pointerdown', e => dragDown(e, {id:b.id}));
  head.onclick = e => { e.stopPropagation(); if(!editable()) return; cursor = {key, index:idx + 1}; selBlock = b.id; SFX.click(); renderProgram();
    if(e.detail === 0){ announce(`${lab}번 블록 아래에 넣을 준비가 됐어요. 명령 블록을 고르세요`); focusPalette(); } };
  el.appendChild(head);

  if(b.type === 'repeat' || b.type === 'if'){
    const body = document.createElement('div'); body.className = 'pbody';
    body.appendChild(renderList(b.body, b.id + ':body', lab + '-', 'num'));
    el.appendChild(body);
  }
  if(b.type === 'if'){
    const l = document.createElement('div'); l.className = 'pelse-lbl'; l.textContent = '아니면';
    el.appendChild(l);
    const body = document.createElement('div'); body.className = 'pbody';
    body.appendChild(renderList(b.elseBody, b.id + ':else', lab + '-', 'kor'));
    el.appendChild(body);
  }
  return el;
}

function renderPalette(){
  const box = $('#palette');
  const af = document.activeElement, ft = af && box.contains(af) ? af.dataset.type : null;
  box.innerHTML = '';
  if(stage.predict){
    box.classList.remove('more'); box.onscroll = null; // 앞 스테이지의 ‘옆으로 더 있음’ 흐림이 안내 글에 남지 않게
    box.innerHTML = '<div class="predict-note">🔮 <b>예측 스테이지</b><br>블록을 바꿀 수 없어요. <b>읽을 프로그램</b>을 한 줄씩 읽고 카트가 <b>멈출 칸</b>을 맞혀 보세요.</div>';
    return;
  }
  const groups = [['움직임', ['forward','jump','up','down','dodge']], ['아이템', ['item']], ['반복 구조', ['repeat']], ['선택 구조', ['if']]];
  const full = stage.maxBlocks && countBlocks() >= stage.maxBlocks;
  groups.forEach(([name, types]) => {
    const ts = types.filter(t => stage.blocks.includes(t)); if(!ts.length) return;
    const g = document.createElement('div'); g.className = 'pal-group';
    g.innerHTML = `<div class="gname">${name}</div>`;
    ts.forEach(t => {
      const a = ACT[t], b = document.createElement('button');
      b.className = 'pal-btn c-' + CAT_CLASS[a.cat];
      b.innerHTML = `<span class="pi" aria-hidden="true">${a.icon}</span><span>${a.text}<small>${a.desc}</small></span>`; b.dataset.type = t;
      const off = !editable() || !!full; // 못 쓸 때도 누르면 이유를 알려 준다
      b.classList.toggle('off', off); b.setAttribute('aria-disabled', String(off));
      b.onclick = () => insertBlock(t);
      b.addEventListener('pointerdown', e => dragDown(e, {type:t}));
      g.appendChild(b);
    });
    box.appendChild(g);
  });
  // 휴대폰 아래 띠에서 옆으로 더 있으면 오른쪽 끝을 흐리게
  if(ft){ const t = box.querySelector(`[data-type="${ft}"]`); if(t) t.focus({preventScroll:true}); }
  const more = () => box.classList.toggle('more', box.scrollLeft + box.clientWidth < box.scrollWidth - 4);
  box.onscroll = more; requestAnimationFrame(more);
}

/* 의사코드(글로 표현한 알고리즘) */
function renderPseudo(){
  const html = pseudoHTML(program);
  $('#pseudo').innerHTML = html || '<span style="opacity:.6">블록을 넣으면 여기에 알고리즘이 글로 나타나요.</span>';
  const st = [['seq','순차', countBlocks() >= 2], ['rep','반복', uses('repeat')], ['if','선택', uses('if')]];
  $('#structs').innerHTML = '사용한 구조: ' + st.map(([c,n,on]) => `<span class="struct ${c} ${on ? 'on' : ''}">${on ? '✔' : '·'} ${n}</span>`).join('');
}
function pseudoHTML(list){
  const out = [];
  const walk = (list, depth, prefix, style) => {
    const KOR = '가나다라마바사아자차카타파하';
    list.forEach((b, i) => {
      const lab = prefix + (style === 'kor' ? KOR[i % KOR.length] : (i + 1));
      const pad = `padding-left:${depth*20}px`;
      if(b.type === 'repeat'){
        const what = b.count === 'until' ? `<span class="cd">${stage.untilLabel}</span>` : `<span class="cd">${b.count}번</span>`;
        out.push(`<div style="${pad}"><span class="ln">${lab}</span>${what} <span class="kw">반복하기:</span></div>`);
        if(!b.body.length) out.push(`<div style="padding-left:${(depth+1)*20}px;opacity:.5">(비어 있음)</div>`);
        walk(b.body, depth + 1, lab + '-', 'num');
      } else if(b.type === 'if'){
        out.push(`<div style="${pad}"><span class="ln">${lab}</span><span class="kw">만약</span> <span class="cd">(${COND[b.cond].text})</span><span class="kw">면:</span></div>`);
        if(!b.body.length) out.push(`<div style="padding-left:${(depth+1)*20}px;opacity:.5">(아무것도 안 함)</div>`);
        walk(b.body, depth + 1, lab + '-', 'num');
        if(b.elseBody.length){
          out.push(`<div style="${pad}"><span class="ln">${' '.repeat(lab.length)}</span><span class="kw">아니면:</span></div>`);
          walk(b.elseBody, depth + 1, lab + '-', 'kor');
        }
      } else {
        out.push(`<div style="${pad}"><span class="ln">${lab}</span>${ACT[b.type].text}</div>`);
      }
    });
  };
  walk(list, 0, '', 'num');
  return out.length ? `<div style="opacity:.6">시작</div>${out.join('')}<div style="opacity:.6">끝</div>` : '';
}

/* 정답 보기 */
/* 저장된 프로그램을 알고리즘 글(HTML)로 바꾼다. 다른 스테이지·다른 사람의 기록에도 쓴다 (없으면 '') */
function programHTML(sv, s){
  const spec = sv.programs[s.id];
  if(!validSpec(spec, s) || !spec.length) return '';
  const keep = stage; stage = s; // pseudoHTML은 지금 스테이지의 말('~할 때까지')을 쓴다
  try{ return pseudoHTML(buildSolution(spec)); } finally { stage = keep; }
}
/* 🔮 예측 스테이지의 프로그램을 알고리즘 글로 (활동지·리포트용) */
function predictHTML(s){
  const keep = stage; stage = s;
  try{ return pseudoHTML(buildSolution(s.predict)); } finally { stage = keep; }
}
function buildSolution(spec){
  return spec.map(s => {
    if(typeof s === 'string') return newBlock(s);
    const [type, arg, body, elseBody] = s, b = newBlock(type);
    if(type === 'repeat') b.count = arg; else b.cond = arg;
    b.body = buildSolution(body);
    if(type === 'if') b.elseBody = buildSolution(elseBody || []);
    return b;
  });
}
function showAnswer(){
  if(!stage.answer || classSet.hideAnswer) return;
  SFX.click();
  showModal({title:'🔑 정답을 볼까요?', html:`<div class="mtext">먼저 <b>힌트</b>를 보고 스스로 도전해 봤나요?<br>정답은 <b>여러 가지</b>일 수 있어요. 정답을 본 뒤에는 <b>왜 이렇게 했는지</b> 친구에게 설명해 보세요.</div>
    <div class="reflect">🔑 정답을 보면 이 스테이지의 별은 <b>2개까지</b>만 받을 수 있고, 기록에 🔑 표시가 남아요.</div>`,
    buttons:[{text:'조금 더 도전할래요'}, {text:'정답 보기', primary:true, fn:openAnswer}]});
}
function openAnswer(){
  if(!save.peek[stage.id]){ save.peek[stage.id] = true; persist(); $('#tab-mission').innerHTML = missionHTML(); picify($('#tab-mission')); }
  if(stage.predict){
    showModal({title:`🔑 정답 · ${stageName(stage)}`,
      html:`<div class="mtext">카트가 멈추는 곳: <b>${cellName(stage.answer.end)}</b></div>
        <div class="reflect">💬 <b>이렇게 따라가요</b><br>${stage.answer.why}</div>`});
    return;
  }
  const sol = buildSolution(stage.answer.spec);
  showModal({title:`🔑 정답 예시 · ${stageName(stage)}`,
    html:`<div class="pseudo">${pseudoHTML(sol)}</div>
      <div class="reflect">💬 <b>이렇게 생각했어요</b><br>${stage.answer.why}</div>
      <div class="howto">블록 ${countBlocks(sol)}개 · ‘내 프로그램에 불러오기’를 누르면 지금 만든 프로그램은 지워져요.</div>`,
    buttons:[{text:'닫기'}, {text:'🧩 내 프로그램에 불러오기', primary:true, fn:() => {
      if(busyNotice()) return;
      snapshot(); program = buildSolution(stage.answer.spec); cursor = {key:'root', index:program.length};
      onProgramChanged(); toast('정답 블록을 불러왔어요! ▶ 실행해 보세요');
    }}]});
}

function missionHTML(){
  const s = stage;
  const leg = s.legend.map(k => `<span class="li">${tilePic(k)}</span><span><b>${LEGEND[k][1]}</b> : ${LEGEND[k][2]}</span>`).join('');
  let starRule;
  if(s.predict) starRule = ['카트가 멈출 칸을 맞히기', '두 번 안에 맞히기', '처음 예측에 바로 맞히기'];
  else if(s.random) starRule = ['결승선 도착', `블록 ${s.target}개 이하로 성공`, '바뀌는 길에서 <b>3번 연속</b> 성공'];
  else if(s.boss) starRule = ['보스 물리치기', '하트 2개 이상 남기기', `블록 ${s.target}개 이하로 성공`];
  else starRule = ['결승선 도착', '코인 모두 모으기', `블록 ${s.target}개 이하로 성공`];
  return `<div class="mission">${s.mission}</div>
    <b>⭐ 별 얻는 방법</b><ul class="starlist">${starRule.map(r => `<li>⭐ ${r}</li>`).join('')}${save.peek[s.id] ? '<li>🔑 정답을 봐서 이 스테이지는 별 2개까지</li>' : ''}</ul>
    <b>📖 코스 규칙</b><div class="legend" style="margin-top:4px">${leg}</div>${s.predict ? '' : '<button type="button" class="tg coach-again" data-coach>👀 처음 안내(3단계) 다시 보기</button>'}`;
}
/* 👀 처음 안내 다시 보기: 미션 칸·휴대폰 미션 창 어디서 눌러도 (안내를 끝까지 보거나 ✕를 누르면 다시 ‘본 것’으로 저장) */
document.addEventListener('click', e => {
  if(!e.target.closest('[data-coach]') || !editable()) return;
  SFX.click(); closeModal(); coachShow(1); announce(COACH_TXT[1].replace(/<[^>]+>/g, ''));
});
function renderInfo(){
  $('#tab-mission').innerHTML = missionHTML(); picify($('#tab-mission'));
  hintShown = 0; renderHints();
}
function openNextHint(){
  if(hintShown < stage.hints.length) hintShown++;
  $('.tab[data-tab="hint"]').click(); renderHints();
  $('.info').scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block:'start'});
}
/* 휴대폰: 미션 탭이 맨 아래에 있으니 🎯 미션 버튼(처음 들어올 땐 자동)으로 창을 띄운다 */
const PHONE_MQ = '(max-width:720px), (orientation:landscape) and (max-height:500px)'; // 휴대폰 세로·가로
const isPhone = () => matchMedia(PHONE_MQ).matches;
function showMission(){
  showModal({title:`🎯 ${stageName(stage)} 미션`, html:`<div class="mtext">${missionHTML()}</div>`,
    buttons:[{text:'💡 힌트 보러 가기', fn:() => { $('.tab[data-tab="hint"]').click(); $('.info').scrollIntoView({behavior: reduceMotion ? 'auto' : 'smooth', block:'start'}); }}, {text:'시작하기', primary:true}], stick:true});
}
let hintShown = 0, failRun = 0; // failRun: 이 스테이지에서 연속으로 실패한 횟수
function renderHints(box = $('#tab-hint')){ // box: 힌트를 그릴 곳 (휴대폰 💡 힌트 창도 같은 함수를 쓴다)
  box.innerHTML = stage.hints.slice(0, hintShown).map((h, i) => `<div class="hint"><b>힌트 ${i+1}</b><br>${h}</div>`).join('');
  picify(box);
  if(hintShown < stage.hints.length){
    const b = document.createElement('button'); b.className = 'hint-btn';
    b.textContent = hintShown ? '💡 다음 힌트 보기' : '💡 힌트 보기';
    b.onclick = () => { hintShown++; SFX.click(); renderHints(box); if(box.id !== 'tab-hint') renderHints(); announce(`힌트 ${hintShown}. ${stage.hints[hintShown - 1].replace(/<[^>]+>/g, '')}`); const nb = box.querySelector('.hint-btn'); if(nb) nb.focus(); };
    box.appendChild(b);
  } else box.insertAdjacentHTML('beforeend', '<div class="howto">힌트를 모두 봤어요. 친구와 의논해 보는 것도 좋아요!</div>');
  $('#tabbtn-hint').textContent = classSet.hideAnswer ? '💡 힌트' : '💡 힌트·정답';
  if(stage.debug){
    const d = document.createElement('button'); d.className = 'hint-btn';
    d.textContent = '🐞 처음의 틀린 프로그램 다시 불러오기';
    d.onclick = () => {
      if(busyNotice()) return;
      snapshot(); program = buildSolution(stage.debug); cursor = {key:'root', index:program.length};
      clearMarks(); SFX.click(); onProgramChanged();
      toast('🐞 틀린 프로그램을 다시 불러왔어요');
    };
    box.appendChild(d);
  }
  if(classSet.hideAnswer || !stage.answer) return; // 선생님이 정답 보기를 숨겨 둠 (선생님 코스는 정답이 없다)
  const a = document.createElement('button'); a.className = 'hint-btn answer-btn';
  a.textContent = '🔑 정답 보기'; a.onclick = showAnswer;
  box.appendChild(a);
}
/* 휴대폰 💡 힌트: 아래 정보 칸까지 내려가지 않고 창으로 본다 */
function openHintModal(){
  if(!stage) return;
  SFX.click();
  showModal({title:'💡 힌트', html:'<div id="hintModalBox" class="hint-modal"></div>', buttons:[{text:'닫기', primary:true, esc:true}]});
  renderHints($('#hintModalBox'));
}

/* =========================================================
   세계(코스) 상태
   ========================================================= */
let world = null, randomCourse = null, streak = 0;

function parseLanes(lanes){
  const n = lanes[0].length, cols = [];
  for(let c = 0; c < n; c++) cols.push([lanes[0][c], lanes[1][c], lanes[2][c]]);
  return cols;
}
function rnd(n){ return Math.floor(Math.random() * n); }
function resetWorld(regen){
  world = {
    col:0, lane:stage.start, coins:0, steps:0, tick:0, item:null, hearts:3,
    phase:1, bossHp:3, bossHpShown:3, bossDefeated:false,
    trail:[[0, stage.start]], reveal:{}, gen:{cool:3, lastItem:-2}, crash:null, sensor:null,
    hurtUntil:0, bossShakeUntil:0, cols:[], finish:Infinity, totalCoins:0, ran:false,
  };
  if(stage.random){
    if(regen || !randomCourse) randomCourse = stage.gen();
    world.cols = randomCourse.map(c => [...c]);
  } else if(stage.boss){
    bossFill(16);
  } else {
    world.cols = parseLanes(stage.lanes);
  }
  if(!stage.boss){
    world.finish = world.cols.length - 1;
    world.totalCoins = world.cols.flat().filter(t => t === 'C').length;
  }
  vis = {x:0, l:stage.start, z:0, rot:0, s:1, a:1}; anim = null;
  camX = null; particles = []; sparks = [];
  updateHud(); drawMini();
}

function bossFill(upto){
  const w = world;
  while(w.cols.length <= upto){
    const c = w.cols.length;
    if(w.gen.cool > 0){
      const col = ['.','.','.'];
      if(Math.random() < 0.25) col[rnd(3)] = 'C';
      w.cols.push(col); w.gen.cool--; continue;
    }
    if(c - w.gen.lastItem >= (w.phase === 1 ? 6 : 5)){
      w.cols.push(['I','I','I']); w.gen.lastItem = c; w.gen.cool = 1; continue;
    }
    const r = Math.random(), col = ['.','.','.'];
    if(w.phase === 1){
      if(r < 0.38) col.fill('H'); else if(r < 0.85) col[rnd(3)] = 'R';
    } else {
      if(r < 0.3) col.fill('H'); else if(r < 0.6) col[rnd(3)] = 'R'; else if(r < 0.92) col[rnd(3)] = 'B';
    }
    w.cols.push(col);
    w.gen.cool = 1 + (Math.random() < 0.3 ? 1 : 0);
  }
}
function tileAt(l, c){
  if(l < 0 || l > 2) return 'W';
  if(stage.boss) bossFill(c + 2);
  const col = world.cols[c]; return col ? col[l] : '.';
}
const isDanger = t => t === 'R' || t === 'H' || t === 'B' || t === 'W';
const shieldOn = () => stage.boss && world.phase === 2 && Math.floor(world.tick / 3) % 2 === 0;

function evalCond(cond){
  const w = world;
  switch(cond){
    case 'hole':   return tileAt(w.lane, w.col + 1) === 'H';
    case 'rock':   return tileAt(w.lane, w.col + 1) === 'R';
    case 'banana': return tileAt(w.lane, w.col + 1) === 'B';
    case 'item':   return !!w.item;
    case 'shield': return !shieldOn();
  }
  return false;
}

/* =========================================================
   실행기 (제너레이터로 한 단계씩 실행)
   ========================================================= */
const game = {state:'idle', gen:null, timer:null, mode:'run', speed:580, auto:0};
// 느리게 다시 보기는 실패 직전까지 빨리 감는다
const runSpeed = () => runCtx && runCtx.ff ? 110 : game.speed;
let runCtx = null;
/* 결과 창·보스 연출처럼 조금 뒤에 할 일: 스테이지를 나가거나 처음으로 돌아가면 한꺼번에 취소한다 */
const pending = new Set();
function later(fn, ms){ const id = setTimeout(() => { pending.delete(id); fn(); }, ms); pending.add(id); return id; }
function cancelPending(){ clearTimeout(game.timer); pending.forEach(clearTimeout); pending.clear(); }
class ProgErr extends Error{ constructor(reason, block){ super(reason); this.reason = reason; this.block = block; } }

function* exec(list){
  for(const b of list){
    if(ACT[b.type].cat === 'move' || ACT[b.type].cat === 'item'){
      yield {kind:'act', block:b};
    } else if(b.type === 'repeat'){
      if(b.count === 'until'){
        let empty = 0, i = 0;
        for(;;){
          const before = runCtx.actions;
          yield {kind:'loop', block:b, i:++i};
          yield* exec(b.body);
          if(runCtx.actions === before){ if(++empty >= 2) throw new ProgErr('empty', b); } else empty = 0;
        }
      } else {
        for(let i = 0; i < b.count; i++){ yield {kind:'loop', block:b, i:i+1, n:b.count}; yield* exec(b.body); }
      }
    } else if(b.type === 'if'){
      const r = evalCond(b.cond);
      yield {kind:'cond', block:b, result:r};
      yield* exec(r ? b.body : b.elseBody);
    }
  }
}

/* 결과 창이 곧 열린다(0.2~1초): 이때 ▶·👣를 한 번 더 눌러도 결과 창을 지우고 새로 실행하지 않게 */
const resultPending = () => pending.size > 0 && ['done', 'failed', 'phase2-ready'].includes(game.state);
function startRun(mode){
  if(game.state === 'running'){
    if(mode === 'step' && game.mode === 'run'){ // 실행 중 ⏸ 잠깐 멈춤: 다음 단계로 넘어가지 않고 멈춘다
      clearTimeout(game.timer); game.mode = 'step'; updateRunButtons(); toast('⏸ 잠깐 멈췄어요');
      return;
    }
    game.mode = mode; updateRunButtons();
    nextStep();
    return;
  }
  if(game.state === 'ending' || resultPending()) return;
  if(stage.boss && game.state === 'failed' && world.phase === 2) restartPhase2(); // 실패 창을 ‘뒤로’로 닫아도 2페이즈부터 이어서
  if(stage.predict && !game.pick && mode !== 'replay'){ openPick(mode); return; } // 🔮 먼저 멈출 칸을 고른다
  if(!countBlocks()){ game.auto = 0; toast('먼저 블록을 넣어 프로그램을 만들어요!'); SFX.empty(); return; }
  coachNext('run');
  $('#toast').classList.remove('show'); // 실행을 시작하면 남아 있던 알림은 닫아 카트를 가리지 않게
  ac();
  cancelPending();
  const replay = mode === 'replay';
  if(replay) mode = 'run';
  if(game.state !== 'phase2-ready'){
    if(!replay && !stage.custom){ triesOf(save, stage.id).run++; persist(); }
    resetWorld(!!stage.random && !replay); // 다시 보기는 같은 길로
    if(stage.random){ world.ran = true; drawMini(); if(!replay) toast('🔀 길이 바뀌었어요!'); }
    if(stage.predict){ world.pick = replay ? lastPick : game.pick; lastPick = world.pick; drawMini(); }
  } else if(world.p2ran){ triesOf(save, stage.id).run++; persist(); } // 2페이즈 다시 도전도 실행 한 번으로 센다
  else world.p2ran = true;
  clearMarks();
  game.state = 'running'; game.mode = mode;
  runCtx = {actions:0, steps:0, failBlock:null, replay, ff:replay, stopAt:replay ? Math.max(0, lastFail.steps - 2) : 0};
  if(replay) toast('🔁 실패하기 직전까지 빨리 감아요');
  game.gen = exec(program);
  refreshControls();
  game.timer = setTimeout(nextStep, stage.random && mode === 'run' ? 600 : 80);
}
function nextStep(){
  clearTimeout(game.timer);
  if(game.state !== 'running') return;
  let r;
  try{ r = game.gen.next(); }
  catch(err){ if(err instanceof ProgErr){ runCtx.failBlock = err.block; return finishFail(err.reason); } throw err; }
  if(r.done) return finishFail(stage.boss ? 'bossEnd' : 'end');
  runCtx.steps++;
  if(runCtx.ff && runCtx.steps > runCtx.stopAt){ // 다시 보기: 여기부터 한 단계씩
    runCtx.ff = false; game.mode = 'step'; updateRunButtons();
    toast('👣 여기부터 한 단계씩! 👣 버튼을 눌러 보세요');
  }
  const s = r.value, sp = runSpeed();
  if(s.kind !== 'cond') world.sensor = null;
  let dur = sp;
  if(s.kind === 'act'){
    mark(s.block.id, 'hl');
    runCtx.current = s.block;
    const res = doAction(s.block);
    if(game.mode === 'step') announce(describeWorld());
    if(res.end){ game.state = 'ending'; refreshControls(); game.timer = setTimeout(res.end, sp); return; }
  } else if(s.kind === 'cond'){
    mark(s.block.id, s.result ? 'yes' : 'no', s.result ? '✔ 맞아요' : '✘ 아니에요');
    world.sensor = {cond:s.block.cond, result:s.result, t:performance.now(), dur:Math.max(450, sp * 0.9)};
    SFX.cond(s.result); dur = sp * 0.55;
    if(game.mode === 'step') announce(`만약 ${COND[s.block.cond].text}: ${s.result ? '맞아요' : '아니에요'}`);
  } else {
    mark(s.block.id, 'hl', null, s.n ? `${s.i} / ${s.n}번째` : `${s.i}번째`);
    SFX.loop(); dur = sp * 0.35;
    if(game.mode === 'step') announce(`반복 ${s.n ? s.i + '/' + s.n : s.i}번째`);
  }
  if(game.mode === 'run') game.timer = setTimeout(nextStep, dur);
}
function stopRun(){
  cancelPending(); game.auto = 0;
  if(stage.boss && world && world.phase === 2){ restartPhase2(); return; }
  game.state = 'idle'; clearMarks(); resetWorld(false); refreshControls();
}

/* ---------- 행동 ---------- */
function doAction(b){
  const w = world, t = b.type, D = runSpeed() * 0.85;
  runCtx.actions++; w.steps++;
  if(runCtx.actions > (stage.boss ? 900 : 250)){ return {end:() => finishFail('limit')}; }
  if(stage.boss) bossFill(w.col + 16);
  let res;
  if(t === 'item') res = useItem(D);
  else res = moveAction(t, D);
  w.tick++;
  updateHud(); drawMini();
  return res || {};
}

function moveAction(t, D){
  const w = world, L = w.lane, C = w.col;
  let tL = L, tC = C + 1, kind = 'move';
  if(t === 'up') tL = L - 1;
  else if(t === 'down') tL = L + 1;
  else if(t === 'dodge'){
    const cands = [L - 1, L + 1].filter(l => l >= 0 && l <= 2);
    const safe = cands.filter(l => !isDanger(tileAt(l, C + 1)));
    tL = safe.length ? safe[0] : cands[0];
  } else if(t === 'jump'){ tC = C + 2; kind = 'jump'; }
  if(!stage.boss && tC > w.finish) tC = w.finish;

  if(kind === 'jump' && tC > C + 1 && tileAt(L, C + 1) === 'R') return hit('jumprock', C, L, C + 1, L, D);
  if(tL < 0 || tL > 2) return hit('wall', C, L, tC, tL, D);
  const tt = tileAt(tL, tC), j = kind === 'jump' && tC > C + 1 ? 'j' : '';
  if(tt === 'R') return hit(j + 'rock', C, L, tC, tL, D);
  if(tt === 'H') return hit(j + 'hole', C, L, tC, tL, D);
  if(tt === 'B') return hit(j + 'banana', C, L, tC, tL, D);

  animMove(C, L, tC, tL, kind, D);
  kind === 'jump' ? SFX.jump() : SFX.move();
  w.col = tC; w.lane = tL; w.trail.push([tC, tL]);
  collect(tL, tC, D);
  if(!stage.boss && w.col >= w.finish) return {end:() => finishSuccess()};
  return {};
}
function collect(l, c, D){
  const w = world, t = w.cols[c] && w.cols[c][l];
  if(t === 'C'){
    w.cols[c][l] = '.'; w.coins++;
    setTimeout(() => { SFX.coin(); burst(c, l, '#ffd23f', 10); updateHud(); }, D * 0.8);
  } else if(t === 'I'){
    w.cols[c][l] = '.';
    if(!w.item){ w.item = '🚀'; setTimeout(() => { SFX.item(); toast('🚀 로켓 획득!'); burst(c, l, '#b57bff', 14); updateHud(); }, D * 0.8); }
  }
}
function hit(kind, C, L, oC, oL, D){
  const w = world, jumped = kind[0] === 'j', base = kind === 'jumprock' ? 'rock' : jumped ? kind.slice(1) : kind;
  if(jumped) SFX.jump();
  if(base === 'hole'){ animFall(C, L, oC, oL, D, !!stage.boss, jumped); setTimeout(SFX.fall, D * 0.45); }
  else if(base === 'banana'){ animSlip(C, L, oC, oL, D, jumped); setTimeout(SFX.slip, D * 0.45); }
  else { animBump(C, L, oC, oL, D, jumped); setTimeout(() => { SFX.crash(); burst(oC, Math.max(0, Math.min(2, oL)), '#fff3a0', 12, true); }, D * 0.45); }

  if(!stage.boss){
    runCtx.failBlock = runCtx.current;
    w.crash = {c:oC, l:Math.max(0, Math.min(2, oL))}; // 게임 화면·코스 지도에 ❌로 표시
    return {end:() => finishFail(kind)};
  }
  w.hearts--; w.hurtUntil = performance.now() + D + 900;
  setTimeout(() => toast({hole:'🕳️ 구덩이에 빠졌어요! ❤️-1', banana:'🍌 미끄러졌어요! ❤️-1', wall:'🚧 도로 끝에 부딪혔어요! ❤️-1', rock:'🪨 바위에 부딪혔어요! ❤️-1', jumprock:'🪨 바위는 점프로 못 넘어요! ❤️-1',
    jhole:'🕳️ 점프해서 2칸 앞 구덩이에 빠졌어요! ❤️-1', jbanana:'🍌 점프해서 2칸 앞 바나나에 미끄러졌어요! ❤️-1', jrock:'🪨 점프해서 2칸 앞 바위에 부딪혔어요! ❤️-1'}[kind]), D * 0.5);
  if(base === 'rock'){ w.cols[oC][oL] = '.'; }
  else if(base === 'hole' || base === 'banana'){ w.cols[oC][oL] = '.'; w.col = oC; w.lane = oL; w.trail.push([oC, oL]); collect(oL, oC, D); }
  if(w.hearts <= 0){ runCtx.failBlock = runCtx.current; return {end:() => finishFail('hearts')}; }
  return {};
}
function useItem(D){
  const w = world;
  if(!stage.boss) return {};
  if(!w.item){ toast('🎁 가진 아이템이 없어요!'); SFX.empty(); animIdle(D); return {}; }
  w.item = null;
  const blocked = shieldOn();
  animIdle(D);
  SFX.rocket(); launchRocket(D * 0.75, blocked);
  if(blocked) return {};
  w.bossHp--;
  if(w.bossHp <= 0){
    if(w.phase === 1) return {end:() => enterPhase2()};
    w.bossDefeated = true;
    return {end:() => bossDefeated()};
  }
  return {};
}

function enterPhase2(){
  const w = world;
  game.state = 'phase2-ready'; clearMarks(); refreshControls();
  w.phase = 2; w.bossHp = 3; w.bossHpShown = 3; w.item = null; w.tick = 0;
  w.cols.length = w.col + 1; w.gen = {cool:3, lastItem:w.col - 2};
  Object.keys(w.reveal).forEach(k => { if(+k > w.col) delete w.reveal[k]; });
  bossFill(w.col + 16);
  w.checkpoint = {col:w.col, lane:w.lane, hearts:w.hearts};
  w.bossShakeUntil = performance.now() + 1400;
  SFX.phase(); updateHud();
  later(() => showModal({
    title:'⚠️ 2페이즈 돌입!',
    html:`<div class="mtext">용용 대왕 🐲이 <b>화가 났어요!</b> 체력이 다시 3이 되었어요.<br><br>
      • 이제 🍌 <b>바나나</b>도 던져요. (점프하거나 피해요)<br>
      • 🛡️ <b>방패</b>가 3번 움직일 때마다 켜졌다 꺼졌다 해요. 방패가 켜져 있을 때 쏜 로켓은 <b>튕겨 나가요!</b><br><br>
      👉 <b>“만약 보스 방패가 꺼져 있다”</b> 조건을 써서 프로그램을 <b>고쳐 보세요.</b> 준비되면 <b>▶ 2페이즈 시작</b>을 눌러요.</div>`,
    buttons:[{text:'🔧 프로그램 고치기', primary:true}]
  }), 900);
}
function restartPhase2(){
  const w = world, cp = w.checkpoint;
  cancelPending(); sparks = [];
  w.hearts = cp.hearts; w.bossHp = 3; w.bossHpShown = 3; w.item = null; w.tick = 0; w.phase = 2; w.bossDefeated = false;
  w.col = cp.col; w.lane = cp.lane;
  w.cols.length = w.col + 1; w.gen = {cool:3, lastItem:w.col - 2};
  Object.keys(w.reveal).forEach(k => { if(+k > w.col) delete w.reveal[k]; });
  bossFill(w.col + 16);
  vis = {x:w.col, l:w.lane, z:0, rot:0, s:1, a:1}; anim = null;
  game.state = 'phase2-ready'; clearMarks(); refreshControls(); updateHud();
  toast(`🚩 2페이즈부터 다시! ❤️ ${cp.hearts}개`);
}
function bossDefeated(){
  world.bossShakeUntil = performance.now() + 1500;
  for(let i = 0; i < 5; i++) later(() => { SFX.hit(); bossBurst(); }, i * 220);
  later(finishSuccess, 1300);
}

/* ---------- 결과 ---------- */
const FAIL_MSG = {
  rock:'🪨 바위에 부딪혔어요! 바위는 <b>위/아래 차선</b>으로 피해야 해요.',
  jumprock:'🪨 바위는 너무 높아서 <b>점프로 넘을 수 없어요!</b> 차선을 바꿔 피해요.',
  hole:'🕳️ 구덩이에 빠졌어요! 구덩이는 <b>점프</b>로 넘어야 해요.',
  banana:'🍌 바나나를 밟고 미끄러졌어요!',
  jhole:'🕳️ 점프는 했지만 내려앉은 곳(<b>2칸 앞</b>)이 구덩이였어요! 점프는 바로 앞 칸을 건너뛰어 <b>2칸 앞</b>에 내려요. 구덩이 <b>바로 앞 칸</b>에서 점프해 보세요.',
  jrock:'🪨 점프는 했지만 내려앉을 곳(<b>2칸 앞</b>)에 바위가 있었어요! 점프는 <b>2칸 앞</b>에 내려요. 바위는 차선을 바꿔 피해요.',
  jbanana:'🍌 점프는 했지만 내려앉은 곳(<b>2칸 앞</b>)에 바나나가 있었어요! 바나나 <b>바로 앞 칸</b>에서 점프하거나 옆으로 피해요.',
  wall:'🚧 도로 밖으로 나가려고 했어요! 맨 위(맨 아래) 차선에서는 더 올라(내려)갈 수 없어요.',
  end:'🏁 프로그램이 끝났는데 아직 결승선에 도착하지 못했어요. <b>명령이 부족해요.</b>',
  bossEnd:'프로그램이 끝났는데 아직 보스가 남아 있어요! 🔁 <b>“보스를 물리칠 때까지” 반복</b>으로 계속 달리게 해 보세요.',
  empty:'🔁 반복 블록 안에서 카트가 <b>아무 행동도 하지 않고</b> 같은 자리에서 맴돌고 있어요. 반복 안에 움직이는 명령이 있는지 확인해요.',
  limit:'명령을 너무 많이 실행했어요. 끝나지 않는 반복이 있는지 확인해 보세요.',
  hearts:'❤️ 하트를 모두 잃었어요. 어떤 장애물에서 부딪혔는지 살펴보고 조건을 고쳐 보세요.',
};
let lastFail = {steps:0};
/* ---------- 🔮 예측(코드 읽기) 스테이지 ---------- */
let predictMiss = 0, judging = false, lastPick = null; // predictMiss: 이번에 틀린 예측 수
const cellName = p => p ? `${p.c}번 칸 · ${LANE[p.l]} 차선` : '';
function judgePredict(){
  clearTimeout(game.timer);
  const w = world, end = w.crash ? {c:w.crash.c, l:w.crash.l} : {c:w.col, l:w.lane};
  const pick = w.pick, replayed = runCtx && runCtx.replay;
  game.pick = null; lastFail = {steps:runCtx ? runCtx.steps : 0};
  if(replayed){ // 다시 보기는 채점하지 않는다
    game.state = 'done'; refreshControls(); drawMini();
    toast(`🔮 카트는 ${cellName(end)}에 멈췄어요`);
    return;
  }
  if(pick && pick.c === end.c && pick.l === end.l){ judging = true; try{ finishSuccess(); } finally { judging = false; } return; }
  game.state = 'failed'; refreshControls();
  triesOf(save, stage.id).fail++; persist(); failRun++; predictMiss++;
  drawMini(); SFX.fail();
  const btns = [{text:'🔁 느리게 다시 보기', fn:() => startRun('replay')}, {text:'🔮 다시 예측하기', primary:true, esc:true, fn:() => { game.state = 'idle'; resetWorld(false); refreshControls(); openPick('run'); }}];
  let tip = '<div class="howto">💡 코스 지도에서 손가락으로 블록을 <b>하나씩</b> 따라가 보세요. 🔁 느리게 다시 보기로 어디서 생각이 달라졌는지 찾을 수 있어요.</div>';
  if(failRun % 2 === 0 && hintShown < stage.hints.length){
    tip += `<div class="reflect">🤔 ${failRun}번 틀렸어요. 힌트를 하나 볼까요?</div>`;
    btns.unshift({text:'💡 힌트 보기', fn:openNextHint});
  }
  later(() => showModal({title:'🔮 예측과 달라요!', html:`<div class="mtext">내 예측: <b>${cellName(pick)}</b> 🎯<br>카트가 멈춘 곳: <b>${cellName(end)}</b></div>${tip}`, buttons:btns, low:true}), 300);
}
/* 멈출 칸 고르기: 코스와 똑같이 생긴 칸을 눌러 고른다 (then: 고른 뒤 실행할 방법, 없으면 고르기만) */
function openPick(then){
  const cols = parseLanes(stage.lanes), n = cols.length, cur = game.pick;
  const head = `<div class="pk-c pk-h" aria-hidden="true"></div>` + cols.map((_, c) => `<div class="pk-h" aria-hidden="true">${c}</div>`).join('');
  const rows = [0, 1, 2].map(l => `<div class="pk-h pk-lane" aria-hidden="true">${LANE[l]}</div>` + cols.map((col, c) => {
    const t = col[l], start = c === 0 && l === stage.start, fin = c === n - 1;
    const ic = start ? racerPic() : t === '.' ? '' : tilePic(t);
    const bad = t === 'R' || t === 'H';
    const lab = `${c}번 칸 ${LANE[l]} 차선${start ? ', 출발' : ''}${t !== '.' ? ', ' + TNAME[t] : ''}${fin ? ', 결승선' : ''}`;
    return `<button type="button" class="pk${fin ? ' fin' : ''}${cur && cur.c === c && cur.l === l ? ' on' : ''}" data-c="${c}" data-l="${l}"${bad || start ? ' disabled' : ''} aria-label="${lab}">${ic}</button>`;
  }).join('')).join('');
  showModal({title:'🔮 카트는 어디에 멈출까요?', html:`<div class="mtext">프로그램을 끝까지 읽고, 카트가 <b>멈출 칸</b>을 눌러 고르세요. (위 숫자는 칸 번호, 0번 칸이 출발)</div>
    <div class="pk-wrap" role="group" aria-label="멈출 칸 고르기"><div class="pk-grid" style="grid-template-columns:auto repeat(${n}, minmax(26px, 1fr))">${head}${rows}</div></div>`,
    buttons:[{text:'닫기'}]});
  const pw = $('#mbox .pk-wrap');
  if(pw.scrollWidth > pw.clientWidth + 2) pw.insertAdjacentHTML('afterend', `<div class="howto">👉 옆으로 밀면 <b>${n - 1}번 칸(결승선)</b>까지 더 있어요.</div>`);
  $('#mbox').querySelectorAll('.pk').forEach(b => b.onclick = () => {
    game.pick = {c:+b.dataset.c, l:+b.dataset.l};
    SFX.click(); closeModal(); updatePick(); drawMini();
    announce(`예측: ${cellName(game.pick)}`);
    if(then) startRun(then);
  });
}
function updatePick(){
  const b = $('#btnPick');
  b.hidden = !stage.predict;
  if(!stage.predict) return;
  b.textContent = game.pick ? `🎯 내 예측: ${cellName(game.pick)}` : '🎯 멈출 칸 고르기';
}
const blockName = b => b.type === 'repeat' ? '반복하기' : b.type === 'if' ? '만약' : ACT[b.type].text;
/* 실패 창 안에 틀린 블록과 바로 앞뒤 블록을 보여 준다 (창이 프로그램을 가려도 어디인지 알 수 있게) */
function failBlocksHTML(fb){
  const p = findParent(fb.id); if(!p) return '';
  const full = b => b.type === 'repeat' ? (b.count === 'until' ? stage.untilLabel : b.count + '번') + ' 반복하기' : b.type === 'if' ? `만약 ${COND[b.cond].text}` : ACT[b.type].text;
  return `<ul class="fail-blocks">${[-1, 0, 1].map(d => p.list[p.index + d]).filter(Boolean).map(b => `<li${b === fb || b.id === fb.id ? ' class="bad"' : ''}><span>${labels[b.id]}</span><span aria-hidden="true">${ACT[b.type].icon}</span><span>${full(b)}</span>${b.id === fb.id ? '<span class="fb-here">👈 여기</span>' : ''}</li>`).join('')}</ul>`;
}
/* 실패 까닭: 지금 프로그램·스테이지에 맞는 다음 할 일을 덧붙인다 */
function failText(reason){
  if(reason === 'end' && uses('repeat')) return '🏁 프로그램이 끝났는데 아직 결승선에 도착하지 못했어요. <b>반복 횟수</b>가 모자라지 않은지, 빠진 명령이 없는지 살펴보세요.';
  const dodge = ['rock', 'jumprock', 'jrock', 'wall'].includes(reason) && stage.blocks.includes('dodge') ? '<br>↕️ <b>옆으로 피하기</b>는 안전한 차선을 스스로 골라요.' : '';
  return (FAIL_MSG[reason] || '실패했어요.') + dodge;
}
function finishFail(reason){
  if(stage.predict && !judging) return judgePredict();
  clearTimeout(game.timer);
  game.state = 'failed'; refreshControls(); game.auto = 0;
  const replayed = runCtx && runCtx.replay;
  if(stage.random){ streak = 0; updateHud(); }
  if(!replayed){ if(!stage.custom){ triesOf(save, stage.id).fail++; persist(); } failRun++; }
  lastFail = {steps:runCtx ? runCtx.steps : 0};
  drawMini();
  SFX.fail();
  const fb = runCtx && runCtx.failBlock;
  let where = '';
  if(fb && labels[fb.id] !== undefined){
    clearMarks(); mark(fb.id, 'err');
    where = `<div class="reflect">🔎 문제가 생긴 블록: <b>${labels[fb.id]}번 「${blockName(fb)}」</b>${failBlocksHTML(fb)}</div>`;
  }
  const toBlock = () => { const h = fb && document.querySelector(`.phead[data-id="${fb.id}"]`); if(h) h.scrollIntoView({block:'center', behavior: reduceMotion ? 'auto' : 'smooth'}); };
  let btns = [{text:'🔧 프로그램 고치기', primary:true, esc:true, fn:toBlock}];
  if(!stage.boss && lastFail.steps > 1) btns.unshift({text:'🔁 느리게 다시 보기', fn:() => startRun('replay')});
  if(stage.boss && world.phase === 2){
    btns = [{text:'처음부터 다시', fn:() => { game.state = 'idle'; resetWorld(false); refreshControls(); }},
            {text:'🔧 고쳐서 2페이즈부터', primary:true, fn:restartPhase2}];
  }
  let tip = stage.boss ? '' : '<div class="howto">💡 <b>👣 한 단계씩</b> 버튼으로 실행하면 어디서 틀렸는지 찾기 쉬워요.</div>';
  if(!replayed && failRun % 3 === 0 && hintShown < stage.hints.length){ // 3번 연속 실패하면 힌트를 권한다
    tip += `<div class="reflect">🤔 ${failRun}번 연속 실패했어요. 힌트를 하나 볼까요?</div>`;
    btns.unshift({text:'💡 힌트 보기', fn: stage.boss && world.phase === 2 ? () => { restartPhase2(); openNextHint(); } : openNextHint}); // 2페이즈에서 힌트를 봐도 2페이즈부터 이어서
  }
  // 창은 화면 아래쪽에 띄워 코스(❌ 부딪힌 곳)를 가리지 않는다
  later(() => { $('.stage-wrap').scrollIntoView({block:isPhone() ? 'start' : 'nearest', behavior: reduceMotion ? 'auto' : 'smooth'}); showModal({title:'앗, 다시 도전!', html:`<div class="mtext">${failText(reason)}</div>${where}${tip}`, buttons:btns, low:true}); }, 250);
}
function finishSuccess(){
  if(stage.predict && !judging) return judgePredict();
  clearTimeout(game.timer);
  const w = world;
  game.state = 'done'; clearMarks(); refreshControls();
  const n = countBlocks();
  let stars = 1, rules, goal = ''; // goal: 별을 더 받으려면 무엇을 하면 되는지
  const less = n - stage.target, blockGoal = `블록을 ${less}개 더 줄이면 ⭐`;
  if(stage.predict){
    stars = predictMiss === 0 ? 3 : predictMiss === 1 ? 2 : 1;
    rules = [`예측이 맞았어요: ${cellName(world.pick)} ✔`, predictMiss ? `${predictMiss + 1}번째 예측에 맞혔어요` : '처음 예측에 바로 맞혔어요 ✔'];
  } else if(stage.random){
    streak++; updateHud();
    const s2 = n <= stage.target, s3 = streak >= 3;
    stars += (s2 ? 1 : 0) + (s3 ? 1 : 0);
    rules = [`결승선 도착 ✔`, `블록 ${stage.target}개 이하 ${s2 ? '✔' : `✘ (지금 ${n}개) → <b>${blockGoal}</b>`}`, `3번 연속 성공 ${s3 ? '✔' : `— 지금 ${streak}번 연속 → <b>${3 - streak}번 더 성공하면 ⭐</b>`}`];
    goal = !s2 ? blockGoal : !s3 ? `${3 - streak}번 더 연속으로 성공하면 ⭐` : '';
  } else if(stage.boss){
    const s2 = w.hearts >= 2, s3 = n <= stage.target;
    stars += (s2 ? 1 : 0) + (s3 ? 1 : 0);
    rules = ['보스 물리치기 ✔', `하트 2개 이상 ${s2 ? '✔' : '✘ → <b>장애물 조건을 고쳐 덜 부딪히면 ⭐</b>'}`, `블록 ${stage.target}개 이하 ${s3 ? '✔' : `✘ (지금 ${n}개) → <b>${blockGoal}</b>`}`];
    goal = !s2 ? '하트를 2개 이상 남기면 ⭐' : !s3 ? blockGoal : '';
  } else {
    const s2 = w.coins >= w.totalCoins, s3 = n <= stage.target;
    stars += (s2 ? 1 : 0) + (s3 ? 1 : 0);
    const coinGoal = `코인 ${w.totalCoins - w.coins}개를 더 모으면 ⭐`;
    rules = ['결승선 도착 ✔', `코인 모두 모으기 ${s2 ? '✔' : `✘ (${w.coins}/${w.totalCoins}) → <b>${coinGoal}</b>`}`, `블록 ${stage.target}개 이하 ${s3 ? '✔' : `✘ (지금 ${n}개) → <b>${blockGoal}</b>`}`];
    goal = !s2 ? coinGoal : !s3 ? blockGoal : '';
  }
  failRun = 0;
  if(!stage.custom){ const tr = triesOf(save, stage.id); if(!tr.first) tr.first = tr.run || 1; }
  if(save.peek[stage.id] && stars > 2){ stars = 2; rules.push('🔑 정답을 본 스테이지라 별은 2개까지예요'); }
  if(stage.countFirst && !usesUntil()) rules.push('💡 숫자 횟수로 성공했어요. 길이가 더 길면 어떻게 될까요? 반복을 <b>‘' + stage.untilLabel + '’</b>로 바꿔 보세요');
  const before = rankOf(totalStars(save)), badgesBefore = BADGES.filter(([cc]) => badgeOn(save, cc));
  const clearBefore = STAGES.every(s => save.stars[s.id]);
  let best = ''; // 🏅 내 최소 블록 수 (예측 스테이지는 블록을 고칠 수 없어 빼고)
  if(!stage.custom && !stage.predict){
    const prev = save.best[stage.id];
    if(!prev || n < prev) save.best[stage.id] = n;
    best = prev && n < prev ? `<div class="reflect">🏅 <b>새 기록!</b> 블록 ${n}개로 성공했어요. 지난 기록(${prev}개)보다 ${prev - n}개 줄였어요.</div>`
      : prev ? `<div class="reflect">🏅 내 최소 블록 기록: <b>${prev}개</b>${n > prev ? ` · 이번에는 ${n}개` : ''}</div>` : '';
  }
  if(!stage.custom){ save.stars[stage.id] = Math.max(save.stars[stage.id] || 0, stars); persist(); }
  const clearNow = !clearBefore && STAGES.every(s => save.stars[s.id]);
  renderRank();
  const after = rankOf(totalStars(save)), newBadges = BADGES.filter(([cc]) => badgeOn(save, cc) && !badgesBefore.some(b => b[0] === cc));
  const cheer = best + (clearNow ? `<div class="reflect">🏆 <b>모든 스테이지를 깼어요!</b> 스테이지 목록에서 🎓 수료증을 인쇄할 수 있어요.</div>` : '') +
    (after !== before ? `<div class="reflect">🏅 새 칭호! ${after[1]} <b>${after[2]}</b></div>` : '') +
    newBadges.map(([, name]) => `<div class="reflect">🎖️ <b>${name}</b> 배지를 받았어요! ${name} 스테이지를 모두 깼어요.</div>`).join('');
  SFX.win(); confetti();
  if(stage.random && game.auto > 1){ // 🔁 3번 연속 실행: 다음 길로 바로
    game.auto--;
    toast(`✅ ${streak}번 연속 성공! 다음 길로…`);
    later(() => startRun('run'), 1100);
    return;
  }
  game.auto = 0;
  const vlist = visibleStages(), vi = vlist.indexOf(stage), next = stage.custom ? null : vi >= 0 ? vlist[vi + 1] : STAGES[STAGES.indexOf(stage) + 1];
  const btns = [goal && stars < 3 && !save.peek[stage.id]
    ? {text:'⭐ 별 더 받기 도전', esc:true, fn:() => { game.state = 'idle'; resetWorld(false); refreshControls(); toast('🎯 ' + goal); }}
    : {text:'🔧 프로그램 다듬기'}];
  if(stage.random) btns.push({text:'🔀 다른 길로 다시', fn:() => startRun('run')});
  if(next) btns.push({text:`다음 스테이지 ▶`, primary:true, fn:() => openStage(next.id)});
  else btns.push({text:'🗺️ 스테이지 목록', primary:true, fn:() => { renderSelect(); show('screen-select'); }});
  const big = [0,1,2].map(i => `<span class="${i < stars ? '' : 'off'}">⭐</span>`).join('');
  later(() => {
  showModal({
    title: stage.boss ? '🎉 용용 대왕을 물리쳤어요!' : stage.predict ? '🔮 예측 성공!' : '🎉 결승선 도착!',
    html:`<div class="bigstars">${big}</div>
      <div class="mtext">${rules.map(r => '• ' + r).join('<br>')}</div>
      <div class="stat"><span>🧩 ${stage.predict ? '읽은' : '사용한'} 블록</span><b>${n}개</b><span>👣 실행한 명령</span><b>${w.steps}번</b><span>🪙 모은 코인</span><b>${w.coins}개</b></div>
      ${cheer}${stage.custom ? `<div class="reflect">🗣️ <b>생각해 보기</b><br>${stage.reflect}</div>` : `<div class="reflect"><label for="noteIn">🗣️ <b>생각해 보기</b><br>${stage.reflect}</label>
        <textarea id="noteIn" class="note-in" rows="2" maxlength="${NOTE_MAX}" placeholder="내 생각을 적어 보세요 (적으면 바로 저장돼요)"></textarea></div>`}`,
    buttons:btns
  });
  { // 생각해 보기 답: 적는 대로 저장한다
    const t = $('#noteIn'); if(!t) return;
    const id = stage.id; t.value = save.notes[id] || '';
    t.oninput = () => { const v = t.value.slice(0, NOTE_MAX); if(v.trim()) save.notes[id] = v; else delete save.notes[id]; persist(); };
  }
  }, stage.boss ? 200 : 500);
}

/* ---------- 블록 표시 ---------- */
function mark(id, cls, res, iter){
  document.querySelectorAll('.phead.hl,.phead.yes,.phead.no').forEach(e => { e.classList.remove('hl','yes','no'); const r = e.querySelector('.res'); if(r) r.style.display = 'none'; });
  const h = document.querySelector(`.phead[data-id="${id}"]`); if(!h) return;
  h.classList.add(cls);
  if(res){ const r = h.querySelector('.res'); if(r){ r.textContent = res; r.style.display = 'inline-block'; } }
  if(iter){ const it = h.querySelector('.iter'); if(it){ it.textContent = iter; it.style.display = 'inline-block'; } }
  followBlock(h);
}
/* 실행 중인 블록이 화면 밖이면 따라간다 (실행 중에는 게임 화면이 위에 붙어 있으므로 그 아래 보이는 곳으로) */
function followBlock(h){
  if(!['running', 'ending'].includes(game.state) || $('#modal').classList.contains('show')) return;
  const hr = h.getBoundingClientRect(), top = Math.max(0, $('.stage-wrap').getBoundingClientRect().bottom) + 8, bottom = innerHeight - 8;
  if(hr.top >= top && hr.bottom <= bottom) return;
  scrollBy({top: hr.top - (top + Math.max(0, (bottom - top - hr.height) / 3)), behavior: reduceMotion || game.speed < 300 ? 'auto' : 'smooth'});
}
function clearMarks(){
  document.querySelectorAll('.phead').forEach(e => {
    e.classList.remove('hl','yes','no','err');
    e.querySelectorAll('.res,.iter').forEach(x => x.style.display = 'none');
  });
}
function refreshControls(){
  const st = game.state, busy = st === 'running' || st === 'ending';
  updateRunButtons();
  $('#btnClear').disabled = busy;
  $('#screen-game').classList.toggle('busy', busy);
  if(busy) courseBig(true); else if(st === 'idle') courseBig(false);
  renderProgram(); renderPalette();
}

/* 세워 든 휴대폰: 실행하면 코스 그림을 크게, 고칠 때는 낮게 (다른 화면에서는 크기가 바뀌지 않는다).
   실패·성공 창이 떠 있는 동안에는 크게 두고, 창을 닫으면 줄인다 (closeModal) */
function courseBig(on){
  const sc = $('#screen-game'); if(sc.classList.contains('big') === on) return;
  const h = cv.offsetHeight; sc.classList.toggle('big', on);
  if(sc.classList.contains('active') && cv.offsetHeight !== h){ resize(); coachPlace(); }
}

/* 실행·멈춤·되돌리기 버튼 글자와 상태 (프로그램을 다시 그리지 않아 실행 중 표시가 지워지지 않는다) */
function updateRunButtons(){
  const st = game.state, busy = st === 'running' || st === 'ending';
  $('#btnRun').disabled = st === 'ending' || (st === 'running' && game.mode === 'run');
  $('#btnRun').textContent = st === 'phase2-ready' ? '▶ 2페이즈 시작!' : (st === 'running' && game.mode === 'step' ? '▶ 계속' : stage.predict && !game.pick ? '🔮 예측하고 실행' : '▶ 실행');
  $('#btnPick').disabled = busy; updatePick();
  $('#btnStep').disabled = st === 'ending';
  const short = matchMedia('(max-width:1150px), (max-height:860px)').matches; // 태블릿·세로가 짧은 노트북: 도구줄이 한 줄에 들어가게 짧은 이름
  $('#btnStep').textContent = st === 'running' && game.mode === 'run' ? '⏸ 잠깐 멈춤' : short ? '👣 한 단계' : '👣 한 단계씩';
  $('#btnStop').textContent = stage.boss && world && world.phase === 2 ? '⏹ 2페이즈 처음' : short ? '⏹ 처음으로' : '⏹ 카트 처음 자리로';
  $('#btnTriple').textContent = short ? '🔁 3연속' : '🔁 3번 연속 실행';
  $('#btnUndo').disabled = busy || !undoStack.length;
  // 휴대폰 아래 띠의 실행 단추도 같은 모습으로
  [['#mRun', '#btnRun'], ['#mStep', '#btnStep']].forEach(([m, b]) => { $(m).textContent = $(b).textContent.replace('👣 한 단계씩', '👣 한 단계'); $(m).disabled = $(b).disabled; });
  $('#mStop').textContent = stage.boss && world && world.phase === 2 ? '⏹ 2페이즈 처음' : '⏹ 처음으로';
  ['#btnStop', '#mStop'].forEach(q => $(q).classList.toggle('calm', st === 'idle'));
  $('#btnTriple').hidden = !stage.random; $('#btnTriple').disabled = busy;
}

/* ---------- HUD ---------- */
function updateHud(){
  if(!world) return;
  const w = world, parts = [];
  if(stage.boss){
    parts.push(`<div class="hud-box">${'❤️'.repeat(Math.max(0, w.hearts))}${'🤍'.repeat(Math.max(0, 3 - w.hearts))}</div>`);
    parts.push(`<div class="hud-box">🎁 ${w.item ? w.item + ' 로켓' : '없음'}</div>`);
    parts.push(`<div class="hud-box phase">${w.phase === 1 ? '1페이즈' : '🔥 2페이즈'}</div>`);
  } else {
    parts.push(`<div class="hud-box">🪙<span class="sr-only">코인</span> ${w.coins}${stage.random ? '' : ' / ' + w.totalCoins}</div>`);
  }
  parts.push(`<div class="hud-box steps">👣 ${w.steps}</div>`);
  if(stage.random) parts.push(`<div class="hud-box">🔥 연속 성공 ${streak}</div>`);
  $('#hud').innerHTML = parts.join(''); picify($('#hud'));
  measureHud();
  $('#game').setAttribute('aria-label', '게임 화면. ' + describeWorld());
}
/* 화면 읽기용: 카트 위치와 바로 앞 칸 */
function describeWorld(){
  const w = world; if(!w) return '';
  let t = `카트: ${w.col}번 칸, ${LANE[w.lane]} 차선. 바로 앞 칸: ${TNAME[tileAt(w.lane, w.col + 1)] || '빈칸'}.`;
  if(stage.boss) t += ` 하트 ${w.hearts}개, 로켓 ${w.item ? '있음' : '없음'}, ${w.phase}페이즈, 보스 체력 ${w.bossHp}${w.phase === 2 ? ', 방패 ' + (shieldOn() ? '켜짐' : '꺼짐') : ''}.`;
  else t += ` 코인 ${w.coins}${stage.random ? '' : '/' + w.totalCoins}개. 결승선은 ${w.finish}번 칸.`;
  return t;
}
/* 화면 읽기용: 코스 지도를 차선별 글로 */
function courseText(){
  const w = world;
  return (stage.random && !w.ran ? '실행하면 길이 새로 바뀌어요. 지금 지도는 예시예요. ' : '') + '코스 지도. ' + [0, 1, 2].map(l => {
    const items = w.cols.map((c, i) => c[l] !== '.' ? `${i}번 ${TNAME[c[l]]}` : null).filter(Boolean);
    return `${LANE[l]} 차선: ${items.length ? items.join(', ') : '없음'}`;
  }).join('. ') + `. 출발은 0번 칸 ${LANE[stage.start]} 차선, 결승선은 ${w.finish}번 칸.`;
}
let hudR = {right:0, bottom:0};
function measureHud(){
  const r = $('#hud').getBoundingClientRect(), c = $('#game').getBoundingClientRect();
  hudR = r.width ? {right:r.right - c.left, bottom:r.bottom - c.top} : {right:0, bottom:0};
}
let toastTimer = null;
/* 알림: 게임 화면에서는 게임 그림 위에, 다른 화면(첫 화면·스테이지 선택·창)에서는 화면 위쪽에 띄운다 */
function toast(msg){
  const inGame = $('#screen-game').classList.contains('active') && !$('#modal').classList.contains('show');
  const t = $(inGame ? '#toast' : '#toastG'), other = $(inGame ? '#toastG' : '#toast');
  other.classList.remove('show'); other.textContent = '';
  t.innerHTML = msg; picify(t); t.classList.add('show');
  const ms = Math.min(4000, 1300 + Math.max(0, t.textContent.length - 14) * 60); // 긴 알림은 조금 더 오래
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- 모달 ---------- */
let modalReturn = null, modalEsc = null;
function showModal({title, html, buttons, low, wide, stick}){ // stick: 내용이 길어도 단추 줄이 늘 보이게
  $('#modal').classList.toggle('low', !!low);
  const box = $('#mbox'); box.classList.toggle('wide', !!wide); box.classList.toggle('stick', !!stick);
  box.innerHTML = `<h2 id="mtitle">${title}</h2><div id="mdesc">${html}</div><div class="mbtns"></div>`;
  box.querySelectorAll('.mtext,.mission,.howto,.hint,.stat').forEach(picify);
  const bb = box.querySelector('.mbtns');
  modalEsc = null;
  (buttons || [{text:'확인', primary:true}]).forEach(b => {
    const e = document.createElement('button'); e.type = 'button'; e.className = 'mbtn' + (b.primary ? ' primary' : ''); e.textContent = b.text;
    e.onclick = () => { if(!b.keep) closeModal(); SFX.click(); if(b.fn) b.fn(); }; // keep: 창을 닫지 않는 단추
    if(b.esc || (!b.fn && !modalEsc)) modalEsc = e; // Esc는 esc 표시가 있는 단추, 없으면 '닫기·취소'처럼 아무 일도 하지 않는 단추와 같게
    bb.appendChild(e);
  });
  if(!$('#modal').classList.contains('show')) modalReturn = document.activeElement;
  pushGuard(); // 첫 화면에서도 휴대폰 ‘뒤로’가 창만 닫게
  $('#modal').classList.add('show');
  (bb.querySelector('.primary') || bb.querySelector('button')).focus({preventScroll:true});
}
function closeModal(){
  const was = $('#modal').classList.contains('show');
  $('#modal').classList.remove('show');
  if(was && !['running', 'ending'].includes(game.state)) courseBig(false);
  if(was && modalReturn && document.contains(modalReturn) && modalReturn.offsetParent !== null) modalReturn.focus({preventScroll:true});
  modalReturn = null;
}
document.addEventListener('keydown', e => { // 창의 글을 눌러 초점이 빠져도 Esc·Tab이 창에 듣게 문서 전체에서 받는다
  if(!$('#modal').classList.contains('show') || $('.yq-close,[data-ysi-close]')) return;
  if(e.key === 'Escape'){ e.stopImmediatePropagation(); if(modalEsc){ e.preventDefault(); modalEsc.click(); } return; } // 게임 단축키(Esc = 처음 자리로)까지 이어지지 않게
  if(e.key !== 'Tab') return;
  const f = [...$('#mbox').querySelectorAll('button,select,input,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled);
  if(!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
  else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  else if(!$('#mbox').contains(document.activeElement)){ e.preventDefault(); first.focus(); }
});

/* =========================================================
   그리기
   ========================================================= */
const cv = $('#game'), cx = cv.getContext('2d');
const mini = $('#mini'), mx = mini.getContext('2d');
let W = 0, H = 0, MW = 0, MH = 0, DPR = 1;
let vis = {x:0, l:1, z:0, rot:0, s:1, a:1}, anim = null, camX = null, particles = [], sparks = [];
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function resize(){
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const m = mini.getBoundingClientRect(); MW = m.width; MH = m.height;
  mini.width = Math.round(MW * DPR); mini.height = Math.round(MH * DPR); mx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawMini(); measureHud();
  if(stage) updateRunButtons(); // 화면 폭에 따라 단추 이름 길이를 바꾼다
}
function geom(){
  const low = H < 170, lane = H * (low ? 0.6 : 0.55) / 3; // 낮은 그림(휴대폰 편집·작은 노트북)에서는 길을 조금 더 크게
  const tileW = Math.max(low ? 42 : 54, Math.min(110, W / 9.5, lane * 2.6)); // 칸이 납작해지지 않게
  const laneH = Math.min(lane, tileW * 0.82);
  const roadTop = H - laneH * 3 - Math.max(22, H * 0.09);
  return {tileW, laneH, roadTop, laneY: l => roadTop + laneH * (l + 0.5)};
}
const ease = p => p < 0.5 ? 2*p*p : 1 - Math.pow(-2*p + 2, 2) / 2;

function setAnim(dur, f){ anim = {t0:performance.now(), dur, f}; }
function animMove(C, L, tC, tL, kind, D){
  setAnim(D, p => { const e = ease(p); return {x:C + (tC - C)*e, l:L + (tL - L)*e, z: kind === 'jump' ? Math.sin(p*Math.PI)*1.1 : 0, rot:(tL - L)*Math.sin(p*Math.PI)*-0.28 + (kind === 'jump' ? -Math.sin(p*Math.PI)*0.25 : 0), s:1, a:1}; });
}
function animBump(C, L, oC, oL, D, jump){
  setAnim(D, p => {
    const k = p < 0.45 ? ease(p/0.45)*0.55 : 0.55*(1 - ease((p - 0.45)/0.55));
    return {x:C + (oC - C)*k, l:L + (oL - L)*k*0.8, z: jump ? Math.sin(Math.min(1, p/0.45)*Math.PI*0.5)*0.6*(p < 0.45 ? 1 : 1 - (p-0.45)/0.55) : 0, rot: p > 0.45 ? (p - 0.45)/0.55*Math.PI*2 : 0, s:1, a:1};
  });
}
function animFall(C, L, oC, oL, D, respawn, jump){
  setAnim(D, p => {
    if(p < 0.45){ const q = p/0.45, e = ease(q); return {x:C + (oC - C)*e, l:L + (oL - L)*e, z: jump ? Math.sin(q*Math.PI)*1.1 : 0, rot:0, s:1, a:1}; }
    const q = (p - 0.45)/0.55;
    if(respawn && q > 0.7) return {x:oC, l:oL, z:(1 - q)*3, rot:0, s:1, a:1};
    return {x:oC, l:oL, z:-q*0.4, rot:q*3, s:1 - q*0.85, a:1 - q*0.6};
  });
}
function animSlip(C, L, oC, oL, D, jump){
  if(!jump){ setAnim(D, p => { const e = ease(p); return {x:C + (oC - C)*e, l:L + (oL - L)*e, z:0, rot:p*Math.PI*4, s:1, a:1}; }); return; }
  // 점프해서 바나나 위에 내려앉은 뒤 빙글빙글
  setAnim(D, p => { const q = Math.min(1, p/0.45), e = ease(q); return {x:C + (oC - C)*e, l:L + (oL - L)*e, z: p < 0.45 ? Math.sin(q*Math.PI)*1.1 : 0, rot: p < 0.45 ? 0 : (p - 0.45)/0.55*Math.PI*4, s:1, a:1}; });
}
function animIdle(D){ const v = {...vis}; setAnim(D, p => ({...v, z:Math.sin(p*Math.PI)*0.15})); }
function curVis(now){
  if(!anim) return vis;
  const p = Math.min(1, (now - anim.t0)/anim.dur);
  vis = anim.f(p);
  if(p >= 1){
    if(game.state !== 'failed' && game.state !== 'ending') vis = {x:world.col, l:world.lane, z:0, rot:0, s:1, a:1};
    anim = null;
  }
  return vis;
}

function burst(c, l, color, n, star){
  if(reduceMotion) return;
  const g = geom();
  const x = c*g.tileW + g.tileW/2, y = g.laneY(l);
  for(let i = 0; i < n; i++){
    const a = Math.random()*Math.PI*2, sp = 1.5 + Math.random()*3;
    particles.push({x, y, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 1.5, life:1, color, star:!!star && i % 3 === 0});
  }
}
function confetti(){
  if(reduceMotion) return;
  const cols = ['#ff4f8b','#ffd23f','#4ade80','#60a5fa','#c084fc','#ff8a3d'];
  for(let i = 0; i < 90; i++) sparks.push({x:Math.random()*W, y:-20 - Math.random()*H*0.5, vx:(Math.random() - 0.5)*2, vy:2 + Math.random()*3, r:Math.random()*Math.PI, vr:(Math.random() - 0.5)*0.3, c:cols[i % cols.length], life:1});
}
function bossPos(now){
  const g = geom(), t = now/1000, foot = g.roadTop + g.laneH*0.29, bob = Math.min(7, foot*0.07);
  let size = Math.min(g.laneH*1.6, (foot - bob - 2)/1.05); // 길 위 공간이 좁으면 뿔이 위로 잘리지 않게 조금 작게 (발은 늘 같은 높이: 장애물을 가리지 않게)
  let bx = W - Math.max(70, W*0.1);
  const under = (foot - bob - hudR.bottom - 2)/1.05; if(bx - size*0.6 < hudR.right && under >= 38) size = Math.min(size, under); // 왼쪽 위 표시와 겹치면 그 아래로
  let by = foot - size*0.525 + Math.sin(t*2.2)*bob;
  if(world && !reduceMotion && now < world.bossShakeUntil){ bx += (Math.random() - 0.5)*14; by += (Math.random() - 0.5)*10; }
  return {bx, by, size, side: foot - size*1.05 < (hudR.right > bx - 90 ? hudR.bottom + 40 : 44)}; // side: 용 위에 체력 막대 자리가 없음
}
function launchRocket(dur, blocked){
  const g = geom(), now = performance.now();
  const sx = vis.x*g.tileW + g.tileW/2 - (camX || 0), sy = g.laneY(vis.l) - g.laneH*0.4;
  sparks.push({rocket:true, sx, sy, t0:now, dur, blocked, done:false});
}
function bossBurst(){
  if(reduceMotion) return;
  const {bx, by} = bossPos(performance.now());
  for(let i = 0; i < 24; i++){ const a = Math.random()*Math.PI*2, sp = 2 + Math.random()*5; sparks.push({x:bx, y:by, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, c:['#ffd23f','#ff6b3d','#fff'][i % 3], life:1, r:0, vr:0, dot:true}); }
}

function emoji(ch, x, y, size){
  cx.font = `${size}px ${EMOJI_FONT}`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(ch, x, y);
}
function rr(c, x, y, w, h, r){ c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

let lastDraw = 0;
function frame(now){
  requestAnimationFrame(frame);
  if(!$('#screen-game').classList.contains('active') || !world) return;
  const g = geom(), v = curVis(now), t = now/1000;
  const target = v.x*g.tileW + g.tileW/2 - W*0.27;
  camX = camX === null ? target : camX + (target - camX)*0.12;
  // 카트가 멈춰 있고 움직이는 것이 없으면 1초에 15번만 그린다 (코인 반짝임 정도만 남아서 충분하다)
  const calm = !stage.boss && !anim && !particles.length && !sparks.length && !['running','ending'].includes(game.state) && Math.abs(target - camX) < 0.5;
  if(calm && now - lastDraw < 66) return;
  lastDraw = now;
  const ph2 = stage.boss && world.phase === 2;

  // 하늘
  const sky = cx.createLinearGradient(0, 0, 0, g.roadTop);
  if(ph2){ sky.addColorStop(0, '#2a0f3d'); sky.addColorStop(1, '#c2435a'); }
  else if(stage.boss){ sky.addColorStop(0, '#3e5fb8'); sky.addColorStop(1, '#a9c8f0'); }
  else { sky.addColorStop(0, '#4db5f0'); sky.addColorStop(1, '#cdeefb'); }
  cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
  cx.fillStyle = ph2 ? 'rgba(255,110,80,.85)' : '#ffe066';
  cx.beginPath(); cx.arc(W*0.62, g.roadTop*0.32, 22, 0, Math.PI*2); cx.fill();
  for(let i = 0; i < 6; i++){
    const span = W + 300; const x = ((i*240 + 60 - camX*0.15) % span + span) % span - 150, y = 22 + (i % 3)*20;
    cx.globalAlpha = ph2 ? 0.2 : 1; pic(cx, 't-cloud', x + 18, y, 62 + (i % 2)*22); cx.globalAlpha = 1;
  }
  const hills = (off, base, amp, color, f) => {
    cx.fillStyle = color; cx.beginPath(); cx.moveTo(0, g.roadTop);
    for(let x = 0; x <= W + 8; x += 8){ const k = x + off; cx.lineTo(x, base - amp*(0.55 + 0.45*Math.sin(k*f)) - amp*0.25*Math.sin(k*f*2.7)); }
    cx.lineTo(W, g.roadTop); cx.closePath(); cx.fill();
  };
  hills(camX*0.3, g.roadTop - 10, Math.min(60, g.roadTop*0.5), ph2 ? '#4a2350' : '#a9dceb', 0.006);
  hills(camX*0.55, g.roadTop - 8, Math.min(34, g.roadTop*0.3), ph2 ? '#5e2a4a' : '#a5dc86', 0.012);
  if(!ph2) for(let i = 0; i < 7; i++){ // 길가의 나무
    const span = Math.max(W, 900) + 120, x = ((i*173 + (i % 3)*47 - camX*0.8) % span + span) % span - 60, h = Math.min(58, g.roadTop*0.62)*(0.7 + (i % 3)*0.15);
    pic(cx, 't-tree', x, g.roadTop - 9 - h/2, h/1.6);
  }
  cx.fillStyle = ph2 ? '#3a2438' : '#6cc162'; cx.fillRect(0, g.roadTop - 12, W, H);

  // 도로
  const top = g.roadTop, rh = g.laneH*3, sw = g.tileW/2;
  const s0 = Math.floor(camX/sw) - 1;
  for(let i = s0; i < s0 + W/sw + 3; i++){
    const x = i*sw - camX; cx.fillStyle = (i % 2 + 2) % 2 ? '#ffffff' : (ph2 ? '#9b2cff' : '#e8372c');
    cx.fillRect(x, top - 9, sw + 1, 9); cx.fillRect(x, top + rh, sw + 1, 9);
  }
  cx.fillStyle = ph2 ? '#4a4558' : '#4b5270'; cx.fillRect(0, top, W, rh);
  cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 3; cx.setLineDash([g.tileW*0.32, g.tileW*0.18]); cx.lineDashOffset = camX;
  for(let l = 1; l <= 2; l++){ cx.beginPath(); cx.moveTo(0, top + l*g.laneH); cx.lineTo(W, top + l*g.laneH); cx.stroke(); }
  cx.setLineDash([]);

  const c0 = Math.max(0, Math.floor(camX/g.tileW) - 1), c1 = Math.floor((camX + W)/g.tileW) + 1;
  for(let c = c0; c <= c1; c++){
    const x = c*g.tileW - camX;
    cx.strokeStyle = 'rgba(255,255,255,.07)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x, top); cx.lineTo(x, top + rh); cx.stroke();
    if(!stage.boss && c <= world.finish){
      cx.fillStyle = '#10301a'; cx.font = `bold ${Math.max(10, Math.round(g.laneH*0.24))}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(c, x + g.tileW/2, top + rh + 9 + (H - top - rh - 9)/2);
    }
  }
  // 출발선
  { const x = 0 - camX + g.tileW*0.08; cx.fillStyle = '#fff'; cx.fillRect(x, top, 5, rh); }
  // 결승선
  if(!stage.boss){
    const fx = world.finish*g.tileW + g.tileW/2 - camX, sq = g.laneH/4, wdt = sq*2;
    for(let i = 0; i < 12; i++) for(let j = 0; j < 2; j++){ cx.fillStyle = (i + j) % 2 ? '#1b2340' : '#fff'; cx.fillRect(fx - wdt/2 + j*sq, top + i*sq, sq, sq); }
    // 결승 문: 첫 화면 언덕의 것과 같은 바둑판 문
    const gw = g.laneH*1.5, gs = gw/7, gy = Math.max(3, top - 9 - g.laneH*0.95);
    cx.fillStyle = '#fff'; cx.fillRect(fx - gw/2 + gs*0.4, gy, gs*0.6, top - gy); cx.fillRect(fx + gw/2 - gs, gy, gs*0.6, top - gy);
    cx.fillRect(fx - gw/2, gy, gw, gs*2); cx.fillStyle = '#1b2340';
    for(let i = 0; i < 7; i++) cx.fillRect(fx - gw/2 + i*gs, gy + (i % 2)*gs, gs, gs);
  }

  // 사물
  const bp = bossPos(now);
  for(let c = c0; c <= c1; c++){
    const col = world.cols[c]; if(!col) continue;
    if(stage.boss){
      if(c > world.col + 5 && !world.reveal[c]) continue;
      if(!world.reveal[c]) world.reveal[c] = now;
    }
    for(let l = 0; l < 3; l++){
      const tt = col[l]; if(tt === '.') continue;
      let x = c*g.tileW + g.tileW/2 - camX, y = g.laneY(l), sc = 1;
      if(stage.boss){
        const p = Math.min(1, (now - world.reveal[c])/450);
        if(p < 1){ x = bp.bx + (x - bp.bx)*p; y = bp.by + (y - bp.by)*p - Math.sin(p*Math.PI)*40; sc = 0.6 + 0.4*p; }
      }
      drawTile(tt, x, y, g, t, sc, c);
    }
  }

  // 트레일 (지나온 길)
  if(!stage.boss && world.trail.length > 1){
    cx.strokeStyle = 'rgba(255,230,90,.35)'; cx.lineWidth = 5; cx.beginPath();
    world.trail.forEach(([c, l], i) => { const x = c*g.tileW + g.tileW/2 - camX, y = g.laneY(l) + g.laneH*0.3; i ? cx.lineTo(x, y) : cx.moveTo(x, y); });
    cx.stroke();
  }

  drawSensor(g, v, now);
  drawKart(v, g, now);
  if(stage.boss) drawBoss(g, now, bp);
  const pk = stage.predict && (world.pick || game.pick);
  if(pk){ // 🔮 내 예측
    const x = pk.c*g.tileW + g.tileW/2 - camX, y = g.laneY(pk.l);
    cx.save(); cx.setLineDash([8, 6]); cx.strokeStyle = '#2f6bff'; cx.lineWidth = 4;
    cx.beginPath(); cx.arc(x, y, g.laneH*0.5, 0, 7); cx.stroke(); cx.restore();
    emoji('🎯', x - g.laneH*0.42, y - g.laneH*0.42, g.laneH*0.42);
  }
  if(world.crash && game.state === 'failed'){ // 부딪힌 곳
    const x = world.crash.c*g.tileW + g.tileW/2 - camX, y = g.laneY(world.crash.l);
    const pulse = reduceMotion ? 1 : 0.5 + 0.5*Math.sin(now/170); // 깜빡이는 고리로 눈에 띄게
    cx.fillStyle = `rgba(255,40,40,${0.12 + 0.18*pulse})`; cx.beginPath(); cx.arc(x, y, g.laneH*0.62, 0, 7); cx.fill();
    cx.strokeStyle = '#fff'; cx.lineWidth = 9; cx.beginPath(); cx.arc(x, y, g.laneH*(0.56 + 0.1*pulse), 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(235,30,30,.98)'; cx.lineWidth = 6; cx.beginPath(); cx.arc(x, y, g.laneH*(0.56 + 0.1*pulse), 0, 7); cx.stroke();
    emoji('❌', x + g.laneH*0.48, y - g.laneH*0.48, g.laneH*(0.62 + 0.08*pulse));
  }

  // 파티클
  particles = particles.filter(p => p.life > 0);
  particles.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.025;
    cx.globalAlpha = Math.max(0, p.life);
    if(p.star) emoji('⭐', p.x - camX, p.y, 16);
    else { cx.fillStyle = p.color; cx.beginPath(); cx.arc(p.x - camX, p.y, 4, 0, 7); cx.fill(); }
    cx.globalAlpha = 1;
  });
  sparks = sparks.filter(s => s.rocket ? !s.done : (s.life > 0 && s.y < H + 30));
  sparks.forEach(s => {
    if(s.rocket){
      const p = Math.min(1, (now - s.t0)/s.dur);
      const ex = s.blocked ? bp.bx - 55 : bp.bx, ey = bp.by;
      let x = s.sx + (ex - s.sx)*p, y = s.sy + (ey - s.sy)*p - Math.sin(p*Math.PI)*50;
      cx.save(); cx.translate(x, y); cx.rotate(Math.atan2(ey - s.sy, ex - s.sx) + Math.PI/4); pic(cx, 't-rocket', 0, 0, g.laneH*0.7) || emoji('🚀', 0, 0, g.laneH*0.55); cx.restore();
      cx.fillStyle = 'rgba(255,160,60,.6)'; cx.beginPath(); cx.arc(x - 14, y + 4, 6 + Math.random()*4, 0, 7); cx.fill();
      if(p >= 1){
        s.done = true;
        if(s.blocked){ SFX.block(); toast('🛡️ 방패에 막혀 튕겨 나갔어요!'); if(!reduceMotion) for(let i = 0; i < 12; i++){ const a = Math.random()*Math.PI*2; sparks.push({x:ex, y:ey, vx:Math.cos(a)*3 - 2, vy:Math.sin(a)*3, c:'#7fe8ff', life:1, r:0, vr:0, dot:true}); } }
        else { SFX.hit(); world.bossHpShown = world.bossHp; world.bossShakeUntil = now + 500; bossBurst(); toast(world.bossHp > 0 ? `💥 명중! 보스 체력 ${world.bossHp}` : '💥 명중!!'); }
      }
      return;
    }
    s.x += s.vx; s.y += s.vy; s.r += s.vr;
    if(s.dot){ s.vy += 0.1; s.life -= 0.03; cx.globalAlpha = Math.max(0, s.life); cx.fillStyle = s.c; cx.beginPath(); cx.arc(s.x, s.y, 4, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    else { s.life -= 0.004; cx.save(); cx.translate(s.x, s.y); cx.rotate(s.r); cx.fillStyle = s.c; cx.fillRect(-5, -3, 10, 6); cx.restore(); }
  });
}

function drawTile(tt, x, y, g, t, sc, c){
  const s = g.laneH*sc;
  if(tt === 'H'){
    cx.fillStyle = '#8e97b3'; cx.beginPath(); cx.ellipse(x, y + s*0.045, g.tileW*0.4*sc, s*0.4, 0, 0, 7); cx.fill();
    cx.fillStyle = '#2b3152'; cx.beginPath(); cx.ellipse(x, y, g.tileW*0.4*sc, s*0.4, 0, 0, 7); cx.fill();
    cx.fillStyle = '#0e1326'; cx.beginPath(); cx.ellipse(x, y + s*0.05, g.tileW*0.3*sc, s*0.28, 0, 0, 7); cx.fill();
  } else if(tt === 'R'){
    cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x, y + s*0.3, s*0.38, s*0.1, 0, 0, 7); cx.fill();
    pic(cx, 't-rock', x, y - s*0.04, s*0.84) || emoji('🪨', x, y, s*0.85);
  } else if(tt === 'B'){
    const yy = y + Math.sin(t*3 + c)*2; pic(cx, 't-banana', x, yy, s*0.72) || emoji('🍌', x, yy, s*0.62);
  } else if(tt === 'C'){
    const k = Math.abs(Math.cos(t*3 + c*0.7));
    cx.save(); cx.translate(x, y); cx.scale(Math.max(0.16, k), 1);
    if(!pic(cx, 't-coin', 0, 0, s*0.54)){ cx.fillStyle = '#ffcc29'; cx.beginPath(); cx.arc(0, 0, s*0.24, 0, 7); cx.fill(); }
    cx.restore();
  } else if(tt === 'I'){
    cx.save(); cx.translate(x, y + Math.sin(t*3 + c)*3); cx.rotate(Math.sin(t*2)*0.15);
    pic(cx, 't-item', 0, 0, s*0.66) || emoji('❓', 0, 0, s*0.56);
    cx.restore();
  }
}

/* 만약 조건을 볼 때: 카트가 앞 칸을 비추는 센서 빛과 판단 말풍선 */
const SENSOR_ICON = {hole:'🕳️', rock:'🪨', banana:'🍌', item:'🎁', shield:'🛡️'};
function drawSensor(g, v, now){
  const s = world.sensor;
  if(!s || now - s.t > s.dur || !['running', 'ending'].includes(game.state)) return;
  const a = Math.min(1, (now - s.t) / 120) * Math.min(1, (s.dur - (now - s.t)) / 150);
  const kx = v.x*g.tileW + g.tileW/2 - camX, ky = g.laneY(v.l), col = s.result ? '80,220,120' : '255,120,120';
  cx.save(); cx.globalAlpha = Math.max(0, a);
  if(['hole', 'rock', 'banana'].includes(s.cond)){
    const tx = kx + g.tileW, w2 = g.laneH*0.5;
    const gr = cx.createLinearGradient(kx, 0, tx, 0); gr.addColorStop(0, `rgba(${col},.05)`); gr.addColorStop(1, `rgba(${col},.45)`);
    cx.fillStyle = gr; cx.beginPath(); cx.moveTo(kx + g.tileW*0.3, ky - 6); cx.lineTo(tx + g.tileW*0.45, ky - w2); cx.lineTo(tx + g.tileW*0.45, ky + w2); cx.lineTo(kx + g.tileW*0.3, ky + 6); cx.closePath(); cx.fill();
    cx.strokeStyle = `rgba(${col},.95)`; cx.lineWidth = 3; cx.setLineDash([6, 4]); rr(cx, tx - g.tileW*0.45, ky - w2, g.tileW*0.9, w2*2, 10); cx.stroke(); cx.setLineDash([]);
  }
  const fs = Math.max(13, g.laneH*0.3), pid = {hole:'t-hole', rock:'t-rock', banana:'t-banana'}[s.cond], pw = PICS[pid] ? fs*1.35 : 0; // 길 위의 것과 같은 그림으로
  const text = `${pw ? '' : SENSOR_ICON[s.cond] || '🤔'}? ${s.result ? '✔' : '✘'}`;
  cx.font = `900 ${fs}px sans-serif`; const tw = cx.measureText(text).width + pw + 18, bx = kx, by = ky - g.laneH*1.05;
  cx.fillStyle = s.result ? 'rgba(30,140,70,.95)' : 'rgba(190,50,60,.95)'; rr(cx, bx - tw/2, by - fs*0.8, tw, fs*1.6, 10); cx.fill();
  cx.beginPath(); cx.moveTo(bx - 6, by + fs*0.8); cx.lineTo(bx + 6, by + fs*0.8); cx.lineTo(bx, by + fs*0.8 + 7); cx.fill();
  cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(text, bx + pw/2, by + 1);
  if(pw) pic(cx, pid, bx - tw/2 + 7 + pw/2, by, pw);
  cx.restore();
}
function drawKart(v, g, now){
  const ch = CHARS[save.char] || CHARS[0];
  const x = v.x*g.tileW + g.tileW/2 - camX, y = g.laneY(v.l), z = v.z*g.laneH;
  const kw = Math.min(g.tileW*0.94, g.laneH*1.34), kh = kw*0.75; // 카트 그림 너비·높이 (머리까지)
  cx.fillStyle = 'rgba(14,19,38,.35)'; cx.beginPath(); cx.ellipse(x, y + g.laneH*0.34, kw*0.46*Math.max(0.4, 1 - Math.max(0, v.z)*0.35)*v.s, g.laneH*0.09, 0, 0, 7); cx.fill();
  let alpha = v.a;
  if(world && now < world.hurtUntil) alpha *= reduceMotion ? 0.6 : (Math.floor(now/90) % 2 ? 0.35 : 1);
  cx.save(); cx.globalAlpha = alpha; cx.translate(x, y - z + g.laneH*0.05); cx.rotate(v.rot); cx.scale(v.s, v.s);
  // 배기 불꽃
  if(anim && game.state === 'running'){ cx.fillStyle = 'rgba(255,170,60,.85)'; cx.beginPath(); cx.ellipse(-kw*0.5, kh*0.18, kw*0.08 + Math.random()*6, kw*0.06, 0, 0, 7); cx.fill(); }
  // 첫 화면과 같은 카트와 레이서 (작은 화면에서도 누구인지 보이게 얼굴은 더 크게)
  const base = g.laneH*0.34, u = kw/240; // 바퀴 바닥이 닿는 높이, 그림 한 칸
  if(!pic(cx, 'r-' + ch.p, u*(98 - 120), base - u*(104 + 10), u*124)) emoji(ch.e, -kw*0.08, base - u*114, u*110);
  if(!pic(cx, 'kart', 0, base - u*69, kw)){ cx.fillStyle = ch.c; rr(cx, -kw/2, base - u*58, kw, u*44, u*16); cx.fill(); }
  cx.restore();
  if(world && world.item){ const iy = y - z - g.laneH*0.98 + Math.sin(now/200)*3; pic(cx, 't-rocket', x, iy, g.laneH*0.5) || emoji(world.item, x, iy, g.laneH*0.38); }
}

function drawBoss(g, now, bp){
  const w = world, t = now/1000, {bx, by, size} = bp;
  if(w.bossDefeated && game.state === 'done') return;
  if(w.phase === 2){
    const gr = cx.createRadialGradient(bx, by, 10, bx, by, size);
    gr.addColorStop(0, 'rgba(255,80,60,.55)'); gr.addColorStop(1, 'rgba(255,80,60,0)');
    cx.fillStyle = gr; cx.beginPath(); cx.arc(bx, by, size, 0, 7); cx.fill();
  }
  if(!pic(cx, w.phase === 2 ? 't-dragon2' : 't-dragon', bx, by, size*1.05)){ cx.save(); cx.translate(bx, by); cx.scale(-1, 1); emoji('🐲', 0, 0, size); cx.restore(); }
  if(w.phase === 2){ emoji('🔥', bx - size*0.35, Math.max(size*0.17 + 3, by - size*0.45) + Math.sin(t*6)*3, size*0.3); }
  if(shieldOn()){
    cx.strokeStyle = `rgba(120,230,255,${0.7 + 0.3*Math.sin(t*8)})`; cx.lineWidth = 5;
    cx.fillStyle = 'rgba(120,230,255,.18)'; cx.beginPath(); cx.arc(bx, by, Math.max(size*0.5, Math.min(size*0.62, by - 4)), 0, 7); cx.fill(); cx.stroke();
  }
  // 체력바
  const low = H < 170; // 낮은 그림: 보스를 가리지 않게 체력을 옆에 (휴대폰에서 블록을 짤 때는 자리가 없어 실행할 때만 보인다)
  if(low && isPhone()) return;
  const side = bp.side; // 얼굴을 덮지 않게 왼쪽 옆에
  const bw = Math.max(88, Math.min(150, W*0.2)), hx = side ? bx - size*0.6 - bw/2 - 10 : Math.min(bx, W - bw/2 - 12), x0 = hx - bw/2;
  let y0 = side ? 24 : Math.max(24, by - size*0.75); // 위로 잘리지 않게 (휴대폰 가로 화면)
  if(x0 - 6 < hudR.right + 4 && y0 - 18 < hudR.bottom + 4) y0 = hudR.bottom + 22; // 휴대폰에서 위쪽 표시와 겹치지 않게
  cx.fillStyle = 'rgba(20,20,35,.8)'; rr(cx, x0 - 6, y0 - 18, bw + 12, 34, 10); cx.fill();
  cx.fillStyle = '#fff'; cx.font = 'bold 11px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText(`용용 대왕 · ${w.phase}페이즈`, hx, y0 - 9);
  for(let i = 0; i < 3; i++){
    cx.fillStyle = i < w.bossHpShown ? (w.phase === 1 ? '#ff5a5a' : '#c04dff') : '#444a5e';
    rr(cx, x0 + i*(bw/3) + 2, y0 + 1, bw/3 - 4, 10, 4); cx.fill();
  }
  if(w.phase === 2){
    const on = shieldOn();
    cx.fillStyle = on ? 'rgba(20,90,130,.85)' : 'rgba(30,130,60,.85)';
    const tw = 128; rr(cx, bx - tw/2, by + size*0.5, tw, 22, 8); cx.fill();
    cx.fillStyle = '#fff'; cx.font = 'bold 12px sans-serif';
    cx.fillText(on ? '🛡️ 방패 켜짐' : '⚡ 방패 꺼짐! 공격 기회', bx, by + size*0.5 + 11);
  }
}

/* 코스 지도 */
function drawMini(){
  if(!world) return;
  const box = $('#miniMsg');
  if(stage.boss){
    mini.style.display = 'none'; box.style.display = 'block';
    box.innerHTML = world.phase === 1 ? '🐲 보스전은 앞에 무엇이 나올지 몰라요! 카트의 <u>센서(만약 조건)</u>로 바로 앞 칸을 살펴보고 판단해요.' : '🔥 2페이즈! 방패 🛡️가 꺼져 있을 때만 로켓이 통해요.'; picify(box);
    return;
  }
  mini.style.display = 'block'; box.style.display = 'none';
  mini.setAttribute('aria-label', courseText());
  if(!MW){
    const m = mini.getBoundingClientRect(); MW = m.width; MH = m.height;
    if(!MW) return;
    mini.width = Math.round(MW * DPR); mini.height = Math.round(MH * DPR); mx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  mx.clearRect(0, 0, MW, MH);
  const n = world.cols.length, ts = Math.min(30, (MW - 4)/n), lh = Math.min(28, (MH - 16)/3);
  const ox = Math.max(2, (MW - ts*n)/2), oy = 2;
  mx.fillStyle = '#4b5270'; mx.fillRect(ox, oy, ts*n, lh*3);
  for(let c = 0; c < n; c++){
    for(let l = 0; l < 3; l++){
      const x = ox + c*ts, y = oy + l*lh, tt = world.cols[c][l];
      mx.strokeStyle = 'rgba(255,255,255,.12)'; mx.strokeRect(x, y, ts, lh);
      const ic = {H:'🕳️', R:'🪨', B:'🍌', C:'🪙', I:'❓'}[tt];
      if(ic && !pic(mx, TILE_PIC[tt], x + ts/2, y + lh/2, Math.min(ts, lh)*0.8)){ mx.font = `${Math.min(ts, lh)*0.72}px ${EMOJI_FONT}`; mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillText(ic, x + ts/2, y + lh/2 + 1); }
    }
    mx.fillStyle = '#5b6785'; mx.font = 'bold 10px sans-serif'; mx.textAlign = 'center'; mx.textBaseline = 'top';
    mx.fillText(c, ox + c*ts + ts/2, oy + lh*3 + 2);
  }
  const fx = ox + world.finish*ts;
  for(let i = 0; i < 6; i++){ mx.fillStyle = i % 2 ? '#111' : '#fff'; mx.fillRect(fx + ts - 5, oy + i*lh/2, 5, lh/2); }
  if(world.trail.length > 1){
    mx.strokeStyle = '#ffd23f'; mx.lineWidth = 3; mx.beginPath();
    world.trail.forEach(([c, l], i) => { const x = ox + c*ts + ts/2, y = oy + l*lh + lh/2; i ? mx.lineTo(x, y) : mx.moveTo(x, y); });
    mx.stroke();
  }
  if(world.crash && game.state === 'failed'){
    const x = ox + world.crash.c*ts + ts/2, y = oy + world.crash.l*lh + lh/2;
    const r = Math.max(ts, lh)*0.62;
    mx.fillStyle = 'rgba(255,40,40,.28)'; mx.beginPath(); mx.arc(x, y, r, 0, 7); mx.fill();
    mx.strokeStyle = '#fff'; mx.lineWidth = 6; mx.beginPath(); mx.arc(x, y, r, 0, 7); mx.stroke();
    mx.strokeStyle = '#e81e1e'; mx.lineWidth = 4; mx.beginPath(); mx.arc(x, y, r, 0, 7); mx.stroke();
    mx.font = `${lh*0.75}px ${EMOJI_FONT}`; mx.textAlign = 'center'; mx.textBaseline = 'middle';
    mx.fillText('❌', x + r*0.75, y - r*0.6);
  }
  const pk = stage.predict && (world.pick || game.pick);
  if(pk){ // 🔮 내 예측
    const x = ox + pk.c*ts + ts/2, y = oy + pk.l*lh + lh/2;
    mx.save(); mx.setLineDash([4, 3]); mx.strokeStyle = '#2f6bff'; mx.lineWidth = 3;
    mx.beginPath(); mx.arc(x, y, Math.min(ts, lh)*0.5, 0, 7); mx.stroke(); mx.restore();
  }
  if(stage.predict) for(let c = 0; c < n; c++){ // 칸 번호
    mx.fillStyle = 'rgba(20,28,52,.55)'; mx.font = `bold ${Math.max(9, Math.min(12, ts*0.4))}px sans-serif`; mx.textAlign = 'center'; mx.textBaseline = 'top';
    mx.fillText(String(c), ox + c*ts + ts/2, oy + lh*3 + 1);
  }
  const ch = CHARS[save.char] || CHARS[0];
  mx.font = `${lh*0.8}px ${EMOJI_FONT}`; mx.textAlign = 'center'; mx.textBaseline = 'middle';
  if(!pic(mx, 'r-' + ch.p, ox + world.col*ts + ts/2, oy + world.lane*lh + lh/2, Math.min(ts*1.1, lh*0.96))) mx.fillText(ch.e, ox + world.col*ts + ts/2, oy + world.lane*lh + lh/2);
  if(stage.random && !world.ran){ // 실행하면 길이 새로 만들어지니 지금 지도는 예시
    mx.fillStyle = 'rgba(20,28,52,.78)'; mx.fillRect(ox, oy, ts*n, lh*3);
    mx.fillStyle = '#fff'; mx.textAlign = 'center'; mx.textBaseline = 'middle';
    // 좁은 지도에서는 짧은 문구로, 그래도 길면 글자를 줄여 잘리지 않게
    const room = ts*n - 12;
    let fs = Math.max(13, Math.min(16, lh*0.6)), txt = '🔀 실행하면 길이 새로 바뀌어요 (지금 지도는 예시)';
    mx.font = `bold ${fs}px sans-serif`;
    if(mx.measureText(txt).width > room){ txt = '🔀 길이 매번 바뀌어요 (예시 지도)'; }
    while(fs > 9 && mx.measureText(txt).width > room){ fs--; mx.font = `bold ${fs}px sans-serif`; }
    mx.fillText(txt, ox + ts*n/2, oy + lh*1.5);
  }
}

/* =========================================================
   스테이지 열기
   ========================================================= */
function openStage(id){
  closeModal(); cancelPending(); $('#toast').classList.remove('show'); $('#toastG').classList.remove('show');
  stage = findStage(id); if(!stage) return;
  game.state = 'idle'; undoStack = [];
  program = stage.predict ? buildSolution(stage.predict) : loadProgram();
  const buggy = !program.length && !!stage.debug;
  game.pick = null; lastPick = null; predictMiss = 0;
  $('#screen-game').classList.toggle('predict', !!stage.predict);
  $('#progTitle').textContent = stage.predict ? '📜 읽을 프로그램' : '📜 내 프로그램';
  if(buggy) program = buildSolution(stage.debug);
  cursor = {key:'root', index:program.length}; streak = 0; randomCourse = null; failRun = 0; game.auto = 0;
  const chip = $('#gConcept');
  chip.textContent = stage.boss ? '👑 보스전' : stage.custom ? '🛠️ ' + stage.concept : stage.concept + ' 구조';
  chip.className = 'chip ' + stage.cc;
  $('#gTitle').textContent = (stage.custom ? `🛠️ ${stage.concept} · ` : stage.boss ? '' : `STAGE ${stage.no} · `) + stage.title;
  $('#screen-game').classList.toggle('boss-on', !!stage.boss); // 보스전은 지도가 없다
  setMini(!stage.boss && (miniOpen || !!stage.predict));
  if($('#screen-game').classList.contains('active')) scrollTo(0, 0); // 게임 화면에서 바로 다음 스테이지로: 맨 위(코스)부터
  show('screen-game');
  resetWorld(true);
  renderInfo(); renderPseudo(); refreshControls();
  selectTab('mission');
  // 미션 칸이 화면 아래로 내려가는 휴대폰·태블릿(제목줄에 🎯 미션 단추가 보일 때)에서는 미션을 창으로 먼저 보여 준다
  const compact = $('#btnMission').offsetParent !== null, resumed = program.length && !buggy && !stage.predict;
  if(compact && !resumed) showMission();
  else {
    if(buggy) toast('🐞 틀린 프로그램이에요. 찾아서 고쳐 보세요!');
    else if(stage.predict) toast('🔮 프로그램을 읽고 카트가 멈출 칸을 맞혀 보세요!');
    else if(resumed) toast('💾 지난번에 만든 프로그램을 불러왔어요');
    announce(`${$('#gTitle').textContent} 시작. 미션: ${stage.mission.replace(/<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '')}`); // 화면 읽기: 어느 스테이지가 열렸는지
  }
  coachHide(); coachStart();
}

