// 게임 점검: 모든 스테이지의 정답 예시가 실제로 통과하는지, 고쳤던 버그가 다시 생기지 않았는지 확인한다.
// 사용: SMOKE_URL=http://localhost:8080/<저장소>/ node tests/stages.mjs
//       (SMOKE_URL 없이 실행하면 서버 없이 이 폴더의 파일을 바로 불러온다)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
let url = process.env.SMOKE_URL;

const browser = await chromium.launch();
const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
if (!url) {
  url = 'http://codecart.test/';
  await ctx.route('http://codecart.test/**', r => {
    let p = decodeURIComponent(new URL(r.request().url()).pathname).slice(1);
    if (!p || p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: TYPES[path.extname(f)] || 'application/octet-stream' });
  });
}
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(url, { waitUntil: 'load' });

const problems = [];
const wait = ms => page.waitForTimeout(ms);
const ev = (fn, arg) => page.evaluate(fn, arg);

// 정답을 불러와 빠르게 실행한다. stopAt(상태)가 참이면 그 자리에서 멈춘다.
async function play(id, stopAt) {
  await ev(id => {
    openStage(id);
    program = buildSolution(stage.answer.spec); cursor = {key:'root', index:program.length}; onProgramChanged();
    game.speed = 15; startRun('run');
  }, id);
  for (let i = 0; i < 3000; i++) {
    const s = await ev(() => ({ state: game.state, defeated: !!world.bossDefeated, phase: world.phase }));
    if (stopAt && stopAt(s)) return s;
    if (s.state === 'phase2-ready') await ev(() => { closeModal(); startRun('run'); });
    else if (s.state === 'done' || s.state === 'failed') { await wait(600); return s; }
    await wait(20);
  }
  return { state: 'timeout' };
}
const modalTitle = () => ev(() => document.querySelector('#modal').classList.contains('show') ? document.querySelector('#mbox h2').textContent : null);

// 1) 정답 예시: 정해진 길은 한 번, 바뀌는 길(8·9·5·10)·보스전(6)은 여러 번
const FIXED = [1, 2, 11, 3, 4, 7];
for (const [id, times] of [...FIXED.map(id => [id, 1]), [8, 6], [9, 8], [5, 10], [10, 10], [6, 4]]) {
  for (let i = 0; i < times; i++) {
    const s = await play(id);
    if (s.state !== 'done') { problems.push(`스테이지 ${id} 정답이 통과하지 못함 (${s.state}): ${await modalTitle()}`); break; }
  }
}
for (const id of FIXED) {
  await play(id);
  const stars = await ev(() => save.stars[stage.id]);
  if (stars !== 3) problems.push(`스테이지 ${id} 정답인데 별이 ${stars}개`);
}

// 2) 보스를 쓰러뜨린 직후(연출 중) 다른 스테이지로 가도 그 스테이지가 성공 처리되면 안 됨
await ev(() => { save.stars = {}; persist(); });
await play(6, s => s.defeated);
await wait(150); // 쓰러지는 연출이 시작된 뒤
await ev(() => { closeModal(); openStage(1); });
await wait(1800);
const after = await ev(() => ({ state: game.state, star1: save.stars[1] || 0 }));
if (after.state !== 'idle' || after.star1 || await modalTitle()) problems.push(`보스 처치 직후 스테이지 이동 시 엉뚱한 결과 (${JSON.stringify(after)})`);

// 3) 보스 처치 직후 ⏹을 눌러도 성공 창이 뒤늦게 뜨면 안 됨
await play(6, s => s.defeated);
await wait(150);
await ev(() => { closeModal(); stopRun(); });
await wait(1800);
if (await modalTitle()) problems.push('보스 처치 직후 ⏹ 뒤에 결과 창이 뜸');

// 4) 실패 직후 바로 스테이지 목록으로 나가면 결과 창이 뜨면 안 됨
await ev(() => { openStage(1); program = buildSolution(['forward', 'forward']); onProgramChanged(); game.speed = 15; startRun('run'); });
for (let i = 0; i < 300 && !(await ev(() => game.state === 'failed')); i++) await wait(10);
await ev(() => document.querySelector('#btnBackSelect').click());
await wait(800);
if (await modalTitle()) problems.push('실패 직후 스테이지 목록으로 나갔는데 결과 창이 뜸');

// 5) 2페이즈 다시 시작하면 하트는 2페이즈에 처음 들어갈 때의 수
await play(6, s => s.state === 'phase2-ready');
const hearts = await ev(() => { closeModal(); world.checkpoint.hearts = 1; world.hearts = 1; stopRun(); return world.hearts; });
if (hearts !== 1) problems.push(`2페이즈 다시 시작 시 하트가 ${hearts}개 (처음 들어갈 때 1개)`);

// 6) 너무 일찍 점프해 2칸 앞 구덩이에 빠지면 '점프는 했지만' 안내
await ev(() => { openStage(1); program = buildSolution(['jump']); onProgramChanged(); game.speed = 15; startRun('run'); });
for (let i = 0; i < 300 && !(await ev(() => game.state === 'failed')); i++) await wait(10);
await wait(400);
const msg = await ev(() => document.querySelector('#mbox .mtext')?.textContent || '');
if (!msg.includes('점프는 했지만')) problems.push(`이른 점프 실패 안내가 맞지 않음: ${msg.slice(0, 60)}`);

// 7) 휴대폰: 블록 버튼이 아래 띠에 고정되고, 블록을 많이 넣어도 넣은 자리가 띠에 가려지지 않음
await ev(() => { closeModal(); });
await page.setViewportSize({ width: 390, height: 800 });
await ev(() => { openStage(1); program = []; onProgramChanged(); closeModal(); scrollTo(0, 0); });
const fwd = page.locator('.pal-btn', { hasText: '앞으로 가기' });
for (let i = 0; i < 15; i++) await fwd.click();
await wait(800);
const m = await ev(() => {
  const bar = document.querySelector('.palette').getBoundingClientRect(), cur = document.querySelector('#program .cursor').getBoundingClientRect();
  return { fixed: getComputedStyle(document.querySelector('.palette')).position === 'fixed', barTop: Math.round(bar.top), barBottom: Math.round(bar.bottom), curTop: Math.round(cur.top), curBottom: Math.round(cur.bottom), blocks: countBlocks(), overflow: document.documentElement.scrollWidth - innerWidth };
});
if (!m.fixed || m.barBottom !== 800) problems.push(`휴대폰: 블록 버튼 띠가 화면 아래에 고정되지 않음 (${JSON.stringify(m)})`);
if (m.blocks !== 15) problems.push(`휴대폰: 블록 버튼을 15번 눌렀는데 ${m.blocks}개 들어감`);
if (m.curTop < 0 || m.curBottom > m.barTop) problems.push(`휴대폰: 블록을 넣은 자리가 화면 밖이거나 띠에 가려짐 (${JSON.stringify(m)})`);
if (m.overflow > 1) problems.push(`휴대폰: 게임 화면이 옆으로 ${m.overflow}px 넘침`);
await ev(() => { game.speed = 950; startRun('run'); });
await wait(400);
const run = await ev(() => ({ hidden: document.querySelector('.palette').getBoundingClientRect().top >= innerHeight - 1, sticky: getComputedStyle(document.querySelector('.stage-wrap')).position === 'sticky' }));
if (!run.hidden || !run.sticky) problems.push(`휴대폰: 실행 중에 띠를 숨기고 게임 화면을 위에 붙이지 못함 (${JSON.stringify(run)})`);
await ev(() => stopRun());
// 휴대폰 제목줄은 두 줄 이내, 소리는 아이콘만, 🎯 미션 버튼·처음 들어올 때 미션 창
const top = await ev(() => {
  closeModal(); delete save.programs[4]; openStage(4);
  const r = { h: Math.round(document.querySelector('.topbar').getBoundingClientRect().height), modal: document.querySelector('#modal').classList.contains('show') ? document.querySelector('#mbox h2').textContent : null,
    missionBtn: getComputedStyle(document.querySelector('#btnMission')).display !== 'none', soundTxt: getComputedStyle(document.querySelector('.snd-txt')).display };
  closeModal(); document.querySelector('#btnMission').click();
  r.again = document.querySelector('#modal').classList.contains('show') && document.querySelector('#mbox').textContent.includes('별 얻는 방법');
  closeModal(); return r;
});
if (top.h > 100 || !top.missionBtn || top.soundTxt !== 'none') problems.push(`휴대폰 제목줄이 맞지 않음 (${JSON.stringify(top)})`);
// 스테이지 번호는 목록 순서: id 4(지그재그 바위길)는 STAGE 5
if (!top.modal || !top.modal.includes('STAGE 5 미션') || !top.again) problems.push(`휴대폰 미션 창이 맞지 않음 (${JSON.stringify(top)})`);
await page.setViewportSize({ width: 1280, height: 900 });
const pcTop = await ev(() => { delete save.programs[4]; openStage(4); const r = { modal: document.querySelector('#modal').classList.contains('show'), missionBtn: getComputedStyle(document.querySelector('#btnMission')).display }; closeModal(); return r; });
if (pcTop.modal || pcTop.missionBtn !== 'none') problems.push(`PC에서는 미션 창·버튼이 나오지 않아야 함 (${JSON.stringify(pcTop)})`);

// 8) 프로그램 자동 저장: 다른 스테이지에 갔다 와도, 새로고침해도 남아 있음
await ev(() => { openStage(2); program = buildSolution(['forward', 'up', 'forward']); onProgramChanged(); openStage(3); openStage(2); });
let kept = await ev(() => JSON.stringify(toSpec(program)));
await page.reload({ waitUntil: 'load' });
await ev(() => { renderSelect(); openStage(2); });
const kept2 = await ev(() => JSON.stringify(toSpec(program)));
if (kept !== '["forward","up","forward"]' || kept2 !== kept) problems.push(`프로그램 자동 저장이 안 됨 (${kept} / 새로고침 뒤 ${kept2})`);

// 9) 되돌리기: 블록이 든 반복을 지운 뒤 되돌리면 그대로, 되돌릴 게 없으면 버튼이 꺼짐
const undoRes = await ev(() => {
  openStage(3); program = buildSolution([['repeat', 6, ['forward', 'jump']]]); onProgramChanged();
  const before = JSON.stringify(toSpec(program));
  document.querySelector('.phead .pctl button[title^="지우기"]').click();
  const afterDel = countBlocks();
  document.querySelector('#btnUndo').click();
  const restored = JSON.stringify(toSpec(program));
  while (undoStack.length) undo();
  return { before, afterDel, restored, disabled: document.querySelector('#btnUndo').disabled };
});
if (undoRes.afterDel !== 0 || undoRes.restored !== undoRes.before || !undoRes.disabled) problems.push(`되돌리기가 맞지 않음 (${JSON.stringify(undoRes)})`);

// 10) ▲▼로 반복 안팎 옮기기: 놓아 둔 블록을 반복 안으로 넣어 스테이지 3을 풀 수 있음
const mv = await ev(() => {
  openStage(3); program = buildSolution(['forward', 'jump', ['repeat', 6, []]]); onProgramChanged();
  const down = id => moveBlock(id, 1), up = id => moveBlock(id, -1);
  down(program[1].id);                 // 점프 → 반복 안 맨 앞
  down(program[0].id);                 // 앞으로 → 반복 안 맨 앞
  const into = JSON.stringify(toSpec(program));
  up(program[0].body[0].id);           // 반복 안 맨 앞에서 ▲ → 반복 밖(위)으로
  const out = JSON.stringify(toSpec(program));
  down(program[0].id);                 // 다시 안으로
  return { into, out };
});
if (mv.into !== '[["repeat",6,["forward","jump"]]]' || mv.out !== '["forward",["repeat",6,["jump"]]]') problems.push(`▲▼ 반복 안팎 옮기기가 맞지 않음 (${JSON.stringify(mv)})`);
await ev(() => { game.speed = 15; startRun('run'); });
for (let i = 0; i < 300 && !(await ev(() => ['done', 'failed'].includes(game.state))); i++) await wait(20);
if (await ev(() => game.state) !== 'done') problems.push('▲▼로 반복 안에 넣은 프로그램으로 스테이지 3을 못 풂');
await wait(700);
// 만약 블록: ▼로 '맞을 때' → '아니면' 칸 → 밖으로
const ifmv = await ev(() => {
  closeModal(); openStage(5); program = buildSolution([['if', 'hole', ['jump'], []], 'forward']); onProgramChanged();
  const j = program[0].body[0].id, steps = [];
  for (let k = 0; k < 2; k++){ moveBlock(j, 1); steps.push(JSON.stringify(toSpec(program))); }
  return steps;
});
if (ifmv[0] !== '[["if","hole",[],["jump"]],"forward"]' || ifmv[1] !== '[["if","hole",[],[]],"jump","forward"]') problems.push(`▼ 만약 칸 옮기기가 맞지 않음 (${JSON.stringify(ifmv)})`);

// 11) 실행 중 ⏸ 잠깐 멈춤: 멈춘 동안 카트가 움직이지 않고, ▶ 이어서 실행으로 끝까지 감
await ev(() => { closeModal(); openStage(1); program = buildSolution(ANSWERS[1].spec); onProgramChanged(); game.speed = 300; startRun('run'); });
await wait(500);
const p1 = await ev(() => { document.querySelector('#btnStep').click(); return { steps: world.steps, label: document.querySelector('#btnStep').textContent, run: document.querySelector('#btnRun').textContent }; });
await wait(1200);
const p2 = await ev(() => world.steps);
await ev(() => { game.speed = 15; document.querySelector('#btnRun').click(); });
for (let i = 0; i < 200 && !(await ev(() => game.state === 'done')); i++) await wait(20);
if (p2 !== p1.steps || p1.label !== '👣 한 단계씩' || p1.run !== '▶ 이어서 실행' || await ev(() => game.state) !== 'done') problems.push(`잠깐 멈춤이 맞지 않음 (${JSON.stringify(p1)} → ${p2})`);
const labels = await ev(() => { closeModal(); openStage(1); game.speed = 950; startRun('run'); const r = [document.querySelector('#btnStep').textContent, document.querySelector('#btnStop').textContent]; stopRun(); return r; });
if (labels[0] !== '⏸ 잠깐 멈춤' || labels[1] !== '⏹ 카트 처음 자리로') problems.push(`실행 중 버튼 이름이 맞지 않음 (${labels})`);

// 12) 소리·속도 설정 기억
await ev(() => { document.querySelector('#btnSound').click(); const s = document.querySelector('#speed'); s.value = '280'; s.dispatchEvent(new Event('change')); });
await page.reload({ waitUntil: 'load' });
const st = await ev(() => ({ sound: soundOn, speed: game.speed, sel: document.querySelector('#speed').value, label: document.querySelector('#btnSound').textContent }));
if (st.sound !== false || st.speed !== 280 || st.sel !== '280' || !st.label.includes('끔')) problems.push(`소리·속도 설정이 기억되지 않음 (${JSON.stringify(st)})`);

// 13) 한국어 낱말 단위 줄바꿈
if (await ev(() => getComputedStyle(document.body).wordBreak) !== 'keep-all') problems.push('한국어 줄바꿈(keep-all)이 적용되지 않음');

// 14) 접근성: 창 초점·Tab 가두기·Esc, 키보드로 넣을 자리 정하고 블록 넣기, 초점 유지, 화면 읽기용 설명
const kb = page.keyboard;
await ev(() => { closeModal(); openStage(1); program = buildSolution(['forward', 'jump']); onProgramChanged(); document.querySelector('#btnClear').focus(); });
await kb.press('Enter');
const m1 = await ev(() => ({ open: document.querySelector('#modal').classList.contains('show'), inside: document.querySelector('#mbox').contains(document.activeElement), role: document.querySelector('#mbox').getAttribute('role') }));
for (let i = 0; i < 5; i++) await kb.press('Tab');
const m2 = await ev(() => document.querySelector('#mbox').contains(document.activeElement));
await kb.press('Escape');
const m3 = await ev(() => ({ open: document.querySelector('#modal').classList.contains('show'), blocks: countBlocks(), back: document.activeElement.id }));
if (!m1.open || !m1.inside || m1.role !== 'dialog' || !m2 || m3.open || m3.blocks !== 2 || m3.back !== 'btnClear') problems.push(`창 키보드 조작이 맞지 않음 (${JSON.stringify({ m1, m2, m3 })})`);

await ev(() => document.querySelector('#program .pnum').focus());
await kb.press('Enter');
const k1 = await ev(() => ({ cursor: cursor.index, onPalette: document.activeElement.classList.contains('pal-btn'), type: document.activeElement.dataset.type }));
await kb.press('Enter');
await wait(150);
const k2 = await ev(() => ({ spec: JSON.stringify(toSpec(program)), focusType: document.activeElement.dataset.type, sr: document.querySelector('#sr').textContent }));
if (k1.cursor !== 1 || !k1.onPalette || k2.spec !== `["forward","${k1.type}","jump"]` || k2.focusType !== k1.type || !k2.sr.includes('넣었어요')) problems.push(`키보드로 블록 넣기가 맞지 않음 (${JSON.stringify({ k1, k2 })})`);

const upKey = await ev(() => { const id = program[1].id; document.querySelector(`[data-focus="up:${id}"]`).focus(); return `up:${id}`; });
await kb.press('Enter');
const k3 = await ev(() => ({ focus: document.activeElement.dataset.focus, label: document.activeElement.getAttribute('aria-label') || '' }));
if (k3.focus !== upKey || !k3.label.includes('위로 옮기기')) problems.push(`▲ 뒤 초점 유지·이름이 맞지 않음 (${JSON.stringify(k3)})`);

const a = await ev(() => ({
  game: document.querySelector('#game').getAttribute('aria-label'), mini: document.querySelector('#mini').getAttribute('aria-label'),
  toast: document.querySelector('#toast').getAttribute('aria-live'), slotBtn: document.querySelector('#program .slot, #program .cursor') !== null && [...document.querySelectorAll('#program .slot')].every(x => x.tagName === 'BUTTON'),
  small: parseFloat(getComputedStyle(document.querySelector('.pal-btn small')).fontSize), tabSel: document.querySelector('.tab.on').getAttribute('aria-selected'),
}));
if (!a.game.includes('번 칸') || !a.game.includes('바로 앞 칸') || !a.mini.includes('가운데 차선') || a.toast !== 'polite' || !a.slotBtn || a.small < 12 || a.tabSel !== 'true') problems.push(`화면 읽기용 설명·글자 크기가 맞지 않음 (${JSON.stringify(a)})`);
await page.emulateMedia({ reducedMotion: 'reduce' });
await page.reload({ waitUntil: 'load' });
if (!(await ev(() => reduceMotion))) problems.push('움직임 줄이기 설정을 따르지 않음');
await page.emulateMedia({ reducedMotion: null });

// 14) 스테이지 번호는 목록 순서대로 (STAGE 1~10 + 보스)
await ev(() => { closeModal(); renderSelect(); show('screen-select'); });
const nums = await ev(() => [...document.querySelectorAll('.stage-card .num')].map(e => e.textContent.trim()));
if (nums.join() !== [...Array(10)].map((_, i) => 'STAGE ' + (i + 1)).concat('👑 BOSS').join()) problems.push(`스테이지 번호가 맞지 않음 (${nums.join(', ')})`);
// 반복 안의 반복(id 7): 안쪽 반복 없이 풀면 블록 제한(5개)을 넘는다
const nest = await ev(() => { openStage(7); program = buildSolution([['repeat', 3, ['forward', 'forward', 'forward', 'forward']]]); onProgramChanged(); insertBlock('jump'); return countBlocks(); });
if (nest !== 5) problems.push(`반복 안의 반복 스테이지 블록 제한이 맞지 않음 (${nest})`);

// 15) 정답을 보고 깨면 별 2개 + 🔑 표시
await ev(() => { closeModal(); save.stars = {}; save.peek = {}; persist(); openStage(1); openAnswer(); });
await page.click('#mbox .mbtn.primary');
await ev(() => { game.speed = 15; startRun('run'); });
for (let i = 0; i < 200 && await ev(() => game.state) !== 'done'; i++) await wait(20);
await wait(700);
const pk = await ev(() => { const r = { stars: save.stars[1], peek: save.peek[1], rule: document.querySelector('#mbox').textContent.includes('별은 2개까지') }; closeModal(); renderSelect(); r.card = document.querySelector('.stage-card .stars').textContent; return r; });
if (pk.stars !== 2 || !pk.peek || !pk.rule || !pk.card.includes('🔑')) problems.push(`정답 본 스테이지 표시가 맞지 않음 (${JSON.stringify(pk)})`);

// 16) 선생님 설정: 정답 보기 숨기기 (안내 창 단추, 주소 ?answer=off)
await ev(() => { teacherGuide(); document.querySelector('#tgAnswer').click(); closeModal(); openStage(2); });
const hid = await ev(() => ({ set: classSet.hideAnswer, btn: !!document.querySelector('.answer-btn'), tab: document.querySelector('#tabbtn-hint').textContent }));
await ev(() => { teacherGuide(); document.querySelector('#tgAnswer').click(); closeModal(); openStage(2); });
const shown = await ev(() => ({ set: classSet.hideAnswer, btn: !!document.querySelector('.answer-btn') }));
if (!hid.set || hid.btn || hid.tab !== '💡 힌트' || shown.set || !shown.btn) problems.push(`정답 보기 숨기기가 맞지 않음 (${JSON.stringify({ hid, shown })})`);
await page.goto(url + '?answer=off', { waitUntil: 'load' });
const viaUrl = await ev(() => { openStage(1); return { set: classSet.hideAnswer, btn: !!document.querySelector('.answer-btn') }; });
await page.goto(url + '?answer=on', { waitUntil: 'load' });
if (!viaUrl.set || viaUrl.btn || await ev(() => classSet.hideAnswer)) problems.push(`주소 ?answer=off/on 이 맞지 않음 (${JSON.stringify(viaUrl)})`);

// 17) 사람(이름)마다 기록이 따로 저장되고, 모두의 기록에 보이고, 지울 수 있다
await page.click('#btnAddWho'); await page.fill('#whoName', '  7번  <i>A</i> '); await kb.press('Enter');
await ev(() => { save.stars = { 3: 3 }; persist(); });
await page.selectOption('#whoSel', '');
const other = await ev(() => ({ cur: people.cur, star3: save.stars[3] || 0 }));
await page.selectOption('#whoSel', '7번 <i>A</i>');
const back = await ev(() => ({ cur: people.cur, star3: save.stars[3] || 0, now: document.querySelector('#whoNow').textContent }));
if (other.cur !== '' || other.star3 || back.star3 !== 3 || !back.now.includes('7번 <i>A</i>')) problems.push(`사람마다 따로 저장이 맞지 않음 (${JSON.stringify({ other, back })})`);
await ev(() => showBoard());
const board = await ev(() => ({ rows: document.querySelectorAll('.board tbody tr').length, me: document.querySelector('.board tr.me th').textContent, injected: !!document.querySelector('.board i') }));
await page.click('[data-del]'); await page.click('#mbox .mbtn.primary');
const gone = await ev(() => ({ list: people.list.length, cur: people.cur, key: Object.keys(localStorage).some(k => k.includes('@')) }));
if (board.rows < 1 || board.me !== '7번 <i>A</i>' || board.injected || gone.list || gone.cur !== '' || gone.key) problems.push(`모두의 기록·이름 지우기가 맞지 않음 (${JSON.stringify({ board, gone })})`);
await ev(() => closeModal());

// 18) 활동지 인쇄: 스테이지마다 한 칸
const sheet = await ev(() => { window.print = () => { window.__printed = true; }; printSheet(); return { printed: !!window.__printed, n: document.querySelectorAll('#printSheet .ps-stage').length }; });
if (!sheet.printed || sheet.n !== 11) problems.push(`활동지 인쇄가 맞지 않음 (${JSON.stringify(sheet)})`);

// 19) 카트가 멈춰 있으면 화면을 덜 자주 그린다 (1초에 60번 → 15번 정도)
const draws = await ev(() => new Promise(res => {
  openStage(2); closeModal();
  setTimeout(() => {
    let n = 0; const orig = cx.fillRect;
    cx.fillRect = function (x, y, w, h) { if (x === 0 && y === 0 && w === W) n++; return orig.apply(this, arguments); };
    setTimeout(() => { cx.fillRect = orig; res(n); }, 1000);
  }, 500);
}));
if (draws < 5 || draws > 25) problems.push(`멈춰 있을 때 그리는 횟수가 맞지 않음 (1초에 ${draws}번)`);

await browser.close();
if (errors.length) problems.push(`화면 오류 ${errors.slice(0, 3).join(' | ')}`);
if (problems.length) { console.error('게임 점검 실패\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('게임 점검 통과: 모든 스테이지 정답·보스전 연출·2페이즈 하트·점프 안내·휴대폰 블록 넣기·자동 저장·되돌리기·▲▼ 안팎 옮기기·잠깐 멈춤·설정 기억·휴대폰 제목줄·미션 창·접근성(키보드·화면 읽기)·새 스테이지·정답 표시·정답 숨기기·사람별 기록·활동지·멈춤 때 덜 그리기');
