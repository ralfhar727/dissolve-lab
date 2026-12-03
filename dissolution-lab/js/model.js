/**
 * Pedagogical model for an S1 inquiry on rate of dissolving.
 * Times are not measurements from a particular experiment. They keep the
 * school-science relationships: higher temperature, greater surface area,
 * and stirring shorten the time needed for a fixed mass to dissolve.
 */

export const FACTOR_LABEL = {
  temp: "水的溫度",
  particle: "糖的顆粒大小",
  stir: "攪拌",
};

export const LEVELS = {
  temp: [10, 25, 45, 60],
  particle: ["cube", "granule", "powder"],
  stir: ["none", "slow", "fast"],
};

export const LEVEL_LABEL = {
  temp: {
    10: "10°C 冷水",
    25: "25°C 室溫水",
    45: "45°C 暖水",
    60: "60°C 熱水",
  },
  particle: {
    cube: "方糖（顆粒大，表面面積小）",
    granule: "砂糖",
    powder: "糖粉（顆粒小，表面面積大）",
  },
  stir: {
    none: "不攪拌",
    slow: "慢速攪拌",
    fast: "快速攪拌",
  },
};

export const LEVEL_SHORT = {
  temp: { 10: "10°C", 25: "25°C", 45: "45°C", 60: "60°C" },
  particle: { cube: "方糖", granule: "砂糖", powder: "糖粉" },
  stir: { none: "不攪拌", slow: "慢速", fast: "快速" },
};

export const ZONE_NAME = {
  independent: "自變數",
  dependent: "應變數",
  controlled: "控制變數",
};

export const VARIABLE_CARDS = [
  { id: "temp", text: "水的溫度" },
  { id: "particle", text: "糖的顆粒大小" },
  { id: "stir", text: "攪拌的情況" },
  { id: "time", text: "糖完全溶解所需的時間" },
  { id: "mass", text: "糖的質量" },
  { id: "volume", text: "水的體積" },
  { id: "beaker", text: "燒杯的大小" },
  { id: "type", text: "糖的種類（都是蔗糖）" },
];

export const APPARATUS = [
  { id: "beaker", name: "燒杯 250 cm³", blurb: "盛載水和糖", role: "required" },
  { id: "cylinder", name: "量筒 100 cm³", blurb: "量度水的體積", role: "required" },
  { id: "thermometer", name: "溫度計", blurb: "量度水溫", role: "required" },
  { id: "stopwatch", name: "秒錶", blurb: "量度溶解時間", role: "required" },
  { id: "balance", name: "電子天平", blurb: "量度糖的質量", role: "required" },
  { id: "goggles", name: "護目鏡", blurb: "保護眼睛", role: "required" },
  { id: "sugar", name: "方糖、砂糖和糖粉", blurb: "溶質", role: "required" },
  { id: "water", name: "不同溫度的水", blurb: "溶劑", role: "required" },
  { id: "rod", name: "玻璃棒", blurb: "攪拌", role: "stir" },
  { id: "spatula", name: "藥匙", blurb: "把糖移到天平或燒杯", role: "optional" },
  { id: "funnel", name: "漏斗", blurb: "引導液體流入細頸容器", role: "unused" },
  { id: "filter", name: "濾紙", blurb: "過濾不溶的固體", role: "unused" },
  { id: "evaporating", name: "蒸發皿", blurb: "把溶液蒸乾", role: "unused" },
  { id: "bunsen", name: "本生燈", blurb: "以火焰加熱", role: "unused" },
  { id: "microscope", name: "顯微鏡", blurb: "放大細小物體", role: "unused" },
];

export const UNUSED_REASON = {
  funnel: "漏斗用來把液體倒進細頸瓶。燒杯杯口很闊，今次不用漏斗。",
  filter: "濾紙用來過濾不溶的固體。糖會溶解，不是要把它濾出來。",
  evaporating: "蒸發皿用來把溶液蒸乾、取回溶質。今次要量度溶解所需的時間，不是蒸乾。",
  microscope: "顯微鏡用來放大細小物體。今次用肉眼觀察糖粒何時消失，並用秒錶計時。",
  bunsen: "本生燈的火焰難以把水維持在一個穩定溫度，而且較危險。本實驗用已經準備好的冷水、室溫水和熱水。",
};

export const EVAL_ITEMS = [
  {
    id: "eye",
    truth: true,
    text: "用肉眼判斷「糖粒完全消失」才按停秒錶，不同人可能按得稍早或稍晚。",
  },
  {
    id: "once",
    truth: false,
    text: "每個條件只做一次，結果就一定沒有偶然誤差。",
  },
  {
    id: "cool",
    truth: true,
    text: "熱水倒進燒杯後，如果等了一會才加糖，水溫可能已經下降。",
  },
  {
    id: "two",
    truth: false,
    text: "同時改變溫度和攪拌，仍然可以確定是哪一個因素令時間改變。",
  },
  {
    id: "mean",
    truth: true,
    text: "同一條件重複做，再取平均值，可以減低偶然誤差的影響。",
  },
  {
    id: "virtual",
    truth: false,
    text: "這是虛擬實驗，所以不用討論真實實驗的誤差和改進。",
  },
];

const PARTICLE_FACTOR = { cube: 3.15, granule: 1, powder: 0.36 };
const STIR_FACTOR = { none: 1, slow: 0.62, fast: 0.4 };

export function idealSeconds(cond) {
  const temp = numberOr(cond.temp, 25);
  const particle = cond.particle || "granule";
  const stir = cond.stir || "none";
  const mass = numberOr(cond.mass, 5);
  const volume = numberOr(cond.volume, 100);
  const tempFactor = Math.pow(1.7, (25 - temp) / 10);
  const massFactor = mass / 5;
  const volumeFactor = Math.pow(100 / volume, 0.35);
  return 96 * PARTICLE_FACTOR[particle] * STIR_FACTOR[stir] * tempFactor * massFactor * volumeFactor;
}

export function dissolveSeconds(cond, rand = Math.random) {
  const jitter = 0.97 + rand() * 0.06;
  return Math.max(8, Math.round(idealSeconds(cond) * jitter));
}

export function visualSeconds(simSeconds) {
  const t = Math.log(simSeconds / 12) / Math.log(320 / 12);
  const clamped = Math.min(1, Math.max(0, t));
  return 6 + clamped * 8;
}

export function recommendedControls(factor) {
  return {
    temp: factor === "temp" ? null : 25,
    particle: factor === "particle" ? null : "granule",
    stir: factor === "stir" ? null : "none",
    mass: 5,
    volume: 100,
  };
}

export function levelLabel(factor, level, short = false) {
  const table = short ? LEVEL_SHORT : LEVEL_LABEL;
  return table[factor][level] ?? String(level);
}

export function formatMean(n) {
  if (!Number.isFinite(n)) return "—";
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export function formatSeconds(n) {
  if (!Number.isFinite(n)) return "—";
  const s = Math.round(n);
  if (s < 60) return `${s} 秒`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m} 分 ${r} 秒（${s} 秒）` : `${m} 分（${s} 秒）`;
}

export function hypothesisClause(factor) {
  if (factor === "temp") return "如果水的溫度升高";
  if (factor === "particle") return "如果糖的顆粒變小（表面面積增大）";
  if (factor === "stir") return "如果攪拌更有力";
  return "如果改變因素";
}

export function directionWord(direction) {
  if (direction === "shorter") return "縮短";
  if (direction === "longer") return "延長";
  if (direction === "same") return "保持不變";
  return "（未選方向）";
}

export function hypothesisSentence(factor, direction, because) {
  const reason = (because || "").trim().replace(/[。．.]+$/u, "");
  return `${hypothesisClause(factor)}，那麼糖完全溶解所需的時間會${directionWord(direction)}，因為${reason || "（未寫原因）"}。`;
}

export function scoreReason(factor, because) {
  const t = (because || "").trim();
  if (t.length < 4) return "weak";
  if (factor === "temp") {
    const particle = /粒子|分子|微粒/.test(t);
    const motion = /快|動能|運動|擴散/.test(t);
    if (particle && motion) return "strong";
    if (particle || motion || /溫度|熱/.test(t)) return "partial";
    return "weak";
  }
  if (factor === "particle") {
    if (/表面面積|表面積|接觸/.test(t)) return "strong";
    if (/細|小|粉|面積/.test(t)) return "partial";
    return "weak";
  }
  if (factor === "stir") {
    if (/附近|濃|新鮮|擴散|接觸/.test(t)) return "strong";
    if (/攪|散|快/.test(t)) return "partial";
    return "weak";
  }
  return "weak";
}

export function checkHypothesis({ factor, direction, because }) {
  const quality = scoreReason(factor, because);
  const complete = Boolean(factor) && Boolean(direction) && (because || "").trim().length >= 4;
  return { complete, quality, ok: complete };
}

export function correctZone(cardId, factor) {
  if (cardId === "time") return "dependent";
  if (cardId === factor) return "independent";
  return "controlled";
}

function cardText(cardId) {
  return VARIABLE_CARDS.find((card) => card.id === cardId)?.text || cardId;
}

export function variableMessage(cardId, factor, got) {
  const want = correctZone(cardId, factor);
  if (got === want) return "";
  const text = cardText(cardId);
  if (!got) return `「${text}」還沒有分類。`;
  if (cardId === "time") return `「${text}」是你量度出來的結果，應放在應變數。`;
  if (cardId === factor) return `「${text}」是你刻意改變、用來測試假說的因素，應放在自變數。`;
  if (cardId === "temp" || cardId === "particle" || cardId === "stir") {
    return `今次探究的不是「${text}」。它要保持不變，應放在控制變數，否則測試不公平。`;
  }
  if (cardId === "mass") {
    return "每次試驗都用 5.0 g 糖。質量不同就無法把時間差別歸咎於自變數，所以糖的質量是控制變數。";
  }
  if (cardId === "volume") return "每次都用 100 cm³ 水。水的體積是控制變數。";
  if (cardId === "beaker") return "燒杯大小沒有改變。它可能影響散熱和觀察，所以是控制變數。";
  if (cardId === "type") {
    return "方糖、砂糖和糖粉都是蔗糖，種類沒有改變。糖的種類是控制變數；顆粒大小才是另一回事。";
  }
  return `「${text}」應放在${ZONE_NAME[want]}。`;
}

export function checkVariables(placement, factor) {
  const issues = [];
  for (const card of VARIABLE_CARDS) {
    const got = placement[card.id] || null;
    const message = variableMessage(card.id, factor, got);
    if (message) issues.push({ id: card.id, want: correctZone(card.id, factor), got, message });
  }
  return { ok: issues.length === 0, issues };
}

export function apparatusRequirement(item, factor) {
  if (item.role === "required") return "required";
  if (item.role === "stir") return factor === "stir" ? "required" : "optional";
  return item.role;
}

export function checkApparatus(selectedIds, factor) {
  const selected = new Set(selectedIds);
  const missing = [];
  const banned = [];
  const notes = [];
  for (const item of APPARATUS) {
    const need = apparatusRequirement(item, factor);
    const on = selected.has(item.id);
    if (need === "required" && !on) missing.push(item);
    if (item.role === "unused" && on) banned.push(item);
    if (item.id === "spatula" && !on) notes.push("藥匙可以不選：糖也可以直接從稱量紙倒進燒杯。");
    if (item.id === "rod" && factor !== "stir" && !on) {
      notes.push("今次預設不攪拌，玻璃棒可以不選。如果每組都用相同方法攪拌，測試仍然公平。");
    }
  }
  const messages = [
    ...missing.map((item) => `還未選擇${item.name}。它用來${item.blurb}。`),
    ...banned.map((item) => UNUSED_REASON[item.id]),
  ];
  return { ok: missing.length === 0 && banned.length === 0, missing, banned, notes, messages };
}

export function procedureSteps(factor) {
  const steps = [
    { id: "goggles", text: "戴上護目鏡" },
    { id: "mass", text: "用電子天平稱取 5.0 g 糖" },
    { id: "volume", text: "用量筒量取 100 cm³ 水" },
    { id: "pour", text: "把水倒入燒杯，用溫度計量度水溫" },
    { id: "add", text: "把糖倒入水中，同時按動秒錶" },
  ];
  if (factor === "stir") {
    steps.push({ id: "stir", text: "按該次設計攪拌（不攪、慢速或快速），直至看不見糖粒" });
  } else {
    steps.push({ id: "watch", text: "不要攪拌，觀察至看不見糖粒" });
  }
  steps.push(
    { id: "stop", text: "糖粒消失時停下秒錶，記錄時間" },
    { id: "repeat", text: "只改變自變數，其他因素保持不變，再做其他條件" },
    { id: "wash", text: "清洗儀器，抹乾桌面" },
  );
  return steps;
}

export function procedureRules(factor) {
  const mid = factor === "stir" ? "stir" : "watch";
  return [
    { before: "goggles", after: "pour", message: "應先戴上護目鏡，再處理水。" },
    { before: "mass", after: "add", message: "應先稱出 5.0 g 糖，再把糖倒進水中。" },
    { before: "volume", after: "pour", message: "應先用量筒量度體積，再把水倒入燒杯。" },
    { before: "pour", after: "add", message: "應先把水倒入燒杯並量度水溫，再加入糖。" },
    { before: "add", after: mid, message: "應在糖入水並開始計時之後，才繼續觀察或攪拌。" },
    { before: mid, after: "stop", message: "應看到糖完全溶解，才停下秒錶。" },
    { before: "stop", after: "repeat", message: "應先記錄這一次的時間，再改變條件做下一次。" },
    { before: "repeat", after: "wash", message: "應做完各次試驗，才清洗儀器。" },
  ];
}

export function checkProcedure(order, factor) {
  const index = Object.fromEntries(order.map((id, i) => [id, i]));
  const problems = [];
  for (const step of procedureSteps(factor)) {
    if (index[step.id] == null) problems.push(`缺少步驟：${step.text}`);
  }
  for (const rule of procedureRules(factor)) {
    if (index[rule.before] == null || index[rule.after] == null) continue;
    if (index[rule.before] > index[rule.after]) problems.push(rule.message);
  }
  return { ok: problems.length === 0, problems };
}

export function shuffled(list, rand = Math.random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function controlKeys(factor) {
  return ["temp", "particle", "stir", "mass", "volume"].filter((key) => key !== factor);
}

function sameControls(a, b, factor) {
  return controlKeys(factor).every((key) => a[key] === b[key]);
}

export function analyseTrials(trials, factor) {
  const keys = controlKeys(factor);
  const groups = new Map();
  for (const trial of trials) {
    const signature = JSON.stringify(keys.map((key) => trial[key]));
    if (!groups.has(signature)) groups.set(signature, []);
    groups.get(signature).push(trial);
  }

  let best = null;
  for (const [signature, list] of groups) {
    const levels = aggregateLevels(list, factor);
    const distinct = levels.length;
    if (!best || distinct > best.distinct || (distinct === best.distinct && list.length > best.trials.length)) {
      const values = keys.map((key) => list[0][key]);
      best = {
        signature,
        controls: Object.fromEntries(keys.map((key, index) => [key, values[index]])),
        levels,
        trials: list,
        distinct,
      };
    }
  }

  const used = new Set(best ? best.trials : []);
  const unused = trials.filter((trial) => !used.has(trial));
  const trend = best && best.distinct >= 2 ? trendDirection(best.levels) : "unknown";
  return {
    best,
    unused,
    ready: Boolean(best && best.distinct >= 3),
    trend,
    sameControls,
  };
}

function aggregateLevels(list, factor) {
  const buckets = new Map();
  for (const trial of list) {
    const key = String(trial[factor]);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(trial.time);
  }
  const levels = [];
  for (const level of LEVELS[factor]) {
    const times = buckets.get(String(level));
    if (!times) continue;
    const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
    levels.push({ level, times: times.slice(), mean });
  }
  return levels;
}

export function trendDirection(levels) {
  if (!levels || levels.length < 2) return "unknown";
  const first = levels[0].mean;
  const last = levels[levels.length - 1].mean;
  const diff = last - first;
  const tolerance = Math.max(2, Math.abs(first) * 0.03);
  if (Math.abs(diff) <= tolerance) return "same";
  return diff < 0 ? "shorter" : "longer";
}

export function describeControls(controls) {
  if (!controls) return "";
  const parts = [];
  if (controls.temp != null) parts.push(`水溫 ${controls.temp}°C`);
  if (controls.particle) parts.push(LEVEL_SHORT.particle[controls.particle]);
  if (controls.stir) parts.push(LEVEL_LABEL.stir[controls.stir]);
  if (controls.mass != null) parts.push(`糖 ${controls.mass} g`);
  if (controls.volume != null) parts.push(`水 ${controls.volume} cm³`);
  return parts.join("、");
}

export function readinessText(analysis, factor) {
  if (analysis.ready) {
    const extra = analysis.unused.length
      ? `另有 ${analysis.unused.length} 次試驗的其他因素不相同，沒有放進比較。`
      : "這組試驗的其他因素保持不變。";
    return `已有 ${analysis.best.distinct} 個條件可以公平比較。${extra}`;
  }
  const have = analysis.best ? analysis.best.levels.map((level) => levelLabel(factor, level.level, true)) : [];
  const listed = have.length ? `現有：${have.join("、")}。` : "還沒有可比較的試驗。";
  return `要下結論，需要在其他因素不變時，至少測試 3 個不同條件。${listed}`;
}

export function graphFeedback(factor, choice) {
  if (choice === "pie") {
    return {
      ok: false,
      message: "圓形圖用來表示各部分佔整體的百分比。溶解時間不是「佔全份的幾多」，所以不用圓形圖。",
    };
  }
  if (factor === "temp" && (choice === "line" || choice === "bar")) {
    return {
      ok: true,
      message: choice === "line"
        ? "水溫是連續數據。折線圖可以看到溫度上升時，時間怎樣改變。"
        : "你選了幾個指定溫度，棒形圖可以比較它們。如果想強調溫度一路上升的趨勢，折線圖更清楚。今次兩種都接受。",
    };
  }
  if (factor !== "temp" && choice === "bar") {
    return { ok: true, message: "這項自變數分成幾個類別，棒形圖適合比較各類別的時間。" };
  }
  if (factor !== "temp" && choice === "line") {
    return { ok: false, message: "方糖、砂糖、糖粉，或不攪、慢速、快速，是分開的類別，不是連續的數值。比較類別時用棒形圖。" };
  }
  return { ok: false, message: "請先選擇一種圖。" };
}

export function hypothesisSupported(direction, trend) {
  return Boolean(direction) && direction === trend;
}

export function checkConclusion({ text, supportChoice, rateChoice, direction, trend }) {
  const shouldSupport = hypothesisSupported(direction, trend);
  const supportOk = supportChoice === (shouldSupport ? "support" : "reject");
  const expectedRate = trend === "shorter" ? "faster" : trend === "longer" ? "slower" : "same";
  const rateOk = rateChoice === expectedRate;
  const proves = /證明/.test(text || "");
  const longEnough = (text || "").trim().length >= 20;
  const mentionsEvidence = /\d/.test(text || "");
  return {
    shouldSupport,
    supportOk,
    rateOk,
    proves,
    longEnough,
    mentionsEvidence,
    ok: supportOk && rateOk && !proves && longEnough && mentionsEvidence,
  };
}

export function checkEvaluation(selectedIds, improvement) {
  const selected = new Set(selectedIds);
  const wrong = EVAL_ITEMS.filter((item) => selected.has(item.id) !== item.truth);
  const text = (improvement || "").trim();
  const dismisses = /沒有誤差|完全準確|不用改進|不需要改進|沒有改進/.test(text);
  const improvementOk = text.length >= 8 && !dismisses;
  return { ok: wrong.length === 0 && improvementOk, wrong, improvementOk, dismisses };
}

export function hadRepeat(analysis) {
  if (!analysis?.best) return false;
  return analysis.best.levels.some((level) => level.times.length >= 2);
}

function numberOr(value, fallback) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
