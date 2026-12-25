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
const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 }, acceptDownloads: true });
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

// 1) 정답 예시: 정해진 길은 한 번, 바뀌는 길(8·9·5·10·14)·보스전(6)은 여러 번
const FIXED = [1, 2, 11, 12, 3, 4, 7, 13];
for (const [id, times] of [...FIXED.map(id => [id, 1]), [8, 6], [9, 8], [5, 10], [10, 10], [14, 8], [6, 4]]) {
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

// 1-2) 🐞 디버깅 스테이지: 처음 열면 틀린 프로그램이 들어 있고, 그대로 실행하면 실패한다
for (const id of [12, 13, 14]) {
  for (let i = 0; i < (id === 14 ? 5 : 1); i++) {
    const r = await ev(id => { closeModal(); delete save.programs[id]; openStage(id); const loaded = JSON.stringify(toSpec(program)) === JSON.stringify(stage.debug); game.speed = 15; startRun('run'); return loaded; }, id);
    for (let k = 0; k < 600 && ['running', 'ending'].includes(await ev(() => game.state)); k++) await wait(20);
    const end = await ev(() => game.state);
    if (!r || end !== 'failed') { problems.push(`디버깅 스테이지 ${id}: 틀린 프로그램이 ${r ? '' : '들어 있지 않음/'}실행 결과 ${end}`); break; }
  }
}
await wait(400);
// 다시 불러오기 단추: 고친 프로그램을 처음의 틀린 프로그램으로 되돌리고, ↶ 되돌리기로 돌아올 수 있다
const dbg = await ev(() => {
  closeModal(); openStage(12); program = buildSolution(ANSWERS[12].spec); onProgramChanged();
  document.querySelector('.tab[data-tab="hint"]').click();
  const b = [...document.querySelectorAll('#tab-hint .hint-btn')].find(x => x.textContent.includes('틀린 프로그램'));
  b && b.click();
  const r = { btn: !!b, buggy: JSON.stringify(toSpec(program)) === JSON.stringify(stage.debug) };
  undo(); r.undone = JSON.stringify(toSpec(program)) === JSON.stringify(ANSWERS[12].spec);
  openStage(1); r.none = ![...document.querySelectorAll('#tab-hint .hint-btn')].some(x => x.textContent.includes('틀린 프로그램'));
  return r;
});
if (!dbg.btn || !dbg.buggy || !dbg.undone || !dbg.none) problems.push(`틀린 프로그램 다시 불러오기가 맞지 않음 (${JSON.stringify(dbg)})`);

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
// 실행 중: 블록 버튼은 숨기고, 아래 띠에는 실행 단추(⏸·⏹)만 남긴다
const run = await ev(() => { const r = document.querySelector('.mrun').getBoundingClientRect();
  return { hidden: getComputedStyle(document.querySelector('#palette')).display === 'none', sticky: getComputedStyle(document.querySelector('.stage-wrap')).position === 'sticky',
    mrun: r.height > 30 && r.bottom <= innerHeight + 1, mstep: document.querySelector('#mStep').textContent, stop: !document.querySelector('#mStop').disabled, top: Math.round(document.querySelector('.palette').getBoundingClientRect().top) }; });
if (!run.hidden || !run.sticky || !run.mrun || !run.mstep.includes('멈춤') || !run.stop || run.top < 600) problems.push(`휴대폰: 실행 중에 블록을 숨기고 실행 단추만 아래에 남기지 못함 (${JSON.stringify(run)})`);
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
// 스테이지 번호는 목록 순서: id 4(지그재그 바위길)는 STAGE 6
if (!top.modal || !top.modal.includes('STAGE 7 미션') || !top.again) problems.push(`휴대폰 미션 창이 맞지 않음 (${JSON.stringify(top)})`);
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

// 11) 실행 중 ⏸ 잠깐 멈춤: 멈춘 동안 카트가 움직이지 않고, ▶ 계속으로 끝까지 감
await ev(() => { closeModal(); openStage(1); program = buildSolution(ANSWERS[1].spec); onProgramChanged(); game.speed = 300; startRun('run'); });
await wait(500);
const p1 = await ev(() => { document.querySelector('#btnStep').click(); return { steps: world.steps, label: document.querySelector('#btnStep').textContent, run: document.querySelector('#btnRun').textContent }; });
await wait(1200);
const p2 = await ev(() => world.steps);
await ev(() => { game.speed = 15; document.querySelector('#btnRun').click(); });
for (let i = 0; i < 200 && !(await ev(() => game.state === 'done')); i++) await wait(20);
if (p2 !== p1.steps || p1.label !== '👣 한 단계씩' || p1.run !== '▶ 계속' || await ev(() => game.state) !== 'done') problems.push(`잠깐 멈춤이 맞지 않음 (${JSON.stringify(p1)} → ${p2})`);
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

// 14) 스테이지 번호는 목록 순서대로 (STAGE 1~16 + 보스)
await ev(() => { closeModal(); renderSelect(); show('screen-select'); });
const nums = await ev(() => [...document.querySelectorAll('.stage-card .num')].map(e => e.textContent.trim()));
if (nums.join() !== [...Array(16)].map((_, i) => 'STAGE ' + (i + 1)).concat('👑 BOSS').join()) problems.push(`스테이지 번호가 맞지 않음 (${nums.join(', ')})`);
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

// 16) 선생님 설정: 정답 보기 숨기기 (⚙️ 수업 설정 단추, 주소 ?answer=off)
await ev(() => { classSettings(); document.querySelector('#tgAnswer').click(); closeModal(); openStage(2); });
const hid = await ev(() => ({ set: classSet.hideAnswer, btn: !!document.querySelector('.answer-btn'), tab: document.querySelector('#tabbtn-hint').textContent }));
await ev(() => { classSettings(); document.querySelector('#tgAnswer').click(); closeModal(); openStage(2); });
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
const board = await ev(() => ({ rows: document.querySelectorAll('.board tbody tr').length, me: document.querySelector('.board tr.me [data-who]').dataset.who, injected: !!document.querySelector('.board i') }));
await page.click('[data-del]'); await page.click('#mbox .mbtn.primary');
const gone = await ev(() => ({ list: people.list.length, cur: people.cur, key: Object.keys(localStorage).some(k => k.includes('@')) }));
if (board.rows < 1 || board.me !== '7번 <i>A</i>' || board.injected || gone.list || gone.cur !== '' || gone.key) problems.push(`모두의 기록·이름 지우기가 맞지 않음 (${JSON.stringify({ board, gone })})`);
await ev(() => closeModal());

// 18) 활동지 인쇄: 스테이지마다 한 칸
const sheet = await ev(() => { window.print = () => { window.__printed = true; }; printSheet(); return { printed: !!window.__printed, n: document.querySelectorAll('#printSheet .ps-stage').length }; });
if (!sheet.printed || sheet.n !== 17) problems.push(`활동지 인쇄가 맞지 않음 (${JSON.stringify(sheet)})`);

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

// 20) 기록 파일: 내보낸 CSV를 다른 기기에서 불러오면 합쳐진다 (엑셀 수식처럼 보이는 이름은 막는다)
await ev(() => { closeModal(); people.list = ['=1+1', '2번']; writeJSON(PEOPLE_KEY, people); switchWho('=1+1'); save.stars = { 1: 3, 2: 2 }; save.peek = { 2: true }; persist(); switchWho('2번'); save.stars = { 1: 1 }; persist(); showBoard(); });
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#mbox .mbtn:nth-child(2)')]);
const csvText = fs.readFileSync(await dl.path(), 'utf8');
const csvOk = dl.suggestedFilename().startsWith('codecart-records-') && csvText.includes('#11') && csvText.includes('"2🔑"') && csvText.includes(`"'=1+1"`);
const imp = await ev(t => { removeWho('=1+1'); const n = importCSV(t); const one = loadSave('=1+1'); return { n, list: people.list, one: one.stars, peek: one.peek, bad: importCSV('a,b\n1,2') }; }, csvText);
await ev(() => closeModal());
if (!csvOk || imp.n < 2 || !imp.list.includes('=1+1') || imp.one[1] !== 3 || imp.one[2] !== 2 || !imp.peek[2] || imp.bad !== 0) problems.push(`기록 파일 저장·불러오기가 맞지 않음 (${JSON.stringify({ csvOk, name: dl.suggestedFilename(), imp })})`);

// 21) 출발할 때 이름 확인 (앞 시간 학생 이름으로 이어서 하지 않게)
await ev(() => { closeModal(); switchWho('2번'); whoOK = { name: null, t: 0 }; show('screen-title'); });
await page.click('#btnStart');
const ask1 = await modalTitle();
await page.click('#mbox .mbtn:first-child'); // 다른 사람이에요
const other1 = await ev(() => ({ sel: document.activeElement.id, select: document.querySelector('#screen-select').classList.contains('active') }));
await page.click('#btnStart'); await page.click('#mbox .mbtn.primary');
const go1 = await ev(() => document.querySelector('#screen-select').classList.contains('active'));
await ev(() => show('screen-title')); await page.click('#btnStart');
const ask2 = await modalTitle();
if (ask1 !== '👤 누가 하나요?' || other1.sel !== 'whoSel' || other1.select || !go1 || ask2) problems.push(`출발할 때 이름 확인이 맞지 않음 (${JSON.stringify({ ask1, other1, go1, ask2 })})`);

// 22) 선생님 비밀번호: 정해 두면 수업 설정을 열 때 물어보고, 틀리면 다시 물어본다
await ev(() => { closeModal(); classSettings(); });
await page.fill('#pinNew', '1234'); await page.click('#pinSave');
await ev(() => { closeModal(); settingsOpenUntil = 0; openSettings(); });
const pinAsk = await modalTitle();
await page.fill('#pinIn', '0000'); await page.click('#mbox .mbtn.primary');
const pinWrong = await modalTitle();
await page.fill('#pinIn', '1234'); await page.click('#mbox .mbtn.primary');
const pinRight = await modalTitle();
await ev(() => { document.querySelector('#pinDel').click(); closeModal(); });
if (pinAsk !== '🔑 선생님 비밀번호' || pinWrong !== '🔑 선생님 비밀번호' || pinRight !== '⚙️ 수업 설정' || await ev(() => classSet.pin)) problems.push(`선생님 비밀번호가 맞지 않음 (${JSON.stringify({ pinAsk, pinWrong, pinRight })})`);

// 23) 순서대로 열기·오늘 할 스테이지 (설정 창, 주소 ?stages=·?order=)
await ev(() => { save.stars = {}; persist(); classSet.inOrder = true; classSet.range = [1, 5]; saveClass(); renderSelect(); show('screen-select'); });
const lock = await ev(() => ({ cards: document.querySelectorAll('.stage-card').length, locked: document.querySelectorAll('.stage-card.locked').length, note: document.querySelector('#todayNote').textContent }));
await ev(() => document.querySelector('.stage-card.locked').click()); // aria-disabled 라서 Playwright 클릭 대신 직접 누른다
const stayed = await ev(() => document.querySelector('#screen-select').classList.contains('active'));
const lastBtn = await (async () => { await ev(() => { classSet.inOrder = false; saveClass(); }); await play(12); return ev(() => [...document.querySelectorAll('#mbox .mbtn')].map(b => b.textContent).join('|')); })();
await page.goto(url + '?stages=2-3&order=on', { waitUntil: 'load' });
const viaUrl2 = await ev(() => ({ range: classSet.range, order: classSet.inOrder }));
await page.goto(url + '?stages=all&order=off', { waitUntil: 'load' });
const cleared = await ev(() => ({ range: classSet.range, order: classSet.inOrder }));
if (lock.cards !== 5 || lock.locked !== 4 || !lock.note.includes('STAGE 1 ~ STAGE 5') || !stayed || !lastBtn.includes('스테이지 목록') || lastBtn.includes('다음 스테이지')
  || JSON.stringify(viaUrl2) !== '{"range":[2,3],"order":true}' || cleared.range !== null || cleared.order) problems.push(`순서대로 열기·오늘 할 스테이지가 맞지 않음 (${JSON.stringify({ lock, stayed, lastBtn, viaUrl2, cleared })})`);

// 24) 모두의 기록 표: 개념별 색 머리·제목·평균 줄
const bd = await ev(() => { showBoard(); const r = { heads: document.querySelectorAll('.board thead th.cc').length, title: document.querySelector('.board thead th.cc').title, foot: !!document.querySelector('.board tfoot') }; closeModal(); return r; });
if (bd.heads !== 17 || !bd.title.includes('첫 출발') || !bd.foot) problems.push(`모두의 기록 표 모양이 맞지 않음 (${JSON.stringify(bd)})`);

// 25) 끝이 어디일까?(id 8): 길이 8~15묶음, 숫자 횟수로 깨면 ‘~할 때까지’를 알려 준다
const lens = await ev(() => { const g = STAGES.find(s => s.id === 8).gen, a = []; for (let i = 0; i < 300; i++) a.push((g().length - 1) / 3); return [Math.min(...a), Math.max(...a)]; });
await ev(() => {
  const st = STAGES.find(s => s.id === 8); st.__gen = st.gen;
  st.gen = () => { let c; do c = st.__gen(); while (c.length !== 25); return c; }; // 8묶음짜리 길
  openStage(8); program = buildSolution([['repeat', 10, ['forward', 'jump']]]); onProgramChanged(); game.speed = 15; startRun('run');
});
for (let i = 0; i < 300 && await ev(() => game.state) === 'running'; i++) await wait(20);
await wait(700);
const tip = await ev(() => { const st = STAGES.find(s => s.id === 8); st.gen = st.__gen; return { state: game.state, tip: document.querySelector('#mbox').textContent.includes('숫자 횟수로 성공') }; });
if (lens[0] < 8 || lens[1] > 15 || tip.state !== 'done' || !tip.tip) problems.push(`끝이 어디일까? 길이·안내가 맞지 않음 (${JSON.stringify({ lens, tip })})`);

// 26) 바뀌는 길: 실행 전 코스 지도는 예시라고 알려 준다
const ov = await ev(() => { closeModal(); openStage(9); const a = { ran: world.ran, label: document.querySelector('#mini').getAttribute('aria-label') }; program = buildSolution(ANSWERS[9].spec); onProgramChanged(); game.speed = 15; startRun('run'); a.after = world.ran; stopRun(); return a; });
if (ov.ran || !ov.label.startsWith('실행하면 길이 새로 바뀌어요') || !ov.after) problems.push(`바뀌는 길 지도 안내가 맞지 않음 (${JSON.stringify(ov)})`);

// 27) 칭호·배지: 별이 늘면 칭호가 오르고, 순차 스테이지를 모두 깨면 배지
await ev(() => { closeModal(); save.stars = { 2: 2, 11: 1, 12: 1, 15: 1 }; save.peek = {}; persist(); renderWho(); });
const rk0 = await ev(() => document.querySelector('#rankSel').textContent);
await play(1);
const rk = await ev(() => ({ modal: document.querySelector('#mbox').textContent, rank: document.querySelector('#rankSel').textContent, title: document.querySelectorAll('#rankTitle .bdg').length, seq: document.querySelector('#rankSel .bdg.seq').classList.contains('on') }));
if (!rk0.includes('새내기') || !rk.modal.includes('새 칭호') || !rk.modal.includes('순차') || !rk.rank.includes('루키') || !rk.seq || rk.title) problems.push(`칭호·배지가 맞지 않음 (${JSON.stringify({ rk0, rank: rk.rank, seq: rk.seq, modal: rk.modal.slice(0, 200) })})`);
await ev(() => closeModal());

// 28) 시도 기록: 실행·실패 횟수와 처음 성공한 실행 번째, 3번 연속 실패하면 힌트를 권한다
const failOnce = async () => {
  await ev(() => { closeModal(); program = buildSolution(['forward']); onProgramChanged(); game.speed = 15; startRun('run'); });
  for (let k = 0; k < 300 && ['running', 'ending'].includes(await ev(() => game.state)); k++) await wait(20);
  await wait(400);
};
await ev(() => { closeModal(); save.tries = {}; save.stars = {}; persist(); openStage(2); });
await failOnce(); await failOnce();
const f2 = await ev(() => ({ hintBtn: [...document.querySelectorAll('#mbox .mbtn')].some(b => b.textContent.includes('힌트 보기')) }));
await failOnce();
const f3 = await ev(() => ({ text: document.querySelector('#mbox').textContent, hintBtn: [...document.querySelectorAll('#mbox .mbtn')].find(b => b.textContent.includes('힌트 보기')) ? true : false }));
await ev(() => [...document.querySelectorAll('#mbox .mbtn')].find(b => b.textContent.includes('힌트 보기')).click());
const f4 = await ev(() => ({ tab: document.querySelector('.tab.on').dataset.tab, shown: hintShown }));
await play(2);
const tr = await ev(() => JSON.stringify(save.tries[2]));
if (f2.hintBtn || !f3.text.includes('3번 연속 실패') || !f3.hintBtn || f4.tab !== 'hint' || f4.shown !== 1 || tr !== '{"run":4,"fail":3,"first":4}')
  problems.push(`시도 기록·힌트 권하기가 맞지 않음 (${JSON.stringify({ f2, f3: f3.hintBtn, f4, tr })})`);

// 29) 모두의 기록: 이름을 누르면 그 사람의 프로그램(알고리즘 글)·시도 횟수, 빨간 칸(3번 넘게 실패, 못 깸)
await ev(() => { closeModal(); people.list = ['3번']; writeJSON(PEOPLE_KEY, people); switchWho('3번'); save.stars = { 1: 3 }; save.programs = { 1: ANSWERS[1].spec }; save.tries = { 1: { run: 2, fail: 1, first: 2 }, 2: { run: 5, fail: 5, first: 0 } }; persist(); switchWho(''); showBoard(); });
const bd2 = await ev(() => { const row = [...document.querySelectorAll('.board tbody tr')].find(r => r.querySelector('[data-who="3번"]')); return { hard: row.querySelectorAll('td.hard').length, runs: row.children[STAGES.length + 2].textContent }; });
await page.click('[data-who="3번"]');
const stu = await ev(() => ({ title: document.querySelector('#mbox h2').textContent, text: document.querySelector('#mbox').textContent, prog: document.querySelectorAll('.stu-prog').length, kw: document.querySelector('.stu-prog') ? document.querySelector('.stu-prog').textContent : '' }));
if (bd2.hard !== 1 || bd2.runs !== '7' || stu.title !== '👤 3번의 기록' || !stu.text.includes('2번째') || !stu.text.includes('실패 5번') || stu.prog !== 1 || !stu.kw.includes('점프'))
  problems.push(`학생 기록 보기가 맞지 않음 (${JSON.stringify({ bd2, stu: { ...stu, text: stu.text.slice(0, 80) } })})`);
// 이 학생 활동지: 오늘 할 스테이지만, 만든 프로그램을 채워서
await ev(() => { classSet.range = [1, 3]; saveClass(); window.print = () => { window.__printed2 = true; }; });
await page.click('#mbox .mbtn:nth-child(2)');
const ps = await ev(() => ({ printed: !!window.__printed2, n: document.querySelectorAll('#printSheet .ps-stage').length, filled: document.querySelectorAll('#printSheet .ps-prog').length, name: document.querySelector('.ps-name span').textContent }));
await ev(() => { classSet.range = null; saveClass(); });
if (!ps.printed || ps.n !== 3 || ps.filled !== 1 || ps.name !== '3번') problems.push(`학생 활동지 인쇄가 맞지 않음 (${JSON.stringify(ps)})`);

// 30) 기록 파일에 시도 횟수가 실리고, 불러오면 더 많은 쪽으로 합쳐진다
const csv2 = await ev(() => buildCSV());
const imp2 = await ev(t => { const sv = loadSave('3번'); sv.tries = { 2: { run: 9, fail: 1, first: 0 } }; writeJSON(saveKey('3번'), sv); importCSV(t); return JSON.stringify(loadSave('3번').tries); }, csv2);
if (!csv2.includes('#2:t') || !csv2.includes('"5/5/0"') || imp2 !== '{"1":{"run":2,"fail":1,"first":2},"2":{"run":9,"fail":5,"first":0}}') problems.push(`기록 파일의 시도 횟수가 맞지 않음 (${imp2})`);

// 31) 이름 한꺼번에 넣기: 번호로 채우기·붙여 넣기, 같은 이름·너무 긴 이름은 뺀다
await ev(() => { closeModal(); showBoard(); });
await page.click('#mbox .mbtn:first-child');
await page.fill('#bulkN', '5'); await page.click('#bulkFill');
await page.fill('#bulkText', (await ev(() => document.querySelector('#bulkText').value)) + '\n3번\n  하늘  \n하늘\n12345678901234567');
await page.click('#mbox .mbtn.primary');
const bulk = await ev(() => ({ list: people.list.join(','), title: document.querySelector('#mbox h2').textContent }));
await ev(() => { closeModal(); showBoard(); bulkNames(); });
await kb.press('Escape');
const bulkEsc = await modalTitle();
if (bulk.list !== '3번,1번,2번,4번,5번,하늘' || bulk.title !== '📋 모두의 기록' || bulkEsc !== '📋 모두의 기록') problems.push(`이름 한꺼번에 넣기가 맞지 않음 (${JSON.stringify({ bulk, bulkEsc })})`);
await ev(() => closeModal());

// 32) 새 버전 알림: 게임 파일이 바뀌면 새로고침 안내가 뜬다
const upd0 = await ev(() => checkUpdate(true).then(() => ({ base: appPrint !== null, hidden: document.querySelector('#updBar').hidden })));
await page.route('**/app.js', r => r.fulfill({ status: 200, body: fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8') + '\n// 새 버전', contentType: 'text/javascript' }));
const upd1 = await ev(() => checkUpdate(true).then(() => ({ hidden: document.querySelector('#updBar').hidden, text: document.querySelector('#updBar').textContent, x: (document.querySelector('#updX').click(), document.querySelector('#updBar').hidden) })));
await page.unroute('**/app.js');
if (!upd0.base || !upd0.hidden || upd1.hidden || !upd1.text.includes('새 버전') || !upd1.x) problems.push(`새 버전 알림이 맞지 않음 (${JSON.stringify({ upd0, upd1 })})`);

// 33) 알림: 첫 화면·스테이지 선택 화면에서도 보이고(위쪽 알림), 휴대폰에서 긴 알림은 줄을 바꿔 화면 안에 들어온다
await page.setViewportSize({ width: 390, height: 800 });
await ev(() => { closeModal(); renderSelect(); show('screen-select'); toast('💾 기록 파일(codecart-records…csv)을 저장했어요'); });
await wait(400);
const tg = await ev(() => {
  const g = document.querySelector('#toastG'), r = g.getBoundingClientRect();
  const out = { shown: g.classList.contains('show'), left: Math.round(r.left), right: Math.round(r.right), game: document.querySelector('#toast').classList.contains('show') };
  return out;
});
await ev(() => { openStage(1); closeModal(); toast('🐞 아주 긴 알림 문장이 휴대폰 화면에서 잘리지 않고 줄을 바꿔서 보여야 해요'); });
await wait(400);
Object.assign(tg, await ev(() => {
  const out = {};
  const t = document.querySelector('#toast').getBoundingClientRect();
  out.inGame = document.querySelector('#toast').classList.contains('show') && !document.querySelector('#toastG').classList.contains('show');
  out.gl = Math.round(t.left); out.gr = Math.round(t.right);
  return out;
}));
await page.setViewportSize({ width: 1280, height: 900 });
if (!tg.shown || tg.game || tg.left < 0 || tg.right > 390 || !tg.inGame || tg.gl < 0 || tg.gr > 390) problems.push(`알림 표시가 맞지 않음 (${JSON.stringify(tg)})`);
// 비밀번호를 틀리면 설정 창 위에 알림이 보인다
await ev(() => { closeModal(); show('screen-title'); classSet.pin = '1234'; saveClass(); settingsOpenUntil = 0; openSettings(); });
await page.fill('#pinIn', '0000'); await page.click('#mbox .mbtn.primary');
const pinToast = await ev(() => ({ shown: document.querySelector('#toastG').classList.contains('show'), text: document.querySelector('#toastG').textContent }));
await ev(() => { closeModal(); classSet.pin = ''; saveClass(); });
if (!pinToast.shown || !pinToast.text.includes('비밀번호가 달라요')) problems.push(`비밀번호 틀림 알림이 보이지 않음 (${JSON.stringify(pinToast)})`);

// 34) 오늘 할 스테이지는 스테이지 id로 저장 (스테이지가 늘어 번호가 바뀌어도 같은 스테이지), 예전 저장(번호)도 읽는다
await page.goto(url, { waitUntil: 'load' }); // 앞 점검의 ?stages= 주소가 남지 않게
const rg = await ev(() => { classSet.range = [5, 6]; saveClass(); return JSON.parse(localStorage.getItem(CLASS_KEY)); });
await page.reload({ waitUntil: 'load' });
const rg2 = await ev(() => { const r = classSet.range; localStorage.setItem(CLASS_KEY, JSON.stringify({ range: [2, 3] })); return r; });
await page.reload({ waitUntil: 'load' });
const rg3 = await ev(() => { const r = classSet.range; classSet.range = null; saveClass(); return r; });
if (JSON.stringify(rg.rangeIds) !== '[12,3]' || 'range' in rg || JSON.stringify(rg2) !== '[5,6]' || JSON.stringify(rg3) !== '[2,3]') problems.push(`오늘 할 스테이지 저장이 맞지 않음 (${JSON.stringify({ rg, rg2, rg3 })})`);

// 35) 선생님 안내 스테이지 구성표·칭호 기준은 스테이지 목록에서 만든다
const tbl = await ev(() => { teacherGuide(); const t = document.querySelector('#mbox').textContent; closeModal(); return { t: t.includes('1~5') && t.includes('6~11') && t.includes('12~16') && t.includes('16 🐞 조건이 뒤바뀌었어요') && t.includes('(5·11·16)') && t.includes('(4·10·15)'), max: RANKS[RANKS.length - 1][0], ranks: RANKS.map(r => r[0]).join() }; });
if (!tbl.t || tbl.max !== 51) problems.push(`스테이지 구성표·칭호 기준이 맞지 않음 (${JSON.stringify(tbl)})`);

// 36) 생각해 보기 답: 성공 창에 적으면 저장되고, 학생 기록·기록 파일·채운 활동지에 나온다
await ev(() => { closeModal(); people.list = []; writeJSON(PEOPLE_KEY, people); switchWho(''); save.notes = {}; persist(); });
await play(1);
await page.fill('#noteIn', '점프를 먼저 해야 구덩이를 넘어요');
const nt = await ev(() => ({ saved: save.notes[1], stored: loadSave('').notes[1] }));
await play(1);
const nt2 = await ev(() => document.querySelector('#noteIn').value);
const nt3 = await ev(() => { closeModal(); showStudent(''); const a = document.querySelector('.stu-note')?.textContent || ''; closeModal();
  window.print = () => {}; printSheet({ filled: true }); const b = document.querySelector('#printSheet .ps-note')?.textContent || '';
  const csv = buildCSV(); return { a, b, csv: csv.includes('#1:n') && csv.includes('점프를 먼저') }; });
const nt4 = await ev(t => { save.notes = {}; persist(); importCSV(t); return save.notes[1] || loadSave('').notes[1]; }, await ev(() => buildCSV()));
if (nt.saved !== '점프를 먼저 해야 구덩이를 넘어요' || nt.stored !== nt.saved || nt2 !== nt.saved || !nt3.a.includes('점프를 먼저') || !nt3.b.includes('점프를 먼저') || !nt3.csv || nt4 !== nt.saved)
  problems.push(`생각해 보기 답이 맞지 않음 (${JSON.stringify({ nt, nt2, nt3, nt4 })})`);

// 37) 스테이지 모아 보기: 모든 사람의 프로그램을 나란히, 가장 짧은 프로그램에 🏅
await ev(() => {
  closeModal(); people.list = ['가', '나']; writeJSON(PEOPLE_KEY, people);
  writeJSON(saveKey('가'), { stars: { 3: 3 }, programs: { 3: ANSWERS[3].spec } });
  writeJSON(saveKey('나'), { stars: { 3: 1 }, programs: { 3: ['forward', 'jump', 'forward', 'jump', 'forward', 'jump', 'forward', 'jump', 'forward', 'jump', 'forward', 'jump'] }, tries: { 3: { run: 4, fail: 3, first: 4 } } });
  showBoard();
});
await page.click('[data-stage="3"]');
const sa = await ev(() => ({ title: document.querySelector('#mbox h2').textContent, n: document.querySelectorAll('.stu-stage').length, first: document.querySelector('.stu-stage .stu-head').textContent, best: document.querySelectorAll('.best').length, progs: document.querySelectorAll('.stu-prog').length }));
await page.selectOption('#stageAllSel', '1');
const sa2 = await ev(() => document.querySelector('#mbox h2').textContent);
await ev(() => closeModal());
if (sa.title !== '🧩 STAGE 6 모아 보기' || sa.n < 2 || !sa.first.includes('가') || !sa.first.includes('블록 3개') || sa.best !== 1 || sa.progs < 2 || sa2 !== '🧩 STAGE 1 모아 보기')
  problems.push(`스테이지 모아 보기가 맞지 않음 (${JSON.stringify({ sa, sa2 })})`);

// 38) 전체 백업·되살리기: 만든 프로그램·답까지 되살리고, 이 기기에 있는 프로그램은 그대로
const bk = await ev(() => buildBackup());
const rs = await ev(t => {
  removeWho('가'); writeJSON(saveKey('나'), { stars: { 3: 2 }, programs: { 3: ['forward'] } });
  const n = importBackup(t), a = loadSave('가'), b = loadSave('나');
  const bad = importBackup('{"app":"other"}'); closeModal();
  return { n, list: people.list.join(), aProg: JSON.stringify(a.programs[3]) === JSON.stringify(ANSWERS[3].spec), aStar: a.stars[3], bStar: b.stars[3], bProg: JSON.stringify(b.programs[3]), bTries: b.tries[3] && b.tries[3].run, bad };
}, bk);
const [dl2] = await Promise.all([page.waitForEvent('download'), ev(() => { showBoard(); backupMenu(); document.querySelector('#mbox .mbtn.primary').click(); })]);
if (!JSON.parse(bk).saves['가'] || rs.n < 3 || !rs.list.includes('가') || !rs.aProg || rs.aStar !== 3 || rs.bStar !== 2 || rs.bProg !== '["forward"]' || rs.bTries !== 4 || rs.bad !== 0 || !dl2.suggestedFilename().startsWith('codecart-backup-'))
  problems.push(`전체 백업·되살리기가 맞지 않음 (${JSON.stringify(rs)})`);
await ev(() => closeModal());

// 39) 실행 중 지금 실행하는 블록이 화면 밖으로 나가지 않는다 (학교 노트북 1366×768, 게임 화면은 위에 붙음)
await page.goto(url, { waitUntil: 'load' });
await page.setViewportSize({ width: 1366, height: 768 });
await ev(() => { closeModal(); scrollTo(0, 0); openStage(11); closeModal(); program = buildSolution(ANSWERS[11].spec); onProgramChanged(); game.speed = 280; startRun('run'); });
let fol = null, seen = 0;
for (let i = 0; i < 60 && await ev(() => game.state) === 'running'; i++) {
  const f = await ev(() => { const h = document.querySelector('.phead.hl'), st = document.querySelector('.stage-wrap'); if (!h) return null; const r = h.getBoundingClientRect(), sr = st.getBoundingClientRect();
    return { has: true, top: Math.round(r.top), bottom: Math.round(r.bottom), stageBottom: Math.round(sr.bottom), sticky: getComputedStyle(st).position, vh: innerHeight, scrolled: scrollY > 0 }; });
  if (f) { seen++; if (!fol || f.top < f.stageBottom - 2 || f.bottom > f.vh) fol = f; if (fol.top < fol.stageBottom - 2 || fol.bottom > fol.vh) break; }
  await wait(120);
}
fol = fol || { has: false };
await ev(() => stopRun());
if (!fol.has || seen < 5 || fol.sticky !== 'sticky' || fol.top < fol.stageBottom - 2 || fol.bottom > fol.vh) problems.push(`실행 중인 블록 따라가기가 맞지 않음 (${JSON.stringify(fol)})`);
await page.setViewportSize({ width: 1280, height: 900 });

// 40) 실패: 부딪힌 곳 ❌ 표시, 실패 창은 아래쪽(코스를 가리지 않음), 느리게 다시 보기는 같은 길로 실패 직전부터 한 단계씩 (시도 횟수는 그대로)
await ev(() => { closeModal(); scrollTo(0, 0); save.tries = {}; persist(); openStage(1); closeModal(); program = buildSolution(['forward', 'forward', 'forward']); onProgramChanged(); game.speed = 140; startRun('run'); });
for (let i = 0; i < 300 && await ev(() => game.state) !== 'failed'; i++) await wait(20);
await wait(700);
const cr = await ev(() => { const m = document.querySelector('#mbox').getBoundingClientRect(), st = document.querySelector('.stage-wrap').getBoundingClientRect();
  return { crash: world.crash, low: document.querySelector('#modal').classList.contains('low'), mTop: Math.round(m.top), stBottom: Math.round(st.bottom), btns: [...document.querySelectorAll('#mbox .mbtn')].map(b => b.textContent), tries: JSON.stringify(save.tries[1]) }; });
await page.click('#mbox .mbtn:has-text("느리게 다시 보기")');
for (let i = 0; i < 300 && await ev(() => game.mode) !== 'step'; i++) await wait(20);
const rp = await ev(() => ({ state: game.state, mode: game.mode, replay: runCtx.replay, steps: runCtx.steps, low: document.querySelector('#modal').classList.contains('low') }));
for (let i = 0; i < 10 && await ev(() => game.state) === 'running'; i++) { await ev(() => startRun('step')); await wait(250); }
for (let i = 0; i < 100 && await ev(() => game.state) === 'ending'; i++) await wait(20);
const rp2 = await ev(() => ({ state: game.state, tries: JSON.stringify(save.tries[1]) }));
await ev(() => closeModal());
if (JSON.stringify(cr.crash) !== '{"c":2,"l":1}' || !cr.low || cr.mTop < cr.stBottom || !cr.btns.some(t => t.includes('느리게 다시 보기')) || cr.tries !== '{"run":1,"fail":1,"first":0}'
  || rp.state !== 'running' || !rp.replay || rp.steps !== 1 || rp2.state !== 'failed' || rp2.tries !== cr.tries)
  problems.push(`실패 표시·느리게 다시 보기가 맞지 않음 (${JSON.stringify({ cr, rp, rp2 })})`);

// 41) 만약 조건을 볼 때 센서(앞 칸 비추기)와 판단 결과
await ev(() => { closeModal(); openStage(9); closeModal(); program = buildSolution(ANSWERS[9].spec); onProgramChanged(); game.speed = 950; startRun('step'); });
let sen = null;
for (let i = 0; i < 12 && !sen; i++) { await ev(() => startRun('step')); await wait(120); sen = await ev(() => world.sensor && { cond: world.sensor.cond, result: world.sensor.result }); }
await ev(() => stopRun());
if (!sen || typeof sen.result !== 'boolean') problems.push(`만약 센서 표시가 맞지 않음 (${JSON.stringify(sen)})`);

// 42) 🔁 3번 연속 실행 (바뀌는 길에서만 보임), 아주 빠르게 속도
const tri = await ev(() => { openStage(1); const a = document.querySelector('#btnTriple').hidden; openStage(9); closeModal(); const b = document.querySelector('#btnTriple').hidden;
  save.stars[9] = 0; program = buildSolution(ANSWERS[9].spec); onProgramChanged(); game.speed = 140; document.querySelector('#btnTriple').click(); return { a, b }; });
for (let i = 0; i < 1500 && !(await ev(() => document.querySelector('#modal').classList.contains('show') || game.state === 'failed')); i++) await wait(20);
await wait(300);
const tri2 = await ev(() => ({ streak, stars: save.stars[9], title: document.querySelector('#mbox h2')?.textContent, auto: game.auto }));
await ev(() => closeModal());
if (!tri.a || tri.b || tri2.streak !== 3 || tri2.stars !== 3 || tri2.title !== '🎉 결승선 도착!' || tri2.auto !== 0) problems.push(`3번 연속 실행이 맞지 않음 (${JSON.stringify({ tri, tri2 })})`);

// 43) 단축키: Space 실행·잠깐 멈춤, S 한 단계씩, Esc 처음 자리로 / 📺 크게 보기
await ev(() => { closeModal(); openStage(1); closeModal(); program = buildSolution(ANSWERS[1].spec); onProgramChanged(); game.speed = 950; document.activeElement.blur(); });
await kb.press(' '); await wait(150);
const k1s = await ev(() => ({ state: game.state, mode: game.mode }));
await kb.press(' '); await wait(100);
const k2s = await ev(() => game.mode);
await kb.press('Escape'); await wait(100);
const k3s = await ev(() => game.state);
await kb.press('s'); await wait(100);
const k4s = await ev(() => ({ state: game.state, mode: game.mode }));
await ev(() => stopRun());
await page.click('#btnPresent');
const pr1 = await ev(() => ({ on: document.body.classList.contains('present'), pal: getComputedStyle(document.querySelector('.palette')).display, h: document.querySelector('#game').getBoundingClientRect().height }));
await page.click('#btnPresent');
const pr2 = await ev(() => document.body.classList.contains('present'));
if (k1s.state !== 'running' || k1s.mode !== 'run' || k2s !== 'step' || k3s !== 'idle' || k4s.state !== 'running' || k4s.mode !== 'step' || !pr1.on || pr1.pal !== 'none' || pr1.h < 400 || pr2)
  problems.push(`단축키·크게 보기가 맞지 않음 (${JSON.stringify({ k1s, k2s, k3s, k4s, pr1, pr2 })})`);

// 44) 선생님 비밀번호를 정하면 📋 모두의 기록도 비밀번호를 묻는다 (📘 선생님 메뉴 안에 있다)
await ev(() => { closeModal(); classSet.pin = '4321'; saveClass(); settingsOpenUntil = 0; renderSelect(); show('screen-select'); });
await page.click('#btnTeacher2');
await page.click('[data-tm="board"]');
const lk1 = await modalTitle();
await page.fill('#pinIn', '4321'); await page.click('#mbox .mbtn.primary');
const lk2 = await modalTitle();
await ev(() => { closeModal(); classSet.pin = ''; saveClass(); });
if (lk1 !== '🔑 선생님 비밀번호' || lk2 !== '📋 모두의 기록') problems.push(`모두의 기록 잠금이 맞지 않음 (${JSON.stringify({ lk1, lk2 })})`);

// 45) 🎪 체험 모드(?mode=demo): 이름·기록 단추를 숨기고, 브라우저에 아무것도 저장하지 않는다
const before = await ev(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
await page.goto(url + '?mode=demo', { waitUntil: 'load' });
const dm = await ev(() => ({ who: getComputedStyle(document.querySelector('.who')).display, board: (teacherMenu(), !!document.querySelector('[data-tm="board"]') || !!document.querySelector('[data-tm="reset"]')), note: !document.querySelector('#demoNote').hidden, stars: totalStars(save) }));
await play(1);
await ev(() => closeModal());
const dm2 = await ev(() => ({ star: save.stars[1], guide: (teacherGuide(), [...document.querySelectorAll('#mbox .mbtn')].some(b => b.textContent.includes('모두의 기록'))) }));
await ev(() => closeModal());
const after2 = await ev(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])));
await page.reload({ waitUntil: 'load' });
const dm3 = await ev(() => save.stars[1] || 0);
await page.goto(url, { waitUntil: 'load' });
if (dm.who !== 'none' || dm.board || !dm.note || dm.stars !== 0 || dm2.star !== 3 || dm2.guide || after2 !== before || dm3 !== 0) problems.push(`체험 모드가 맞지 않음 (${JSON.stringify({ dm, dm2, same: after2 === before, dm3 })})`);

// 46) 기록 보호: 7일 넘게 백업하지 않으면 모두의 기록에 알림, 백업하면 사라진다
await ev(() => { closeModal(); people.list = ['가']; writeJSON(PEOPLE_KEY, people); writeJSON(saveKey('가'), { stars: { 1: 3 } }); localStorage.removeItem(BACKUP_AT_KEY); window.__dl = []; download = (n, t) => window.__dl.push([n, t]); });
const bk7 = await ev(() => { showBoard(); const a = !!document.querySelector('.backup-note'); closeModal();
  writeJSON(BACKUP_AT_KEY, Date.now() - 9 * 864e5); showBoard(); const b = document.querySelector('.backup-note')?.textContent || ''; closeModal();
  exportBackup(); showBoard(); const c = !!document.querySelector('.backup-note'); closeModal(); return { a, b, c, at: +readJSON(BACKUP_AT_KEY) > Date.now() - 5000 }; });
if (!bk7.a || !bk7.b.includes('9일 전') || bk7.c || !bk7.at) problems.push(`백업 알림이 맞지 않음 (${JSON.stringify(bk7)})`);

// 47) 📤 내 기록 보내기(공유가 안 되면 내려받기) → 선생님이 여러 파일을 한꺼번에 되살리기
const sh = await ev(() => {
  window.__dl = []; Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  people.list = ['다', '라']; writeJSON(PEOPLE_KEY, people);
  switchWho('다'); save.stars = { 2: 2 }; save.notes = { 2: '다의 생각' }; persist(); shareMine();
  switchWho('라'); save.stars = { 3: 3 }; persist(); shareMine();
  return window.__dl.map(([n, t]) => [n, JSON.parse(t)]);
});
const mi = await ev(files => {
  people.list = []; writeJSON(PEOPLE_KEY, people); localStorage.removeItem(saveKey('다')); localStorage.removeItem(saveKey('라')); switchWho('');
  importMany([...files.map(f => JSON.stringify(f[1])), '이상한 파일'], importBackup, '되살렸어요');
  const t = document.querySelector('#toastG').textContent; closeModal();
  return { t, list: people.list.join(), s1: loadSave('다').stars[2], n1: loadSave('다').notes[2], s2: loadSave('라').stars[3] };
}, sh);
if (sh.length !== 2 || sh[0][1].kind !== 'one' || Object.keys(sh[0][1].saves).join() !== '다' || !sh[0][0].endsWith('.json')
  || mi.list !== '다,라' || mi.s1 !== 2 || mi.n1 !== '다의 생각' || mi.s2 !== 3 || !mi.t.includes('2개에서 2명') || !mi.t.includes('1개는 건너뛰었어요'))
  problems.push(`내 기록 보내기·여러 파일 되살리기가 맞지 않음 (${JSON.stringify({ sh: sh.map(x => [x[0], x[1].kind, Object.keys(x[1].saves)]), mi })})`);
const shBtn = await ev(() => { show('screen-select'); return getComputedStyle(document.querySelector('#btnShare')).display; });
if (shBtn === 'none') problems.push('📤 내 기록 보내기 단추가 보이지 않음');

// 48) 🔮 예측 스테이지: 프로그램은 고칠 수 없고, 멈출 칸을 골라야 실행되며, 정답(end)이 실제 실행 결과와 같다
await ev(() => { closeModal(); people.list = []; writeJSON(PEOPLE_KEY, people); switchWho(''); save.stars = {}; save.tries = {}; save.peek = {}; save.programs = {}; persist(); });
for (const id of [15, 16, 17]) {
  await ev(id => { closeModal(); openStage(id); game.speed = 15; }, id);
  const pre = await ev(() => ({ ed: editable(), note: !!document.querySelector('#palette .predict-note'), pick: !document.querySelector('#btnPick').hidden, run: document.querySelector('#btnRun').textContent, sel: [...document.querySelectorAll('#program select')].every(s => s.disabled) }));
  await page.click('#btnRun');
  const asked = await modalTitle();
  const end = await ev(id => STAGES.find(s => s.id === id).answer.end, id);
  await page.click(`#mbox .pk[data-c="${end.c}"][data-l="${end.l}"]`);
  for (let k = 0; k < 400 && !['done', 'failed'].includes(await ev(() => game.state)); k++) await wait(20);
  await wait(700);
  const r = await ev(() => ({ state: game.state, col: world.col, lane: world.lane, stars: save.stars[stage.id], prog: save.programs[stage.id], title: document.querySelector('#mbox h2')?.textContent }));
  if (pre.ed || !pre.note || !pre.pick || !pre.run.includes('예측') || !pre.sel || asked !== '🔮 카트는 어디에 멈출까요?' || r.state !== 'done' || r.col !== end.c || r.lane !== end.l || r.stars !== 3 || r.prog || r.title !== '🔮 예측 성공!')
    problems.push(`예측 스테이지 ${id}가 맞지 않음 (${JSON.stringify({ pre, asked, end, r })})`);
}
// 틀리게 예측하면 실패로 세고, 다시 맞히면 별 2개
await ev(() => { closeModal(); delete save.stars[16]; delete save.tries[16]; persist(); openStage(16); game.speed = 15; game.pick = { c: 4, l: 2 }; startRun('run'); });
for (let k = 0; k < 400 && !['done', 'failed'].includes(await ev(() => game.state)); k++) await wait(20);
await wait(500);
const pw = await ev(() => ({ state: game.state, title: document.querySelector('#mbox h2')?.textContent, text: document.querySelector('#mbox').textContent, tries: save.tries[16] }));
await page.click('#mbox .mbtn.primary'); // 🔮 다시 예측하기
const pw2 = await modalTitle();
await page.click('#mbox .pk[data-c="8"][data-l="2"]');
for (let k = 0; k < 400 && !['done', 'failed'].includes(await ev(() => game.state)); k++) await wait(20);
await wait(700);
const pw3 = await ev(() => ({ state: game.state, stars: save.stars[16], tries: save.tries[16] }));
if (pw.state !== 'failed' || pw.title !== '🔮 예측과 달라요!' || !pw.text.includes('4번 칸 · 아래 차선') || !pw.text.includes('8번 칸 · 아래 차선') || pw.tries.fail !== 1
  || pw2 !== '🔮 카트는 어디에 멈출까요?' || pw3.state !== 'done' || pw3.stars !== 2 || pw3.tries.run !== 2 || pw3.tries.first !== 2)
  problems.push(`예측 스테이지 틀린 예측이 맞지 않음 (${JSON.stringify({ pw: { ...pw, text: pw.text.slice(0, 120) }, pw2, pw3 })})`);
const pa = await ev(() => { closeModal(); openStage(15); openAnswer(); const t = document.querySelector('#mbox').textContent; closeModal(); window.print = () => {}; printSheet(); const ps = document.querySelector('#printSheet').textContent; return { t: t.includes('7번 칸 · 가운데 차선'), ps: ps.includes('카트가 멈출 곳') && ps.includes('읽을 프로그램') }; });
if (!pa.t || !pa.ps) problems.push(`예측 스테이지 정답·활동지가 맞지 않음 (${JSON.stringify(pa)})`);

// 49) 🛠️ 코스 만들기: 칸을 그려 링크로 나누고, 링크를 열면 '선생님 코스'가 생긴다 (별·기록은 남지 않음)
await ev(() => { closeModal(); localStorage.removeItem(COURSE_KEY); ce = null; openCourseEditor(); });
await page.click('.ce-tool[data-tool="H"]');
for (const l of [0, 1, 2]) await page.click(`#ceGridWrap .pk[data-c="3"][data-l="${l}"]`);
await page.click('.ce-tool[data-tool="C"]'); await page.click('#ceGridWrap .pk[data-c="1"][data-l="1"]');
await page.fill('#ceTitle', '징검다리');
const curl = await page.inputValue('#ceUrl');
const bad = await ev(() => [cleanCourse({ l: ['...', '...', '...'] }), cleanCourse({ l: ['......', '.....X', '......'] }), cleanCourse({ l: ['......', '......'] })]);
await page.goto(url + curl.slice(curl.indexOf('?')), { waitUntil: 'load' });
const cc = await ev(() => { renderSelect(); show('screen-select'); const card = document.querySelector('.stage-card.custom'); return { card: card && card.textContent, lanes: customStage && customStage.lanes.join('|'), id: customStage && customStage.id }; });
await page.click('.stage-card.custom');
await ev(() => { save.stars = {}; save.tries = {}; persist(); program = buildSolution(['forward', 'forward', 'jump', 'forward', 'forward', 'forward', 'forward', 'forward']); onProgramChanged(); game.speed = 15; startRun('run'); });
for (let k = 0; k < 400 && !['done', 'failed'].includes(await ev(() => game.state)); k++) await wait(20);
await wait(700);
const cr7 = await ev(() => ({ state: game.state, title: document.querySelector('#gTitle').textContent, stars: JSON.stringify(save.stars), tries: JSON.stringify(save.tries), btns: [...document.querySelectorAll('#mbox .mbtn')].map(b => b.textContent).join('|'), note: !!document.querySelector('#noteIn'), stored: JSON.stringify(loadSave('').stars) }));
if (bad.some(Boolean) || !cc.card || !cc.card.includes('징검다리') || cc.lanes !== '...H......|.C.H......|...H......' || cr7.state !== 'done' || !cr7.title.includes('선생님 코스')
  || cr7.stars !== '{}' || cr7.tries !== '{}' || cr7.stored !== '{}' || cr7.btns.includes('다음 스테이지') || cr7.note)
  problems.push(`코스 만들기가 맞지 않음 (${JSON.stringify({ bad, cc, cr7 })})`);
await page.goto(url, { waitUntil: 'load' });

// 50) 블록 끌어다 놓기: 명령 블록을 프로그램에 끌어 넣고, 프로그램 안의 블록을 끌어서 반복 안으로 옮긴다 (누르기도 그대로)
await page.setViewportSize({ width: 1280, height: 1100 });
await ev(() => { closeModal(); openStage(3); program = []; cursor = { key: 'root', index: 0 }; onProgramChanged(); closeModal(); scrollTo(0, 0); });
await wait(300);
const box = async sel => { const b = await page.locator(sel).first().boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b }; };
async function dragTo(fromSel, to) {
  const a = await box(fromSel);
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(a.x + 10, a.y + 5, { steps: 3 });
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up(); await wait(350);
}
let pb = (await box('#program')).b;
await dragTo('.pal-btn[data-type="forward"]', { x: pb.x + 100, y: pb.y + 20 });
pb = (await box('#program')).b;
await dragTo('.pal-btn[data-type="repeat"]', { x: pb.x + 100, y: pb.y + pb.height - 10 });
await dragTo('.pal-btn[data-type="jump"]', await box('#program .pbody .plist'));
const inBody = await box('#program .pbody .pblock');
await dragTo('#program > .plist > .pblock > .phead', { x: inBody.x, y: inBody.b.y + inBody.b.height - 2 }); // 앞으로 가기 → 반복 안 점프 아래
const d1 = await ev(() => JSON.stringify(toSpec(program)));
await dragTo('#program > .plist > .pblock > .phead', await box('#program .pbody .pblock')); // 반복을 자기 안으로: 그대로
const d2 = await ev(() => JSON.stringify(toSpec(program)));
await page.click('.pal-btn[data-type="up"]');
const d3 = await ev(() => ({ spec: JSON.stringify(toSpec(program)), ghost: document.querySelectorAll('.drag-ghost').length, line: document.querySelector('#dropLine').hidden, undo: undoStack.length }));
await page.setViewportSize({ width: 1280, height: 900 });
if (d1 !== '[["repeat",2,["jump","forward"]]]' || d2 !== d1 || d3.spec !== '[["repeat",2,["jump","forward","up"]]]' || d3.ghost || !d3.line || d3.undo < 4)
  problems.push(`블록 끌어다 놓기가 맞지 않음 (${JSON.stringify({ d1, d2, d3 })})`);

// 51) 📄 학습 리포트 (학생 기록 보기에서 인쇄)
await ev(() => { closeModal(); people.list = ['마']; writeJSON(PEOPLE_KEY, people); writeJSON(saveKey('마'), { stars: { 1: 3, 2: 2 }, programs: { 1: ANSWERS[1].spec }, tries: { 1: { run: 2, fail: 1, first: 2 } }, notes: { 1: '순서가 중요해요' } }); window.__rp = 0; window.print = () => { window.__rp++; }; showStudent('마'); });
await page.click('#mbox .mbtn:has-text("학습 리포트")');
const rp7 = await ev(() => { const p = document.querySelector('#printSheet'); return { printed: window.__rp, h: p.querySelector('h1').textContent, rows: p.querySelectorAll('.rp-tbl')[1].querySelectorAll('tbody tr').length, conc: p.querySelectorAll('.rp-tbl')[0].querySelectorAll('tbody tr').length, prog: p.querySelectorAll('.rp-prog').length, note: p.textContent.includes('순서가 중요해요'), sum: p.querySelector('.rp-sum').textContent }; });
if (rp7.printed !== 1 || !rp7.h.includes('학습 리포트') || rp7.rows !== 17 || rp7.conc !== 4 || rp7.prog !== 1 || !rp7.note || !rp7.sum.includes('5 / 51')) problems.push(`학습 리포트가 맞지 않음 (${JSON.stringify(rp7)})`);

// 52) 🔍 보기 설정: 큰 글씨·고대비를 켜면 이 기기에 저장되고 다시 열어도 그대로
await ev(() => { closeModal(); show('screen-title'); });
await page.click('#btnView1');
await page.check('#vBig'); await page.check('#vContrast');
const vw = await ev(() => ({ big: document.body.classList.contains('v-big'), con: document.body.classList.contains('v-contrast'), saved: readJSON(VIEW_KEY) }));
await page.reload({ waitUntil: 'load' });
const vw2 = await ev(() => ({ big: document.body.classList.contains('v-big'), con: document.body.classList.contains('v-contrast') }));
await ev(() => { localStorage.removeItem(VIEW_KEY); });
await page.reload({ waitUntil: 'load' });
if (!vw.big || !vw.con || !vw.saved.big || !vw2.big || !vw2.con || await ev(() => document.body.classList.contains('v-big'))) problems.push(`보기 설정이 맞지 않음 (${JSON.stringify({ vw, vw2 })})`);

// 53) UI/UX: ▲▼✕는 고른 블록에만 (44px 이상), 못 쓰는 블록은 흐리게 + 누르면 이유
await page.setViewportSize({ width: 1280, height: 900 });
await page.mouse.move(0, 0);
await ev(() => { closeModal(); people.list = ['코치']; writeJSON(PEOPLE_KEY, people); switchWho('코치'); writeJSON(COACH_KEY, 1); openStage(1); program = buildSolution(['forward', 'jump']); selBlock = 0; onProgramChanged(); });
const pc1 = await ev(() => Math.round(document.querySelector('#program .phead .pctl').getBoundingClientRect().width));
await page.click('#program .phead .picon');
const pc2 = await ev(() => { const h = document.querySelector('#program .phead.sel'); const r = h && h.querySelector('.pctl button').getBoundingClientRect(); return { sel: document.querySelectorAll('#program .phead.sel').length, w: r && Math.round(r.width), h: r && Math.round(r.height) }; });
await ev(() => { openStage(3); program = buildSolution(['forward', 'forward', 'forward', 'forward', 'forward', 'forward']); cursor = { key: 'root', index: 6 }; onProgramChanged(); });
const off1 = await ev(() => ({ off: document.querySelectorAll('#palette .pal-btn.off').length, all: document.querySelectorAll('#palette .pal-btn').length, aria: document.querySelector('#palette .pal-btn').getAttribute('aria-disabled'), dis: document.querySelector('#palette .pal-btn').disabled }));
await ev(() => document.querySelector('#palette .pal-btn').click()); // aria-disabled라 Playwright는 '못 누름'으로 본다
const off2 = await ev(() => ({ toast: document.querySelector('#toast').textContent, n: countBlocks() }));
if (pc1 > 1 || pc2.sel !== 1 || pc2.w < 44 || off1.off !== off1.all || off1.aria !== 'true' || off1.dis || !off2.toast.includes('최대') || off2.n !== 6)
  problems.push(`고른 블록 ▲▼✕·흐린 블록 안내가 맞지 않음 (${JSON.stringify({ pc1, pc2, off1, off2 })})`);

// 54) ⑨ 성공 창: 못 받은 별의 다음 목표와 '⭐ 별 더 받기 도전'
const flat = spec => spec.flatMap(s => typeof s === 'string' ? [s] : s[0] === 'repeat' ? Array(s[1]).fill(0).flatMap(() => flat(s[2])) : [s]);
await ev(spec => { openStage(3); program = buildSolution(spec); cursor = { key: 'root', index: program.length }; onProgramChanged(); game.speed = 15; startRun('run'); }, flat(await ev(() => findStage(3).answer.spec)));
for (let i = 0; i < 400 && !(await modalTitle()); i++) await wait(25);
const sg1 = await ev(() => ({ t: document.querySelector('#mbox h2').textContent, txt: document.querySelector('#mbox').textContent, btns: [...document.querySelectorAll('#mbox .mbtn')].map(b => b.textContent) }));
await page.click('#mbox .mbtn:has-text("별 더 받기")');
const sg2 = await ev(() => ({ state: game.state, toast: document.querySelector('#toast').textContent, open: document.querySelector('#modal').classList.contains('show') }));
if (!sg1.t.includes('결승선') || !/블록을 \d+개 더 줄이면 ⭐/.test(sg1.txt) || !sg1.btns.includes('⭐ 별 더 받기 도전') || sg1.btns.includes('🔧 프로그램 다듬기') || sg2.state !== 'idle' || !sg2.toast.includes('🎯') || sg2.open)
  problems.push(`성공 창 다음 목표가 맞지 않음 (${JSON.stringify({ sg1, sg2 })})`);

// 55) ⑧ STAGE 1 처음 안내: ① 블록 넣기 → ② ▶ 실행 → ③ 결과, 한 번만
await ev(() => { closeModal(); save.stars = {}; save.programs = {}; persist(); localStorage.removeItem(COACH_KEY); openStage(1); game.speed = 950; });
const co1 = await ev(() => ({ on: !document.querySelector('#coach').hidden, t: document.querySelector('#coachTxt').textContent, hl: document.querySelector('#palette').classList.contains('coach-on') }));
await page.click('#palette .pal-btn[data-type="forward"]');
const co2 = await ev(() => { const a = document.querySelector('#coach').getBoundingClientRect(), b = document.querySelector('#btnRun').getBoundingClientRect();
  return { t: document.querySelector('#coachTxt').textContent, hl: document.querySelector('#btnRun').classList.contains('coach-on'), over: !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom) }; });
await page.click('#btnRun');
const co3 = await ev(() => document.querySelector('#coachTxt').textContent);
await page.click('#coachX');
await ev(() => { stopRun(); program = []; save.programs = {}; persist(); openStage(1); });
const co4 = await ev(() => ({ hidden: document.querySelector('#coach').hidden, done: readJSON(COACH_KEY), cur: people.cur }));
// 안내를 본 기록: 이름 없이 하면 1, 이름이 있으면 {이름:1} (한 기기를 여럿이 쓸 때 사람마다 한 번)
if (!co1.on || !co1.t.startsWith('①') || !co1.hl || !co2.t.startsWith('②') || !co2.hl || co2.over || !co3.startsWith('③') || !co4.hidden || (co4.cur ? co4.done?.[co4.cur] !== 1 : co4.done !== 1))
  problems.push(`처음 안내가 맞지 않음 (${JSON.stringify({ co1, co2, co3, co4 })})`);

// 56) ⑥ 📘 선생님 메뉴: 선생님 기능이 모여 있고, 🧹 기록 지우기는 비밀번호를 묻는다
await ev(() => { closeModal(); save.stars = { 1: 3 }; persist(); classSet.pin = '1357'; saveClass(); settingsOpenUntil = 0; renderSelect(); show('screen-select'); });
const sb = await ev(() => [...document.querySelectorAll('.sel-bottom button')].filter(b => b.offsetParent).map(b => b.id));
await page.click('#btnTeacher2');
const tm = await ev(() => [...document.querySelectorAll('#mbox .tm-btn')].map(b => b.dataset.tm).join());
await page.click('[data-tm="reset"]');
const tr1 = await modalTitle();
await page.fill('#pinIn', '1357'); await page.click('#mbox .mbtn.primary');
const tr2 = await modalTitle();
await page.click('#mbox .mbtn.primary');
const tr3 = await ev(() => ({ stars: totalStars(save), open: document.querySelector('#modal').classList.contains('show') }));
await ev(() => { classSet.pin = ''; saveClass(); });
if (sb.join() !== 'btnBackTitle,btnShare,btnView2,btnTeacher2' || tm !== 'set,board,course,print,reset,guide' || tr1 !== '🔑 선생님 비밀번호' || tr2 !== '🧹 기록 지우기' || tr3.stars !== 0 || tr3.open)
  problems.push(`선생님 메뉴가 맞지 않음 (${JSON.stringify({ sb, tm, tr1, tr2, tr3 })})`);

// 57) 휴대폰(390×664): 첫 화면 출발하기가 한눈에, 스테이지 목록 2줄·이어서 하기, 아래 띠 실행 단추, 💡 힌트 창
await page.setViewportSize({ width: 390, height: 664 });
await ev(() => { closeModal(); writeJSON(COACH_KEY, 1); save.stars = { 1: 3, 2: 2 }; persist(); show('screen-title'); scrollTo(0, 0); });
const ph1 = await ev(() => Math.round(document.querySelector('#btnStart').getBoundingClientRect().bottom));
await ev(() => { renderSelect(); show('screen-select'); scrollTo(0, 0); });
const ph2 = await ev(() => ({ cont: document.querySelector('#btnContinue').textContent, vis: !document.querySelector('#btnContinue').hidden, heads: document.querySelectorAll('.sg-head').length, cols: getComputedStyle(document.querySelector('#stageGrid')).gridTemplateColumns.split(' ').length,
  kinds: document.querySelectorAll('.stage-card .kind').length, h: document.documentElement.scrollHeight }));
await page.click('#btnContinue');
const ph3 = await ev(() => ({ id: stage.id, game: document.querySelector('#screen-game').classList.contains('active') }));
await ev(() => { closeModal(); program = buildSolution(['forward']); onProgramChanged(); updateRunButtons(); });
const ph4 = await ev(() => { const r = document.querySelector('#mRun').getBoundingClientRect(), t = document.querySelector('.topbar');
  return { run: r.bottom <= innerHeight && r.height >= 36, top: getComputedStyle(document.querySelector('#btnRun')).display, txt: document.querySelector('#mStep').textContent, help: document.querySelector('details.help').open,
    rows: Math.round(document.querySelector('#btnBackSelect').getBoundingClientRect().top) === Math.round(document.querySelector('#btnHintM').getBoundingClientRect().top) }; });
await page.click('#btnHintM');
const ph5 = await modalTitle();
await page.click('#hintModalBox .hint-btn');
const ph6 = await ev(() => ({ n: document.querySelectorAll('#hintModalBox .hint').length, pane: document.querySelectorAll('#tab-hint .hint').length }));
await ev(() => closeModal());
await page.click('#mRun'); await wait(150);
const ph7 = await ev(() => game.state);
await ev(() => { stopRun(); });
await page.setViewportSize({ width: 1280, height: 900 });
if (ph1 > 664 || !ph2.vis || !ph2.cont.includes('이어서') || !ph2.cont.includes('STAGE 3') || ph2.heads !== 4 || ph2.cols !== 2 || ph2.kinds !== 6 || ph2.h > 2200 || ph3.id !== 11 || !ph3.game
    || !ph4.run || ph4.top !== 'none' || ph4.txt !== '👣 한 단계' || ph4.help || !ph4.rows || ph5 !== '💡 힌트' || ph6.n !== 1 || ph6.pane !== 1 || ph7 === 'idle')
  problems.push(`휴대폰 화면이 맞지 않음 (${JSON.stringify({ ph1, ph2, ph3, ph4, ph5, ph6, ph7 })})`);

// 58) 세로가 짧은 노트북(1366×768): 도구줄 한 줄, 프로그램이 스크롤 없이 보인다
await page.setViewportSize({ width: 1366, height: 768 });
await ev(() => { openStage(3); closeModal(); scrollTo(0, 0); });
const lp = await ev(() => ({ prog: Math.round(document.querySelector('#program').getBoundingClientRect().top), ctrls: Math.round(document.querySelector('.ctrls').getBoundingClientRect().height) }));
await page.setViewportSize({ width: 1280, height: 900 });
if (lp.prog > 500 || lp.ctrls > 50) problems.push(`노트북 화면 배치가 맞지 않음 (${JSON.stringify(lp)})`);
await ev(() => { people.list = []; writeJSON(PEOPLE_KEY, people); switchWho(''); });

// 59) 🏅 내 최소 블록 기록: 더 짧게 깨면 '새 기록', 스테이지 카드에 표시
await ev(() => { closeModal(); people.list = ['기록']; writeJSON(PEOPLE_KEY, people); switchWho('기록'); writeJSON(COACH_KEY, 1); });
const runTo = async (id, spec) => {
  await ev(([id, spec]) => { closeModal(); openStage(id); closeModal(); program = buildSolution(spec); cursor = { key: 'root', index: program.length }; onProgramChanged(); game.speed = 15; startRun('run'); }, [id, spec]);
  for (let i = 0; i < 400 && !(await modalTitle()); i++) await wait(25);
  return ev(() => document.querySelector('#mbox').textContent);
};
const s3 = await ev(() => findStage(3).answer.spec);
const bs1 = await runTo(3, flat(s3));
const bs1n = await ev(() => save.best[3]);
const bs2 = await runTo(3, s3);
const bs3 = await ev(() => { closeModal(); renderSelect(); show('screen-select'); const c = [...document.querySelectorAll('.stage-card')].find(x => x.querySelector('.num')?.textContent === 'STAGE 6'); return { best: save.best[3], card: c && c.querySelector('.mybest')?.textContent, saved: loadSave('기록').best[3] }; });
if (bs1n !== flat(s3).length || !bs2.includes('새 기록') || bs3.best !== 3 || !bs3.card?.includes('3개') || bs3.saved !== 3) problems.push(`내 최소 블록 기록이 맞지 않음 (${JSON.stringify({ bs1n, bs2: bs2.slice(0, 200), bs3 })})`);

// 60) 🏆 모두 깨면: 축하·수료증 인쇄·별 더 받기 도전
const ac1 = await ev(() => { save.stars = {}; STAGES.forEach(s => { if (s.id !== 1) save.stars[s.id] = 3; }); save.stars[2] = 2; persist(); renderSelect(); return !document.querySelector('#allClear').hidden; });
const ac2 = await runTo(1, await ev(() => ANSWERS[1].spec));
const ac3 = await ev(() => { closeModal(); renderSelect(); show('screen-select'); window.__pc = 0; window.print = () => { window.__pc++; }; document.querySelector('#btnCert').click();
  return { shown: !document.querySelector('#allClear').hidden, txt: document.querySelector('#allClearTxt').textContent, cont: document.querySelector('#btnContinue').textContent, cert: document.querySelector('#printSheet').textContent, printed: window.__pc, kid: !document.querySelector('#btnCourse2').hidden }; });
if (ac1 || !ac2.includes('모든 스테이지를 깼어요') || !ac3.shown || !ac3.txt.includes('다시 도전') || !ac3.cont.includes('별 더 받기') || !ac3.cont.includes('STAGE 2') || !ac3.cert.includes('수 료 증') || !ac3.cert.includes('기록') || ac3.printed !== 1 || ac3.kid)
  problems.push(`모두 깬 뒤 화면이 맞지 않음 (${JSON.stringify({ ac1, ac2: ac2.slice(0, 120), ac3: { ...ac3, cert: ac3.cert.slice(0, 80) } })})`);

// 61) 🛠️ 학생 코스 만들기: 수업 설정에서 켜면 학생 목록에 생기고, 링크를 열면 '친구 코스'
await ev(() => { classSettings(); });
await page.click('#tgKid');
const kc1 = await ev(() => { closeModal(); renderSelect(); return { set: classSet.kidCourse, saved: readJSON(CLASS_KEY).kidCourse, btn: !document.querySelector('#btnMyCourse').hidden, ac: !document.querySelector('#btnCourse2').hidden }; });
await page.click('#btnMyCourse');
const kc2 = await ev(() => ({ t: document.querySelector('#mbox h2').textContent, lab: document.querySelector('.ce-url').textContent, url: document.querySelector('#ceUrl').value }));
const kc3 = await ev(u => { closeModal(); const c = cleanCourse(JSON.parse(b64d(new URL(u).searchParams.get('course')))); const st = courseToStage(c); return { w: c.w, concept: st.concept, title: c.t, teacher: !!readJSON(COURSE_KEY) && readJSON(COURSE_KEY).w }; }, kc2.url);
await ev(() => { classSet.kidCourse = false; saveClass(); renderSelect(); });
if (!kc1.set || !kc1.saved || !kc1.btn || !kc1.ac || kc2.t !== '🛠️ 내 코스 만들기' || !kc2.lab.includes('친구에게') || kc3.w !== 'k' || kc3.concept !== '친구 코스' || kc3.title !== '친구 코스' || kc3.teacher)
  problems.push(`학생 코스 만들기가 맞지 않음 (${JSON.stringify({ kc1, kc2: { ...kc2, url: kc2.url.slice(0, 40) }, kc3 })})`);

// 62) 휴대폰 가로(844×390): 왼쪽 게임 화면 · 오른쪽 프로그램 · 아래 한 줄 띠
await page.setViewportSize({ width: 844, height: 390 });
await ev(() => { closeModal(); openStage(3); closeModal(); program = buildSolution(['forward', 'jump']); onProgramChanged(); scrollTo(0, 0); });
await wait(200);
const ld = await ev(() => { const q = s => document.querySelector(s).getBoundingClientRect(), g = q('.stage-wrap'), p = q('#program'), bar = q('.palette'), r = q('#mRun');
  return { gameLeft: g.right < innerWidth / 2 + 40, progRight: p.left > innerWidth / 2 - 40, progTop: Math.round(p.top), barBottom: Math.round(bar.bottom), barH: Math.round(bar.height), run: r.height > 30 && r.top >= bar.top, over: document.documentElement.scrollWidth - innerWidth, phone: isPhone(), map: getComputedStyle(document.querySelector('#mini')).display }; });
if (!ld.gameLeft || !ld.progRight || ld.progTop > 250 || ld.barBottom !== 390 || ld.barH > 90 || !ld.run || ld.over > 1 || !ld.phone || ld.map !== 'none') problems.push(`휴대폰 가로 배치가 맞지 않음 (${JSON.stringify(ld)})`);

// 63) 작은 휴대폰(360×640): 제목줄 한 줄, 코스 지도는 접었다 펼치기(예측 스테이지는 펼침), 알림은 코스 아래쪽
await page.setViewportSize({ width: 360, height: 640 });
await ev(() => { closeModal(); openStage(9); closeModal(); scrollTo(0, 0); });
await wait(200);
const sp1 = await ev(() => { const t = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; };
  return { row: Math.abs(t('#btnBackSelect') - t('#btnSound')) < 4 && Math.abs(t('#btnSound') - t('#btnHintM')) < 4, map: getComputedStyle(document.querySelector('#mini')).display, tg: document.querySelector('#miniTg').getAttribute('aria-expanded') }; });
await page.click('#miniTg'); await wait(200);
const sp2 = await ev(() => ({ h: Math.round(document.querySelector('#mini').getBoundingClientRect().height), tg: document.querySelector('#miniTg').getAttribute('aria-expanded') }));
await page.click('#miniTg');
await ev(() => { openStage(15); closeModal(); });
const sp3 = await ev(() => getComputedStyle(document.querySelector('#mini')).display);
await ev(() => { save.programs[3] = ['forward']; persist(); openStage(3); closeModal(); });
const sp4 = await ev(() => { const t = document.querySelector('#toast').getBoundingClientRect(), w = document.querySelector('.stage-wrap').getBoundingClientRect(); return { show: document.querySelector('#toast').classList.contains('show'), low: t.top > w.top + w.height / 2, inside: t.bottom <= w.bottom + 1 }; });
await ev(() => { game.speed = 950; startRun('run'); });
const sp5 = await ev(() => document.querySelector('#toast').classList.contains('show'));
await ev(() => stopRun());
if (!sp1.row || sp1.map !== 'none' || sp1.tg !== 'false' || sp2.h < 40 || sp2.tg !== 'true' || sp3 === 'none' || !sp4.show || !sp4.low || !sp4.inside || sp5)
  problems.push(`작은 휴대폰 화면이 맞지 않음 (${JSON.stringify({ sp1, sp2, sp3, sp4, sp5 })})`);

// 64) 태블릿 세로(768×1024): 제목줄·도구줄이 한 줄, 미션·힌트 단추
await page.setViewportSize({ width: 768, height: 1024 });
await ev(() => { closeModal(); openStage(9); closeModal(); scrollTo(0, 0); });
await wait(200);
const tb = await ev(() => { const t = s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top + r.height / 2; };
  return { top: Math.abs(t('#btnBackSelect') - t('#btnSound')) < 4 && Math.abs(t('#btnMission') - t('#btnSound')) < 4, ctrls: new Set([...document.querySelectorAll('.ctrls > *')].filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().top))).size,
    stop: document.querySelector('#btnStop').textContent, map: getComputedStyle(document.querySelector('#mini')).display, h2: Math.round(document.querySelector('.palette h2').getBoundingClientRect().height) }; });
await page.setViewportSize({ width: 1280, height: 900 });
const tb2 = await ev(() => { updateRunButtons(); return document.querySelector('#btnStop').textContent; });
if (!tb.top || tb.ctrls !== 1 || tb.stop !== '⏹ 처음으로' || tb.map === 'none' || tb2 !== '⏹ 카트 처음 자리로') problems.push(`태블릿 화면이 맞지 않음 (${JSON.stringify({ tb, tb2 })})`);
await ev(() => { closeModal(); people.list = []; writeJSON(PEOPLE_KEY, people); switchWho(''); });

// 65) 브라우저 ‘뒤로’: 열린 창 닫기 → 게임 → 스테이지 고르기 → 첫 화면 (앱 밖으로 나가지 않음)
await ev(() => { closeModal(); renderChars(); show('screen-title'); });
await page.click('#btnStart'); await wait(150);
await ev(() => { openStage(2); });
const scr = () => ev(() => ({ s: document.querySelector('.screen.active').id, m: document.querySelector('#modal').classList.contains('show'), u: location.href }));
await ev(() => showModal({ title: '시험 창', html: '' }));
await page.goBack(); await wait(250);
const bk1 = await scr();
await ev(() => { game.speed = 950; program = buildSolution(['forward']); onProgramChanged(); startRun('run'); });
await page.goBack(); await wait(250);
const bk2 = await scr(), bk2s = await ev(() => game.state);
await page.goBack(); await wait(250);
const bk3 = await scr();
if (bk1.s !== 'screen-game' || bk1.m || bk2.s !== 'screen-select' || bk2s !== 'idle' || bk3.s !== 'screen-title' || !bk3.u.startsWith(url.split('?')[0]))
  problems.push(`뒤로 단추가 맞지 않음 (${JSON.stringify({ bk1, bk2, bk2s, bk3 })})`);

// 66) 저장이 안 될 때(저장 공간이 꽉 참 등): 조용히 넘어가지 않고 알림 + 스테이지 화면 안내
const sf = await ev(async () => {
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function () { throw new DOMException('꽉 참', 'QuotaExceededError'); };
  renderSelect(); show('screen-select'); save.sound = !save.sound; persist(); save.sound = !save.sound;
  await new Promise(r => setTimeout(r, 50));
  Storage.prototype.setItem = orig; persist();
  const n = document.querySelector('#storeNote'), r = { note: !!n && !n.hidden, toast: document.querySelector('#toastG').textContent };
  if (n) n.hidden = true; storeBroken = false;
  return r;
});
if (!sf.note || !sf.toast.includes('저장되지 않아요')) problems.push(`저장 실패 알림이 맞지 않음 (${JSON.stringify(sf)})`);

// 67) 화면 전환: 긴 목록 아래에서 들어가도 게임 화면은 맨 위부터, 돌아오면 하던 스테이지 카드로
await page.setViewportSize({ width: 390, height: 844 });
await ev(() => { closeModal(); renderSelect(); show('screen-select'); scrollTo(0, document.body.scrollHeight); });
await wait(150);
await ev(() => { [...document.querySelectorAll('.stage-card')].pop().click(); closeModal(); });
await wait(150);
const sc1 = await ev(() => ({ y: Math.round(scrollY), id: stage.id }));
await page.click('#btnBackSelect'); await wait(200);
const sc2 = await ev(id => { const c = document.querySelector(`.stage-card[data-id="${id}"]`), r = c?.getBoundingClientRect(); return { inView: !!r && r.top >= 0 && r.bottom <= innerHeight, focus: !!c && document.activeElement === c }; }, sc1.id);
if (sc1.y !== 0 || !sc2.inView || !sc2.focus) problems.push(`화면 전환 스크롤이 맞지 않음 (${JSON.stringify({ sc1, sc2 })})`);

// 68) 가장 작은 휴대폰(320×640): 첫 화면이 옆으로 넘치지 않고, 레이서 6마리와 로고가 단추에 가리지 않음
await page.setViewportSize({ width: 320, height: 640 });
await ev(() => { closeModal(); renderChars(); show('screen-title'); });
await wait(150);
const nw = await ev(() => { const cs = [...document.querySelectorAll('#chars .char, .chars .char')], top = document.querySelector('.ys-top')?.getBoundingClientRect(), logo = document.querySelector('.logo-kart, .logo').getBoundingClientRect();
  return { over: document.documentElement.scrollWidth - innerWidth, n: cs.length, inside: cs.every(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }), clear: !top || logo.top >= top.bottom - 2 }; });
if (nw.over > 0 || nw.n !== 6 || !nw.inside || !nw.clear) problems.push(`320px 첫 화면이 맞지 않음 (${JSON.stringify(nw)})`);
await page.setViewportSize({ width: 1280, height: 900 });

// 69) 한 기기를 돌려 쓸 때: ← 처음 화면으로 돌아오면 다음 출발에서 ‘누가 하나요?’를 다시 묻고, 처음 안내는 이름마다 한 번
await ev(() => { closeModal(); people.list = ['가람', '나래']; writeJSON(PEOPLE_KEY, people); switchWho('가람'); whoOK = { name: '가람', t: Date.now() }; renderSelect(); show('screen-select'); });
await page.click('#btnBackTitle'); await wait(100);
await page.click('#btnStart'); await wait(100);
const sh1 = await ev(() => ({ t: document.querySelector('#modal').classList.contains('show') && document.querySelector('#mbox h2').textContent, s: document.querySelector('.screen.active').id }));
await ev(() => { closeModal(); writeJSON(COACH_KEY, 1); switchWho('나래'); save.stars = {}; save.programs = {}; persist(); openStage(1); });
const sh2 = await ev(() => !document.querySelector('#coach').hidden);
await ev(() => { coachDone(); switchWho(''); openStage(1); });
const sh3 = await ev(() => ({ on: !document.querySelector('#coach').hidden, c: readJSON(COACH_KEY) }));
await ev(() => { coachHide(); closeModal(); people.list = []; writeJSON(PEOPLE_KEY, people); switchWho(''); });
if (sh1.t !== '👤 누가 하나요?' || sh1.s !== 'screen-title' || !sh2 || sh3.on || sh3.c?.['나래'] !== 1 || sh3.c?.[''] !== 1)
  problems.push(`기기 돌려 쓰기 확인이 맞지 않음 (${JSON.stringify({ sh1, sh2, sh3 })})`);

// 70) 🔍 보기 설정의 🖥️ 전체 화면 (전자칠판)
await ev(() => { closeModal(); viewSettings(); });
const fs1 = await ev(() => ({ has: !!document.querySelector('#vFull'), en: document.fullscreenEnabled }));
if (fs1.has) { await page.click('#vFull'); await wait(300); }
const fs2 = await ev(() => ({ on: !!document.fullscreenElement, cb: document.querySelector('#vFull')?.checked }));
await ev(() => { if (document.fullscreenElement) document.exitFullscreen(); closeModal(); });
if (fs1.has !== fs1.en || (fs1.has && fs2.on !== fs2.cb)) problems.push(`전체 화면 설정이 맞지 않음 (${JSON.stringify({ fs1, fs2 })})`);

// 71) 예전 저장(내 최소 블록·생각 답이 없던 때)과 망가진 값도 안전하게 불러온다
const old = await ev(() => { writeJSON(saveKey('예전'), { char: 2, stars: { 1: 3, 2: 1 }, programs: { 1: ['forward'] }, speed: 999, sound: 'yes', tries: { 1: { run: -3, fail: 2 } } }); const s = loadSave('예전'); localStorage.removeItem(saveKey('예전'));
  return { char: s.char, stars: s.stars[1], best: JSON.stringify(s.best), notes: JSON.stringify(s.notes), speed: s.speed, sound: s.sound, run: s.tries[1].run, fail: s.tries[1].fail }; });
if (old.char !== 2 || old.stars !== 3 || old.best !== '{}' || old.notes !== '{}' || old.speed !== 580 || old.sound !== true || old.run !== 0 || old.fail !== 2) problems.push(`예전 저장 불러오기가 맞지 않음 (${JSON.stringify(old)})`);

// 72) 실행 중에는 ▶ 실행이 잠겨 두 번 눌러도 두 번 달리지 않는다
const dbl = await ev(() => { closeModal(); openStage(2); closeModal(); program = buildSolution(['forward', 'forward']); onProgramChanged(); game.speed = 950; const r0 = triesOf(save, 2).run;
  document.querySelector('#btnRun').click(); const dis = document.querySelector('#btnRun').disabled; document.querySelector('#btnRun').click(); const st = runCtx.steps; const r1 = triesOf(save, 2).run; stopRun(); return { dis, runs: r1 - r0, st }; });
if (!dbl.dis || dbl.runs !== 1 || dbl.st !== 0) problems.push(`▶ 실행 두 번 누르기가 맞지 않음 (${JSON.stringify(dbl)})`);

// 74) 👀 처음 안내 다시 보기: 이미 본 사람도 미션 칸(휴대폰은 미션 창)에서 다시 볼 수 있다. 🔮 예측 스테이지에는 없다
const ca = await ev(() => { closeModal(); writeJSON(COACH_KEY, 1); openStage(3); closeModal(); const before = !document.querySelector('#coach').hidden;
  document.querySelector('#tab-mission [data-coach]').click(); const on = !document.querySelector('#coach').hidden, t = document.querySelector('#coachTxt').textContent;
  coachDone(); showMission(); const inModal = !!document.querySelector('#mbox [data-coach]'); document.querySelector('#mbox [data-coach]').click();
  const r = { before, on, t, inModal, modalClosed: !document.querySelector('#modal').classList.contains('show'), on2: !document.querySelector('#coach').hidden };
  coachDone(); openStage(15); closeModal(); r.predict = !!document.querySelector('#tab-mission [data-coach]'); return r; });
if (ca.before || !ca.on || !ca.t.startsWith('①') || !ca.inModal || !ca.modalClosed || !ca.on2 || ca.predict) problems.push(`처음 안내 다시 보기가 맞지 않음 (${JSON.stringify(ca)})`);

// 75) 성공 창의 ‘다음 스테이지 ▶’: 아래로 내려 둔 화면이어도 새 스테이지는 맨 위(코스)부터
await page.setViewportSize({ width: 390, height: 844 });
await ev(() => { closeModal(); openStage(2); closeModal(); program = buildSolution(ANSWERS[2].spec); onProgramChanged(); game.speed = 15; startRun('run'); });
for (let i = 0; i < 200 && !(await ev(() => [...document.querySelectorAll('#mbox .mbtn')].some(x => x.textContent.includes('다음 스테이지')))); i++) await wait(25);
await ev(() => scrollTo(0, 600)); await wait(100);
const ns = await ev(() => { const y0 = Math.round(scrollY); const b = [...document.querySelectorAll('#mbox .mbtn')].find(x => x.textContent.includes('다음 스테이지')); b?.click(); closeModal(); return { y0, y: Math.round(scrollY), id: stage.id, has: !!b }; });
await page.setViewportSize({ width: 1280, height: 900 });
if (!ns.has || ns.y0 < 100 || ns.y !== 0 || ns.id === 2) problems.push(`다음 스테이지 스크롤이 맞지 않음 (${JSON.stringify(ns)})`);

// 76) 백업 되살리기: 🏅 내 최소 블록 수도 함께 (더 적은 쪽), 망가진 파일은 기존 기록을 건드리지 않는다
const bb = await ev(() => { closeModal(); const key = saveKey('백업이'); localStorage.removeItem(key);
  const file = JSON.stringify({ app: BACKUP_APP, kind: 'backup', version: 1, people: ['백업이'], saves: { '백업이': { stars: { 3: 3, 11: 2 }, best: { 3: 3, 11: 5 }, programs: {}, tries: {} } } });
  people.list = ['백업이']; writeJSON(PEOPLE_KEY, people); writeJSON(key, { stars: { 11: 1 }, best: { 11: 4 } });
  const n = importBackup(file, true), a = loadSave('백업이');
  const bad = importBackup('{"app":"code-kart-racer","saves":', true), b = loadSave('백업이');
  localStorage.removeItem(key); people.list = []; writeJSON(PEOPLE_KEY, people); switchWho('');
  return { n, b3: a.best[3], b11: a.best[11], s11: a.stars[11], bad, keep: JSON.stringify(b.best) === JSON.stringify(a.best) }; });
if (bb.n !== 1 || bb.b3 !== 3 || bb.b11 !== 4 || bb.s11 !== 2 || bb.bad !== -1 || !bb.keep) problems.push(`백업 되살리기의 최소 블록 기록이 맞지 않음 (${JSON.stringify(bb)})`);

// 77) 띄어쓰기 없는 긴 코스 제목(30자)도 휴대폰(360px)·가로 화면에서 옆으로 넘치지 않는다
for (const [w, h] of [[360, 740], [844, 390]]) {
  await page.setViewportSize({ width: w, height: h });
  const lt = await ev(() => { closeModal(); const keep = customStage; customStage = courseToStage(cleanCourse({ t: '아주아주긴코스제목입니다정말로길어요끝까지가볼까요하나둘셋', l: ['......', '..H...', '......'], b: ['forward', 'jump'] }));
    openStage(customStage.id); closeModal(); const r = { over: document.documentElement.scrollWidth - innerWidth, right: Math.round(document.querySelector('#gTitle').getBoundingClientRect().right) }; customStage = keep; return r; });
  if (lt.over > 0 || lt.right > w) problems.push(`긴 코스 제목이 넘침 (${w}px ${JSON.stringify(lt)})`);
}
await page.setViewportSize({ width: 1280, height: 900 });

// 78) 저장이 막힌 브라우저에서 되살리기·불러오기·이름 넣기: ‘되살렸어요’처럼 성공으로 보이지 않고, 원본을 지우지 말라고 알린다
const sbk = await ev(async () => {
  closeModal(); const orig = Storage.prototype.setItem, out = {};
  const file = JSON.stringify({ app: BACKUP_APP, kind: 'backup', version: 1, people: ['막힘'], saves: { '막힘': { stars: { 1: 3 }, programs: {}, tries: {} } } });
  const look = () => ({ title: document.querySelector('#modal').classList.contains('show') ? document.querySelector('#mbox h2').textContent : '', toast: document.querySelector('#toastG').textContent + document.querySelector('#toast').textContent, inList: people.list.includes('막힘'), stored: localStorage.getItem(saveKey('막힘')) });
  document.querySelector('#toastG').textContent = ''; document.querySelector('#toast').textContent = '';
  Storage.prototype.setItem = function () { throw new DOMException('꽉 참', 'QuotaExceededError'); };
  try {
    importMany([file], importBackup, '되살렸어요'); out.one = look(); closeModal();
    importMany([file, file], importBackup, '되살렸어요'); out.many = look(); closeModal();
    importMany(['"이름","STAGE 1 #1"\n"막힘","3"'], importCSV, '불러와 합쳤어요'); out.csv = look(); closeModal();
  } finally { Storage.prototype.setItem = orig; storeBroken = false; const n = document.querySelector('#storeNote'); if (n) n.hidden = true; }
  importMany([file], importBackup, '되살렸어요'); out.ok = look(); closeModal();
  localStorage.removeItem(saveKey('막힘')); people.list = people.list.filter(x => x !== '막힘'); writeJSON(PEOPLE_KEY, people); switchWho('');
  return out; });
const sbBad = ['one', 'many', 'csv'].filter(k => sbk[k].title !== '⚠️ 기록을 저장하지 못했어요' || sbk[k].toast.includes('되살렸어요') || sbk[k].toast.includes('합쳤어요') || sbk[k].inList || sbk[k].stored);
if (sbBad.length || !sbk.ok.toast.includes('1명의 기록을 되살렸어요') || !sbk.ok.stored) problems.push(`저장이 막혔을 때 되살리기 안내가 맞지 않음 (${JSON.stringify(sbk)})`);

// ---- 2026-12-22 UI·UX 9가지 ----
// 79) 세워 든 휴대폰: 블록을 짤 때 코스 그림은 낮게 위에 붙어 있고 프로그램이 더 많이 보인다. 실행하면 커지고, 실패 창을 닫으면 다시 낮아진다
for (const [w, h, min] of [[390, 844, 5], [390, 700, 3], [360, 640, 2]]) {
  await page.setViewportSize({ width: w, height: h });
  const e1 = await ev(() => { closeModal(); coachDone(); openStage(11); closeModal(); program = buildSolution(ANSWERS[11].spec); onProgramChanged(); scrollTo(0, 0);
    const lim = document.querySelector('.palette').getBoundingClientRect().top;
    const n = [...document.querySelectorAll('#program .phead')].filter(x => { const r = x.getBoundingClientRect(); return r.top >= 0 && r.bottom <= lim; }).length;
    return { n, h: document.querySelector('#game').offsetHeight, over: document.documentElement.scrollWidth - innerWidth }; });
  await ev(() => scrollTo(0, 260)); await wait(80);
  const e2 = await ev(() => { const g = document.querySelector('#game').getBoundingClientRect(); return { top: Math.round(g.top), bottom: Math.round(g.bottom) }; });
  await ev(() => { program = buildSolution(['up', 'forward', 'forward', 'forward']); onProgramChanged(); game.speed = 15; startRun('run'); });
  const runH = await ev(() => document.querySelector('#game').offsetHeight);
  await page.waitForSelector('#modal.show', { timeout: 8000 }); await wait(450);
  const f = await ev(() => { const m = document.querySelector('#mbox'), g = document.querySelector('#game').getBoundingClientRect(), r = m.getBoundingClientRect();
    const o = { h: g.height, cover: Math.round(g.bottom - r.top), lis: [...m.querySelectorAll('.fail-blocks li')].map(x => (x.classList.contains('bad') ? '*' : '') + x.children[0].textContent) };
    [...m.querySelectorAll('.mbtn')].pop().click(); o.after = document.querySelector('#game').offsetHeight; return o; });
  if (e1.n < min || e1.h > 140 || e1.over > 0 || e2.top !== 0 || runH < 195 || f.h < 195 || f.cover > 0 || f.lis.join() !== '2,*3,4' || f.after !== e1.h) problems.push(`휴대폰 편집·실행 화면이 맞지 않음 (${w}x${h} ${JSON.stringify({ e1, e2, runH, f })})`);
}

// 80) 휴대폰: 코스 지도 단추는 코스 그림 위에 있고(펼치기·접기), 보스전에는 없다. 코스 그림 뒤에 가려진 자리에는 블록을 놓지 않는다
await page.setViewportSize({ width: 390, height: 844 });
const mp = await ev(() => { closeModal(); openStage(11); closeModal(); program = buildSolution(ANSWERS[11].spec); onProgramChanged(); const q = s => document.querySelector(s), row = () => q('.mini-row').offsetHeight;
  const o = { a: row(), in: !!q('.stage-wrap #miniTg') }; q('#miniTg').click(); o.b = row(); o.label = q('#miniTg').getAttribute('aria-label'); openStage(6); closeModal(); o.boss = getComputedStyle(q('#miniTg')).display; o.bossRow = row();
  openStage(11); closeModal(); q('#miniTg').click(); o.c = row(); scrollTo(0, 300); drag = { type: 'forward' }; const g = q('#game').getBoundingClientRect(); o.t = dragTarget(150, g.bottom - 10); drag = null; return o; });
if (mp.a || !mp.in || !mp.b || mp.label !== '코스 지도 접기' || mp.boss !== 'none' || mp.bossRow || mp.c || mp.t !== null) problems.push(`휴대폰 코스 지도 단추가 맞지 않음 (${JSON.stringify(mp)})`);

// 81) 레이서 그림은 이름 글자보다 크게 (넓은 화면 40px, 휴대폰 26px)
const cs = [];
for (const w of [1280, 390]) { await page.setViewportSize({ width: w, height: 844 }); cs.push(await ev(() => { show('screen-title'); renderChars(); return getComputedStyle(document.querySelector('.char span')).fontSize; })); }
if (cs.join() !== '40px,26px') problems.push(`레이서 그림 크기가 맞지 않음 (${cs})`);

// 82) 처음 안내 말풍선: 어느 화면에서나 실행·블록 단추를 가리지 않고, 위치와 어긋나는 ‘아래 블록’이라고 하지 않는다
for (const [w, h] of [[1366, 768], [1180, 820], [820, 1180], [390, 844], [390, 700], [360, 640], [844, 390]]) {
  await page.setViewportSize({ width: w, height: h });
  const c = await ev(async () => { closeModal(); save.stars = {}; save.programs = {}; openStage(1); closeModal(); coachShow(1);
    const hit = () => { const a = document.querySelector('#coach').getBoundingClientRect(); return [...document.querySelectorAll('#btnRun,#btnStep,#btnStop,#btnUndo,#btnClear,.mrun .cbtn,.pal-btn')].filter(x => { const r = x.getBoundingClientRect(); return r.width && r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top; }).length + (a.top < 0 || a.bottom > innerHeight || a.left < 0 || a.right > innerWidth ? 100 : 0); };
    const t = document.querySelector('#coachTxt').textContent, one = hit(); insertBlock('forward'); await new Promise(r => setTimeout(r, 400)); const two = hit(); coachDone(); return { t, one, two }; });
  if (c.t.includes('아래') || !c.t.includes('노란 테두리') || c.one || c.two) problems.push(`처음 안내 말풍선이 단추를 가림 (${w}x${h} ${JSON.stringify(c)})`);
}

// 83) 되돌리기·모두 지우기는 44px 이상으로 서로 떨어져 있고, 도구줄은 한 줄 (노트북·태블릿)
for (const [w, h, id] of [[768, 1024, 11], [820, 1180, 8], [1180, 820, 8], [1366, 650, 8], [1366, 768, 11]]) {
  await page.setViewportSize({ width: w, height: h });
  const t = await ev(id => { closeModal(); openStage(id); closeModal(); program = buildSolution(ANSWERS[id].spec); onProgramChanged(); updateRunButtons(); const r = s => document.querySelector(s).getBoundingClientRect(), u = r('#btnUndo'), c = r('#btnClear');
    const tops = new Set([...document.querySelectorAll('.ctrls > *')].filter(x => x.offsetParent).map(x => { const q = x.getBoundingClientRect(); return Math.round((q.top + q.bottom) / 20); }));
    return { u: u.width, c: c.width, gap: Math.round(c.left - u.right), rows: tops.size, over: document.documentElement.scrollWidth - innerWidth }; }, id);
  if (t.u < 44 || t.c < 44 || t.gap < 6 || t.rows !== 1 || t.over > 0) problems.push(`도구 단추가 맞지 않음 (${w}x${h} ${JSON.stringify(t)})`);
}

// 84) 세로가 짧은 노트북(1366×650): 블록 9개 중 6개 이상이 스크롤 없이 보인다
await page.setViewportSize({ width: 1366, height: 650 });
const nb = await ev(() => { openStage(11); closeModal(); program = buildSolution(ANSWERS[11].spec); onProgramChanged(); scrollTo(0, 0); return [...document.querySelectorAll('#program .phead')].filter(x => x.getBoundingClientRect().bottom <= innerHeight).length; });
if (nb < 6) problems.push(`노트북에서 보이는 블록이 적음 (${nb}개)`);

// 85) ⏹ 처음으로: 카트가 출발선에 있으면 흐리게, 실행하면 빨갛게
await page.setViewportSize({ width: 1280, height: 900 });
const cm = await ev(() => { const c = () => ['#btnStop', '#mStop'].map(q => document.querySelector(q).classList.contains('calm')).join(); game.speed = 950; const a = c(); startRun('run'); const b = c(); stopRun(); return [a, b, c()]; });
if (cm.join('/') !== 'true,true/false,false/true,true') problems.push(`처음으로 단추 색이 맞지 않음 (${cm.join('/')})`);

// 86) 스테이지 카드의 ‘남은 별’: 받은 별·내 최소 블록·정답 봄에 따라 (별 0·3개, 정답을 본 별 2개에는 없다)
const td = await ev(() => { const ks = save.stars, kb = save.best, kp = save.peek, by = id => STAGES.find(s => s.id === id);
  save.stars = { 1: 1, 2: 2, 11: 2, 3: 3, 4: 2, 15: 2, 8: 1, 6: 2, 7: 2 }; save.best = { 2: by(2).target, 11: by(11).target + 2 }; save.peek = { 4: true };
  renderSelect(); const g = id => { const e = document.querySelector(`.stage-card[data-id="${id}"] .todo`); return e ? e.textContent.replace('⭐ 남은 별: ', '') : ''; };
  const o = { one: g(1), coin: g(2), block: g(11), full: g(3), peek: g(4), none: g(12), pred: g(15), rand: g(8), boss: g(6), t: [1, 2, 11, 8, 6].map(i => by(i).target) };
  save.stars = ks; save.best = kb; save.peek = kp; renderSelect(); return o; });
if (td.one !== `코인 모두 모으기 · 블록 ${td.t[0]}개 이하` || td.coin !== `블록 ${td.t[1]}개 이하로 코인 모두 모으기` || td.block !== `블록 ${td.t[2]}개 이하로 성공` || td.full || td.peek || td.none
  || td.pred !== '처음 예측에 바로 맞히기' || td.rand !== `3번 연속 성공 · 블록 ${td.t[3]}개 이하` || td.boss !== `하트 2개 이상 · 블록 ${td.t[4]}개 이하`) problems.push(`남은 별 안내가 맞지 않음 (${JSON.stringify(td)})`);

// 87) 모두의 기록: 넓은 화면에서는 표 전체가 보이고, 좁은 화면에서 옆으로 밀어도 이름이 남는다. 다른 창은 넓어지지 않는다
await page.setViewportSize({ width: 1366, height: 768 });
const wd = await ev(() => { closeModal(); people.list = ['1번', '2번']; showBoard(); const w = document.querySelector('.board-wrap'), b = document.querySelector('.stage-link'); const o = { cut: w.scrollWidth - w.clientWidth, bw: b.offsetWidth, bh: b.offsetHeight }; teacherGuide(); o.other = document.querySelector('#mbox').classList.contains('wide'); return o; });
await page.setViewportSize({ width: 390, height: 844 });
const wn = await ev(() => { showBoard(); const w = document.querySelector('.board-wrap'); w.scrollLeft = 300; const n = document.querySelector('.board tbody th').getBoundingClientRect(); const o = { sl: w.scrollLeft, off: Math.round(n.left - w.getBoundingClientRect().left) }; closeModal(); people.list = []; return o; });
if (wd.cut > 0 || wd.bw < 30 || wd.bh < 32 || wd.other || wn.sl < 200 || Math.abs(wn.off) > 2) problems.push(`모두의 기록 표가 맞지 않음 (${JSON.stringify({ wd, wn })})`);
await page.setViewportSize({ width: 1280, height: 900 });

{ // 이번에 더한 점검은 이름이 겹치지 않게 묶어 둔다
// 88) 같은 기기에서 탭을 둘 열어도 별·이름·수업 설정이 서로 지워지지 않는다
{
  const base = url.split('?')[0];
  await ev(() => { closeModal(); show('screen-title'); });
  await page.evaluate(() => localStorage.clear()); await page.goto(base, { waitUntil: 'load' });
  const p2 = await ctx.newPage(); p2.on('pageerror', e => errors.push('둘째 탭: ' + e.message));
  await p2.goto(base, { waitUntil: 'load' });
  await ev(() => { people.list.push('가', '나'); switchWho('가'); save.stars[1] = 3; persist(); classSet.pin = '4321'; saveClass(); });
  await wait(200);
  const seen = await p2.evaluate(() => { const o = { list: people.list.join(), pin: classSet.pin }; people.list.push('다'); switchWho('가'); save.stars[2] = 2; persist(); classSet.inOrder = true; saveClass(); return o; });
  await wait(200);
  const end = await ev(() => { save.stars[11] = 1; persist(); return { list: JSON.parse(localStorage.getItem(PEOPLE_KEY)).list.join(), stars: JSON.stringify(JSON.parse(localStorage.getItem(saveKey('가'))).stars), cls: JSON.parse(localStorage.getItem(CLASS_KEY)) }; });
  if (seen.list !== '가,나' || seen.pin !== '4321' || end.list !== '가,나,다' || end.stars !== '{"1":3,"2":2,"11":1}' || end.cls.pin !== '4321' || !end.cls.inOrder) problems.push(`탭 두 개에서 기록이 서로 지워짐 (${JSON.stringify({ seen, end })})`);
  // 하던 사람의 이름이 다른 탭에서 지워지면: 첫 화면으로 보내고, 하던 것이 ‘이름 없이’ 기록에 섞이지 않는다
  await ev(() => { localStorage.setItem(SAVE_KEY, JSON.stringify({ stars: { 1: 1 }, notes: { 1: '원래 답' } })); openStage(1); closeModal(); insertBlock('forward'); });
  await p2.evaluate(() => removeWho('가')); await wait(300);
  const gone = await ev(() => ({ cur: people.cur, scr: document.querySelector('.screen.active').id, t: document.querySelector('#toastG').textContent, raw: localStorage.getItem(SAVE_KEY) }));
  if (gone.cur || gone.scr !== 'screen-title' || !gone.t.includes('지워졌어요') || gone.raw !== '{"stars":{"1":1},"notes":{"1":"원래 답"}}') problems.push(`지워진 이름의 활동이 다른 기록에 섞임 (${JSON.stringify(gone)})`);
  await p2.close();
}
// 불러오기가 실패해도 전부터 있던 기록은 지우지 않는다 (이름 목록에 없던 기록도)
const imf = await ev(() => { localStorage.setItem(saveKey('숨은'), '{"stars":{"1":3}}'); const w = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === PEOPLE_KEY) throw new Error('full'); return w.call(this, k, v); };
  importMany([JSON.stringify({ app: BACKUP_APP, saves: { 숨은: { stars: { 2: 1 } }, 새이름: { stars: { 1: 1 } } } })], importBackup, '되살렸어요'); Storage.prototype.setItem = w; storeBroken = false; closeModal();
  const o = { hid: !!localStorage.getItem(saveKey('숨은')), neu: !!localStorage.getItem(saveKey('새이름')) }; localStorage.removeItem(saveKey('숨은')); return o; });
if (!imf.hid || imf.neu) problems.push(`불러오기 실패 뒤 정리가 맞지 않음 (${JSON.stringify(imf)})`);

// 89) 이름 없이 한 학생의 내 기록 보내기: 이름을 적어야 만들어지고, 두 학생의 파일이 따로 되살아난다
{
  await ev(() => { classSet.pin = ''; classSet.inOrder = false; saveClass(); people.list = []; switchWho(''); navigator.canShare = undefined; });
  const files = [];
  for (const [n, id] of [['3번', 1], ['4번', 2]]) {
    await ev(id => { save = cleanSave({}); save.stars[id] = 3; persist(); shareMenu(); }, id);
    await page.click('#mbox .mbtn.primary'); // 이름을 안 적으면 만들지 않는다
    if (!await ev(() => document.querySelector('#modal').classList.contains('show') && !!document.querySelector('#shareName'))) { problems.push('이름 없이 내 기록 보내기: 이름을 묻지 않음'); break; }
    await page.fill('#shareName', n);
    const [d] = await Promise.all([page.waitForEvent('download'), page.click('#mbox .mbtn.primary')]);
    files.push(fs.readFileSync(await d.path(), 'utf8'));
  }
  if (files.length === 2) {
    const r = await ev(fs => { closeModal(); save = cleanSave({}); persist(); importMany(fs, importBackup, '되살렸어요'); const o = { list: people.list.join(), a: JSON.stringify(svOf('3번').stars), b: JSON.stringify(svOf('4번').stars) }; closeModal(); return o; }, files);
    if (r.list !== '3번,4번' || r.a !== '{"1":3}' || r.b !== '{"2":3}') problems.push(`이름을 적은 파일이 따로 되살아나지 않음 (${JSON.stringify(r)})`);
  }
}

// 90) 결과 창이 열리기 직전에 ▶를 또 눌러도 결과 창이 사라지지 않는다
const dbl = await ev(async () => { closeModal(); openStage(1); closeModal(); program = buildSolution(ANSWERS[1].spec); onProgramChanged(); game.speed = 15; startRun('run'); while (game.state !== 'done') await new Promise(r => setTimeout(r, 5)); const run = triesOf(save, 1).run; startRun('run'); startRun('step'); await new Promise(r => setTimeout(r, 800)); const o = { extra: triesOf(save, 1).run - run, open: document.querySelector('#modal').classList.contains('show') }; closeModal(); return o; });
if (dbl.extra || !dbl.open) problems.push(`성공 창이 열리기 전에 ▶를 누르면 창이 사라짐 (${JSON.stringify(dbl)})`);

// 91) 실패 창: Esc는 창만 닫는다. 반복이 있는 스테이지에서는 반복 횟수를 살펴보라고, 피하기 블록이 있으면 그 쓰임을 알려 준다
const esc = await ev(async () => { customStage = courseToStage(cleanCourse({ t: '시험', l: ['......', '......', '......'], s: 1 })); openStage(customStage.id); closeModal(); program = buildSolution([['repeat', 2, ['forward']]]); onProgramChanged(); game.speed = 15; startRun('run'); await new Promise(r => setTimeout(r, 700)); return document.querySelector('#mbox .mtext').textContent; });
await page.keyboard.press('Escape');
const esc2 = await ev(() => ({ open: document.querySelector('#modal').classList.contains('show'), st: game.state, dodge: (() => { stage = STAGES.find(s => s.blocks.includes('dodge')); const t = failText('rock'); return t.includes('옆으로 피하기'); })() }));
if (!esc.includes('반복 횟수') || esc2.open || esc2.st !== 'failed' || !esc2.dodge) problems.push(`실패 창이 맞지 않음 (${esc} ${JSON.stringify(esc2)})`);

// 92) 선생님·친구 코스: 목록에 다녀와도 만들던 프로그램이 남고, 사람을 바꾸면 비워진다. 학생이 만든 코스도 사람마다 따로
const cp = await ev(() => { customStage = courseToStage(cleanCourse({ t: '시험', l: ['......', '......', '......'], s: 1 })); openStage(customStage.id); closeModal(); insertBlock('forward'); insertBlock('forward'); show('screen-select'); openStage(customStage.id); closeModal(); const back = countBlocks();
  people.list = ['가', '나']; switchWho('가'); openStage(customStage.id); closeModal(); const other = countBlocks(); ceKid = true; const k1 = ceKey(); switchWho('나'); const k2 = ceKey(); ceKid = false; customStage = null; show('screen-select'); return { back, other, k: k1 !== k2 }; });
if (cp.back !== 2 || cp.other !== 0 || !cp.k) problems.push(`받은 코스의 프로그램이 맞지 않음 (${JSON.stringify(cp)})`);

// 예전 버전에서 만들던 학생 코스는 마지막으로 하던 사람에게 옮겨져 그대로 남는다
await ev(() => { localStorage.setItem('codeKartRacer.kidCourse', '{"t":"내 코스"}'); });
await page.reload({ waitUntil: 'load' });
const mv = await ev(() => ({ cur: people.cur, v: localStorage.getItem('codeKartRacer.kidCourse@' + people.cur), old: localStorage.getItem('codeKartRacer.kidCourse') }));
if (mv.cur !== '나' || !mv.v || mv.old) problems.push(`예전 학생 코스가 옮겨지지 않음 (${JSON.stringify(mv)})`);

// 93) 선생님 비밀번호: 화면을 옮기면 다시 묻고, 인쇄했던 리포트는 남지 않는다. 이미 있는 이름은 이어서 할지 물어본다
const pr = await ev(async () => { show('screen-title'); settingsOpenUntil = Date.now() + 1e6; document.querySelector('#printSheet').textContent = '가의 리포트'; show('screen-select'); const o = { open: settingsOpenUntil, sheet: document.querySelector('#printSheet').textContent };
  switchWho('가'); const add = n => { addWho(); document.querySelector('#whoName').value = n; document.querySelector('#mbox .mbtn.primary').click(); }, go = () => document.querySelector('#mbox .mbtn.primary').click();
  localStorage.setItem(saveKey('나'), '{"stars":{"1":2}}'); people.list.push('빈이름'); add('나'); o.title = document.querySelector('#mbox h2').textContent; go(); o.cur = people.cur; await new Promise(r => setTimeout(r, 700)); go(); o.after = people.cur; add('빈이름'); o.empty = people.cur; closeModal(); return o; });
if (pr.open || pr.sheet || !pr.title.includes('이미 있는 이름') || pr.cur !== '가' || pr.after !== '나' || pr.empty !== '빈이름') problems.push(`비밀번호·인쇄·이름 확인이 맞지 않음 (${JSON.stringify(pr)})`);

// 94) 엑셀에서 다시 저장한 CSV(CP949)도 한글로 읽고, 범위를 벗어난 별은 버린다
const enc = await ev(() => { const cp949 = new Uint8Array([0xc0, 0xcc, 0xb8, 0xa7]).buffer; return { a: decodeText(cp949), b: decodeText(new TextEncoder().encode('이름').buffer), c: decodeText(new Uint8Array([0xff, 0xfe, 0x74, 0xc7, 0x84, 0xb9]).buffer), s: JSON.stringify(cleanSave({ stars: { 1: 5, 2: 2, 3: -1, 4: 'x' } }).stars) }; });
if (enc.a !== '이름' || enc.b !== '이름' || enc.c !== '이름' || enc.s !== '{"2":2}') problems.push(`CSV 글자나 별 거르기가 맞지 않음 (${JSON.stringify(enc)})`);

// 95) 보스전 2페이즈 다시 도전도 시도로 센다 · 실행 중에는 반복 횟수를 바꿀 수 없다 · 연속 성공 표시가 바로 바뀐다
const p2r = await ev(async () => { openStage(6); closeModal(); program = buildSolution(ANSWERS[6].spec); onProgramChanged(); game.speed = 15; startRun('run'); for (let i = 0; i < 600 && game.state !== 'phase2-ready'; i++) await new Promise(r => setTimeout(r, 20)); await new Promise(r => setTimeout(r, 900)); closeModal(); const a = triesOf(save, 6).run; game.speed = 950; startRun('run'); const b = triesOf(save, 6).run, sel = document.querySelector('#program select').disabled; finishFail('hearts'); await new Promise(r => setTimeout(r, 400)); closeModal(); startRun('run'); const c = triesOf(save, 6).run, ph = world.phase; stopRun(); return { first: b - a, again: c - b, sel, ph }; });
if (p2r.first || p2r.again !== 1 || !p2r.sel || p2r.ph !== 2) problems.push(`2페이즈 시도 기록이 맞지 않음 (${JSON.stringify(p2r)})`);
const stk = await ev(async () => { openStage(8); closeModal(); streak = 0; program = buildSolution(ANSWERS[8].spec); onProgramChanged(); game.speed = 15; startRun('run'); for (let i = 0; i < 400 && game.state !== 'done'; i++) await new Promise(r => setTimeout(r, 10)); const t = document.querySelector('#hud').textContent; await new Promise(r => setTimeout(r, 700)); closeModal(); return t; });
if (!stk.includes('연속 성공 1')) problems.push(`연속 성공 표시가 늦음 (${stk})`);

// 96) 첫 화면에서 연 창도 ‘뒤로’로 창만 닫힌다 (앱에서 나가지 않는다)
await page.goto('about:blank'); await page.goto(url.split('?')[0], { waitUntil: 'load' });
await page.click('#btnView1'); await page.goBack(); await wait(200);
const bk = await ev(() => location.protocol === 'about:' ? 'left' : document.querySelector('#modal').classList.contains('show') ? 'open' : 'ok');
if (bk !== 'ok') problems.push(`첫 화면 창에서 뒤로 단추가 맞지 않음 (${bk})`);

// 97) 학급용 화면·긴 이름의 코스·큰 글씨에서 넘치지 않고, 짧은 화면에서도 출발하기가 보인다
for (const [w, h] of [[1366, 650], [1280, 633], [844, 390]]) {
  await page.setViewportSize({ width: w, height: h });
  const b = await ev(() => { show('screen-title'); scrollTo(0, 0); return Math.round(document.querySelector('#btnStart').getBoundingClientRect().bottom); });
  if (b > h) problems.push(`첫 화면 출발하기가 화면 밖 (${w}x${h} ${b})`);
}
await page.setViewportSize({ width: 320, height: 568 });
const fit = await ev(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); const o = {}; document.body.classList.add('v-big'); teacherGuide(); await wait(500); const m = document.querySelector('#mbox').getBoundingClientRect(); o.box = m.top >= 0 && m.bottom <= innerHeight; closeModal(); document.body.classList.remove('v-big');
  openStage(6); closeModal(); program = buildSolution(ANSWERS[6].spec); onProgramChanged(); await wait(200); o.over = document.documentElement.scrollWidth - innerWidth; o.had = document.querySelector('#palette').classList.contains('more'); openStage(15); closeModal(); await wait(200); o.more = document.querySelector('#palette').classList.contains('more'); return o; });
if (!fit.box || fit.over > 0 || !fit.had || fit.more) problems.push(`휴대폰 창·프로그램 폭이 맞지 않음 (${JSON.stringify(fit)})`);
// 98) 태블릿처럼 미션 칸이 아래에 있는 화면에서는 미션 창이 먼저 뜬다 · 화면 읽기는 스테이지 이름과 미션을 알려 준다
await page.setViewportSize({ width: 1024, height: 600 });
const ms = await ev(() => { closeModal(); save.programs = {}; openStage(6); const b = document.querySelector('#mbox .mbtn.primary').getBoundingClientRect(), m = document.querySelector('#mbox').getBoundingClientRect(); return document.querySelector('#modal').classList.contains('show') && b.bottom <= m.bottom + 1 ? document.querySelector('#mbox h2').textContent : ''; });
await page.setViewportSize({ width: 1280, height: 900 });
const sr = await ev(async () => { closeModal(); openStage(11); await new Promise(r => setTimeout(r, 200)); return document.querySelector('#sr').textContent; });
if (!ms || !sr.includes('미션:') || sr.includes('<')) problems.push(`미션 안내가 맞지 않음 (${JSON.stringify({ ms, sr })})`);

// 99) ?class=reset은 한 번만: 주소에서 지워져 새로고침해도 새로 정한 비밀번호가 남는다
await page.goto(url.split('?')[0] + '?class=reset&mode=x', { waitUntil: 'load' });
const cr = await ev(() => { classSet.pin = '1111'; saveClass(); return location.search; });
await page.reload({ waitUntil: 'load' });
if (cr.includes('class') || !cr.includes('mode=x') || await ev(() => classSet.pin) !== '1111') problems.push(`수업 설정 초기화 주소가 남음 (${cr})`);
await ev(() => { classSet.pin = ''; saveClass(); });

// 100) QR·설치 창: Tab이 창 안에서만 돈다
await page.click('[data-qr]'); await wait(300);
for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
const qt = await ev(() => { const c = document.querySelector('.yq-close'); return { open: !!c, inside: !!c && !document.activeElement.closest('main') && document.activeElement !== document.body }; });
if (!qt.open || !qt.inside) problems.push(`QR 창 밖으로 초점이 나감 (${JSON.stringify(qt)})`);
await page.keyboard.press('Escape');
await page.click('[data-ys-install]'); await wait(300);
for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
if (!await ev(() => { const c = document.querySelector('[data-ysi-close]'); return !!c && !document.activeElement.closest('main') && document.activeElement !== document.body; })) problems.push('설치 창 밖으로 초점이 나감');
await page.keyboard.press('Escape');
// 창의 글을 마우스로 누른 뒤에도 Esc로 닫힌다 · 빈 활동지에는 이름과 별이 없다 · 비밀번호는 Enter로도 정해진다
await page.setViewportSize({ width: 1366, height: 500 });
await ev(() => teacherGuide()); await page.click('#mbox h2'); await page.keyboard.press('PageDown'); await wait(400);
if (await ev(() => document.querySelector('#mbox').scrollTop) < 50) problems.push('창의 글을 누른 뒤 PageDown이 창을 굴리지 않음');
await page.setViewportSize({ width: 1280, height: 900 });
await ev(() => { closeModal(); backupMenu(); }); await page.keyboard.press('Escape');
if (!await ev(() => document.querySelector('#mbox h2').textContent.includes('모두의 기록'))) problems.push('백업 창에서 Esc가 모두의 기록으로 돌아가지 않음');
await ev(() => closeModal());
await page.click('#btnView1'); await page.click('#mbox h2'); await page.keyboard.press('Escape');
const mis = await ev(() => { const o = { open: document.querySelector('#modal').classList.contains('show') }; window.print = () => {}; const c = people.cur; people.cur = '나'; save.stars[1] = 3; printSheet(); const t = document.querySelector('#printSheet').textContent; o.blank = !t.includes('★') && !t.includes('이름: 나'); people.cur = c;
  classSettings(); document.querySelector('#pinNew').value = '2468'; document.querySelector('#pinNew').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); o.pin = classSet.pin; classSet.pin = ''; saveClass(); closeModal(); return o; });
if (mis.open || !mis.blank || mis.pin !== '2468') problems.push(`창·활동지·비밀번호가 맞지 않음 (${JSON.stringify(mis)})`);
// 기록 표에서 위로 초점을 옮겨도 고정된 번호 줄에 가려지지 않는다
await page.setViewportSize({ width: 1366, height: 650 });
await ev(() => { people.list = Array.from({ length: 30 }, (_, i) => `${i + 1}번`); showBoard(); [...document.querySelectorAll('.board tbody button')].pop().focus(); });
let hid = 0;
for (let i = 0; i < 40; i++) { await page.keyboard.press('Shift+Tab'); hid += await ev(() => { const a = document.activeElement, h = document.querySelector('.board thead th').getBoundingClientRect(); return a.closest('tbody') && a.getBoundingClientRect().top < h.bottom - 4 ? 1 : 0; }); }
if (hid) problems.push(`기록 표에서 초점이 번호 줄에 가려짐 (${hid}번)`);
await ev(() => { closeModal(); people.list = []; });

// 101) 게임 파일을 못 받으면 조용히 멈춰 있지 않고 다시 불러오기를 보여 준다
{
  const p3 = await ctx.newPage(); await p3.route('**/game.js*', r => r.abort());
  await p3.goto(url.split('?')[0], { waitUntil: 'load' }).catch(() => {});
  if (!await p3.evaluate(() => { const b = document.querySelector('#loadFail'); return !!b && !b.hidden && b.offsetHeight > 0; })) problems.push('게임 파일을 못 받았을 때 안내가 없음');
  await p3.close();
}

// 102) 모두 지우기: 비밀번호와 ‘지우기’ 글자가 있어야 지워지고, 설정은 남고, 다른 탭도 비워지고, 백업으로 되살아난다
{
  await ev(() => localStorage.clear()); // 앞 점검이 남긴 기록과 섞이지 않게
  await page.goto(url.split('?')[0], { waitUntil: 'load' });
  await ev(() => { people.list = ['가', '나']; switchWho(''); save.stars[1] = 1; persist(); switchWho('나'); save.stars[2] = 2; persist(); switchWho('가'); save.stars[1] = 3; save.notes[1] = '답'; persist();
    writeJSON(KID_COURSE_KEY + '@가', { t: 'x' }); writeJSON(SAVE_KEY + '@옛이름', { stars: { 1: 1 } }); writeJSON(COACH_KEY, { 가: 1 }); writeJSON(COURSE_KEY, { t: '선생님' }); classSet.pin = '1357'; saveClass(); });
  const p4 = await ctx.newPage(); await p4.goto(url.split('?')[0], { waitUntil: 'load' });
  await p4.evaluate(() => { switchWho(''); openStage(1); }); await wait(200);
  await ev(() => { switchWho('가'); show('screen-select'); settingsOpenUntil = Date.now() + 1e6; showBoard(); });
  const press = t => page.click(`#mbox .mbtn:has-text("${t}")`), left = () => ev(() => Object.keys(localStorage).filter(k => /\.v1|kidCourse|coach$|backupAt/.test(k)));
  await press('모두 지우기');
  const w = { pin: await ev(() => !!document.querySelector('#pinIn')) };
  await page.fill('#pinIn', '1357'); await press('확인');
  w.count = await ev(() => document.querySelector('#mbox').textContent.includes('2명의 이름'));
  const [dl] = await Promise.all([page.waitForEvent('download'), press('백업하고 계속')]);
  const bak = await (await import('node:fs')).promises.readFile(await dl.path(), 'utf8');
  w.locked = await ev(() => document.querySelector('#mbox .mbtn.primary').disabled);
  await page.fill('#wipeIn', '지우'); w.locked2 = await ev(() => document.querySelector('#mbox .mbtn.primary').disabled);
  w.kept = (await left()).length >= 5;
  await page.fill('#wipeIn', '지우기'); await press('모두 지우기'); await wait(300);
  Object.assign(w, await ev(() => ({ names: people.list.length, cur: people.cur, stars: Object.keys(save.stars).length, scr: document.querySelector('.screen.active').id, set: JSON.parse(localStorage.getItem(CLASS_KEY)).pin, course: !!localStorage.getItem(COURSE_KEY) })), { left: await left() });
  // 다른 탭: 이름 없이 하던 기록을 도로 써 넣지 않는다
  w.tab = await p4.evaluate(() => { const o = [document.querySelector('.screen.active').id, people.list.length, Object.keys(save.stars).length]; persist(); return o.concat(Object.keys(JSON.parse(localStorage.getItem(SAVE_KEY)).stars).length).join(); });
  await p4.close();
  await ev(t => importMany([t], importBackup, '되살렸어요'), bak);
  w.back = await ev(() => people.list.map(n => `${n}${JSON.stringify(svOf(n).stars)}`).join());
  if (!w.pin || !w.count || !w.locked || !w.locked2 || !w.kept || w.names || w.cur || w.stars || w.left.length || w.scr !== 'screen-title' || w.set !== '1357' || !w.course || w.tab !== 'screen-title,0,0,0' || w.back !== '가{"1":3},나{"2":2}') problems.push(`모두 지우기가 맞지 않음 (${JSON.stringify(w)})`);
  // 저장이 막혔던 탭: 지우면 따라 비우고, 백업에는 다른 탭에서 넣은 이름도 담는다 · 실행하지 않은 프로그램이나 코스만 있어도 단추가 보인다
  await ev(() => { closeModal(); classSet.pin = ''; saveClass(); wipeAll(); people.list = ['가']; switchWho('가'); save.stars[1] = 3; persist(); });
  const p5 = await ctx.newPage(); await p5.goto(url.split('?')[0], { waitUntil: 'load' });
  await p5.evaluate(() => { storeBroken = true; });
  await ev(() => { people.list.push('나'); switchWho('나'); save.stars[2] = 2; persist(); });
  await p5.waitForFunction(() => svOf('나').stars[2] === 2, null, { timeout: 5000 }).catch(() => {}); // 다른 탭의 저장은 몇 ms 늦게 보인다. 끝내 안 오면 아래에서 걸린다
  w.union = await p5.evaluate(() => { wipeMenu(); const b = JSON.parse(buildBackup()); closeModal(); return b.people.join() + JSON.stringify(b.saves['나'].stars); });
  await ev(() => wipeAll()); await wait(300);
  w.broken = await p5.evaluate(() => { persist(); return [document.querySelector('.screen.active').id, people.list.length, storeBroken, Object.keys(JSON.parse(localStorage.getItem(SAVE_KEY)).stars).length].join(); });
  await p5.close();
  w.btn = await ev(() => { const has = () => { showBoard(); const r = document.querySelector('#mbox').textContent.includes('🧹 모두 지우기'); closeModal(); return r; }; wipeAll(); const a = has(); writeJSON(KID_COURSE_KEY + '@', { t: 'x' }); const b = has(); wipeAll(); return [a, b].join(); });
  if (w.union !== '가,나{"2":2}' || w.broken !== 'screen-title,0,false,0' || w.btn !== 'false,true') problems.push(`모두 지우기: 저장이 막혔던 탭·단추가 맞지 않음 (${JSON.stringify(w)})`);
}
}

// 103) 언덕길 첫 화면: 고른 레이서가 카트에 타고, 로고가 설치·QR 단추에 가리거나 화면 밖으로 나가지 않으며, 누르는 곳은 44px 이상 (아주 좁은 화면의 레이서 6마리는 높이만)
{
  await page.goto(url.split('?')[0], { waitUntil: 'load' });
  const hl = await ev(() => { document.documentElement.classList.add('can-install'); return [...document.querySelectorAll('#chars .char')].map((_, i) => { document.querySelectorAll('#chars .char')[i].click(); const u = document.querySelector('#kartRacer').getAttribute('href'); return u === document.querySelector('#chars .char.sel use').getAttribute('href') && !!document.querySelector(u) && u; }); });
  if (new Set(hl).size !== 6 || hl.includes(false)) problems.push(`고른 레이서가 첫 화면 카트에 타지 않음 (${hl})`);
  let bigStart = 0;
  for (const [w, h, big] of [[320, 568], [390, 844], [390, 844, 1], [600, 960], [820, 1180], [844, 390], [1024, 768], [1366, 650], [1366, 768, 1], [1920, 1080],
    [320, 568, 1], [360, 740, 1], [568, 320], [568, 320, 1], [640, 360, 1], [683, 650], [800, 700], [800, 700, 1], [1024, 1366, 1], [2560, 950], [2560, 1440], [2560, 1440, 1]]) {
    await page.setViewportSize({ width: w, height: h });
    const r = await ev(big => { document.body.classList.toggle('v-big', !!big); scrollTo(0, 0); const box = q => document.querySelector(q).getBoundingClientRect(), l = box('.logo'), y = box('.ys-top'), k = box('.hill-kart > svg'), t = box('.t-top');
      const o = { over: document.documentElement.scrollWidth - innerWidth, logo: l.left >= 0 && l.right <= innerWidth && (l.right <= y.left || l.top >= y.bottom - 2), kart: k.left >= 0 && k.right <= t.right && k.top >= l.bottom - 12 && k.bottom <= t.bottom + 2,
        small: [...document.querySelectorAll('#screen-title button, #screen-title select')].filter(e => { const b = e.getBoundingClientRect(); return b.height && (b.height < 43.5 || b.width < (e.matches('.char') ? 34 : 39)); }).map(e => e.id || e.textContent),
        spill: [...document.querySelectorAll('#chars .char')].filter(c => { const b = c.getBoundingClientRect(), n = document.createRange(); n.selectNodeContents(c.lastChild); return [c.querySelector('svg'), n].some(x => { const q = x.getBoundingClientRect(); return q.left < b.left || q.right > b.right; }); }).length };
      const sub = box('.subtitle'), face = box('#kartRacer'); o.sub = !sub.height || sub.bottom <= face.top;
      const sel = document.querySelector('#whoSel'), cs = getComputedStyle(sel), cv = document.createElement('canvas').getContext('2d'); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      o.name = Math.round(sel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 16 - cv.measureText('이름 없이 하기').width); // 화살표 16px
      o.start = Math.round(box('#btnStart').width);
      document.body.classList.remove('v-big'); return o; }, big);
    if (big && w === 2560 && r.start < bigStart) problems.push(`큰 글씨가 전자칠판에서 오히려 작아짐 (${r.start} < ${bigStart})`);
    if (w === 2560 && h === 1440 && !big) bigStart = r.start;
    if (r.over > 0 || !r.logo || !r.kart || r.small.length || r.spill || !r.sub || r.name < 0) problems.push(`첫 화면 배치가 맞지 않음 (${w}x${h}${big ? ' 큰 글씨' : ''} ${JSON.stringify(r)})`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const oh = await ev(() => { document.querySelector('#kartRacer').remove(); try { renderChars(); return document.querySelectorAll('#chars .char').length; } catch (e) { return e.message; } });
  if (oh !== 6) problems.push(`옛 HTML에 새 스크립트가 섞이면 멈춤 (${oh})`);
}

// 104) 스테이지 고르기·게임 화면이 첫 화면과 같은 그림을 쓴다. 글자(칭호·배지)가 카트를 가리지 않고, 그림이 없으면 이모지로 돌아온다
{
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(url.split('?')[0], { waitUntil: 'load' }); await wait(300);
  const g1 = await ev(() => { const n = document.querySelectorAll('symbol[id]').length; return { n, ready: Object.keys(PICS).length, face: CHARS.map((c, i) => { save.char = i; renderChars(); return document.querySelector('.sel-hero .kart-racer').getAttribute('href') === '#r-' + c.p && !!document.getElementById('r-' + c.p); }) }; });
  if (g1.n < 19 || g1.ready !== g1.n || g1.face.includes(false)) problems.push(`게임 그림이 다 준비되지 않음 (${JSON.stringify(g1)})`);
  for (const [w, h, big] of [[320, 568], [320, 568, 1], [390, 844], [390, 844, 1], [844, 390], [820, 1180], [1366, 768], [1366, 768, 1], [1920, 1080], [2560, 1440, 1]]) {
    await page.setViewportSize({ width: w, height: h });
    const r = await ev(big => { document.body.classList.toggle('v-big', !!big); STAGES.forEach(s => save.stars[s.id] = 2); renderRank(); renderSelect(); show('screen-select'); scrollTo(0, 0);
      const box = e => e.getBoundingClientRect(), face = box(document.querySelector('.kart-racer')), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const bs = document.querySelector('.stage-card .boss-pic'), card = bs.closest('.stage-card'), o = { over: document.documentElement.scrollWidth - innerWidth, face: face.width > 12,
        cover: [...document.querySelectorAll('#rankSel > *, #whoNow > *, .sel-hero h2')].filter(e => hit(box(e), face)).length, boss: hit(box(bs), box(card.querySelector('.todo'))) || box(bs).right > box(card).right || hit(box(bs), box(card.querySelector('.ttl'))) };
      document.body.classList.remove('v-big'); return o; }, big);
    if (r.over > 0 || !r.face || r.cover || r.boss) problems.push(`스테이지 고르기 배치가 맞지 않음 (${w}x${h}${big ? ' 큰 글씨' : ''} ${JSON.stringify(r)})`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  const seat = await ev(() => ['screen-title', 'screen-select'].map(s => { show(s); const k = document.querySelector(`#${s} .hill-kart`), b = q => k.querySelector(q).getBoundingClientRect(), kart = b('[href="#kart"]'), face = b('[href^="#r-"]');
    return kart.height > 20 && kart.bottom <= b('ellipse').bottom + 2 && face.bottom > kart.top + kart.height * 0.35 && face.top < kart.top; })); // 레이서가 카트에 앉아 있고 카트는 그림자 위에
  if (seat.includes(false)) problems.push(`레이서가 카트에 앉아 있지 않음 (${seat})`);
  const g2 = await ev(async () => {
    openStage(6); closeModal(); const raw = /🕳|🪨|🍌|🪙|🐲|🚀|🏁/u, out = {};
    out.txt = raw.test(document.querySelector('#tab-mission').textContent); out.li = document.querySelectorAll('#tab-mission .legend .li svg.pic').length === stage.legend.length; out.href = [...document.querySelectorAll('.pic use')].every(u => document.querySelector(u.getAttribute('href')));
    const used = [], d = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { used.push(String(t)); return d.call(this, t, ...a); };
    const paint = async () => { used.length = 0; world.item = '🚀'; frame(performance.now() + 500); drawMini(); await new Promise(r => setTimeout(r, 120)); return used.filter(t => raw.test(t) || CHARS.some(c => c.e === t)).join(''); };
    out.pics = await paint();
    const keep = { ...PICS }; for (const k in PICS) delete PICS[k];
    try { out.emo = await paint(); } catch (e) { out.err = e.message; }
    Object.assign(PICS, keep); CanvasRenderingContext2D.prototype.fillText = d;
    const box = document.createElement('div'); box.innerHTML = '<select><option>🪨 바위</option></select><b>🪨 바위</b>'; picify(box); out.opt = box.querySelector('option').textContent; out.b = box.querySelectorAll('b svg').length;
    showModal({ title: '결과', html: '<div class="stat"><span>🪙 모은 코인</span></div>' }); out.stat = document.querySelectorAll('#mbox .stat svg').length; closeModal();
    openStage(2); closeModal(); out.hud = document.querySelector('#hud').textContent.includes('코인'); out.size = !!document.querySelector('#hud svg').getAttribute('width');
    document.getElementById('t-rock')?.remove(); out.old = tilePic('R'); return out; });
  if (g2.txt || !g2.li || !g2.href || g2.pics || g2.err || !g2.emo.includes('🐲') || g2.opt !== '🪨 바위' || g2.b !== 1 || g2.old !== '🪨' || g2.stat !== 1 || !g2.hud || !g2.size) problems.push(`게임 그림이 맞지 않음 (${JSON.stringify(g2)})`);
}

// 105) 용용 대왕: 어느 화면 크기에서도 뿔부터 턱까지 다 보이고, 위쪽 차선의 물건을 가리지 않는다
{
  await page.goto(url.split('?')[0], { waitUntil: 'load' }); await wait(300);
  for (const [w, h, present] of [[320, 568], [320, 568, 'run'], [360, 640, 'run'], [360, 740, 'run'], [375, 667, 'run'], [390, 844], [390, 844, 'run'], [412, 700, 'run'], [430, 740, 'run'], [600, 960, 'run'], [740, 360, 'run'], [800, 360, 'run'], [844, 390], [915, 412, 'run'], [844, 390, 'run'], [568, 320], [820, 1180], [1366, 650], [1366, 768], [1920, 1080], [1920, 1080, 1], [2560, 1440]]) {
    await page.setViewportSize({ width: w, height: h });
    const r = await ev(async present => { document.body.classList.toggle('present', present === 1); openStage(6); closeModal(); if (present === 'run') courseBig(true);  await new Promise(r => setTimeout(r, 120)); const g = geom(), keep = pic, kr = rr, seen = [], bars = [], sizes = new Set(), hitHud = () => { const p = bossPos(1e6), e = p.size * 0.525; return hudR.right > p.bx - e + 4 && hudR.bottom > p.by - e + 6; }; let hud = false; pic = (c, id, x, y, s) => { if (id.startsWith('t-dragon')) seen.push([y - s / 2, y + s / 2, x + s / 2, s]); return keep(c, id, x, y, s); }; rr = (c, x, y, w, h, r) => { if (h === 34) bars.push([x, y, x + w, y + h, seen.at(-1)]); return kr(c, x, y, w, h, r); };
      try { for (const [ph, item, steps] of [[1, null, 0], [1, '🚀', 12], [2, null, 25], [2, '🚀', 108]]) { Object.assign(world, { phase: ph, item, steps }); updateHud(); measureHud(); hud ||= hitHud(); const p = bossPos(1e6); sizes.add(Math.round(p.size) + '/' + p.side); for (let i = 0; i < 15; i++) { const now = 1e6 + i * 100; drawBoss(g, now, bossPos(now)); } } } finally { pic = keep; rr = kr; world.phase = 1; document.body.classList.remove('present'); courseBig(false); }
      return { n: seen.length, top: Math.round(Math.min(...seen.map(s => s[0]))), low: +((Math.max(...seen.map(s => s[1])) - g.roadTop) / g.laneH).toFixed(2), right: Math.round(W - Math.max(...seen.map(s => s[2]))), size: Math.round(seen[0][3]), h: Math.round(H), bar: bars.filter(b => b[2] > b[4][2] - b[4][3] + 2 && b[0] < b[4][2] && b[3] > b[4][0] + 2 && b[1] < b[4][1]).length, bars: bars.length, hud, sizes: [...sizes] }; }, present);
    if (r.n !== 60 || r.top < 0 || r.low > 0.6 || r.right < 0 || r.size < 24 || r.bar || r.hud || r.sizes.length !== 1) problems.push(`용용 대왕이 잘리거나 길을 가림 (${w}x${h}${present ? ' ' + present : ''} ${JSON.stringify(r)})`);
    if (process.env.SHOW) console.log(w, h, present || '', JSON.stringify(r));
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

// 73) 잘리거나 망가진 코스 주소: 조용히 무시하지 않고 다시 열어 보라고 알려 준다 (첫 화면은 평소대로)
await page.goto(url.split('?')[0] + '?course=eyJ0Ijoi', { waitUntil: 'load' }); await wait(600);
const bc = await ev(() => ({ s: document.querySelector('.screen.active').id, custom: !!customStage, t: document.querySelector('#toastG').textContent }));
if (bc.s !== 'screen-title' || bc.custom || !bc.t.includes('코스 주소')) problems.push(`망가진 코스 주소 안내가 맞지 않음 (${JSON.stringify(bc)})`);

await browser.close();
if (errors.length) problems.push(`화면 오류 ${errors.slice(0, 3).join(' | ')}`);
if (problems.length) { console.error('게임 점검 실패\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('게임 점검 통과: 용용 대왕 크기·같은 그림체·언덕길 첫 화면·탭 두 개·이름 적어 보내기·결과 창 지키기·받은 코스 프로그램·비밀번호 다시 묻기·CSV 글자·2페이즈 시도·첫 화면 뒤로·짧은 화면·게임 파일 안내·휴대폰 편집 화면·지도 단추·레이서 그림·말풍선 자리·도구 단추·처음으로 색·남은 별·기록 표 폭·저장이 막혔을 때 되살리기 안내·긴 코스 제목·백업의 최소 블록 기록·처음 안내 다시 보기·다음 스테이지 맨 위부터·망가진 코스 주소 안내·뒤로 단추·저장 실패 알림·화면 전환 스크롤·320px 첫 화면·기기 돌려 쓰기·전체 화면·예전 저장 호환·▶ 두 번 누르기·내 최소 블록 기록·모두 깬 뒤 수료증·학생 코스 만들기·휴대폰 가로·작은 휴대폰·코스 지도 접기·알림 위치·태블릿 배치·고른 블록 ▲▼✕·흐린 블록 안내·성공 창 다음 목표·처음 안내·선생님 메뉴·휴대폰 첫 화면·이어서 하기·아래 띠 실행 단추·힌트 창·노트북 배치·백업 알림·내 기록 보내기·여러 파일 되살리기·🔮 예측 스테이지·코스 만들기·블록 끌어다 놓기·학습 리포트·보기 설정·실행 블록 따라가기·부딪힌 곳 표시·느리게 다시 보기·만약 센서·3번 연속 실행·단축키·크게 보기·기록 잠금·체험 모드·모든 화면의 알림·오늘 할 스테이지 id 저장·자동 구성표·생각해 보기 답·스테이지 모아 보기·전체 백업·🐞 디버깅 스테이지·시도 기록·힌트 권하기·학생 기록 보기·학생 활동지·이름 한꺼번에 넣기·새 버전 알림·모든 스테이지 정답·보스전 연출·2페이즈 하트·점프 안내·휴대폰 블록 넣기·자동 저장·되돌리기·▲▼ 안팎 옮기기·잠깐 멈춤·설정 기억·휴대폰 제목줄·미션 창·접근성(키보드·화면 읽기)·새 스테이지·정답 표시·정답 숨기기·사람별 기록·활동지·멈춤 때 덜 그리기·기록 파일·이름 확인·선생님 비밀번호·순서대로·오늘 할 스테이지·칭호와 배지');
