/* =========================================================
   CALCORA — Smart Scientific Calculator
   CodeOrbit Internship · Task 3

   Features: scientific functions, DEG/RAD, history,
   memory (MC MR M+ M− MS), themes, keyboard support,
   copy result, π / e / random numbers.

   Expressions are evaluated with a small hand-written parser
   (no eval), so operator precedence is handled correctly:
     ( )  →  x! %  →  ^ (right-assoc)  →  unary −  →  × ÷  →  + −
   ========================================================= */

"use strict";

/* ---------- Element references ---------- */
const displayEl = document.getElementById("display");
const expressionEl = document.getElementById("expression");
const resultEl = document.getElementById("result");
const angleIndicator = document.getElementById("angleIndicator");
const memIndicator = document.getElementById("memIndicator");
const historyList = document.getElementById("historyList");
const historyEmpty = document.getElementById("historyEmpty");
const themeToggle = document.getElementById("themeToggle");
const toastEl = document.getElementById("toast");

/* ---------- State ---------- */
const STORAGE_KEY = "calcora-state-v2";
const MAX_HISTORY = 30;

const state = {
  expr: "",              // what the user is typing
  lastAnswer: 0,         // value of "Ans"
  justEvaluated: false,  // true right after "="
  angleMode: "DEG",
  memory: null,          // null = memory empty
  history: [],
  theme: null,
};

/* ---------- Safe localStorage helpers ---------- */
function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        lastAnswer: state.lastAnswer,
        angleMode: state.angleMode,
        memory: state.memory,
        history: state.history,
        theme: state.theme,
      })
    );
  } catch (_) {
    /* storage unavailable (private mode etc.) — the app still works */
  }
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved) {
      state.lastAnswer = Number.isFinite(saved.lastAnswer) ? saved.lastAnswer : 0;
      state.angleMode = saved.angleMode === "RAD" ? "RAD" : "DEG";
      state.memory = Number.isFinite(saved.memory) ? saved.memory : null;
      state.history = Array.isArray(saved.history) ? saved.history.slice(0, MAX_HISTORY) : [];
      state.theme = saved.theme === "light" || saved.theme === "dark" ? saved.theme : null;
    }
  } catch (_) {
    /* ignore corrupted / unavailable storage */
  }
}

/* =========================================================
   MATH ENGINE
   ========================================================= */
class CalcError extends Error {}

const FUNCTION_NAMES = ["sin", "cos", "tan", "log", "abs", "ln"];

/** Turn the display string into tokens. */
function tokenize(src) {
  const tokens = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (ch === " ") { i++; continue; }

    // Numbers: 12, 3.5, .5
    if (/[0-9.]/.test(ch)) {
      const match = src.slice(i).match(/^(\d+\.?\d*|\.\d+)/);
      if (!match) throw new CalcError("Syntax Error");
      i += match[0].length;
      if (src[i] === ".") throw new CalcError("Syntax Error");
      tokens.push({ type: "num", value: parseFloat(match[0]) });
      continue;
    }

    if (src.startsWith("Ans", i)) {
      tokens.push({ type: "num", value: state.lastAnswer });
      i += 3;
      continue;
    }

    const fn = FUNCTION_NAMES.find((name) => src.startsWith(name, i));
    if (fn) {
      tokens.push({ type: "func", name: fn });
      i += fn.length;
      continue;
    }

    if (ch === "√") { tokens.push({ type: "func", name: "√" }); i++; continue; }
    if (ch === "π") { tokens.push({ type: "num", value: Math.PI }); i++; continue; }
    if (ch === "e") { tokens.push({ type: "num", value: Math.E }); i++; continue; }

    const opMap = { "+": "+", "−": "-", "-": "-", "×": "*", "*": "*", "÷": "/", "/": "/", "^": "^", "!": "!", "%": "%", "(": "(", ")": ")" };
    if (opMap[ch]) {
      tokens.push({ type: "op", v: opMap[ch] });
      i++;
      continue;
    }

    throw new CalcError("Syntax Error");
  }
  return tokens;
}

/** Lanczos approximation of the gamma function (for non-integer factorials). */
function gamma(z) {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  z -= 1;
  let x = c[0];
  for (let k = 1; k < g + 2; k++) x += c[k] / (z + k);
  const t = z + g + 0.5;
  return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
}

function factorial(n) {
  if (!Number.isFinite(n) || n < 0) throw new CalcError("Math Error: x! needs x ≥ 0");
  if (Number.isInteger(n)) {
    if (n > 170) throw new CalcError("Overflow");
    let r = 1;
    for (let k = 2; k <= n; k++) r *= k;
    return r;
  }
  return gamma(n + 1);
}

function power(base, exp) {
  // Real odd roots of negative numbers, e.g. (−8)^(1/3) = −2
  if (base < 0 && !Number.isInteger(exp)) {
    const inv = 1 / exp;
    const roundedInv = Math.round(inv);
    if (Math.abs(inv - roundedInv) < 1e-10 && roundedInv % 2 !== 0) {
      return -Math.pow(-base, exp);
    }
    throw new CalcError("Math Error");
  }
  if (base === 0 && exp < 0) throw new CalcError("Cannot divide by 0");
  return Math.pow(base, exp);
}

/** Trig functions that give exact 0 / undefined at the right angles in DEG mode. */
function trig(name, x) {
  if (state.angleMode === "DEG") {
    const mod180 = ((x % 180) + 180) % 180;
    if (name === "sin" && mod180 === 0) return 0;
    if (name === "cos" && mod180 === 90) return 0;
    if (name === "tan" && mod180 === 0) return 0;
    if (name === "tan" && mod180 === 90) throw new CalcError("Math Error: tan undefined");
    x = (x * Math.PI) / 180;
  } else if (name === "tan" && Math.abs(Math.cos(x)) < 1e-15) {
    throw new CalcError("Math Error: tan undefined");
  }
  const r = Math[name](x);
  return Math.abs(r) < 1e-12 ? 0 : r; // sin(π) → 0 instead of 1.22e-16
}

function applyFunction(name, x) {
  switch (name) {
    case "sin":
    case "cos":
    case "tan":
      return trig(name, x);
    case "log":
      if (x <= 0) throw new CalcError("Math Error: log needs x > 0");
      return Math.log10(x);
    case "ln":
      if (x <= 0) throw new CalcError("Math Error: ln needs x > 0");
      return Math.log(x);
    case "√":
      if (x < 0) throw new CalcError("Math Error: √ of negative");
      return Math.sqrt(x);
    case "abs":
      return Math.abs(x);
    default:
      throw new CalcError("Syntax Error");
  }
}

/** Recursive-descent parser + evaluator. */
function evaluate(src) {
  if (!src.trim()) throw new CalcError("Empty");

  // Auto-close any brackets the user left open
  const opens = (src.match(/\(/g) || []).length;
  const closes = (src.match(/\)/g) || []).length;
  if (closes > opens) throw new CalcError("Syntax Error: extra )");
  src += ")".repeat(opens - closes);

  const tokens = tokenize(src);
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (tk, v) => tk && tk.type === "op" && tk.v === v;
  const startsOperand = (tk) => tk && (tk.type === "num" || tk.type === "func" || isOp(tk, "("));

  function parseExpression() {
    let value = parseTerm();
    while (isOp(peek(), "+") || isOp(peek(), "-")) {
      const op = tokens[pos++].v;
      const rhs = parseTerm();
      value = op === "+" ? value + rhs : value - rhs;
    }
    return value;
  }

  function parseTerm() {
    let value = parseUnary();
    for (;;) {
      const tk = peek();
      if (isOp(tk, "*") || isOp(tk, "/")) {
        pos++;
        const rhs = parseUnary();
        if (tk.v === "/") {
          if (rhs === 0) throw new CalcError("Cannot divide by 0");
          value /= rhs;
        } else {
          value *= rhs;
        }
      } else if (startsOperand(tk)) {
        value *= parsePower(); // implicit multiplication: 2π, 3sin(30), (2)(3)
      } else {
        break;
      }
    }
    return value;
  }

  function parseUnary() {
    if (isOp(peek(), "-")) { pos++; return -parseUnary(); }
    if (isOp(peek(), "+")) { pos++; return parseUnary(); }
    return parsePower();
  }

  function parsePower() {
    const base = parsePostfix();
    if (isOp(peek(), "^")) {
      pos++;
      return power(base, parseUnary()); // right-associative
    }
    return base;
  }

  function parsePostfix() {
    let value = parsePrimary();
    while (isOp(peek(), "!") || isOp(peek(), "%")) {
      value = tokens[pos++].v === "!" ? factorial(value) : value / 100;
    }
    return value;
  }

  function expectClose() {
    if (!isOp(peek(), ")")) throw new CalcError("Syntax Error");
    pos++;
  }

  function parsePrimary() {
    const tk = tokens[pos++];
    if (!tk) throw new CalcError("Incomplete expression");
    if (tk.type === "num") return tk.value;
    if (isOp(tk, "(")) {
      const v = parseExpression();
      expectClose();
      return v;
    }
    if (tk.type === "func") {
      let arg;
      if (isOp(peek(), "(")) {
        pos++;
        arg = parseExpression();
        expectClose();
      } else {
        arg = parsePower();
      }
      return applyFunction(tk.name, arg);
    }
    throw new CalcError("Syntax Error");
  }

  const result = parseExpression();
  if (pos < tokens.length) throw new CalcError("Syntax Error");
  if (Number.isNaN(result)) throw new CalcError("Math Error");
  if (!Number.isFinite(result)) throw new CalcError("Overflow");

  // Trim floating-point noise: 0.1 + 0.2 → 0.3
  const clean = parseFloat(result.toPrecision(12));
  return Object.is(clean, -0) ? 0 : clean;
}

/* ---------- Number formatting ---------- */
function formatNumber(v) {
  if (v === 0) return "0";
  const abs = Math.abs(v);
  if (abs >= 1e15 || abs < 1e-9) {
    return v.toExponential(8).replace(/\.?0+e/, "e");
  }
  const [intPart, decPart] = String(parseFloat(v.toPrecision(12))).split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart ? `${grouped}.${decPart}` : grouped;
}

/** Plain text for copying (no thousands separators). */
function plainNumber(v) {
  return formatNumber(v).replace(/,/g, "");
}

/** Text that can be inserted back into an expression. */
function toExpressionText(v) {
  const plain = plainNumber(v);
  if (plain.includes("e")) {
    const [mant, exp] = plain.split("e");
    return `(${mant}×10^(${Number(exp)}))`.replace(/-/g, "−");
  }
  return v < 0 ? `(${plain.replace("-", "−")})` : plain;
}

/* =========================================================
   INPUT HANDLING
   ========================================================= */
const BINARY_OPS = ["+", "−", "×", "÷", "^"];

function lastChar() {
  return state.expr.slice(-1);
}

/**
 * Insert text into the expression.
 * kind: "digit" | "value" | "fn" | "op" | "post" | "close" | "neg"
 */
function insert(text, kind = "digit") {
  // After "=", operators continue from the answer; anything else starts fresh.
  if (state.justEvaluated) {
    state.expr = kind === "op" || kind === "post" ? "Ans" : "";
    state.justEvaluated = false;
  }

  const last = lastChar();

  if (kind === "op") {
    if (state.expr === "") {
      if (text === "−") { state.expr = "−"; return render(); }   // leading negative
      state.expr = state.lastAnswer !== 0 ? "Ans" : "0";
    } else if (BINARY_OPS.includes(last)) {
      // allow a negative sign after ×, ÷, ^ (e.g. 5×−2), otherwise replace the operator
      if (text === "−" && ["×", "÷", "^"].includes(last)) {
        state.expr += text;
        return render();
      }
      state.expr = state.expr.slice(0, -1);
      if (BINARY_OPS.includes(lastChar())) state.expr = state.expr.slice(0, -1);
    } else if (last === "(" && text !== "−") {
      return; // can't start a bracket with ×, ÷, + or ^
    }
  }

  if (kind === "post") {
    if (state.expr === "" || BINARY_OPS.includes(last) || last === "(") return;
  }

  if (kind === "close") {
    const opens = (state.expr.match(/\(/g) || []).length;
    const closes = (state.expr.match(/\)/g) || []).length;
    if (opens <= closes || last === "(" || BINARY_OPS.includes(last)) return;
  }

  if (text === ".") {
    const currentNumber = state.expr.match(/[\d.]*$/)[0];
    if (currentNumber.includes(".")) return;
    if (currentNumber === "") text = "0.";
  }

  state.expr += text;
  render();
}

/** Remove the last token (whole function names at once). */
function backspace() {
  if (state.justEvaluated) {
    state.justEvaluated = false;
    render();
    return;
  }
  const multi = ["^(−1)", "sin(", "cos(", "tan(", "log(", "abs(", "ln(", "√(", "Ans"];
  const hit = multi.find((m) => state.expr.endsWith(m));
  state.expr = state.expr.slice(0, hit ? -hit.length : -1);
  render();
}

function clearAll() {
  state.expr = "";
  state.justEvaluated = false;
  render();
}

function calculate() {
  if (state.justEvaluated || !state.expr) return;
  try {
    const value = evaluate(state.expr);
    addToHistory(state.expr, value);
    state.lastAnswer = value;
    state.justEvaluated = true;
    saveState();
    render();
  } catch (err) {
    showError(err instanceof CalcError ? err.message : "Error");
  }
}

/** Current numeric value: the answer after "=", or the live value of the expression. */
function currentValue() {
  if (state.justEvaluated) return state.lastAnswer;
  if (!state.expr) return state.lastAnswer;
  return evaluate(state.expr);
}

/* ---------- Memory ---------- */
function memoryAction(action) {
  try {
    switch (action) {
      case "mc":
        state.memory = null;
        toast("Memory cleared");
        break;
      case "mr":
        if (state.memory === null) return toast("Memory is empty");
        insert(toExpressionText(state.memory), "value");
        break;
      case "ms":
        state.memory = currentValue();
        toast(`Stored ${formatNumber(state.memory)} in memory`);
        break;
      case "mplus":
        state.memory = parseFloat(((state.memory ?? 0) + currentValue()).toPrecision(12));
        toast(`Memory = ${formatNumber(state.memory)}`);
        break;
      case "mminus":
        state.memory = parseFloat(((state.memory ?? 0) - currentValue()).toPrecision(12));
        toast(`Memory = ${formatNumber(state.memory)}`);
        break;
    }
  } catch (err) {
    toast("Finish the expression first");
  }
  saveState();
  renderMemory();
}

/* ---------- History ---------- */
function addToHistory(expr, value) {
  state.history.unshift({ expr, value, time: Date.now() });
  state.history = state.history.slice(0, MAX_HISTORY);
  justAdded = true;
}

let justAdded = false; // animate only the newest history entry

function renderHistory() {
  historyList.innerHTML = "";
  historyEmpty.hidden = state.history.length > 0;

  state.history.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "history-item";
    if (index === 0 && justAdded) li.classList.add("new");

    const exprBtn = document.createElement("button");
    exprBtn.type = "button";
    exprBtn.className = "history-expr";
    exprBtn.textContent = `${item.expr} =`;
    exprBtn.title = "Edit this expression";
    exprBtn.addEventListener("click", () => {
      state.expr = item.expr;
      state.justEvaluated = false;
      render();
    });

    const resBtn = document.createElement("button");
    resBtn.type = "button";
    resBtn.className = "history-res";
    resBtn.textContent = formatNumber(item.value);
    resBtn.title = "Use this answer";
    resBtn.addEventListener("click", () => insert(toExpressionText(item.value), "value"));

    const time = document.createElement("div");
    time.className = "history-time";
    time.textContent = new Date(item.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    li.append(exprBtn, resBtn, time);
    historyList.appendChild(li);
  });
  justAdded = false;
}

/* =========================================================
   RENDERING
   ========================================================= */
function render() {
  displayEl.classList.remove("error");
  displayEl.classList.toggle("evaluated", state.justEvaluated);

  if (state.justEvaluated) {
    expressionEl.textContent = `${state.history[0]?.expr ?? ""} =`;
    resultEl.textContent = formatNumber(state.lastAnswer);
  } else {
    expressionEl.textContent = state.expr || "0";
    resultEl.textContent = livePreview();
  }

  const len = expressionEl.textContent.length;
  expressionEl.classList.toggle("long", !state.justEvaluated && len > 14 && len <= 24);
  expressionEl.classList.toggle("longer", !state.justEvaluated && len > 24);
  resultEl.classList.toggle("long", resultEl.textContent.length > 14);

  renderHistory();
}

/** Show "= value" while typing, only when there is something to compute. */
function livePreview() {
  if (!state.expr || /^[\d.]+$/.test(state.expr)) return "";
  try {
    return `= ${formatNumber(evaluate(state.expr))}`;
  } catch (_) {
    return "";
  }
}

function showError(message) {
  displayEl.classList.add("error");
  resultEl.textContent = message;
}

function renderMemory() {
  memIndicator.hidden = state.memory === null;
  memIndicator.title = state.memory === null ? "" : `Memory: ${formatNumber(state.memory)}`;
}

function renderAngle() {
  angleIndicator.textContent = state.angleMode;
  document.querySelectorAll("[data-angle]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.angle === state.angleMode));
  });
}

function setAngle(mode) {
  state.angleMode = mode;
  saveState();
  renderAngle();
  render(); // refresh the live preview with the new mode
}

/* ---------- Theme ---------- */
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "dark" ? "☀" : "☾";
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
}

function toggleTheme() {
  state.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(state.theme);
  saveState();
}

/* ---------- Copy & toast ---------- */
async function copyResult() {
  let text;
  try {
    text = plainNumber(currentValue());
  } catch (_) {
    return toast("Nothing to copy yet");
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch (_) {
    // Fallback for browsers / file:// pages without the Clipboard API
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  toast(`Copied ${text}`);
}

let toastTimer;
function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1600);
}

/* =========================================================
   EVENTS
   ========================================================= */
function handleButton(btn) {
  const { action, insert: text, kind } = btn.dataset;

  if (text !== undefined) {
    insert(text, kind || "digit");
    return;
  }

  switch (action) {
    case "equals": calculate(); break;
    case "clear": clearAll(); break;
    case "back": backspace(); break;
    case "copy": copyResult(); break;
    case "theme": toggleTheme(); break;
    case "rand": insert(Math.random().toFixed(6), "value"); break;
    case "mc":
    case "mr":
    case "ms":
    case "mplus":
    case "mminus":
      memoryAction(action);
      break;
  }
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-insert], button[data-action]");
  if (btn) handleButton(btn);

  const angleBtn = e.target.closest("button[data-angle]");
  if (angleBtn) setAngle(angleBtn.dataset.angle);
});

document.getElementById("clearHistory").addEventListener("click", () => {
  if (!state.history.length) return;
  state.history = [];
  saveState();
  renderHistory();
  toast("History cleared");
});

/* ---------- Keyboard support ---------- */
const keyMap = new Map();
document.querySelectorAll("[data-key]").forEach((btn) => {
  btn.dataset.key.split(" ").forEach((k) => keyMap.set(k, btn));
});

function flash(btn) {
  btn.classList.add("pressed");
  setTimeout(() => btn.classList.remove("pressed"), 120);
}

document.addEventListener("keydown", (e) => {
  // Ctrl/Cmd + C copies the result (unless the user selected some text)
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c") {
    if (window.getSelection().toString()) return;
    e.preventDefault();
    copyResult();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === "d" || e.key === "D") {
    setAngle(state.angleMode === "DEG" ? "RAD" : "DEG");
    return;
  }

  const btn = keyMap.get(e.key) || keyMap.get(e.key.toLowerCase());
  if (btn) {
    e.preventDefault(); // stops Enter from also "clicking" a focused button
    flash(btn);
    handleButton(btn);
  }
});

/* =========================================================
   INIT
   ========================================================= */
loadState();
applyTheme(
  state.theme ||
    (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
);
renderAngle();
renderMemory();
render();
