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
    • <b>🔮 예측 스테이지</b>(${STAGES.filter(s => s.predict).map(s => s.no).join('·')})는 완성된 프로그램을 <b>읽고</b> 카트가 멈출 칸을 고른 뒤 실행해 확인하는 ‘코드 읽기’ 활동이에요. 블록은 바꿀 수 없고, 처음 예측에 맞히면 별 3개예요.<br>
    • 같은 스테이지에서 <b>3번 연속 실패</b>하면 힌트를 보자고 권해요.<br>
    • <b>👣 한 단계씩</b> 실행하면 조건 판단 결과(✔/✘)와 반복 횟수가 블록 위에 표시돼 디버깅 지도에 좋아요.<br>
    • 실패 시 문제가 생긴 블록이 빨갛게 표시돼요. “어디서, 왜 틀렸을까?”를 묻는 발문으로 활용하세요.<br>
    • 블록은 누르거나 <b>끌어다 놓을</b> 수 있어요. 태블릿은 블록을 <b>꾹 누른 뒤</b> 끌어요. 프로그램 안의 블록도 끌어서 옮길 수 있어요.<br>
    • <b>키보드만으로도</b> 할 수 있어요: Tab으로 옮겨 다니고 Enter로 눌러요. 블록 <b>번호</b>를 누르면 그 아래가 넣을 자리가 돼요. 화면 읽기 프로그램은 카트 위치·바로 앞 칸·코스 지도를 읽어 줘요.<br>
    • 학생이 <b>🔑 정답 보기</b>를 쓰면 그 스테이지의 별은 2개까지만 받고, 기록에 🔑 표시가 남아요.<br>
    • 첫 화면의 <b>👤 누가 할까요?</b>에서 이름(번호)을 고르면 사람마다 기록이 따로 저장돼요. 컴퓨터실처럼 여러 반이 같은 자리를 쓸 때 좋아요. 이름 대신 <b>번호나 별명</b>을 권해요.<br>
    • 선생님 기능(⚙️ 수업 설정·📋 모두의 기록·🛠️ 코스 만들기·🖨️ 활동지 인쇄·🧹 기록 지우기)은 첫 화면과 스테이지 목록의 <b>📘 선생님 메뉴</b>에 모여 있어요. 학생 화면에는 <b>▶ 이어서 하기</b>(아직 별이 없는 다음 스테이지)와 📤 내 기록 보내기만 보여요. 비밀번호를 정해 두면 🧹 기록 지우기도 비밀번호를 물어요.<br>
    • <b>⚙️ 수업 설정</b>에서 <b>🛠️ 학생 코스 만들기</b>를 켜면 학생도 코스를 그려 링크로 친구에게 도전장을 보낼 수 있어요(빨리 끝낸 학생 활동). 링크를 연 친구의 목록 맨 앞에 ‘친구 코스’가 생겨요.<br>
    • 모든 스테이지를 깬 학생은 스테이지 목록에서 <b>🎓 수료증</b>을 인쇄할 수 있고, 별 3개가 아닌 스테이지는 ‘⭐ 별 더 받기’로 이어서 도전해요. 스테이지마다 <b>🏅 내 최소 블록 수</b>가 기록돼요.<br>
    • 휴대폰을 <b>가로</b>로 돌리면 왼쪽에 코스, 오른쪽에 프로그램이 함께 보여요. 휴대폰에서 코스 지도는 접혀 있고 🗺️ 단추로 펼쳐요.<br>
    • STAGE 1을 처음 여는 학생에게는 ‘① 블록 넣기 → ② ▶ 실행 → ③ 결과 보기’ 안내가 한 번 나와요. 별을 다 못 받으면 성공 창에 <b>다음 목표</b>(예: 블록 2개 더 줄이기)와 <b>⭐ 별 더 받기 도전</b> 단추가 나와요.<br>
    • <b>📋 모두의 기록</b>에서 이 기기에 저장된 사람별 별 수·🔑 표시·실행 횟수를 한눈에 볼 수 있어요. 3번 이상 실패했는데 아직 못 깬 칸은 빨갛게 보여요. <b>이름을 누르면</b> 그 학생이 스테이지마다 마지막으로 만든 프로그램(알고리즘 글)과 몇 번째에 처음 성공했는지 볼 수 있어요. <b>👥 이름 한꺼번에 넣기</b>로 1번~25번처럼 반 전체를 한 번에 넣을 수 있어요.<br>
    • <b>🖨️ 활동지 인쇄</b>는 스테이지마다 ‘내가 만든 알고리즘 글로 쓰기’와 ‘생각해 보기’ 칸이 있는 종이를 만들어요. 오늘 할 스테이지를 정해 두면 그 스테이지만 실리고, 학생이 만든 프로그램을 채워서 인쇄할 수도 있어요.<br>
    • 스테이지를 깨면 나오는 <b>🗣️ 생각해 보기</b> 칸에 학생이 답을 적을 수 있어요. 학생 기록 보기·기록 파일·채워서 인쇄하는 활동지에 함께 나와요.<br>
    • 📋 모두의 기록에서 <b>스테이지 번호</b>를 누르면 그 스테이지의 모두의 프로그램을 블록 수와 함께 나란히 보여 줘요(가장 짧은 프로그램에 🏅). 서로의 풀이를 비교·발표하는 활동에 좋아요.<br>
    • 기록은 이 컴퓨터의 브라우저에만 저장되며 어디에도 보내지 않아요. 컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에는 📋 모두의 기록의 <b>🗄️ 백업·되살리기</b>로 만든 프로그램까지 파일로 저장해 두세요. 7일 넘게 백업하지 않으면 모두의 기록에서 알려 줘요.<br>
    • 학년이나 반이 바뀌면 📋 모두의 기록의 <b>🧹 모두 지우기</b>로 이 기기의 이름과 기록을 한꺼번에 지울 수 있어요. 먼저 백업할지 묻고, <b>지우기</b>라고 적어야 지워져요. 수업 설정과 비밀번호는 남아요.<br>
    • 학생마다 다른 기기(태블릿)를 쓰면, 학생이 스테이지 목록의 <b>📤 내 기록 보내기</b>로 파일을 만들어 선생님께 보내요. 선생님은 🗄️ 백업·되살리기에서 받은 파일을 <b>여러 개 한꺼번에</b> 골라 모두의 기록에 모을 수 있어요.<br>
    • 📋 모두의 기록에서 이름을 누르고 <b>📄 학습 리포트</b>를 누르면 별·칭호, 구조별 정리, 스테이지별 시도 횟수, 만든 프로그램, 생각해 보기 답을 담은 A4 리포트를 인쇄할 수 있어요.<br>
    • <b>🛠️ 코스 만들기</b>로 구덩이·바위·코인을 칸마다 그려 우리 반만의 코스를 만들고, <b>링크</b>로 나눠 줄 수 있어요. 링크를 연 학생의 스테이지 목록 맨 앞에 ‘선생님 코스’가 생겨요(별·기록은 남지 않아요).<br>
    • 글자가 잘 안 보이는 학생은 첫 화면의 <b>🔍 보기 설정</b>에서 큰 글씨·또렷하게(고대비)를 켤 수 있어요.<br>
    • 한 기기를 여럿이 돌려 쓸 때: 학생이 <b>← 처음 화면</b>으로 돌아가면 다음 <b>출발하기</b>에서 ‘누가 하나요?’를 다시 물어요. 처음 안내(3단계)는 이름마다 한 번씩 나와요.<br>
    • <b>인터넷</b>: 그 기기에서 <b>한 번 인터넷으로 열어 두면</b> 그다음부터는 인터넷 없이도 실행돼요. 수업 전에 학생 기기마다 한 번씩 열어 두세요.
    • <b>⚙️ 수업 설정</b>에서 정답 보기 숨기기, 스테이지 순서대로 열기, 오늘 할 스테이지 고르기를 할 수 있어요. <b>선생님 비밀번호</b>를 정해 두면 학생이 설정을 바꿀 수 없고, 📋 모두의 기록(이름·프로그램·답)도 비밀번호를 넣어야 열려요. 한 번 넣으면 <b>같은 화면에 있는 동안 10분까지</b> 다시 묻지 않고, 화면을 옮기거나 사람을 바꾸면 다시 물어요.<br>
    • <b>🎪 행사·체험 부스</b>처럼 여러 사람이 한 기기를 쓸 때는 주소 끝에 <b>?mode=demo</b>를 붙여 열어요. 이름 추가·모두의 기록이 숨겨지고 아무것도 저장하지 않아서, 새로고침하면 다음 사람이 처음부터 해요.<br>
    • 게임 화면 단축키: <b>Space</b> 실행·잠깐 멈춤, <b>S</b> 한 단계씩, <b>Esc</b> 카트 처음 자리로. 화면을 띄워 시연할 때는 <b>📺 크게 보기</b>로 코스와 프로그램을 크게 보여 줄 수 있어요. 전자칠판에서는 <b>🔍 보기 설정 → 🖥️ 전체 화면</b>으로 주소창 없이 꽉 차게 띄울 수 있어요.<br>
    • 실패하면 부딪힌 곳이 ❌로 표시되고, <b>🔁 느리게 다시 보기</b>로 실패 직전부터 한 단계씩 다시 볼 수 있어요. 만약 블록을 실행할 때는 카트가 앞 칸을 비추며 판단 결과(✔/✘)를 보여 줘요.<br>
    • 별을 모으면 <b>칭호</b>(새내기 → 루키 → 프로 → 에이스 → 마스터 → 전설)가 오르고, 순차·반복·선택·보스 스테이지를 모두 깨면 <b>배지</b>를 받아요.
  </div>`, buttons:[{text:'← 선생님 메뉴', fn:teacherMenu}, {text:'닫기', primary:true}]});
}

/* ---------- 📘 선생님 메뉴: 학생 화면에서 선생님 기능을 따로 모은다 ---------- */
function teacherMenu(){
  SFX.click();
  const items = [
    ['set', '⚙️ 수업 설정', '정답 숨기기·순서대로·오늘 할 스테이지·비밀번호', openSettings],
    ...(DEMO ? [] : [['board', '📋 모두의 기록', '사람별 별·프로그램·생각, 백업·되살리기', openBoard]]),
    ['course', '🛠️ 코스 만들기', '우리 반 코스를 그려 링크로 나눠요', openCourseEditor],
    ['print', '🖨️ 활동지 인쇄', '알고리즘 글로 쓰기·생각해 보기 종이', printChoice],
    ...(DEMO ? [] : [['reset', '🧹 기록 지우기', (people.cur ? esc(people.cur) + '의' : '지금') + ' 별·프로그램 기록을 지워요', resetSave]]),
    ['guide', '📖 선생님 안내', '성취기준·스테이지 구성·수업 활용 팁', teacherGuide]];
  showModal({title:'📘 선생님 메뉴', html:`<div class="tmenu">${items.map(([k, t, d]) => `<button type="button" class="tm-btn" data-tm="${k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>`,
    buttons:[{text:'닫기', primary:true}]});
  items.forEach(([k, , , fn]) => { $(`[data-tm="${k}"]`).onclick = () => { closeModal(); SFX.click(); fn(); }; });
}
/* 🧹 기록 지우기: 학생이 실수로 누르지 않게 선생님 메뉴 안에 두고, 비밀번호가 있으면 먼저 묻는다 */
const resetSave = () => askPin(() => showModal({title:'🧹 기록 지우기', html:`<div class="mtext">${people.cur ? '<b>' + esc(people.cur) + '</b>의' : '<b>이름 없이</b> 한'} 기록에서 <b>별·프로그램·시도 횟수·생각해 보기 답</b>을 모두 지울까요?<div class="howto">지우면 되돌릴 수 없어요. 필요하면 먼저 📋 모두의 기록 → 🗄️ 백업·되살리기에서 백업해 두세요.<br>반 전체를 한꺼번에 지우려면 📋 모두의 기록 → <b>🧹 모두 지우기</b>를 쓰세요.</div></div>`,
  buttons:[{text:'취소'}, {text:'지우기', primary:true, fn:() => { save.stars = {}; save.programs = {}; save.peek = {}; save.tries = {}; save.notes = {}; save.best = {}; customPrograms = {}; persist(); renderSelect(); toast('🧹 기록을 지웠어요'); }}]}), '기록을 지우려면');

/* ---------- ⚙️ 수업 설정 (선생님 비밀번호가 있으면 먼저 물어본다) ---------- */
let settingsOpenUntil = 0;
/* 선생님 비밀번호 확인: 맞히면 같은 화면에 있는 동안 10분까지 다시 묻지 않는다 (수업 설정, 기록 보기 모두).
   화면을 옮기거나(show) 사람을 바꾸면 다시 묻는다 */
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
    <div class="set-row"><button type="button" class="tg" id="tgKid"></button></div>
    <div class="howto">켜 두면 학생 스테이지 목록에 <b>🛠️ 내 코스 만들기</b>가 생겨요. 학생이 코스를 그려 링크로 친구에게 도전장을 보낼 수 있어요(빨리 끝낸 학생 활동).</div>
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
  const tA = $('#tgAnswer'), tO = $('#tgOrder'), tK = $('#tgKid');
  const label = () => {
    tA.textContent = `🙈 정답 보기 숨기기: ${classSet.hideAnswer ? '켜짐' : '꺼짐'}`; tA.setAttribute('aria-pressed', String(classSet.hideAnswer));
    tO.textContent = `🔢 순서대로 열기: ${classSet.inOrder ? '켜짐' : '꺼짐'}`; tO.setAttribute('aria-pressed', String(classSet.inOrder));
    tK.textContent = `🛠️ 학생 코스 만들기: ${classSet.kidCourse ? '켜짐' : '꺼짐'}`; tK.setAttribute('aria-pressed', String(classSet.kidCourse));
  };
  label();
  const after = msg => { saveClass(); label(); SFX.click(); renderHints(); renderSelect(); announce(msg); };
  tA.onclick = () => { classSet.hideAnswer = !classSet.hideAnswer; after(classSet.hideAnswer ? '정답 보기를 숨겼어요' : '정답 보기를 다시 보여 줘요'); };
  tO.onclick = () => { classSet.inOrder = !classSet.inOrder; after(classSet.inOrder ? '순서대로 열기를 켰어요' : '순서대로 열기를 껐어요'); };
  tK.onclick = () => { classSet.kidCourse = !classSet.kidCourse; after(classSet.kidCourse ? '학생 코스 만들기를 켰어요' : '학생 코스 만들기를 껐어요'); };
  const range = () => {
    let a = +$('#rgFrom').value, b = +$('#rgTo').value;
    if(a > b){ [a, b] = [b, a]; $('#rgFrom').value = a; $('#rgTo').value = b; }
    classSet.range = a === 1 && b === STAGES.length ? null : [a, b];
    after(`오늘 할 스테이지: ${nm(a)}부터 ${nm(b)}까지`);
  };
  $('#rgFrom').onchange = range; $('#rgTo').onchange = range;
  $('#rgAll').onclick = () => { $('#rgFrom').value = 1; $('#rgTo').value = STAGES.length; range(); };
  $('#pinNew').onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('#pinSave').click(); } };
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
  renderSelect(); // 칭호·별 카드·잠금도 함께 (불러오기·지우기 뒤에 옛 별이 남지 않게)
}
function renderRank(){
  const n = totalStars(save), r = rankOf(n);
  const rank = `<span>${r[1]} <b>${r[2]}</b> · ⭐ ${n} / ${STAGES.length * 3}</span>`, badges = BADGES.map(([cc, name]) => { const on = badgeOn(save, cc); return `<span class="bdg ${cc}${on ? ' on' : ''}">${on ? '🎖️ ' : ''}${name}<span class="sr-only">${on ? ' 배지 받음' : ' 배지 아직'}</span></span>`; }).join('');
  $('#rankTitle').innerHTML = rank; $('#rankSel').innerHTML = rank + badges; // 배지는 스테이지 목록에서만 (첫 화면은 한 줄로)
}
function switchWho(name){
  if(name !== people.cur){ // 앞 사람이 만들던 것이 다음 사람에게 보이지 않게
    settingsOpenUntil = 0; customPrograms = {}; $('#printSheet').textContent = '';
    if(ceKid) ce = null;
    if(customStage && customStage.kidTry) customStage = linkStage;
  }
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
      const join = hello => { switchWho(n); whoOK = {name:n, t:Date.now()}; toast(hello); announce(`${n}(으)로 바꿨어요`); };
      const sv = svOf(n), used = runsOf(sv) || Object.keys({...sv.stars, ...sv.programs, ...sv.notes}).length;
      if(people.list.includes(n)){ // 다른 반의 같은 번호일 수 있으니, 남의 기록에 이어 하기 전에 한 번 확인한다
        if(n === people.cur || !used) return join(`👤 ${esc(n)}, 반가워요!`); // 선생님이 미리 넣어 둔 빈 이름은 묻지 않는다
        const st = totalStars(sv); let shownAt = performance.now();
        showModal({title:'👤 이미 있는 이름이에요', html:`<div class="mtext"><b>${esc(n)}</b>의 기록이 이 기기에 있어요 (⭐ ${st}개). 내 기록이 맞으면 이어서 하고, 아니면 다른 이름을 써 주세요.<div class="howto">예: 3번 → 5-2 3번</div></div>`,
          buttons:[{text:'다른 이름 쓰기', fn:addWho, esc:true}, {text:'내 기록이에요. 이어서 하기', primary:true, keep:true, fn:() => {
            if(performance.now() - shownAt < 600){ shownAt = performance.now(); return; } // ‘추가’를 두 번 누르거나 Enter를 누르고 있어도 넘어가지 않게
            closeModal(); join(`👤 ${esc(n)}, 이어서 해요!`);
          }}]});
        return;
      }
      if(people.list.length >= 80){ toast('이름은 80개까지 넣을 수 있어요'); return; }
      people.list.push(n); join(`👤 ${esc(n)}, 반가워요!`);
    }}]});
  const inp = $('#whoName'); inp.focus();
  inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('#mbox .mbtn.primary').click(); } };
}
function removeWho(name){
  try{ localStorage.removeItem(saveKey(name)); localStorage.removeItem(KID_COURSE_KEY + '@' + name); }catch(e){}
  people.list = people.list.filter(n => n !== name);
  if(people.cur === name) switchWho(''); else { writeJSON(PEOPLE_KEY, people); renderWho(); }
}

/* ---------- 모두의 기록 ---------- */
const svOf = key => key === people.cur ? save : loadSave(key);
const runsOf = sv => Object.values(sv.tries).reduce((n, t) => n + t.run, 0);
const struggling = (sv, s) => !sv.stars[s.id] && (sv.tries[s.id] || {}).fail >= 3; // 3번 이상 실패했는데 아직 못 깬 스테이지
function boardRows(){
  return [['', '이름 없이']].concat(people.list.map(n => [n, n]))
    .map(([key, label]) => ({key, label, sv: svOf(key)}))
    .filter(r => r.key || Object.keys(r.sv.stars).length || Object.keys(r.sv.peek).length || runsOf(r.sv) || Object.keys(r.sv.notes).length);
}
function showBoard(){
  askPersist();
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
  showModal({title:'📋 모두의 기록', wide:true, html: (rows ? `<div class="mtext">이 기기에 저장된 사람별 <b>별 수</b>예요. 칸 색은 <b>순차·반복·선택·보스</b>, 🔑 = 정답을 본 스테이지, <span class="hard-key">빨간 칸</span> = 3번 이상 실패했는데 아직 못 깬 스테이지, 노란 줄 = 지금 하는 사람. <b>이름을 누르면</b> 그 사람의 프로그램과 시도 횟수를, <b>스테이지 번호를 누르면</b> 그 스테이지의 모두의 프로그램을 나란히 볼 수 있어요.</div>
    <div class="board-wrap" tabindex="0" role="region" aria-label="모두의 기록 표"><table class="board">
      <thead><tr><th scope="col">이름</th>${head}<th scope="col">합계</th><th scope="col">실행</th><th scope="col"><span class="sr-only">지우기</span></th></tr></thead>
      <tbody>${rows}</tbody>${foot}</table></div>`
    : '<div class="mtext">아직 기록이 없어요. <b>👥 이름 한꺼번에 넣기</b>로 반 학생 번호를 넣거나, 첫 화면의 <b>👤 누가 할까요?</b>에서 이름을 추가하고 시작해 보세요.</div>') +
    (rows ? backupNote() : '') +
    '<div class="howto">💾 <b>파일로 저장</b>하면 엑셀로 열 수 있어요. 다른 컴퓨터에서 저장한 파일을 <b>📂 불러오면</b> 이 기기의 기록과 합쳐져요(별·횟수는 더 많은 쪽으로).</div>',
    buttons:[{text:'👥 이름 한꺼번에 넣기', fn:bulkNames}, {text:'💾 파일로 저장', fn:exportCSV}, {text:'📂 파일에서 불러오기', fn:pickCSV}, {text:'🗄️ 백업·되살리기', fn:backupMenu}, ...(rows || wipeKeys().length ? [{text:'🧹 모두 지우기', fn:wipeMenu}] : []), {text:'닫기', primary:true}]});
  $('#mbox').querySelectorAll('[data-stage]').forEach(b => b.onclick = () => { SFX.click(); showStageAll(+b.dataset.stage); });
  $('#mbox').querySelectorAll('[data-who]').forEach(b => b.onclick = () => { SFX.click(); showStudent(b.dataset.who); });
  $('#mbox').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    const name = b.dataset.del;
    showModal({title:'이름 지우기', html:`<div class="mtext"><b>${esc(name)}</b>의 이름과 별·프로그램·시도 횟수·생각해 보기 답을 모두 지울까요? 지우면 되돌릴 수 없어요.</div>`,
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
      ${s.predict ? '<div class="howto">🔮 예측(코드 읽기) 스테이지 · 첫 예측에 맞히면 별 3개</div>' : prog ? `<div class="pseudo stu-prog">${prog}</div>` : '<div class="howto">저장된 프로그램이 없어요.</div>'}
      ${sv.notes[s.id] ? `<div class="stu-note">🗣️ ${esc(sv.notes[s.id])}</div>` : ''}</div>`;
  }).join('');
  showModal({title:`👤 ${esc(label)}의 기록`, html:`<div class="mtext">⭐ ${totalStars(sv)} / ${STAGES.length * 3} · 전체 실행 ${runsOf(sv)}번. 프로그램은 스테이지마다 <b>마지막으로 만든 모습</b>이에요.</div>
    <div class="stu-list" tabindex="0" role="region" aria-label="${esc(label)}의 스테이지별 기록">${items}</div>`,
    buttons:[{text:'← 모두의 기록', fn:showBoard}, {text:'🖨️ 이 학생 활동지', fn:() => printSheet({key, filled:true})}, {text:'📄 학습 리포트', fn:() => printReport(key)}, {text:'닫기', primary:true}]});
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
    <div class="mtext">${esc(s.title)} · ${s.predict ? '🔮 예측 스테이지예요. 처음 예측에 맞히면 별 3개, 두 번째에 맞히면 2개예요.' : `블록 ${s.target}개 이하가 별 조건이에요. 별이 많고 블록이 적은 순서로 보여요.`}</div>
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
      people.list.push(...added);
      if(!writeJSON(PEOPLE_KEY, people)){ reloadPeople(); showBoard(); toast('⚠️ 이 브라우저에 저장하지 못해 이름을 넣지 못했어요'); return; }
      renderWho(); showBoard();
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
function importCSV(text, quiet){
  const rows = parseCSV(text), head = rows.shift() || [];
  const known = id => STAGES.some(s => s.id === id);
  const cols = head.map(h => { const m = /#(\d+)\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  const tcols = head.map(h => { const m = /#(\d+):t\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  const ncols = head.map(h => { const m = /#(\d+):n\s*$/.exec(h); return m && known(+m[1]) ? +m[1] : null; });
  if(!cols.some(Boolean)){ if(quiet) return -1; showModal({title:'📂 불러오기', html:'<div class="mtext">코드 카트 레이서 기록 파일이 아니에요. 💾 파일로 저장한 파일을 골라 주세요.</div>'}); return 0; }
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
    if(writeJSON(saveKey(name), sv)){ count++; importSeen.add(name); } else importFail++;
  });
  if(!writeJSON(PEOPLE_KEY, people)) importFail++;
  renderWho();
  return count;
}
function pickCSV(){
  pickFiles('.csv,text/csv', texts => importMany(texts, importCSV, '불러와 합쳤어요'));
}
/* 여러 파일을 한꺼번에: 파일 하나면 예전처럼 안내 창을, 여러 개면 맞지 않는 파일 수만 알려 준다 */
let importFail = 0; // 되살리기·불러오기 중 브라우저에 저장하지 못한 횟수
let importBefore = new Set(); // 불러오기 전에 저장돼 있던 것 (실패해도 이것은 지우지 않는다)
let importSeen = new Set(), importAnon = 0; // 합친 사람(같은 이름은 한 명), 이름 없이 보낸 학생 파일 수
function importMany(texts, fn, verb){
  importFail = 0; importSeen = new Set(); importAnon = 0; importBefore = new Set();
  try{ importBefore = new Set(Object.keys(localStorage)); }catch(e){}
  if(texts.length === 1){ const n = fn(texts[0]); if(importFail) return importFailed(); if(n > 0){ showBoard(); toast(`📂 ${n}명의 기록을 ${verb}`); } return; }
  let bad = 0;
  texts.forEach(t => { if(fn(t, true) < 0) bad++; });
  const n = importSeen.size;
  if(importFail) return importFailed();
  showBoard();
  toast(`📂 파일 ${texts.length - bad}개에서 ${n}명의 기록을 ${verb}${bad ? ` (맞지 않는 파일 ${bad}개는 건너뛰었어요)` : ''}`);
  if(importAnon > 1) showModal({title:'📂 이름 없는 파일이 있어요', html:`<div class="mtext">이름 없이 보낸 파일 <b>${importAnon}개</b>는 누구 것인지 알 수 없어 <b>‘이름 없이’ 한 줄</b>로 합쳐졌어요.<div class="howto">학생 기기에서 📤 내 기록 보내기를 다시 누르면 이름이나 번호를 적어 보낼 수 있어요.</div></div>`,
    buttons:[{text:'← 모두의 기록', primary:true, esc:true, fn:showBoard}]});
}
/* 저장이 막혀 되살리기·불러오기가 저장되지 않았을 때: 화면을 실제 저장된 내용으로 되돌리고, 성공처럼 보이지 않게 알린다 */
function reloadPeople(){
  people.list = cleanPeople(readJSON(PEOPLE_KEY));
  switchWho(people.list.includes(people.cur) ? people.cur : '');
}
function importFailed(){
  const added = people.list.filter(n => !importBefore.has(saveKey(n)));
  reloadPeople();
  // 이번에 새로 생긴 기록만: 이름은 저장되지 않았는데 기록이 먼저 저장됐으면 지운다 (보이지 않는 기록이 저장 공간을 계속 차지하지 않게)
  added.forEach(n => { if(!people.list.includes(n)) try{ localStorage.removeItem(saveKey(n)); }catch(e){} });
  showModal({title:'⚠️ 기록을 저장하지 못했어요', html:`<div class="mtext">이 브라우저에 기록이 <b>저장되지 않았어요</b>. 저장 공간이 꽉 찼거나, 시크릿 창처럼 저장을 막은 창일 수 있어요.
      <div class="howto">📁 <b>원본 파일은 지우지 마세요.</b> 일반 창에서 다시 열어 불러오거나, 안 쓰는 이름의 기록을 지운 뒤 다시 해 보세요. 불러온 뒤에는 새로고침해서 기록이 남아 있는지 확인해 주세요.</div></div>`,
    buttons:[{text:'닫기', primary:true}]});
  announce('기록을 저장하지 못했어요. 원본 파일은 지우지 마세요');
}

/* ---------- 전체 백업·되살리기 (만든 프로그램·생각해 보기 답까지, JSON 파일) ---------- */
const BACKUP_APP = 'code-kart-racer';
const BACKUP_AT_KEY = 'codeKartRacer.backupAt';
/* 브라우저가 저장 공간이 모자랄 때 기록을 지우지 않도록 한 번 부탁한다 (선생님이 기록을 열 때) */
let persistAsked = false;
function askPersist(){
  if(persistAsked || DEMO || !navigator.storage || !navigator.storage.persist) return;
  persistAsked = true;
  navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});
}
/* 마지막 백업이 7일보다 오래됐으면 모두의 기록에 알려 준다 */
function backupNote(){
  const at = +readJSON(BACKUP_AT_KEY) || 0, days = Math.floor((Date.now() - at) / 864e5);
  if(at && days < 7) return '';
  return `<div class="backup-note" role="note">🗄️ ${at ? `마지막 백업이 <b>${days}일 전</b>이에요.` : '아직 <b>백업한 적이 없어요</b>.'} 브라우저 기록을 지우면 별·프로그램이 사라질 수 있으니 <b>🗄️ 백업·되살리기</b>로 파일을 만들어 두세요.</div>`;
}
const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
function download(name, text, type){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], {type}));
  a.download = name; // 한글 파일 이름은 일부 브라우저에서 'download'로 바뀌어 영문으로 짓는다
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/* ---------- 🧹 모두 지우기: 다음 반이 쓰기 전에 이 기기의 이름과 기록을 한꺼번에 지운다 ----------
   되돌릴 수 없으므로 비밀번호를 다시 묻고 → 백업을 권하고 → ‘지우기’라고 적어야 지운다 */
const wipeMenu = () => { settingsOpenUntil = 0; askPin(() => {
  syncFromStore(); // 다른 탭에서 바뀐 이름까지 세고 백업한다
  if(storeBroken) people.list = [...new Set([...people.list, ...cleanPeople(readJSON(PEOPLE_KEY))])]; // 저장이 막혔던 탭은 위에서 맞추지 않으므로 이름만 더한다
  const n = people.list.length;
  showModal({title:'🧹 모든 이름과 기록 지우기', html:`<div class="mtext">다음 반이 쓸 수 있게 이 기기를 비워요. ${n ? `<b>${n}명의 이름</b>과 ` : ''}<b>모든 별·프로그램·시도 횟수·생각해 보기 답, 학생이 만들던 코스</b>를 한꺼번에 지워요.
    <div class="howto">수업 설정, 선생님 비밀번호, 선생님이 만들던 코스는 그대로 남아요.<br>지우면 되돌릴 수 없으니 먼저 백업 파일을 만들어 두세요. 나중에 그 파일로 이름과 기록을 되살릴 수 있어요(학생이 만들던 코스는 빼고).</div></div>`,
    buttons:[{text:'취소', esc:true, fn:showBoard}, {text:'백업 없이 계속', fn:() => wipeConfirm('')}, {text:'💾 백업하고 계속', primary:true, fn:() => { exportBackup(); wipeConfirm(`codecart-backup-${today()}.json`); }}]});
}, '모두 지우려면'); };
function wipeConfirm(file){
  showModal({title:'🧹 정말 모두 지울까요?', html:`<div class="mtext">${file ? `<b>${file}</b> 파일이 내려받아졌는지 먼저 확인해 주세요.` : '<b>백업하지 않고</b> 지워요. 되돌릴 수 없어요.'}
    <div>지우려면 아래 칸에 <b>지우기</b>라고 적어 주세요.</div></div>
    <input id="wipeIn" class="who-input" maxlength="10" autocomplete="off" aria-label="지우기라고 적기" placeholder="지우기">`,
    buttons:[{text:'취소', esc:true, fn:showBoard}, {text:'🧹 모두 지우기', primary:true, fn:() => {
      const ok = wipeAll(); showBoard();
      const msg = ok ? '🧹 모든 이름과 기록을 지웠어요' : '⚠️ 이 브라우저에서 지우지 못한 기록이 있어요. 브라우저 설정에서 지워 주세요';
      toast(msg); announce(msg.slice(2).trim());
    }}]});
  const inp = $('#wipeIn'), go = $('#mbox .mbtn.primary'), check = () => { go.disabled = inp.value.normalize('NFC').trim() !== '지우기'; };
  inp.oninput = check; check(); inp.focus();
}
/* 하던 사람의 것을 화면에서 비우고 첫 화면으로 보낸다 (이름이 지워졌거나 모두 지웠을 때) */
function leaveWho(){
  closeModal(); cancelPending(); game.state = 'idle'; game.auto = 0; customPrograms = {}; settingsOpenUntil = 0; $('#printSheet').textContent = '';
  if(ceKid) ce = null;
  if(customStage && customStage.kidTry) customStage = linkStage;
  whoOK = {name:null, t:0}; people.cur = ''; save = loadSave('');
}
/* 모두 지우기가 지울 것: 사람마다의 기록·학생 코스, 처음 안내를 본 이름, 마지막 백업 날짜. 이름 목록은 비워서 다시 쓴다 */
const wipeKeys = () => { try{ return Object.keys(localStorage).filter(k => [SAVE_KEY, KID_COURSE_KEY, COACH_KEY, BACKUP_AT_KEY].includes(k) || k.startsWith(SAVE_KEY + '@') || k.startsWith(KID_COURSE_KEY + '@')); }catch(e){ return []; } };
const storeFixed = () => { storeBroken = false; $('#storeNote').hidden = true; }; // 비워서 자리가 났으니 다시 저장한다
/* 모두 지웠으면 true. 이름 목록에 없이 남아 있던 기록도 지운다 */
function wipeAll(){
  if(DEMO) return false;
  show('screen-title');
  let ok = false;
  people.list = []; people.cur = ''; people.wiped = Math.max(Date.now(), people.wiped + 1);
  try{
    wipeKeys().forEach(k => localStorage.removeItem(k)); // 먼저 지워야 저장 공간이 꽉 찬 기기에서도 이름 목록을 새로 쓸 수 있다
    ok = writeJSON(PEOPLE_KEY, people) && !wipeKeys().length;
  }catch(e){}
  leaveWho();
  if(ok) storeFixed(); else people.list = cleanPeople(readJSON(PEOPLE_KEY));
  soundOn = save.sound; game.speed = save.speed; $('#speed').value = String(save.speed); soundLabel();
  renderWho(); renderChars();
  return ok;
}
function backupMenu(){
  showModal({title:'🗄️ 백업·되살리기', html:`<div class="mtext">이 기기에 저장된 <b>모든 사람의 별·만든 프로그램·시도 횟수·생각해 보기 답</b>을 파일 하나로 저장해요.
    <div class="howto">컴퓨터를 바꾸거나 브라우저 기록을 지우기 전에 백업해 두세요. 학생들이 <b>📤 내 기록 보내기</b>로 보낸 파일도 여기서 <b>여러 개를 한꺼번에</b> 골라 되살릴 수 있어요. 되살리면 이 기기의 기록과 합쳐져요(별·횟수는 더 많은 쪽, 프로그램·답은 이 기기에 없는 것만). 수업 설정과 선생님 비밀번호는 담지 않아요.</div></div>`,
    buttons:[{text:'← 모두의 기록', esc:true, fn:showBoard}, {text:'📂 백업 되살리기', fn:pickBackup}, {text:'💾 백업 파일 만들기', primary:true, fn:exportBackup}]});
}
function buildBackup(){
  const saves = {};
  ['', ...people.list].forEach(n => { saves[n] = svOf(n); });
  return JSON.stringify({app:BACKUP_APP, kind:'backup', version:1, saved:new Date().toISOString(), people:people.list, saves});
}
function exportBackup(){
  download(`codecart-backup-${today()}.json`, buildBackup(), 'application/json');
  writeJSON(BACKUP_AT_KEY, Date.now());
  toast('💾 백업 파일을 저장했어요');
}
/* 📤 내 기록 보내기: 지금 사람의 기록만 담은 백업 파일을 공유(태블릿·폰)하거나 내려받는다.
   선생님은 모두의 기록 → 🗄️ 백업·되살리기에서 여러 파일을 한꺼번에 되살린다. */
function shareMine(as){ // as: 이름 없이 한 학생이 보낼 때 적은 이름 (파일에만 쓰고 이 기기의 기록은 그대로)
  const key = people.cur || as || '', label = key || '이름 없이';
  const text = JSON.stringify({app:BACKUP_APP, kind:'one', version:1, saved:new Date().toISOString(), people:key ? [key] : [], saves:{[key]:svOf(people.cur)}});
  const safe = (key || 'noname').replace(/[^\w가-힣-]/g, '_');
  const name = `codecart-${safe}-${today()}.json`;
  let file = null;
  try{ file = new File([text], name, {type:'application/json'}); }catch(e){}
  const done = () => toast(`📤 ${label}의 기록 파일을 만들었어요. 선생님께 보내 주세요`);
  if(file && navigator.canShare && navigator.canShare({files:[file]})){
    navigator.share({files:[file], title:'코드 카트 레이서 기록', text:`${label}의 코드 카트 레이서 기록`})
      .then(done).catch(e => { if(e && e.name !== 'AbortError'){ download(name, text, 'application/json'); done(); } });
  } else { download(name, text, 'application/json'); done(); }
}
function shareMenu(){
  const label = people.cur;
  showModal({title:'📤 내 기록 보내기', html:`<div class="mtext">${label ? `<b>${esc(label)}</b>의` : '내'} 별·만든 프로그램·생각해 보기 답을 파일 하나로 만들어요.${label ? '' : `
    <label class="share-name"><b>내 이름이나 번호</b> <input id="shareName" class="who-input" maxlength="16" autocomplete="off" placeholder="예: 3번, 하늘"></label>`}
    <div class="howto">태블릿·휴대폰에서는 공유 창이 열려요. 메신저나 학급 게시판으로 선생님께 보내 주세요. 컴퓨터에서는 파일이 내려받아져요. 선생님은 📋 모두의 기록 → 🗄️ 백업·되살리기에서 여러 학생의 파일을 <b>한꺼번에</b> 고를 수 있어요.</div></div>`,
    buttons:[{text:'취소'}, label ? {text:'📤 파일 만들기', primary:true, fn:() => shareMine()} : {text:'📤 파일 만들기', primary:true, keep:true, fn:() => {
      const n = cleanName($('#shareName').value);
      if(!n){ toast('누구의 기록인지 알 수 있게 이름이나 번호를 적어 주세요'); $('#shareName').focus(); return; }
      closeModal(); shareMine(n);
    }}]});
  const inp = $('#shareName');
  if(inp){ inp.focus(); inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); $('#mbox .mbtn.primary').click(); } }; }
}
function importBackup(text, quiet){
  let d = null;
  try{ d = JSON.parse(text); }catch(e){}
  if(!isObj(d) || d.app !== BACKUP_APP || !isObj(d.saves)){
    if(quiet) return -1;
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
      const ib = inc.best[id]; if(ib && (!sv.best[id] || ib < sv.best[id])) sv.best[id] = ib; // 🏅 내 최소 블록 수는 더 적은 쪽
    }
    if(fresh){ sv.char = inc.char; sv.sound = inc.sound; sv.speed = inc.speed; }
    if(writeJSON(saveKey(name), sv)){ count++; importSeen.add(name); if(!name && d.kind === 'one') importAnon++; } else importFail++;
  }
  if(!writeJSON(PEOPLE_KEY, people)) importFail++;
  if(people.list.includes(people.cur) || !people.cur) switchWho(people.cur); else renderWho();
  return count;
}
/* 엑셀에서 'CSV'로 다시 저장하면 한글이 예전 윈도 방식(CP949)으로 바뀐다. UTF-8이 아니면 그 방식으로 읽는다 */
function decodeText(buf){
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)); // 메모장의 ‘유니코드’(UTF-16) 저장
  if(b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf);
  if(b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(buf);
  try{ return new TextDecoder('utf-8', {fatal:true}).decode(buf); }
  catch(e){ return new TextDecoder('euc-kr').decode(buf); }
}
function pickFiles(accept, then){
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = accept; inp.multiple = true; inp.hidden = true;
  inp.onchange = () => {
    const fs = [...(inp.files || [])].slice(0, 100); inp.remove();
    if(fs.length) Promise.all(fs.map(f => f.arrayBuffer().then(decodeText))).then(then);
  };
  document.body.appendChild(inp); inp.click();
}
function pickBackup(){
  pickFiles('.json,application/json', texts => importMany(texts, importBackup, '되살렸어요'));
}

/* ---------- 🛠️ 선생님 코스 만들기 ----------
   코스를 칸마다 그려서 주소(?course=…)로 나눠 준다. 서버가 없으니 코스는 주소 안에 담긴다.
   주소 모양: ?course=base64url(JSON {t:제목, l:[위,가운데,아래 차선 글자], s:출발 차선, b:블록, m:블록 수 제한(0=없음), g:별 3개 블록 수}) */
const COURSE_KEY = 'codeKartRacer.courseDraft';
const CE_BLOCKS = ['forward', 'jump', 'up', 'down', 'dodge', 'repeat', 'if'];
/* 막 바뀐 때에 옛 game.js와 섞여도 코스 만들기가 열리게 */
const cePic = t => typeof tilePic === 'function' ? tilePic(t) : LEGEND[t][0], ceRacer = () => typeof racerPic === 'function' ? racerPic() : '🏎️';
const CE_TILES = [['.', '⬜', '빈칸'], ['H', '🕳️', '구덩이'], ['R', '🪨', '바위'], ['C', '🪙', '코인'], ['B', '🍌', '바나나']];
const b64e = t => btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = t => decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))));
function cleanCourse(d){
  if(!isObj(d) || !Array.isArray(d.l) || d.l.length !== 3) return null;
  const n = typeof d.l[0] === 'string' ? d.l[0].length : 0;
  if(n < 6 || n > 24 || !d.l.every(r => typeof r === 'string' && r.length === n && /^[.HRCB]+$/.test(r))) return null;
  const s = [0, 1, 2].includes(d.s) ? d.s : 1;
  const b = Array.isArray(d.b) ? CE_BLOCKS.filter(x => d.b.includes(x)) : [];
  if(!b.includes('forward')) b.unshift('forward');
  const l = d.l.map((r, i) => i === s ? '.' + r.slice(1) : r); // 출발 칸은 비운다
  const m = Number.isInteger(d.m) && d.m >= 3 && d.m <= 30 ? d.m : 0;
  const g = Number.isInteger(d.g) && d.g >= 1 && d.g <= 40 ? d.g : 8;
  const kid = d.w === 'k'; // w:'k' 학생(친구)이 만든 코스
  return {t:(typeof d.t === 'string' ? d.t : '').trim().replace(/\s+/g, ' ').slice(0, 30) || (kid ? '친구 코스' : '선생님 코스'), l, s, b, m, g, ...(kid ? {w:'k'} : {})};
}
function courseToStage(c){
  const tiles = c.l.join(''), has = t => tiles.includes(t);
  const conds = [['H', 'hole'], ['R', 'rock'], ['B', 'banana']].filter(([t]) => has(t)).map(([, k]) => k);
  const blocks = c.b.includes('if') && !conds.length ? c.b.filter(x => x !== 'if') : c.b;
  const coins = (tiles.match(/C/g) || []).length;
  let h = 0; for(const ch of JSON.stringify(c)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const who = c.w === 'k' ? '친구' : '선생님';
  return {id:1000 + h % 9000, custom:true, concept:who + ' 코스', cc: blocks.includes('if') ? 'if' : blocks.includes('repeat') ? 'rep' : 'seq',
    title:c.t, short:`${who}${who === '친구' ? '가' : '이'} 만든 코스 · 칸 ${c.l[0].length - 1}개${c.m ? ` · 블록 최대 ${c.m}개` : ''}`,
    mission:`${who}${who === '친구' ? '가' : '이'} 만든 코스예요! 결승선 🏁까지 달려요.${coins ? `<br>코인 🪙 <b>${coins}개</b>를 모두 모으면 별을 더 받아요.` : ''}${c.m ? `<br>블록은 <b>최대 ${c.m}개</b>까지 쓸 수 있어요.` : ''}`,
    blocks, conds, lanes:c.l, start:c.s, target:c.g, maxBlocks:c.m || undefined,
    untilLabel: blocks.includes('repeat') ? '결승선에 도착할 때까지' : undefined,
    legend:[...['H', 'R', 'B', 'C'].filter(has), ...(blocks.some(x => ['up', 'down', 'dodge'].includes(x)) ? ['W'] : []), 'F'],
    hints:['코스 지도를 보며 카트가 갈 길을 손가락으로 먼저 따라가 보세요.', '구덩이 🕳️는 점프, 바위 🪨는 차선을 바꿔 피해요.', '되풀이되는 부분이 있으면 🔁 반복으로 묶어 블록 수를 줄여 보세요.'],
    reflect:'이 코스에서 가장 어려웠던 곳은 어디였나요? 나라면 코스를 어떻게 만들고 싶나요?'};
}
let linkStage = null; // 받은 링크의 코스 (학생이 자기 코스를 해 본 뒤 사람이 바뀌면 이 코스로 돌아간다)
function courseURL(c){ return location.origin + location.pathname + '?course=' + b64e(JSON.stringify(c)); }
/* 주소에 코스가 있으면 스테이지 목록 맨 앞에 넣는다 */
(() => {
  const q = new URLSearchParams(location.search).get('course');
  if(!q) return;
  let c = null;
  try{ c = cleanCourse(JSON.parse(b64d(q))); }catch(e){}
  if(c) customStage = linkStage = courseToStage(c);
  else setTimeout(() => toast('🛠️ 코스 주소가 잘렸거나 잘못됐어요. 받은 링크 전체를 다시 열어 보세요'), 300); // 메신저에서 일부만 복사된 링크 등
})();

let ce = null, ceKid = false;
const KID_COURSE_KEY = 'codeKartRacer.kidCourse'; // 학생이 그리던 코스 (선생님 초안과 따로)
const ceKey = () => ceKid ? KID_COURSE_KEY + '@' + people.cur : COURSE_KEY; // 학생 코스는 사람마다 따로 (이름 없이 하면 '@')
try{ // 예전 버전은 한 기기에 하나만 저장했다: 마지막으로 하던 사람의 코스로 한 번 옮긴다
  const old = localStorage.getItem(KID_COURSE_KEY);
  if(old && !DEMO){ if(!localStorage.getItem(KID_COURSE_KEY + '@' + people.cur)) localStorage.setItem(KID_COURSE_KEY + '@' + people.cur, old); localStorage.removeItem(KID_COURSE_KEY); }
}catch(e){}
/* kid: 학생이 '🛠️ 내 코스 만들기'로 열 때 (선생님이 수업 설정에서 켜 둔 경우) */
function openCourseEditor(kid){
  kid = kid === true;
  if(ce && ceKid !== kid) ce = null;
  ceKid = kid;
  if(!ce) ce = cleanCourse(readJSON(ceKey())) || {t:'', l:['..........', '..........', '..........'], s:1, b:['forward', 'jump', 'up', 'down'], m:0, g:8};
  if(kid) ce.w = 'k'; else delete ce.w;
  ce.tool = ce.tool || 'H';
  const n = ce.l[0].length;
  const lens = Array.from({length:19}, (_, i) => i + 6).map(k => `<option value="${k}"${k === n ? ' selected' : ''}>${k - 1}칸</option>`).join('');
  showModal({title:kid ? '🛠️ 내 코스 만들기' : '🛠️ 코스 만들기', html:`<div class="mtext">${kid
      ? '도구를 고르고 칸을 눌러 나만의 코스를 그려요. <b>▶ 해 보기</b>로 내가 먼저 깨 본 다음, <b>🔗 링크</b>를 친구에게 보내 도전하게 해요. 너무 어렵지 않은지 꼭 확인해요!'
      : '도구를 고르고 칸을 눌러 코스를 그려요. 다 그리면 <b>▶ 해 보기</b>로 직접 달려 보고, <b>🔗 링크</b>를 학생들에게 나눠 주세요.'} 코스는 링크 안에 담겨서 어디에도 저장되지 않아요.</div>
    <div class="set-row ce-row"><label>제목 <input id="ceTitle" class="who-input" maxlength="30" value="${esc(ce.t)}" placeholder="예) 구덩이 징검다리"></label>
      <label>길이 <select id="ceLen">${lens}</select></label>
      <label>출발 차선 <select id="ceStart">${LANE.map((x, i) => `<option value="${i}"${i === ce.s ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>
    <div class="ce-tools" role="group" aria-label="그리기 도구">${CE_TILES.map(([t, ic, nm]) => `<button type="button" class="ce-tool" data-tool="${t}" aria-pressed="${ce.tool === t}">${t === '.' ? ic : cePic(t)} ${nm}</button>`).join('')}</div>
    <div class="pk-wrap" id="ceGridWrap"></div>
    <fieldset class="ce-blocks"><legend>쓸 수 있는 블록</legend>${CE_BLOCKS.map(k => `<label><input type="checkbox" value="${k}"${ce.b.includes(k) ? ' checked' : ''}${k === 'forward' ? ' disabled' : ''}> ${ACT[k].icon} ${ACT[k].text}</label>`).join('')}</fieldset>
    <div class="set-row ce-row"><label>⭐ 별 3개: 블록 <input id="ceGoal" type="number" min="1" max="40" value="${ce.g}" class="who-input ce-num">개 이하</label>
      <label>블록 수 제한 <input id="ceMax" type="number" min="0" max="30" value="${ce.m}" class="who-input ce-num">개 (0 = 없음)</label></div>
    <div class="howto" id="ceWarn" role="status"></div>
    <label class="ce-url">${kid ? '친구에게 줄 링크' : '학생에게 줄 링크'}<input id="ceUrl" class="who-input" readonly></label>`,
    buttons:[{text:'닫기'}, {text:'🔗 링크 복사', fn:copyCourse, keep:true}, {text:'▶ 해 보기', primary:true, fn:tryCourse}]});
  const m = $('#mbox');
  m.querySelectorAll('.ce-tool').forEach(b => b.onclick = () => { ce.tool = b.dataset.tool; m.querySelectorAll('.ce-tool').forEach(x => x.setAttribute('aria-pressed', String(x === b))); SFX.click(); });
  $('#ceTitle').oninput = e => { ce.t = e.target.value; ceSync(); };
  $('#ceLen').onchange = e => { const k = +e.target.value; ce.l = ce.l.map(r => (r + '.'.repeat(30)).slice(0, k)); ceGrid(); ceSync(); };
  $('#ceStart').onchange = e => { ce.s = +e.target.value; ce.l[ce.s] = '.' + ce.l[ce.s].slice(1); ceGrid(); ceSync(); };
  m.querySelectorAll('.ce-blocks input').forEach(i => i.onchange = () => { ce.b = [...m.querySelectorAll('.ce-blocks input:checked')].map(x => x.value); if(!ce.b.includes('forward')) ce.b.unshift('forward'); ceSync(); });
  $('#ceGoal').oninput = e => { ce.g = +e.target.value; ceSync(); };
  $('#ceMax').oninput = e => { ce.m = +e.target.value; ceSync(); };
  ceGrid(); ceSync();
}
function ceGrid(){
  const n = ce.l[0].length;
  const head = `<div class="pk-h" aria-hidden="true"></div>` + Array.from({length:n}, (_, c) => `<div class="pk-h" aria-hidden="true">${c}</div>`).join('');
  const rows = [0, 1, 2].map(l => `<div class="pk-h pk-lane" aria-hidden="true">${LANE[l]}</div>` + [...ce.l[l]].map((t, c) => {
    const start = c === 0 && l === ce.s, fin = c === n - 1;
    const ic = start ? ceRacer() : t === '.' ? '' : cePic(t);
    return `<button type="button" class="pk${fin ? ' fin' : ''}" data-c="${c}" data-l="${l}"${start ? ' disabled' : ''} aria-label="${c}번 칸 ${LANE[l]} 차선: ${start ? '출발' : TNAME[t]}${fin ? ' (결승선)' : ''}">${ic}</button>`;
  }).join('')).join('');
  $('#ceGridWrap').innerHTML = `<div class="pk-grid" role="group" aria-label="코스 칸" style="grid-template-columns:auto repeat(${n}, minmax(26px, 1fr))">${head}${rows}</div>`;
  $('#ceGridWrap').querySelectorAll('.pk').forEach(b => b.onclick = () => {
    const c = +b.dataset.c, l = +b.dataset.l, row = ce.l[l], t = row[c] === ce.tool ? '.' : ce.tool;
    ce.l[l] = row.slice(0, c) + t + row.slice(c + 1);
    SFX.click(); ceGrid(); ceSync();
    const nb = $('#ceGridWrap').querySelector(`[data-c="${c}"][data-l="${l}"]`); if(nb) nb.focus();
  });
}
/* 고칠 때마다: 초안 저장, 링크 새로 만들기, 알아 둘 점 */
function ceSync(){
  const c = cleanCourse(ce);
  writeJSON(ceKey(), c);
  $('#ceUrl').value = courseURL(c);
  const tiles = c.l.join(''), warn = [];
  if(c.b.includes('if') && !/[HRB]/.test(tiles)) warn.push('만약 블록은 구덩이·바위·바나나가 있어야 쓸 수 있어요.');
  if(/H/.test(tiles) && !c.b.includes('jump') && !c.b.includes('if')) warn.push('구덩이가 있는데 점프 블록이 없어요.');
  if(/[RB]/.test(tiles) && !c.b.some(x => ['up', 'down', 'dodge'].includes(x))) warn.push('바위·바나나가 있는데 차선을 바꾸는 블록이 없어요.');
  if([0, 1, 2].every(l => /[HR]/.test(c.l[l][1]))) warn.push('1번 칸이 모두 막혀 있어요. 점프로 넘을 수 있는지 확인하세요.');
  if(ce.m && ce.m !== c.m) warn.push('블록 수 제한은 3~30개만 돼요. 지금은 제한이 없어요.');
  if(ce.g !== c.g) warn.push('별 3개 블록 수는 1~40개만 돼요. 지금은 8개로 정해져요.');
  if(c.l.some(r => r[0] === 'C')) warn.push('출발 줄(0번 칸)의 코인은 모을 수 없어요.');
  if(c.m && c.g > c.m) warn.push('별 3개 블록 수가 블록 수 제한보다 커요.');
  $('#ceWarn').textContent = warn.length ? '⚠️ ' + warn.join(' ') : '▶ 해 보기로 직접 깨 보고 나눠 주세요.';
}
function copyCourse(){
  const u = $('#ceUrl').value, done = () => toast(ceKid ? '🔗 링크를 복사했어요. 친구에게 보내 도전해 보게 하세요' : '🔗 링크를 복사했어요. 학급 게시판이나 메신저에 붙여 넣어 주세요');
  const fallback = () => { $('#ceUrl').select(); try{ document.execCommand('copy'); done(); }catch(e){ toast('링크 칸을 길게 눌러 복사해 주세요'); } };
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(done, fallback); else fallback();
}
function tryCourse(){
  customStage = courseToStage(cleanCourse(ce)); customStage.kidTry = ceKid;
  openStage(customStage.id);
  renderSelect(); toast('🛠️ 내가 만든 코스예요. 깨 볼 수 있는지 확인해 보세요');
}

/* ---------- 🔍 보기 설정 (이 기기에 저장, 사람마다 따로 두지 않는다) ---------- */
const VIEW_KEY = 'codeKartRacer.view';
let view = (() => { const v = readJSON(VIEW_KEY); return {big: !!(v && v.big), contrast: !!(v && v.contrast)}; })();
function applyView(){
  document.body.classList.toggle('v-big', view.big);
  document.body.classList.toggle('v-contrast', view.contrast);
  if($('#screen-game').classList.contains('active')) requestAnimationFrame(resize);
}
function viewSettings(){
  showModal({title:'🔍 보기 설정', html:`<div class="mtext">글자가 작거나 잘 안 보이면 바꿔 보세요. 이 기기에 저장돼요.</div>
    <label class="view-opt"><input type="checkbox" id="vBig"${view.big ? ' checked' : ''}><span>🔠 큰 글씨<small>블록·버튼·글자를 크게 보여 줘요.</small></span></label>
    <label class="view-opt"><input type="checkbox" id="vContrast"${view.contrast ? ' checked' : ''}><span>🌓 또렷하게(고대비)<small>글자를 더 진하게, 테두리를 굵게 보여 줘요.</small></span></label>${document.fullscreenEnabled ? `
    <label class="view-opt"><input type="checkbox" id="vFull"${document.fullscreenElement ? ' checked' : ''}><span>🖥️ 전체 화면<small>전자칠판·TV에서 주소창 없이 꽉 차게 보여 줘요. Esc를 누르면 나와요.</small></span></label>` : ''}`,
    buttons:[{text:'닫기', primary:true}]});
  const set = (k, on) => { view[k] = on; writeJSON(VIEW_KEY, view); applyView(); announce(on ? '켰어요' : '껐어요'); };
  $('#vBig').onchange = e => set('big', e.target.checked);
  $('#vContrast').onchange = e => set('contrast', e.target.checked);
  if($('#vFull')) $('#vFull').onchange = e => {
    const on = e.target.checked;
    (on ? document.documentElement.requestFullscreen() : document.exitFullscreen()).then(() => announce(on ? '전체 화면을 켰어요' : '전체 화면을 껐어요'))
      .catch(() => { e.target.checked = !!document.fullscreenElement; toast('이 브라우저에서는 전체 화면을 열 수 없어요'); });
  };
}
applyView();

/* ---------- 활동지 인쇄 ----------
   - 오늘 할 스테이지(범위)만 싣는다.
   - filled: 그 사람이 만든 프로그램을 알고리즘 글로 채워 넣는다 (key: 누구의 기록인지, 없으면 지금 사람) */
function printSheet(opts = {}){
  const key = opts.key !== undefined ? opts.key : people.cur, sv = svOf(key), filled = !!opts.filled;
  const plain = h => { const d = document.createElement('div'); d.innerHTML = h.replace(/<br\s*\/?>/g, ' '); return d.textContent; };
  $('#printSheet').innerHTML = `<h1>🏎️ 코드 카트 레이서 활동지</h1>
    <div class="ps-name">이름: <span>${filled && key ? esc(key) : ''}</span></div>
    <p>${filled ? '내가 만든 알고리즘을 읽어 보고, 생각해 보기 질문에 답해요.' : '스테이지를 깰 때마다 ① 내가 만든 알고리즘을 글로 쓰고 ② 생각해 보기 질문에 답해요.'}</p>` +
    visibleStages().map(s => {
      const n = filled ? sv.stars[s.id] || 0 : 0, prog = filled ? programHTML(sv, s) : '';
      return `<section class="ps-stage"><h2>${stageName(s)} · ${s.boss ? '종합' : s.concept} · ${esc(s.title)}</h2>
        <p>${esc(plain(s.mission))}</p>
        ${s.predict ? `<div class="ps-box ps-prog"><b>읽을 프로그램</b>${predictHTML(s)}</div><p>🔮 카트가 멈출 곳: <b>_____</b>번 칸, <b>_______</b> 차선</p>`
          : prog ? `<div class="ps-box ps-prog"><b>내가 만든 알고리즘</b>${prog}</div>` : '<div class="ps-box"><b>내가 만든 알고리즘</b> (블록을 차례대로 글로 써 보세요)</div>'}
        <p><b>🗣️ 생각해 보기</b> ${esc(plain(s.reflect))}</p>${filled && sv.notes[s.id] ? `<div class="ps-note">${esc(sv.notes[s.id])}</div>` : '<div class="ps-line"></div><div class="ps-line"></div>'}
        <div class="ps-stars">받은 별: ${'★'.repeat(n)}${'☆'.repeat(3 - n)}</div></section>`;
    }).join('');
  window.print();
}
/* 📄 학습 리포트 (A4 한 장 남짓): 칭호·배지, 구조별 정리, 스테이지별 별·시도, 만든 프로그램, 생각해 보기, 선생님 한마디 */
function printReport(key){
  const sv = svOf(key), total = totalStars(sv), rk = rankOf(total);
  const badges = BADGES.filter(([cc]) => badgeOn(sv, cc)).map(([, n]) => n);
  const conc = [['seq', '순차'], ['rep', '반복'], ['if', '선택'], ['boss', '보스']].map(([cc, name]) => {
    const list = STAGES.filter(s => s.cc === cc), won = list.filter(s => sv.stars[s.id]).length;
    const st = list.reduce((t, s) => t + (sv.stars[s.id] || 0), 0), fails = list.reduce((t, s) => t + ((sv.tries[s.id] || {}).fail || 0), 0);
    return `<tr><th>${name}</th><td>${won} / ${list.length}</td><td>${st} / ${list.length * 3}</td><td>${fails}</td></tr>`;
  }).join('');
  const rows = STAGES.map(s => {
    const t = sv.tries[s.id] || {run:0, fail:0, first:0}, n = sv.stars[s.id] || 0;
    return `<tr><td>${stageName(s)}</td><td class="rp-t">${esc(s.title)}</td><td>${'★'.repeat(n)}${'☆'.repeat(3 - n)}</td><td>${t.run || '·'}</td><td>${t.fail || '·'}</td><td>${t.first ? t.first + '번째' : '·'}</td><td>${sv.peek[s.id] ? '봄' : ''}</td></tr>`;
  }).join('');
  const progs = STAGES.map(s => { const h = programHTML(sv, s); return h ? `<div class="rp-prog"><b>${stageName(s)}</b> ${esc(s.title)}${h}</div>` : ''; }).filter(Boolean).join('');
  const notes = STAGES.filter(s => sv.notes[s.id]).map(s => `<li><b>${stageName(s)}</b> ${esc(sv.notes[s.id])}</li>`).join('');
  $('#printSheet').innerHTML = `<h1>🏎️ 코드 카트 레이서 학습 리포트</h1>
    <div class="ps-name">이름: <span>${key ? esc(key) : ''}</span> &nbsp; 날짜: ${today()}</div>
    <p class="rp-sum">⭐ 별 <b>${total} / ${STAGES.length * 3}</b> · 칭호 ${rk[1]} <b>${rk[2]}</b> · 배지 ${badges.length ? badges.map(b => `🎖️ ${b}`).join(' ') : '없음'} · 전체 실행 ${runsOf(sv)}번</p>
    <h2 class="rp-h">구조별 정리</h2>
    <table class="rp-tbl"><thead><tr><th>구조</th><th>깬 스테이지</th><th>별</th><th>실패한 실행</th></tr></thead><tbody>${conc}</tbody></table>
    <h2 class="rp-h">스테이지별 기록</h2>
    <table class="rp-tbl"><thead><tr><th>스테이지</th><th>제목</th><th>별</th><th>실행</th><th>실패</th><th>처음 성공</th><th>정답</th></tr></thead><tbody>${rows}</tbody></table>
    ${progs ? `<h2 class="rp-h">내가 만든 프로그램</h2><div class="rp-progs">${progs}</div>` : ''}
    ${notes ? `<h2 class="rp-h">🗣️ 생각해 보기</h2><ul class="rp-notes">${notes}</ul>` : ''}
    <h2 class="rp-h">선생님 한마디</h2><div class="ps-line"></div><div class="ps-line"></div><div class="ps-line"></div>`;
  window.print();
}
/* 🎓 수료증: 모든 스테이지를 깨면 스테이지 목록에서 인쇄 */
function printCert(){
  const total = totalStars(save), rk = rankOf(total), name = people.cur;
  const badges = BADGES.filter(([cc]) => badgeOn(save, cc)).map(([, n]) => n);
  $('#printSheet').innerHTML = `<div class="cert"><div class="cert-in">
    <div class="cert-top">🏎️ 코드 카트 레이서</div>
    <h1>수 료 증</h1>
    <div class="cert-name">${name ? esc(name) : '<span class="cert-blank"></span>'}</div>
    <p>위 레이서는 블록 코딩으로 <b>순차 · 반복 · 선택 구조</b>를 익히고<br>코드 카트 레이서의 <b>모든 스테이지와 보스전</b>을 깼기에 이 수료증을 드립니다.</p>
    <div class="cert-stat">⭐ 별 ${total} / ${STAGES.length * 3} · ${rk[1]} ${rk[2]}${badges.length ? ' · ' + badges.map(b => '🎖️ ' + b).join(' ') : ''}</div>
    <div class="cert-date">${today()}</div>
    <div class="cert-sign">담임 선생님 <span></span></div>
  </div></div>`;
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
$('#btnBackTitle').onclick = () => { renderChars(); whoOK = {name:null, t:0}; show('screen-title'); }; // 첫 화면으로 돌아오면 다음 출발 때 ‘누가 하나요?’를 다시 묻는다 (한 기기를 돌려 쓸 때 남의 기록에 이어 하지 않게)
$('#btnTeacher1').onclick = teacherMenu;
$('#btnView1').onclick = viewSettings;
$('#btnView2').onclick = viewSettings;
$('#btnTeacher2').onclick = teacherMenu;
$('#btnMyCourse').onclick = () => { SFX.click(); openCourseEditor(true); };
$('#btnCert').onclick = () => { SFX.click(); printCert(); };
$('#btnCourse2').onclick = () => { SFX.click(); openCourseEditor(true); };
$('#btnShare').onclick = () => { SFX.click(); shareMenu(); };
$('#whoSel').onchange = e => { SFX.click(); switchWho(e.target.value); whoOK = {name:people.cur, t:Date.now()}; announce(e.target.value ? `${e.target.value}(으)로 바꿨어요` : '이름 없이 하기로 바꿨어요'); };
$('#btnAddWho').onclick = () => { SFX.click(); addWho(); };
$('#btnBackSelect').onclick = () => { cancelPending(); game.state = 'idle'; renderSelect(); show('screen-select'); };
const soundLabel = () => { $('#btnSound').innerHTML = soundOn ? '🔊<span class="snd-txt"> 소리 켬</span>' : '🔇<span class="snd-txt"> 소리 끔</span>'; $('#btnSound').setAttribute('aria-label', soundOn ? '소리 켬 (누르면 끄기)' : '소리 끔 (누르면 켜기)'); };
$('#btnSound').onclick = () => { soundOn = !soundOn; save.sound = soundOn; persist(); soundLabel(); };
$('#btnRun').onclick = () => startRun('run');
$('#btnPick').onclick = () => { if(game.state === 'running' || game.state === 'ending' || resultPending()) return; SFX.click(); if(game.state !== 'idle'){ game.state = 'idle'; resetWorld(false); refreshControls(); } openPick(null); };
$('#btnTriple').onclick = () => { if(game.state === 'running' || game.state === 'ending' || resultPending()) return; game.auto = 3; startRun('run'); };
$('#btnPresent').onclick = () => {
  const on = document.body.classList.toggle('present');
  $('#btnPresent').setAttribute('aria-pressed', String(on)); SFX.click();
  requestAnimationFrame(resize); announce(on ? '크게 보기를 켰어요' : '크게 보기를 껐어요');
};
/* 게임 화면 단축키 (선생님 시연용): Space 실행·잠깐 멈춤, S 한 단계씩, Esc 카트 처음 자리로.
   글자를 쓰는 칸이나 단추에 초점이 있으면 그 칸·단추가 먼저다 */
document.addEventListener('keydown', e => {
  if(e.ctrlKey || e.metaKey || e.altKey || !$('#screen-game').classList.contains('active') || $('#modal').classList.contains('show')) return;
  const a = document.activeElement, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName), onBtn = /^(BUTTON|SUMMARY|A)$/.test(a.tagName);
  if(typing) return;
  if(e.key === ' ' && !onBtn){ e.preventDefault(); startRun(game.state === 'running' && game.mode === 'run' ? 'step' : 'run'); }
  else if(e.key.toLowerCase() === 's' && !e.repeat){ e.preventDefault(); startRun('step'); }
  else if(e.key === 'Escape' && ['running', 'ending', 'failed', 'done', 'phase2-ready'].includes(game.state)){ e.preventDefault(); stopRun(); }
});
$('#btnStep').onclick = () => startRun('step');
$('#btnStop').onclick = () => { SFX.click(); stopRun(); };
// 휴대폰: 아래 블록 막대에 붙은 실행 단추 (위 단추와 똑같이 움직인다)
$('#mRun').onclick = () => startRun('run');
$('#mStep').onclick = () => startRun('step');
$('#mStop').onclick = () => { SFX.click(); stopRun(); };
$('#btnHintM').onclick = openHintModal;
$('#btnClear').onclick = () => {
  if(!editable() || !program.length) return;
  showModal({title:'모두 지우기', html:'<div class="mtext">프로그램의 블록을 모두 지울까요?</div>',
    buttons:[{text:'취소'}, {text:'모두 지우기', primary:true, fn:() => {
      if(busyNotice()) return; // 창을 연 사이 🔁 3연속의 다음 실행이 시작됐을 때
      snapshot(); program = []; cursor = {key:'root', index:0}; onProgramChanged(); toast('🗑 모두 지웠어요. 실수였다면 되돌리기 ↶를 눌러요');
    }}]});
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
/* 브라우저·휴대폰 ‘뒤로’: 열린 창이 있으면 창만 닫고, 게임 → 스테이지 고르기 → 첫 화면 순서로 돌아온다 (game.js navGuard) */
window.addEventListener('popstate', () => {
  if(navGuarded()) return; // ‘앞으로’ 단추로 지킴 기록에 다시 온 경우
  const cur = ($('.screen.active') || {}).id;
  const card = $('.yq-close,[data-ysi-close]'); // 📱 QR·📲 설치 안내 창
  if(card){ card.click(); navGuard(cur); return; }
  if($('#modal').classList.contains('show')){ closeModal(); navGuard(cur); return; }
  if(cur === 'screen-game') $('#btnBackSelect').click();
  else if(cur === 'screen-select') $('#btnBackTitle').click();
});
document.addEventListener('click', e => { if(e.target.closest('[data-qr],[data-ys-install]')) pushGuard(); });

/* 같은 기기에서 탭·창을 둘 이상 열었을 때: 다른 쪽에서 저장한 기록·이름·수업 설정을 바로 읽어 온다.
   그러지 않으면 나중에 저장한 쪽이 옛 내용으로 덮어써서 별·이름·비밀번호가 사라진다. 여기서는 읽기만 하고 저장하지 않는다. */
function syncFromStore(){
  if(DEMO) return;
  const p = readJSON(PEOPLE_KEY), wiped = isObj(p) && p.wiped > people.wiped; // wiped: 다른 탭에서 🧹 모두 지우기를 했다
  if(wiped){ people.wiped = p.wiped; storeFixed(); }
  if(storeBroken) return; // 저장이 막힌 창에서는 화면에 있는 기록이 전부다
  const now = () => JSON.stringify([people, save, classSet]), before = now();
  if(isObj(p)) people.list = cleanPeople(p);
  const gone = people.cur && !people.list.includes(people.cur) ? people.cur : '';
  if(gone || wiped){ // 하던 사람의 이름이 다른 탭에서 지워졌다: 하던 것이 ‘이름 없이’ 기록에 섞이지 않게 멈추고 첫 화면으로 보낸다
    leaveWho();
  }
  else if(isObj(readJSON(saveKey(people.cur)))) save = loadSave(people.cur);
  readClass();
  if(!wiped && now() === before) return;
  soundOn = save.sound; game.speed = save.speed; $('#speed').value = String(save.speed); soundLabel();
  renderWho(); renderChars(); if(stage) renderHints();
  if(wiped){ show('screen-title'); toast('🧹 이 기기의 이름과 기록을 모두 지웠어요. 처음부터 시작해요'); }
  else if(gone){ show('screen-title'); toast(`👤 ${esc(gone)} 이름이 지워졌어요. 내 이름을 다시 골라 주세요`); }
}
window.addEventListener('storage', e => { if(!e.key || [PEOPLE_KEY, CLASS_KEY, saveKey(people.cur)].includes(e.key)) syncFromStore(); });
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible') syncFromStore(); });
window.addEventListener('pageshow', e => { if(e.persisted) syncFromStore(); });

/* 예상하지 못한 오류: 화면이 멈춘 것처럼 보이지 않게 한 번만 알려 준다 (다른 사이트·확장 프로그램의 오류는 무시) */
let errNoticed = false;
window.addEventListener('error', e => {
  if(errNoticed || !e.filename) return;
  try{ if(new URL(e.filename, location.href).origin !== location.origin) return; }catch(x){ return; }
  errNoticed = true; toast('😵 잠깐 문제가 생겼어요. 이상하게 움직이면 새로고침해 주세요');
});

/* 오프라인 지원과 새 버전 알림
   - 서비스 워커는 인터넷이 되면 늘 새 파일을 받으므로, 교실에서 며칠씩 켜 둔 화면만 옛 버전으로 남는다.
   - 처음 열 때 게임 파일들의 지문을 기억해 두고, 30분마다·화면으로 돌아올 때 다시 받아 비교해 바뀌었으면 알려 준다. */
const APP_FILES = ['./index.html', './stages.js', './game.js', './app.js'];
let appPrint = null, lastCheck = 0;
// cache:'no-cache' = 늘 서버에 확인하되, 바뀌지 않았으면(304) 파일을 다시 받지 않는다 (예전 no-store 는 열 때마다 약 260KB를 또 받았다)
const fingerprint = () => Promise.all(APP_FILES.map(u => fetch(u, {cache:'no-cache'}).then(r => r.ok ? r.text() : Promise.reject(r.status))))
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
  ['.who', '#btnShare'].forEach(sel => { $(sel).hidden = true; $(sel).style.display = 'none'; });
  $('#demoNote').hidden = false;
}
renderChars(); renderWho();
requestAnimationFrame(frame);
