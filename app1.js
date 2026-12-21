"use strict";

const $ = id => document.getElementById(id);
const $$ = selector => [...document.querySelectorAll(selector)];
const STORAGE = "utilityHub_complete_v1";

function readStore() {
  try { return JSON.parse(localStorage.getItem(STORAGE)) || {}; }
  catch { return {}; }
}
const state = readStore();

function saveStore() {
  try { localStorage.setItem(STORAGE, JSON.stringify(state)); } catch {}
}

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2400);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
}

function downloadFile(name, content, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], {type});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    document.body.appendChild(t);
    t.select();
    document.execCommand("copy");
    t.remove();
  }
  toast("Copied.");
}

/* APP NAVIGATION is handled by the full-screen launcher below. */

if (state.lightTheme) document.body.classList.add("light-theme");

$("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("light-theme");
  state.lightTheme = document.body.classList.contains("light-theme");
  saveStore();
});

/* SCIENTIFIC CALCULATOR */
let lastAnswer = 0;

function evaluateScientific(input) {
  let s = input.trim().toLowerCase();
  if (!s) throw Error("Enter an expression.");

  s = s.replace(/\bpi\b/g, "PI")
       .replace(/\bans\b/g, String(lastAnswer))
       .replace(/\bpi\b/g, "Math.PI")
       .replace(/\be\b/g, "Math.E")
       .replace(/\^/g, "**");

  s = s.replace(/\bsin\s*\(/g, "Math.sin(Math.PI/180*")
       .replace(/\bcos\s*\(/g, "Math.cos(Math.PI/180*")
       .replace(/\btan\s*\(/g, "Math.tan(Math.PI/180*")
       .replace(/\bsqrt\s*\(/g, "Math.sqrt(")
       .replace(/\blog\s*\(/g, "Math.log10(")
       .replace(/\bln\s*\(/g, "Math.log(")
       .replace(/\babs\s*\(/g, "Math.abs(");

  if (!/^[\d\s.+\-*/()%!,MathPIE*]+$/.test(s)) {
    throw Error("Unsupported expression.");
  }

  const value = Function('"use strict";return (' + s + ')')();
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw Error("Result is not a finite number.");
  }
  return value;
}

$("scientificKeys").addEventListener("click", event => {
  const button = event.target.closest("[data-insert]");
  if (!button) return;
  const input = $("scientificExpr");
  input.setRangeText(button.dataset.insert, input.selectionStart, input.selectionEnd, "end");
  input.focus();
});

$("clearScientific").addEventListener("click", () => {
  $("scientificExpr").value = "";
  $("scientificResult").textContent = "—";
});

function calculateScientific() {
  try {
    lastAnswer = evaluateScientific($("scientificExpr").value);
    $("scientificResult").textContent = String(Number(lastAnswer.toPrecision(12)));
  } catch (error) {
    $("scientificResult").textContent = error.message;
  }
}
$("calculateScientific").addEventListener("click", calculateScientific);
$("scientificExpr").addEventListener("keydown", e => {
  if (e.key === "Enter") calculateScientific();
});

/* ALGEBRA ENGINE
   Represents a polynomial as:
   Map(power, coefficient), e.g. 2x² + 3x + 4 => {2:2, 1:3, 0:4}
*/
const EPS = 1e-10;

function cleanPoly(poly) {
  const result = new Map();
  for (const [power, coefficient] of poly) {
    if (!Number.isInteger(power) || power < 0 || power > 100) {
      throw Error("Only non-negative integer powers up to 100 are supported.");
    }
    if (Math.abs(coefficient) > EPS) result.set(power, coefficient);
  }
  return result;
}

function constant(value) {
  return new Map(Math.abs(value) < EPS ? [] : [[0, value]]);
}

function variable() {
  return new Map([[1, 1]]);
}

function polyAdd(a, b, sign = 1) {
  const result = new Map(a);
  for (const [power, coefficient] of b) {
    result.set(power, (result.get(power) || 0) + coefficient * sign);
  }
  return cleanPoly(result);
}

function polyMultiply(a, b) {
  const result = new Map();
  for (const [p1, c1] of a) {
    for (const [p2, c2] of b) {
      const power = p1 + p2;
      result.set(power, (result.get(power) || 0) + c1 * c2);
    }
  }
  return cleanPoly(result);
}

function polyDivide(a, b) {
  if (!b.size) throw Error("Division by zero is undefined.");

  // Divisor must be a monomial for this polynomial division mode.
  if (b.size !== 1) {
    throw Error("For division, use a single-term divisor such as 2x or 3.");
  }

  const [[divisorPower, divisorCoefficient]] = b;
  if (Math.abs(divisorCoefficient) < EPS) throw Error("Division by zero.");

  const result = new Map();
  for (const [power, coefficient] of a) {
    if (power < divisorPower) {
      throw Error("This division produces a negative power or a fraction.");
    }
    result.set(power - divisorPower, coefficient / divisorCoefficient);
  }
  return cleanPoly(result);
}

function polyPower(poly, exponent) {
  if (!Number.isInteger(exponent) || exponent < 0 || exponent > 20) {
    throw Error("Use a whole-number exponent from 0 to 20.");
  }
  let result = constant(1);
  for (let i = 0; i < exponent; i++) result = polyMultiply(result, poly);
  return result;
}

function formatNumber(n) {
  if (Math.abs(n) < EPS) return "0";
  if (Math.abs(n - Math.round(n)) < EPS) return String(Math.round(n));
  return String(Number(n.toPrecision(10)));
}

function formatPoly(poly) {
  poly = cleanPoly(poly);
  if (!poly.size) return "0";

  const terms = [...poly.entries()].sort((a, b) => b[0] - a[0]);
  let output = "";

  for (const [power, coefficient] of terms) {
    if (Math.abs(coefficient) < EPS) continue;
    const negative = coefficient < 0;
    const abs = Math.abs(coefficient);
    let term = "";

    if (power === 0) term = formatNumber(abs);
    else {
      const coefficientText = Math.abs(abs - 1) < EPS ? "" : formatNumber(abs);
      term = coefficientText + "x" + (power === 1 ? "" : "^" + power);
    }

    if (!output) output = (negative ? "-" : "") + term;
    else output += negative ? " - " + term : " + " + term;
  }

  return output || "0";
}

function polyEqual(a, b) {
  const diff = polyAdd(a, b, -1);
  return diff.size === 0;
}

function tokenizeAlgebra(source) {
  let s = source.replace(/[×·]/g, "*")
                .replace(/[÷]/g, "/")
                .replace(/[−–]/g, "-")
                .replace(/²/g, "^2")
                .replace(/³/g, "^3")
                .replace(/=/g, " = ")
                .replace(/\s+/g, " ")
                .trim();

  // Make "2x" into "2*x", and "x(x+1)" into "x*(x+1)".
  s = s.replace(/(\d)(x\b)/gi, "$1*$2")
       .replace(/(\d)\(/g, "$1*(")
       .replace(/x\(/gi, "x*(")
       .replace(/\)(x|\d|\()/gi, ")*$1")
       .replace(/\s+/g, " ");

  const tokens = s.match(/\d+(?:\.\d+)?|x|[()+\-*/^=]/gi);
  if (!tokens || tokens.join("").replace(/x/gi, "x") !== s.replace(/\s/g, "").replace(/X/g, "x")) {
    throw Error("Check the expression. Use numbers, x, brackets and + − × ÷ ^.");
  }

  return tokens.map(token => token.toLowerCase());
}

function parseAlgebraSide(source) {
  const tokens = tokenizeAlgebra(source);
  let index = 0;

  function peek() { return tokens[index]; }
  function take() { return tokens[index++]; }

  function primary() {
    const token = peek();

    if (token === "+" || token === "-") {
      take();
      const value = primary();
      return token === "-" ? polyMultiply(constant(-1), value) : value;
    }

    if (token === "(") {
      take();
      const value = expression();
      if (take() !== ")") throw Error("Missing closing bracket.");
      return value;
    }

    if (token === "x") {
      take();
      return variable();
    }

    if (token && /^\d+(?:\.\d+)?$/.test(token)) {
      take();
      return constant(Number(token));
    }

    throw Error("Unexpected symbol: " + (token || "end of expression"));
  }

  function power() {
    let value = primary();
    while (peek() === "^") {
      take();
      const exponentToken = take();
      if (!exponentToken || !/^\d+$/.test(exponentToken)) {
        throw Error("Use a whole-number exponent, such as x^2.");
      }
      value = polyPower(value, Number(exponentToken));
    }
    return value;
  }

  function product() {
    let value = power();
    while (peek() === "*" || peek() === "/") {
      const operator = take();
      const right = power();
      value = operator === "*" ? polyMultiply(value, right) : polyDivide(value, right);
    }
    return value;
  }

  function expression() {
    let value = product();
    while (peek() === "+" || peek() === "-") {
      const operator = take();
      const right = product();
      value = polyAdd(value, right, operator === "+" ? 1 : -1);
    }
    return value;
  }

  const result = expression();
  if (index !== tokens.length) throw Error("Unexpected symbol: " + tokens[index]);
  return result;
}

function splitEquation(source) {
  const parts = source.split("=");
  if (parts.length > 2) throw Error("Use only one equals sign in an equation.");
  return parts;
}

function solveAlgebra() {
  const input = $("algebraExpression").value.trim();
  const steps = [];
  const answer = $("algebraAnswer");
  const list = $("algebraSteps");
  const message = $("algebraMessage");

  answer.textContent = "—";
  list.innerHTML = "";
  message.textContent = "";

  try {
    if (!input) throw Error("Enter an expression or equation.");

    const [leftSource, rightSource] = splitEquation(input);
    const left = parseAlgebraSide(leftSource);
    steps.push("Original expression: " + input);
    steps.push("Simplify the left side: " + formatPoly(left));

    if (rightSource === undefined) {
      answer.textContent = formatPoly(left);
      steps.push("Combine all terms with the same power of x.");
      steps.push("Write the result in descending powers of x.");
      message.textContent = "Expression simplified.";
    } else {
      const right = parseAlgebraSide(rightSource);
      steps.push("Simplify the right side: " + formatPoly(right));

      if (polyEqual(left, right)) {
        answer.textContent = "Both sides are identical";
        steps.push("The left side and right side simplify to the same polynomial.");
        message.textContent = "Identity: true for every allowed value of x.";
      } else {
        const difference = polyAdd(left, right, -1);
        const powers = [...difference.keys()];

        if (powers.some(power => power > 1)) {
          answer.textContent = formatPoly(left) + " = " + formatPoly(right);
          steps.push("The equation is not linear.");
          steps.push("This solver can simplify both sides, but does not solve general higher-degree equations.");
          message.textContent = "Equation simplified; higher-degree solving is not supported.";
        } else {
          const a = difference.get(1) || 0;
          const b = difference.get(0) || 0;

          if (Math.abs(a) < EPS) {
            if (Math.abs(b) < EPS) {
              answer.textContent = "All values of x";
              steps.push("Both sides are equivalent, so every value of x satisfies the equation.");
            } else {
              answer.textContent = "No solution";
              steps.push("The variable terms cancel, leaving the false statement " + formatNumber(b) + " = 0.");
            }
          } else {
            steps.push("Move all terms to one side: " + formatPoly(difference) + " = 0.");
            steps.push("Move the constant term: " + formatNumber(a) + "x = " + formatNumber(-b) + ".");
            const x = -b / a;
            steps.push("Divide both sides by " + formatNumber(a) + ".");
            answer.textContent = "x = " + formatNumber(x);
            steps.push("Solution: x = " + formatNumber(x));
          }
          message.textContent = "Equation solved.";
        }
      }
    }

    for (const step of steps) {
      const li = document.createElement("li");
      li.textContent = step;
      list.appendChild(li);
    }
  } catch (error) {
    answer.textContent = "Unable to solve";
    const li = document.createElement("li");
    li.textContent = error.message;
    list.appendChild(li);
    message.textContent = error.message;
  }
}

$("solveAlgebra").addEventListener("click", solveAlgebra);
$("algebraExpression").addEventListener("keydown", event => {
  if (event.key === "Enter") solveAlgebra();
});
$("clearAlgebra").addEventListener("click", () => {
  $("algebraExpression").value = "";
  $("algebraAnswer").textContent = "Your answer will appear here.";
  $("algebraSteps").innerHTML = "<li>Enter an expression above to begin.</li>";
  $("algebraMessage").textContent = "";
});
$("copyAlgebra").addEventListener("click", () => copyText($("algebraAnswer").textContent));

$$("[data-example]").forEach(button => {
  button.addEventListener("click", () => {
    $("algebraExpression").value = button.dataset.example;
    solveAlgebra();
  });
});

const calcModes = {
  scientific:"calcScientific",
  algebra:"calcAlgebra",
  units:"calcUnits",
  percentage:"calcPercentage"
};

$$("[data-calc-mode]").forEach(button => {
  button.addEventListener("click", () => {
    $$("[data-calc-mode]").forEach(b => b.classList.toggle("active", b === button));
    Object.entries(calcModes).forEach(([mode, id]) => {
      $(id).classList.toggle("hidden", mode !== button.dataset.calcMode);
    });
  });
});

/* UNIT CONVERTER */
const unitTables = {
  length: {
    Meter:1, Kilometer:1000, Centimeter:.01, Millimeter:.001,
    Mile:1609.344, Yard:.9144, Foot:.3048, Inch:.0254,
    Micrometer:.000001, Nanometer:.000000001
  },
  mass: {
    Kilogram:1, Gram:.001, Milligram:.000001, Microgram:.000000001,
    Pound:.45359237, Ounce:.028349523125, Tonne:1000
  },
  time: {
    Second:1, Millisecond:.001, Microsecond:.000001,
    Minute:60, Hour:3600, Day:86400, Week:604800
  },
  volume: {
    Liter:1, Milliliter:.001, "Cubic meter":1000,
    "US gallon":3.785411784, "US cup":.2365882365,
    "US pint":.473176473, "US fluid ounce":.0295735296
  },
  speed: {
    "m/s":1, "km/h":1/3.6, mph:.44704, "ft/s":.3048
  },
  area: {
    "Square meter":1, "Square kilometer":1000000,
    "Square centimeter":.0001, Hectare:10000,
    Acre:4046.8564224, "Square foot":.09290304
  },
  data: {
    Byte:1, Kilobyte:1000, Megabyte:1000000,
    Gigabyte:1000000000, Terabyte:1000000000000,
    Kibibyte:1024, Mebibyte:1048576, Gibibyte:1073741824
  }
};

function fillUnitOptions() {
  const category = $("unitCategory").value;
  let units = category === "temperature"
    ? ["Celsius","Fahrenheit","Kelvin"]
    : Object.keys(unitTables[category]);

  ["unitFrom","unitTo"].forEach(id => {
    const select = $(id);
    const previous = select.value;
    select.innerHTML = units.map(u => `<option>${escapeHTML(u)}</option>`).join("");
    if (units.includes(previous)) select.value = previous;
  });

  if (category === "length") $("unitTo").value = "Kilometer";
}
$("unitCategory").addEventListener("change", fillUnitOptions);
fillUnitOptions();

$("convertUnits").addEventListener("click", () => {
  const category = $("unitCategory").value;
  const value = Number($("unitValue").value);
  const from = $("unitFrom").value;
  const to = $("unitTo").value;

  if (!Number.isFinite(value)) {
    $("unitResult").textContent = "Enter a valid value.";
    return;
  }

  let result;
  if (category === "temperature") {
    const celsius = from === "Celsius" ? value :
      from === "Fahrenheit" ? (value - 32) * 5 / 9 : value - 273.15;
    result = to === "Celsius" ? celsius :
      to === "Fahrenheit" ? celsius * 9 / 5 + 32 : celsius + 273.15;
  } else {
    result = value * unitTables[category][from] / unitTables[category][to];
  }

  $("unitResult").textContent = `${Number(result.toPrecision(12))} ${to}`;
});

/* PERCENTAGE CALCULATOR */
$("percentMode").addEventListener("change", () => {
  const mode = $("percentMode").value;
  $("percentLabelA").firstChild.textContent =
    mode === "change" ? "Starting value" :
    ["increase","decrease","reverse"].includes(mode) ? "Value / Result" : "X / Percent";
  $("percentLabelB").firstChild.textContent =
    mode === "change" ? "Final value" :
    mode === "increase" || mode === "decrease" ? "Percentage" : "Y / Value";
});

$("calculatePercent").addEventListener("click", () => {
  const a = Number($("percentA").value);
  const b = Number($("percentB").value);
  const mode = $("percentMode").value;
  let result;

  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    result = "Enter valid numbers.";
  } else if (mode === "of") {
    result = `${a}% of ${b} = ${b * a / 100}`;
  } else if (mode === "is") {
    result = b === 0 ? "Cannot divide by zero." : `${a} is ${a / b * 100}% of ${b}`;
  } else if (mode === "change") {
    result = a === 0 ? "Cannot calculate change from zero." : `${((b-a)/Math.abs(a))*100}% change`;
  } else if (mode === "increase") {
    result = `${a} increased by ${b}% = ${a * (1+b/100)}`;
  } else if (mode === "decrease") {
    result = `${a} decreased by ${b}% = ${a * (1-b/100)}`;
  } else {
    result = b === 0 ? "Cannot divide by zero." : `${a} is ${b}% of ${a/(b/100)}`;
  }
  $("percentResult").textContent = result;
});

/* CODEFORGE */
const morse = {
  A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",
  I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",
  Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",
  Y:"-.--",Z:"--..",0:"-----",1:".----",2:"..---",3:"...--",4:"....-",
  5:".....",6:"-....",7:"--...",8:"---..",9:"----.",
  ".":".-.-.-",",":"--..--","?":"..--..","!":"-.-.--","/":"-..-.",
  "(": "-.--.",")":"-.--.-","&":".-...",";":"-.-.-.","=":"-...-",
  "+":".-.-.","-":"-....-","_":"..--.-",'"':".-..-.","$":"...-..-",
  "@":".--.-.","'":".----."
};
const reverseMorse = Object.fromEntries(Object.entries(morse).map(([k,v])=>[v,k]));

$("codeFormat").addEventListener("change", () => {
  $("shiftWrap").classList.toggle("hidden", $("codeFormat").value !== "caesar");
});

function utf8Binary(text) {
  return [...new TextEncoder().encode(text)].map(b=>b.toString(2).padStart(8,"0")).join(" ");
}
function binaryUtf8(text) {
  const bits = text.trim().split(/\s+/).filter(Boolean);
  if (bits.some(b=>!/^[01]{1,8}$/.test(b))) throw Error("Separate binary bytes with spaces.");
  return new TextDecoder().decode(new Uint8Array(bits.map(b=>parseInt(b,2))));
}
function utf8Hex(text) {
  return [...new TextEncoder().encode(text)].map(b=>b.toString(16).padStart(2,"0")).join(" ");
}
function hexUtf8(text) {
  const bytes = text.trim().split(/[\s,]+/).filter(Boolean);
  if (bytes.some(b=>!/^[0-9a-f]{1,2}$/i.test(b))) throw Error("Enter hexadecimal bytes separated by spaces.");
  return new TextDecoder().decode(new Uint8Array(bytes.map(b=>parseInt(b,16))));
}
function rotate(text, shift) {
  return text.replace(/[a-z]/gi, ch => {
    const base = ch <= "Z" ? 65 : 97;
    return String.fromCharCode((ch.charCodeAt(0)-base+shift+260)%26+base);
  });
}

function transformCode() {
  try {
    const text = $("codeInput").value;
    const encode = $("codeOperation").value === "encode";
    const format = $("codeFormat").value;
    let output;

    if (format === "morse") {
      output = encode
        ? text.toUpperCase().split("").map(ch => ch === " " ? "/" : ch === "\n" ? "/" : morse[ch] || "").join(" ").replace(/\s+/g," ").trim()
        : text.trim().split(/\s*\/\s*|\s{3,}/).map(word =>
            word.trim().split(/\s+/).map(code=>reverseMorse[code]||"�").join("")
          ).join(" ");
    } else if (format === "binary") {
      output = encode ? utf8Binary(text) : binaryUtf8(text);
    } else if (format === "hex") {
      output = encode ? utf8Hex(text) : hexUtf8(text);
    } else if (format === "base64") {
      output = encode ? btoa(unescape(encodeURIComponent(text))) : decodeURIComponent(escape(atob(text.trim())));
    } else if (format === "url") {
      output = encode ? encodeURIComponent(text) : decodeURIComponent(text);
    } else if (format === "rot13") {
      output = rotate(text, 13);
    } else {
      const shift = ((Number($("caesarShift").value)%26)+26)%26;
      output = rotate(text, encode ? shift : -shift);
    }

    $("codeOutput").value = output;
    $("codeStatus").textContent = "Transformation complete.";
  } catch (error) {
    $("codeStatus").textContent = error.message;
  }
}
$("runCode").addEventListener("click", transformCode);
$("swapCode").addEventListener("click", () => {
  const input = $("codeInput").value;
  $("codeInput").value = $("codeOutput").value;
  $("codeOutput").value = input;
});
$("clearCode").addEventListener("click", () => {
  $("codeInput").value = "";
  $("codeOutput").value = "";
  $("codeStatus").textContent = "";
});
$("copyCode").addEventListener("click", () => copyText($("codeOutput").value));

/* Morse audio: resume audio context from the user gesture and schedule safely. */
let audioContext = null;
let audioNodes = [];
let audioTimers = [];

function stopMorse() {
  audioTimers.forEach(clearTimeout);
  audioTimers = [];
  audioNodes.forEach(node => {
    try { node.stop(); } catch {}
    try { node.disconnect(); } catch {}
  });
  audioNodes = [];
  if (audioContext) {
    audioContext.close().catch(()=>{});
    audioContext = null;
  }
}
$("stopMorse").addEventListener("click", stopMorse);

$("playMorse").addEventListener("click", async () => {
  stopMorse();

  const format = $("codeFormat").value;
  let text = $("codeInput").value;
  if ($("codeOperation").value === "decode") text = $("codeOutput").value;

  const code = format === "morse"
    ? text.trim()
    : text.toUpperCase().split("").map(ch => ch === " " ? "/" : morse[ch] || "").join(" ");

  if (!code.trim()) {
    $("codeStatus").textContent = "Enter text or Morse code first.";
    return;
  }

  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) throw Error("Web Audio is not supported by this browser.");

    audioContext = new AudioCtor();
    await audioContext.resume();

    const pitch = Number($("morsePitch").value);
    const speed = Number($("morseSpeed").value) / 100;
    const volume = Number($("morseVolume").value) / 100;
    const dot = .09 / speed;
    const dash = dot * 3;
    const gap = dot;

    let time = audioContext.currentTime + .08;
    const gain = audioContext.createGain();
    gain.gain.value = volume * .18;
    gain.connect(audioContext.destination);

    for (const ch of code) {
      if (ch === "." || ch === "-") {
        const osc = audioContext.createOscillator();
        osc.type = "sine";
        osc.frequency.value = pitch;
        osc.connect(gain);

        const duration = ch === "." ? dot : dash;
        osc.start(time);
        osc.stop(time + duration);
        audioNodes.push(osc);
        time += duration + gap;
      } else {
        time += ch === "/" ? dot * 6 : dot * 2;
      }
    }

    $("codeStatus").textContent = "Playing Morse audio…";
    const wait = Math.max(0, (time - audioContext.currentTime) * 1000 + 100);
    audioTimers.push(setTimeout(() => {
      $("codeStatus").textContent = "Morse playback finished.";
      stopMorse();
    }, wait));
  } catch (error) {
    $("codeStatus").textContent = error.message || "Unable to play audio.";
  }
});

/* TEXT WIZARD */
const textInput = $("textInput");
const textOutput = $("textOutput");
let undoStack = [];
let redoStack = [];

function rememberText() {
  undoStack.push({input:textInput.value, output:textOutput.value});
  if (undoStack.length > 100) undoStack.shift();
  redoStack = [];
}

function getText() { return textInput.value; }

function updateTextStats() {
  const text = getText();
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const sentences = text.trim() ? (text.match(/[.!?]+(?=\s|$)/g)||[]).length : 0;
  const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).length : 0;

  $("inputCount").textContent = text.length + " chars";
  $("outputCount").textContent = textOutput.value.length + " chars";
  $("textStats").innerHTML = [
    ["Words",words],["Characters",text.length],["Lines",text ? text.split(/\r?\n/).length : 0],
    ["Sentences",sentences],["Paragraphs",paragraphs],["Reading time",Math.max(1,Math.ceil(words/200))+" min"]
  ].map(([label,value])=>`<div class="stat"><span>${label}</span><strong>${value}</strong></div>`).join("");
}
textInput.addEventListener("input", updateTextStats);
textOutput.addEventListener("input", updateTextStats);

$("pasteText").addEventListener("click", async () => {
  try { textInput.value = await navigator.clipboard.readText(); updateTextStats(); }
  catch { toast("Clipboard permission was not granted."); }
});
$("sampleText").addEventListener("click", () => {
  rememberText();
  textInput.value = "Utility Hub makes everyday tasks easier.\n\nTransform text, calculate expressions, and explore new ideas.";
  updateTextStats();
});
$("openText").addEventListener("click", () => $("textFile").click());
$("textFile").addEventListener("change", async event => {
  const file = event.target.files[0];
  if (file) { rememberText(); textInput.value = await file.text(); updateTextStats(); }
  event.target.value = "";
});
$("saveDraft").addEventListener("click", () => {
  state.textDraft = {input:textInput.value,output:textOutput.value};
  saveStore();
  toast("Draft saved.");
});
$("loadDraft").addEventListener("click", () => {
  if (!state.textDraft) return toast("No saved draft.");
  rememberText();
  textInput.value = state.textDraft.input;
  textOutput.value = state.textDraft.output;
  updateTextStats();
});
$("undoText").addEventListener("click", () => {
  const previous = undoStack.pop();
  if (!previous) return toast("Nothing to undo.");
  redoStack.push({input:textInput.value,output:textOutput.value});
  textInput.value = previous.input;
  textOutput.value = previous.output;
  updateTextStats();
});
$("redoText").addEventListener("click", () => {
  const next = redoStack.pop();
  if (!next) return toast("Nothing to redo.");
  undoStack.push({input:textInput.value,output:textOutput.value});
  textInput.value = next.input;
  textOutput.value = next.output;
  updateTextStats();
});
$("resetText").addEventListener("click", () => {
  if (!confirm("Reset both text areas?")) return;
  rememberText();
  textInput.value = "";
  textOutput.value = "";
  updateTextStats();
});
$("copyText").addEventListener("click", () => copyText(textOutput.value));
$("swapText").addEventListener("click", () => {
  const temp = textInput.value;
  textInput.value = textOutput.value;
  textOutput.value = temp;
  updateTextStats();
});
$("downloadText").addEventListener("click", () => downloadFile("text-wizard.txt",textOutput.value));
$("clearOutput").addEventListener("click", () => { textOutput.value = ""; updateTextStats(); });

function transformText(type) {
  rememberText();
  let text = getText();
  const lines = text.split(/\r?\n/);
  switch(type) {
    case "upper": text = text.toUpperCase(); break;
    case "lower": text = text.toLowerCase(); break;
    case "title": text = text.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()); break;
    case "sentence": text = text.toLowerCase().replace(/(^\s*\w|[.!?]\s+\w)/g,c=>c.toUpperCase()); break;
    case "alternate": text = [...text].map((c,i)=>i%2?c.toLowerCase():c.toUpperCase()).join(""); break;
    case "reverse": text = [...text].reverse().join(""); break;
    case "clean": text = text.replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim(); break;
    case "nospaces": text = text.replace(/\s/g,""); break;
    case "sortlines": text = lines.sort((a,b)=>a.localeCompare(b)).join("\n"); break;
    case "unique": text = [...new Set(lines)].join("\n"); break;
    case "number": text = lines.map((line,i)=>`${i+1}. ${line}`).join("\n"); break;
    case "noblank": text = lines.filter(line=>line.trim()).join("\n"); break;
    case "trimlines": text = lines.map(line=>line.trim()).join("\n"); break;
    case "slug": text = text.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,""); break;
    case "binary": text = utf8Binary(text); break;
    case "hex": text = utf8Hex(text); break;
    case "base64": text = btoa(unescape(encodeURIComponent(text))); break;
    case "rot13": text = rotate(text,13); break;
    case "reverseLines": text = lines.reverse().join("\n"); break;
    case "shuffle": text = lines.sort(()=>Math.random()-.5).join("\n"); break;
    case "uniqueWords": text = [...new Set(text.split(/\s+/))].join(" "); break;
    case "urlencode": text = encodeURIComponent(text); break;
    case "urldecode": text = decodeURIComponent(text); break;
    case "basedecode": text = decodeURIComponent(escape(atob(text.trim()))); break;
  }
  textOutput.value = text;
  updateTextStats();
}
$("transformButtons").addEventListener("click", event => {
  const button = event.target.closest("[data-transform]");
  if (button) {
    try { transformText(button.dataset.transform); }
    catch (error) { $("textMessage").textContent = error.message; }
  }
});

$("findReplace").addEventListener("click", () => {
  const find = $("findText").value;
  if (!find) return toast("Enter text to find.");
  rememberText();
  const flags = $("caseSensitive").checked ? "g" : "gi";
  textOutput.value = getText().replace(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),flags),$("replaceText").value);
  updateTextStats();
});
$("countMatches").addEventListener("click", () => {
  const find = $("findText").value;
  if (!find) return toast("Enter text to find.");
  const flags = $("caseSensitive").checked ? "g" : "gi";
  const matches = getText().match(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),flags)) || [];
  $("textMessage").textContent = `${matches.length} match(es) found.`;
});
$("removeMatches").addEventListener("click", () => {
  const find = $("findText").value;
  if (!find) return toast("Enter text to remove.");
  rememberText();
  const flags = $("caseSensitive").checked ? "g" : "gi";
  textOutput.value = getText().replace(new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),flags),"");
  updateTextStats();
});
$("extractNumbers").addEventListener("click", () => {
  textOutput.value = (getText().match(/-?\d+(?:\.\d+)?/g)||[]).join("\n");
  updateTextStats();
});
$("extractEmails").addEventListener("click", () => {
  textOutput.value = (getText().match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[]).join("\n");
  updateTextStats();
});
$("compareText").addEventListener("click", () => {
  const a = getText().split(/\r?\n/);
  const b = textOutput.value.split(/\r?\n/);
  const differences = [];
  for (let i=0;i<Math.max(a.length,b.length);i++) {
    if (a[i] !== b[i]) differences.push(`${i+1}: INPUT  ${a[i]??"(missing)"}\n   OUTPUT ${b[i]??"(missing)"}`);
  }
  $("compareResult").textContent = differences.length ? differences.join("\n\n") : "Input and output are identical.";
  $("compareResult").classList.remove("hidden");
});
updateTextStats();

/* SCOREBOARD */
const palette = ["#35ddf5","#a98bff","#ff5ca8","#69f0ae","#ffd166","#ff8966"];
let selectedColor = palette[0];
let scores = state.scores || {players:[],history:[],elapsed:0,sound:true};
let timerStartedAt = 0;
let timerInterval = null;

function persistScores() {
  state.scores = scores;
  state.matchName = $("matchName").value;
  state.scoreStep = $("scoreStep").value;
  saveStore();
}
$("matchName").value = state.matchName || "";
$("scoreStep").value = state.scoreStep || "1";

$("playerColors").addEventListener("click", event => {
  const button = event.target.closest("[data-color]");
  if (!button) return;
  selectedColor = button.dataset.color;
  $$(".color-choice").forEach(b=>b.classList.toggle("selected",b===button));
});

function addScoreHistory(text) {
  scores.history.unshift({text,time:new Date().toLocaleTimeString()});
  scores.history = scores.history.slice(0,100);
  persistScores();
  renderScoreHistory();
}

function renderScoreHistory() {
  $("scoreHistory").innerHTML = scores.history.slice(0,15).map(h=>
    `<div class="history-item"><span>${escapeHTML(h.text)}</span><span>${escapeHTML(h.time)}</span></div>`
  ).join("") || '<p class="muted">No score events yet.</p>';
}

function renderLeaderboard() {
  const sorted = [...scores.players].sort((a,b)=>b.score-a.score);
  const max = Math.max(1,...sorted.map(p=>p.score));
  $("leaderCount").textContent = sorted.length + " players";
  $("leaderboard").innerHTML = sorted.map((p,i)=>
    `<div class="leader-row"><span class="rank">${i===0&&p.score>0?"★":i+1}</span>
    <div class="leader-info"><strong>${escapeHTML(p.name)}</strong>
    <div class="bar"><span style="width:${p.score/max*100}%;background:${p.color}"></span></div></div>
    <span class="leader-score">${p.score}</span></div>`
  ).join("") || '<p class="muted">Add players to start the leaderboard.</p>';
}

function renderScores() {
  $("scoreCards").innerHTML = "";
  scores.players.forEach(player => {
    const card = document.createElement("article");
    card.className = "score-card";
    card.style.setProperty("--player",player.color);
    card.innerHTML = `
      <div class="pane-title"><span class="player-name"></span><button class="btn small danger remove">Remove</button></div>
      <div class="score-number">${player.score}</div>
      <div class="score-actions"><button class="minus">− ${$("scoreStep").value}</button><button class="plus">+ ${$("scoreStep").value}</button></div>
      <div class="custom-score"><input type="number" min="1" value="1" aria-label="Custom points"><button class="custom-minus">−</button><button class="custom-plus">+</button></div>`;
    card.querySelector(".player-name").textContent = player.name;
    card.querySelector(".remove").addEventListener("click",()=>{
      if (confirm(`Remove ${player.name}?`)) {
        scores.players = scores.players.filter(p=>p.id!==player.id);
        addScoreHistory(`${player.name} removed`);
        renderScores();
      }
    });
    card.querySelector(".minus").addEventListener("click",()=>changeScore(player,-Number($("scoreStep").value)));
    card.querySelector(".plus").addEventListener("click",()=>changeScore(player,Number($("scoreStep").value)));
    card.querySelector(".custom-minus").addEventListener("click",()=>changeScore(player,-Math.max(1,Math.floor(Number(card.querySelector("input").value)||1))));
    card.querySelector(".custom-plus").addEventListener("click",()=>changeScore(player,Math.max(1,Math.floor(Number(card.querySelector("input").value)||1))));
    $("scoreCards").appendChild(card);
  });
  renderLeaderboard();
  renderScoreHistory();
}

function changeScore(player,delta) {
  const before = player.score;
  player.score = Math.max(0,player.score+delta);
  if (player.score !== before) {
    addScoreHistory(`${player.name}: ${before} → ${player.score}`);
    renderScores();
    if (scores.sound) beep();
  }
}

$("addPlayer").addEventListener("click",()=>{
  const name = $("playerName").value.trim();
  if (!name) return toast("Enter a player or team name.");
  if (scores.players.some(p=>p.name.toLowerCase()===name.toLowerCase())) return toast("That name already exists.");
  scores.players.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,color:selectedColor,score:0});
  $("playerName").value = "";
  addScoreHistory(`${name} added`);
  renderScores();
});
$("playerName").addEventListener("keydown",e=>{if(e.key==="Enter")$("addPlayer").click();});
$("matchName").addEventListener("change",persistScores);
$("scoreStep").addEventListener("change",()=>{persistScores();renderScores();});
$("clearHistory").addEventListener("click",()=>{
  if (confirm("Clear score history?")) { scores.history=[];persistScores();renderScoreHistory(); }
});
$("resetScores").addEventListener("click",()=>{
  if (confirm("Reset all scores?")) { scores.players.forEach(p=>p.score=0);addScoreHistory("All scores reset");renderScores(); }
});
$("soundToggle").addEventListener("click",()=>{
  scores.sound = !scores.sound;
  $("soundToggle").textContent = "Sound: " + (scores.sound?"on":"off");
  persistScores();
});
$("soundToggle").textContent = "Sound: " + (scores.sound?"on":"off");

function beep() {
  try {
    const context = new (window.AudioContext||window.webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = .04;
    oscillator.frequency.value = 660;
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.start();oscillator.stop(context.currentTime+.06);
    oscillator.onended = ()=>context.close();
  } catch {}
}

function formatTime(seconds) {
  seconds = Math.max(0,Math.floor(seconds));
  return String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
}
function currentElapsed() {
  return scores.elapsed + (scores.running ? (Date.now()-timerStartedAt)/1000 : 0);
}
function updateTimer() {
  $("timerDisplay").textContent = formatTime(currentElapsed());
}
function startTimer() {
  if (scores.running) return;
  scores.running = true;
  timerStartedAt = Date.now();
  timerInterval = setInterval(updateTimer,250);
  persistScores();
}
function pauseTimer() {
  if (!scores.running) return;
  scores.elapsed = currentElapsed();
  scores.running = false;
  clearInterval(timerInterval);
  updateTimer();
  persistScores();
}
$("timerStart").addEventListener("click",startTimer);
$("timerPause").addEventListener("click",pauseTimer);
$("timerReset").addEventListener("click",()=>{
  pauseTimer();scores.elapsed=0;updateTimer();persistScores();
});
scores.running = false;
updateTimer();
renderScores();

/* PIE CHART STUDIO AND SPIN WHEEL */
const chartColors = [
  "#35ddf5","#a98bff","#ff5ca8","#69f0ae","#ffd166","#ff8966",
  "#7aa2ff","#c3f584","#f78cfa","#6ee7b7","#fca5a5","#a5b4fc"
];
let chartMode = "pie";
let wheelAngle = 0;
let wheelAnimation = null;
let wheelSpinning = false;
let winnerHistory = state.winnerHistory || [];

$$("[data-chart-mode]").forEach(button=>{
  button.addEventListener("click",()=>{
    chartMode = button.dataset.chartMode;
    $$("[data-chart-mode]").forEach(b=>b.classList.toggle("active",b===button));
    $("wheelControls").classList.toggle("hidden",chartMode!=="wheel");
    $("chartLegend").disabled = chartMode==="wheel";
    renderChart();
  });
});

function parseChartData() {
  return $("chartData").value.split(/\r?\n/).map(line=>{
    const comma = line.lastIndexOf(",");
    if (comma < 0) return null;
    const label = line.slice(0,comma).trim();
    const value = Number(line.slice(comma+1).trim());
    return label && Number.isFinite(value) && value>0 ? {label,value} : null;
  }).filter(Boolean);
}

function renderChart() {
  const data = parseChartData();
  const total = data.reduce((sum,item)=>sum+item.value,0);
  const title = $("chartTitle").value.trim() || (chartMode==="wheel"?"Spin wheel":"Pie chart");
  $("chartHeading").textContent = title;

  if (!data.length || total<=0) {
    $("chartPreview").innerHTML = '<p class="muted">Enter entries as Label, Value with positive values.</p>';
    $("chartSummary").innerHTML = "";
    $("chartMessage").textContent = "No valid entries.";
    return;
  }

  if (chartMode === "wheel") {
    drawWheel(data);
  } else {
    drawPie(data,total);
  }
  $("chartMessage").textContent = `${data.length} entries · Total ${total}`;
}

function drawPie(data,total) {
  const cx=160,cy=145,r=108;
  let angle=-Math.PI/2;
  const paths=data.map((item,index)=>{
    const span=item.value/total*Math.PI*2;
    const start=angle,end=angle+span;
    angle=end;
    const x1=cx+r*Math.cos(start),y1=cy+r*Math.sin(start);
    const x2=cx+r*Math.cos(end),y2=cy+r*Math.sin(end);
    const large=span>Math.PI?1:0;
    const path=span>=Math.PI*2-.0001
      ? `M ${cx} ${cy-r} A ${r} ${r} 0 1 1 ${cx+.01} ${cy-r} L ${cx} ${cy} Z`
      : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    return `<path d="${path}" fill="${chartColors[index%chartColors.length]}" stroke="#111320" stroke-width="2"><title>${escapeHTML(item.label)}: ${item.value}</title></path>`;
  }).join("");

  let legend = "";
  if ($("chartLegend").value==="right") {
    legend = `<g font-size="10" fill="currentColor">${data.map((item,i)=>
      `<rect x="300" y="${30+i*24}" width="10" height="10" rx="2" fill="${chartColors[i%chartColors.length]}"/>
       <text x="316" y="${39+i*24}">${escapeHTML(item.label.slice(0,20))} ${Math.round(item.value/total*100)}%</text>`
    ).join("")}</g>`;
  }

  const width = $("chartLegend").value==="right" ? 470 : 320;
  $("chartPreview").innerHTML =
    `<svg id="pieSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 300">${paths}${legend}</svg>`;

  $("chartSummary").className = "chart-summary" + ($("chartLegend").value==="bottom"?" chart-legend-bottom":"");
  $("chartSummary").innerHTML = $("chartLegend").value==="none" ? "" :
    data.map((item,i)=>`<span class="legend-item"><i class="legend-dot" style="background:${chartColors[i%chartColors.length]}"></i>${escapeHTML(item.label)} (${(item.value/total*100).toFixed(1)}%)</span>`).join("");
}

function drawWheel(data) {
  const total = $("wheelOdds").value==="equal" ? data.length : data.reduce((s,d)=>s+d.value,0);
  const weights = data.map(d=>$("wheelOdds").value==="equal"?1:d.value);
  let start = 0;
  const sectors = data.map((item,index)=>{
    const span = weights[index]/total*360;
    const end = start+span;
    const middle = (start+end)/2;
    const r=135,cx=160,cy=160;
    const a1=(start-90)*Math.PI/180;
    const a2=(end-90)*Math.PI/180;
    const x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
    const x2=cx+r*Math.cos(a2),y2=cy+r*Math.sin(a2);
    const large=span>180?1:0;
    const path=span>=359.999
      ? `M ${cx} ${cy-r} A ${r} ${r} 0 1 1 ${cx+.01} ${cy-r} L ${cx} ${cy} Z`
      : `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    const labelRadius=85;
    const tx=cx+labelRadius*Math.cos((middle-90)*Math.PI/180);
    const ty=cy+labelRadius*Math.sin((middle-90)*Math.PI/180);
    start=end;
    return `<path d="${path}" fill="${chartColors[index%chartColors.length]}" stroke="#111320" stroke-width="2"/>
      <text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" fill="#090a14" font-size="11" font-weight="800" transform="rotate(${middle} ${tx} ${ty})">${escapeHTML(item.label.slice(0,13))}</text>`;
  }).join("");

  $("chartPreview").innerHTML = `
    <div class="wheel-wrap">
      <div class="wheel-pointer"></div>
      <svg id="wheelSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" style="transform:rotate(${wheelAngle}deg)">
        <circle cx="160" cy="160" r="148" fill="#111320" stroke="#35ddf5" stroke-width="4"/>
        ${sectors}
        <circle cx="160" cy="160" r="17" fill="#090a14" stroke="#fff" stroke-width="3"/>
      </svg>
    </div>`;
  $("chartSummary").innerHTML = data.map((item,i)=>
    `<span class="legend-item"><i class="legend-dot" style="background:${chartColors[i%chartColors.length]}"></i>${escapeHTML(item.label)}</span>`
  ).join("");
}

function pickWinner(data) {
  if ($("wheelOdds").value==="equal") return Math.floor(Math.random()*data.length);
  const total = data.reduce((s,d)=>s+d.value,0);
  let target = Math.random()*total;
  for (let i=0;i<data.length;i++) {
    target -= data[i].value;
    if (target<=0) return i;
  }
  return data.length-1;
}

function renderWinnerHistory() {
  $("winnerHistory").innerHTML = winnerHistory.slice(0,15).map(item=>
    `<li>${escapeHTML(item.label)} <span class="muted">· ${escapeHTML(item.time)}</span></li>`
  ).join("") || "<li>No winners yet.</li>";
}
renderWinnerHistory();

$("spinWheel").addEventListener("click",()=>{
  if (wheelSpinning) return;
  const data = parseChartData();
  if (!data.length) return toast("Add at least one valid wheel entry.");
  if (data.length===1) {
    $("winnerBox").textContent = "Winner: " + data[0].label;
    return;
  }

  wheelSpinning = true;
  $("spinWheel").disabled = true;
  $("stopWheel").disabled = false;

  const winnerIndex = pickWinner(data);
  const weights = data.map(d=>$("wheelOdds").value==="equal"?1:d.value);
  const total = weights.reduce((a,b)=>a+b,0);
  let angle = 0;
  let winnerStart = 0;
  for (let i=0;i<weights.length;i++) {
    const span = weights[i]/total*360;
    if (i===winnerIndex) {
      winnerStart = angle;
      angle += span;
      break;
    }
    angle += span;
  }
  const winnerSpan = weights[winnerIndex]/total*360;
  const center = winnerStart + winnerSpan/2;
  const finalRotation = wheelAngle + 360*5 + (360 - center) - (wheelAngle%360);
  const svg = $("wheelSvg");
  if (!svg) {
    wheelSpinning=false;
    $("spinWheel").disabled=false;
    $("stopWheel").disabled=true;
    return;
  }

  const duration = Number($("wheelDuration").value)*1000;
  const start = performance.now();
  const initial = wheelAngle;
  const delta = finalRotation-initial;

  function animate(now) {
    const progress = Math.min(1,(now-start)/duration);
    const eased = 1-Math.pow(1-progress,4);
    wheelAngle = initial + delta*eased;
    svg.style.transform = `rotate(${wheelAngle}deg)`;
    if (progress<1 && wheelSpinning) {
      wheelAnimation = requestAnimationFrame(animate);
    } else {
      finishSpin(data[winnerIndex]);
    }
  }
  wheelAnimation = requestAnimationFrame(animate);
});

function finishSpin(winner) {
  wheelSpinning = false;
  $("spinWheel").disabled = false;
  $("stopWheel").disabled = true;
  $("winnerBox").textContent = "🏆 Winner: " + winner.label;
  winnerHistory.unshift({label:winner.label,time:new Date().toLocaleString()});
  winnerHistory = winnerHistory.slice(0,100);
  state.winnerHistory = winnerHistory;
  saveStore();
  renderWinnerHistory();

  if ($("removeWinner").checked) {
    const lines = $("chartData").value.split(/\r?\n/);
    $("chartData").value = lines.filter(line=>!line.slice(0,line.lastIndexOf(",")).trim().toLowerCase().includes(winner.label.toLowerCase())).join("\n");
    renderChart();
  }
  toast("Winner selected: " + winner.label);
}

$("stopWheel").addEventListener("click",()=>{
  if (!wheelSpinning) return;
  cancelAnimationFrame(wheelAnimation);
  const data = parseChartData();
  const svg = $("wheelSvg");
  wheelSpinning = false;
  $("spinWheel").disabled = false;
  $("stopWheel").disabled = true;
  if (svg && data.length) {
    const index = pickWinner(data);
    finishSpin(data[index]);
  }
});

$("resetWheel").addEventListener("click",()=>{
  if (wheelSpinning) {
    cancelAnimationFrame(wheelAnimation);
    wheelSpinning=false;
  }
  wheelAngle=0;
  $("spinWheel").disabled=false;
  $("stopWheel").disabled=true;
  $("winnerBox").textContent="Your winner will appear here.";
  renderChart();
});

$("renderChart").addEventListener("click",renderChart);
$("chartData").addEventListener("input",renderChart);
$("chartTitle").addEventListener("input",renderChart);
$("chartLegend").addEventListener("change",renderChart);
$("wheelOdds").addEventListener("change",renderChart);
$("sampleChart").addEventListener("click",()=>{
  $("chartData").value="Piano, 35\nGuitar, 25\nDrums, 20\nBass, 12\nOther, 8";
  $("chartTitle").value="Instrument preferences";
  renderChart();
});
$("downloadChart").addEventListener("click",()=>{
  const svg=$("pieSvg")||$("wheelSvg");
  if (!svg) return toast("Create a chart first.");
  downloadFile("utility-hub-chart.svg",new XMLSerializer().serializeToString(svg),"image/svg+xml;charset=utf-8");
});
$("exportChartData").addEventListener("click",()=>{
  const csv = "Label,Value\n" + parseChartData().map(d=>`"${d.label.replace(/"/g,'""')}",${d.value}`).join("\n");
  downloadFile("utility-hub-data.csv",csv,"text/csv;charset=utf-8");
});
renderChart();
/* UTILITY HUB EXTRAS: dashboard, preferences, backup, QR, TimeFlow, SecureVault */
const hubApps = [
  {id:'calculator',name:'Calculator+',icon:'∑',category:'productivity',desc:'Scientific, algebra, units and percentages'},
  {id:'codeforge',name:'CodeForge',icon:'⌘',category:'coding',desc:'Morse, binary, Base64 and ciphers'},
  {id:'textwizard',name:'Text Wizard',icon:'✎',category:'coding',desc:'Transform, compare and clean text'},
  {id:'scoreboard',name:'Scoreboard',icon:'◈',category:'games',desc:'Scores, teams, timer and leaderboard'},
  {id:'charts',name:'Pie Chart Studio',icon:'◔',category:'visual',desc:'Charts, weighted wheel and winners'},
  {id:'qrstudio',name:'QR Studio',icon:'▦',category:'visual',desc:'Create downloadable QR codes'},
  {id:'timeflow',name:'TimeFlow',icon:'◷',category:'time',desc:'World clock, stopwatch and focus timer'},
  {id:'securevault',name:'SecureVault',icon:'⬡',category:'security',desc:'Personalized strong password generator'},
  {id:'languagecreator',name:'Language Creator',icon:'⌘',category:'coding',desc:'Invent alphabets, translate text and build a dictionary'},
  {id:'tierlist',name:'Tier List',icon:'🏆',category:'games',desc:'Rank and organize items into custom tiers'},
  {id:'tablegenerator',name:'Table Generator',icon:'▦',category:'productivity',desc:'Build editable tables and export CSV or HTML'},
  {id:'emojioffice',name:'Emoji Office',icon:'😀',category:'visual',desc:'Mix facial parts and save custom emoji faces'}
];
state.favorites = Array.isArray(state.favorites) ? state.favorites : [];
state.recentApps = Array.isArray(state.recentApps) ? state.recentApps : [];
state.pinnedApps = Array.isArray(state.pinnedApps) ? state.pinnedApps : [];
state.appOrder = Array.isArray(state.appOrder) ? state.appOrder : [];
function renderQuickApps(){
  const grid=$('quickAppGrid'); if(!grid)return;
  const q=($('appSearch').value||'').trim().toLowerCase(), cat=$('appCategory').value, favOnly=$('favoritesOnly').checked;
  let list=hubApps.filter(a=>(!q||(a.name+' '+a.desc+' '+a.category).toLowerCase().includes(q))&&(cat==='all'||a.category===cat)&&(!favOnly||state.favorites.includes(a.id)));
  list.sort((a,b)=>Number(state.pinnedApps.includes(b.id))-Number(state.pinnedApps.includes(a.id)) || Number(state.favorites.includes(b.id))-Number(state.favorites.includes(a.id)) || (state.appOrder.length ? ((state.appOrder.indexOf(a.id)<0?999:state.appOrder.indexOf(a.id))-(state.appOrder.indexOf(b.id)<0?999:state.appOrder.indexOf(b.id))) : hubApps.indexOf(a)-hubApps.indexOf(b)));
  grid.innerHTML=list.map(a=>`<article class="quick-app-card" draggable="true" data-drag-app="${a.id}"><button class="quick-app-open" data-open-app="${a.id}"><span class="quick-app-icon">${a.icon}</span><strong>${a.name}</strong><span>${a.desc}</span></button><div class="quick-app-actions"><button data-favorite-app="${a.id}" aria-label="Toggle favourite" title="${state.favorites.includes(a.id)?'Remove favourite':'Add favourite'}">${state.favorites.includes(a.id)?'★':'☆'}</button><button data-pin-app="${a.id}" title="Pin app">${state.pinnedApps.includes(a.id)?'📌':'⌖'}</button></div></article>`).join('') || '<p class="muted">No apps match your filters.</p>';
  $('hubAppCount').textContent=`${hubApps.length} APPS`;
}
function openHubApp(id){
  const panel=$(id); if(!panel)return;
  $$('.app-panel').forEach(p=>p.classList.toggle('active',p===panel));
  document.body.classList.add('app-open');
  state.recentApps=[id,...state.recentApps.filter(x=>x!==id)].slice(0,5); saveStore();
  window.scrollTo({top:0,behavior:'instant'});
  if(id==='qrstudio') $('qrText')?.focus({preventScroll:true});
}
function exitHubApp(){
  document.body.classList.remove('app-open','focus-editor');
  $$('.app-panel').forEach(p=>p.classList.remove('active'));
  window.scrollTo({top:0,behavior:'smooth'});
}
$$('.app-panel').forEach(panel=>{
  const exit=document.createElement('button');exit.className='app-exit';exit.type='button';exit.innerHTML='← <span>Exit app</span>';exit.addEventListener('click',exitHubApp);panel.prepend(exit);
});

let draggedHubApp=null;
$('quickAppGrid').addEventListener('dragstart',e=>{const card=e.target.closest('[data-drag-app]');if(!card)return;draggedHubApp=card.dataset.dragApp;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',draggedHubApp);card.classList.add('dragging');});
$('quickAppGrid').addEventListener('dragend',e=>{e.target.closest('[data-drag-app]')?.classList.remove('dragging');draggedHubApp=null;});
$('quickAppGrid').addEventListener('dragover',e=>{const card=e.target.closest('[data-drag-app]');if(card&&draggedHubApp&&card.dataset.dragApp!==draggedHubApp)e.preventDefault();});
$('quickAppGrid').addEventListener('drop',e=>{const card=e.target.closest('[data-drag-app]');if(!card||!draggedHubApp||card.dataset.dragApp===draggedHubApp)return;e.preventDefault();const visible=[...$('quickAppGrid').querySelectorAll('[data-drag-app]')].map(x=>x.dataset.dragApp);const from=visible.indexOf(draggedHubApp),to=visible.indexOf(card.dataset.dragApp);if(from<0||to<0)return;visible.splice(from,1);visible.splice(to,0,draggedHubApp);const remainder=hubApps.map(x=>x.id).filter(id=>!visible.includes(id));state.appOrder=[...visible,...remainder];saveStore();renderQuickApps();toast('App order saved.');});
$('quickAppGrid').addEventListener('click',e=>{
  const open=e.target.closest('[data-open-app]'), fav=e.target.closest('[data-favorite-app]'), pin=e.target.closest('[data-pin-app]');
  if(open)openHubApp(open.dataset.openApp);
  if(fav){const id=fav.dataset.favoriteApp;state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];saveStore();renderQuickApps();}
  if(pin){const id=pin.dataset.pinApp;state.pinnedApps=state.pinnedApps.includes(id)?state.pinnedApps.filter(x=>x!==id):[...state.pinnedApps,id];saveStore();renderQuickApps();}
});
['appSearch','appCategory','favoritesOnly'].forEach(id=>$(id).addEventListener(id==='appSearch'?'input':'change',renderQuickApps));
$$('.nav-btn').forEach(b=>b.addEventListener('click',()=>{state.recentApps=[b.dataset.app,...state.recentApps.filter(x=>x!==b.dataset.app)].slice(0,5);saveStore();}));
$('hubSettingsToggle').addEventListener('click',()=>{$('hubSettings').classList.toggle('hidden');$('hubSettings').scrollIntoView({behavior:'smooth',block:'nearest'});});
$('closeHubSettings').addEventListener('click',()=>$('hubSettings').classList.add('hidden'));
function applyHubSettings(){
  document.documentElement.style.setProperty('--accent',state.accent||'#a98bff');
  document.body.classList.toggle('compact-layout',state.appLayout==='compact');
  if($('accentColor'))$('accentColor').value=state.accent||'#a98bff';
  if($('appLayout'))$('appLayout').value=state.appLayout||'grid';
}
$('saveHubSettings').addEventListener('click',()=>{
  state.accent=$('accentColor').value;state.appLayout=$('appLayout').value;
  const pin=$('hubPinInput').value.trim();if(pin){if(!/^\d{4,12}$/.test(pin)){toast('PIN must contain 4–12 digits.');return;}state.hubPin=pin;}
  applyHubSettings();saveStore();$('hubPinInput').value='';toast('Workspace settings saved.');
});
$('removeHubPin').addEventListener('click',()=>{delete state.hubPin;saveStore();toast('Workspace PIN removed.');});
$('resetHubSettings').addEventListener('click',()=>{if(!confirm('Reset theme and workspace preferences? Your app data will remain.'))return;state.accent='#a98bff';state.appLayout='grid';state.lightTheme=false;document.body.classList.remove('light-theme');applyHubSettings();saveStore();toast('Preferences reset.');});
$('exportHub').addEventListener('click',()=>{saveStore();downloadFile('utility-hub-backup.json',JSON.stringify({format:'UtilityHubBackup',version:1,exportedAt:new Date().toISOString(),data:state},null,2),'application/json');toast('Backup exported. Keep it somewhere safe.');});
$('importHub').addEventListener('click',()=>$('importHubFile').click());
$('importHubFile').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{const parsed=JSON.parse(await f.text());const d=parsed.data||parsed;if(!d||typeof d!=='object'||Array.isArray(d))throw Error('bad');if(!confirm('Import this backup? Current saved hub data will be replaced.'))return;Object.keys(state).forEach(k=>delete state[k]);Object.assign(state,d);saveStore();location.reload();}catch{toast('That backup file is not valid.');}finally{e.target.value='';}});
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('appSearch').focus();$('hubDashboard').scrollIntoView({behavior:'smooth'});}if(e.key==='Escape'){if(document.body.classList.contains('app-open'))exitHubApp();else $('hubSettings').classList.add('hidden');}});
// Optional convenience PIN lock. This is not encryption; see the settings warning.
if(state.hubPin){$('hubLockOverlay').classList.remove('hidden');document.body.classList.add('hub-is-locked');}
$('unlockHub').addEventListener('click',()=>{if($('hubUnlockPin').value===String(state.hubPin||'')){$('hubLockOverlay').classList.add('hidden');document.body.classList.remove('hub-is-locked');$('hubUnlockPin').value='';$('hubLockMessage').textContent='';}else $('hubLockMessage').textContent='Incorrect PIN. Try again.';});
$('hubUnlockPin').addEventListener('keydown',e=>{if(e.key==='Enter')$('unlockHub').click();});
applyHubSettings();renderQuickApps();

/* QR STUDIO */
let qrInstance=null;
$('qrType').addEventListener('change',()=>{const wifi=$('qrType').value==='wifi';$('qrWifiFields').classList.toggle('hidden',!wifi);$('qrMainLabel').classList.toggle('hidden',wifi);$('qrMainLabel').firstChild.textContent=({text:'Text or URL',url:'Website URL',email:'Email address',phone:'Phone number'})[$('qrType').value]||'Text or URL';});
function qrPayload(){const type=$('qrType').value;let value=$('qrText').value.trim();if(type==='wifi'){const ssid=$('qrSSID').value,pass=$('qrWifiPass').value,sec=$('qrWifiSecurity').value;return `WIFI:T:${sec};S:${ssid.replace(/[\\;,:]/g,'\\$&')};P:${sec==='nopass'?'':pass.replace(/[\\;,:]/g,'\\$&')};H:false;;`;}if(type==='url'&&value&&!/^https?:\/\//i.test(value))value='https://'+value;if(type==='email'&&value&&!value.startsWith('mailto:'))value='mailto:'+value;if(type==='phone'&&value&&!value.startsWith('tel:'))value='tel:'+value;return value;}
$('makeQR').addEventListener('click',()=>{const value=qrPayload();if(!value.trim()){toast('Enter content first.');return;}if(typeof QRCode==='undefined'){$('qrStatus').textContent='QR library did not load. Check your internet connection and reload.';return;}const preview=$('qrPreview');preview.innerHTML='';try{qrInstance=new QRCode(preview,{text:value,width:Number($('qrSize').value),height:Number($('qrSize').value),colorDark:$('qrDark').value,colorLight:$('qrLight').value,correctLevel:QRCode.CorrectLevel.M});$('downloadQR').disabled=false;$('qrStatus').textContent='QR code generated. Scan it to test before sharing.';}catch(err){$('qrStatus').textContent='Could not create this QR code. Try shorter content.';}});
$('clearQR').addEventListener('click',()=>{$('qrText').value='';$('qrSSID').value='';$('qrWifiPass').value='';$('qrPreview').innerHTML='<span class="muted">Your QR code will appear here.</span>';$('downloadQR').disabled=true;$('qrStatus').textContent='';qrInstance=null;});
$('downloadQR').addEventListener('click',()=>{const c=$('qrPreview').querySelector('canvas');const img=$('qrPreview').querySelector('img');let url=c?c.toDataURL('image/png'):img?.src;if(!url){toast('Generate a QR code first.');return;}const a=document.createElement('a');a.href=url;a.download='utility-hub-qr.png';a.click();});
$('copyQRText').addEventListener('click',()=>{const v=qrPayload();if(v)copyText(v);else toast('Enter content first.');});

/* TIMEFLOW: accurate interval-based clocks and timers */
function formatMS(ms,centi=false){ms=Math.max(0,ms);const m=Math.floor(ms/60000),s=Math.floor(ms/1000)%60,cs=Math.floor(ms%1000/10);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}${centi?'.'+String(cs).padStart(2,'0'):''}`;}
function tickWorld(){const zone=$('worldZone').value,fmt=$('clockFormat').value==='24'?'2-digit':'numeric';const now=new Date();$('worldClock').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:fmt!=='2-digit'}).format(now);$('worldDate').textContent=new Intl.DateTimeFormat(undefined,{timeZone:zone,weekday:'long',year:'numeric',month:'long',day:'numeric'}).format(now)+' · '+zone;}
setInterval(tickWorld,250);$('worldZone').addEventListener('change',tickWorld);$('clockFormat').addEventListener('change',tickWorld);tickWorld();
let swRunning=false,swStart=0,swElapsed=0,swFrame=0,swLaps=[];
function drawSW(){const now=swElapsed+(swRunning?performance.now()-swStart:0);$('stopwatchDisplay').textContent=formatMS(now,true);if(swRunning)swFrame=requestAnimationFrame(drawSW);}
$('stopwatchStart').addEventListener('click',()=>{swRunning=!swRunning;if(swRunning){swStart=performance.now();$('stopwatchStart').textContent='Ⅱ Pause';drawSW();}else{swElapsed+=performance.now()-swStart;cancelAnimationFrame(swFrame);$('stopwatchStart').textContent='▶ Resume';drawSW();}});
$('stopwatchLap').addEventListener('click',()=>{const t=swElapsed+(swRunning?performance.now()-swStart:0);if(!t){toast('Start the stopwatch first.');return;}swLaps.unshift(t);$('stopwatchLaps').innerHTML=swLaps.slice(0,30).map((v,i)=>`<li>Lap ${swLaps.length-i}: ${formatMS(v,true)}</li>`).join('');});
$('stopwatchReset').addEventListener('click',()=>{swRunning=false;swElapsed=0;swLaps=[];cancelAnimationFrame(swFrame);$('stopwatchDisplay').textContent='00:00.00';$('stopwatchStart').textContent='▶ Start';$('stopwatchLaps').innerHTML='';});
let cdTotal=300000,cdEnd=0,cdRunning=false,cdInterval=null;
function cdDraw(){const left=cdRunning?Math.max(0,cdEnd-Date.now()):cdTotal;$('countdownDisplay').textContent=formatMS(left);if(left<=0&&cdRunning){cdRunning=false;clearInterval(cdInterval);$('countdownStatus').textContent='Time is up!';$('countdownStart').textContent='▶ Start';try{navigator.vibrate?.([180,100,180]);}catch{} } }
function cdSetFromInputs(){cdTotal=(Math.max(0,+$('timerHours').value||0)*3600+Math.min(59,Math.max(0,+$('timerMinutes').value||0))*60+Math.min(59,Math.max(0,+$('timerSeconds').value||0))*1)*1000;cdDraw();}
['timerHours','timerMinutes','timerSeconds'].forEach(id=>$(id).addEventListener('change',()=>{if(!cdRunning)cdSetFromInputs();}));
$('countdownStart').addEventListener('click',()=>{if(cdRunning){cdTotal=Math.max(0,cdEnd-Date.now());cdRunning=false;clearInterval(cdInterval);$('countdownStart').textContent='▶ Resume';cdDraw();return;}if(cdTotal<=0)cdSetFromInputs();if(cdTotal<=0){toast('Set a duration first.');return;}cdEnd=Date.now()+cdTotal;cdRunning=true;$('countdownStart').textContent='Ⅱ Pause';$('countdownStatus').textContent='Timer running';clearInterval(cdInterval);cdInterval=setInterval(cdDraw,100);});
$('countdownPause').addEventListener('click',()=>{if(!cdRunning)return;cdTotal=Math.max(0,cdEnd-Date.now());cdRunning=false;clearInterval(cdInterval);$('countdownStart').textContent='▶ Resume';cdDraw();});
$('countdownReset').addEventListener('click',()=>{cdRunning=false;clearInterval(cdInterval);cdSetFromInputs();$('countdownStart').textContent='▶ Start';$('countdownStatus').textContent='';});
let pomoFocus=true,pomoRunning=false,pomoEnd=0,pomoRemain=25*60000,pomoInterval=null;
function pomoDraw(){const left=pomoRunning?Math.max(0,pomoEnd-Date.now()):pomoRemain;$('pomodoroDisplay').textContent=formatMS(left);$('pomodoroMode').textContent=pomoFocus?'FOCUS SESSION':'BREAK SESSION';if(left<=0&&pomoRunning){pomoRunning=false;pomoRemain=0;clearInterval(pomoInterval);$('pomodoroStart').textContent='▶ Start';$('pomodoroMode').textContent=pomoFocus?'FOCUS COMPLETE':'BREAK COMPLETE';try{navigator.vibrate?.([200,100,200]);}catch{}toast(pomoFocus?'Focus session complete. Take a break!':'Break complete. Ready to focus?');}}
function pomoLoad(){pomoRemain=(Math.max(1,Math.min(180,+$('focusMinutes').value||25))*(pomoFocus?1:0)+Math.max(1,Math.min(60,+$('breakMinutes').value||5))*(pomoFocus?0:1))*60000;pomoDraw();}
$('pomodoroStart').addEventListener('click',()=>{if(pomoRunning){pomoRemain=Math.max(0,pomoEnd-Date.now());pomoRunning=false;clearInterval(pomoInterval);$('pomodoroStart').textContent='▶ Resume';pomoDraw();return;}if(pomoRemain<=0)pomoLoad();pomoEnd=Date.now()+pomoRemain;pomoRunning=true;$('pomodoroStart').textContent='Ⅱ Pause';clearInterval(pomoInterval);pomoInterval=setInterval(pomoDraw,200);});
$('pomodoroPause').addEventListener('click',()=>{if(!pomoRunning)return;pomoRemain=Math.max(0,pomoEnd-Date.now());pomoRunning=false;clearInterval(pomoInterval);$('pomodoroStart').textContent='▶ Resume';pomoDraw();});
$('pomodoroReset').addEventListener('click',()=>{pomoRunning=false;clearInterval(pomoInterval);pomoLoad();$('pomodoroStart').textContent='▶ Start';});
$('pomodoroSwitch').addEventListener('click',()=>{pomoRunning=false;clearInterval(pomoInterval);pomoFocus=!pomoFocus;pomoLoad();$('pomodoroStart').textContent='▶ Start';});
['focusMinutes','breakMinutes'].forEach(id=>$(id).addEventListener('change',()=>{if(!pomoRunning)pomoLoad();}));pomoLoad();

/* SECUREVAULT: CSPRNG-based password creation; personal info is optional input only */
const vaultSets={upper:'ABCDEFGHJKLMNPQRSTUVWXYZ',lower:'abcdefghijkmnopqrstuvwxyz',numbers:'23456789',symbols:'!@#$%^&*()-_=+[]{}?'};
function randomInt(max){if(window.crypto?.getRandomValues){const a=new Uint32Array(1);const limit=Math.floor(0x100000000/max)*max;do{crypto.getRandomValues(a);}while(a[0]>=limit);return a[0]%max;}return Math.floor(Math.random()*max);}
function secureShuffle(s){const a=[...s];for(let i=a.length-1;i>0;i--){const j=randomInt(i+1);[a[i],a[j]]=[a[j],a[i]];}return a.join('');}
function generateVault(personal){let sets=[];if($('vaultUpper').checked)sets.push(vaultSets.upper);if($('vaultLower').checked)sets.push(vaultSets.lower);if($('vaultNumbers').checked)sets.push(vaultSets.numbers);if($('vaultSymbols').checked)sets.push(vaultSets.symbols);if(!sets.length){toast('Choose at least one character type.');return;}const length=+$('vaultLength').value;let chars=sets.map(s=>s[randomInt(s.length)]),all=sets.join('');
  if(personal&&$('vaultPersonal').checked){const name=$('vaultName').value.trim(),date=$('vaultBirthday').value,word=$('vaultWord').value.trim(),hint=$('vaultHint').value.trim();let hintText=(name?name.replace(/\s+/g,''): '')+(date?date.replace(/-/g,'').slice(2):'')+(word?word.replace(/\s+/g,''):'')+(hint?hint.replace(/\s+/g,''):'');hintText=[...hintText].filter(c=>all.includes(c));for(let i=0;i<Math.min(3,hintText.length,length-sets.length);i++)chars.push(hintText[randomInt(hintText.length)]);}
  while(chars.length<length)chars.push(all[randomInt(all.length)]);const result=secureShuffle(chars.slice(0,length).join(''));$('vaultPassword').value=result;updateVaultStrength(result);}
function updateVaultStrength(s){let pool=0;if($('vaultUpper').checked)pool+=26;if($('vaultLower').checked)pool+=26;if($('vaultNumbers').checked)pool+=8;if($('vaultSymbols').checked)pool+=Object.keys(vaultSets).length?vaultSets.symbols.length:0;const entropy=s?Math.round(s.length*Math.log2(Math.max(1,pool))):0;let level=!s?'—':entropy>=100?'Excellent':entropy>=75?'Strong':entropy>=55?'Moderate':'Weak';$('vaultStrength').textContent='Strength: '+level;$('vaultLengthMeta').textContent=`${s.length} characters · approx. ${entropy} bits`; $('vaultStrengthBar').style.width=(s?Math.min(100,entropy/1.2):0)+'%';$('vaultStrengthBar').className=entropy>=100?'excellent':entropy>=75?'strong':entropy>=55?'moderate':'weak';}
$('vaultLength').addEventListener('input',()=>$('vaultLengthValue').textContent=$('vaultLength').value+' characters');
$('generateVault').addEventListener('click',()=>generateVault(true));$('generateVaultRandom').addEventListener('click',()=>generateVault(false));$('regenerateVault').addEventListener('click',()=>generateVault($('vaultPersonal').checked));
$('clearVault').addEventListener('click',()=>{['vaultName','vaultBirthday','vaultWord','vaultHint','vaultPassword'].forEach(id=>$(id).value='');updateVaultStrength('');$('vaultPassword').type='password';$('toggleVaultPassword').textContent='Show';toast('Personal details cleared.');});
$('toggleVaultPassword').addEventListener('click',()=>{const show=$('vaultPassword').type==='password';$('vaultPassword').type=show?'text':'password';$('toggleVaultPassword').textContent=show?'Hide':'Show';});
$('copyVault').addEventListener('click',()=>{if(!$('vaultPassword').value){toast('Generate a password first.');return;}copyText($('vaultPassword').value);});


/* LANGUAGE CREATOR: custom alphabet, profile, translation and dictionary */
(()=>{
const L=id=>document.getElementById(id);
const PROFILE_KEY='languagecreator_profiles_v2', ACTIVE_KEY='languagecreator_active_v2';
const UPPER='ABCDEFGHIJKLMNOPQRSTUVWXYZ', LOWER='abcdefghijklmnopqrstuvwxyz', DIGITS='0123456789', PUNCT= `.,!?;:'"-()[]{}`, SPECIAL='@#$%^&*+=_/\\|~`<>€£¥©®™°§¶…¿¡';
const ALL=[...new Set(UPPER+LOWER+DIGITS+PUNCT+SPECIAL)].join('');
let alphabet={}, dictionary=[], currentId=null, activeSet='upper';
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const profiles=()=>read(PROFILE_KEY,[]); const saveProfiles=x=>localStorage.setItem(PROFILE_KEY,JSON.stringify(x));
const say=t=>{L('status').textContent=t}; const makeId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function download(content,filename,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function currentProfile(){return{id:currentId,name:L('langName').value.trim()||'Untitled Language',description:L('langDescription').value,alphabet,dictionary,rules:L('rules').value}}
function validAlphabet(v){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,x])=>[...k].length===1&&typeof x==='string'&&[...x].length<=32)}
function refreshProfiles(){const s=L('profiles');s.replaceChildren(new Option('Choose saved profile',''));profiles().forEach(p=>s.add(new Option(p.name||'Untitled Language',p.id)));if(currentId)s.value=currentId}
function saveCurrent(silent=false){const p=currentProfile();if(!p.id)p.id=currentId=makeId();currentId=p.id;const list=profiles(),i=list.findIndex(x=>x.id===currentId);if(i>=0)list[i]=p;else list.push(p);saveProfiles(list);localStorage.setItem(ACTIVE_KEY,currentId);refreshProfiles();if(!silent)say('Language profile saved on this device.')}
function loadProfile(p){if(!p||!validAlphabet(p.alphabet)){say('This language profile is invalid.');return}currentId=p.id||makeId();L('langName').value=p.name||'';L('langDescription').value=p.description||'';L('rules').value=p.rules||'';alphabet={...p.alphabet};dictionary=Array.isArray(p.dictionary)?p.dictionary:[];renderAlphabet();renderDictionary();refreshProfiles();localStorage.setItem(ACTIVE_KEY,currentId);say('Language profile loaded.')}
function newLanguage(){if((Object.keys(alphabet).length||L('langName').value.trim())&&!confirm('Create a new language? Save your current changes first if needed.'))return;currentId=makeId();alphabet={};dictionary=[];['langName','langDescription','rules','plainText','translated'].forEach(id=>L(id).value='');renderAlphabet();renderDictionary();refreshProfiles();say('New language created. Add symbols to begin.')}
function charsForSet(set){if(set==='upper')return[...UPPER];if(set==='lower')return[...LOWER];if(set==='digits')return[...DIGITS];if(set==='punct')return[...PUNCT];if(set==='special')return[...SPECIAL];return[...ALL]}
document.querySelectorAll('[data-set]').forEach(b=>b.addEventListener('click',()=>{activeSet=b.dataset.set;renderAlphabet()}));
function renderAlphabet(){const c=L('alphabet');c.replaceChildren();const q=L('searchChar').value.toLowerCase(),chars=new Set([...charsForSet(activeSet),...Object.keys(alphabet)]);[...chars].filter(ch=>ch.toLowerCase().includes(q)||(alphabet[ch]||'').toLowerCase().includes(q)).forEach(ch=>{const card=document.createElement('div');card.className='symbolCard';const top=document.createElement('div');top.className='symbol-top';const label=document.createElement('strong');label.textContent=ch===' '?'SPACE':ch;const code=document.createElement('span');code.className='symbol-code';code.textContent='U+'+ch.codePointAt(0).toString(16).toUpperCase().padStart(4,'0');top.append(label,code);const glyph=document.createElement('div');glyph.className='symbol-glyph';glyph.textContent=alphabet[ch]||'＋';const input=document.createElement('input');input.maxLength=32;input.value=alphabet[ch]||'';input.placeholder='Custom symbol';input.setAttribute('aria-label','Custom symbol for '+ch);const save=document.createElement('button');save.className='btn secondary';save.textContent='Save Symbol';save.onclick=()=>{const v=input.value.trim();if(v&&[...v].length>8){say('For reliability, keep each symbol to 8 characters or fewer.');return}if(v&&Object.entries(alphabet).some(([k,s])=>k!==ch&&s===v)&&!confirm('Another character uses this symbol. Decoding may be ambiguous. Save anyway?'))return;if(v)alphabet[ch]=v;else delete alphabet[ch];renderAlphabet();saveCurrent(true);say('Symbol mapping updated.')};const remove=document.createElement('button');remove.className='btn danger';remove.textContent='Remove';remove.onclick=()=>{delete alphabet[ch];renderAlphabet();saveCurrent(true);say('Mapping removed.')};card.append(top,glyph,input,save,remove);c.append(card)})}
L('searchChar').addEventListener('input',renderAlphabet);
L('generateSymbols').onclick=()=>{charsForSet(activeSet).forEach(ch=>{if(!alphabet[ch])alphabet[ch]='⟦'+ch+'⟧'});renderAlphabet();saveCurrent(true);say('Generated editable placeholder symbols. Customize them whenever you like.')};
L('clearSymbols').onclick=()=>{if(!confirm('Remove all custom mappings from this language?'))return;alphabet={};renderAlphabet();saveCurrent(true);say('All custom mappings cleared.')};
function encodeText(text){return[...text].map(ch=>ch===' '?' ':Object.prototype.hasOwnProperty.call(alphabet,ch)&&alphabet[ch]?alphabet[ch]:ch).join('')}
function decodeText(text){const map=Object.entries(alphabet).filter(([ch,s])=>ch!==' '&&s).sort((a,b)=>[...b[1]].length-[...a[1]].length);let out='';for(let i=0;i<text.length;){if(text[i]===' '){out+=' ';i++;continue}const m=map.find(([,s])=>text.startsWith(s,i));if(m){out+=m[0];i+=m[1].length}else{out+=text[i];i++}}return out}
L('translate').onclick=()=>{L('translated').value=encodeText(L('plainText').value);say('Text encoded. Characters without mappings remain unchanged.')};L('decode').onclick=()=>{L('plainText').value=decodeText(L('translated').value);say('Decoded using your current alphabet.')};L('swap').onclick=()=>{const v=L('plainText').value;L('plainText').value=L('translated').value;L('translated').value=v};
L('copyTranslation').onclick=async()=>{try{await navigator.clipboard.writeText(L('translated').value);say('Translation copied.')}catch{L('translated').select();say('Select the result and copy it manually.')}};L('downloadTranslation').onclick=()=>download(L('translated').value,'language-translation.txt','text/plain;charset=utf-8');
L('newLanguage').onclick=newLanguage;L('saveLanguage').onclick=()=>saveCurrent();L('loadLanguage').onclick=()=>{const p=profiles().find(x=>x.id===L('profiles').value);if(!p)return say('Choose a saved language first.');loadProfile(p)};L('deleteLanguage').onclick=()=>{const id=L('profiles').value||currentId;if(!id)return say('No language selected.');if(!confirm('Delete this saved language profile?'))return;saveProfiles(profiles().filter(p=>p.id!==id));if(currentId===id){currentId=null;alphabet={};dictionary=[];['langName','langDescription','rules'].forEach(x=>L(x).value='');renderAlphabet();renderDictionary()}refreshProfiles();say('Saved profile deleted.')};
L('exportAlphabet').onclick=()=>download(JSON.stringify(currentProfile(),null,2),'my-language.json','application/json');L('importAlphabet').onclick=()=>L('importFile').click();L('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text()),p=d.alphabet?d:{alphabet:d};if(!validAlphabet(p.alphabet))throw Error('invalid');loadProfile({id:makeId(),name:p.name||'Imported Language',description:p.description||'',alphabet:p.alphabet,dictionary:p.dictionary||[],rules:p.rules||''});saveCurrent(true);say('Language imported. Save it to keep your profile.')}catch{say('Import failed. Select a valid language JSON file.')}e.target.value=''};
L('addWord').onclick=()=>{const word=L('dictWord').value.trim(),meaning=L('dictMeaning').value.trim();if(!word||!meaning)return say('Enter both a word and its custom meaning.');dictionary.unshift({id:makeId(),word,meaning});L('dictWord').value='';L('dictMeaning').value='';renderDictionary();saveCurrent(true);say('Dictionary entry saved.')};L('dictSearch').addEventListener('input',renderDictionary);
function renderDictionary(){const c=L('dictionary');c.replaceChildren();const q=L('dictSearch').value.toLowerCase();dictionary.filter(x=>(x.word+' '+x.meaning).toLowerCase().includes(q)).forEach(item=>{const card=document.createElement('div');card.className='wordCard';const strong=document.createElement('strong');strong.textContent=item.word;const meaning=document.createElement('span');meaning.textContent=' — '+item.meaning;const edit=document.createElement('button');edit.className='btn secondary';edit.textContent='Edit';edit.onclick=()=>{L('dictWord').value=item.word;L('dictMeaning').value=item.meaning;dictionary=dictionary.filter(x=>x.id!==item.id);renderDictionary();saveCurrent(true)};const del=document.createElement('button');del.className='btn danger';del.textContent='Delete';del.onclick=()=>{dictionary=dictionary.filter(x=>x.id!==item.id);renderDictionary();saveCurrent(true)};card.append(strong,meaning,document.createElement('br'),edit,del);c.append(card)})}
refreshProfiles();const savedId=localStorage.getItem(ACTIVE_KEY),last=profiles().find(p=>p.id===savedId);if(last)loadProfile(last);else{currentId=makeId();renderAlphabet();renderDictionary()}
})();

/* TIER LIST + TABLE GENERATOR: live previews, persistent drafts and saved-library previews. */
(()=>{
 const TIER_KEY='utilityHub_savedTierLists_v1', TABLE_KEY='utilityHub_savedTables_v1';
 const TIER_DRAFT='utilityHub_tierDraft_v2', TABLE_DRAFT='utilityHub_tableDraft_v2';
 const read=(key)=>{try{const v=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
 const readOne=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}};
 const write=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val))}catch{toast('Could not save: browser storage may be full.')}};
 const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 const safe=(v)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let tiers=[],unranked=[],tableData=[],tableHeaders=[];
 let activeTierSavedId=null,activeTableSavedId=null;
 const msg=m=>toast(m);
 function persistTierDraft(){write(TIER_DRAFT,{title:$('tierTitle').value,tiers,unranked,updated:new Date().toISOString()})}
 function persistTableDraft(){write(TABLE_DRAFT,{title:$('tableTitle').value,headers:tableHeaders,rows:tableData,updated:new Date().toISOString()})}
 function renderTiers(){
  const board=$('tierBoard');if(!board)return;board.innerHTML='';
  const title=$('tierTitle').value.trim()||'My Tier List';$('tierPreviewTitle').textContent=title;
  $('tierPreviewStatus').textContent=`${tiers.length} tiers · ${tiers.reduce((n,t)=>n+(t.items||[]).length,0)+unranked.length} items · live preview`;
  tiers.forEach(t=>{
   const row=document.createElement('div');row.className='tier-row';row.dataset.tier=t.id;
   const label=document.createElement('div');label.className='tier-label';label.style.background=t.color||'#a98bff';const tierName=document.createElement('strong');tierName.textContent=t.name;label.append(tierName);const editTier=document.createElement('button');editTier.type='button';editTier.className='tier-mini-action';editTier.textContent='✎';editTier.title='Rename tier';editTier.addEventListener('click',()=>{const n=prompt('Rename tier:',t.name);if(n&&n.trim()){t.name=n.trim();renderTiers()}});const removeTier=document.createElement('button');removeTier.type='button';removeTier.className='tier-mini-action';removeTier.textContent='×';removeTier.title='Delete tier and move its items to Unranked';removeTier.addEventListener('click',()=>{if(confirm(`Delete ${t.name}? Its items will return to Unranked.`)){unranked.push(...(t.items||[]));tiers=tiers.filter(z=>z.id!==t.id);renderTiers()}});label.append(editTier,removeTier);label.title='Use the controls to rename or delete this tier';
   const drop=document.createElement('div');drop.className='tier-drop';drop.dataset.tier=t.id;
   (t.items||[]).forEach((item,i)=>{const chip=document.createElement('span');chip.className='tier-chip';chip.draggable=true;const text=document.createElement('span');text.textContent=item;chip.append(text);const edit=document.createElement('button');edit.type='button';edit.className='tier-item-action';edit.textContent='✎';edit.title='Rename item';edit.addEventListener('click',e=>{e.stopPropagation();const n=prompt('Rename item:',item);if(n&&n.trim()){t.items[i]=n.trim();renderTiers()}});const remove=document.createElement('button');remove.type='button';remove.className='tier-item-action';remove.textContent='×';remove.title='Remove item';remove.addEventListener('click',e=>{e.stopPropagation();t.items.splice(i,1);unranked.push(item);renderTiers()});chip.append(edit,remove);chip.title='Drag to move this item';chip.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',JSON.stringify({from:t.id,index:i})));drop.append(chip)});
   drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('drag-over')});drop.addEventListener('dragleave',()=>drop.classList.remove('drag-over'));drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('drag-over');moveItem(e.dataTransfer.getData('text/plain'),t.id)});
   row.append(label,drop);board.append(row);
  });
  const pool=document.createElement('div');pool.className='tier-unranked';pool.innerHTML='<h3>Unranked items <span class="muted">· drag into a tier</span></h3><div class="tier-drop" id="unrankedDrop"></div>';board.append(pool);
  const u=pool.querySelector('#unrankedDrop');unranked.forEach((item,i)=>{const chip=document.createElement('span');chip.className='unranked-chip';chip.draggable=true;const text=document.createElement('span');text.textContent=item;chip.append(text);const edit=document.createElement('button');edit.type='button';edit.className='tier-item-action';edit.textContent='✎';edit.title='Rename item';edit.addEventListener('click',e=>{e.stopPropagation();const n=prompt('Rename item:',item);if(n&&n.trim()){unranked[i]=n.trim();renderTiers()}});const remove=document.createElement('button');remove.type='button';remove.className='tier-item-action';remove.textContent='×';remove.title='Delete item';remove.addEventListener('click',e=>{e.stopPropagation();unranked.splice(i,1);renderTiers()});chip.append(edit,remove);chip.title='Drag this item into a tier';chip.addEventListener('dragstart',e=>e.dataTransfer.setData('text/plain',JSON.stringify({from:'unranked',index:i})));u.append(chip)});
  u.addEventListener('dragover',e=>{e.preventDefault();u.classList.add('drag-over')});u.addEventListener('dragleave',()=>u.classList.remove('drag-over'));u.addEventListener('drop',e=>{e.preventDefault();u.classList.remove('drag-over');moveItem(e.dataTransfer.getData('text/plain'),'unranked')});
  persistTierDraft();
 }
 function moveItem(raw,to){try{const d=JSON.parse(raw);let item;if(d.from==='unranked')item=unranked.splice(d.index,1)[0];else{const from=tiers.find(x=>x.id===d.from);if(!from)return;item=from.items.splice(d.index,1)[0]}if(item!==undefined){if(to==='unranked')unranked.push(item);else{const target=tiers.find(x=>x.id===to);if(target)target.items.push(item);else unranked.push(item)}renderTiers()}}catch{}}
 function tierSnapshot(){return{id:activeTierSavedId||uid(),title:$('tierTitle').value.trim()||'Untitled Tier List',tiers:JSON.parse(JSON.stringify(tiers)),unranked:[...unranked],updated:new Date().toISOString()}}
 function tierPreviewHTML(x){return (x.tiers||[]).map(t=>`<div class="saved-tier-preview-row"><div class="saved-tier-preview-label" style="background:${safe(t.color||'#a98bff')}">${safe(t.name)}</div><div class="saved-tier-preview-items">${(t.items||[]).map(v=>`<span>${safe(v)}</span>`).join('')||'<span class="muted">Empty tier</span>'}</div></div>`).join('')+`<div class="saved-tier-preview-row"><div class="saved-tier-preview-label" style="background:#8992aa">Unranked</div><div class="saved-tier-preview-items">${(x.unranked||[]).map(v=>`<span>${safe(v)}</span>`).join('')||'<span class="muted">None</span>'}</div></div>`}
 function renderSavedTiers(){const el=$('savedTierLists');if(!el)return;const list=read(TIER_KEY);el.innerHTML=list.length?'':'<p class="muted">No saved tier lists yet. Your live ranking is shown above. Select Save this tier list to keep a named copy here.</p>';list.forEach(x=>{const card=document.createElement('article');card.className='saved-project';const total=(x.tiers||[]).reduce((n,t)=>n+(t.items||[]).length,0)+(x.unranked||[]).length;card.innerHTML=`<div class="saved-project-head"><div><strong>${safe(x.title)}</strong><small>${(x.tiers||[]).length} tiers · ${total} items · ${x.updated?new Date(x.updated).toLocaleString():'Saved'}</small></div><div class="saved-project-actions"><button class="btn primary" data-load-tier="${safe(x.id)}">Open</button><button class="btn danger" data-delete-tier="${safe(x.id)}">Delete</button></div></div><details open><summary>View saved ranking</summary><div class="saved-project-preview">${tierPreviewHTML(x)}</div></details>`;el.append(card)});}
 $('addTier')?.addEventListener('click',()=>{const name=$('tierName').value.trim();if(!name){msg('Enter a tier name first.');return}tiers.push({id:uid(),name,color:$('tierColor').value,items:[]});$('tierName').value='';renderTiers()});
 $('tierTitle')?.addEventListener('input',renderTiers);
 $('addTierItems')?.addEventListener('click',()=>{const items=$('tierItemsInput').value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);unranked.push(...items);$('tierItemsInput').value='';renderTiers()});
 $('resetTiers')?.addEventListener('click',()=>{if(!confirm('Clear the current tier list? Saved lists will remain.'))return;tiers=[];unranked=[];activeTierSavedId=null;$('saveTierList').textContent='Save this tier list';renderTiers()});
 $('saveTierList')?.addEventListener('click',()=>{if(!tiers.length&&!unranked.length){msg('Add tiers or items before saving.');return}const snap=tierSnapshot(),list=read(TIER_KEY),idx=list.findIndex(x=>x.id===activeTierSavedId);if(idx>=0)list[idx]=snap;else{activeTierSavedId=snap.id;list.unshift(snap)}write(TIER_KEY,list);renderSavedTiers();$('saveTierList').textContent='Save changes';msg(idx>=0?'Changes updated in the existing saved tier list.':'Tier list saved. Reopen it any time to continue editing.')});
 $('savedTierLists')?.addEventListener('click',e=>{const open=e.target.closest('[data-load-tier]'),del=e.target.closest('[data-delete-tier]');if(open){const x=read(TIER_KEY).find(v=>v.id===open.dataset.loadTier);if(x){activeTierSavedId=x.id;$('tierTitle').value=x.title;tiers=Array.isArray(x.tiers)?JSON.parse(JSON.stringify(x.tiers)):[];unranked=Array.isArray(x.unranked)?[...x.unranked]:[];renderTiers();$('saveTierList').textContent='Save changes';msg('Saved tier list opened for direct editing. Save changes updates this saved list, not a duplicate.')}}if(del){write(TIER_KEY,read(TIER_KEY).filter(v=>v.id!==del.dataset.deleteTier));renderSavedTiers();msg('Saved tier list deleted.')}});
 $('exportTiers')?.addEventListener('click',()=>{const text=[$('tierTitle').value,...tiers.map(t=>`${t.name}: ${(t.items||[]).join(', ')}`),'Unranked: '+unranked.join(', ')].join('\n');downloadFile('tier-list.txt',text,'text/plain;charset=utf-8')});
 $('downloadTiers')?.addEventListener('click',()=>downloadFile('tier-list.json',JSON.stringify(tierSnapshot(),null,2),'application/json'));
 function makeTable(rows,cols){tableHeaders=Array.from({length:cols},(_,i)=>tableHeaders[i]||`Column ${i+1}`);tableData=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>tableData[r]?.[c]??''));renderTable()}
 function renderTable(){const wrap=$('generatedTableWrap');if(!wrap)return;const tbl=document.createElement('table');tbl.className='generated-table';const thead=document.createElement('thead'),hr=document.createElement('tr');tableHeaders.forEach((v,c)=>{const th=document.createElement('th'),inp=document.createElement('input');inp.value=v;inp.setAttribute('aria-label',`Column ${c+1} heading`);inp.addEventListener('input',()=>{tableHeaders[c]=inp.value;persistTableDraft()});th.append(inp);hr.append(th)});thead.append(hr);tbl.append(thead);const body=document.createElement('tbody');tableData.forEach((row,r)=>{const tr=document.createElement('tr');row.forEach((v,c)=>{const td=document.createElement('td'),inp=document.createElement('input');inp.value=v;inp.setAttribute('aria-label',`Row ${r+1} column ${c+1}`);inp.addEventListener('input',()=>{tableData[r][c]=inp.value;persistTableDraft()});td.append(inp);tr.append(td)});body.append(tr)});tbl.append(body);wrap.replaceChildren(tbl);$('tableDimensions').textContent=`${tableData.length} rows × ${tableHeaders.length} columns`;if($('tablePreviewTitle'))$('tablePreviewTitle').textContent=$('tableTitle').value.trim()||'Untitled Table';persistTableDraft()}
 $('buildTable')?.addEventListener('click',()=>{activeTableSavedId=null;$('saveTable').textContent='Save this table';makeTable(Math.max(1,Math.min(100,Number($('tableRows').value)||1)),Math.max(1,Math.min(20,Number($('tableCols').value)||1)))});
 $('tableTitle')?.addEventListener('input',()=>{if($('tablePreviewTitle'))$('tablePreviewTitle').textContent=$('tableTitle').value.trim()||'Untitled Table';persistTableDraft()});
 $('addTableRow')?.addEventListener('click',()=>{if(!tableHeaders.length)makeTable(4,4);else{tableData.push(Array(tableHeaders.length).fill(''));renderTable()}});
 $('addTableCol')?.addEventListener('click',()=>{if(!tableHeaders.length)makeTable(4,4);else{tableHeaders.push(`Column ${tableHeaders.length+1}`);tableData.forEach(r=>r.push(''));renderTable()}});
 $('clearTable')?.addEventListener('click',()=>{tableData=tableData.map(r=>r.map(()=>''));renderTable()});
 function tableSnapshot(){return{id:activeTableSavedId||uid(),title:$('tableTitle').value.trim()||'Untitled Table',headers:[...tableHeaders],rows:JSON.parse(JSON.stringify(tableData)),updated:new Date().toISOString()}}
 function tablePreviewHTML(x){const heads=(x.headers||[]).map(v=>`<th>${safe(v)}</th>`).join('');const rows=(x.rows||[]).slice(0,5).map(r=>'<tr>'+r.map(v=>`<td>${safe(v)}</td>`).join('')+'</tr>').join('');return `<table class="saved-table-preview"><thead><tr>${heads}</tr></thead><tbody>${rows}</tbody></table>${(x.rows||[]).length>5?`<small class="muted">Showing first 5 of ${x.rows.length} rows.</small>`:''}`}
 function renderSavedTables(){const el=$('savedTables');if(!el)return;const list=read(TABLE_KEY);el.innerHTML=list.length?'':'<p class="muted">No saved tables yet. Your live editable table is shown above. Select Save this table to keep a named copy here.</p>';list.forEach(x=>{const card=document.createElement('article');card.className='saved-project';card.innerHTML=`<div class="saved-project-head"><div><strong>${safe(x.title)}</strong><small>${(x.rows||[]).length} rows × ${(x.headers||[]).length} columns · ${x.updated?new Date(x.updated).toLocaleString():'Saved'}</small></div><div class="saved-project-actions"><button class="btn primary" data-load-table="${safe(x.id)}">Open</button><button class="btn danger" data-delete-table="${safe(x.id)}">Delete</button></div></div><details open><summary>Preview saved table</summary><div class="saved-project-preview">${tablePreviewHTML(x)}</div></details>`;el.append(card)});}
 $('saveTable')?.addEventListener('click',()=>{if(!tableHeaders.length){msg('Generate a table first.');return}const snap=tableSnapshot(),list=read(TABLE_KEY),idx=list.findIndex(x=>x.id===activeTableSavedId);if(idx>=0)list[idx]=snap;else{activeTableSavedId=snap.id;list.unshift(snap)}write(TABLE_KEY,list);renderSavedTables();$('saveTable').textContent='Save changes';msg(idx>=0?'Changes updated in the existing saved table.':'Table saved. Open it later to continue editing.')});
 $('savedTables')?.addEventListener('click',e=>{const open=e.target.closest('[data-load-table]'),del=e.target.closest('[data-delete-table]');if(open){const x=read(TABLE_KEY).find(v=>v.id===open.dataset.loadTable);if(x){activeTableSavedId=x.id;$('tableTitle').value=x.title;tableHeaders=Array.isArray(x.headers)?[...x.headers]:[];tableData=Array.isArray(x.rows)?JSON.parse(JSON.stringify(x.rows)):[];$('tableRows').value=tableData.length;$('tableCols').value=tableHeaders.length;renderTable();$('saveTable').textContent='Save changes';msg('Saved table opened for direct editing. Save changes updates this saved table, not a duplicate.')}}if(del){write(TABLE_KEY,read(TABLE_KEY).filter(v=>v.id!==del.dataset.deleteTable));renderSavedTables();msg('Saved table deleted.')}});
 function csv(){return [tableHeaders,...tableData].map(row=>row.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n')}
 $('copyTable')?.addEventListener('click',()=>copyText([tableHeaders,...tableData].map(r=>r.join('\t')).join('\n')));
 $('downloadTableCSV')?.addEventListener('click',()=>downloadFile('table.csv',csv(),'text/csv;charset=utf-8'));
 $('downloadTableHTML')?.addEventListener('click',()=>{const html='<!doctype html><meta charset="utf-8"><title>'+safe($('tableTitle').value)+'</title><table border="1"><thead><tr>'+tableHeaders.map(v=>'<th>'+safe(v)+'</th>').join('')+'</tr></thead><tbody>'+tableData.map(r=>'<tr>'+r.map(v=>'<td>'+safe(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';downloadFile('table.html',html,'text/html;charset=utf-8')});
 // Restore the last working drafts so generated work remains visible after leaving/reopening the app.
 const td=readOne(TIER_DRAFT);if(td&&Array.isArray(td.tiers)){ $('tierTitle').value=td.title||'My Tier List';tiers=td.tiers;unranked=Array.isArray(td.unranked)?td.unranked:[];}renderTiers();renderSavedTiers();
 const tb=readOne(TABLE_DRAFT);if(tb&&Array.isArray(tb.headers)&&Array.isArray(tb.rows)){ $('tableTitle').value=tb.title||'';tableHeaders=tb.headers;tableData=tb.rows;$('tableRows').value=tableData.length||4;$('tableCols').value=tableHeaders.length||4;renderTable()}else makeTable(4,4);
 renderSavedTables();
})();

/* EMOJI OFFICE — assemble, copy and persist custom emoji faces */
(()=>{
 const $=id=>document.getElementById(id);
 const KEY='utilityHub_emojiOffice_v1';
 const parts={eyes:'👀',nose:'👃',mouth:'👄'};
 const groups={eyes:'emojiEyes',nose:'emojiNoses',mouth:'emojiMouths'};
 const read=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
 const write=v=>{try{localStorage.setItem(KEY,JSON.stringify(v))}catch{alert('Could not save: browser storage may be full.')}};
 const faceText=()=>parts.eyes+'\n'+parts.nose+'\n'+parts.mouth;
 function render(){const p=$('emojiFacePreview');if(p)p.innerHTML=`<span>${parts.eyes}</span><span>${parts.nose}</span><span>${parts.mouth}</span>`;Object.entries(groups).forEach(([key,id])=>{const wrap=$(id);if(!wrap)return;wrap.querySelectorAll('.emoji-part').forEach(b=>b.classList.toggle('selected',b.textContent===parts[key]))})}
 Object.entries(groups).forEach(([key,id])=>{const wrap=$(id);if(!wrap)return;wrap.addEventListener('click',e=>{const b=e.target.closest('.emoji-part');if(!b)return;parts[key]=b.textContent;render()})});
 function renderSaved(){const el=$('savedEmojiFaces');if(!el)return;const list=read();el.innerHTML=list.length?'':'<p class="muted">No saved creations yet.</p>';list.forEach(x=>{const card=document.createElement('article');card.className='saved-project emoji-saved-card';card.innerHTML=`<div class="emoji-saved-face">${[x.eyes,x.nose,x.mouth].map(v=>`<span>${v}</span>`).join('')}</div><div class="emoji-saved-meta"><strong>${String(x.name||'Untitled').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}</strong><div class="saved-project-actions"><button class="btn secondary" data-use-emoji="${x.id}">Edit</button><button class="btn secondary" data-copy-emoji="${x.id}">Copy</button><button class="btn danger" data-delete-emoji="${x.id}">Delete</button></div></div>`;el.append(card)})}
 $('randomEmojiFace')?.addEventListener('click',()=>{Object.entries(groups).forEach(([key,id])=>{const buttons=Array.from($(id).querySelectorAll('.emoji-part'));parts[key]=buttons[Math.floor(Math.random()*buttons.length)].textContent});render()});
 $('copyEmojiFace')?.addEventListener('click',()=>{const value=parts.eyes+parts.nose+parts.mouth;if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>alert('Emoji face copied.')).catch(()=>alert('Copy is unavailable in this browser.'));else alert('Clipboard access is unavailable in this browser.')});
 $('saveEmojiFace')?.addEventListener('click',()=>{const list=read();list.unshift({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:$('emojiCreationName').value.trim()||'Untitled face',...parts,updated:new Date().toISOString()});write(list);renderSaved();$('emojiCreationName').value=''});
 $('savedEmojiFaces')?.addEventListener('click',e=>{const edit=e.target.closest('[data-use-emoji]'),copy=e.target.closest('[data-copy-emoji]'),del=e.target.closest('[data-delete-emoji]');let list=read();if(edit){const x=list.find(v=>v.id===edit.dataset.useEmoji);if(x){parts.eyes=x.eyes;parts.nose=x.nose;parts.mouth=x.mouth;$('emojiCreationName').value=x.name||'';render()}}if(copy){const x=list.find(v=>v.id===copy.dataset.copyEmoji);if(x){const value=x.eyes+x.nose+x.mouth;if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>alert('Emoji face copied.')).catch(()=>alert('Copy is unavailable.'));else alert('Clipboard access is unavailable in this browser.')}}if(del){write(list.filter(v=>v.id!==del.dataset.deleteEmoji));renderSaved()}});
 render();renderSaved();
})();

/* Text Wizard font controls: family, size and line spacing are applied together. */
(()=>{
 const font=document.getElementById('editorFont'),size=document.getElementById('editorSize'),spacing=document.getElementById('editorSpacing');
 const panes=['textInput','textOutput'].map(id=>document.getElementById(id)).filter(Boolean);
 if(!panes.length)return;
 const apply=()=>{panes.forEach(el=>{if(font)el.style.fontFamily=font.value;if(size)el.style.fontSize=size.value;if(spacing)el.style.lineHeight=spacing.value})};
 [font,size,spacing].filter(Boolean).forEach(el=>el.addEventListener('change',apply));
 try{const prefs=JSON.parse(localStorage.getItem('utilityHub_textEditorPrefs')||'{}');if(font&&prefs.font&&[...font.options].some(o=>o.value===prefs.font))font.value=prefs.font;if(size&&prefs.size)size.value=prefs.size;if(spacing&&prefs.spacing)spacing.value=prefs.spacing;}catch{}
 apply();
 const save=()=>{try{localStorage.setItem('utilityHub_textEditorPrefs',JSON.stringify({font:font?.value,size:size?.value,spacing:spacing?.value}))}catch{}};
 [font,size,spacing].filter(Boolean).forEach(el=>el.addEventListener('change',save));
})();
