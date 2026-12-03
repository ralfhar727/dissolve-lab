import test from "node:test";
import assert from "node:assert/strict";
import {
  idealSeconds,
  dissolveSeconds,
  analyseTrials,
  checkVariables,
  checkProcedure,
  checkHypothesis,
  checkApparatus,
  checkConclusion,
  checkEvaluation,
  trendDirection,
  procedureSteps,
  graphFeedback,
} from "../js/model.js";

const base = { temp: 25, particle: "granule", stir: "none", mass: 5, volume: 100 };

test("higher temperature dissolves faster", () => {
  const cold = idealSeconds({ ...base, temp: 10 });
  const room = idealSeconds({ ...base, temp: 25 });
  const warm = idealSeconds({ ...base, temp: 45 });
  const hot = idealSeconds({ ...base, temp: 60 });
  assert.ok(cold > room);
  assert.ok(room > warm);
  assert.ok(warm > hot);
});

test("smaller particles and more stirring dissolve faster", () => {
  const cube = idealSeconds({ ...base, particle: "cube" });
  const grain = idealSeconds(base);
  const powder = idealSeconds({ ...base, particle: "powder" });
  assert.ok(cube > grain);
  assert.ok(grain > powder);
  const still = idealSeconds(base);
  const slow = idealSeconds({ ...base, stir: "slow" });
  const fast = idealSeconds({ ...base, stir: "fast" });
  assert.ok(still > slow);
  assert.ok(slow > fast);
});

test("more mass takes longer and more water is slightly faster", () => {
  assert.ok(idealSeconds({ ...base, mass: 8 }) > idealSeconds(base));
  assert.ok(idealSeconds({ ...base, volume: 200 }) < idealSeconds(base));
});

test("jitter does not reverse the temperature order", () => {
  for (let seed = 1; seed < 40; seed += 1) {
    const rand = mulberry32(seed);
    const times = [10, 25, 45, 60].map((temp) => dissolveSeconds({ ...base, temp }, rand));
    assert.ok(times[0] > times[1]);
    assert.ok(times[1] > times[2]);
    assert.ok(times[2] > times[3]);
  }
});

test("fair subset is chosen when other trials change two factors", () => {
  const trials = [
    trial({ temp: 10, time: 200 }),
    trial({ temp: 25, time: 100 }),
    trial({ temp: 45, time: 40 }),
    trial({ temp: 60, time: 18, stir: "fast" }),
    trial({ temp: 25, time: 90, particle: "powder", stir: "fast" }),
  ];
  const analysis = analyseTrials(trials, "temp");
  assert.equal(analysis.ready, true);
  assert.equal(analysis.best.distinct, 3);
  assert.deepEqual(analysis.best.levels.map((level) => level.level), [10, 25, 45]);
  assert.equal(analysis.unused.length, 2);
  assert.equal(analysis.trend, "shorter");
});

test("a consistent non-default control is still a fair test", () => {
  const trials = [10, 25, 45].map((temp) => trial({ temp, stir: "slow", time: 80 }));
  const analysis = analyseTrials(trials, "temp");
  assert.equal(analysis.ready, true);
  assert.equal(analysis.best.controls.stir, "slow");
  assert.equal(analysis.unused.length, 0);
});

test("repeats are averaged", () => {
  const trials = [
    trial({ temp: 10, time: 200 }),
    trial({ temp: 10, time: 220 }),
    trial({ temp: 25, time: 100 }),
    trial({ temp: 45, time: 40 }),
  ];
  const analysis = analyseTrials(trials, "temp");
  assert.equal(analysis.best.levels[0].times.length, 2);
  assert.equal(analysis.best.levels[0].mean, 210);
});

test("variable placement follows the chosen factor", () => {
  const placement = {
    temp: "independent",
    particle: "controlled",
    stir: "controlled",
    time: "dependent",
    mass: "controlled",
    volume: "controlled",
    beaker: "controlled",
    type: "controlled",
  };
  assert.equal(checkVariables(placement, "temp").ok, true);
  const wrong = { ...placement, temp: "controlled", particle: "independent" };
  const result = checkVariables(wrong, "temp");
  assert.equal(result.ok, false);
  assert.ok(result.issues.some((issue) => issue.id === "temp"));
});

test("procedure rejects handling hot water before goggles", () => {
  const ids = procedureSteps("temp").map((step) => step.id);
  assert.equal(checkProcedure(ids, "temp").ok, true);
  const swapped = ids.slice();
  const pour = swapped.indexOf("pour");
  const goggles = swapped.indexOf("goggles");
  [swapped[pour], swapped[goggles]] = [swapped[goggles], swapped[pour]];
  const result = checkProcedure(swapped, "temp");
  assert.equal(result.ok, false);
  assert.match(result.problems.join(""), /護目鏡/);
});

test("hypothesis can be testable even when the prediction is false", () => {
  const wrong = checkHypothesis({
    factor: "temp",
    direction: "longer",
    because: "因為熱水會把糖粒包住，粒子不能離開。",
  });
  assert.equal(wrong.ok, true);
  const empty = checkHypothesis({ factor: "temp", direction: "shorter", because: "快" });
  assert.equal(empty.ok, false);
  const short = checkHypothesis({ factor: "temp", direction: "shorter", because: "粒子運動較快" });
  assert.equal(short.ok, true);
  assert.equal(short.quality, "strong");
  const strong = checkHypothesis({
    factor: "particle",
    direction: "shorter",
    because: "顆粒小，表面面積大，更多粒子同時與水接觸。",
  });
  assert.equal(strong.quality, "strong");
});

test("apparatus check requires a stirring rod only for the stirring inquiry", () => {
  const core = ["beaker", "cylinder", "thermometer", "stopwatch", "balance", "goggles", "sugar", "water"];
  assert.equal(checkApparatus(core, "temp").ok, true);
  assert.equal(checkApparatus(core, "stir").ok, false);
  assert.equal(checkApparatus(core.concat("rod"), "stir").ok, true);
  assert.equal(checkApparatus(core.concat("bunsen"), "temp").ok, false);
});

test("conclusion rejects 證明 and checks the claim against the trend", () => {
  const bad = checkConclusion({
    text: "時間由 200 秒變為 40 秒，證明我的假說正確。",
    supportChoice: "support",
    rateChoice: "faster",
    direction: "shorter",
    trend: "shorter",
  });
  assert.equal(bad.proves, true);
  assert.equal(bad.ok, false);
  const good = checkConclusion({
    text: "時間由 200 秒減至 40 秒，溶解速率變快。結果支持假說。",
    supportChoice: "support",
    rateChoice: "faster",
    direction: "shorter",
    trend: "shorter",
  });
  assert.equal(good.ok, true);
  const honest = checkConclusion({
    text: "我預測時間會延長，但時間由 200 秒減到 40 秒，結果不支持假說。",
    supportChoice: "reject",
    rateChoice: "faster",
    direction: "longer",
    trend: "shorter",
  });
  assert.equal(honest.ok, true);
});

test("evaluation requires the true statements and a real improvement", () => {
  const selected = ["eye", "cool", "mean"];
  assert.equal(checkEvaluation(selected, "每個條件重複三次再取平均值。").ok, true);
  assert.equal(checkEvaluation(selected.concat("once"), "每個條件重複三次再取平均值。").ok, false);
  assert.equal(checkEvaluation(selected, "沒有誤差，不用改進。").ok, false);
});

test("graph choice accepts a line or bar for temperature and rejects a pie", () => {
  assert.equal(graphFeedback("temp", "line").ok, true);
  assert.equal(graphFeedback("temp", "bar").ok, true);
  assert.equal(graphFeedback("temp", "pie").ok, false);
  assert.equal(graphFeedback("particle", "bar").ok, true);
  assert.equal(graphFeedback("particle", "line").ok, false);
});

test("trend direction follows sorted levels", () => {
  assert.equal(trendDirection([{ mean: 200 }, { mean: 100 }, { mean: 40 }]), "shorter");
  assert.equal(trendDirection([{ mean: 40 }, { mean: 90 }, { mean: 200 }]), "longer");
});

function trial(overrides) {
  return { temp: 25, particle: "granule", stir: "none", mass: 5, volume: 100, time: 90, ...overrides };
}

function mulberry32(seed) {
  let a = seed;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
