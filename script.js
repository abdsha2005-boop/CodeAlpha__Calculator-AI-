const historyEl = document.getElementById('history');
const resultEl  = document.getElementById('result');
const aiBody    = document.getElementById('aiBody');

const opWords = { '+':'add', '−':'subtract', '×':'multiply', '÷':'divide' };

// Builds a plain-language, step-by-step explanation of the calculation
// that just ran. This is a self-contained rule-based "AI" — no network
// call — so it keeps working even when the files are opened offline.
function explainCalculation(a, op, b, result){
  const verb = opWords[op] || 'combine';
  const steps = [];

  steps.push(`Step 1: Read the two numbers — ${formatDisplay(a)} and ${formatDisplay(b)}.`);
  steps.push(`Step 2: The operator is "${op}", so the plan is to ${verb} them.`);

  if (op === '÷' && b === 0){
    steps.push(`Step 3: Dividing by 0 has no defined answer, so the result is "Error".`);
  } else {
    let workingLine;
    switch(op){
      case '+': workingLine = `${formatDisplay(a)} + ${formatDisplay(b)} = ${formatDisplay(result)}`; break;
      case '−': workingLine = `${formatDisplay(a)} − ${formatDisplay(b)} = ${formatDisplay(result)}`; break;
      case '×': workingLine = `${formatDisplay(a)} × ${formatDisplay(b)} = ${formatDisplay(result)}`; break;
      case '÷': workingLine = `${formatDisplay(a)} ÷ ${formatDisplay(b)} = ${formatDisplay(result)}`; break;
      default:  workingLine = `${formatDisplay(result)}`;
    }
    steps.push(`Step 3: Working it out — ${workingLine}.`);
    steps.push(`Step 4: Final answer: ${formatDisplay(result)}.`);
  }

  renderAiSteps(steps);
}

function renderAiSteps(steps){
  aiBody.innerHTML = steps.map(s => `<span class="step">${s}</span>`).join('');
  // restart the fade-in animation
  aiBody.style.animation = 'none';
  void aiBody.offsetWidth;
  aiBody.style.animation = '';
}

function resetAiPanel(){
  aiBody.innerHTML = "Do a calculation and I'll walk you through it, step by step.";
}

let current   = "0";
let previous  = null;
let operator  = null;
let justEvaluated = false;

function updateScreen(){
  resultEl.textContent = formatDisplay(current);
  historyEl.textContent = previous !== null && operator
    ? `${formatDisplay(previous)} ${operator}`
    : "\u00A0";
  highlightOperator();
}

function formatDisplay(value){
  if (value === "Error") return value;
  if (typeof value === "string" && (value.endsWith(".") || value === "-")) return value;
  const num = parseFloat(value);
  if (isNaN(num)) return value;
  const parts = value.toString().split(".");
  const intFormatted = Number(parts[0]).toLocaleString('en-US');
  return parts.length > 1 ? `${intFormatted}.${parts[1]}` : intFormatted;
}

// Toggles the "active" CSS class (defined in style.css) on the operator
// currently in use, so the UI highlights it in amber.
function highlightOperator(){
  document.querySelectorAll('.op').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.op === operator && previous !== null && !justEvaluated);
  });
}

function inputDigit(d){
  if (current === "Error" || justEvaluated){
    current = (d === ".") ? "0." : d;
    justEvaluated = false;
    updateScreen();
    return;
  }
  if (d === "." && current.includes(".")) return;
  if (current === "0" && d !== ".") current = d;
  else current += d;
  updateScreen();
}

function chooseOperator(op){
  if (current === "Error") return;
  if (previous !== null && operator && !justEvaluated){
    compute();
  }
  operator = op;
  previous = current;
  current = "0";
  justEvaluated = false;
  updateScreen();
}

function compute(){
  const a = parseFloat(previous);
  const b = parseFloat(current);
  if (isNaN(a) || isNaN(b)) return;

  const opUsed = operator;

  let r;
  switch(operator){
    case '+': r = a + b; break;
    case '−': r = a - b; break;
    case '×': r = a * b; break;
    case '÷':
      if (b === 0){
        current = "Error";
        previous = null;
        operator = null;
        justEvaluated = true;
        updateScreen();
        explainCalculation(a, opUsed, b, "Error");
        return;
      }
      r = a / b;
      break;
    default: return;
  }

  r = Math.round((r + Number.EPSILON) * 1e10) / 1e10;
  current = r.toString();
  previous = null;
  justEvaluated = true;
  updateScreen();
  explainCalculation(a, opUsed, b, r);
  addHistoryEntry(`${formatDisplay(a)} ${opUsed} ${formatDisplay(b)}`, current);
}

function clearAll(){
  current = "0";
  previous = null;
  operator = null;
  justEvaluated = false;
  updateScreen();
  resetAiPanel();
}

function backspace(){
  if (current === "Error" || justEvaluated){
    clearAll();
    return;
  }
  current = current.length > 1 ? current.slice(0, -1) : "0";
  updateScreen();
}

function percent(){
  if (current === "Error") return;
  current = (parseFloat(current) / 100).toString();
  updateScreen();
}

/* ---------- Memory (MC / MR / M+ / M−) ---------- */

let memoryValue = 0;
const memBadge = document.getElementById('memBadge');

function updateMemBadge(){
  memBadge.classList.toggle('visible', memoryValue !== 0);
}

function memoryClear(){
  memoryValue = 0;
  updateMemBadge();
}

function memoryRecall(){
  current = memoryValue.toString();
  justEvaluated = false;
  updateScreen();
}

function memoryAdd(){
  if (current === "Error") return;
  memoryValue += parseFloat(current) || 0;
  updateMemBadge();
}

function memorySubtract(){
  if (current === "Error") return;
  memoryValue -= parseFloat(current) || 0;
  updateMemBadge();
}

/* ---------- Scientific: √, x², 1/x, ± ---------- */

function sqrtCurrent(){
  const n = parseFloat(current);
  if (isNaN(n)) return;
  if (n < 0){
    current = "Error";
    updateScreen();
    renderAiSteps([
      `Step 1: Trying to take the square root of ${formatDisplay(n)}.`,
      `Step 2: Square roots of negative numbers aren't real numbers, so the result is "Error".`
    ]);
    return;
  }
  const r = Math.round((Math.sqrt(n) + Number.EPSILON) * 1e10) / 1e10;
  current = r.toString();
  justEvaluated = true;
  updateScreen();
  renderAiSteps([
    `Step 1: Take the square root of ${formatDisplay(n)}.`,
    `Step 2: √${formatDisplay(n)} = ${formatDisplay(r)}.`
  ]);
  addHistoryEntry(`√(${formatDisplay(n)})`, current);
}

function squareCurrent(){
  const n = parseFloat(current);
  if (isNaN(n)) return;
  const r = Math.round((n * n + Number.EPSILON) * 1e10) / 1e10;
  current = r.toString();
  justEvaluated = true;
  updateScreen();
  renderAiSteps([
    `Step 1: Multiply ${formatDisplay(n)} by itself.`,
    `Step 2: ${formatDisplay(n)} × ${formatDisplay(n)} = ${formatDisplay(r)}.`
  ]);
  addHistoryEntry(`(${formatDisplay(n)})²`, current);
}

function inverseCurrent(){
  const n = parseFloat(current);
  if (isNaN(n)) return;
  if (n === 0){
    current = "Error";
    updateScreen();
    renderAiSteps([
      `Step 1: Trying to divide 1 by ${formatDisplay(n)}.`,
      `Step 2: Dividing by 0 has no defined answer, so the result is "Error".`
    ]);
    return;
  }
  const r = Math.round((1 / n + Number.EPSILON) * 1e10) / 1e10;
  current = r.toString();
  justEvaluated = true;
  updateScreen();
  renderAiSteps([
    `Step 1: Divide 1 by ${formatDisplay(n)}.`,
    `Step 2: 1 ÷ ${formatDisplay(n)} = ${formatDisplay(r)}.`
  ]);
  addHistoryEntry(`1/(${formatDisplay(n)})`, current);
}

function negateCurrent(){
  if (current === "Error" || current === "0") return;
  current = current.startsWith('-') ? current.slice(1) : '-' + current;
  updateScreen();
}

/* ---------- History log ---------- */

const historyLogEl = document.getElementById('historyLog');
const clearHistoryBtn = document.getElementById('clearHistory');
let historyEntries = [];

function addHistoryEntry(expression, resultValue){
  historyEntries.unshift({ expression, resultValue });
  if (historyEntries.length > 20) historyEntries.pop();
  renderHistoryLog();
}

function renderHistoryLog(){
  if (historyEntries.length === 0){
    historyLogEl.innerHTML = '<li class="history-empty">No calculations yet.</li>';
    return;
  }
  historyLogEl.innerHTML = historyEntries.map((entry, i) => `
    <li class="history-item" data-index="${i}">
      <span class="expr">${entry.expression}</span>
      <span class="val">${formatDisplay(entry.resultValue)}</span>
    </li>
  `).join('');

  historyLogEl.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const idx = parseInt(item.dataset.index, 10);
      const entry = historyEntries[idx];
      if (!entry) return;
      current = entry.resultValue.toString();
      previous = null;
      operator = null;
      justEvaluated = true;
      updateScreen();
    });
  });
}

function clearHistoryLog(){
  historyEntries = [];
  renderHistoryLog();
}

/* ---------- Theme toggle (light/dark) ---------- */

const themeToggleBtn = document.getElementById('themeToggle');
let currentTheme = 'dark';

function applyTheme(theme){
  currentTheme = theme;
  document.body.setAttribute('data-theme', theme);
  themeToggleBtn.textContent = theme === 'light' ? '☀️' : '🌙';
}

function toggleTheme(){
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

themeToggleBtn.addEventListener('click', toggleTheme);
applyTheme('dark');

document.querySelectorAll('button[data-num]').forEach(btn=>{
  btn.addEventListener('click', ()=> inputDigit(btn.dataset.num));
});
document.querySelectorAll('button[data-op]').forEach(btn=>{
  btn.addEventListener('click', ()=> chooseOperator(btn.dataset.op));
});
document.querySelector('[data-action="equals"]').addEventListener('click', ()=>{
  if (previous !== null && operator) compute();
});
document.querySelector('[data-action="clear"]').addEventListener('click', clearAll);
document.querySelector('[data-action="backspace"]').addEventListener('click', backspace);
document.querySelector('[data-action="percent"]').addEventListener('click', percent);
document.querySelector('[data-action="mc"]').addEventListener('click', memoryClear);
document.querySelector('[data-action="mr"]').addEventListener('click', memoryRecall);
document.querySelector('[data-action="mplus"]').addEventListener('click', memoryAdd);
document.querySelector('[data-action="mminus"]').addEventListener('click', memorySubtract);
document.querySelector('[data-action="sqrt"]').addEventListener('click', sqrtCurrent);
document.querySelector('[data-action="square"]').addEventListener('click', squareCurrent);
document.querySelector('[data-action="inverse"]').addEventListener('click', inverseCurrent);
document.querySelector('[data-action="negate"]').addEventListener('click', negateCurrent);
clearHistoryBtn.addEventListener('click', clearHistoryLog);

const keyMap = { '*':'×', '/':'÷', '-':'−' };

window.addEventListener('keydown', (e)=>{
  const k = e.key;
  if (/^[0-9]$/.test(k)){ inputDigit(k); return; }
  if (k === '.'){ inputDigit('.'); return; }
  if (['+','-','*','/'].includes(k)){ chooseOperator(keyMap[k] || k); return; }
  if (k === 'Enter' || k === '='){ e.preventDefault(); if (previous !== null && operator) compute(); return; }
  if (k === 'Backspace'){ backspace(); return; }
  if (k === 'Escape'){ clearAll(); return; }
  if (k === '%'){ percent(); return; }
});

updateScreen();