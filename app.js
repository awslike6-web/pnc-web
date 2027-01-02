// PnC 연맹 일정 화면. 데이터와 날짜 계산은 schedule.js, 등록된 이벤트는 events.json(봇이 동기화)
const $ = id => document.getElementById(id);
const VIEWS = ["home", "week", "events", "guide"];
const TZ_LIST = [["KST", 9], ["UTC", 0], ["JST", 9], ["MSK", 3], ["CST/SGT", 8], ["CET", 1], ["EST", -5], ["PST", -8]];
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const CATEGORIES = [["all", "전체"], ["week", ""], ["alliance", "연맹"], ["personal", "개인"], ["season", "기념일"]];

// 늘 열리는 이벤트. 우리 연맹이 시각을 정하거나 요일이 고정이라 남은 시간을 표시하지 않는다.
const REGULAR_EVENTS = [
  { id: "regPrince", name: "왕자의 전쟁", category: "personal", when: "목·금·토, 8시간마다 미션 변경", summary: "회차마다 나온 미션의 재료로 포인트를 모읍니다. 진품·드래곤 결정석, 연구, 훈련 등 날마다 다릅니다.", rewards: "5단계까지 다이아 1,800과 별하늘 영웅 선택 카드 2장. 랭킹 보상은 최소 점수를 넘겨야 합니다(진품 미션 800,000점)" },
  { id: "regGate", name: "지옥의 문", category: "alliance", when: "우리 연맹이 정한 시각 (이번 주 시간표 참고)", summary: "R4 이상이 열고, 연맹원 집결로 지옥 사신을 처치합니다. 30분 동안 열리는데 집결 한 번에 5분이 걸려 실제로는 25분 정도입니다. 참여하면 71시간 쿨타임이 있고, 연맹을 나갔다 돌아오면 다시 참여할 수 없습니다." },
  { id: "regDefence", name: "연맹 수호전", category: "alliance", when: "우리 연맹이 정한 시각 (이번 주 시간표 참고)", summary: "Lv15 이상 연맹이 참여하고 모집관·외교관이 엽니다. 연 뒤 5분쯤 지나 몬스터가 나옵니다. 일반 몬스터(노란 링 10개)와 보스(빨간 링 1개)가 번갈아 나오고, 다 처치해야 다음 단계로 넘어갑니다. 마지막 단계까지 잡는 것이 목표입니다. 부상과 사망이 없습니다.", actions: ["일반 몬스터: 강한 사람은 2~4개, 약한 사람은 파티를 짜서 1개씩 맡기", "한 번 공격 가는 데 30초가 걸리니 빈 시간 없이 바로 다음 몬스터로 보내기"], rewards: "처치한 몬스터 수에 따라 보상" },
];

let tzName = localStorage.getItem("pnc_tz_name") || "KST";
let tzOffset = Number(localStorage.getItem("pnc_tz_offset") ?? 9);
let viewedWeek = mondayOf(Date.now());
let eventData = null;
let historyData = [];
let category = "all";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const local = ms => new Date(ms + tzOffset * HOUR);
const fmtTime = ms => `${pad2(local(ms).getUTCHours())}:${pad2(local(ms).getUTCMinutes())}`;
const fmtDate = ms => `${local(ms).getUTCMonth() + 1}/${local(ms).getUTCDate()}(${WEEKDAYS[local(ms).getUTCDay()]})`;
const localDay = ms => Math.floor((ms + tzOffset * HOUR) / DAY);

// 오늘이면 시각만, 다른 날이면 날짜까지
function fmtUntil(ms, now) {
  return localDay(ms) === localDay(now) ? fmtTime(ms) : `${fmtDate(ms)} ${fmtTime(ms)}`;
}

function fmtRemain(ms) {
  const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  if (d) return `${d}일 ${h}시간`;
  return h ? `${h}시간 ${m % 60}분` : `${m}분`;
}

// ── 머리글·시간대 ──
function renderHeader(now) {
  $("todayTitle").textContent = `${fmtDate(now)} ${fmtTime(now)}`;
  $("weekTitle").textContent = isAceWeek(now) ? "에이스 로드 주간 (보이드/모니카)" : "논에이스 주간 (노리스/이반)";
}

function renderTzOptions() {
  const known = TZ_LIST.some(([n, o]) => n === tzName && o === tzOffset);
  const list = known ? TZ_LIST : [...TZ_LIST, [tzName, tzOffset]];
  $("tzSelect").innerHTML = list.map(([n, o]) =>
    `<option value="${esc(n)}|${o}" ${n === tzName && o === tzOffset ? "selected" : ""}>${esc(n)} (${o >= 0 ? "+" : ""}${o})</option>`
  ).join("") + `<option value="custom">직접 입력</option>`;
}

function onTzChange(value) {
  if (value === "custom") {
    const num = Number(prompt("UTC와의 시차를 숫자로 입력하세요 (-12 ~ 14)", "9") || NaN);
    if (num >= -12 && num <= 14) [tzName, tzOffset] = [`UTC${num >= 0 ? "+" : ""}${num}`, num];
  } else {
    const [n, o] = value.split("|");
    [tzName, tzOffset] = [n, Number(o)];
  }
  localStorage.setItem("pnc_tz_name", tzName);
  localStorage.setItem("pnc_tz_offset", tzOffset);
  renderTzOptions();
  renderAll();
}

// ── 첫 화면 ──
function renderHome(now) {
  const running = runningNow(now), group = weekGroupOf(now, eventData?.events);
  $("nowList").innerHTML = `<a class="row" href="#events/${group.id}"><span class="row-main">${esc(group.name)}<small>오늘 ${esc(group.today)}</small></span><span class="row-side">${fmtUntil(group.end, now)}까지</span></a>`
    + running.map(r =>
    `<a class="row" href="#guide/${r.guide}"><span class="row-main">${esc(r.name)}</span><span class="row-side">${fmtUntil(r.end, now)}까지</span></a>`).join("");

  // 오늘 것이 모두 끝나면 내일 일정을 보여 준다
  const over = ev => endOf(ev) <= now;
  let list = timedEventsOf(now, tzOffset), tomorrow = false;
  if (!list.some(ev => !over(ev))) { list = timedEventsOf(now, tzOffset, 1); tomorrow = true; }
  const next = list.find(ev => ev.at > now);
  $("todayHead").textContent = tomorrow ? "내일 우리 연맹" : "오늘 우리 연맹";
  $("todayList").innerHTML = list.map(ev => `
    <div class="row ${over(ev) ? "is-over" : ""} ${ev === next ? "is-next" : ""}">
      <span class="row-time">${fmtTime(ev.at)}</span><span class="row-main">${esc(ev.name)}</span>
      <span class="row-side">${over(ev) ? "끝" : ev.at <= now ? (ev.minutes ? `${fmtTime(endOf(ev))}까지` : "진행 중") : ev === next ? `${fmtRemain(ev.at - now)} 뒤` : ""}</span>
    </div>`).join("") || `<p class="hint">정해진 일정이 없습니다.</p>`;
  // 토벌 집중 뒤의 연맹 일정은 그날 상황에 맞춰 움직인다
  const hunt = list.findIndex(ev => ev.type === "hf");
  if (hunt >= 0 && hunt < list.length - 1) $("todayList").innerHTML += `<p class="hint">토벌 집중 뒤 일정은 상황에 따라 시각이 조금 달라질 수 있습니다.</p>`;

  const due = dueSoon(eventData?.events, now);
  $("dueList").innerHTML = due.map(({ ev, end }) => `
    <a class="row" href="#events/${esc(ev.id)}">
      <span class="row-main">${esc(ev.name)}${ev.actions?.[0] ? `<small>${esc(ev.actions[0])}</small>` : ""}</span>
      <span class="row-side ${end - now < 6 * HOUR ? "is-urgent" : ""}">${fmtUntil(end, now)}<small>${fmtRemain(end - now)} 남음</small></span>
    </a>`).join("") || `<p class="hint">이틀 안에 끝나는 등록된 이벤트가 없습니다.</p>`;
}

// ── 이번 주 ──
function renderWeek(now) {
  const monday = viewedWeek, ace = isAceWeek(monday), events = allianceEventsOf(monday), next = nextAllianceWeek(monday);
  const label = evs => evs.map(e => e.name).join(", ");
  const dayLabel = ms => `${new Date(ms).getUTCMonth() + 1}/${new Date(ms).getUTCDate()}`;
  $("datePicker").value = `${new Date(monday).getUTCFullYear()}-${pad2(new Date(monday).getUTCMonth() + 1)}-${pad2(new Date(monday).getUTCDate())}`;
  const today = localDay(now), isThisWeek = monday <= today * DAY && today * DAY < monday + WEEK;
  $("weekInfo").innerHTML = `
    <div><strong>${dayLabel(monday)} ~ ${dayLabel(monday + 6 * DAY)}</strong> · ${ace ? "에이스 로드 주간" : "논에이스 주간"}</div>
    <div>대결·총동원: <strong>${label(events) || "없음"}</strong>${next ? ` · 다음 ${dayLabel(next.monday)} 주 ${label(next.events)}` : ""}</div>
    ${isThisWeek ? `<div>드래곤 캐슬: ${dragonDay(now)}일차 (3일마다 리셋)</div>` : ""}`;
  $("weekList").innerHTML = SCHEDULE_DATA[ace ? "ace" : "nonAce"].map((day, i) => {
    const date = monday + i * DAY, isToday = date / DAY === today;
    return `
      <details class="fold ${isToday ? "is-today" : ""}" ${isToday ? "open" : ""}>
        <summary><span>${dayLabel(date)} ${esc(day.dayName.split(" ")[0])}${isToday ? " · 오늘" : ""}</span><small>${esc(day.themeTitle)}</small></summary>
        <div class="fold-body">
          <p class="hint">할 일·재료: ${esc(day.themeConsume)}</p>
          ${day.events.map(ev => {
            const [h, m] = ev.timeUTC.split(":").map(Number);
            const time = ev.timeUTC === "-" ? "종일" : fmtTime(date + h * HOUR + m * 60000);
            return `<div class="row"><span class="row-time">${time}</span><span class="row-main">${esc(ev.name)}<small>${esc(ev.desc)}</small></span></div>`;
          }).join("")}
        </div>
      </details>`;
  }).join("");
}

// ── 전체 이벤트 ──
const groupOf = ev => (ev.category === "alliance" || ev.category === "season" ? ev.category : "personal");
const isChecked = key => localStorage.getItem(`pnc_shot_${key}`) === "1";

function renderEvents(now) {
  const query = $("eventSearch").value.trim().toLowerCase();
  const live = (eventData?.events || [])
    .map(ev => ({ ...ev, start: ev.start_at ? Date.parse(ev.start_at) : null, end: ev.end_at ? Date.parse(ev.end_at) : null }))
    .filter(ev => !ev.end || ev.end > now)
    .sort((a, b) => (a.end ?? a.start ?? Infinity) - (b.end ?? b.start ?? Infinity));
  const all = [...live, ...REGULAR_EVENTS], group = weekGroupOf(now, eventData?.events);
  const inCategory = (ev, id) => id === "all" || (id === "week" ? group.members.some(m => m.id === ev.id) : groupOf(ev) === id);
  const list = all.filter(ev => inCategory(ev, category)
    && (!query || [ev.name, ev.summary, ev.rewards, ...(ev.actions || [])].join(" ").toLowerCase().includes(query)));

  $("eventChips").innerHTML = CATEGORIES.map(([id, name]) =>
    `<button type="button" data-cat="${id}" class="${id === category ? "active" : ""}">${id === "week" ? group.name : `${name} ${all.filter(ev => inCategory(ev, id)).length}`}</button>`).join("");
  $("eventUpdated").textContent = (eventData?.updated_at ? `마지막 등록 ${fmtDate(Date.parse(eventData.updated_at))} ${fmtTime(Date.parse(eventData.updated_at))}. ` : "")
    + "디스코드 스크린샷 채널에 이벤트 화면을 올리면 봇이 다음에 실행될 때 여기에 추가합니다. 몇 시간 걸릴 수 있으니 찍은 직후에 올려 주세요.";

  const card = ev => {
    const upcoming = ev.start && ev.start > now;
    const side = upcoming ? `${fmtUntil(ev.start, now)} 시작` : ev.end ? `${fmtUntil(ev.end, now)}까지` : ev.when ? "상시" : "마감 미확인";
    const key = String(ev.id || "").replace(/[^a-zA-Z0-9]/g, "");
    const rules = (ev.point_rules || []).map(r => `<tr><td>${esc(r.task)}</td><td>${esc(r.points)}</td></tr>`).join("");
    return `
      <details class="fold" id="event-${key}">
        <summary><span>${esc(ev.name)}${ev.confidence === "low" ? " (불확실)" : ""}</span><small class="${ev.end && ev.end - now < 6 * HOUR ? "is-urgent" : ""}">${side}</small></summary>
        <div class="fold-body">
          ${ev.end && !upcoming ? `<p>${fmtRemain(ev.end - now)} 남음</p>` : ""}
          ${ev.when ? `<p>${esc(ev.when)}</p>` : ""}
          ${ev.summary ? `<p>${esc(ev.summary)}</p>` : ""}
          ${(ev.actions || []).map((a, i) => `<label class="check"><input type="checkbox" data-check="${key}_${i}" ${isChecked(`${key}_${i}`) ? "checked" : ""}><span>${esc(a)}</span></label>`).join("")}
          ${ev.save_items?.length ? `<p class="is-urgent">아끼기: ${ev.save_items.map(esc).join(", ")}</p>` : ""}
          ${ev.rewards ? `<p>보상: ${esc(ev.rewards)}</p>` : ""}
          ${rules ? `<table class="rules">${rules}</table>` : ""}
          ${ev.needs_check ? `<p class="is-urgent">확인 필요: ${esc(ev.needs_check)}</p>` : ""}
          ${ev.time_basis ? `<p class="hint">시각 근거: ${esc(ev.time_basis)}</p>` : ""}
          <button type="button" class="feedback-btn" data-feedback="이벤트 > ${esc(ev.name)}">수정 제안</button>
        </div>
      </details>`;
  };

  // 에이스·논에이스 이벤트는 한 묶음으로 맨 위에 보여 준다
  const inGroup = ev => group.members.some(m => m.id === ev.id);
  const members = list.filter(inGroup);
  const groupHit = !query || members.length || `${group.name} ${group.heroes} ${group.days.map(d => d.themeTitle).join(" ")}`.toLowerCase().includes(query);
  const groupHtml = ["all", "week"].includes(category) && groupHit ? `
    <details class="fold is-group" id="event-${group.id}" ${category === "week" || query ? "open" : ""}>
      <summary><span>${esc(group.name)}<small>${esc(group.heroes)}</small></span><small>오늘 ${esc(group.today)}</small></summary>
      <div class="fold-body">
        ${members.map(card).join("")}
        <div>${group.days.map((d, i) => `<div class="row ${i === group.dow ? "is-next" : ""}"><span class="row-time">${esc(d.dayName[0])}</span><span class="row-main">${esc(d.themeTitle)}<small>${esc(d.themeConsume)}</small></span><span class="row-side">${i === group.dow ? "오늘" : ""}</span></div>`).join("")}</div>
      </div>
    </details>` : "";
  $("eventList").innerHTML = groupHtml + list.filter(ev => !groupHtml || !inGroup(ev)).map(card).join("")
    || `<p class="hint">찾는 이벤트가 없습니다.</p>`;
  renderLongSeason(now, query);
  renderHistory(now, query);
}

// 몇 달씩 이어지는 시즌
function renderLongSeason(now, query) {
  const col = colSeasonOf(now), scarlet = (eventData?.events || []).find(ev => ev.name.includes("스칼렛의 기원"));
  const row = (href, name, note, side) => `<a class="row" href="${href}"><span class="row-main">${esc(name)}<small>${esc(note)}</small></span><span class="row-side">${side}</span></a>`;
  const rows = [
    col && row("#guide/war", "왕들의 전쟁: 정상 대결", `${col.round}라운드 / ${col.rounds}라운드, 이번 라운드 ${fmtDate(col.roundEnd)}까지`, `${fmtDate(col.end)}까지`),
    scarlet && row(`#events/${esc(scarlet.id)}`, scarlet.name, scarlet.summary, scarlet.end_at ? `${fmtDate(Date.parse(scarlet.end_at))}까지` : "끝나는 날 미확인"),
  ].filter(Boolean);
  $("longSeason").innerHTML = rows.length && !query ? `<section class="panel"><h2>긴 시즌</h2>${rows.join("")}</section>` : "";
}

// 지난 이벤트: 이름별로 한 줄, 펼치면 열렸던 날짜와 준비물
function renderHistory(now, query) {
  const ymd = ms => `${local(ms).getUTCFullYear()}. ${fmtDate(ms)}`;
  const when = r => r.start_at && r.end_at ? `${ymd(Date.parse(r.start_at))} ~ ${fmtDate(Date.parse(r.end_at))}` : r.end_at ? `${ymd(Date.parse(r.end_at))} 끝남` : `${ymd(runAt(r))} 진행 중이었음`;
  const soon = query ? [] : lastYearSoon(historyData, now);
  $("lastYear").innerHTML = soon.length ? `<section class="panel"><h2>작년 이맘때</h2>${soon.map(({ ev, run }) =>
    `<div class="row"><span class="row-main">${esc(ev.name)}<small>${esc(ev.save_items?.length ? `모을 것: ${ev.save_items.join(", ")}` : ev.summary || "")}</small></span><span class="row-side">${when(run)}</span></div>`).join("")}</section>` : "";

  const list = historyData.filter(ev => !query || [ev.name, ev.summary, ev.rewards].join(" ").toLowerCase().includes(query))
    .sort((a, b) => runAt(b.runs[0]) - runAt(a.runs[0]));
  const wasOpen = $("event-history")?.open;
  $("historyBox").innerHTML = list.length ? `
    <details class="fold" id="event-history" ${query || wasOpen ? "open" : ""}>
      <summary><span>지난 이벤트</span><small>${list.length}개</small></summary>
      <div class="fold-body">${list.map(ev => {
        const gaps = runGaps(ev.runs);
        return `<details class="fold"><summary><span>${esc(ev.name)}</span><small>${fmtDate(Date.parse(ev.runs[0].end_at || ev.runs[0].seen_at))}${ev.runs.length > 1 ? ` · ${ev.runs.length}번` : ""}</small></summary>
          <div class="fold-body">
            ${ev.runs.map(r => `<p>${when(r)}</p>`).join("")}
            ${gaps.length ? `<p class="hint">기록된 간격: ${gaps.map(g => `${g}일`).join(", ")}</p>` : ""}
            ${ev.summary ? `<p>${esc(ev.summary)}</p>` : ""}
            ${ev.actions?.length ? `<p>할 일: ${ev.actions.map(esc).join(", ")}</p>` : ""}
            ${ev.save_items?.length ? `<p>모을 것: ${ev.save_items.map(esc).join(", ")}</p>` : ""}
            ${ev.rewards ? `<p>보상: ${esc(ev.rewards)}</p>` : ""}
            ${ev.point_rules?.length ? `<table class="rules">${ev.point_rules.map(r => `<tr><td>${esc(r.task)}</td><td>${esc(r.points)}</td></tr>`).join("")}</table>` : ""}
          </div></details>`;
      }).join("")}</div>
    </details>` : "";
}

// ── 가이드 ── (본문은 index.html, 시각과 진행 표시만 갱신)
function renderGuide(now) {
  const base = Math.floor(now / DAY) * DAY, running = runningNow(now);
  const range = (a, b) => `${fmtTime(base + a * HOUR)} ~ ${fmtTime(base + b * HOUR - 5 * 60000)} ${tzName}`;
  [1, 2, 3].forEach(n => {
    document.querySelector(`.time-slot-${n}`).textContent = range((n - 1) * 8, n * 8);
    $(`slotCard${n}`).classList.toggle("active-slot", running.some(r => r.name === `왕자의 전쟁 ${n}회차`));
  });
  document.querySelectorAll(".time-ow").forEach(el => { el.textContent = `${fmtTime(base + 12 * HOUR)} ${tzName}`; });
  const ids = allianceEventsOf(now).map(e => e.id);
  $("badge-active-duel").style.display = ids.includes("duel") ? "inline-block" : "none";
  $("badge-active-showdown").style.display = ids.includes("showdown") ? "inline-block" : "none";
  $("badge-active-trial").style.display = running.some(r => r.name.startsWith("연맹 시련")) ? "inline-block" : "none";
}

// ── 화면 전환: #home, #week, #events/이벤트id, #guide/항목 ──
function route() {
  const [name, target] = location.hash.slice(1).split("/");
  const view = VIEWS.includes(name) ? name : "home";
  VIEWS.forEach(v => { $(`view-${v}`).hidden = v !== view; });
  document.querySelectorAll(".bottom-nav a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${view}`));
  if (view === "events" && target) { category = "all"; $("eventSearch").value = ""; }
  renderAll();
  const el = target && $(`${view === "events" ? "event" : "guide"}-${target}`);
  if (el) { el.open = true; const parent = el.parentElement.closest("details"); if (parent) parent.open = true; el.scrollIntoView({ block: "start" }); } else window.scrollTo(0, 0);
}

function renderAll() {
  const now = Date.now();
  renderHeader(now);
  renderHome(now);
  renderWeek(now);
  renderEvents(now);
  renderGuide(now);
}

async function loadEvents() {
  try {
    const res = await fetch("events.json", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (!Array.isArray(data.events) || data.updated_at === eventData?.updated_at) return;
    eventData = data;
    route();
  } catch (e) {
    console.warn("events.json을 읽지 못했습니다", e);
  }
}

async function loadHistory() {
  try {
    const res = await fetch("history.json", { cache: "no-store" });
    if (!res.ok) return;
    historyData = ((await res.json()).events || []).filter(ev => ev.runs?.length);
    renderEvents(Date.now());
  } catch (e) {
    console.warn("history.json을 읽지 못했습니다", e);
  }
}

function showWeek(ms) {
  viewedWeek = mondayOf(ms);
  renderWeek(Date.now());
}

$("tzSelect").addEventListener("change", e => onTzChange(e.target.value));
$("btnPrevWeek").addEventListener("click", () => showWeek(viewedWeek - WEEK));
$("btnThisWeek").addEventListener("click", () => showWeek(Date.now()));
$("btnNextWeek").addEventListener("click", () => showWeek(viewedWeek + WEEK));
$("datePicker").addEventListener("change", e => { if (e.target.value) showWeek(Date.parse(`${e.target.value}T00:00:00Z`)); });
$("eventSearch").addEventListener("input", () => renderEvents(Date.now()));
$("eventChips").addEventListener("click", e => {
  if (e.target.dataset.cat) { category = e.target.dataset.cat; renderEvents(Date.now()); }
});
$("eventList").addEventListener("change", e => {
  if (e.target.dataset.check) localStorage.setItem(`pnc_shot_${e.target.dataset.check}`, e.target.checked ? "1" : "0");
});
window.addEventListener("hashchange", route);

renderTzOptions();
route();
loadEvents();
loadHistory();
// 펼쳐 둔 목록이 닫히지 않도록, 1분마다 머리글과 첫 화면만 새로 그린다
setInterval(() => { const now = Date.now(); renderHeader(now); renderHome(now); renderGuide(now); }, 60000);
setInterval(loadEvents, 10 * 60000);
