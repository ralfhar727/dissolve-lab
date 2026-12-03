import { createWorld } from "./scene.js";
import {
  APPARATUS,
  EVAL_ITEMS,
  FACTOR_LABEL,
  LEVELS,
  VARIABLE_CARDS,
  ZONE_NAME,
  analyseTrials,
  checkApparatus,
  checkConclusion,
  checkEvaluation,
  checkHypothesis,
  checkProcedure,
  checkVariables,
  describeControls,
  dissolveSeconds,
  formatMean,
  formatSeconds,
  graphFeedback,
  hadRepeat,
  hypothesisSentence,
  levelLabel,
  procedureSteps,
  readinessText,
  recommendedControls,
  shuffled,
  visualSeconds,
} from "./model.js";

const STAGES = [
  { id: "question", label: "問題" },
  { id: "hypothesis", label: "假說" },
  { id: "variables", label: "變數" },
  { id: "apparatus", label: "儀器" },
  { id: "procedure", label: "步驟" },
  { id: "experiment", label: "實驗" },
  { id: "analysis", label: "分析" },
  { id: "conclusion", label: "結論" },
  { id: "evaluation", label: "評估" },
  { id: "report", label: "報告" },
];

const STORAGE_KEY = "rongyan-lab-v1";
const IMPROVE_HINTS = [
  "每個條件重複三次，再計算平均值。",
  "糖一倒進水就立刻計時，並由同一人判斷終點。",
  "倒入熱水後立即量度水溫，並盡快加入糖。",
  "如果要攪拌，每次都用同一速度和同一方向。",
];

const microMols = Array.from({ length: 30 }, (_, index) => ({
  x: 130 + ((index * 53) % 240),
  y: 18 + ((index * 37) % 150),
  seed: index * 1.7,
  p: index,
}));

let state = loadState();
let world = null;
let worldEl = null;
let worldError = null;

const app = document.getElementById("app");
app.addEventListener("click", onClick);
app.addEventListener("input", onInput);
app.addEventListener("change", onChange);
render({ scrollTop: true });
bootLoop();

function defaultState() {
  return {
    stage: "intro",
    maxStage: "intro",
    returnStage: "question",
    studentName: "",
    studentClass: "",
    factor: null,
    questionPick: null,
    questionText: "",
    questionOK: false,
    direction: null,
    because: "",
    hypothesisOK: false,
    variables: {},
    selectedCard: null,
    variablesOK: false,
    apparatus: [],
    apparatusOK: false,
    procedure: [],
    procedureOK: false,
    safety: false,
    safetyFlags: { eat: false, hot: false, eyes: false },
    custom: { temp: false, particle: false, stir: false, mass: false, volume: false },
    temp: null,
    particle: null,
    stir: null,
    mass: 5,
    volume: 100,
    run: freshRun(),
    watchedFull: false,
    trials: [],
    graphChoice: null,
    axisX: null,
    axisY: null,
    trendChoice: null,
    analysisOK: false,
    supportChoice: null,
    rateChoice: null,
    conclusionText: "",
    conclusionOK: false,
    evalSelected: [],
    improvement: "",
    evaluationOK: false,
    marks: {},
    pendingFactor: null,
    pendingUnlock: null,
    confirmReset: false,
    feedback: null,
    toast: "",
  };
}

function freshRun() {
  return { status: "idle", progress: 0, display: 0, sim: 0, visual: 8, elapsed: 0, boost: 1, skipped: false };
}

function loadState() {
  const blank = defaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blank;
    const saved = JSON.parse(raw);
    const next = {
      ...blank,
      ...saved,
      run: { ...freshRun(), ...(saved.run || {}) },
      custom: { ...blank.custom, ...(saved.custom || {}) },
      safetyFlags: { ...blank.safetyFlags, ...(saved.safetyFlags || {}) },
      marks: { ...blank.marks, ...(saved.marks || {}) },
      variables: saved.variables || {},
      apparatus: saved.apparatus || [],
      procedure: saved.procedure || [],
      trials: saved.trials || [],
      evalSelected: saved.evalSelected || [],
    };
    if (next.run.status === "running") next.run.status = "paused";
    next.feedback = null;
    next.toast = "";
    next.pendingFactor = null;
    next.pendingUnlock = null;
    next.confirmReset = false;
    return next;
  } catch {
    return blank;
  }
}

function save() {
  const copy = { ...state, feedback: null, toast: "" };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
}

function render(options = {}) {
  if (state.stage === "procedure" && state.factor) ensureProcedure();
  if (needsFactor(state.stage) && !state.factor) state.stage = "question";
  const y = options.scrollTop ? 0 : window.scrollY;
  if (worldEl) document.getElementById("park").appendChild(worldEl);
  app.innerHTML = shell();
  mountWorld();
  const chart = document.getElementById("chart");
  if (chart) drawChart(chart);
  if (options.scrollTop) window.scrollTo(0, 0);
  else window.scrollTo(0, y);
  const focus = options.focus || (options.focusFeedback ? ".feedback" : "");
  if (focus) document.querySelector(focus)?.scrollIntoView({ block: "center" });
  save();
}

function shell() {
  const who = [state.studentClass, state.studentName].filter(Boolean).join(" · ");
  return `
    <a class="skip" href="#main">跳到內容</a>
    <header class="top">
      <div class="top-inner">
        <button type="button" class="brand" data-act="home">
          <span class="mark">溶</span>
          <span>
            <p class="brand-name">溶研室</p>
            <p class="brand-sub">中一綜合科學 · 溶解速率</p>
          </span>
        </button>
        <p class="who">${who ? esc(who) : "虛擬實驗"}</p>
      </div>
    </header>
    <div class="shell">
      ${state.stage === "intro" ? "" : stepperHTML()}
      ${state.toast ? `<div class="toast">${esc(state.toast)}</div>` : ""}
      <div id="main" class="${state.stage === "intro" ? "" : "layout"}">
        ${stageHTML()}
        ${state.stage === "intro" ? "" : notebookHTML()}
      </div>
      <p class="foot">溶研室是虛擬實驗，用來練習科學探究。時間由溶解模型產生，並有輕微隨機差異，不能取代實驗室的真實量度。</p>
    </div>`;
}

function stageHTML() {
  if (state.stage === "intro") return introHTML();
  if (state.stage === "question") return questionHTML();
  if (state.stage === "hypothesis") return hypothesisHTML();
  if (state.stage === "variables") return variablesHTML();
  if (state.stage === "apparatus") return apparatusHTML();
  if (state.stage === "procedure") return procedureHTML();
  if (state.stage === "experiment") return experimentHTML();
  if (state.stage === "analysis") return analysisHTML();
  if (state.stage === "conclusion") return conclusionHTML();
  if (state.stage === "evaluation") return evaluationHTML();
  return reportHTML();
}

function introHTML() {
  const returning = state.maxStage !== "intro";
  return `
    <section class="intro">
      <div class="intro-copy">
        <p class="kicker">科學探究</p>
        <h1>糖為什麼有時溶得快，有時溶得慢？</h1>
        <p class="lede">你會像做一次真正的探究：寫下可測試的問題和假說、辨認變數、選擇儀器、在立體實驗裡收集數據，然後作出結論。</p>
        <ul class="goals">
          <li>提出可探究的問題，並寫下假說</li>
          <li>分辨自變數、應變數和控制變數</li>
          <li>選擇合適儀器，安排公平測試</li>
          <li>用數據畫圖，寫結論和評估</li>
        </ul>
        <div class="fields">
          <label>班別<input data-bind="studentClass" maxlength="12" value="${esc(state.studentClass)}" placeholder="例如 1A"></label>
          <label>姓名<input data-bind="studentName" maxlength="20" value="${esc(state.studentName)}" placeholder="寫在報告上"></label>
        </div>
        <div class="actions">
          ${returning ? `<button type="button" class="btn primary" data-act="resume">繼續上次的探究</button>` : ""}
          <button type="button" class="btn ${returning ? "ghost" : "primary"}" data-act="begin">${returning ? "由問題重新看" : "開始探究"}</button>
        </div>
      </div>
      <div class="viewport">
        <div id="world-host"></div>
        <p class="viewport-caption">拖動可旋轉燒杯。這是室溫下砂糖溶解的示範。</p>
      </div>
    </section>`;
}

function questionHTML() {
  return `
    <section class="stage">
      <p class="kicker">1 · 問題</p>
      <h1>哪一條問題，可以用實驗回答？</h1>
      <div class="callout">
        <p>小息時，你把糖加進冰檸檬茶，攪了很久仍見到糖粒。另一杯熱奶茶裡的糖很快就看不見了。</p>
      </div>
      <div class="q-list">
        ${questionChoice("broad", "糖會溶解嗎？")}
        ${questionChoice("define", "溶解是什麼？")}
        ${questionChoice("testable", "水的溫度會怎樣影響糖完全溶解所需的時間？")}
      </div>
      <h2>選擇你要探究的一個因素</h2>
      <div class="choice-grid">
        ${factorCard("temp", "因素甲", "水的溫度", "冷水、室溫水、暖水、熱水")}
        ${factorCard("particle", "因素乙", "糖的顆粒大小", "方糖、砂糖、糖粉")}
        ${factorCard("stir", "因素丙", "攪拌", "不攪、慢速、快速")}
      </div>
      ${pendingFactorHTML()}
      <h2>寫下你的探究問題</h2>
      <textarea data-bind="questionText" maxlength="80">${esc(state.questionText)}</textarea>
      <div class="aside">
        <p>溶質是被溶解的糖，溶劑是水。溶解速率是溶得有多快。今次用「完全溶解所需的時間」來表示：時間愈短，速率愈快。</p>
      </div>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-question">檢查問題</button>
        ${state.questionOK ? `<button type="button" class="btn copper" data-act="go" data-stage="hypothesis">下一步：寫假說</button>` : ""}
      </div>
    </section>`;
}

function hypothesisHTML() {
  return `
    <section class="stage">
      <p class="kicker">2 · 假說</p>
      <h1>寫一條可以測試的假說</h1>
      <p>句式：如果（因素怎樣改變），那麼（時間會怎樣），因為（用粒子解釋）。假說可以是錯的，實驗就是用來檢驗它。</p>
      <div class="callout"><p>示例（另一個課題）：如果增加光照，那麼植物會生長得較快，因為植物需要光製造養分。</p></div>
      <p><strong>${esc(hypothesisClauseText())}</strong>，那麼糖完全溶解所需的時間會：</p>
      <div class="levels">
        ${dirButton("shorter", "縮短")}
        ${dirButton("longer", "延長")}
        ${dirButton("same", "保持不變")}
      </div>
      <p>因為</p>
      <textarea data-bind="because" maxlength="160" placeholder="用粒子的運動、接觸或擴散來解釋">${esc(state.because)}</textarea>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-hypothesis">檢查假說</button>
        ${state.hypothesisOK ? `<button type="button" class="btn copper" data-act="go" data-stage="variables">下一步：辨認變數</button>` : ""}
      </div>
    </section>`;
}

function variablesHTML() {
  const placed = new Set(Object.keys(state.variables));
  const pool = VARIABLE_CARDS.filter((card) => !placed.has(card.id));
  return `
    <section class="stage">
      <p class="kicker">3 · 變數</p>
      <h1>每次只改變一個因素</h1>
      <p>公平測試的意思是：自變數只得一個，應變數是你量度的結果，其他會影響結果的因素都保持不變，那些是控制變數。</p>
      <p>先按一張卡，再按欄目。已放入的卡可以再按，把它拿回來。${state.selectedCard ? `現在選了「${esc(cardText(state.selectedCard))}」。` : ""}</p>
      <div class="board">
        <div class="pool">
          ${pool.map((card) => cardButton(card, "select-card")).join("") || `<p class="quiet">卡片都已分類。</p>`}
        </div>
        <div class="zones">
          ${zoneHTML("independent", "自變數", "你刻意改變的因素")}
          ${zoneHTML("dependent", "應變數", "你量度的結果")}
          ${zoneHTML("controlled", "控制變數", "保持不變的因素")}
        </div>
      </div>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-variables">檢查變數</button>
        ${state.variablesOK ? `<button type="button" class="btn copper" data-act="go" data-stage="apparatus">下一步：選擇儀器</button>` : ""}
      </div>
    </section>`;
}

function apparatusHTML() {
  return `
    <section class="stage">
      <p class="kicker">4 · 儀器</p>
      <h1>點選這次實驗需要的儀器</h1>
      <p>可以旋轉立體圖，也可以按右邊的清單。選了的儀器會升起。每個儀器都要能說出它的用途；用不到的不要選。</p>
      <div class="apparatus">
        <div class="viewport">
          <div id="world-host"></div>
          <p id="world-error" class="feedback bad" hidden>這部裝置未能顯示立體圖像。你仍可用清單選擇儀器。</p>
          <p class="viewport-caption">拖動旋轉，點選儀器。</p>
        </div>
        <div class="tool-list">
          ${APPARATUS.map((item) => {
            const on = state.apparatus.includes(item.id);
            return `<button type="button" class="tool ${on ? "on" : ""}" data-act="tool" data-id="${item.id}">
              <span class="tool-name">${esc(item.name)}</span>
              <span class="tool-use">${esc(item.blurb)}</span>
            </button>`;
          }).join("")}
        </div>
      </div>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-apparatus">檢查儀器</button>
        ${state.apparatusOK ? `<button type="button" class="btn copper" data-act="go" data-stage="procedure">下一步：安排步驟</button>` : ""}
      </div>
    </section>`;
}

function procedureHTML() {
  const texts = Object.fromEntries(procedureSteps(state.factor).map((step) => [step.id, step.text]));
  return `
    <section class="stage">
      <p class="kicker">5 · 步驟</p>
      <h1>把步驟排成可進行的次序</h1>
      <p>較早做的放上面。量度要在混合之前；護目鏡要在處理水之前；記錄之後才做下一個條件。</p>
      <ol class="steps">
        ${state.procedure.map((id, index) => `
          <li class="step-row">
            <span class="num">${index + 1}</span>
            <span>${esc(texts[id] || id)}</span>
            <button type="button" class="btn ghost small" data-act="up" data-index="${index}" ${index === 0 ? "disabled" : ""}>上移</button>
            <button type="button" class="btn ghost small" data-act="down" data-index="${index}" ${index === state.procedure.length - 1 ? "disabled" : ""}>下移</button>
          </li>`).join("")}
      </ol>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-procedure">檢查步驟</button>
        ${state.procedureOK ? `<button type="button" class="btn copper" data-act="go" data-stage="experiment">下一步：做實驗</button>` : ""}
      </div>
    </section>`;
}

function experimentHTML() {
  if (!state.safety) return safetyHTML();
  const analysis = analyseTrials(state.trials, state.factor);
  const status = state.run.status;
  return `
    <section class="stage">
      <p class="kicker">6 · 實驗</p>
      <h1>虛擬實驗：${esc(FACTOR_LABEL[state.factor])}</h1>
      <div class="experiment">
        <div class="viewport">
          <div id="world-host"></div>
          <p id="world-error" class="feedback bad" hidden>未能顯示立體圖像，計時仍然可用。</p>
          <p class="viewport-caption">拖動旋轉。點錐形瓶、糖碟或玻璃棒。</p>
        </div>
        <div class="side">
          <p>${esc(runPrompt())}</p>
          ${planHTML()}
          <div class="levels">${levelButtons()}</div>
          ${state.temp === 60 ? `<div class="feedback warn"><p>60°C 的水會燙傷。真實實驗室要由老師預備，不可用手摸燒杯。</p></div>` : ""}
          ${locksHTML()}
          ${pendingUnlockHTML()}
          <p class="clock" id="sim-clock">${esc(formatSeconds(state.run.display || 0))}</p>
          <div class="bar" aria-hidden="true"><span id="dissolve-bar" style="width:${Math.round(state.run.progress * 100)}%"></span></div>
          <div class="actions">
            <button type="button" class="btn primary" data-act="pour" ${status !== "idle" || !conditionsReady() ? "disabled" : ""}>倒入 100 cm³ 水</button>
            <button type="button" class="btn primary" data-act="add" ${status !== "poured" ? "disabled" : ""}>加入 ${state.mass.toFixed(1)} g 糖並計時</button>
            ${status === "running" || status === "paused" ? `<button type="button" class="btn ghost" data-act="pause">${status === "paused" ? "繼續" : "暫停"}</button>` : ""}
            ${status === "running" || status === "paused" ? `<button type="button" class="btn ghost" data-act="boost">${state.run.boost > 1 ? "恢復原來快慢" : "顯示再快一點"}</button>` : ""}
            ${status === "running" || status === "paused" ? `<button type="button" class="btn ghost" data-act="skip" ${state.watchedFull ? "" : "disabled"}>跳到完全溶解</button>` : ""}
            <button type="button" class="btn copper" data-act="record" ${status !== "done" ? "disabled" : ""}>記錄這次時間</button>
            ${status !== "idle" ? `<button type="button" class="btn ghost" data-act="reset-run">倒掉重來</button>` : ""}
          </div>
          ${!state.watchedFull ? `<p class="quiet">先完整觀察一次溶解，之後才可以跳過。</p>` : ""}
          ${repeatHint()}
        </div>
      </div>
      <div class="two">
        <div class="panel">
          <h2>粒子模型</h2>
          <canvas id="micro" width="520" height="190"></canvas>
          <p id="micro-caption">${esc(microCaption())}</p>
        </div>
        <div class="panel">
          <h2>已記錄的試驗</h2>
          ${trialsTable(analysis, true)}
          <p>${esc(readinessText(analysis, state.factor))}</p>
          <button type="button" class="btn primary" data-act="go" data-stage="analysis" ${analysis.ready ? "" : "disabled"}>去分析數據</button>
        </div>
      </div>
      <p class="aside">5.0 g 糖遠少於 100 cm³ 水所能溶解的分量，所以糖最終都會溶完。今次比較的是快慢。攪拌和顆粒大小影響速率；溫度則速率和溶解度都可能改變。</p>
    </section>`;
}

function safetyHTML() {
  return `
    <section class="stage">
      <p class="kicker">6 · 實驗</p>
      <h1>進入實驗前</h1>
      <div class="experiment">
        <div class="viewport">
          <div id="world-host"></div>
          <p class="viewport-caption">先確認安全，再操作儀器。</p>
        </div>
        <div>
          <label class="check"><span>實驗室的物質不可入口，包括看起來像食物的糖。</span><input type="checkbox" data-safety="eat" ${state.safetyFlags.eat ? "checked" : ""}></label>
          <label class="check"><span>60°C 的熱水會燙傷。真實實驗要由老師處理熱水。</span><input type="checkbox" data-safety="hot" ${state.safetyFlags.hot ? "checked" : ""}></label>
          <label class="check"><span>我要戴護目鏡，並小心玻璃器皿。</span><input type="checkbox" data-safety="eyes" ${state.safetyFlags.eyes ? "checked" : ""}></label>
          <div class="actions">
            <button type="button" class="btn primary" data-act="confirm-safety" ${safetyReady() ? "" : "disabled"}>我已了解，開始操作</button>
          </div>
        </div>
      </div>
    </section>`;
}

function analysisHTML() {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) {
    return `
      <section class="stage">
        <p class="kicker">7 · 分析</p>
        <h1>數據還不足以比較</h1>
        <p>${esc(readinessText(analysis, state.factor))}</p>
        ${trialsTable(analysis, true)}
        <div class="actions"><button type="button" class="btn primary" data-act="go" data-stage="experiment">返回實驗</button></div>
      </section>`;
  }
  const factorName = FACTOR_LABEL[state.factor];
  return `
    <section class="stage">
      <p class="kicker">7 · 分析</p>
      <h1>讀你的數據</h1>
      <p>${esc(controlNote(analysis))}</p>
      ${meanTable(analysis)}
      ${analysis.unused.length ? `<p>有 ${analysis.unused.length} 次試驗的其他因素不相同，沒有放進下面的比較。</p>${trialsTable({ best: { trials: [] }, unused: analysis.unused }, false)}` : ""}
      <h2>用哪一種圖？</h2>
      <div class="levels">
        ${pick("graph", "bar", "棒形圖", state.graphChoice)}
        ${pick("graph", "line", "折線圖", state.graphChoice)}
        ${pick("graph", "pie", "圓形圖", state.graphChoice)}
      </div>
      <h2>軸怎樣放？</h2>
      <p>橫軸</p>
      <div class="levels">
        ${pick("axis-x", "iv", `自變數（${factorName}）`, state.axisX)}
        ${pick("axis-x", "time", "溶解時間", state.axisX)}
      </div>
      <p>縱軸</p>
      <div class="levels">
        ${pick("axis-y", "time", "溶解時間（秒）", state.axisY)}
        ${pick("axis-y", "iv", "自變數", state.axisY)}
      </div>
      <h2>由第一個條件到最後一個，平均時間怎樣變？</h2>
      <div class="levels">
        ${pick("trend", "shorter", "時間變短", state.trendChoice)}
        ${pick("trend", "longer", "時間變長", state.trendChoice)}
        ${pick("trend", "same", "幾乎不變", state.trendChoice)}
      </div>
      ${state.analysisOK ? `<div class="panel"><canvas id="chart" width="720" height="320"></canvas><p class="quiet">圖中是各條件的平均時間。${hadRepeat(analysis) ? "有重複的條件已取平均值。" : "你還沒有重複任何條件。"}來源：你在溶研室記錄的虛擬試驗。</p></div>` : ""}
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-analysis">檢查分析</button>
        ${state.analysisOK ? `<button type="button" class="btn copper" data-act="go" data-stage="conclusion">下一步：寫結論</button>` : ""}
      </div>
    </section>`;
}

function conclusionHTML() {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) {
    return `<section class="stage"><h1>先完成公平測試</h1><p>結論要用至少三個條件、而且其他因素相同的數據。</p><button type="button" class="btn primary" data-act="go" data-stage="experiment">返回實驗</button></section>`;
  }
  return `
    <section class="stage">
      <p class="kicker">8 · 結論</p>
      <h1>數據是否支持你的假說？</h1>
      <div class="callout"><p>${esc(hypothesisSentence(state.factor, state.direction, state.because))}</p></div>
      <p>公平比較的控制變數：${esc(describeControls(analysis.best.controls) || "—")}。趨勢要按平均時間由第一個條件看到最後一個條件。</p>
      ${meanTable(analysis)}
      <div class="levels">
        ${pick("support", "support", "結果支持我的假說", state.supportChoice)}
        ${pick("support", "reject", "結果不支持我的假說", state.supportChoice)}
      </div>
      <div class="levels">
        ${pick("rate", "faster", "溶解速率變快", state.rateChoice)}
        ${pick("rate", "slower", "溶解速率變慢", state.rateChoice)}
        ${pick("rate", "same", "溶解速率沒有改變", state.rateChoice)}
      </div>
      <textarea data-bind="conclusionText" maxlength="400" placeholder="寫下時間由多少秒變為多少秒，以及結果支持還是不支持假說。">${esc(state.conclusionText)}</textarea>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn ghost" data-act="insert-evidence">填入我的數據</button>
        <button type="button" class="btn primary" data-act="check-conclusion">檢查結論</button>
        ${state.conclusionOK ? `<button type="button" class="btn copper" data-act="go" data-stage="evaluation">下一步：評估</button>` : ""}
      </div>
    </section>`;
}

function evaluationHTML() {
  return `
    <section class="stage">
      <p class="kicker">9 · 評估</p>
      <h1>如果在真實實驗室做，要留意什麼？</h1>
      <p>選出你同意的句子。錯的不要選。</p>
      ${EVAL_ITEMS.map((item) => `
        <label class="check">
          <span>${esc(item.text)}</span>
          <input type="checkbox" data-eval="${item.id}" ${state.evalSelected.includes(item.id) ? "checked" : ""}>
        </label>`).join("")}
      <h2>一個改進</h2>
      <textarea data-bind="improvement" maxlength="240" placeholder="你會怎樣做得更公平、更準？">${esc(state.improvement)}</textarea>
      <div class="chips">
        ${IMPROVE_HINTS.map((hint, index) => `<button type="button" class="btn ghost small" data-act="hint-improve" data-index="${index}">參考：${esc(hint)}</button>`).join("")}
      </div>
      ${feedbackHTML()}
      <div class="actions">
        <button type="button" class="btn primary" data-act="check-evaluation">檢查評估</button>
        ${state.evaluationOK ? `<button type="button" class="btn copper" data-act="go" data-stage="report">查看完整報告</button>` : ""}
      </div>
    </section>`;
}

function reportHTML() {
  const analysis = state.factor ? analyseTrials(state.trials, state.factor) : null;
  const procedure = state.factor ? checkProcedure(state.procedure, state.factor) : { ok: false };
  const done = state.conclusionOK && state.evaluationOK && analysis?.ready;
  const texts = state.factor ? Object.fromEntries(procedureSteps(state.factor).map((step) => [step.id, step.text])) : {};
  return `
    <section class="stage report">
      <p class="kicker">探究報告</p>
      <h1>溶解速率</h1>
      ${done ? `<p class="stamp">探究完成</p>` : ""}
      <p class="meta">${esc([state.studentClass, state.studentName].filter(Boolean).join(" · ") || "未填姓名")} · ${esc(todayHK())}</p>
      <div class="fields no-print">
        <label>班別<input data-bind="studentClass" maxlength="12" value="${esc(state.studentClass)}"></label>
        <label>姓名<input data-bind="studentName" maxlength="20" value="${esc(state.studentName)}"></label>
      </div>
      <h2>探究問題</h2>
      <p>${esc(state.questionText || "未寫")}</p>
      <h2>假說</h2>
      <p>${state.factor ? esc(hypothesisSentence(state.factor, state.direction, state.because)) : "未寫"}</p>
      <h2>變數</h2>
      ${variableSummary()}
      <h2>儀器</h2>
      <p>${esc(state.apparatus.map((id) => APPARATUS.find((item) => item.id === id)?.name || id).join("、") || "未選")}</p>
      <h2>步驟</h2>
      <ol>${state.procedure.map((id) => `<li>${esc(texts[id] || id)}</li>`).join("")}</ol>
      <p>${procedure.ok ? "步驟次序可用。" : "步驟次序仍有問題，可回到該頁再排。"}</p>
      <h2>數據</h2>
      ${analysis ? meanTable(analysis) : "<p>未有數據。</p>"}
      ${analysis?.ready ? `<canvas id="chart" width="720" height="320"></canvas><p class="quiet">平均溶解時間。來源：溶研室虛擬試驗。</p>` : ""}
      <h2>結論</h2>
      <p>${esc(state.conclusionText || "未寫")}</p>
      <h2>評估</h2>
      <p>${esc(state.improvement || "未寫")}</p>
      <h2>自我檢視</h2>
      <ul class="rubric">
        ${rubricItem("可探究的問題", state.questionOK)}
        ${rubricItem("假說", state.marks.hypothesis)}
        ${rubricItem("變數", state.variablesOK)}
        ${rubricItem("儀器", state.apparatusOK)}
        ${rubricItem("步驟", procedure.ok)}
        ${rubricItem("公平測試", Boolean(analysis?.ready))}
        ${rubricItem("重複試驗", Boolean(analysis && hadRepeat(analysis)))}
        ${rubricItem("分析", state.analysisOK)}
        ${rubricItem("結論", state.conclusionOK)}
        ${rubricItem("評估", state.evaluationOK)}
      </ul>
      <div class="actions no-print">
        <button type="button" class="btn primary" data-act="print">列印或儲存 PDF</button>
        ${state.confirmReset
          ? `<button type="button" class="btn copper" data-act="reset-yes">確定清除這部裝置上的紀錄</button><button type="button" class="btn ghost" data-act="reset-no">取消</button>`
          : `<button type="button" class="btn ghost" data-act="reset-ask">重新開始</button>`}
      </div>
      <details class="teacher no-print">
        <summary>給老師的重點</summary>
        <ul>
          <li>假說可以預測錯誤。要看學生能否用數據說「支持」或「不支持」。</li>
          <li>結論不應寫「證明」。一次探究只提供有限度的證據。</li>
          <li>公平測試是其他因素相同，而不是必須使用某一組預設數值。</li>
          <li>時間到完全溶解是速率的一種量度：時間愈短，速率愈快。</li>
          <li>模型會加入輕微隨機差異，用來討論重複試驗和平均值。</li>
        </ul>
      </details>
    </section>`;
}

function notebookHTML() {
  const analysis = state.factor ? analyseTrials(state.trials, state.factor) : null;
  return `
    <aside class="notebook">
      <h2>紀錄冊</h2>
      <p class="nb-label">探究問題</p>
      <p id="nb-question">${esc(state.questionText.trim() || "未寫")}</p>
      <p class="nb-label">假說</p>
      <p id="nb-hypothesis">${state.factor ? esc(hypothesisSentence(state.factor, state.direction, state.because)) : "未寫"}</p>
      <p class="nb-label">自變數</p>
      <p>${state.factor ? esc(FACTOR_LABEL[state.factor]) : "未選"}</p>
      <p class="nb-label">試驗</p>
      <p>${state.trials.length} 次${analysis?.ready ? ` · ${analysis.best.distinct} 個條件可比較` : ""}</p>
    </aside>`;
}

function stepperHTML() {
  const max = stageIndex(state.maxStage);
  return `<nav class="stepper" aria-label="探究步驟">${STAGES.map((stage, index) => `
    <button type="button" class="step ${state.stage === stage.id ? "current" : ""} ${index < max ? "done" : ""}" data-act="go" data-stage="${stage.id}" ${index <= max ? "" : "disabled"}>
      <span class="dot">${index + 1}</span>
      <span>${stage.label}</span>
    </button>`).join("")}</nav>`;
}

function onClick(event) {
  const btn = event.target.closest("[data-act]");
  if (!btn || btn.disabled || !app.contains(btn)) return;
  const act = btn.dataset.act;
  state.toast = "";
  if (act === "home") {
    if (state.stage !== "intro") state.returnStage = state.stage;
    state.stage = "intro";
    render({ scrollTop: true });
    return;
  }
  if (act === "begin") {
    if (state.maxStage === "intro") state.maxStage = "question";
    state.stage = "question";
    state.returnStage = "question";
    render({ scrollTop: true });
    return;
  }
  if (act === "resume") {
    const target = state.returnStage && state.returnStage !== "intro" ? state.returnStage : state.maxStage;
    state.stage = target === "intro" ? "question" : target;
    render({ scrollTop: true });
    return;
  }
  if (act === "go") {
    go(btn.dataset.stage);
    return;
  }
  if (act === "factor") {
    chooseFactor(btn.dataset.factor);
    return;
  }
  if (act === "confirm-factor") {
    applyFactor(state.pendingFactor, true);
    render({ scrollTop: true });
    return;
  }
  if (act === "cancel-factor") {
    state.pendingFactor = null;
    render({ keepScroll: true });
    return;
  }
  if (act === "qpick") {
    state.questionPick = btn.dataset.pick;
    state.questionOK = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "check-question") return submitQuestion();
  if (act === "direction") {
    state.direction = btn.dataset.direction;
    state.hypothesisOK = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "check-hypothesis") return submitHypothesis();
  if (act === "select-card") {
    state.selectedCard = btn.dataset.id;
    render({ keepScroll: true });
    return;
  }
  if (act === "place") return placeCard(btn.dataset.zone);
  if (act === "return-card") {
    delete state.variables[btn.dataset.id];
    state.variablesOK = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "check-variables") return submitVariables();
  if (act === "tool") {
    toggleTool(btn.dataset.id);
    return;
  }
  if (act === "check-apparatus") return submitApparatus();
  if (act === "up" || act === "down") {
    moveStep(Number(btn.dataset.index), act === "up" ? -1 : 1);
    return;
  }
  if (act === "check-procedure") return submitProcedure();
  if (act === "confirm-safety") {
    if (!safetyReady()) return;
    state.safety = true;
    render({ keepScroll: true });
    return;
  }
  if (act === "level") return setLevel(btn.dataset.level);
  if (act === "unlock") {
    state.pendingUnlock = btn.dataset.key;
    render({ keepScroll: true });
    return;
  }
  if (act === "cancel-unlock") {
    state.pendingUnlock = null;
    render({ keepScroll: true });
    return;
  }
  if (act === "confirm-unlock") {
    state.custom[state.pendingUnlock] = true;
    state.pendingUnlock = null;
    render({ keepScroll: true });
    return;
  }
  if (act === "set-control") return setControl(btn.dataset.key, btn.dataset.value);
  if (act === "pour") return pour();
  if (act === "add") return addSugar();
  if (act === "pause") return togglePause();
  if (act === "boost") {
    state.run.boost = state.run.boost > 1 ? 1 : 1.8;
    render({ keepScroll: true });
    return;
  }
  if (act === "skip") return skipToEnd();
  if (act === "record") return recordTrial();
  if (act === "reset-run") {
    state.run = freshRun();
    render({ keepScroll: true });
    return;
  }
  if (act === "delete-trial") {
    state.trials = state.trials.filter((trial) => trial.id !== btn.dataset.id);
    state.analysisOK = false;
    state.conclusionOK = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "graph" || act === "axis-x" || act === "axis-y" || act === "trend" || act === "support" || act === "rate") {
    const map = { graph: "graphChoice", "axis-x": "axisX", "axis-y": "axisY", trend: "trendChoice", support: "supportChoice", rate: "rateChoice" };
    state[map[act]] = btn.dataset.value;
    if (act === "graph" || act === "axis-x" || act === "axis-y" || act === "trend") state.analysisOK = false;
    if (act === "support" || act === "rate") state.conclusionOK = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "check-analysis") return submitAnalysis();
  if (act === "insert-evidence") return insertEvidence();
  if (act === "check-conclusion") return submitConclusion();
  if (act === "hint-improve") {
    const line = IMPROVE_HINTS[Number(btn.dataset.index)];
    if (line && !state.improvement.includes(line)) state.improvement = `${state.improvement ? `${state.improvement} ` : ""}${line}`;
    render({ keepScroll: true });
    return;
  }
  if (act === "check-evaluation") return submitEvaluation();
  if (act === "print") {
    window.print();
    return;
  }
  if (act === "reset-ask") {
    state.confirmReset = true;
    render({ keepScroll: true });
    return;
  }
  if (act === "reset-no") {
    state.confirmReset = false;
    render({ keepScroll: true });
    return;
  }
  if (act === "reset-yes") {
    localStorage.removeItem(STORAGE_KEY);
    state = defaultState();
    render({ scrollTop: true });
  }
}

function onInput(event) {
  const el = event.target;
  if (!el.dataset.bind) return;
  state[el.dataset.bind] = el.value;
  if (el.dataset.bind === "questionText") state.questionOK = false;
  if (el.dataset.bind === "because") state.hypothesisOK = false;
  if (el.dataset.bind === "conclusionText") state.conclusionOK = false;
  if (el.dataset.bind === "improvement") state.evaluationOK = false;
  updateNotebookBits();
  save();
}

function onChange(event) {
  const el = event.target;
  if (el.dataset.safety) {
    state.safetyFlags[el.dataset.safety] = el.checked;
    const button = document.querySelector("[data-act='confirm-safety']");
    if (button) button.disabled = !safetyReady();
    save();
  }
  if (el.dataset.eval) {
    const selected = new Set(state.evalSelected);
    if (el.checked) selected.add(el.dataset.eval);
    else selected.delete(el.dataset.eval);
    state.evalSelected = [...selected];
    state.evaluationOK = false;
    save();
  }
}

function onWorldPick(id) {
  if (state.stage === "apparatus") {
    toggleTool(shelfId(id));
    return;
  }
  if (state.stage !== "experiment" || !state.safety) return;
  if (id.startsWith("flask-")) {
    const temp = Number(id.slice(6));
    if (state.factor !== "temp" && !state.custom.temp) {
      state.toast = "水溫現在是控制變數。若要更改，請按「更改」。";
      render({ keepScroll: true });
      return;
    }
    if (state.run.status !== "idle") {
      state.toast = "這次試驗已經開始。請先記錄，或倒掉重來。";
      render({ keepScroll: true });
      return;
    }
    if (state.temp === temp) pour();
    else {
      state.temp = temp;
      render({ keepScroll: true });
    }
    return;
  }
  if (id.startsWith("sugar-")) {
    const particle = id.slice(6);
    if (state.factor !== "particle" && !state.custom.particle) {
      state.toast = "顆粒大小現在是控制變數。若要更改，請按「更改」。";
      render({ keepScroll: true });
      return;
    }
    if (state.run.status === "poured" && state.particle === particle) {
      addSugar();
      return;
    }
    if (state.run.status !== "idle") {
      state.toast = "水已經倒入。要改糖，請先倒掉重來。";
      render({ keepScroll: true });
      return;
    }
    state.particle = particle;
    render({ keepScroll: true });
    return;
  }
  if (id === "rod") {
    if (state.factor !== "stir" && !state.custom.stir) {
      state.toast = "今次預設不攪拌，所以玻璃棒只放在一旁。";
      render({ keepScroll: true });
      return;
    }
    if (state.run.status !== "idle") {
      state.toast = "試驗開始後不要改攪拌。請倒掉重來。";
      render({ keepScroll: true });
      return;
    }
    const order = ["none", "slow", "fast"];
    const index = order.indexOf(state.stir || "none");
    state.stir = order[(index + 1) % order.length];
    render({ keepScroll: true });
    return;
  }
  if (id === "stopwatch" && (state.run.status === "running" || state.run.status === "paused")) togglePause();
}

function submitQuestion() {
  const lines = [];
  if (state.questionPick === "broad") lines.push("「糖會溶解嗎？」太闊。我們已經知道糖會溶於水，它沒有說要比較什麼。");
  else if (state.questionPick === "define") lines.push("「溶解是什麼？」是問定義，不是一條可以用數據回答的探究問題。");
  else if (state.questionPick !== "testable") lines.push("先選出哪一條問題可以用實驗來回答。");
  if (!state.factor) lines.push("請選擇一個你要探究的因素。");
  const text = state.questionText.trim();
  if (text.length < 8 || !/[?？]/.test(text)) lines.push("寫一條完整的探究問題，並以問號作結。");
  const ok = state.questionPick === "testable" && state.factor && text.length >= 8 && /[?？]/.test(text);
  state.questionOK = ok;
  if (ok) {
    state.marks.question = true;
    unlockNext("question");
    state.feedback = { tone: "good", lines: ["這條問題說出了要改變的因素，以及要量度的時間，可以用實驗來回答。"] };
  } else state.feedback = { tone: "warn", lines };
  render({ focusFeedback: true });
}

function submitHypothesis() {
  const result = checkHypothesis({ factor: state.factor, direction: state.direction, because: state.because });
  if (!result.complete) {
    const lines = [];
    if (!state.direction) lines.push("請先按「縮短」、「延長」或「保持不變」。方向寫在原因裡不算。");
    if ((state.because || "").trim().length < 4) lines.push("請用一句寫出原因，例如：溫度高，水的粒子運動較快。");
    state.hypothesisOK = false;
    state.feedback = { tone: "warn", lines };
    render({ focusFeedback: true });
    return;
  }
  state.hypothesisOK = true;
  state.marks.hypothesis = result.quality === "strong" ? true : "partial";
  const lines = ["這條假說可以測試。按下面的「下一步：辨認變數」繼續。"];
  if (result.quality === "strong") lines.push("原因用了粒子的想法，清楚。");
  else lines.push("原因還可以補上粒子怎樣運動或接觸。你現在就可以繼續。");
  lines.push("先不要改預測。做完實驗，用數據決定支持還是不支持。");
  state.feedback = { tone: "good", lines };
  unlockNext("hypothesis");
  render({ focus: ".actions" });
}

function submitVariables() {
  const result = checkVariables(state.variables, state.factor);
  if (result.ok) {
    state.variablesOK = true;
    state.marks.variables = true;
    state.feedback = { tone: "good", lines: [`自變數是${FACTOR_LABEL[state.factor]}。應變數是溶解時間。其餘都保持不變，測試才公平。`] };
    unlockNext("variables");
  } else {
    const lines = result.issues.slice(0, 3).map((issue) => issue.message);
    if (result.issues.length > 3) lines.push(`還有 ${result.issues.length - 3} 項未放對。`);
    state.feedback = { tone: "warn", lines };
    state.variablesOK = false;
  }
  render({ focusFeedback: true });
}

function submitApparatus() {
  const result = checkApparatus(state.apparatus, state.factor);
  if (result.ok) {
    state.apparatusOK = true;
    state.marks.apparatus = true;
    state.feedback = { tone: "good", lines: ["需要的儀器都選了，也沒有把用不到的儀器算進去。", ...result.notes] };
    unlockNext("apparatus");
  } else {
    state.apparatusOK = false;
    state.feedback = { tone: "warn", lines: result.messages };
  }
  render({ focusFeedback: true });
}

function submitProcedure() {
  const result = checkProcedure(state.procedure, state.factor);
  if (result.ok) {
    state.procedureOK = true;
    state.marks.procedure = true;
    state.feedback = { tone: "good", lines: ["次序可以進行：先保護自己和量度，再混合，最後記錄和重複。"] };
    unlockNext("procedure");
  } else {
    state.procedureOK = false;
    state.feedback = { tone: "warn", lines: result.problems };
  }
  render({ focusFeedback: true });
}

function submitAnalysis() {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) {
    state.feedback = { tone: "warn", lines: [readinessText(analysis, state.factor)] };
    render({ focusFeedback: true });
    return;
  }
  const graph = graphFeedback(state.factor, state.graphChoice);
  const lines = [];
  if (!graph.ok) lines.push(graph.message);
  if (state.axisX !== "iv" || state.axisY !== "time") lines.push("橫軸放你改變的因素，縱軸放溶解時間（秒）。");
  if (state.trendChoice !== analysis.trend) {
    lines.push(analysis.trend === "shorter" ? "比較第一個和最後一個條件的平均值：時間變短了。" : analysis.trend === "longer" ? "平均時間變長了。" : "幾組平均時間非常接近。");
  }
  if (graph.ok && state.axisX === "iv" && state.axisY === "time" && state.trendChoice === analysis.trend) {
    state.analysisOK = true;
    state.marks.analysis = true;
    state.feedback = { tone: "good", lines: [graph.message, "你讀到了數據的方向。"] };
    unlockNext("analysis");
  } else state.feedback = { tone: "warn", lines };
  render({ focusFeedback: true });
}

function submitConclusion() {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) {
    state.feedback = { tone: "warn", lines: ["公平比較的數據還不足。"] };
    render({ focusFeedback: true });
    return;
  }
  const result = checkConclusion({
    text: state.conclusionText,
    supportChoice: state.supportChoice,
    rateChoice: state.rateChoice,
    direction: state.direction,
    trend: analysis.trend,
  });
  const textSays = /不支持/.test(state.conclusionText) ? "reject" : /支持/.test(state.conclusionText) ? "support" : null;
  const lines = [];
  if (!result.supportOk) {
    lines.push(result.shouldSupport
      ? "你的預測和數據方向相同，所以結果支持假說。"
      : "你的預測和數據方向不同。這不是實驗失敗，而是結果不支持假說。");
  }
  if (!result.rateOk) lines.push(analysis.trend === "shorter" ? "時間變短，溶解速率是變快。" : "時間變長，溶解速率是變慢。");
  if (result.proves) lines.push("不要寫「證明」。一次實驗不能證明假說永遠正確，應寫支持或不支持。");
  if (!result.longEnough || !result.mentionsEvidence) lines.push("請寫上你的數據，例如時間由多少秒變為多少秒。");
  if (textSays && state.supportChoice && textSays !== state.supportChoice) lines.push("你按的選擇和句子裡的支持或不支持不一致。");
  const ok = result.ok && !(textSays && textSays !== state.supportChoice);
  if (ok) {
    state.conclusionOK = true;
    state.marks.conclusion = true;
    state.feedback = {
      tone: "good",
      lines: [result.shouldSupport ? "數據方向和你的假說一致。" : "你的假說和結果不符，但你如實寫下來了。這是科學態度。"],
    };
    unlockNext("conclusion");
  } else state.feedback = { tone: "warn", lines };
  render({ focusFeedback: true });
}

function submitEvaluation() {
  const result = checkEvaluation(state.evalSelected, state.improvement);
  if (result.ok) {
    state.evaluationOK = true;
    state.marks.evaluation = true;
    state.feedback = { tone: "good", lines: ["你指出了真實量度會出現的問題，也寫了改進。"] };
    unlockNext("evaluation");
  } else {
    const lines = result.wrong.map((item) => item.truth ? `這句應該選：${item.text}` : `這句不要選：${item.text}`);
    if (!result.improvementOk) lines.push(result.dismisses ? "真實量度不會完全沒有誤差。寫下一個做法上的改進。" : "請寫下至少一個改進方法。");
    state.feedback = { tone: "warn", lines };
  }
  render({ focusFeedback: true });
}

function chooseFactor(factor) {
  if (factor === state.factor) return;
  const dirty = state.trials.length || state.variablesOK || state.hypothesisOK || state.apparatusOK;
  if (dirty && state.factor) {
    state.pendingFactor = factor;
    render({ keepScroll: true });
    return;
  }
  applyFactor(factor, false);
  render({ keepScroll: true });
}

function applyFactor(factor, hard) {
  const previous = defaultQuestion(state.factor);
  if (!state.questionText || state.questionText === previous) state.questionText = defaultQuestion(factor);
  state.factor = factor;
  state.pendingFactor = null;
  state.hypothesisOK = false;
  state.variables = {};
  state.selectedCard = null;
  state.variablesOK = false;
  state.apparatus = [];
  state.apparatusOK = false;
  state.procedure = [];
  state.procedureOK = false;
  state.trials = [];
  state.analysisOK = false;
  state.conclusionOK = false;
  state.conclusionText = "";
  state.run = freshRun();
  const controls = recommendedControls(factor);
  state.temp = controls.temp;
  state.particle = controls.particle;
  state.stir = controls.stir;
  state.mass = 5;
  state.volume = 100;
  state.custom = { temp: false, particle: false, stir: false, mass: false, volume: false };
  if (hard) {
    state.maxStage = "question";
    state.stage = "question";
    state.marks = { question: state.questionOK || false };
  }
}

function placeCard(zone) {
  if (!state.selectedCard) {
    state.toast = "先按一張未分類的卡。";
    render({ keepScroll: true });
    return;
  }
  state.variables[state.selectedCard] = zone;
  state.selectedCard = null;
  state.variablesOK = false;
  render({ keepScroll: true });
}

function toggleTool(id) {
  const selected = new Set(state.apparatus);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  state.apparatus = [...selected];
  state.apparatusOK = false;
  render({ keepScroll: true });
}

function moveStep(index, direction) {
  const next = index + direction;
  if (next < 0 || next >= state.procedure.length) return;
  const order = state.procedure.slice();
  [order[index], order[next]] = [order[next], order[index]];
  state.procedure = order;
  state.procedureOK = false;
  render({ keepScroll: true });
}

function ensureProcedure() {
  const steps = procedureSteps(state.factor);
  const ids = new Set(steps.map((step) => step.id));
  const valid = state.procedure.length === steps.length && state.procedure.every((id) => ids.has(id));
  if (valid) return;
  let order = shuffled(steps.map((step) => step.id));
  let guard = 0;
  while (checkProcedure(order, state.factor).ok && guard < 12) {
    order = shuffled(steps.map((step) => step.id));
    guard += 1;
  }
  state.procedure = order;
  state.procedureOK = false;
}

function setLevel(raw) {
  if (state.run.status !== "idle") {
    state.toast = "試驗已經開始。請先倒掉重來，再改條件。";
    render({ keepScroll: true });
    return;
  }
  state[state.factor] = state.factor === "temp" ? Number(raw) : raw;
  render({ keepScroll: true });
}

function setControl(key, raw) {
  if (state.run.status !== "idle") {
    state.toast = "試驗已經開始。請先倒掉重來，再改條件。";
    render({ keepScroll: true });
    return;
  }
  state[key] = key === "particle" || key === "stir" ? raw : Number(raw);
  render({ keepScroll: true });
}

function pour() {
  if (state.run.status !== "idle" || !conditionsReady()) {
    state.toast = "請先選定今次要測試的條件。";
    render({ keepScroll: true });
    return;
  }
  state.run.status = "poured";
  render({ keepScroll: true });
}

function addSugar() {
  if (state.run.status !== "poured" || !conditionsReady()) return;
  const sim = dissolveSeconds(snapshot());
  state.run.sim = sim;
  state.run.visual = Math.max(6, visualSeconds(sim));
  state.run.elapsed = 0;
  state.run.progress = 0;
  state.run.display = 0;
  state.run.skipped = false;
  state.run.status = "running";
  render({ keepScroll: true });
}

function togglePause() {
  if (state.run.status === "running") state.run.status = "paused";
  else if (state.run.status === "paused") state.run.status = "running";
  render({ keepScroll: true });
}

function skipToEnd() {
  if (!state.watchedFull || (state.run.status !== "running" && state.run.status !== "paused")) return;
  state.run.skipped = true;
  state.run.progress = 1;
  state.run.display = state.run.sim;
  state.run.status = "done";
  render({ keepScroll: true });
}

function recordTrial() {
  if (state.run.status !== "done") return;
  state.trials.push({ id: `${Date.now()}-${state.trials.length}`, ...snapshot(), time: Math.round(state.run.display) });
  state.run = freshRun();
  state.analysisOK = false;
  state.conclusionOK = false;
  render({ keepScroll: true });
}

function insertEvidence() {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) return;
  const sentence = evidenceScaffold(analysis);
  if (!state.conclusionText.includes(String(Math.round(analysis.best.levels[0].mean)))) {
    state.conclusionText = `${sentence}\n${state.conclusionText}`.trim();
  }
  render({ keepScroll: true });
}

function go(stage) {
  if (stage === "analysis" && state.factor && analyseTrials(state.trials, state.factor).ready) unlockNext("experiment");
  if (stageIndex(stage) < 0 || stageIndex(stage) > stageIndex(state.maxStage)) return;
  if (stage === "analysis" && state.factor && !analyseTrials(state.trials, state.factor).ready) {
    state.toast = "至少要有三個其他因素相同的條件，才可以分析。";
    state.stage = "experiment";
    render({ scrollTop: true });
    return;
  }
  state.feedback = null;
  state.stage = stage;
  state.returnStage = stage;
  render({ scrollTop: true });
}

function unlockNext(current) {
  const next = STAGES[Math.min(STAGES.length - 1, stageIndex(current) + 1)].id;
  if (stageIndex(state.maxStage) < stageIndex(next)) state.maxStage = next;
}

function bootLoop() {
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.run.status === "running") {
      state.run.elapsed += dt * (state.run.boost || 1);
      const progress = Math.min(1, state.run.elapsed / state.run.visual);
      state.run.progress = progress;
      state.run.display = state.run.sim * progress;
      if (progress >= 1) {
        state.run.display = state.run.sim;
        state.run.progress = 1;
        state.run.status = "done";
        if (!state.run.skipped) state.watchedFull = true;
        render({ keepScroll: true });
      } else {
        updateRunHud();
        syncWorld();
      }
    }
    if (document.getElementById("micro")) drawMicro(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function updateRunHud() {
  const clock = document.getElementById("sim-clock");
  if (clock) clock.textContent = formatSeconds(state.run.display || 0);
  const bar = document.getElementById("dissolve-bar");
  if (bar) bar.style.width = `${state.run.progress * 100}%`;
  const caption = document.getElementById("micro-caption");
  if (caption) caption.textContent = microCaption();
}

function mountWorld() {
  const host = document.getElementById("world-host");
  const park = document.getElementById("park");
  if (!worldEl) {
    worldEl = document.createElement("div");
    worldEl.className = "world";
    const canvas = document.createElement("canvas");
    worldEl.appendChild(canvas);
    park.appendChild(worldEl);
    try {
      world = createWorld(worldEl, canvas, onWorldPick);
    } catch (error) {
      worldError = error;
      console.error(error);
    }
  }
  if (host && world) {
    host.appendChild(worldEl);
    world.setActive(true);
    syncWorld();
  } else if (world) {
    park.appendChild(worldEl);
    world.setActive(false);
  }
  const error = document.getElementById("world-error");
  if (error) error.hidden = !worldError;
}

function syncWorld() {
  if (!world) return;
  const mode = state.stage === "intro" ? "intro" : state.stage === "apparatus" ? "shelf" : state.stage === "experiment" ? "bench" : null;
  if (!mode) {
    world.setActive(false);
    return;
  }
  const poured = ["poured", "running", "paused", "done"].includes(state.run.status);
  const sugar = ["running", "paused", "done"].includes(state.run.status);
  world.sync({
    mode,
    factor: state.factor || "temp",
    temp: mode === "intro" ? 45 : state.temp,
    particle: mode === "intro" ? "granule" : state.particle,
    stir: mode === "intro" ? "slow" : (state.stir || "none"),
    poured: mode === "intro" ? true : poured,
    sugar: mode === "intro" ? true : sugar,
    progress: mode === "intro" ? 0 : state.run.progress,
    running: state.run.status === "running" || mode === "intro",
    massText: state.mass ? `${Number(state.mass).toFixed(1)} g` : "0.0",
    clock: mode === "intro" ? 0 : state.run.display,
    shelfSelected: state.apparatus,
  });
  world.resize();
}

function drawChart(canvas) {
  const analysis = analyseTrials(state.trials, state.factor);
  if (!analysis.ready) return;
  const width = canvas.clientWidth || 640;
  const height = 300;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);
  g.fillStyle = "#fffdf8";
  g.fillRect(0, 0, width, height);
  const levels = analysis.best.levels;
  const max = Math.max(...levels.map((level) => level.mean)) * 1.18;
  const pad = { l: 52, r: 16, t: 40, b: 40 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  g.fillStyle = "#1c2430";
  g.font = "600 16px 'Noto Sans TC', 'WenQuanYi Micro Hei', sans-serif";
  g.textAlign = "left";
  g.fillText(`${FACTOR_LABEL[state.factor]}與糖完全溶解所需的平均時間`, pad.l, 22);
  g.fillStyle = "#5c6a78";
  g.font = "12px 'Noto Sans TC', 'WenQuanYi Micro Hei', sans-serif";
  g.fillText("平均時間（秒）", pad.l, 36);
  g.strokeStyle = "#eadfce";
  g.textAlign = "right";
  for (let i = 0; i <= 4; i += 1) {
    const value = (max * i) / 4;
    const y = pad.t + plotH - (plotH * i) / 4;
    g.beginPath();
    g.moveTo(pad.l, y);
    g.lineTo(width - pad.r, y);
    g.stroke();
    g.fillText(String(Math.round(value)), pad.l - 8, y + 4);
  }
  const line = state.factor === "temp" && state.graphChoice !== "bar";
  g.fillStyle = "#1c2430";
  g.textAlign = "center";
  levels.forEach((level, index) => {
    const x = pad.l + (plotW * (index + 0.5)) / levels.length;
    const y = pad.t + plotH - (level.mean / max) * plotH;
    g.fillStyle = "#5c6a78";
    g.font = "12px 'Noto Sans TC', sans-serif";
    g.fillText(levelLabel(state.factor, level.level, true), x, height - 14);
    if (!line) {
      const barW = Math.min(48, plotW / levels.length * 0.55);
      g.fillStyle = "#1f6a62";
      g.fillRect(x - barW / 2, y, barW, pad.t + plotH - y);
    }
    g.fillStyle = "#1c2430";
    g.fillText(formatMean(level.mean), x, y - 8);
  });
  if (line) {
    g.strokeStyle = "#b84324";
    g.lineWidth = 2;
    g.beginPath();
    levels.forEach((level, index) => {
      const x = pad.l + (plotW * (index + 0.5)) / levels.length;
      const y = pad.t + plotH - (level.mean / max) * plotH;
      if (index === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.stroke();
    levels.forEach((level, index) => {
      const x = pad.l + (plotW * (index + 0.5)) / levels.length;
      const y = pad.t + plotH - (level.mean / max) * plotH;
      g.fillStyle = "#b84324";
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.fill();
    });
  }
  g.fillStyle = "#5c6a78";
  g.textAlign = "center";
  g.fillText(FACTOR_LABEL[state.factor], pad.l + plotW / 2, height - 1);
}

function drawMicro(dt) {
  const canvas = document.getElementById("micro");
  if (!canvas) return;
  const width = canvas.clientWidth || 320;
  const height = 190;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.floor(width * dpr)) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
  }
  const g = canvas.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, width, height);
  g.fillStyle = "#e3f1f4";
  g.fillRect(0, 0, width, height);
  const temp = state.temp ?? 25;
  const particle = state.particle || "granule";
  const stir = state.stir || "none";
  const speed = temp <= 12 ? 16 : temp >= 60 ? 78 : temp >= 45 ? 54 : 32;
  const drift = stir === "fast" ? 42 : stir === "slow" ? 18 : 0;
  g.fillStyle = "#2f6f9f";
  for (const mol of microMols) {
    mol.p += dt;
    mol.x += Math.cos(mol.p * 2 + mol.seed) * speed * dt * 0.45 + drift * dt;
    mol.y += Math.sin(mol.p * 1.6 + mol.seed) * speed * dt * 0.45;
    if (mol.x > width - 8) mol.x = 120;
    if (mol.x < 110) mol.x = width - 12;
    if (mol.y < 8) mol.y = height - 12;
    if (mol.y > height - 8) mol.y = 12;
    g.beginPath();
    g.arc(mol.x, mol.y, 3, 0, Math.PI * 2);
    g.fill();
  }
  const clusters = particle === "cube" ? 1 : particle === "powder" ? 8 : 3;
  const cell = particle === "cube" ? 5 : particle === "powder" ? 2 : 3;
  for (let c = 0; c < clusters; c += 1) {
    const ox = 18 + (c % 4) * (particle === "powder" ? 24 : 34);
    const oy = 36 + Math.floor(c / 4) * 48;
    for (let y = 0; y < cell; y += 1) {
      for (let x = 0; x < cell; x += 1) {
        g.fillStyle = "#f4efe4";
        g.fillRect(ox + x * 8, oy + y * 8, 7, 7);
        g.strokeStyle = "#c8b89a";
        g.strokeRect(ox + x * 8, oy + y * 8, 7, 7);
      }
    }
  }
}

function microCaption() {
  const temp = state.temp ?? 25;
  const particle = state.particle || "granule";
  const stir = state.stir || "none";
  const parts = [];
  if (temp >= 45) parts.push("溫度高，粒子運動較快");
  else if (temp <= 12) parts.push("溫度低，粒子運動較慢");
  else parts.push("室溫下，粒子以中等速度運動");
  if (particle === "powder") parts.push("顆粒小，很多粒子同時接觸水");
  else if (particle === "cube") parts.push("方糖只有外層接觸水");
  else parts.push("砂糖的表面面積介乎方糖和糖粉之間");
  if (stir === "none") parts.push("沒有攪拌時，糖粒附近的水會漸漸變濃");
  else parts.push("攪拌把附近較濃的溶液帶走");
  return `${parts.join("。")}。`;
}

function trialsTable(analysis, allowDelete) {
  if (!state.trials.length) return `<p class="quiet">還沒有記錄。</p>`;
  const used = new Set(analysis.best ? analysis.best.trials : []);
  const rows = state.trials.map((trial) => {
    const inBest = used.has(trial);
    return `<tr class="${inBest ? "" : "off"}">
      <td>${esc(levelLabel(state.factor, trial[state.factor], true))}</td>
      <td>${esc(sideText(trial))}</td>
      <td>${trial.time} 秒</td>
      <td>${inBest ? "同一組控制變數" : "控制變數不同"}</td>
      ${allowDelete ? `<td><button type="button" class="btn ghost small" data-act="delete-trial" data-id="${trial.id}">刪除</button></td>` : ""}
    </tr>`;
  }).join("");
  return `<table>
    <thead><tr><th>${esc(FACTOR_LABEL[state.factor])}</th><th>其他因素</th><th>時間</th><th>比較</th>${allowDelete ? "<th></th>" : ""}</tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function meanTable(analysis) {
  if (!analysis?.best?.levels.length) return `<p class="quiet">這一組還沒有可平均的數據。</p>`;
  const rows = analysis.best.levels.map((level) => `
    <tr>
      <td>${esc(levelLabel(state.factor, level.level))}</td>
      <td>${level.times.map((time) => `${time} 秒`).join("、")}</td>
      <td>${formatMean(level.mean)} 秒</td>
    </tr>`).join("");
  return `<table>
    <thead><tr><th>${esc(FACTOR_LABEL[state.factor])}</th><th>各次時間</th><th>平均</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`;
}

function sideText(trial) {
  const bits = [];
  if (state.factor !== "temp") bits.push(`${trial.temp}°C`);
  if (state.factor !== "particle") bits.push(levelLabel("particle", trial.particle, true));
  if (state.factor !== "stir") bits.push(levelLabel("stir", trial.stir, true));
  bits.push(`${trial.mass} g`, `${trial.volume} cm³`);
  return bits.join("、");
}

function planHTML() {
  const iv = state[state.factor] == null ? "未選" : levelLabel(state.factor, state[state.factor]);
  const bits = [];
  if (state.factor !== "temp") bits.push(state.temp == null ? "水溫未設定" : `${state.temp}°C`);
  if (state.factor !== "particle") bits.push(state.particle ? levelLabel("particle", state.particle, true) : "顆粒未選");
  if (state.factor !== "stir") bits.push(state.stir ? levelLabel("stir", state.stir, true) : "攪拌未選");
  bits.push(`${Number(state.mass).toFixed(1)} g`, `${state.volume} cm³`);
  const changed = Object.values(state.custom).some(Boolean);
  return `<div class="panel"><p><strong>今次自變數：</strong>${esc(iv)}</p><p><strong>保持不變：</strong>${esc(bits.join("、"))}</p>${changed ? "<p class=\"quiet\">你改過控制變數。只有其他因素完全相同的試驗，才能放在一起比較。</p>" : ""}</div>`;
}

function levelButtons() {
  return LEVELS[state.factor].map((level) => {
    const on = String(state[state.factor]) === String(level);
    return `<button type="button" class="level ${on ? "on" : ""}" data-act="level" data-level="${level}">${esc(levelLabel(state.factor, level))}</button>`;
  }).join("");
}

function locksHTML() {
  const rows = [
    ["mass", "糖的質量", `${Number(state.mass).toFixed(1)} g`, [[2, "2.0 g"], [5, "5.0 g"], [8, "8.0 g"]]],
    ["volume", "水的體積", `${state.volume} cm³`, [[50, "50 cm³"], [100, "100 cm³"], [200, "200 cm³"]]],
  ];
  if (state.factor !== "temp") rows.push(["temp", "水的溫度", state.temp == null ? "未設定" : `${state.temp}°C`, [[10, "10°C"], [25, "25°C"], [45, "45°C"], [60, "60°C"]]]);
  if (state.factor !== "particle") rows.push(["particle", "顆粒", state.particle ? levelLabel("particle", state.particle, true) : "未選", [["cube", "方糖"], ["granule", "砂糖"], ["powder", "糖粉"]]]);
  if (state.factor !== "stir") rows.push(["stir", "攪拌", state.stir ? levelLabel("stir", state.stir, true) : "未選", [["none", "不攪拌"], ["slow", "慢速"], ["fast", "快速"]]]);
  return rows.map(([key, name, current, options]) => {
    const open = state.custom[key];
    const chips = open ? `<div class="chips">${options.map(([value, label]) => `<button type="button" class="chip ${String(state[key]) === String(value) ? "on" : ""}" data-act="set-control" data-key="${key}" data-value="${value}">${label}</button>`).join("")}</div>` : `<button type="button" class="btn ghost small" data-act="unlock" data-key="${key}">更改</button>`;
    return `<div class="lock-row"><div><span>${name}</span><strong> ${esc(current)}</strong></div>${chips}</div>`;
  }).join("");
}

function pendingUnlockHTML() {
  if (!state.pendingUnlock) return "";
  return `<div class="feedback warn"><p>如果現在更改，這次試驗就多了一個改變的因素。之後只有其他因素仍然相同的試驗，才能公平比較。</p><div class="actions"><button type="button" class="btn ghost" data-act="cancel-unlock">取消</button><button type="button" class="btn copper" data-act="confirm-unlock">仍然更改</button></div></div>`;
}

function pendingFactorHTML() {
  if (!state.pendingFactor) return "";
  return `<div class="feedback warn"><p>改為探究「${esc(FACTOR_LABEL[state.pendingFactor])}」會清除變數、儀器、步驟和已記錄的試驗。</p><div class="actions"><button type="button" class="btn ghost" data-act="cancel-factor">取消</button><button type="button" class="btn copper" data-act="confirm-factor">確定更改</button></div></div>`;
}

function repeatHint() {
  if (state[state.factor] == null) return "";
  const count = state.trials.filter((trial) => String(trial[state.factor]) === String(state[state.factor]) && sameSnapshot(trial)).length;
  if (!count) return "";
  return `<p class="quiet">${esc(levelLabel(state.factor, state[state.factor], true))} 已記錄 ${count} 次。可以再做一次，分析時會取平均值。</p>`;
}

function runPrompt() {
  if (state.run.status === "idle") return "先選定今次的自變數，再把 100 cm³ 水倒入燒杯。";
  if (state.run.status === "poured") return "看溫度計。糖一入水就要計時，所以按「加入糖並計時」。";
  if (state.run.status === "running") return "觀察糖粒。畫面已加快，秒錶上的時間才是實驗時間。";
  if (state.run.status === "paused") return "已暫停。可以看看粒子模型，再繼續。";
  return "糖已看不見。記錄時間，然後只改變自變數，再做其他條件。";
}

function feedbackHTML() {
  if (!state.feedback) return "";
  return `<div class="feedback ${state.feedback.tone}" role="status">${state.feedback.lines.map((line) => `<p>${esc(line)}</p>`).join("")}</div>`;
}

function variableSummary() {
  if (!state.factor) return "<p>未分類。</p>";
  const groups = { independent: [], dependent: [], controlled: [] };
  for (const card of VARIABLE_CARDS) {
    const zone = state.variables[card.id];
    if (zone) groups[zone].push(card.text);
  }
  return ["independent", "dependent", "controlled"].map((zone) => `<p><strong>${ZONE_NAME[zone]}：</strong>${esc(groups[zone].join("、") || "未填")}</p>`).join("");
}

function rubricItem(name, flag) {
  const label = flag === true ? "做到" : flag === "partial" ? "部分做到" : flag ? "做到" : "未完成";
  return `<li><span>${name}</span><strong>${label}</strong></li>`;
}

function controlNote(analysis) {
  const controls = analysis.best?.controls || {};
  const recommended = recommendedControls(state.factor);
  const changed = Object.keys(controls).filter((key) => controls[key] !== recommended[key]);
  if (!changed.length) return `這組比較保持了建議的控制變數：${describeControls(controls)}。`;
  return `你把部分控制變數固定成另一個相同數值（${describeControls(controls)}）。只要每次都一樣，測試仍然公平。`;
}

function evidenceScaffold(analysis) {
  const levels = analysis.best.levels;
  const first = levels[0];
  const last = levels[levels.length - 1];
  const word = last.mean < first.mean ? "減至" : last.mean > first.mean ? "增至" : "仍約為";
  return `當${FACTOR_LABEL[state.factor]}由${levelLabel(state.factor, first.level, true)}變為${levelLabel(state.factor, last.level, true)}，平均溶解時間由 ${formatMean(first.mean)} 秒${word} ${formatMean(last.mean)} 秒。`;
}

function updateNotebookBits() {
  const question = document.getElementById("nb-question");
  if (question) question.textContent = state.questionText.trim() || "未寫";
  const hypothesis = document.getElementById("nb-hypothesis");
  if (hypothesis && state.factor) hypothesis.textContent = hypothesisSentence(state.factor, state.direction, state.because);
}

function questionChoice(id, text) {
  return `<button type="button" class="q-item ${state.questionPick === id ? "on" : ""}" data-act="qpick" data-pick="${id}">${esc(text)}</button>`;
}

function factorCard(id, kicker, title, detail) {
  return `<button type="button" class="choice ${state.factor === id ? "on" : ""}" data-act="factor" data-factor="${id}"><span class="kicker">${kicker}</span><strong>${title}</strong><span>${detail}</span></button>`;
}

function dirButton(id, label) {
  return `<button type="button" class="level ${state.direction === id ? "on" : ""}" data-act="direction" data-direction="${id}">${label}</button>`;
}

function cardButton(card, act) {
  const selected = state.selectedCard === card.id ? "selected" : "";
  return `<button type="button" class="card ${selected}" data-act="${act}" data-id="${card.id}">${esc(card.text)}</button>`;
}

function zoneHTML(zone, title, detail) {
  const cards = VARIABLE_CARDS.filter((card) => state.variables[card.id] === zone);
  return `<div class="zone"><h3>${title}</h3><p class="quiet">${detail}</p><button type="button" class="btn ghost small" data-act="place" data-zone="${zone}">放入這裡</button>${cards.map((card) => cardButton(card, "return-card")).join("")}</div>`;
}

function pick(act, value, label, current) {
  return `<button type="button" class="pick ${current === value ? "on" : ""}" data-act="${act}" data-value="${value}">${esc(label)}</button>`;
}

function hypothesisClauseText() {
  if (state.factor === "particle") return "如果糖的顆粒變小（表面面積增大）";
  if (state.factor === "stir") return "如果攪拌更有力";
  return "如果水的溫度升高";
}

function defaultQuestion(factor) {
  if (factor === "temp") return "水的溫度會怎樣影響糖完全溶解所需的時間？";
  if (factor === "particle") return "糖的顆粒大小會怎樣影響糖完全溶解所需的時間？";
  if (factor === "stir") return "攪拌會怎樣影響糖完全溶解所需的時間？";
  return "";
}

function conditionsReady() {
  return state.temp != null && state.particle && state.stir && state.mass && state.volume;
}

function snapshot() {
  return { temp: state.temp, particle: state.particle, stir: state.stir, mass: state.mass, volume: state.volume };
}

function sameSnapshot(trial) {
  const now = snapshot();
  return ["temp", "particle", "stir", "mass", "volume"].every((key) => trial[key] === now[key]);
}

function safetyReady() {
  return Object.values(state.safetyFlags).every(Boolean);
}

function shelfId(id) {
  if (id.startsWith("flask-")) return "water";
  if (id.startsWith("sugar-")) return "sugar";
  return id;
}

function cardText(id) {
  return VARIABLE_CARDS.find((card) => card.id === id)?.text || id;
}

function needsFactor(stage) {
  return ["hypothesis", "variables", "apparatus", "procedure", "experiment", "analysis", "conclusion", "evaluation", "report"].includes(stage);
}

function stageIndex(id) {
  return STAGES.findIndex((stage) => stage.id === id);
}

function todayHK() {
  return new Intl.DateTimeFormat("zh-HK", { timeZone: "Asia/Hong_Kong", year: "numeric", month: "long", day: "numeric" }).format(new Date());
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}
