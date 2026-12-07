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

// 1) 정답 예시: 1~4는 한 번, 바뀌는 길(5)·보스전(6)은 여러 번
for (const [id, times] of [[1, 1], [2, 1], [3, 1], [4, 1], [5, 10], [6, 4]]) {
  for (let i = 0; i < times; i++) {
    const s = await play(id);
    if (s.state !== 'done') { problems.push(`스테이지 ${id} 정답이 통과하지 못함 (${s.state}): ${await modalTitle()}`); break; }
  }
}
for (const id of [1, 2, 3, 4]) {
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
await ev(() => { openStage(1); scrollTo(0, 0); });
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

await browser.close();
if (errors.length) problems.push(`화면 오류 ${errors.slice(0, 3).join(' | ')}`);
if (problems.length) { console.error('게임 점검 실패\n- ' + problems.join('\n- ')); process.exit(1); }
console.log('게임 점검 통과: 모든 스테이지 정답·보스전 연출·2페이즈 하트·점프 안내·휴대폰 블록 넣기');
