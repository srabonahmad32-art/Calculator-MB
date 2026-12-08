(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const expressionEl = $("expression");
  const resultEl = $("result");
  const displayLabel = $("displayLabel");
  let expression = "";
  let justCalculated = false;
  let angleMode = "DEG";
  let currentMode = "normal";
  let history = [];

  const currencies = {
    USD: "US Dollar", BDT: "Bangladeshi Taka", EUR: "Euro", GBP: "British Pound",
    INR: "Indian Rupee", JPY: "Japanese Yen", CAD: "Canadian Dollar", AUD: "Australian Dollar",
    CNY: "Chinese Yuan", SGD: "Singapore Dollar", SAR: "Saudi Riyal", AED: "UAE Dirham",
    PKR: "Pakistani Rupee", NPR: "Nepalese Rupee", LKR: "Sri Lankan Rupee", MYR: "Malaysian Ringgit",
    THB: "Thai Baht", KRW: "South Korean Won", CHF: "Swiss Franc", NZD: "New Zealand Dollar",
    HKD: "Hong Kong Dollar", QAR: "Qatari Riyal", KWD: "Kuwaiti Dinar", OMR: "Omani Rial",
    IDR: "Indonesian Rupiah", TRY: "Turkish Lira", RUB: "Russian Ruble", SEK: "Swedish Krona",
    NOK: "Norwegian Krone", DKK: "Danish Krone", ZAR: "South African Rand", BRL: "Brazilian Real"
  };

  function updateDisplay() {
    expressionEl.textContent = expression || "0";
  }

  function addToExpression(value) {
    if (justCalculated && /[0-9.(π]/.test(value)) expression = "";
    justCalculated = false;
    expression += value;
    resultEl.textContent = "";
    updateDisplay();
  }

  function clearAll() {
    expression = "";
    resultEl.textContent = "";
    justCalculated = false;
    updateDisplay();
  }

  function backspace() {
    expression = expression.slice(0, -1);
    justCalculated = false;
    resultEl.textContent = "";
    updateDisplay();
  }

  function tokenize(input) {
    const s = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/\s+/g, "");
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const rest = s.slice(i);
      const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      const identifier = rest.match(/^[a-z]+/i);
      if (number) { tokens.push({type:"number", value:Number(number[0])}); i += number[0].length; continue; }
      if (identifier) { tokens.push({type:"name", value:identifier[0].toLowerCase()}); i += identifier[0].length; continue; }
      const ch = s[i];
      if ("+-*/^()%!".includes(ch)) { tokens.push({type:"symbol", value:ch}); i++; continue; }
      if (ch === "π") { tokens.push({type:"number", value:Math.PI}); i++; continue; }
      throw new Error("Invalid character");
    }
    return tokens;
  }

  function evaluate(input) {
    const tokens = tokenize(input);
    let pos = 0;
    const peek = () => tokens[pos];
    const take = () => tokens[pos++];
    const toRadians = (x) => angleMode === "DEG" ? x * Math.PI / 180 : x;
    const fromRadians = (x) => angleMode === "DEG" ? x * 180 / Math.PI : x;

    function primary() {
      const t = take();
      if (!t) throw new Error("Incomplete expression");
      if (t.value === "+") return unary();
      if (t.value === "-") return -unary();
      if (t.value === "(") {
        const value = addSub();
        if (!peek() || take().value !== ")") throw new Error("Missing )");
        return value;
      }
      if (t.type === "number") return t.value;
      if (t.type === "name") {
        if (t.value === "pi") return Math.PI;
        if (t.value === "e") return Math.E;
        if (!peek() || take().value !== "(") throw new Error("Function needs parentheses");
        const x = addSub();
        if (!peek() || take().value !== ")") throw new Error("Missing )");
        const functions = {
          sin: x => Math.sin(toRadians(x)), cos: x => Math.cos(toRadians(x)),
          tan: x => Math.tan(toRadians(x)), asin: x => fromRadians(Math.asin(x)),
          acos: x => fromRadians(Math.acos(x)), atan: x => fromRadians(Math.atan(x)),
          sqrt: Math.sqrt, log: Math.log10, ln: Math.log, abs: Math.abs
        };
        if (!functions[t.value]) throw new Error("Unknown function");
        return functions[t.value](x);
      }
      throw new Error("Unexpected input");
    }
    function postfix() {
      let value = primary();
      while (peek() && peek().value === "!") {
        take();
        if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error("Factorial requires an integer from 0 to 170");
        let n = 1;
        for (let k = 2; k <= value; k++) n *= k;
        value = n;
      }
      return value;
    }
    function power() {
      let value = postfix();
      if (peek() && peek().value === "^") { take(); value = Math.pow(value, unary()); }
      return value;
    }
    function unary() { return power(); }
    function mulDiv() {
      let value = unary();
      while (peek() && ["*","/","%"].includes(peek().value)) {
        const op = take().value, rhs = unary();
        if (op === "*") value *= rhs;
        else if (op === "/") value /= rhs;
        else value %= rhs;
      }
      return value;
    }
    function addSub() {
      let value = mulDiv();
      while (peek() && ["+","-"].includes(peek().value)) {
        const op = take().value, rhs = mulDiv();
        value = op === "+" ? value + rhs : value - rhs;
      }
      return value;
    }
    if (!tokens.length) throw new Error("Enter a calculation");
    const answer = addSub();
    if (pos !== tokens.length) throw new Error("Check your expression");
    if (!Number.isFinite(answer)) throw new Error("Math error");
    return answer;
  }

  function formatNumber(value) {
    return Number(value.toPrecision(12)).toLocaleString("en-US", {maximumFractionDigits: 10});
  }

  function calculate() {
    try {
      const answer = evaluate(expression);
      const formatted = formatNumber(answer);
      resultEl.textContent = "= " + formatted;
      addHistory(expression, formatted);
      expression = String(Number(answer.toPrecision(12)));
      justCalculated = true;
      updateDisplay();
    } catch (error) {
      resultEl.textContent = error.message || "Invalid expression";
    }
  }

  function addHistory(expr, answer) {
    history.unshift({expr, answer});
    history = history.slice(0, 30);
    renderHistory();
  }

  function renderHistory() {
    const list = $("historyList");
    if (!history.length) {
      list.innerHTML = '<p class="empty-history">No calculations yet.</p>';
      return;
    }
    list.replaceChildren();
    history.forEach(item => {
      const div = document.createElement("div");
      div.className = "history-item";
      const expr = document.createElement("span");
      expr.textContent = item.expr;
      const answer = document.createElement("strong");
      answer.textContent = "= " + item.answer;
      div.append(expr, answer);
      list.append(div);
    });
  }

  function setMode(mode) {
    currentMode = mode;
    document.querySelectorAll(".tab").forEach(btn => btn.classList.toggle("active", btn.dataset.mode === mode));
    $("normalKeys").classList.toggle("hidden", mode !== "normal");
    $("scientificKeys").classList.toggle("hidden", mode !== "scientific");
    $("moneyPanel").classList.toggle("hidden", mode !== "money");
    $("angleRow").classList.toggle("hidden", mode !== "scientific");
    $("display").classList.toggle("hidden", mode === "money");
    $("calculatorPanel").classList.toggle("money-mode", mode === "money");
    displayLabel.textContent = mode === "normal" ? "NORMAL CALCULATOR" : mode === "scientific" ? "SCIENTIFIC CALCULATOR" : "MONEY CHANGER";
    if (mode === "money") {
      $("expression").textContent = "Currency converter";
      $("result").textContent = "";
    } else updateDisplay();
  }

  document.querySelectorAll(".tab").forEach(btn => btn.addEventListener("click", () => setMode(btn.dataset.mode)));
  document.querySelectorAll(".keypad").forEach(pad => pad.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.dataset.action === "clear") clearAll();
    else if (button.dataset.action === "backspace") backspace();
    else if (button.dataset.action === "equals") calculate();
    else if (button.dataset.value) addToExpression(button.dataset.value);
  }));

  $("degButton").addEventListener("click", () => setAngle("DEG"));
  $("radButton").addEventListener("click", () => setAngle("RAD"));
  function setAngle(mode) {
    angleMode = mode;
    $("degButton").classList.toggle("active", mode === "DEG");
    $("radButton").classList.toggle("active", mode === "RAD");
  }

  $("historyToggle").addEventListener("click", () => $("historyPanel").classList.toggle("hidden"));
  $("clearHistory").addEventListener("click", () => { history = []; renderHistory(); });

  document.addEventListener("keydown", event => {
    if (currentMode === "money" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[0-9.]$/.test(event.key)) addToExpression(event.key);
    else if (["+", "-", "*", "/", "%", "^", "(", ")", "!"].includes(event.key)) addToExpression(event.key);
    else if (event.key === "Enter" || event.key === "=") { event.preventDefault(); calculate(); }
    else if (event.key === "Backspace") backspace();
    else if (event.key === "Escape") clearAll();
  });

  function fillCurrencies() {
    const from = $("fromCurrency"), to = $("toCurrency");
    Object.entries(currencies).forEach(([code, name]) => {
      [from, to].forEach(select => {
        const option = document.createElement("option");
        option.value = code;
        option.textContent = `${code} — ${name}`;
        select.append(option);
      });
    });
    from.value = "USD";
    to.value = "BDT";
  }

  $("swapCurrencies").addEventListener("click", () => {
    const from = $("fromCurrency"), to = $("toCurrency");
    const old = from.value; from.value = to.value; to.value = old;
  });

  async function convertCurrency() {
    const amount = Number($("amount").value);
    const from = $("fromCurrency").value;
    const to = $("toCurrency").value;
    const output = $("conversionResult");
    const note = $("rateNote");
    if (!Number.isFinite(amount) || amount < 0) {
      output.textContent = "Please enter a valid amount.";
      return;
    }
    output.textContent = "Getting latest exchange rate…";
    note.textContent = "Connecting to exchange-rate service.";
    $("convertButton").disabled = true;
    try {
      const response = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(from)}`);
      if (!response.ok) throw new Error("Exchange service unavailable");
      const data = await response.json();
      if (data.result !== "success" || !data.rates || typeof data.rates[to] !== "number") throw new Error("Rate not available");
      const rate = data.rates[to];
      output.textContent = `${formatNumber(amount)} ${from} = ${formatNumber(amount * rate)} ${to}`;
      const date = data.time_last_update_utc ? new Date(data.time_last_update_utc).toLocaleString() : "latest available";
      note.textContent = `Rate: 1 ${from} = ${formatNumber(rate)} ${to} • Updated: ${date}`;
    } catch (error) {
      output.textContent = "Could not get the exchange rate. Check your internet and try again.";
      note.textContent = "Live rates are supplied by open.er-api.com.";
    } finally {
      $("convertButton").disabled = false;
    }
  }
  $("convertButton").addEventListener("click", convertCurrency);

  fillCurrencies();
  renderHistory();
  updateDisplay();
})(); 
