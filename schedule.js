// PnC 시간표 데이터와 날짜 계산 (화면과 무관한 부분만). 시각은 모두 UTC, 하루는 서버 리셋(00:00 UTC = 09:00 KST)에 시작한다.
const HOUR = 3600000, DAY = 24 * HOUR, WEEK = 7 * DAY;
const ANCHOR = Date.parse("2026-08-24T00:00:00Z"); // 월요일 = 논에이스 주간
const DRAGON_ANCHOR = Date.parse("2026-09-18T00:00:00Z"); // 1일차

// 연맹 대결·총동원 주기 (2026-12-31 확인). 봇 pnc-bot/main.py 와 같은 값을 쓴다.
// 총동원 4주는 노션 2026-08 기록과 열린 주(9/21, 12/14)로 확인. 논에이스 주간에만 열린다.
const DUEL = { anchor: Date.parse("2026-09-14T00:00:00Z"), every: 2 };
const SHOWDOWN = { anchor: Date.parse("2026-09-21T00:00:00Z"), every: 4 };

const SCHEDULE_DATA = {
  ace: [
    { 
      dayName: "월요일 (Mon)", 
      themeTitle: "영웅 업그레이드·모집", 
      themeConsume: "영웅 업그레이드, 인연 꽃 선물, 영웅 모집 아이템 획득", 
      events: [
        { timeUTC: "-", name: "연맹 시련 1일차 (3회 트라이)", desc: "매주 월~수 진행 · 보스 누적 점수 (개인/연맹/서버 보상)", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "지옥의 문 (Gate)", desc: "30분 진행. 집결 한 번에 5분이라 실제로는 25분 정도", type: "gate", minutes: 30}
      ]
    },
    { 
      dayName: "화요일 (Tue)", 
      themeTitle: "건설·연구 전투력", 
      themeConsume: "건물·연구 전투력 상승(가속 사용은 해당 없음), C30 이상은 별자리·영광의 비적 추가(운명의 무장: 별도 이벤트, 노리스 주간 카드 지급)", 
      events: [
        { timeUTC: "-", name: "연맹 시련 2일차 (3회 트라이)", desc: "매주 월~수 진행 · 매일 3회 도전 기회 소진 필수", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "연맹 파티 (Party)", desc: "연맹 영토 모닥불 만찬 & 선물", type: "party"},
        { timeUTC: "13:20", name: "언데드 침략 (Undead)", desc: "연맹 성채 방어 & 병력 지원", type: "defence"}
      ]
    },
    { 
      dayName: "수요일 (Wed)", 
      themeTitle: "채집·에너지 소비", 
      themeConsume: "자원 채집, 사파이어 채집, 체력(초록)·행동력(파란) 에너지 소비", 
      events: [
        { timeUTC: "-", name: "연맹 시련 3일차 (오늘 마감!)", desc: "월~수 연맹 시련 마지막 날 · 남은 3회 트라이 완료 필수", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "-", name: "22시 연맹 이벤트 없음", desc: "개인 자원 채집 및 정비 휴식", type: "rest"}
      ]
    },
    { 
      dayName: "목요일 (Thu)", 
      themeTitle: "병사 훈련·드래곤 결정석·성석", 
      themeConsume: "병사 훈련, 드래곤 결정석, 성석(보라색 돌)", 
      events: [
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "지옥의 문 (Gate)", desc: "30분 진행. 집결 한 번에 5분이라 실제로는 25분 정도", type: "gate", minutes: 30},
        { timeUTC: "13:20", name: "언데드 침략 (Undead)", desc: "연맹 성채 방어 & 병력 지원", type: "defence"}
      ]
    },
    { 
      dayName: "금요일 (Fri)", 
      themeTitle: "드래곤 언어 보석·영광의 인장", 
      themeConsume: "드래곤 언어 보석(드래곤 캐슬), 영광의 인장(노란색 용 인형)", 
      events: [
        { timeUTC: "12:00", name: "파멸의 전장 (OW)", desc: "100% 안전 전장 맞대결! 약 4만 점 목표", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "연맹 파티 (Party)", desc: "연맹 영토 모닥불 만찬 & 선물", type: "party"}
      ]
    },
    { 
      dayName: "토요일 (Sat)", 
      themeTitle: "4가지 돌", 
      themeConsume: "재능(빨간 돌), 룬(초록 돌·노란 돌), 토템(파란 돌), 성석(보라색 돌)", 
      events: [
        { timeUTC: "12:00", name: "왕들의 전쟁 개시 (CoL)", desc: "T1 텐트 채우기 & 성당 무료 부활, 성채는 마법 숲 밖이 기본", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10}
      ]
    },
    { 
      dayName: "일요일 (Sun)", 
      themeTitle: "연구·건축·훈련 가속", 
      themeConsume: "연구·건축·훈련 가속, C30 이상은 별자리·영광의 비적 추가", 
      events: [
        { timeUTC: "10:00", name: "CoL 왕좌 쟁탈 종료", desc: "19:00 KST 전쟁 종료 및 보상 결산", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10}
      ]
    }
  ],
  nonAce: [
    { 
      dayName: "월요일 (Mon)", 
      themeTitle: "영웅 업그레이드·모집", 
      themeConsume: "영웅 업그레이드, 인연 꽃 선물, 영웅 모집 아이템 획득", 
      events: [
        { timeUTC: "-", name: "연맹 시련 1일차 (3회 트라이)", desc: "매주 월~수 진행 · 보스 누적 점수 (개인/연맹/서버 보상)", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "지옥의 문 (Gate)", desc: "30분 진행. 집결 한 번에 5분이라 실제로는 25분 정도", type: "gate", minutes: 30}
      ]
    },
    { 
      dayName: "화요일 (Tue)", 
      themeTitle: "가속·룬·성석", 
      themeConsume: "가속(건물·연구·채집·훈련), 룬(초록 돌·노란 돌), 성석(보라 돌)", 
      events: [
        { timeUTC: "-", name: "연맹 시련 2일차 (3회 트라이)", desc: "매주 월~수 진행 · 매일 3회 도전 기회 소진 필수", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:20", name: "연맹 파티 (Party)", desc: "연맹 영토 모닥불 만찬 & 선물", type: "party"},
        { timeUTC: "13:45", name: "연맹 수호전 (Defence)", desc: "연 뒤 5분쯤 지나 몬스터 출몰", type: "defence"}
      ]
    },
    { 
      dayName: "수요일 (Wed)", 
      themeTitle: "장비·금단의 보물", 
      themeConsume: "장비(빨간 돌), 괴담/은 보물상자 열기(금단의 보물·소장품 등 능력치 아이템을 얻으면 점수)", 
      events: [
        { timeUTC: "-", name: "연맹 시련 3일차 (오늘 마감!)", desc: "월~수 연맹 시련 마지막 날 · 남은 3회 트라이 완료 필수", type: "gate"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "-", name: "행운의 뒤집기 1일차", desc: "무료 코인 6개 챙기기 & 수요일 22시 연맹 이벤트 휴식", type: "party"}
      ]
    },
    { 
      dayName: "목요일 (Thu)", 
      themeTitle: "드래곤&토템", 
      themeConsume: "드래곤 코인(파랑=군사 포인트, 빨강=내정 포인트, 고급 드래곤 코인), 토템(파란 돌)", 
      events: [
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:20", name: "지옥의 문 (Gate)", desc: "30분 진행. 집결 한 번에 5분이라 실제로는 25분 정도", type: "gate", minutes: 30},
        { timeUTC: "13:45", name: "연맹 수호전 (Defence)", desc: "연 뒤 5분쯤 지나 몬스터 출몰", type: "defence"}
      ]
    },
    { 
      dayName: "금요일 (Fri)", 
      themeTitle: "드래곤 언어 보석·영광의 인장", 
      themeConsume: "드래곤 언어 보석(드래곤 캐슬), 영광의 인장(노란색 용 인형)", 
      events: [
        { timeUTC: "12:00", name: "파멸의 전장 (OW)", desc: "100% 안전 전장 맞대결! 약 4만 점 목표", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10},
        { timeUTC: "13:15", name: "연맹 파티 (Party)", desc: "연맹 영토 모닥불 만찬 & 선물", type: "party"}
      ]
    },
    { 
      dayName: "토요일 (Sat)", 
      themeTitle: "다이아몬드 소비", 
      themeConsume: "다이아몬드, 빙원(곡괭이, 4주에 한 번)", 
      events: [
        { timeUTC: "10:00", name: "SvS 전서버 원정 개시", desc: "24시간 쉴드 필수! 홀수 시간 다이아 파밍 (T1 공성차)", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10}
      ]
    },
    { 
      dayName: "일요일 (Sun)", 
      themeTitle: "드래곤 스킬·다이아몬드·호크룩스", 
      themeConsume: "드래곤 스킬 업그레이드(드래곤 결정석), 다이아몬드, 호크룩스(혼기), 빙원(곡괭이, 4주에 한 번)", 
      events: [
        { timeUTC: "10:00", name: "SvS 전서버 원정 종료", desc: "19:00 KST 원정 종료 및 쉴드 해제 주의", type: "ow"},
        { timeUTC: "13:00", name: "토벌 집중 (H.F)", desc: "몬스터 거점 랠리 집중 사냥. 10분 정도", type: "hf", minutes: 10}
      ]
    }
  ]
};

// 주간 영웅 이벤트. members 는 그 주에 돌아가며 열리는 게임 이벤트 이름(게임 표기와 같게). 새로 확인되면 여기에 더한다.
const WEEK_GROUPS = {
  ace: { id: "groupAce", name: "에이스 이벤트", heroes: "보이드·모니카·에르보시아·카오스·리오라", members: [] },
  nonAce: { id: "groupNonAce", name: "논에이스 이벤트", heroes: "노리스·이반·패티·안젤리타·셀리우스", members: ["드래곤&토템"] },
};

const mod = (n, m) => ((n % m) + m) % m;
const pad2 = n => String(n).padStart(2, "0");

function mondayOf(ms) {
  const day = Math.floor(ms / DAY) * DAY;
  return day - mod(new Date(day).getUTCDay() - 1, 7) * DAY;
}

function isAceWeek(ms) {
  return mod(Math.round((mondayOf(ms) - ANCHOR) / WEEK), 2) === 1;
}

// 그 주에 열리는 대결·총동원 목록. 없는 주는 빈 배열.
function allianceEventsOf(ms) {
  const monday = mondayOf(ms), out = [];
  const hit = c => mod(Math.round((monday - c.anchor) / WEEK), c.every) === 0;
  if (hit(DUEL)) out.push({ id: "duel", name: "연맹 대결" });
  if (hit(SHOWDOWN)) out.push({ id: "showdown", name: "연맹 총동원" });
  return out;
}

// 그 주의 영웅 이벤트 묶음: 오늘 테마와, 등록된 이벤트 중 묶음에 속하고 아직 안 끝난 것
function weekGroupOf(ms, events) {
  const key = isAceWeek(ms) ? "ace" : "nonAce", group = WEEK_GROUPS[key];
  const dow = mod(new Date(ms).getUTCDay() - 1, 7);
  const members = (events || []).filter(ev => group.members.includes(ev.name) && (!ev.end_at || Date.parse(ev.end_at) > ms));
  return { ...group, days: SCHEDULE_DATA[key], dow, members, today: members.map(ev => ev.name).join(", ") || SCHEDULE_DATA[key][dow].themeTitle, end: Math.floor(ms / DAY) * DAY + DAY };
}

// 다음에 대결·총동원이 열리는 주
function nextAllianceWeek(ms) {
  for (let i = 1; i <= 8; i++) {
    const monday = mondayOf(ms) + i * WEEK, events = allianceEventsOf(monday);
    if (events.length) return { monday, events };
  }
  return null;
}

// 화면 시차로 본 '하루' 동안 시각이 정해진 일정 (dayShift: 0 오늘, 1 내일)
function timedEventsOf(ms, offset, dayShift = 0) {
  const localDay = Math.floor((ms + offset * HOUR) / DAY) + dayShift;
  const out = [];
  for (let d = -1; d <= 2; d++) {
    const day = Math.floor(ms / DAY) * DAY + d * DAY;
    const week = SCHEDULE_DATA[isAceWeek(day) ? "ace" : "nonAce"];
    for (const ev of week[mod(new Date(day).getUTCDay() - 1, 7)].events) {
      if (ev.timeUTC === "-") continue;
      const [h, m] = ev.timeUTC.split(":").map(Number);
      const at = day + h * HOUR + m * 60000;
      if (Math.floor((at + offset * HOUR) / DAY) === localDay) out.push({ ...ev, at });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

// 일정이 끝나는 시각. 걸리는 시간(minutes)을 모르는 일정은 30분으로 본다
const endOf = ev => ev.at + (ev.minutes || 30) * 60000;

// 지금 진행 중인 것들 (서버 날짜 기준). guide 는 가이드 화면의 항목 id
function runningNow(ms) {
  const dow = mod(new Date(ms).getUTCDay() - 1, 7), day = Math.floor(ms / DAY) * DAY, out = [];
  if (dow >= 3 && dow <= 5) {
    const slot = Math.floor(new Date(ms).getUTCHours() / 8);
    out.push({ name: `왕자의 전쟁 ${slot + 1}회차`, end: day + (slot + 1) * 8 * HOUR, guide: "prince" });
  }
  if (dow <= 2) out.push({ name: `연맹 시련 ${dow + 1}일차 · 오늘 3회`, end: day + DAY, guide: "alliance" });
  if (!isAceWeek(ms) && dow >= 2 && dow <= 4) {
    out.push({ name: `행운의 뒤집기 ${dow - 1}일차`, end: day + (5 - dow) * DAY, guide: "heroes" });
  }
  for (const ev of allianceEventsOf(ms)) {
    out.push({ name: ev.name, end: mondayOf(ms) + WEEK, guide: "alliance" });
  }
  return out;
}

// 왕들의 전쟁: 정상 대결. 8라운드 시즌이고 한 라운드는 2주(첫 주 토요일이 전투). 5라운드가 2027-01-04 09:00 KST에 끝나는 게임 화면으로 계산
const COL_SEASON = { start: Date.parse("2026-10-26T00:00:00Z"), rounds: 8 };

// 지금 시즌의 라운드. 시즌이 끝나면 다음 시즌 날짜를 모르므로 null
function colSeasonOf(ms) {
  const round = Math.floor((ms - COL_SEASON.start) / (2 * WEEK)) + 1;
  if (round < 1 || round > COL_SEASON.rounds) return null;
  return { round, rounds: COL_SEASON.rounds, roundEnd: COL_SEASON.start + round * 2 * WEEK, end: COL_SEASON.start + COL_SEASON.rounds * 2 * WEEK };
}

// ── 지난 이벤트 기록 (history.json) ──
// 열린 때: 시작을 알면 시작, 모르면 끝난 때, 둘 다 모르면 처음 본 때
const runAt = run => Date.parse(run.start_at || run.end_at || run.seen_at);

// 작년 이맘때(앞뒤로 1주 전 ~ 한 달 뒤) 열렸던 계절·기념일 이벤트
function lastYearSoon(history, ms) {
  return (history || []).filter(ev => ev.category === "season").flatMap(ev => {
    const run = ev.runs.find(r => { const gap = runAt(r) + 365 * DAY - ms; return gap > -WEEK && gap < 30 * DAY; });
    return run ? [{ ev, run }] : [];
  });
}

// 열린 때 사이의 간격(일), 최신순
function runGaps(runs) {
  const list = runs.map(runAt).sort((a, b) => b - a);
  return list.slice(1).map((v, i) => Math.round((list[i] - v) / DAY));
}

function dragonDay(ms) {
  return mod(Math.floor((ms - DRAGON_ANCHOR) / DAY), 3) + 1;
}

// 마감 임박: 48시간 안에 끝나는 이벤트. important 표시가 있으면 먼저, 그다음 마감 순
function dueSoon(events, ms, limit = 3) {
  return (events || [])
    .map(ev => ({ ev, end: ev.end_at ? Date.parse(ev.end_at) : null, start: ev.start_at ? Date.parse(ev.start_at) : null }))
    .filter(x => x.end && x.end > ms && x.end - ms <= 2 * DAY && !(x.start && x.start > ms))
    .sort((a, b) => (b.ev.important ? 1 : 0) - (a.ev.important ? 1 : 0) || a.end - b.end)
    .slice(0, limit)
    .sort((a, b) => a.end - b.end);
}
