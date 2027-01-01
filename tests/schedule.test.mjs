// 실제 schedule.js 를 불러 주기와 '오늘' 계산을 확인한다. 실행: node --test tests/schedule.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL("../schedule.js", import.meta.url), "utf8"), ctx);
const at = s => Date.parse(s);
const plain = v => JSON.parse(JSON.stringify(v));

test("대결은 2주, 총동원은 4주 주기이고 없는 주도 있다", () => {
  const weeks = { "2026-12-14": ["showdown"], "2026-12-21": ["duel"], "2026-12-28": [], "2027-01-04": ["duel"], "2027-01-11": ["showdown"], "2027-01-18": ["duel"], "2027-01-25": [] };
  for (const [day, ids] of Object.entries(weeks)) {
    assert.deepEqual(plain(ctx.allianceEventsOf(at(`${day}T00:00:00Z`))).map(e => e.id), ids, day);
  }
  assert.equal(ctx.allianceEventsOf(at("2026-12-14T00:00:00Z"))[0].id, "showdown");
  assert.equal(ctx.allianceEventsOf(at("2027-01-11T00:00:00Z"))[0].name, "연맹 총동원");
});

test("12/31(목) 저녁 KST 의 오늘 일정과 진행 중 이벤트", () => {
  const now = at("2026-12-31T18:40:00+09:00");
  assert.deepEqual(plain(ctx.timedEventsOf(now, 9)).map(e => new Date(e.at).toISOString()),
    ["2026-12-31T13:00:00.000Z", "2026-12-31T13:20:00.000Z", "2026-12-31T13:45:00.000Z"]);
  const running = plain(ctx.runningNow(now));
  assert.deepEqual(running.map(r => r.name), ["왕자의 전쟁 2회차", "행운의 뒤집기 2일차"]);
  assert.equal(running[0].end, at("2027-01-01T01:00:00+09:00"));
  assert.equal(running[1].end, at("2027-01-02T09:00:00+09:00"));
});

test("09:00 KST 전 새벽에도 오늘은 화면 날짜 기준이다", () => {
  const now = at("2027-01-01T02:00:00+09:00"); // 금요일 새벽, 서버는 아직 목요일
  assert.equal(new Date(ctx.timedEventsOf(now, 9)[0].at).toISOString(), "2027-01-01T12:00:00.000Z");
  assert.equal(ctx.runningNow(now)[0].name, "왕자의 전쟁 3회차");
});

test("마감 임박은 중요 표시를 먼저 고르고 끝난 것은 뺀다", () => {
  const events = [
    { name: "끝남", end_at: "2026-12-31T09:00+09:00", important: true },
    { name: "보통1", end_at: "2027-01-01T09:00+09:00" }, { name: "보통2", end_at: "2027-01-01T09:00+09:00" },
    { name: "중요", end_at: "2027-01-01T21:00+09:00", important: true }, { name: "멀다", end_at: "2027-01-09T09:00+09:00", important: true },
  ];
  assert.deepEqual(plain(ctx.dueSoon(events, at("2026-12-31T19:00:00+09:00"), 2)).map(x => x.ev.name), ["보통1", "중요"]);
});

test("논에이스 묶음에 드래곤&토템이 들어가고, 끝나면 그날 테마로 돌아간다", () => {
  const events = [{ id: "a", name: "드래곤&토템", end_at: "2027-01-01T09:00+09:00" }, { id: "b", name: "군대 확장", end_at: "2027-01-01T09:00+09:00" }];
  const now = ctx.weekGroupOf(at("2026-12-31T22:50:00+09:00"), events);
  assert.deepEqual([now.name, now.today, now.members.length], ["논에이스 이벤트", "드래곤&토템", 1]);
  assert.equal(ctx.weekGroupOf(at("2027-01-01T09:01:00+09:00"), events).today, "드래곤 언어 보석·영광의 인장");
  assert.equal(ctx.weekGroupOf(at("2027-01-05T12:00:00+09:00"), events).name, "에이스 이벤트");
});

test("논에이스 주간 화·목 수호전은 22:45 KST", () => {
  for (const day of ["2026-12-29", "2026-12-31"]) {
    const ev = plain(ctx.timedEventsOf(at(`${day}T12:00:00+09:00`), 9)).find(e => e.name.startsWith("연맹 수호전"));
    assert.equal(ev.at, at(`${day}T22:45:00+09:00`), day);
  }
});

test("토벌 집중은 10분, 지옥의 문은 30분, 걸리는 시간을 모르는 일정은 30분 뒤 끝난다", () => {
  const list = ctx.timedEventsOf(at("2026-12-31T12:00:00+09:00"), 9);
  const ends = Array.from(list, ev => vm.runInContext("endOf", ctx)(ev));
  assert.deepEqual(ends, [at("2026-12-31T22:10:00+09:00"), at("2026-12-31T22:50:00+09:00"), at("2026-12-31T23:15:00+09:00")]);
});

test("CoL 시즌은 2주씩 8라운드, 5라운드는 1/4 09:00에 끝나고 시즌 뒤에는 표시하지 않는다", () => {
  const now = ctx.colSeasonOf(at("2027-01-02T12:00:00+09:00"));
  assert.deepEqual([now.round, now.roundEnd, now.end], [5, at("2027-01-04T09:00:00+09:00"), at("2027-02-15T09:00:00+09:00")]);
  assert.equal(ctx.colSeasonOf(at("2027-01-04T09:00:00+09:00")).round, 6);
  assert.equal(ctx.colSeasonOf(at("2027-02-15T09:00:00+09:00")), null);
});

test("작년 이맘때는 계절 이벤트만, 열린 간격은 최신순", () => {
  const run = d => ({ start_at: null, end_at: `${d}T09:00+09:00`, seen_at: null });
  const history = [{ name: "겨울", category: "season", runs: [run("2027-01-04")] }, { name: "훈련", category: "personal", runs: [run("2027-01-04")] }];
  assert.deepEqual(Array.from(ctx.lastYearSoon(history, at("2027-12-20T00:00:00+09:00")), x => x.ev.name), ["겨울"]);
  assert.equal(ctx.lastYearSoon(history, at("2027-06-01T00:00:00+09:00")).length, 0);
  assert.deepEqual(plain(ctx.runGaps([run("2027-03-01"), run("2027-02-01"), run("2027-01-04")])), [28, 28]);
});
