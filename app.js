'use strict';
/* =========================================================
   코드 카트 레이서 : 선생님·기록 기능과 화면 연결
   - 선생님 안내, ⚙️ 수업 설정, 사람(이름)·모두의 기록·기록 파일, 활동지 인쇄,
     버튼 연결과 처음 실행. game.js 다음에 불러온다.
   ========================================================= */
/* 선생님 안내 */
// 스테이지 구성표: 스테이지 목록에서 만든다 (스테이지를 늘려도 번호가 저절로 맞는다)
const CONCEPT_NOTE = {seq:'명령을 차례대로 배치', rep:'되풀이되는 패턴을 반복 블록으로 묶기 (블록 수 제한)', if:'실행할 때마다 바뀌는 길 → 조건(만약~이면/아니면)으로 판단', boss:'반복+선택+중첩 조건, 1페이즈 → 2페이즈에서 <b>프로그램 수정(디버깅)</b>'};
function stageTable(){
  const groups = [];
  STAGES.forEach(s => { const g = groups[groups.length - 1]; if(g && g.cc === s.cc) g.list.push(s); else groups.push({cc:s.cc, list:[s]}); });
  return groups.map(({cc, list}) => {
    const a = list[0].no, b = list[list.length - 1].no, boss = cc === 'boss';
    const head = boss ? '보스' : a === b ? a : `${a}~${b}`, name = boss ? '종합' : list[0].concept;
    const items = list.map(s => `${boss ? '' : s.no + ' '}${esc(s.title)}`).join(' · ');
    return `<tr><th>${head}</th><td><b>${name}</b> : ${CONCEPT_NOTE[cc] || ''}<br><span class="howto">${items}</span></td></tr>`;
  }).join('');
}
function teacherGuide(){
  showModal({title:'📘 선생님 안내', html:`<div class="mtext teacher">
    <b>관련 성취기준 (2022 개정 실과, 5~6학년 ‘디지털 사회와 인공지능’)</b>
    <table style="margin:6px 0 12px">
      <tr><th>[6실05-01]</th><td>컴퓨터를 활용한 생활 속 문제해결 사례를 탐색하고 일상생활 속 문제를 해결하기 위한 알고리즘을 다양한 방법으로 표현한다.</td></tr>
      <tr><th>[6실05-02]</th><td>컴퓨터에게 명령하는 방법을 체험하고, 주어진 문제를 해결하는 프로그램을 작성한다.</td></tr>
    </table>
    <b>스테이지 구성</b>
    <table style="margin:6px 0 12px">
      ${stageTable()}
    </table>
    <b>수업 활용 팁</b><br>
    • <b>📝 알고리즘 글로 보기</b> 탭은 블록을 의사코드로 바꿔 보여 줘 ‘알고리즘을 다양한 방법으로 표현’하는 활동에 쓸 수 있어요.<br>
    • <b>🐞 디버깅 스테이지</b>(${STAGES.filter(s => s.debug).map(s => s.no).join('·')})는 처음 열면 <b>틀린 프로그램</b>이 들어 있어요. 실행해 보고 어디가 틀렸는지 찾아 고치는 활동이에요. 💡 힌트 탭에서 처음의 틀린 프로그램을 다시 불러올 수 있어요.<br>
    • 같은 스테이지에서 <b>3번 연속 실패</b>하면 힌트를 보자고 권해요.<br>
    • <b>👣 한 단계씩</b> 실행하면 조건 판단 결과(✔/✘)와 반복 횟수가 블록 위에 표시돼 디버깅 지도에 좋아요.<br>
    • 실패 시 문제가 생긴 블록이 빨갛게 표시돼요. “어디서, 왜 틀렸을까?”를 묻는 발문으로 활용하세요.<br>
    • <b>키보드만으로도</b> 할 수 있어요: Tab으로 옮겨 다니고 Enter로 눌러요. 블록 <b>번호</b>를 누르면 그 아래가 넣을 자리가 돼요. 화면 읽기 프로그램은 카트 위치·바로 앞 칸·코스 지도를 읽어 줘요.<br>
    • 학생이 <b>🔑 정답 보기</b>를 쓰면 그 스테이지의 별은 2개까지만 받고, 기록에 🔑 표시가 남아요.<br>
    • 첫 화면의 <b>👤 누가 할까요?</b>에서 이름(번호)을 고르면 사람마다 기록이 따로 저장돼요. 컴퓨터실처럼 여러 반이 같은 자리를 쓸 때 좋아요. 이름 대신 <b>번호나 별명</b>을 권해요.<br>
    • <b>📋 모두의 기록</b>에서 이 기기에 저장된 사람별 별 수·🔑 표시·실행 횟수를 한눈에 볼 수 있어요. 3번 넘게 실패했는데 아직 못 깬 칸은 빨갛게 보여요. <b>이름을 누르면</b> 그 학생이 스테이지마다 마지막으로 만든 프로그램(알고리즘 글)과 몇 번째에 처음 성공했는지 볼 수 있어요. <b>👥 이름 한꺼번에 넣기</b>로 1번~25번처럼 반 전체를 한 번에 넣을 수 있어요.<br>
    • <b>🖨️ 활동지 인쇄</b>는 스테이지마다 ‘내가 만든 알고리즘 글로 쓰기’와 ‘생각해 보기’ 칸이 있는 종이를 만들어요. 오늘 할 스테이지를 정해 두면 그 스테이지만 실리고, 학생이 만든 프로그램을 채워서 인쇄할 수도 있어요.<br>
    • 스테이지를 깨면 나오는 <b>🗣️ 생각해 보기</b> 칸에 학생이 답을 적을 수 있어요. 학생 기록 보기·기록 파일·채워서 인쇄하는 활동지에 함께 나와요.<br>
    • 📋 모두의 기록에서 <b>스테이지 번호</b>를 누르면 그 스테이지의 모두의 프로그램을 블록 수와 함께 나란히 보여 줘요(가장 짧은 프로그램에 🏅). 서로의 풀이를 비교·발표하는 활동에 좋아요.<br>
    • 기록은 이 컴퓨터의 브라우저에만 저장되며 어디에도 보내지 않아요. 컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에는 📋 모두의 기록의 <b>🗄️ 백업·되살리기</b>로 만든 프로그램까지 파일로 저장해 두세요.<br>
    • <b>인터넷</b>: 그 기기에서 <b>한 번 인터넷으로 열어 두면</b> 그다음부터는 인터넷 없이도 실행돼요. 수업 전에 학생 기기마다 한 번씩 열어 두세요.
    • <b>⚙️ 수업 설정</b>에서 정답 보기 숨기기, 스테이지 순서대로 열기, 오늘 할 스테이지 고르기를 할 수 있어요. <b>선생님 비밀번호</b>를 정해 두면 학생이 설정을 바꿀 수 없고, 📋 모두의 기록(이름·프로그램·답)도 비밀번호를 넣어야 열려요.<br>
    • <b>🎪 행사·체험 부스</b>처럼 여러 사람이 한 기기를 쓸 때는 주소 끝에 <b>?mode=demo</b>를 붙여 열어요. 이름 추가·모두의 기록이 숨겨지고 아무것도 저장하지 않아서, 새로고침하면 다음 사람이 처음부터 해요.<br>
    • 게임 화면 단축키: <b>Space</b> 실행·잠깐 멈춤, <b>S</b> 한 단계씩, <b>Esc</b> 카트 처음 자리로. 화면을 띄워 시연할 때는 <b>📺 크게 보기</b>로 코스와 프로그램을 크게 보여 줄 수 있어요.<br>
    • 실패하면 부딪힌 곳이 ❌로 표시되고, <b>🔁 느리게 다시 보기</b>로 실패 직전부터 한 단계씩 다시 볼 수 있어요. 만약 블록을 실행할 때는 카트가 앞 칸을 비추며 판단 결과(✔/✘)를 보여 줘요.<br>
    • 별을 모으면 <b>칭호</b>(새내기 → 루키 → 프로 → 에이스 → 마스터 → 전설)가 오르고, 순차·반복·선택·보스 스테이지를 모두 깨면 <b>배지</b>를 받아요.
  </div>`, buttons:[{text:'⚙️ 수업 설정', fn:openSettings}, {text:'🖨️ 활동지 인쇄', fn:printChoice}, ...(DEMO ? [] : [{text:'📋 모두의 기록', fn:openBoard}]), {text:'닫기', primary:true}]});
}

/* ---------- ⚙️ 수업 설정 (선생님 비밀번호가 있으면 먼저 물어본다) ---------- */
let settingsOpenUntil = 0;
/* 선생님 비밀번호 확인: 맞히면 10분 동안 다시 묻지 않는다 (수업 설정, 기록 보기 모두) */
function askPin(then, why){
  if(!classSet.pin || Date.now() < settingsOpenUntil) return then();
  showModal({title:'🔑 선생님 비밀번호', html:`<div class="mtext">${why} 선생님 비밀번호(숫자 4자리)를 넣어 주세요.</div>
    <input id="pinIn" class="who-input pin-input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="선생님 비밀번호">`,
    buttons:[{text:'취소'}, {text:'확인', primary:true, fn:() => {
      if($('#pinIn').value === classSet.pin){ settingsOpenUntil = Date.now() + 10*60*1000; then(); }
      else { SFX.empty(); askPin(then, why); toast('🔑 비밀번호가 달라요. 다시 넣어 주세요'); }
    }}]});
  const inp = $('#pinIn'); inp.focus();
  inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('#mbox .mbtn.primary').click(); } };
}
const openSettings = () => askPin(classSettings, '수업 설정을 바꾸려면');
// 모두의 기록에는 이름·만든 프로그램·생각해 보기 답이 있어서, 비밀번호를 정해 두면 기록을 열 때도 묻는다
const openBoard = () => askPin(showBoard, '모두의 기록(이름·프로그램·답)을 보려면');
function classSettings(){
  const nm = n => n === STAGES.length ? '보스전' : 'STAGE ' + n;
  const opts = sel => STAGES.map(s => `<option value="${s.no}"${s.no === sel ? ' selected' : ''}>${nm(s.no)}</option>`).join('');
  const r = classSet.range || [1, STAGES.length];
  showModal({title:'⚙️ 수업 설정', html:`<div class="mtext teacher">
    <div class="set-row"><button type="button" class="tg" id="tgAnswer"></button></div>
    <div class="howto">켜 두면 학생 화면에 🔑 정답 보기 버튼이 나오지 않아요.</div>
    <div class="set-row"><button type="button" class="tg" id="tgOrder"></button></div>
    <div class="howto">켜 두면 앞 스테이지를 깨야(별 1개 이상) 다음 스테이지가 열려요.</div>
    <div class="set-row"><b>📅 오늘 할 스테이지</b>
      <select id="rgFrom" aria-label="오늘 할 스테이지 처음">${opts(r[0])}</select> ~
      <select id="rgTo" aria-label="오늘 할 스테이지 끝">${opts(r[1])}</select>
      <button type="button" class="tg" id="rgAll">모두 보이기</button></div>
    <div class="howto">고른 범위의 스테이지만 스테이지 선택 화면에 보여요. 기록은 그대로 남아요.</div>
    <div class="set-row"><b>🔑 선생님 비밀번호</b>
      <input id="pinNew" class="pin-input" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="새 선생님 비밀번호 (숫자 4자리)" placeholder="0000">
      <button type="button" class="tg" id="pinSave">${classSet.pin ? '바꾸기' : '정하기'}</button>
      ${classSet.pin ? '<button type="button" class="tg" id="pinDel">없애기</button>' : ''}</div>
    <div class="howto" id="pinState">${classSet.pin ? '비밀번호가 정해져 있어요. 수업 설정과 📋 모두의 기록을 열 때 물어봐요.' : '비밀번호가 없으면 누구나 수업 설정을 바꾸고 📋 모두의 기록(이름·프로그램·답)을 볼 수 있어요.'}</div>
    <div class="howto" style="margin-top:10px">📎 주소로 나눠 줄 때: 게임 주소 끝에 <b>?answer=off</b>(정답 숨기기), <b>?order=on</b>(순서대로), <b>?stages=1-4</b>(오늘 할 스테이지)를 붙이면 그 주소로 연 기기에 바로 적용돼요. 여러 개는 <b>&amp;</b>로 이어요. 예: …/Code-Cart/?answer=off&amp;stages=1-4</div>
  </div>`, buttons:[{text:'닫기', primary:true}]});
  const tA = $('#tgAnswer'), tO = $('#tgOrder');
  const label = () => {
    tA.textContent = `🙈 정답 보기 숨기기: ${classSet.hideAnswer ? '켜짐' : '꺼짐'}`; tA.setAttribute('aria-pressed', String(classSet.hideAnswer));
    tO.textContent = `🔢 순서대로 열기: ${classSet.inOrder ? '켜짐' : '꺼짐'}`; tO.setAttribute('aria-pressed', String(classSet.inOrder));
  };
  label();
  const after = msg => { saveClass(); label(); SFX.click(); renderHints(); renderSelect(); announce(msg); };
  tA.onclick = () => { classSet.hideAnswer = !classSet.hideAnswer; after(classSet.hideAnswer ? '정답 보기를 숨겼어요' : '정답 보기를 다시 보여 줘요'); };
  tO.onclick = () => { classSet.inOrder = !classSet.inOrder; after(classSet.inOrder ? '순서대로 열기를 켰어요' : '순서대로 열기를 껐어요'); };
  const range = () => {
    let a = +$('#rgFrom').value, b = +$('#rgTo').value;
    if(a > b){ [a, b] = [b, a]; $('#rgFrom').value = a; $('#rgTo').value = b; }
    classSet.range = a === 1 && b === STAGES.length ? null : [a, b];
    after(`오늘 할 스테이지: ${nm(a)}부터 ${nm(b)}까지`);
  };
  $('#rgFrom').onchange = range; $('#rgTo').onchange = range;
  $('#rgAll').onclick = () => { $('#rgFrom').value = 1; $('#rgTo').value = STAGES.length; range(); };
  $('#pinSave').onclick = () => {
    const v = $('#pinNew').value;
    if(!/^\d{4}$/.test(v)){ SFX.empty(); toast('숫자 4자리로 정해 주세요'); return; }
    classSet.pin = v; settingsOpenUntil = Date.now() + 10*60*1000; saveClass(); SFX.click(); toast('🔑 선생님 비밀번호를 정했어요'); classSettings();
  };
  const del = $('#pinDel');
  if(del) del.onclick = () => { classSet.pin = ''; saveClass(); SFX.click(); toast('비밀번호를 없앴어요'); classSettings(); };
}

/* ---------- 사람(이름) 고르기 ---------- */
function renderWho(){
  const sel = $('#whoSel'); sel.innerHTML = '';
  sel.add(new Option('이름 없이 하기', ''));
  people.list.forEach(n => sel.add(new Option(n, n)));
  sel.value = people.cur;
  $('#whoNow').textContent = people.cur ? `👤 ${people.cur}의 기록` : '👤 이름 없이 하는 중';
  renderRank();
}
function renderRank(){
  const n = totalStars(save), r = rankOf(n);
  const html = `<span>${r[1]} <b>${r[2]}</b> · ⭐ ${n} / ${STAGES.length * 3}</span>` +
    BADGES.map(([cc, name]) => { const on = badgeOn(save, cc); return `<span class="bdg ${cc}${on ? ' on' : ''}">${on ? '🎖️ ' : ''}${name}<span class="sr-only">${on ? ' 배지 받음' : ' 배지 아직'}</span></span>`; }).join('');
  $('#rankTitle').innerHTML = html; $('#rankSel').innerHTML = html;
}
function switchWho(name){
  people.cur = name; writeJSON(PEOPLE_KEY, people);
  save = loadSave(name); soundOn = save.sound; game.speed = save.speed; $('#speed').value = String(save.speed); soundLabel();
  renderWho(); renderChars();
}
function addWho(){
  showModal({title:'➕ 이름 추가', html:`<div class="mtext">이름이나 번호를 적어요. (예: 3번, 하늘)<div class="howto">이 컴퓨터에만 저장되고 어디에도 보내지 않아요.</div></div>
    <input id="whoName" class="who-input" maxlength="16" autocomplete="off" aria-label="이름이나 번호">`,
    buttons:[{text:'취소'}, {text:'추가', primary:true, fn:() => {
      const n = ($('#whoName').value || '').trim().replace(/\s+/g, ' ');
      if(!n){ toast('이름을 적어 주세요'); return; }
      if(!people.list.includes(n)){
        if(people.list.length >= 80){ toast('이름은 80개까지 넣을 수 있어요'); return; }
        people.list.push(n);
      }
      switchWho(n); whoOK = {name:n, t:Date.now()}; toast(`👤 ${esc(n)}, 반가워요!`); announce(`${n}(으)로 바꿨어요`);
    }}]});
  const inp = $('#whoName'); inp.focus();
  inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('#mbox .mbtn.primary').click(); } };
}
function removeWho(name){
  try{ localStorage.removeItem(saveKey(name)); }catch(e){}
  people.list = people.list.filter(n => n !== name);
  if(people.cur === name) switchWho(''); else { writeJSON(PEOPLE_KEY, people); renderWho(); }
}

/* ---------- 모두의 기록 ---------- */
const svOf = key => key === people.cur ? save : loadSave(key);
const runsOf = sv => Object.values(sv.tries).reduce((n, t) => n + t.run, 0);
const struggling = (sv, s) => !sv.stars[s.id] && (sv.tries[s.id] || {}).fail >= 3; // 3번 넘게 실패했는데 아직 못 깬 스테이지
function boardRows(){
  return [['', '이름 없이']].concat(people.list.map(n => [n, n]))
    .map(([key, label]) => ({key, label, sv: svOf(key)}))
    .filter(r => r.key || Object.keys(r.sv.stars).length || Object.keys(r.sv.peek).length || runsOf(r.sv) || Object.keys(r.sv.notes).length);
}
function showBoard(){
  const list = boardRows();
  const rows = list.map(({key, label, sv}) => {
    const cells = STAGES.map(s => {
      const t = sv.tries[s.id], hard = struggling(sv, s);
      const tip = t && t.run ? ` title="실행 ${t.run}번 · 실패 ${t.fail}번${t.first ? ' · ' + t.first + '번째에 처음 성공' : ''}"` : '';
      return `<td${hard ? ' class="hard"' : ''}${tip}>${sv.stars[s.id] || '·'}${sv.peek[s.id] ? '<span aria-hidden="true">🔑</span><span class="sr-only"> 정답 봄</span>' : ''}${hard ? `<span class="sr-only"> ${t.fail}번 실패</span>` : ''}</td>`;
    }).join('');
    const del = key ? `<button type="button" class="mini-del" data-del="${esc(key)}" aria-label="${esc(label)} 이름과 기록 지우기">🗑️</button>` : '';
    return `<tr${key === people.cur ? ' class="me"' : ''}><th scope="row"><button type="button" class="who-link" data-who="${esc(key)}">${esc(label)}<span class="sr-only"> 기록과 프로그램 보기</span></button></th>${cells}<td><b>${totalStars(sv)}</b></td><td>${runsOf(sv)}</td><td>${del}</td></tr>`;
  }).join('');
  const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : '·';
  const foot = list.length > 1 ? `<tfoot><tr><th scope="row">평균</th>${STAGES.map(s => `<td>${avg(list.map(r => r.sv.stars[s.id] || 0))}</td>`).join('')}<td>${avg(list.map(r => totalStars(r.sv)))}</td><td>${avg(list.map(r => runsOf(r.sv)))}</td><td></td></tr></tfoot>` : '';
  const head = STAGES.map(s => `<th scope="col" class="cc ${s.cc}" title="${esc(stageName(s) + ' · ' + s.title)}"><button type="button" class="stage-link" data-stage="${s.id}"><span aria-hidden="true">${s.boss ? '👑' : s.no}</span><span class="sr-only">${esc(stageName(s) + ' ' + s.title)} 모아 보기</span></button></th>`).join('');
  showModal({title:'📋 모두의 기록', html: (rows ? `<div class="mtext">이 기기에 저장된 사람별 <b>별 수</b>예요. 칸 색은 <b>순차·반복·선택·보스</b>, 🔑 = 정답을 본 스테이지, <span class="hard-key">빨간 칸</span> = 3번 넘게 실패했는데 아직 못 깬 스테이지, 노란 줄 = 지금 하는 사람. <b>이름을 누르면</b> 그 사람의 프로그램과 시도 횟수를, <b>스테이지 번호를 누르면</b> 그 스테이지의 모두의 프로그램을 나란히 볼 수 있어요.</div>
    <div class="board-wrap" tabindex="0" role="region" aria-label="모두의 기록 표"><table class="board">
      <thead><tr><th scope="col">이름</th>${head}<th scope="col">합계</th><th scope="col">실행</th><th scope="col"><span class="sr-only">지우기</span></th></tr></thead>
      <tbody>${rows}</tbody>${foot}</table></div>`
    : '<div class="mtext">아직 기록이 없어요. <b>👥 이름 한꺼번에 넣기</b>로 반 학생 번호를 넣거나, 첫 화면의 <b>👤 누가 할까요?</b>에서 이름을 추가하고 시작해 보세요.</div>') +
    '<div class="howto">💾 <b>파일로 저장</b>하면 엑셀로 열 수 있어요. 다른 컴퓨터에서 저장한 파일을 <b>📂 불러오면</b> 이 기기의 기록과 합쳐져요(별·횟수는 더 많은 쪽으로).</div>',
    buttons:[{text:'👥 이름 한꺼번에 넣기', fn:bulkNames}, {text:'💾 파일로 저장', fn:exportCSV}, {text:'📂 파일에서 불러오기', fn:pickCSV}, {text:'🗄️ 백업·되살리기', fn:backupMenu}, {text:'닫기', primary:true}]});
  $('#mbox').querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { SFX.click(); showStageAll(+b.dataset.stage); });
  $('#mbox').querySelectorAll('[data-who]').forEach(b => b.onclick = () => { SFX.click(); showStudent(b.dataset.who); });
  $('#mbox').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const name = b.dataset.del;
    showModal({title:'이름 지우기', html:`<div class="mtext"><b>${esc(name)}</b>의 이름과 별 기록·저장된 프로그램을 모두 지울까요?</div>`,
      buttons:[{text:'취소'}, {text:'지우기', primary:true, fn:() => { removeWho(name); showBoard(); }}]});
  });
}
/* 한 사람의 기록: 스테이지마다 별·시도 횟수·마지막으로 만든 프로그램(알고리즘 글) */
function showStudent(key){
  const sv = svOf(key), label = key || '이름 없이';
  const items = STAGES.map(s => {
    const t = sv.tries[s.id] || {run:0, fail:0, first:0}, n = sv.stars[s.id] || 0, prog = programHTML(sv, s);
    const tries = t.run ? `실행 ${t.run}번 · 실패 ${t.fail}번${t.first ? ` · <b>${t.first}번째</b>에 처음 성공` : ' · 아직 성공 못 함'}` : '아직 실행 안 함';
    return `<div class="stu-stage${struggling(sv, s) ? ' hard' : ''}"><div class="stu-head"><b>${stageName(s)}</b> ${esc(s.title)}
      <span class="stu-star" aria-label="별 ${n}개">${'★'.repeat(n)}${'☆'.repeat(3 - n)}</span>${sv.peek[s.id] ? ' 🔑<span class="sr-only">정답 봄</span>' : ''}</div>
      <div class="howto">${tries}</div>
      ${prog ? `<div class="pseudo stu-prog">${prog}</div>` : '<div class="howto">저장된 프로그램이 없어요.</div>'}
      ${sv.notes[s.id] ? `<div class="stu-note">🗣️ ${esc(sv.notes[s.id])}</div>` : ''}</div>`;
  }).join('');
  showModal({title:`👤 ${esc(label)}의 기록`, html:`<div class="mtext">⭐ ${totalStars(sv)} / ${STAGES.length * 3} · 전체 실행 ${runsOf(sv)}번. 프로그램은 스테이지마다 <b>마지막으로 만든 모습</b>이에요.</div>
    <div class="stu-list" tabindex="0" role="region" aria-label="${esc(label)}의 스테이지별 기록">${items}</div>`,
    buttons:[{text:'← 모두의 기록', fn:showBoard}, {text:'🖨️ 이 학생 활동지', fn:() => printSheet({key, filled:true})}, {text:'닫기', primary:true}]});
}
/* 한 스테이지 모아 보기: 모든 사람의 프로그램·블록 수·시도 횟수를 나란히 (가장 적은 블록으로 깬 프로그램에 🏅) */
function showStageAll(id){
  const s = STAGES.find(x => x.id === id);
  const list = boardRows().map(r => {
    const spec = r.sv.programs[id], ok = validSpec(spec, s) && spec.length;
    return {...r, prog: programHTML(r.sv, s), blocks: ok ? countBlocks(buildSolution(spec)) : 0, stars: r.sv.stars[id] || 0, t: r.sv.tries[id], note: r.sv.notes[id]};
  }).filter(r => r.prog || r.stars || r.t || r.note);
  const won = list.filter(r => r.stars && r.blocks), best = won.length ? Math.min(...won.map(r => r.blocks)) : 0;
  list.sort((a, b) => (b.stars - a.stars) || ((a.blocks || 99) - (b.blocks || 99)));
  const items = list.map(r => `<div class="stu-stage${struggling(r.sv, s) ? ' hard' : ''}"><div class="stu-head"><b>${esc(r.label)}</b>
      <span class="stu-star" aria-label="별 ${r.stars}개">${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}</span>${r.sv.peek[id] ? ' 🔑<span class="sr-only">정답 봄</span>' : ''}
      ${r.blocks ? ` · 블록 ${r.blocks}개` : ''}${r.stars && r.blocks === best ? ' <span class="best">🏅 가장 짧은 프로그램</span>' : ''}</div>
      <div class="howto">${r.t && r.t.run ? `실행 ${r.t.run}번 · 실패 ${r.t.fail}번${r.t.first ? ` · ${r.t.first}번째에 처음 성공` : ''}` : '아직 실행 안 함'}</div>
      ${r.prog ? `<div class="pseudo stu-prog">${r.prog}</div>` : ''}${r.note ? `<div class="stu-note">🗣️ ${esc(r.note)}</div>` : ''}</div>`).join('');
  const opts = STAGES.map(x => `<option value="${x.id}"${x.id === id ? ' selected' : ''}>${esc(stageName(x) + ' · ' + x.title)}</option>`).join('');
  showModal({title:`🧩 ${esc(stageName(s))} 모아 보기`, html:`<div class="set-row"><select id="stageAllSel" aria-label="모아 볼 스테이지">${opts}</select></div>
    <div class="mtext">${esc(s.title)} · 블록 ${s.target}개 이하가 별 조건이에요. 별이 많고 블록이 적은 순서로 보여요.</div>
    ${items ? `<div class="stu-list" tabindex="0" role="region" aria-label="${esc(stageName(s))}의 모두의 프로그램">${items}</div>` : '<div class="mtext">아직 이 스테이지를 해 본 사람이 없어요.</div>'}`,
    buttons:[{text:'← 모두의 기록', fn:showBoard}, {text:'닫기', primary:true}]});
  $('#stageAllSel').onchange = e => { SFX.click(); showStageAll(+e.target.value); $('#stageAllSel').focus(); };
}
/* 이름 한꺼번에 넣기: 한 줄에 한 명, 또는 1번~N번 */
const cleanName = n => (n || '').trim().replace(/\s+/g, ' ');
function bulkNames(){
  showModal({title:'👥 이름 한꺼번에 넣기', html:`<div class="mtext">한 줄에 한 명씩 적어요. 엑셀에서 이름 칸을 복사해 붙여 넣어도 돼요.
      <div class="howto">이름 대신 번호나 별명을 권해요. 16자까지, 모두 80명까지 넣을 수 있어요. 이미 있는 이름은 그대로 둬요.</div></div>
    <div class="set-row"><label for="bulkN"><b>🔢 번호로 채우기</b></label> 1번부터
      <input id="bulkN" class="pin-input" type="number" min="1" max="80" value="25" aria-label="몇 번까지"> 번까지
      <button type="button" class="tg" id="bulkFill">채우기</button></div>
    <textarea id="bulkText" class="who-input bulk-text" rows="8" aria-label="이름 목록 (한 줄에 한 명)" placeholder="1번&#10;2번&#10;하늘"></textarea>`,
    buttons:[{text:'취소', fn:showBoard, esc:true}, {text:'넣기', primary:true, fn:() => {
      const names = [...new Set($('#bulkText').value.split(/[\r\n\t,]+/).map(cleanName).filter(n => n && n.length <= 16))];
      const fresh = names.filter(n => !people.list.includes(n)), room = 80 - people.list.length, added = fresh.slice(0, Math.max(0, room));
      people.list.push(...added); writeJSON(PEOPLE_KEY, people); renderWho(); showBoard();
      const skip = names.length - added.length;
      toast(added.length ? `👥 ${added.length}명을 넣었어요` : '새로 넣을 이름이 없어요');
      announce(`${added.length}명을 넣었어요${skip ? `. ${skip}명은 이미 있거나 80명이 넘어서 넣지 않았어요` : ''}`);
    }}]});
  $('#bulkFill').onclick = () => {
    const n = Math.min(80, Math.max(1, Math.floor(+$('#bulkN').value) || 0));
    $('#bulkText').value = Array.from({length:n}, (_, i) => `${i + 1}번`).join('\n'); SFX.click();
  };
  $('#bulkText').focus();
}

/* ---------- 기록 파일 (CSV: 엑셀에서 열림, 다시 불러와 합칠 수 있음) ---------- */
const csvCell = v => { let t = String(v); if(/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
function buildCSV(){
  // 시도 칸: '실행/실패/처음 성공한 실행 번째' (예: 5/3/4). 머리글 끝의 #번호:t 로 다시 불러올 때 알아본다
  const head = ['이름', ...STAGES.map(s => `${stageName(s)} ${s.title} #${s.id}`), '합계', '정답 본 스테이지', '전체 실행',
    ...STAGES.map(s => `${stageName(s)} 시도(실행/실패/처음 성공) #${s.id}:t`), ...STAGES.map(s => `${stageName(s)} 생각해 보기 #${s.id}:n`)];
  const lines = boardRows().map(({label, sv}) => [label, ...STAGES.map(s => (sv.stars[s.id] || 0) + (sv.peek[s.id] ? '🔑' : '')), totalStars(sv),
    STAGES.filter(s => sv.peek[s.id]).map(stageName).join(' '), runsOf(sv),
    ...STAGES.map(s => { const t = sv.tries[s.id]; return t && t.run ? `${t.run}/${t.fail}/${t.first}` : ''; }), ...STAGES.map(s => sv.notes[s.id] || '')]);
  return '﻿' + [head, ...lines].map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
function exportCSV(){
  download(`codecart-records-${today()}.csv`, buildCSV(), 'text/csv;charset=utf-8');
  toast('💾 기록 파일(codecart-records…csv)을 저장했어요');
}
function parseCSV(text){
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for(let i = 0; i < text.length; i++){
    const c = text[i];
    if(q){ if(c === '"'){ if(text[i + 1] === '"'){ cell += '"'; i++; } else q = false; } else cell += c; }
    else if(c === '"') q = true;
    else if(c === ','){ row.push(cell); cell = ''; }
    else if(c === '\n' || c === '\r'){ if(c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if(cell || row.length){ row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
function importCSV(text){
  const rows = parseCSV(text), head = rows.shift() || [];
  const known = id => STAGES.some(s => s.id === id);
  const cols = head.map(h => { const m = /#(\d+)\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  const tcols = head.map(h => { const m = /#(\d+):t\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  const ncols = head.map(h => { const m = /#(\d+):n\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  if(!cols.some(Boolean)){ showModal({title:'📂 불러오기', html:'<div class="mtext">코드 카트 레이서 기록 파일이 아니에요. 💾 파일로 저장한 파일을 골라 주세요.</div>'}); return 0; }
  let count = 0;
  rows.forEach(r => {
    let name = (r[0] || '').replace(/^'/, '').trim().replace(/\s+/g, ' ');
    if(name === '이름 없이') name = '';
    if(name.length > 16) return;
    if(name && !people.list.includes(name)){ if(people.list.length >= 80) return; people.list.push(name); }
    const sv = name === people.cur ? save : loadSave(name);
    cols.forEach((id, i) => {
      if(!id) return;
      const v = (r[i] || '').trim(), m = /^(\d)/.exec(v);
      if(m && +m[1] >= 1 && +m[1] <= 3) sv.stars[id] = Math.max(sv.stars[id] || 0, +m[1]);
      if(v.includes('🔑')) sv.peek[id] = true;
    });
    tcols.forEach((id, i) => {
      const m = id && /^(\d+)\/(\d+)\/(\d+)$/.exec((r[i] || '').trim());
      if(!m) return;
      const t = sv.tries[id] || (sv.tries[id] = {run:0, fail:0, first:0});
      t.run = Math.max(t.run, +m[1]); t.fail = Math.max(t.fail, +m[2]);
      if(+m[3] && (!t.first || +m[3] < t.first)) t.first = +m[3];
    });
    ncols.forEach((id, i) => { // 생각해 보기 답: 이 기기에 없을 때만 가져온다
      const v = id && (r[i] || '').replace(/^'/, '').trim();
      if(v && !sv.notes[id]) sv.notes[id] = v.slice(0, NOTE_MAX);
    });
    writeJSON(saveKey(name), sv); count++;
  });
  writeJSON(PEOPLE_KEY, people); renderWho();
  return count;
}
function pickCSV(){
  pickFile('.csv,text/csv', t => { const n = importCSV(t); if(n){ showBoard(); toast(`📂 ${n}명의 기록을 불러와 합쳤어요`); } });
}

/* ---------- 전체 백업·되살리기 (만든 프로그램·생각해 보기 답까지, JSON 파일) ---------- */
const BACKUP_APP = 'code-kart-racer';
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function download(name, text, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; // 한글 파일 이름은 일부 브라우저에서 'download'로 바뀌어 영문으로 짓는다
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function backupMenu(){
  showModal({title:'🗄️ 백업·되살리기', html:`<div class="mtext">이 기기에 저장된 <b>모든 사람의 별·만든 프로그램·시도 횟수·생각해 보기 답</b>을 파일 하나로 저장해요.
    <div class="howto">컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에 백업해 두세요. 되살리면 이 기기의 기록과 합쳐져요(별·횟수는 더 많은 쪽, 프로그램·답은 이 기기에 없는 것만). 수업 설정과 선생님 비밀번호는 담지 않아요.</div></div>`,
    buttons:[{text:'← 모두의 기록', fn:showBoard}, {text:'📂 백업 되살리기', fn:pickBackup}, {text:'💾 백업 파일 만들기', primary:true, fn:exportBackup}]});
}
function buildBackup(){
  const saves = {};
  ['', ...people.list].forEach(n => { saves[n] = svOf(n); });
  return JSON.stringify({app:BACKUP_APP, kind:'backup', version:1, saved:new Date().toISOString(), people:people.list, saves});
}
function exportBackup(){
  download(`codecart-backup-${today()}.json`, buildBackup(), 'application/json');
  toast('💾 백업 파일을 저장했어요');
}
function importBackup(text){
  let d = null;
  try{ d = JSON.parse(text); }catch(e){}
  if(!isObj(d) || d.app !== BACKUP_APP || !isObj(d.saves)){
    showModal({title:'📂 백업 되살리기', html:'<div class="mtext">코드 카트 레이서 백업 파일이 아니에요. 💾 백업 파일 만들기로 저장한 파일(.json)을 골라 주세요.</div>', buttons:[{text:'← 백업·되살리기', fn:backupMenu}, {text:'닫기', primary:true}]});
    return 0;
  }
  let count = 0;
  for(const [rawName, raw] of Object.entries(d.saves)){
    const name = cleanName(rawName);
    if(name.length > 16 || (name && !people.list.includes(name) && people.list.length >= 80)) continue;
    if(name && !people.list.includes(name)) people.list.push(name);
    const sv = svOf(name), inc = cleanSave(raw), fresh = !Object.keys(sv.stars).length && !Object.keys(sv.programs).length && !runsOf(sv);
    for(const s of STAGES){
      const id = s.id, st = inc.stars[id];
      if(Number.isInteger(st) && st >= 1 && st <= 3) sv.stars[id] = Math.max(sv.stars[id] || 0, st);
      if(inc.peek[id] === true) sv.peek[id] = true;
      if(!sv.programs[id] && validSpec(inc.programs[id], s)) sv.programs[id] = inc.programs[id];
      const it = inc.tries[id];
      if(it && it.run){
        const t = sv.tries[id] || (sv.tries[id] = {run:0, fail:0, first:0});
        t.run = Math.max(t.run, it.run); t.fail = Math.max(t.fail, it.fail);
        if(it.first && (!t.first || it.first < t.first)) t.first = it.first;
      }
      if(!sv.notes[id] && inc.notes[id]) sv.notes[id] = inc.notes[id];
    }
    if(fresh){ sv.char = inc.char; sv.sound = inc.sound; sv.speed = inc.speed; }
    writeJSON(saveKey(name), sv); count++;
  }
  writeJSON(PEOPLE_KEY, people);
  if(people.list.includes(people.cur) || !people.cur) switchWho(people.cur); else renderWho();
  return count;
}
function pickFile(accept, then){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept; inp.hidden = true;
  inp.onchange = () => { const f = inp.files && inp.files[0]; inp.remove(); if(f) f.text().then(then); };
  document.body.appendChild(inp); inp.click();
}
function pickBackup(){
  pickFile('.json,application/json', t => { const n = importBackup(t); if(n){ showBoard(); toast(`📂 ${n}명의 기록을 되살렸어요`); } });
}

/* ---------- 활동지 인쇄 ----------
   - 오늘 할 스테이지(범위)만 싣는다.
   - filled: 그 사람이 만든 프로그램을 알고리즘 글로 채워 넣는다 (key: 누구의 기록인지, 없으면 지금 사람) */
function printSheet(opts = {}){
  const key = opts.key !== undefined ? opts.key : people.cur, sv = svOf(key), filled = !!opts.filled;
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h.replace(/<br\s*\/?>/g, ' '); return d.textContent; };
  $('#printSheet').innerHTML = `<h1>🏎️ 코드 카트 레이서 활동지</h1>
    <div class="ps-name">이름: <span>${key ? esc(key) : ''}</span></div>
    <p>${filled ? '내가 만든 알고리즘을 읽어 보고, 생각해 보기 질문에 답해요.' : '스테이지를 깰 때마다 ① 내가 만든 알고리즘을 글로 쓰고 ② 생각해 보기 질문에 답해요.'}</p>` +
    visibleStages().map(s => {
      const n = sv.stars[s.id] || 0, prog = filled ? programHTML(sv, s) : '';
      return `<section class="ps-stage"><h2>${stageName(s)} · ${s.boss ? '종합' : s.concept} · ${esc(s.title)}</h2>
        <p>${esc(plain(s.mission))}</p>
        ${prog ? `<div class="ps-box ps-prog"><b>내가 만든 알고리즘</b>${prog}</div>` : '<div class="ps-box"><b>내가 만든 알고리즘</b> (블록을 차례대로 글로 써 보세요)</div>'}
        <p><b>🗣️ 생각해 보기</b> ${esc(plain(s.reflect))}</p>${filled && sv.notes[s.id] ? `<div class="ps-note">${esc(sv.notes[s.id])}</div>` : '<div class="ps-line"></div><div class="ps-line"></div>'}
        <div class="ps-stars">받은 별: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}</div></section>`;
    }).join('');
  window.print();
}
function printChoice(){
  const range = classSet.range ? `오늘 할 스테이지(${visibleStages().map(stageName).filter((_, i, a) => i === 0 || i === a.length - 1).join('~')})만` : '모든 스테이지가';
  showModal({title:'🖨️ 활동지 인쇄', html:`<div class="mtext">${range} 실려요.<div class="howto">‘빈 활동지’는 학생이 직접 알고리즘을 써 넣고, ‘내 프로그램 채워서’는 ${people.cur ? '<b>' + esc(people.cur) + '</b>' : '지금 기록'}이 만든 프로그램과 생각해 보기 답을 넣어 줘요. 다른 학생 것은 📋 모두의 기록에서 이름을 눌러 인쇄해요.</div></div>`,
    buttons:[{text:'📝 빈 활동지', fn:() => printSheet()}, {text:'📄 내 프로그램 채워서', fn:() => printSheet({filled:true})}, {text:'닫기', primary:true}]});
}

/* =========================================================
   이벤트 연결
   ========================================================= */
/* 출발할 때 이름 확인: 앞 시간 학생 이름으로 이어서 하지 않도록 (같은 이름은 30분 동안 다시 묻지 않음) */
let whoOK = {name:null, t:0};
const goSelect = () => { renderSelect(); show('screen-select'); };
$('#btnStart').onclick = () => {
  ac(); SFX.click();
  if(people.cur && (whoOK.name !== people.cur || Date.now() - whoOK.t > 30*60*1000)){
    showModal({title:'👤 누가 하나요?', html:`<div class="mtext"><b>${esc(people.cur)}</b> 맞나요?<div class="howto">다른 사람이면 ‘다른 사람이에요’를 누르고, 첫 화면에서 내 이름을 고르거나 ➕ 이름 추가를 눌러요.</div></div>`,
      buttons:[{text:'다른 사람이에요', fn:() => { $('#whoSel').focus(); toast('👤 내 이름을 골라 주세요'); }},
               {text:'네, 맞아요 ▶', primary:true, fn:() => { whoOK = {name:people.cur, t:Date.now()}; goSelect(); }}]});
    return;
  }
  goSelect();
};
$('#btnBackTitle').onclick = () => { renderChars(); show('screen-title'); };
$('#btnTeacher1').onclick = teacherGuide;
$('#btnTeacher2').onclick = teacherGuide;
$('#btnResetSave').onclick = () => showModal({title:'기록 지우기', html:`<div class="mtext">${people.cur ? '<b>' + esc(people.cur) + '</b>의' : '지금'} 모든 스테이지의 <b>별 기록</b>과 <b>저장된 프로그램</b>을 지울까요?</div>`,
  buttons:[{text:'취소'}, {text:'지우기', primary:true, fn:() => { save.stars = {}; save.programs = {}; save.peek = {}; save.tries = {}; save.notes = {}; persist(); renderSelect(); }}]});
$('#btnBoard').onclick = () => { SFX.click(); openBoard(); };
$('#whoSel').onchange = e => { SFX.click(); switchWho(e.target.value); whoOK = {name:people.cur, t:Date.now()}; announce(e.target.value ? `${e.target.value}(으)로 바꿨어요` : '이름 없이 하기로 바꿨어요'); };
$('#btnAddWho').onclick = () => { SFX.click(); addWho(); };
$('#btnBackSelect').onclick = () => { cancelPending(); game.state = 'idle'; renderSelect(); show('screen-select'); };
const soundLabel = () => { $('#btnSound').innerHTML = soundOn ? '🔊<span class="snd-txt"> 소리 켬</span>' : '🔇<span class="snd-txt"> 소리 끔</span>'; $('#btnSound').setAttribute('aria-label', soundOn ? '소리 켬 (누르면 끄기)' : '소리 끔 (누르면 켜기)'); };
$('#btnSound').onclick = () => { soundOn = !soundOn; save.sound = soundOn; persist(); soundLabel(); };
$('#btnRun').onclick = () => startRun('run');
$('#btnTriple').onclick = () => { if(game.state === 'running' || game.state === 'ending') return; game.auto = 3; startRun('run'); };
$('#btnPresent').onclick = () => {
  const on = document.body.classList.toggle('present');
  $('#btnPresent').setAttribute('aria-pressed', String(on)); SFX.click();
  requestAnimationFrame(resize); announce(on ? '크게 보기를 켰어요' : '크게 보기를 껐어요');
};
/* 게임 화면 단축키 (선생님 시연용): Space 실행·잠깐 멈춤, S 한 단계씩, Esc 카트 처음 자리로.
   글자를 쓰는 칸이나 단추에 초점이 있으면 그 칸·단추가 먼저다 */
document.addEventListener('keydown', e => {
  if(e.ctrlKey || e.metaKey || e.altKey || !$('#screen-game').classList.contains('active') || $('#modal').classList.contains('show')) return;
  const a = document.activeElement, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName), onBtn = a.tagName === 'BUTTON';
  if(typing) return;
  if(e.key === ' ' && !onBtn){ e.preventDefault(); startRun(game.state === 'running' && game.mode === 'run' ? 'step' : 'run'); }
  else if(e.key.toLowerCase() === 's' && !e.repeat){ e.preventDefault(); startRun('step'); }
  else if(e.key === 'Escape' && ['running', 'ending', 'failed', 'done', 'phase2-ready'].includes(game.state)){ e.preventDefault(); stopRun(); }
});
$('#btnStep').onclick = () => startRun('step');
$('#btnStop').onclick = () => { SFX.click(); stopRun(); };
$('#btnClear').onclick = () => {
  if(!editable() || !program.length) return;
  showModal({title:'모두 지우기', html:'<div class="mtext">프로그램의 블록을 모두 지울까요?</div>',
    buttons:[{text:'취소'}, {text:'모두 지우기', primary:true, fn:() => { snapshot(); program = []; cursor = {key:'root', index:0}; onProgramChanged(); }}]});
};
$('#speed').onchange = e => { game.speed = save.speed = +e.target.value; persist(); };
$('#btnUndo').onclick = undo;
$('#btnMission').onclick = () => { SFX.click(); showMission(); };
document.addEventListener('keydown', e => {
  if((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && $('#screen-game').classList.contains('active')
     && !$('#modal').classList.contains('show') && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)){ e.preventDefault(); undo(); }
});
$('#program').addEventListener('click', e => { if(e.target.id === 'program' && editable()){ cursor = {key:'root', index:program.length}; renderProgram(); } });
function selectTab(name){
  document.querySelectorAll('.tab').forEach(x => { x.classList.toggle('on', x.dataset.tab === name); x.setAttribute('aria-selected', x.dataset.tab === name ? 'true' : 'false'); });
  document.querySelectorAll('.tabpane').forEach(p => p.classList.toggle('on', p.id === 'tab-' + name));
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => selectTab(t.dataset.tab));
window.addEventListener('resize', resize);

/* 오프라인 지원과 새 버전 알림
   - 서비스 워커는 인터넷이 되면 늘 새 파일을 받으므로, 교실에서 며칠씩 켜 둔 화면만 옛 버전으로 남는다.
   - 처음 열 때 게임 파일들의 지문을 기억해 두고, 30분마다·화면으로 돌아올 때 다시 받아 비교해 바뀌었으면 알려 준다. */
const APP_FILES = ['./index.html', './stages.js', './game.js', './app.js'];
let appPrint = null, lastCheck = 0;
const fingerprint = () => Promise.all(APP_FILES.map(u => fetch(u, {cache:'no-store'}).then(r => r.ok ? r.text() : Promise.reject(r.status))))
  .then(ts => { let h = 5381; const t = ts.join('\u0000'); for(let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0; return h; });
function showUpdate(){
  const b = $('#updBar');
  if(!b.hidden) return;
  b.hidden = false;
  $('#updGo').onclick = () => location.reload();
  $('#updX').onclick = () => { b.hidden = true; };
  announce('새 버전이 있어요. 아래 단추를 누르면 새로고침돼요');
}
function checkUpdate(force){
  if(!force && Date.now() - lastCheck < 5*60*1000) return Promise.resolve();
  lastCheck = Date.now();
  return fingerprint().then(h => { if(appPrint === null) appPrint = h; else if(h !== appPrint) showUpdate(); }).catch(() => {});
}
if(/^https?:$/.test(location.protocol)){
  window.addEventListener('load', () => {
    if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
    checkUpdate(true);
  });
  setInterval(() => checkUpdate(true), 30*60*1000);
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') checkUpdate(false); });
}

// 지난번 소리·속도 설정
game.speed = save.speed; $('#speed').value = String(save.speed); soundLabel();
if(DEMO){ // 🎪 체험 모드: 이름·기록 단추를 숨긴다
  ['.who', '#btnBoard', '#btnResetSave'].forEach(sel => { $(sel).hidden = true; $(sel).style.display = 'none'; });
  $('#demoNote').hidden = false;
}
renderChars(); renderWho();
requestAnimationFrame(frame);
