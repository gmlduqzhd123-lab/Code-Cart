'use strict';
/* =========================================================
   코드 카트 레이서 : 스테이지 내용
   - 스테이지를 고치거나 늘릴 때는 이 파일만 바꾸면 된다.
   - 코스(lanes): 위·가운데·아래 차선 3줄. 글자 하나가 한 칸.
       . 빈칸  H 구덩이  R 바위  B 바나나  C 코인  I 아이템 상자  (맨 오른쪽 칸이 결승선)
   - blocks: 쓸 수 있는 블록, conds: 만약 블록의 조건, target: 별 3개 블록 수,
     maxBlocks: 블록 수 제한, untilLabel: '~할 때까지' 반복이 있을 때 그 이름(countFirst: 새 반복 블록을 숫자로 시작),
     random: 실행할 때마다 코스가 바뀜(gen 함수가 새 코스를 만든다).
   - debug: 🐞 디버깅 스테이지. 처음 열면 이 틀린 프로그램이 들어 있고, 학생이 고친다.
   - 정답 예시(ANSWERS)는 tests/stages.mjs 가 모두 별 3개로 통과하는지 확인한다.
   ========================================================= */
function buildS3(){
  const n = 19, a = Array(n).fill('.'), b = [...a], c = [...a];
  for(let k = 0; k < 6; k++){ b[3*k+1] = 'C'; a[3*k+2] = b[3*k+2] = c[3*k+2] = 'H'; }
  a[4] = 'R'; c[7] = 'R'; a[13] = 'R'; c[16] = 'R';
  return [a, b, c].map(x => x.join(''));
}
function buildS4(){
  const n = 17, a = Array(n).fill('.'), b = [...a], c = [...a];
  for(let k = 0; k < 4; k++){
    const s = 4*k;
    b[s+1] = 'C'; b[s+2] = 'R'; b[s+3] = 'R';
    a[s+3] = 'C'; if(s+4 < n) a[s+4] = 'R';
    c[s+2] = 'H'; c[s+3] = 'R';
  }
  return [a, b, c].map(x => x.join(''));
}

/* 반복 안의 반복: “앞으로 4번 → 점프” 묶음이 3번 */
function buildS7(){
  const n = 19, a = Array(n).fill('.'), b = [...a], c = [...a];
  for(let k = 0; k < 3; k++){
    const s = 6*k;
    for(let i = 1; i <= 4; i++) b[s+i] = 'C';
    a[s+5] = b[s+5] = c[s+5] = 'H';
    a[s+2] = 'R'; c[s+3] = 'R';
  }
  return [a, b, c].map(x => x.join(''));
}

/* 🐞 반복 고치기: “코인 → 코인 → 구덩이” 묶음이 5번 */
function buildS13(){
  const n = 21, a = Array(n).fill('.'), b = [...a], c = [...a];
  for(let k = 0; k < 5; k++){
    const s = 4*k;
    b[s+1] = b[s+2] = 'C';
    a[s+3] = b[s+3] = c[s+3] = 'H';
    if(k % 2) a[s+1] = 'R'; else c[s+2] = 'R';
  }
  return [a, b, c].map(x => x.join(''));
}

/* ---------- 실행할 때마다 바뀌는 코스 (세로줄 [위, 가운데, 아래] 목록을 돌려준다) ---------- */
const pick = n => Math.floor(Math.random() * n);
const blankCols = n => Array.from({length:n}, () => ['.','.','.']);
/* 끝이 어디일까?: “코인 → 구덩이” 묶음이 8~15번 (매번 길이가 바뀜).
   반복 횟수는 10번까지만 고를 수 있어서, 숫자 횟수로는 긴 길에서 실패한다 */
function genLength(){
  const k = 8 + pick(8), cols = blankCols(3*k + 1);
  for(let i = 0; i < k; i++){ cols[3*i+1][1] = 'C'; cols[3*i+2] = ['H','H','H']; }
  return cols;
}
/* 구덩이만 나오는 길 (선택 처음) */
function genHoles(len = 20){
  for(let tries = 0; tries < 80; tries++){
    const cols = blankCols(len); let c = 2, holes = 0;
    while(c < len - 2){
      if(Math.random() < 0.55){ cols[c] = ['H','H','H']; holes++; c += 2; }
      else { if(Math.random() < 0.5) cols[c][1] = 'C'; c += 1; }
    }
    if(holes >= 4) return cols;
  }
  return blankCols(len).map((col, i) => i % 3 === 2 && i < len - 2 ? ['H','H','H'] : col);
}
/* 장애물이 섞인 길: kinds = 나올 장애물과 비율 (구덩이는 세 차선 모두, 바위·바나나는 한 차선) */
function genMixed(kinds, need, len = 22){
  for(let tries = 0; tries < 120; tries++){
    const cols = blankCols(len), cnt = {H:0, R:0, B:0};
    let c = 2;
    while(c < len - 2){
      let r = Math.random(), t = 'C';
      for(const [k, p] of kinds){ if(r < p){ t = k; break; } r -= p; }
      if(t === 'H'){ cols[c] = ['H','H','H']; cnt.H++; c += 2; }
      else if(t === 'C'){ cols[c][pick(3)] = 'C'; c += 1; }
      else { cols[c][pick(3)] = t; cnt[t]++; c += 2; }
      if(Math.random() < 0.3) c += 1;
    }
    for(let i = 1; i < len - 1; i++) if(cols[i].every(t => t === '.') && Math.random() < 0.35) cols[i][pick(3)] = 'C';
    if(Object.entries(need).every(([k, n]) => cnt[k] >= n)) return cols;
  }
  return blankCols(len).map((col, i) => i > 1 && i < len - 2 && i % 3 === 0 ? ['H','H','H'] : col);
}

const STAGES = [
  { id:1, concept:'순차', cc:'seq', title:'첫 출발! 구덩이를 넘어라',
    short:'명령을 순서대로 놓아 결승선까지 가요.',
    mission:'명령 블록을 <b>차례대로(순차)</b> 놓아 결승선 🏁까지 달려요.<br>구덩이 🕳️는 <b>점프</b>로 넘어야 해요.',
    blocks:['forward','jump'], conds:[], lanes:['..H..H..', '.CHCCHC.', '..H..H..'], start:1, target:5,
    legend:['H','C','F'],
    hints:['카트는 프로그램을 <b>위에서 아래로, 하나씩 차례대로</b> 실행해요.',
           '점프는 바로 앞 칸을 건너뛰어 <b>2칸 앞</b>에 내려요. 코인이 있는 칸은 점프로 건너뛰지 마세요.',
           '코스 지도를 손가락으로 짚으며 “앞으로 → 점프 → …”처럼 말로 먼저 순서를 정해 보세요.'],
    reflect:'명령의 <b>순서</b>를 하나만 바꾸면 어떻게 될까요? 왜 순서가 중요할까요?' },

  { id:2, concept:'순차', cc:'seq', title:'바위를 피해 차선 바꾸기',
    short:'위·아래 차선으로 바위를 피해요.',
    mission:'바위 🪨는 <b>너무 높아서 점프로 넘을 수 없어요.</b><br><b>위 차선/아래 차선</b> 명령으로 피해서 코인 🪙을 모두 모아 결승선까지 가요.',
    blocks:['forward','jump','up','down'], conds:[], lanes:['..CC.R....', '..R..R.R..', '.....CHC..'], start:1, target:7,
    legend:['R','H','C','W','F'],
    hints:['‘위 차선으로’는 <b>대각선으로 한 칸</b> 움직여요. (앞으로 1칸 + 위로 1칸)',
           '맨 위 차선에서 ‘위 차선으로’를 하면 도로 밖이라 부딪혀요.',
           '코인 4개를 모두 모으려면 위 차선 → 가운데 → 아래 차선 순서로 지나가 보세요.'],
    reflect:'내 프로그램을 친구의 프로그램과 비교해 보세요. 결승선까지 가는 <b>순서는 한 가지뿐</b>일까요?' },

  { id:11, concept:'순차', cc:'seq', title:'코인을 모두 모아라!',
    short:'위·아래·점프를 섞어 코인 5개를 모두 모아요.',
    mission:'코인 🪙 <b>5개</b>가 여러 차선에 흩어져 있어요.<br>바위 🪨와 구덩이 🕳️를 피하면서 <b>어떤 순서</b>로 움직여야 코인을 모두 모을 수 있을지 생각해 보세요.',
    blocks:['forward','jump','up','down'], conds:[], lanes:['.CCRH.R..H..', '.RR.HCRRCH..', '..R.H.C.RH..'], start:1, target:9,
    legend:['R','H','C','W','F'],
    hints:['코스 지도에서 코인을 <b>손가락으로 이어</b> 보세요. 바위가 없는 길로만 이어야 해요.',
           '처음에는 가운데에 바위가 있으니 <b>위 차선</b>으로 올라가 코인 2개를 먹어요.',
           '구덩이 🕳️ 바로 앞에서는 <b>점프</b>! 점프로 넘은 칸의 코인은 못 먹으니 내려앉는 칸을 잘 보세요.'],
    reflect:'명령을 놓기 전에 <b>길을 먼저 계획</b>했나요? 계획하고 만들 때와 그냥 만들 때 무엇이 달랐나요?' },

  { id:12, concept:'순차', cc:'seq', title:'🐞 순서가 뒤바뀌었어요', debug:['up','forward','jump','down','jump','down'],
    short:'틀린 프로그램을 고쳐요. (디버깅)',
    mission:'친구가 만든 프로그램이 이미 들어 있는데, <b>두 군데</b>에서 블록 순서가 뒤바뀌어 실패해요. 🐞<br>▶ 실행하거나 👣 한 단계씩 실행해서 <b>어디서 틀렸는지</b> 찾고, ▲▼로 순서를 고쳐 보세요.',
    blocks:['forward','jump','up','down'], conds:[], lanes:['.CCRH.RR.', '.RR.HCRR.', '....H.C..'], start:1, target:6,
    legend:['R','H','C','W','F'],
    hints:['👣 <b>한 단계씩</b> 실행하면 빨갛게 표시되는 블록이 있어요. 그 블록 <b>앞뒤</b>를 살펴보세요.',
           '바위 🪨는 점프로 넘을 수 없어요. 점프하기 전에 먼저 차선을 바꿔야 하는 곳이 있어요.',
           '‘점프하기’와 ‘아래 차선으로’가 서로 자리를 바꾼 곳이 <b>두 군데</b> 있어요.'],
    reflect:'틀린 곳을 어떻게 찾았나요? 프로그램의 <b>오류를 찾아 고치는 것(디버깅)</b>을 해 보니 어땠나요?' },

  { id:3, concept:'반복', cc:'rep', title:'똑같은 길이 계속돼요',
    short:'반복 블록으로 짧게 만들어요. (블록 최대 6개)',
    mission:'같은 모양이 계속 <b>되풀이</b>되는 길이에요.<br>하지만 블록은 <b>최대 6개</b>까지만 쓸 수 있어요! 🔁 <b>반복</b> 블록으로 묶어 보세요.',
    blocks:['forward','jump','up','down','repeat'], conds:[], lanes:buildS3(), start:1, target:3, maxBlocks:6,
    legend:['H','R','C','F'],
    hints:['코스 지도에서 <b>똑같이 되풀이되는 부분</b>을 찾아보세요. (코인 → 구덩이 → 빈칸 …)',
           '“앞으로 가기, 점프하기” 묶음이 몇 번 되풀이되나요? 세어 보세요.',
           '🔁 반복 블록을 넣고 횟수를 고른 뒤, 그 <b>안쪽 칸</b>에 되풀이할 블록을 넣어요.'],
    reflect:'반복을 쓰지 않았다면 블록이 몇 개 필요했을까요? 반복을 쓰면 무엇이 좋나요?' },

  { id:4, concept:'반복', cc:'rep', title:'지그재그 바위길',
    short:'되풀이되는 지그재그 길을 반복으로! (최대 8개)',
    mission:'바위가 지그재그로 놓인 길이에요. 되풀이되는 <b>움직임 묶음</b>을 찾아 🔁 반복으로 만들어 보세요.<br>블록은 <b>최대 8개</b>까지예요.',
    blocks:['forward','jump','up','down','repeat'], conds:[], lanes:buildS4(), start:1, target:5, maxBlocks:8,
    legend:['R','H','C','W','F'],
    hints:['가운데 차선 바위 2개를 피하려면 위 차선으로 갔다가 다시 내려와야 해요.',
           '한 묶음은 “앞으로 → 위 차선으로 → 앞으로 → 아래 차선으로” 처럼 4개 명령일 수 있어요.',
           '그 묶음이 길 끝까지 몇 번 되풀이되는지 세어서 반복 횟수를 정해요.'],
    reflect:'반복할 <b>묶음</b>을 찾을 때 무엇을 살펴보았나요? 규칙(패턴)을 찾는 방법을 말해 보세요.' },

  { id:7, concept:'반복', cc:'rep', title:'반복 안의 반복',
    short:'반복 블록 안에 반복 블록을! (블록 최대 5개)',
    mission:'“앞으로 4번 → 점프” 묶음이 되풀이되는 길이에요.<br>블록은 <b>최대 5개</b>! 🔁 반복 블록 <b>안에</b> 🔁 반복 블록을 또 넣어 보세요. (반복 안의 반복)',
    blocks:['forward','jump','up','down','repeat'], conds:[], lanes:buildS7(), start:1, target:4, maxBlocks:5,
    legend:['H','R','C','F'],
    hints:['한 묶음 안에서도 <b>똑같은 명령이 계속</b> 나오는 부분이 있어요. “앞으로”가 몇 번 이어지나요?',
           '“앞으로 4번”도 반복으로 만들 수 있어요: 🔁 4번 반복 안에 ‘앞으로 가기’.',
           '바깥 반복(3번) 안에 ① 안쪽 반복(4번, 앞으로) ② 점프하기 를 차례로 넣어요.'],
    reflect:'반복 안에 반복을 넣으면 <b>안쪽 블록은 모두 몇 번</b> 실행될까요? 바깥 횟수와 안쪽 횟수로 계산해 보세요.' },

  { id:8, concept:'반복', cc:'rep', title:'끝이 어디일까?',
    short:'길이가 매번 바뀌어요. ‘~할 때까지’ 반복!',
    mission:'“코인 → 구덩이” 묶음이 되풀이되는데, ▶ 실행할 때마다 <b>길이가 바뀌어요!</b><br>몇 번 반복할지 모를 때는 🔁 반복의 횟수를 <b>‘결승선에 도착할 때까지’</b>로 골라 보세요.',
    blocks:['forward','jump','repeat'], conds:[], random:true, gen:genLength, start:1, target:3, countFirst:true,
    untilLabel:'결승선에 도착할 때까지',
    legend:['H','C','F'],
    hints:['‘똑같은 길이 계속돼요’ 스테이지와 같은 묶음(앞으로 → 점프)이에요. 그런데 몇 번 되풀이될지는 <b>매번 달라요</b>.',
           '반복 블록의 횟수 칸을 눌러 보면 <b>‘결승선에 도착할 때까지’</b>가 있어요.',
           '🔁 결승선에 도착할 때까지 반복 안에 ‘앞으로 가기, 점프하기’를 넣어요.'],
    reflect:'반복 <b>횟수를 정하는 방법</b>과 <b>‘~할 때까지’ 반복</b>은 언제 각각 쓰면 좋을까요?' },

  { id:13, concept:'반복', cc:'rep', title:'🐞 반복이 이상해요', debug:[['repeat', 3, ['forward','jump','forward']]],
    short:'반복 안의 순서와 횟수를 고쳐요. (디버깅)',
    mission:'“코인 → 코인 → 구덩이” 길을 가는 반복 프로그램이 들어 있는데 실패해요. 🐞<br>반복 <b>안의 순서</b>와 반복 <b>횟수</b>가 맞는지 살펴보고 고쳐 보세요. (블록 최대 5개)',
    blocks:['forward','jump','up','down','repeat'], conds:[], lanes:buildS13(), start:1, target:4, maxBlocks:5,
    legend:['H','R','C','F'],
    hints:['한 묶음은 코인 2개 다음에 구덩이가 나와요. 반복 안의 명령이 그 순서와 같나요?',
           '순서를 고친 뒤에도 결승선 앞에서 멈춘다면 <b>반복 횟수</b>가 모자란 거예요.',
           '코스 지도에서 구덩이가 몇 개인지 세어 보세요. 그 수가 반복 횟수예요.'],
    reflect:'반복 프로그램에서 틀릴 수 있는 곳은 어디어디일까요? (안의 순서, 횟수 …)' },

  { id:9, concept:'선택', cc:'if', title:'구덩이가 나타나면',
    short:'만약 앞에 구덩이가 있다면 점프! 아니면 앞으로!',
    mission:'▶ 실행할 때마다 <b>구덩이 위치가 바뀌어요!</b><br>🤔 <b>만약</b> 블록으로 “앞에 구덩이가 있다면 → 점프, <b>아니면</b> → 앞으로”를 정해 주세요.',
    blocks:['forward','jump','repeat','if'], conds:['hole'], random:true, gen:() => genHoles(), start:1, target:4,
    untilLabel:'결승선에 도착할 때까지',
    legend:['H','C','F'],
    hints:['순서를 정해 두면 길이 바뀔 때 실패해요. 카트가 <b>바로 앞 칸을 살펴보고</b> 고르게 해요.',
           '🤔 만약 블록의 <b>위 칸</b>은 조건이 맞을 때, <b>아니면 칸</b>은 맞지 않을 때 실행돼요.',
           '🔁 결승선에 도착할 때까지 반복 안에 “만약 앞에 구덩이가 있다면 → 점프, 아니면 → 앞으로”.'],
    reflect:'<b>만약</b> 블록이 없으면 왜 길이 바뀔 때마다 프로그램을 새로 만들어야 할까요?' },

  { id:5, concept:'선택', cc:'if', title:'매번 바뀌는 길',
    short:'실행할 때마다 길이 바뀌어요! 조건으로 판단해요.',
    mission:'▶ 실행을 누를 때마다 <b>장애물 위치가 바뀌어요!</b> 정해진 순서만으로는 갈 수 없어요.<br>🤔 <b>만약</b> 블록으로 앞을 살펴보고 상황에 맞는 명령을 <b>선택</b>하게 해 보세요. 🔁 반복의 <b>“결승선에 도착할 때까지”</b>도 써 보세요.',
    blocks:['forward','jump','up','down','dodge','repeat','if'], conds:['hole','rock'], random:true, gen:() => genMixed([['H',0.4],['R',0.45]], {H:2, R:3}), start:1, target:6,
    untilLabel:'결승선에 도착할 때까지',
    legend:['H','R','C','F'],
    hints:['카트의 센서는 <b>바로 앞 칸</b>을 살펴봐요. “만약 앞에 구덩이가 있다면 → 점프”.',
           '‘옆으로 피하기’는 위·아래 중 <b>안전한 차선</b>을 스스로 골라서 움직여요.',
           '만약 블록의 <b>아니면</b> 칸 안에 또 다른 만약 블록을 넣을 수 있어요. 구덩이도 바위도 아니면 → 앞으로!'],
    reflect:'조건(만약)을 쓰지 않으면 왜 실패했나요? <b>상황에 따라 다른 명령을 고르는 것</b>이 왜 필요할까요?' },

  { id:10, concept:'선택', cc:'if', title:'바나나도 조심!',
    short:'구덩이·바위·바나나를 조건으로 모두 구별해요.',
    mission:'이번에는 바나나 🍌까지 나와요! 길은 실행할 때마다 바뀌어요.<br>🍌 바나나는 <b>점프</b>나 <b>옆으로 피하기</b>로 지나가요. 🪨 바위는 점프로는 못 넘어요.<br>만약 블록을 <b>여러 번 겹쳐서</b> 장애물마다 알맞은 명령을 골라 보세요.',
    blocks:['forward','jump','up','down','dodge','repeat','if'], conds:['hole','rock','banana'], random:true,
    gen:() => genMixed([['H',0.3],['R',0.3],['B',0.3]], {H:2, R:2, B:2}), start:1, target:8,
    untilLabel:'결승선에 도착할 때까지',
    legend:['H','R','B','C','F'],
    hints:['‘매번 바뀌는 길’ 스테이지의 프로그램에서 시작해 보세요. 아니면 칸 안에 <b>만약을 하나 더</b> 넣을 수 있어요.',
           '구덩이 → 점프, 바위 → 옆으로 피하기, 바나나 → 점프(또는 피하기), 아무것도 없으면 → 앞으로.',
           '만약(구덩이) 아니면 [만약(바위) 아니면 [만약(바나나) 아니면 [앞으로]]] 처럼 세 번 겹쳐요.'],
    reflect:'조건을 <b>확인하는 순서</b>를 바꿔도 될까요? 바꿔도 되는 이유나 안 되는 이유를 말해 보세요.' },

  { id:14, concept:'선택', cc:'if', title:'🐞 조건이 뒤바뀌었어요',
    debug:[['repeat', 'until', [['if', 'hole', ['dodge'], [['if', 'rock', ['jump'], ['forward']]]]]]],
    short:'만약 블록 속 명령을 고쳐요. (디버깅)',
    mission:'구덩이·바위가 매번 바뀌는 길을 가는 프로그램인데, <b>조건에 맞는 명령이 뒤바뀌어</b> 있어요. 🐞<br>👣 한 단계씩 실행해서 ✔/✘ 결과를 보고, 만약 블록 안의 명령을 고쳐 보세요.',
    blocks:['forward','jump','up','down','dodge','repeat','if'], conds:['hole','rock'], random:true,
    gen:() => genMixed([['H',0.4],['R',0.45]], {H:2, R:3}), start:1, target:6,
    untilLabel:'결승선에 도착할 때까지',
    legend:['H','R','C','F'],
    hints:['구덩이 🕳️는 세 차선 모두에 있어서 옆으로 피할 수 없어요. 어떤 명령으로 넘어야 할까요?',
           '바위 🪨는 점프로 못 넘어요. 바위가 있을 때는 어떤 명령이 맞을까요?',
           '“구덩이 → 점프”, “바위 → 옆으로 피하기”가 되도록 두 명령의 자리를 바꿔요.'],
    reflect:'조건은 맞게 확인했는데 <b>그때 하는 명령</b>이 틀리면 어떤 일이 생기나요?' },

  { id:6, concept:'보스', cc:'boss', title:'보스전: 용용 대왕',
    short:'1페이즈 → 2페이즈! 순차·반복·선택을 모두 써요.',
    mission:'용용 대왕 🐲이 앞에서 장애물을 떨어뜨려요. 무엇이 나올지 몰라요!<br>❓아이템 상자를 지나면 🚀<b>로켓</b>을 얻고, <b>아이템 쓰기</b>로 보스를 공격해요. 하트 ❤️는 3개!<br>' +
            '<b>1페이즈</b>: 🕳️구덩이, 🪨바위 · 보스 체력 3<br><b>2페이즈</b>: 🍌바나나 추가 + 🛡️<b>방패</b>가 3번씩 켜졌다 꺼졌다 해요. 방패가 켜져 있을 때 쏜 로켓은 튕겨 나가요!',
    blocks:['forward','jump','up','down','dodge','item','repeat','if'], conds:['hole','rock','banana','item','shield'], boss:true, start:1, target:11,
    untilLabel:'보스를 물리칠 때까지',
    legend:['H','R','B','I','W'],
    hints:['큰 틀: 🔁 “보스를 물리칠 때까지” 반복 안에 ① 공격하기 ② 장애물 피하기를 넣어요.',
           '① “만약 아이템을 가지고 있다면 → 아이템 쓰기” ② “만약 앞에 구덩이 → 점프, 아니면 만약 앞에 바위 → 피하기, 아니면 → 앞으로”',
           '2페이즈에서는 “만약 아이템을 가지고 있다면” 안에 “만약 보스 방패가 꺼져 있다면 → 아이템 쓰기”를 넣어요. (만약 안의 만약!) 바나나도 잊지 마세요.'],
    reflect:'2페이즈에서 프로그램의 <b>어느 부분을 어떻게 고쳤나요?</b> 왜 그렇게 고쳤는지 설명해 보세요.' },
];

const ANSWERS = {
  1:{spec:['forward','jump','forward','jump','forward'],
     why:'코인 칸에는 <b>앞으로</b>, 구덩이 바로 앞에서는 <b>점프</b>를 해요. 지도의 칸을 하나씩 따라가며 순서대로 명령을 놓았어요.'},
  2:{spec:['forward','up','forward','down','down','jump','jump'],
     why:'가운데 바위를 피해 <b>위 차선</b>으로 올라가 코인 2개를 먹고, 다시 내려와 <b>아래 차선</b>의 코인을 먹어요. 마지막은 구덩이와 빈칸을 <b>점프 2번</b>으로 넘어 결승선까지 가요. (7블록)'},
  3:{spec:[['repeat', 6, ['forward','jump']]],
     why:'“앞으로(코인) → 점프(구덩이 넘기)” 묶음이 <b>6번</b> 되풀이돼요. 12개 블록이 <b>3개</b>로 줄었어요!'},
  4:{spec:[['repeat', 4, ['forward','up','forward','down']]],
     why:'“앞으로 → 위 차선으로 → 앞으로 → 아래 차선으로”가 한 묶음이에요. 이 지그재그가 <b>4번</b> 되풀이돼요.'},
  5:{spec:[['repeat', 'until', [
        ['if', 'hole', ['jump'], [
          ['if', 'rock', ['dodge'], ['forward']]
        ]]
      ]]],
     why:'길이 매번 바뀌니까 <b>바로 앞 칸을 살펴보고</b> 그때그때 명령을 골라요.<br>구덩이면 점프 → 아니면, 바위면 피하기 → 둘 다 아니면 앞으로. 이것을 결승선까지 <b>반복</b>해요.'},
  6:{spec:[['repeat', 'until', [
        ['if', 'item', [
          ['if', 'shield', ['item'], []]
        ], []],
        ['if', 'hole', ['jump'], [
          ['if', 'rock', ['dodge'], [
            ['if', 'banana', ['jump'], ['forward']]
          ]]
        ]]
      ]]],
     why:'반복 안에서 ① <b>공격</b>: 로켓이 있고 방패가 꺼져 있을 때만 쏴요. (만약 안의 만약) ② <b>이동</b>: 구덩이 → 점프, 바위 → 피하기, 바나나 → 점프, 아무것도 없으면 → 앞으로.<br>1페이즈에는 방패가 없어서 “방패가 꺼져 있다”가 항상 맞으니, 이 프로그램은 <b>두 페이즈 모두</b> 통해요.'},
  7:{spec:[['repeat', 3, [['repeat', 4, ['forward']], 'jump']]],
     why:'“앞으로 4번”을 안쪽 반복으로, “(앞으로 4번) → 점프” 묶음을 바깥 반복 <b>3번</b>으로 만들었어요. 앞으로 가기는 모두 3 × 4 = <b>12번</b> 실행돼요. (4블록)'},
  8:{spec:[['repeat', 'until', ['forward','jump']]],
     why:'몇 번 되풀이될지 모르니 횟수 대신 <b>결승선에 도착할 때까지</b> 반복해요. 길이가 바뀌어도 같은 프로그램으로 갈 수 있어요.'},
  9:{spec:[['repeat', 'until', [['if', 'hole', ['jump'], ['forward']]]]],
     why:'반복할 때마다 <b>바로 앞 칸</b>을 살펴서, 구덩이가 있으면 점프, 없으면 앞으로 가요. 구덩이가 어디에 나와도 통해요.'},
  10:{spec:[['repeat', 'until', [
        ['if', 'hole', ['jump'], [
          ['if', 'rock', ['dodge'], [
            ['if', 'banana', ['jump'], ['forward']]
          ]]
        ]]
      ]]],
     why:'구덩이인지, 아니면 바위인지, 아니면 바나나인지 <b>차례로</b> 살펴서 알맞은 명령을 골라요. 셋 다 아니면 앞으로 가요.'},
  11:{spec:['up','forward','down','jump','down','forward','up','jump','forward'],
     why:'위 차선의 코인 2개 → 가운데로 내려와 구덩이 점프 → 아래 차선 코인 → 다시 가운데 코인 → 마지막 구덩이 점프. 바위가 없는 칸만 골라 <b>순서대로</b> 놓았어요. (9블록)'},
  12:{spec:['up','forward','down','jump','down','jump'],
     why:'바위 앞에서는 <b>먼저 차선을 바꾸고</b> 그다음에 점프해야 해요. 뒤바뀐 두 곳(점프 ↔ 아래 차선으로)을 고쳤어요. (6블록)'},
  13:{spec:[['repeat', 5, ['forward','forward','jump']]],
     why:'한 묶음은 “앞으로 → 앞으로 → 점프”예요. 구덩이가 <b>5개</b>이니 반복 횟수도 5번이에요. 안의 순서와 횟수를 모두 고쳤어요.'},
  14:{spec:[['repeat', 'until', [['if', 'hole', ['jump'], [['if', 'rock', ['dodge'], ['forward']]]]]]],
     why:'구덩이는 세 차선 모두에 있어 <b>점프</b>로 넘고, 바위는 점프로 못 넘으니 <b>옆으로 피하기</b>를 해요. 뒤바뀐 두 명령을 바꿨어요.'},
};
STAGES.forEach((s, i) => { s.answer = ANSWERS[s.id]; s.no = i + 1; });
