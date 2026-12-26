
"use strict";

(() => {
const $ = id => document.getElementById(id);
const workspaces = [
 ["GENERAL",[
  ["Calculator","⌗","Everyday, scientific and numerical calculations."],
  ["Percentage","％","Percentage change, discounts, ratios and interest."],
  ["Matrices","▦","Matrix arithmetic, determinants, inverse and transpose."],
  ["Function Graph","⌁","Plot functions and compare multiple curves."]
 ]],
 ["ALGEBRA",[
  ["Algebra","x²","Simplify, expand, factor, substitute and manipulate expressions."],
  ["Equation Solver","＝","Solve equations and systems of equations."],
  ["Inequalities","≤","Solve and inspect inequalities."],
  ["Logarithms","log","Logarithmic identities, equations and evaluation."]
 ]],
 ["GEOMETRY",[
  ["Geometry","△","Measurements, areas, volumes and angle calculations."],
  ["Constructions","⌖","Construct geometric figures from given measurements."],
  ["Coordinate Geometry","⌖","Distance, midpoint, slope, lines and circles."],
  ["3D Geometry","◇","Spatial distances, angles, surfaces and volumes."]
 ]],
 ["ADVANCED MATHS",[
  ["Calculus","∫","Limits, differentiation, integration and applications."],
  ["Differential Equations","dy","Solve common first-order differential equations."],
  ["Vectors","→","Vector operations, dot product, cross product and angles."],
  ["Complex Numbers","i","Complex arithmetic, modulus, argument and powers."],
  ["Trigonometry","sin","Trigonometric values, identities and equations."],
  ["Sets","∩","Set operations, relations and Venn calculations."],
  ["Sequences & Series","Σ","Arithmetic and geometric sequences and series."],
  ["Permutations & Combinations","nCr","Counting, arrangements and selections."],
  ["Number Theory","ℤ","Divisibility, primes, HCF, LCM and modular arithmetic."]
 ]],
 ["DATA & REFERENCE",[
  ["Data Handling","▤","Organise, sort and summarise datasets."],
  ["Statistics","σ","Mean, median, mode, variance and standard deviation."],
  ["Probability","◉","Probability rules, events and distributions."],
  ["Unit Converter","⇄","Convert common mathematical and physical units."],
  ["Formula Library","ƒ","Search and insert useful mathematical formulas."],
  ["Calculation Notebook","▧","Save calculations, notes and working."]
 ]]
];

let current="Calculator", lastInput=null, lastResult="", history=[], notebook=[];
const expressions = {};
const variables = {};
const formulas = [
 ["Quadratic formula","x = (-b ± √(b² - 4ac)) / 2a","Algebra"],
 ["Distance formula","d = √((x₂-x₁)² + (y₂-y₁)²)","Coordinate Geometry"],
 ["Midpoint","M = ((x₁+x₂)/2, (y₁+y₂)/2)","Coordinate Geometry"],
 ["Slope","m = (y₂-y₁)/(x₂-x₁)","Coordinate Geometry"],
 ["Circle","(x-h)² + (y-k)² = r²","Coordinate Geometry"],
 ["Pythagoras","a² + b² = c²","Geometry"],
 ["Triangle area","A = ½ × base × height","Geometry"],
 ["Circle area","A = πr²","Geometry"],
 ["Sphere volume","V = ⁴⁄₃πr³","3D Geometry"],
 ["Cylinder volume","V = πr²h","3D Geometry"],
 ["Arithmetic nth term","aₙ = a + (n-1)d","Sequences"],
 ["Arithmetic sum","Sₙ = n/2[2a+(n-1)d]","Sequences"],
 ["Geometric nth term","aₙ = arⁿ⁻¹","Sequences"],
 ["Geometric sum","Sₙ = a(rⁿ-1)/(r-1)","Sequences"],
 ["Derivative power rule","d(xⁿ)/dx = nxⁿ⁻¹","Calculus"],
 ["Integration power rule","∫xⁿdx = xⁿ⁺¹/(n+1)+C","Calculus"],
 ["Binomial theorem","(a+b)ⁿ = Σ ⁿCᵣaⁿ⁻ʳbʳ","Combinatorics"],
 ["Permutation","ⁿPᵣ = n!/(n-r)!","Combinatorics"],
 ["Combination","ⁿCᵣ = n!/[r!(n-r)!]","Combinatorics"],
 ["Probability","P(A) = favourable outcomes / total outcomes","Probability"],
 ["Variance","σ² = Σ(x-μ)²/N","Statistics"],
 ["Compound interest","A = P(1+r/n)ⁿᵗ","Percentage"]
];

const descriptions = Object.fromEntries(workspaces.flatMap(g=>g[1].map(w=>[w[0],w[2]])));
const groupOf = Object.fromEntries(workspaces.flatMap(g=>g[1].map(w=>[w[0],g[0]])));
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = msg => {const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove("show"),2100)};
const fmt = x => {
 if(typeof x==="number") return Number.isFinite(x)?Number(x.toPrecision(12)).toString():String(x);
 if(x&&typeof x.toString==="function") return x.toString();
 return String(x);
};
const setResult = (value,details="Operation completed.",meta="Calculated successfully") => {
 lastResult=fmt(value);
 $("resultDisplay").textContent=lastResult;
 $("resultMeta").textContent=meta;
 $("stepsDisplay").textContent=details;
 addHistory(current,lastResult,details);
};
const fail = e => {
 console.error("CALCULATOR ERROR:", e);
 $("resultDisplay").textContent = "Unable to calculate";
 $("resultMeta").textContent = "An error occurred";
 $("stepsDisplay").textContent =
   e?.stack || e?.message || String(e) || "Unknown error";
 toast("Check your input");
};
const addHistory = (name,result,details) => {
 history.unshift({name,result,details,time:new Date().toLocaleTimeString()});
 history=history.slice(0,30);renderHistory();
};
const renderHistory = () => {
 $("historyList").innerHTML=history.length?history.slice(0,12).map((h,i)=>`<button class="history-item" data-history="${i}"><small>${esc(h.name)} · ${esc(h.time)}</small><b>${esc(h.result)}</b></button>`).join(""):'<span class="muted">Your recent calculations will appear here.</span>';
};
const button = (label,icon,action,featured=false,sub="") =>
 `<button class="action-button ${featured?"featured":""}" data-action="${esc(action)}"><span class="action-icon">${icon}</span><strong>${esc(label)}</strong>${sub?`<small>${esc(sub)}</small>`:""}</button>`;
const field = (label,id,value="",placeholder="Enter value",type="text") =>
 `<label class="field-label">${esc(label)}<input class="field-input" id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}"></label>`;
const select = (label,id,opts) =>
 `<label class="field-label">${esc(label)}<select class="field-select" id="${id}">${opts.map(x=>`<option value="${esc(x[0])}">${esc(x[1])}</option>`).join("")}</select></label>`;
const area = (label,id,value="",placeholder="Enter values") =>
 `<label class="field-label">${esc(label)}<textarea class="field-textarea" id="${id}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
const input = (id,placeholder="Enter expression",value="") =>
 `<input class="expression-input" id="${id}" data-expression value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" spellcheck="false">`;
const title = (name,desc) => `<div class="panel-title"><div><h2>${esc(name)}</h2><div class="panel-subtitle">${esc(desc)}</div></div></div>`;
const section = (name,content) => `<div class="section-divider"></div><div class="eyebrow">${esc(name)}</div>${content}`;
const actions = arr => `<div class="action-grid">${arr.map(a=>button(...a)).join("")}</div>`;
const chips = arr => `<div class="chip-row">${arr.map(x=>`<button class="chip-button" data-insert="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
const keypad = (mode="scientific") => {
 const keys=mode==="basic"?["7","8","9","÷","⌫","4","5","6","×","(","1","2","3","−",")","0",".","%","+","=","AC","π","√(","^","Ans"]:
 ["7","8","9","÷","⌫","4","5","6","×","1","2","3","−","0",".","=","+","(",")","π","e","√(","^","sin(","cos(","tan(","log(","ln(","abs(","!","%","AC","Ans"];
 return `<div class="keypad">${keys.map(k=>`<button class="key-button ${["="].includes(k)?"equals": ["AC","⌫"].includes(k)?"clear":["÷","×","−","+","^"].includes(k)?"operator":["sin(","cos(","tan(","log(","ln(","√(","abs(","π","e"].includes(k)?"function":""}" data-key="${esc(k)}">${esc(k)}</button>`).join("")}</div>`;
};
const exprPanel = (label="Expression",value="") => `${title(label,"Type, paste or build an expression using the buttons below.")}${input("mainExpr","e.g. 2*x^2 + 3*x - 5",value)}${chips(["^2","^3","^","√(","π","sin(","cos(","tan(","log(","ln(","(",")"])}`;
const variablesPanel = () => `<div class="eyebrow">VARIABLE VALUES</div><div class="variable-row">${["x","y","z","a","b","c","m","n","p","q","r","t"].map(v=>`<label class="variable-item"><span>${v}</span><input data-var="${v}" placeholder="—" inputmode="decimal" value="${esc(variables[v]??"")}"></label>`).join("")}</div><div class="panel-subtitle">Enter as many values as needed. Variables left blank are not substituted.</div>`;
const show = (html) => {$("workPanel").innerHTML=html;const e=$("workPanel").querySelector("[data-expression]");if(e){lastInput=e;e.addEventListener("focus",()=>lastInput=e)}};
const get = id => $(id)?.value?.trim()??"";
const number = id => {const v=Number(get(id));if(!Number.isFinite(v))throw Error("Enter a valid number for "+id);return v};
const evaluate = s => math.evaluate(s);
const formatAlgebra = expression => String(expression)
  .replace(/\b(\d+(?:\.\d+)?)\*([a-zA-Z])/g, "$1$2")
  .replace(/\b([a-zA-Z])\*([a-zA-Z])/g, "$1$2")
  .replace(/\^(\d+)/g, (_, n) =>
    String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])
  );
const nerd = s => {if(!window.nerdamer)throw Error("Symbolic engine did not load. Check your internet connection.");return nerdamer(s).toString()};
const normalizeSymbolic = raw => {
 let s=String(raw??"").trim()
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,c=>String("⁰¹²³⁴⁵⁶⁷⁸⁹".indexOf(c)))
  .replace(/−/g,"-").replace(/×/g,"*").replace(/÷/g,"/")
  .replace(/(\d+(?:\.\d+)?)%/g,"($1/100)");
 // Accept ordinary handwritten algebra: 2x, 3xy, 4x^2, 2(x+1), and (x+1)(x-1).
 s=s.replace(/(\d)([a-zA-Z])/g,"$1*$2")
  .replace(/\b([a-zA-Z])([0-9]+)\b/g,(m,v,n)=>v+"^"+n)
  .replace(/(\d|\))\(/g,"$1*(")
  .replace(/\)\(/g,")*(")
  .replace(/\)([a-zA-Z])/g,")*$1");
 return s;
};
const symbolic = (method, s) => {
  const clean = normalizeSymbolic(s);

  if (!clean) throw new Error("Enter an expression first.");

  if (typeof window.nerdamer !== "function") {
    throw new Error("Nerdamer is missing or failed to load.");
  }

  try {
    const result = nerdamer(clean);
    if (!result) throw new Error("Nerdamer returned an empty result.");

if (method === "simplify") return formatAlgebra(result.simplify().toString());
if (method === "expand") return formatAlgebra(result.expand().toString());
if (method === "factor") return formatAlgebra(result.factor().toString());

    return nerdamer(`${method}(${clean})`).toString();

  } catch (err) {
    console.error("SYMBOLIC OPERATION FAILED:", method, clean, err);
    throw new Error(
      `Nerdamer failed during ${method}: ${String(err)}`
    );
  }
};
const expression = () => {const s=get("mainExpr");if(!s)throw Error("Enter an expression first.");return s};
const findVariables = raw => {
 const reserved=new Set(["sin","cos","tan","asin","acos","atan","sinh","cosh","tanh","log","ln","sqrt","abs","exp","pi","e","i","min","max"]);
 const tokens=String(raw||"").match(/[a-zA-Z]+/g)||[];
 return [...new Set(tokens.filter(token=>!reserved.has(token.toLowerCase())).flatMap(token=>token.length===1?[token]:[...token]))].sort();
};
const renderSubstitutePanel = () => {
 const raw=get("mainExpr"), vars=findVariables(raw);
 const panel=$("substitutePanel"); if(!panel)return;
 if(!vars.length){panel.hidden=false;panel.innerHTML='<div class="panel-subtitle">No variables found in this expression.</div>';return;}
 panel.hidden=false;
 panel.innerHTML=title("Substitute variable values","Only fill the variables you want to replace. Blank values are ignored.")+`<div class="variable-row">${vars.map(v=>`<label class="variable-item"><span>${esc(v)} =</span><input data-sub-var="${esc(v)}" inputmode="decimal" placeholder="Enter value"></label>`).join("")}</div>`+actions([["Apply substitution","✓","applySubstitute",true],["Cancel","×","hideSubstitute"]]);
};
const renderLinearChoices = () => {
 const eq=get("linearEquation"), box=$("linearSolveChoices"); if(!box)return;
 const sides=eq.split("="); if(sides.length!==2){box.innerHTML="";return;}
 const vars=findVariables(eq);
 box.innerHTML=vars.length?vars.map(v=>button("Solve for "+v,"x=","solveLinear:"+v,true,"Find this variable")).join(""):'<span class="panel-subtitle">Enter an equation containing variables to see solve options.</span>';
};
const applySubstitution = () => {
 const raw=expression(), vals={};
 document.querySelectorAll("[data-sub-var]").forEach(el=>{const value=el.value.trim();if(value!==""){const n=Number(value);if(!Number.isFinite(n))throw Error("Enter a valid number for "+el.dataset.subVar);vals[el.dataset.subVar]=n;}});
 if(!Object.keys(vals).length)throw Error("Enter at least one variable value, or choose Simplify without substituting.");
 const r=nerdamer(normalizeSymbolic(raw)).evaluate(vals).toString();
 setResult(r,`Original expression: ${raw}\nValues used: ${Object.entries(vals).map(([k,v])=>k+" = "+v).join(", ")}\n\nResult: ${r}`);
};
const solveLinearFor = v => {
 const eq=get("linearEquation"), sides=eq.split("=");
 if(sides.length!==2)throw Error("Enter exactly one equals sign in the equation.");
 if(!v)throw Error("Choose a variable to solve for.");
 const difference=`(${normalizeSymbolic(sides[0])})-(${normalizeSymbolic(sides[1])})`;
 if(!window.nerdamer)throw Error("The symbolic maths engine did not load. Check the internet connection and reload the page.");
 // For a linear equation, isolate the selected variable while keeping all other
 // variables symbolic (for example x+y-18=0 -> x=18-y).
 const expr=nerdamer(difference);
 const coefficient=nerdamer.diff(expr.toString(),v).toString();
 const coefficientValue=nerdamer(coefficient).toString();
 if(coefficientValue==="0")throw Error(`The equation does not contain ${v}, or it cannot be isolated linearly.`);
 const constant=nerdamer(expr.toString()).evaluate({[v]:0}).toString();
 const answer=nerdamer(`-(${constant})/(${coefficient})`).toString();
 setResult(`${v} = ${answer}`,`Equation: ${eq}\nRearranged: ${difference} = 0\nCoefficient of ${v}: ${coefficient}\nConstant part (set ${v}=0): ${constant}\n\n${v} = -(${constant}) / (${coefficient})\n${v} = ${answer}\nOther variables remain as parameters.`);
};
const doSymbolic = method => {
 const raw=expression(),clean=normalizeSymbolic(raw);
 const r=symbolic(method,clean);
 setResult(r,`${method.charAt(0).toUpperCase()+method.slice(1)} the expression:\n${raw}\n\nInterpreted as: ${clean}\nNo variable values are needed. Simplification is symbolic only.\n\nResult:\n${r}`);
};
const substitute = () => {
 const s=expression(), vals={};
 document.querySelectorAll("[data-var]").forEach(el=>{if(el.value.trim()!==""){const n=Number(el.value);if(!Number.isFinite(n))throw Error("Invalid value for "+el.dataset.var);vals[el.dataset.var]=n}});
 if(!Object.keys(vals).length)throw Error("Enter at least one variable value.");
 const r=nerdamer(s).evaluate(vals).toString();
 setResult(r,`Original expression: ${s}\nSubstitutions: ${Object.entries(vals).map(([k,v])=>k+" = "+v).join(", ")}\n\nSubstituted result: ${r}`);
};
const renderNav = () => {
 $("workspaceNav").innerHTML=workspaces.map(g=>`<div class="nav-group"><div class="nav-group-title">${g[0]}</div>${g[1].map(w=>`<button class="nav-item ${current===w[0]?"active":""}" data-workspace="${esc(w[0])}"><span class="nav-icon">${w[1]}</span>${esc(w[0])}</button>`).join("")}</div>`).join("");
 $("mobileWorkspace").innerHTML=workspaces.flatMap(g=>g[1]).map(w=>`<option ${current===w[0]?"selected":""}>${esc(w[0])}</option>`).join("");
};
let render = () => {
 renderNav();$("workspaceTitle").textContent=current;$("workspaceDescription").textContent=descriptions[current];$("workspaceGroup").textContent=groupOf[current];
 const views={
 "Calculator":calculatorView,"Algebra":algebraView,"Equation Solver":equationView,"Inequalities":inequalityView,
 "Percentage":percentageView,"Matrices":matrixView,"Function Graph":graphView,"Geometry":geometryView,
 "Constructions":constructionView,"Coordinate Geometry":coordinateView,"3D Geometry":geometry3DView,
 "Calculus":calculusView,"Differential Equations":diffEqView,"Vectors":vectorView,"Complex Numbers":complexView,
 "Trigonometry":trigView,"Sets":setsView,"Data Handling":dataView,"Statistics":statisticsView,
 "Probability":probabilityView,"Number Theory":numberView,"Sequences & Series":sequenceView,
 "Logarithms":logView,"Permutations & Combinations":combinatoricsView,"Unit Converter":unitView,
 "Formula Library":formulaView,"Calculation Notebook":notebookView
 };
 show(views[current]()); 
};
function calculatorView(){
 return exprPanel("Scientific calculator","")+keypad()+actions([
 ["Evaluate","＝","evaluate",true,"Calculate expression"],["Simplify","✧","simplify"],["Differentiate","∂","differentiate"],["Integrate","∫","integrate"],["Factor","⌁","factor"],["Expand","⤢","expand"]
 ])+section("QUICK TOOLS",actions([["Percentage","％","percentage"],["Scientific notation","10ˣ","sci"],["Insert answer","↶","ans"],["Clear input","⌫","clear"]]));
}
function algebraView(){
 return title("Algebra expression","Type or paste an expression. Variables are typed into the expression, never inserted with variable buttons.")+
 input("mainExpr","e.g. 2x + 2x^2")+
 actions([["Simplify","✧","simplify",true,"Combine like terms; no values needed"],["Substitute","x→","showSubstitute",false,"Ask for values only when selected"]])+
 `<div id="substitutePanel" class="conditional-panel" hidden></div>`+
 section("LINEAR EQUATIONS",title("Solve a linear equation","Enter an equation. Calculator+ detects its variables and offers a separate solve button for each one.")+field("Equation","linearEquation","x + 20 = 180","e.g. x + y - 20 + 2 = 180")+`<div id="linearSolveChoices" class="action-grid"></div>`)+
 section("OTHER ALGEBRA TOOLS",actions([
 ["Expand brackets","⤢","expand",true], ["Factorise","⌁","factor"], ["Collect like terms","☷","collect"],
 ["Differentiate","∂","differentiate"], ["Integrate","∫","integrate"], ["Second derivative","∂²","secondDerivative"],
 ["Check identity","✓","identity"], ["Compare expressions","⇄","compare"], ["Find roots","√","roots"]
 ]));
}
function equationView(){
 return title("Equation solver","Solve one equation or a pair of simultaneous equations.")+field("Equation","equation","2*x+5=17","Use = between both sides")+field("Solve for variable","solveVar","x")+actions([["Solve equation","＝","solveEquation",true],["Rearrange for variable","↗","rearrange"],["Check solution","✓","checkEquation"]])+section("SIMULTANEOUS EQUATIONS",field("First equation","eq1","2*x+y=7")+field("Second equation","eq2","x-y=2")+actions([["Solve system","▦","system",true]]));
}
function inequalityView(){return title("Inequality solver","Enter a one-variable inequality.")+field("Inequality","ineq","2*x+3>7","e.g. 2*x + 3 > 7")+field("Variable","ineqVar","x")+actions([["Solve inequality","≤","solveIneq",true],["Test a value","✓","testIneq"]])+section("INEQUALITY QUICK BUILDER",chips([">","<","≥","≤","≠","^2","+","-"]))}
function percentageView(){return title("Percentage tools","Discounts, percentage change, ratios and interest.")+field("Value / original amount","pA","250","Amount","number")+field("Percentage / new amount","pB","15","Percentage or new value","number")+select("Operation","pMode",[["of","Find percentage of a value"],["change","Percentage change"],["increase","Increase by percentage"],["decrease","Decrease by percentage"],["discount","Discounted price"],["reverse","Find original from percentage"]])+actions([["Calculate percentage","％","percentCalc",true],["Find ratio","⇄","ratio"],["Simple interest","₹","simpleInterest"],["Compound interest","↗","compoundInterest"]])+section("QUICK PERCENTAGES",chips(["1%","5%","10%","12.5%","15%","18%","20%","25%","33.33%","50%"]));}
function matrixView(){return title("Matrix calculator","Enter rows separated by new lines; values separated by commas.")+area("Matrix A","matA","1,2\n3,4","1,2,3 on each row")+area("Matrix B","matB","5,6\n7,8","Second matrix")+actions([["A + B","＋","matAdd",true],["A − B","−","matSub"],["A × B","×","matMul"],["Determinant A","|A|","matDet"],["Inverse A","A⁻¹","matInv"],["Transpose A","Aᵀ","matTrans"],["Rank A","rk","matRank"],["Trace A","tr","matTrace"]]);}
function graphView(){return title("Function graphing","Plot one or more expressions in x.")+field("Function 1","graph1","sin(x)","e.g. x^2 - 4")+field("Function 2 (optional)","graph2","x/2","Optional comparison")+field("X minimum","xmin","-10","",-1)+field("X maximum","xmax","10")+actions([["Plot functions","⌁","plot",true],["Clear graph","×","clearPlot"]])+`<div id="plotArea" style="height:360px;margin-top:15px"></div>`;}
function geometryView(){return title("Geometry calculator","Choose a shape and calculate its measurements.")+select("Shape","shape",[["triangle","Triangle"],["circle","Circle"],["rectangle","Rectangle"],["square","Square"],["trapezoid","Trapezoid"],["parallelogram","Parallelogram"]])+field("Side / radius / base a","gA","5","Length","number")+field("Side / height / base b","gB","4","Length","number")+field("Height / second base","gC","3","Optional","number")+actions([["Calculate area","▱","geoArea",true],["Calculate perimeter","◫","geoPerimeter"],["Calculate missing side","?","geoMissing"]]);}
function constructionView(){return title("Geometric constructions","Numerical construction helper for common geometric objects.") + select("Construction","constructType",[["circle","Circle from centre and radius"],["line","Line through two points"],["triangle","Triangle from three sides"],["perpendicular","Perpendicular distance"],["bisector","Angle bisector"]])+area("Measurements","constructValues","0,0,5","Enter comma-separated coordinates or lengths")+actions([["Build construction","⌖","construct",true],["Show construction steps","☷","constructSteps"]])+`<div id="constructionOutput" class="panel-subtitle"></div>`;}
function coordinateView(){return title("Coordinate geometry","Enter coordinates to calculate geometric properties.")+field("x₁","cx1","1","number","number")+field("y₁","cy1","2","number","number")+field("x₂","cx2","5","number","number")+field("y₂","cy2","6","number","number")+actions([["Distance","↔","coordDistance",true],["Midpoint","⊙","coordMid"],["Slope","m","coordSlope"],["Line equation","＝","coordLine"],["Section midpoint","÷","coordSection"]])+section("CIRCLE",field("Centre (h, k)","circleCentre","0,0")+field("Radius","circleR","5","Radius","number")+actions([["Circle equation","○","circleEquation"]]));}
function geometry3DView(){return title("3D geometry","Surface area and volume calculations.")+select("Solid","solid",[["cube","Cube"],["cuboid","Cuboid"],["sphere","Sphere"],["hemisphere","Hemisphere"],["cylinder","Cylinder"],["cone","Cone"],["prism","Triangular prism"]])+field("Length / radius","sA","5","number","number")+field("Width / height","sB","4","number","number")+field("Height / slant height","sC","3","number","number")+actions([["Volume","◇","solidVolume",true],["Total surface area","▧","solidArea"],["Curved surface area","◯","solidCurved"]]);}
function calculusView(){return exprPanel("Calculus expression","x^3 + 2*x^2 - 5*x")+field("Variable","calcVar","x")+field("Point for evaluation (optional)","calcPoint","2")+actions([["Differentiate","∂","differentiate",true],["Integrate","∫","integrate",true],["Second derivative","∂²","secondDerivative"],["Evaluate at point","＝","calcAt"],["Numerical limit","lim","limit"],["Tangent slope","↗","tangent"]])+section("CALCULUS TOOLS",chips(["diff(","integrate(","sin(x)","cos(x)","e^x","ln(x)","x^n"]));}
function diffEqView(){return title("Differential equations","Tools for common first-order equations. Use y as the dependent variable.") + field("Differential equation","deq","dy/dx = 2*x","e.g. dy/dx = 2*x")+field("Initial condition (optional)","deqIC","y(0)=1")+actions([["Integrate RHS","∫","deqIntegrate",true],["Separate variables helper","⇄","deqSeparate"],["Linear equation helper","dy","deqLinear"]])+`<div class="panel-subtitle">For equations outside the supported patterns, use the Calculus workspace to integrate or differentiate the relevant expressions.</div>`;}
function vectorView(){return title("Vector calculator","Enter vector components separated by commas.")+field("Vector A","vecA","2,3,4","e.g. 2,3,4")+field("Vector B","vecB","1,0,2","e.g. 1,0,2")+actions([["A + B","＋","vecAdd",true],["A − B","−","vecSub"],["Dot product","·","vecDot"],["Cross product","×","vecCross"],["Magnitude A","‖A‖","vecMag"],["Unit vector A","â","vecUnit"],["Angle between","∠","vecAngle"],["Projection A on B","↗","vecProj"]]);}
function complexView(){return title("Complex numbers","Enter complex values such as 3+2i.")+field("Complex number z₁","z1","3+2i")+field("Complex number z₂","z2","1-i")+actions([["z₁ + z₂","＋","complexAdd",true],["z₁ − z₂","−","complexSub"],["z₁ × z₂","×","complexMul"],["z₁ ÷ z₂","÷","complexDiv"],["Modulus z₁","|z|","complexAbs"],["Argument z₁","arg","complexArg"],["Conjugate z₁","z̄","complexConj"],["Polar form","∠","complexPolar"]]);}
function trigView(){return title("Trigonometry","Evaluate trigonometric functions and identities.")+field("Angle / expression","trigExpr","sin(pi/6)","e.g. cos(pi/3)")+select("Angle mode","angleMode",[["rad","Radians"],["deg","Degrees"]])+actions([["Evaluate","＝","trigEval",true],["sin","sin","trigSin"],["cos","cos","trigCos"],["tan","tan","trigTan"],["Inverse sine","sin⁻¹","trigAsin"],["Inverse cosine","cos⁻¹","trigAcos"],["Inverse tangent","tan⁻¹","trigAtan"],["Check identity","✓","trigIdentity"]])+section("INSERT IDENTITIES",chips(["sin(x)^2+cos(x)^2","1+tan(x)^2","sin(2*x)","cos(2*x)","tan(x)"]));}
function setsView(){return title("Set operations","Enter set elements separated by commas.")+field("Set A","setA","1,2,3,4")+field("Set B","setB","3,4,5,6")+actions([["Union A ∪ B","∪","setUnion",true],["Intersection A ∩ B","∩","setInter"],["Difference A − B","−","setDiff"],["Symmetric difference","△","setSym"],["Subset check","⊆","setSubset"],["Cartesian product","×","setCart"]]);}
function dataView(){return title("Data handling","Enter a dataset separated by commas or spaces.")+area("Dataset","dataset","12, 15, 18, 20, 22, 25","Numbers separated by commas")+actions([["Sort ascending","↑","dataSort",true],["Sort descending","↓","dataSortDown"],["Remove duplicates","◇","dataUnique"],["Frequency table","▤","dataFreq"],["Sum and count","Σ","dataSum"],["Split into groups","▦","dataGroups"]]);}
function statisticsView(){return title("Statistics calculator","Analyse a numerical dataset.")+area("Dataset","statsData","12, 15, 18, 20, 22, 25","Comma-separated values")+actions([["Full summary","σ","statsAll",true],["Mean","x̄","statsMean"],["Median","M","statsMedian"],["Mode","Mo","statsMode"],["Variance","σ²","statsVariance"],["Standard deviation","σ","statsStd"],["Quartiles","Q","statsQuart"],["Range","↔","statsRange"]]);}
function probabilityView(){return title("Probability calculator","Basic probability, combinations and event rules.")+field("Favourable outcomes","fav","3","Number","number")+field("Total outcomes","total","8","Number","number")+field("n","probN","10","For nCr / nPr","number")+field("r","probR","3","For nCr / nPr","number")+actions([["Basic probability","◉","probBasic",true],["Complement","1−P","probComp"],["Combination nCr","nCr","nCr"],["Permutation nPr","nPr","nPr"],["Independent events","∩","probIndependent"],["Conditional probability","P(A|B)","probConditional"]]);}
function numberView(){return title("Number theory","Integer properties and divisibility tools.") + field("Integer A","intA","84","Integer","number")+field("Integer B","intB","30","Integer","number")+actions([["HCF / GCD","gcd","gcd",true],["LCM","lcm","lcm"],["Prime factorisation","∏","primeFactors"],["Is prime?","✓","isPrime"],["Modulo A mod B","mod","modulo"],["Divisors","÷","divisors"],["Euclidean algorithm","↻","euclid"]]);}
function sequenceView(){return title("Sequences and series","Arithmetic and geometric sequence calculator.") + select("Sequence type","seqType",[["ap","Arithmetic progression"],["gp","Geometric progression"]])+field("First term a","seqA","3","Number","number")+field("Common difference / ratio","seqD","2","Number","number")+field("Number of terms n","seqN","10","Number","number")+actions([["Find nth term","aₙ","seqNth",true],["Sum of n terms","Σ","seqSum"],["List terms","☷","seqList"],["Find common difference / ratio","↔","seqCommon"]]);}
function logView(){return title("Logarithms","Evaluate logarithms and use change-of-base tools.") + field("Value","logValue","100","Number","number")+field("Base","logBase","10","Number","number")+field("Expression","logExpr","log(100,10)","Optional expression")+actions([["Evaluate log","log","logEval",true],["Natural log","ln","logNatural"],["Common log","log₁₀","logCommon"],["Change of base","⇄","logChange"],["Solve log equation","＝","logSolve"]])+section("LOG RULES",chips(["log(a*b)","log(a/b)","log(a^n)","ln(e^x)"]));}
function combinatoricsView(){return title("Permutations and combinations","Count arrangements, selections and binomial terms.") + field("n","combN","10","Total items","number")+field("r","combR","3","Selected items","number")+actions([["Permutation nPr","nPr","nPr",true],["Combination nCr","nCr","nCr"],["Factorial n!","!","factorial"],["Binomial coefficient","ⁿCᵣ","nCr"],["Binomial term","Tᵣ","binomialTerm"]]);}
function unitView(){return title("Unit converter","Convert common length, mass, time and temperature units.") + field("Value","unitValue","10","Amount","number")+select("Category","unitCategory",[["length","Length"],["mass","Mass"],["time","Time"],["area","Area"],["volume","Volume"],["speed","Speed"],["temperature","Temperature"]])+select("From","unitFrom",[["m","Metre"],["km","Kilometre"],["cm","Centimetre"],["mm","Millimetre"]])+select("To","unitTo",[["cm","Centimetre"],["m","Metre"],["km","Kilometre"],["mm","Millimetre"]])+actions([["Convert units","⇄","unitConvert",true]]);}
function formulaView(){return title("Formula library","Search, browse and insert formulas into your workspace.")+field("Search formulas","formulaSearch","","Search by topic or name")+`<div id="formulaResults"></div>`+actions([["Insert selected formula","＋","formulaInsert",true]]);}
function notebookView(){return title("Calculation notebook","Save useful calculations and notes in this session.")+area("Notebook entry","noteText","","Write a formula, note or working...")+actions([["Save note","▣","noteSave",true],["Clear editor","⌫","noteClear"],["Export notes","↓","noteExport"]])+`<div id="notebookEntries"></div>`;}


function parseList(s){return s.split(/[,;\s]+/).filter(Boolean).map(Number).filter(Number.isFinite)}
function parseVec(id){const a=parseList(get(id));if(!a.length)throw Error("Enter vector components.");return a}
function parseMatrix(id){const rows=get(id).split("\n").filter(x=>x.trim()).map(r=>r.split(",").map(Number));if(!rows.length||rows.some(r=>r.some(n=>!Number.isFinite(n))))throw Error("Enter a valid matrix.");if(rows.some(r=>r.length!==rows[0].length))throw Error("Every matrix row must have the same number of columns.");return rows}
function setMath(v,d){setResult(v,d)}
function run(action){
 const s=()=>expression(), a=()=>number("intA"), b=()=>number("intB");
 if(action.startsWith("solveLinear:")){solveLinearFor(action.split(":")[1]);return;}
 switch(action){
 case "evaluate":{const r=evaluate(s());setMath(fmt(r),`Evaluate:\n${s()}\n\nResult: ${fmt(r)}`);break}
 case "simplify":doSymbolic("simplify",s());break;
 case "expand":doSymbolic("expand",s());break;
 case "factor":doSymbolic("factor",s());break;
 case "collect":{const r=nerdamer("simplify("+s()+")").toString();setMath(r,"Simplified and collected like terms where possible.");break}
 case "simplifyPoly":{const raw=get("polyA")||s(),expr=normalizeSymbolic(raw);const r=nerdamer("simplify("+expr+")").toString();setMath(r,`Combine like terms only.\nInput: ${raw}\n\nTerms with identical variable parts and powers are combined. Different powers stay separate.\nNo variable values are required or substituted.`);break}
 case "polyCalculate":{const left=normalizeSymbolic(get("polyA")),right=normalizeSymbolic(get("polyB")),op=get("polyOperation");if(!left||!right)throw Error("Enter both expressions.");const symbol=op==="add"?"+":op==="subtract"?"-":op==="multiply"?"*":"/";if(op==="divide"&&nerdamer(right).toString()==="0")throw Error("Division by zero is not allowed.");const raw=`(${left})${symbol}(${right})`;const result=nerdamer("simplify("+raw+")").toString();const rule=op==="add"||op==="subtract"?"Only like terms combine; terms with different powers remain separate.":op==="multiply"?"Multiply coefficients and add exponents of matching variables.":"Divide coefficients and subtract exponents of matching variables.";setMath(result,`${get("polyA")} ${symbol} ${get("polyB")}\n\nSimplified result: ${result}\n\nRule: ${rule}`);break}
 case "polySwap":{const a=get("polyA"),b=get("polyB");$("polyA").value=b;$("polyB").value=a;toast("Expressions swapped");break}
 case "substitute":case "applySubstitute":applySubstitution();break;
 case "showSubstitute":renderSubstitutePanel();break;
 case "hideSubstitute":{const p=$("substitutePanel");if(p){p.hidden=true;p.innerHTML="";}break;}
 case "solveLinear":solveLinearFor(action.split(":")[1]);break;
 case "differentiate":{const v=get("calcVar")||"x";const r=nerdamer.diff(s(),v).toString();setMath(r,`Differentiate with respect to ${v}:\n d/d${v} [${s()}]\n\n= ${r}`);break}
 case "integrate":{const v=get("calcVar")||"x";const r=nerdamer.integrate(s(),v).toString();setMath(r,`Integrate with respect to ${v}:\n ∫(${s()}) d${v}\n\n= ${r} + C`);break}
 case "secondDerivative":{const v=get("calcVar")||"x";setMath(nerdamer.diff(nerdamer.diff(s(),v),v).toString(),"Second derivative with respect to "+v);break}
 case "solve":{const r=nerdamer.solve(s(),"x").toString();setMath(r,"Solutions for x.");break}
 case "roots":{const r=nerdamer.solve(s(),"x").toString();setMath(r,"Roots obtained by solving the expression equal to zero.");break}
 case "divide":{const parts=s().split(";");if(parts.length!==2)throw Error("Enter dividend;divisor in the expression field.");const r=nerdamer("("+parts[0]+")/("+parts[1]+")").toString();setMath(r,"Polynomial quotient expression. For exact polynomial division, use a symbolic algebra system.");break}
 case "partial":throw Error("Partial fraction decomposition is not available in this build. Use polynomial factorisation and division.");
 case "remainder":case "factorTheorem":throw Error("Enter a polynomial and divisor in the form (polynomial); (x-a). This helper is not enabled yet.");
 case "compare":{const p=s().split(";");if(p.length!==2)throw Error("Enter two expressions separated by a semicolon.");const d=nerdamer("("+p[0]+")-("+p[1]+")").toString();setMath(d==="0"?"Equivalent expressions":d,`Difference between expressions:\n${d}`);break}
 case "identity":{const p=s().split("=");if(p.length!==2)throw Error("Enter both sides separated by =.");const d=nerdamer("("+p[0]+")-("+p[1]+")").toString();setMath(d==="0"?"Identity verified":`Difference: ${d}`,`Left side minus right side = ${d}`);break}
 case "solveEquation":{const eq=get("equation"),v=get("solveVar")||"x";if(!eq.includes("="))throw Error("Use an equals sign.");const p=eq.split("=");const r=nerdamer.solve(p[0]+"-("+p[1]+")",v).toString();setMath(r,`Rearranged equation:\n${p[0]} - (${p[1]}) = 0\n\nSolutions for ${v}: ${r}`);break}
 case "rearrange":{const eq=get("equation"),v=get("solveVar")||"x";const p=eq.split("=");if(p.length!==2)throw Error("Enter an equation with =.");setMath(nerdamer.solve(p[0]+"-("+p[1]+")",v).toString(),"Rearranged for "+v);break}
 case "checkEquation":{const eq=get("equation"),v=get("solveVar")||"x";const p=eq.split("=");const sols=nerdamer.solve(p[0]+"-("+p[1]+")",v).toString();setMath(sols,"Solutions to check: "+sols);break}
 case "system":{const e1=get("eq1"),e2=get("eq2");const r=nerdamer.solveEquations([e1,e2]);setMath(JSON.stringify(r),"Simultaneous equation solution.");break}
 case "solveIneq":{const q=get("ineq");const m=q.match(/^(.+?)(>=|<=|>|<)(.+)$/);if(!m)throw Error("Use x and an inequality sign, e.g. 2*x+3>7.");const l=nerdamer(m[1]+"-("+m[3]+")").toString();const r=nerdamer.solve(l,get("ineqVar")||"x").toString();setMath(r+`  (${m[2]} ${m[2]===">"||m[2]==="<"?"inequality direction depends on the expression":"inclusive boundary"})`,"Symbolic boundary candidates: "+r+"\nCheck sign intervals to determine the exact solution set.");break}
 case "testIneq":{const q=get("ineq");const m=q.match(/^(.+?)(>=|<=|>|<)(.+)$/);if(!m)throw Error("Enter a valid inequality.");const v=Number(prompt("Value to test for "+(get("ineqVar")||"x")));if(!Number.isFinite(v))throw Error("Invalid test value.");const x=get("ineqVar")||"x";const L=evaluate(m[1].replaceAll(x,"("+v+")")),R=evaluate(m[3].replaceAll(x,"("+v+")"));setMath(String(m[2]===">"?L>R:m[2]==="<"?L<R:m[2]===">="?L>=R:L<=R),`At ${x}=${v}: left=${L}, right=${R}`);break}
 case "percentCalc":{const x=number("pA"),y=number("pB"),m=get("pMode");let r=m==="of"?x*y/100:m==="change"?(y-x)/x*100:m==="increase"?x*(1+y/100):m==="decrease"||m==="discount"?x*(1-y/100):y/(x/100);setMath(r,`Operation: ${m}\nFirst value: ${x}\nSecond value: ${y}`);break}
 case "ratio":{const x=number("pA"),y=number("pB"),g=math.gcd(x,y);setMath(`${x/g} : ${y/g}`,"Simplified ratio.");break}
 case "simpleInterest":{const p=number("pA"),r=number("pB"),t=Number(prompt("Time in years")||1);setMath(p*r*t/100,`Simple interest = PRT/100\n${p} × ${r} × ${t} / 100`);break}
 case "compoundInterest":{const p=number("pA"),r=number("pB"),t=Number(prompt("Time in years")||1);setMath(p*Math.pow(1+r/100,t),`Amount = P(1+r/100)^t\nPrincipal ${p}, rate ${r}%, time ${t}`);break}
 case "matAdd":case "matSub":case "matMul":{const A=parseMatrix("matA"),B=parseMatrix("matB");const r=action==="matAdd"?math.add(A,B):action==="matSub"?math.subtract(A,B):math.multiply(A,B);setMath(math.format(r),action+" result");break}
 case "matDet":case "matInv":case "matTrans":case "matRank":case "matTrace":{const A=parseMatrix("matA");const r=action==="matDet"?math.det(A):action==="matInv"?math.inv(A):action==="matTrans"?math.transpose(A):action==="matRank"?math.rank(A):math.trace(A);setMath(math.format(r),action+" of matrix A");break}
 case "plot":{if(!window.Plotly)throw Error("Graph library did not load.");const xs=math.range(Number(get("xmin")||-10),Number(get("xmax")||10),.1).toArray();const exprs=[get("graph1"),get("graph2")].filter(Boolean);if(!exprs.length)throw Error("Enter a function.");const traces=exprs.map(ex=>({x:xs,y:xs.map(x=>{try{return evaluate(ex.replaceAll("x","("+x+")"))}catch{return null}}),mode:"lines",name:ex}));Plotly.newPlot("plotArea",traces,{paper_bgcolor:"transparent",plot_bgcolor:"transparent",font:{color:"#b8c5dc"},margin:{t:15,l:40,r:15,b:35},xaxis:{gridcolor:"#34415a"},yaxis:{gridcolor:"#34415a"}},{responsive:true});setMath("Graph plotted",exprs.join("\n"));break}
 case "clearPlot":if(window.Plotly)Plotly.purge("plotArea");break;
 case "geoArea":{const x=number("gA"),y=number("gB"),z=Number(get("gC")||0),sh=get("shape");const r=sh==="circle"?Math.PI*x*x:sh==="square"?x*x:sh==="rectangle"?x*y:sh==="triangle"?.5*x*y:sh==="trapezoid"?.5*(x+y)*z:x*y;setMath(r,"Area of "+sh);break}
 case "geoPerimeter":{const x=number("gA"),y=number("gB"),z=Number(get("gC")||0),sh=get("shape");const r=sh==="circle"?2*Math.PI*x:sh==="square"?4*x:sh==="rectangle"?2*(x+y):sh==="triangle"?x+y+z:sh==="trapezoid"?x+y+2*z:2*(x+y);setMath(r,"Perimeter (for trapezoid, z is assumed to be each equal side).");break}
 case "geoMissing":{const x=number("gA"),y=number("gB");setMath(Math.sqrt(x*x+y*y),"Pythagorean missing side; assumes a right triangle.");break}
 case "construct":case "constructSteps":{const vals=parseList(get("constructValues"));const typ=get("constructType");const info=typ==="circle"?"Mark the centre, set the compass to the radius, and draw the circle.":typ==="line"?"Plot both points and draw the straight line through them.":typ==="triangle"?"Check triangle inequality, draw the base, then use arcs from both endpoints.":typ==="perpendicular"?"Construct a perpendicular by marking equal distances on the line and drawing intersecting arcs.":"Construct equal arcs from both arms and join the vertex to their intersection.";if(typ==="triangle"&&vals.length>=3&&(vals[0]+vals[1]<=vals[2]||vals[0]+vals[2]<=vals[1]||vals[1]+vals[2]<=vals[0]))throw Error("These side lengths cannot form a triangle.");$("constructionOutput").textContent=info+"\nMeasurements: "+vals.join(", ");setMath(typ,"Construction guide generated.");break}
 case "coordDistance":case "coordMid":case "coordSlope":case "coordLine":case "coordSection":{const x1=number("cx1"),y1=number("cy1"),x2=number("cx2"),y2=number("cy2"),dx=x2-x1,dy=y2-y1;const r=action==="coordDistance"?Math.hypot(dx,dy):action==="coordMid"?`(${(x1+x2)/2}, ${(y1+y2)/2})`:action==="coordSlope"?dx===0?"Undefined":dy/dx:action==="coordLine"?dx===0?`x = ${x1}`:`y - ${y1} = ${(dy/dx)}(x - ${x1})`:`(${(x1+x2)/2}, ${(y1+y2)/2})`;setMath(r,"Using points ("+x1+","+y1+") and ("+x2+","+y2+").");break}
 case "circleEquation":{const [h,k]=parseList(get("circleCentre")),r=number("circleR");setMath(`(x - ${h||0})² + (y - ${k||0})² = ${r*r}`,"Standard circle equation.");break}
 case "solidVolume":case "solidArea":case "solidCurved":{const x=number("sA"),y=Number(get("sB")||0),z=Number(get("sC")||0),sh=get("solid");let v;if(sh==="cube")v=action==="solidVolume"?x**3:6*x*x;else if(sh==="cuboid")v=action==="solidVolume"?x*y*z:2*(x*y+y*z+x*z);else if(sh==="sphere")v=action==="solidVolume"?4/3*Math.PI*x**3:4*Math.PI*x*x;else if(sh==="hemisphere")v=action==="solidVolume"?2/3*Math.PI*x**3:action==="solidCurved"?2*Math.PI*x*x:3*Math.PI*x*x;else if(sh==="cylinder")v=action==="solidVolume"?Math.PI*x*x*y:action==="solidCurved"?2*Math.PI*x*y:2*Math.PI*x*(x+y);else if(sh==="cone")v=action==="solidVolume"?Math.PI*x*x*y/3:action==="solidCurved"?Math.PI*x*z:Math.PI*x*(x+z);else v=action==="solidVolume"?.5*x*y*z:2*(.5*x*y)+x*z+y*z;setMath(v,action+" of "+sh);break}
 case "calcAt":{const v=get("calcVar")||"x",p=Number(get("calcPoint"));setMath(nerdamer(s()).evaluate({[v]:p}).toString(),`Substitute ${v} = ${p}`);break}
 case "limit":{const v=get("calcVar")||"x",p=Number(get("calcPoint"));const f=nerdamer(s());const r=f.evaluate({[v]:p}).toString();setMath(r,"Direct substitution estimate for the limit. This is not a full one-sided limit analysis.");break}
 case "tangent":{const v=get("calcVar")||"x",p=Number(get("calcPoint"));const d=nerdamer.diff(s(),v).evaluate({[v]:p}).toString();setMath(d,`Slope of tangent at ${v}=${p}`);break}
 case "deqIntegrate":{let q=get("deq").replace(/^dy\/dx\s*=\s*/,"");let r=nerdamer.integrate(q,"x").toString()+" + C";const ic=get("deqIC");setMath("y = "+r,"Integrated right-hand side with respect to x.\nInitial condition: "+(ic||"not supplied"));break}
 case "deqSeparate":setMath("Separate y terms and x terms, then integrate both sides.","This is a method guide, not an automatic solver.");break;
 case "deqLinear":setMath("For dy/dx + P(x)y = Q(x), use integrating factor IF = e^(∫P(x)dx).","Linear first-order differential equation method.");break;
 case "vecAdd":case "vecSub":case "vecDot":case "vecCross":case "vecMag":case "vecUnit":case "vecAngle":case "vecProj":{const A=parseVec("vecA"),B=parseVec("vecB");let r;if(action==="vecAdd"||action==="vecSub"){if(A.length!==B.length)throw Error("Vector dimensions must match.");r=A.map((v,i)=>action==="vecAdd"?v+B[i]:v-B[i])}else if(action==="vecDot")r=math.dot(A,B);else if(action==="vecCross")r=math.cross(A,B);else if(action==="vecMag")r=math.norm(A);else if(action==="vecUnit")r=math.divide(A,math.norm(A));else if(action==="vecAngle")r=math.acos(math.dot(A,B)/(math.norm(A)*math.norm(B)))*180/Math.PI;else r=math.multiply(math.dot(A,B)/math.dot(B,B),B);setMath(fmt(r),action+" of vectors.");break}
 case "complexAdd":case "complexSub":case "complexMul":case "complexDiv":case "complexAbs":case "complexArg":case "complexConj":case "complexPolar":{const z=math.complex(get("z1")),w=math.complex(get("z2"));let r=action==="complexAdd"?math.add(z,w):action==="complexSub"?math.subtract(z,w):action==="complexMul"?math.multiply(z,w):action==="complexDiv"?math.divide(z,w):action==="complexAbs"?math.abs(z):action==="complexArg"?math.arg(z):action==="complexConj"?math.conj(z):`${math.abs(z)} ∠ ${math.arg(z)*180/Math.PI}°`;setMath(fmt(r),action+" for complex number.");break}
 case "trigEval":case "trigSin":case "trigCos":case "trigTan":case "trigAsin":case "trigAcos":case "trigAtan":{let q=get("trigExpr");if(action!=="trigEval")q=action.replace("trig","").toLowerCase()+"("+q+")";if(get("angleMode")==="deg")q=q.replace(/\b(sin|cos|tan)\(([^()]*)\)/g,(_,fn,arg)=>`${fn}(${arg} deg)`);setMath(evaluate(q),"Trigonometric evaluation.");break}
 case "trigIdentity":{const p=get("trigExpr").split("=");if(p.length!==2)throw Error("Enter both sides separated by =.");const d=nerdamer("("+p[0]+")-("+p[1]+")").toString();setMath(d==="0"?"Identity verified":"Difference: "+d,"Symbolic identity check.");break}
 case "setUnion":case "setInter":case "setDiff":case "setSym":case "setSubset":case "setCart":{const A=[...new Set(get("setA").split(",").map(x=>x.trim()).filter(Boolean))],B=[...new Set(get("setB").split(",").map(x=>x.trim()).filter(Boolean))];let r=action==="setUnion"?[...new Set([...A,...B])]:action==="setInter"?A.filter(x=>B.includes(x)):action==="setDiff"?A.filter(x=>!B.includes(x)):action==="setSym"?[...A.filter(x=>!B.includes(x)),...B.filter(x=>!A.includes(x))]:action==="setSubset"?String(A.every(x=>B.includes(x))):A.flatMap(x=>B.map(y=>`(${x}, ${y})`));setMath(JSON.stringify(r),"Set operation result.");break}
 case "dataSort":case "dataSortDown":case "dataUnique":case "dataFreq":case "dataSum":case "dataGroups":{let d=parseList(get("dataset"));if(action==="dataSort")d.sort((x,y)=>x-y);if(action==="dataSortDown")d.sort((x,y)=>y-x);if(action==="dataUnique")d=[...new Set(d)];if(action==="dataSum")setMath(math.sum(d),`Count: ${d.length}\nSum: ${math.sum(d)}`);else if(action==="dataFreq"){const f={};d.forEach(x=>f[x]=(f[x]||0)+1);setMath(JSON.stringify(f,null,2),"Frequency table.");}else if(action==="dataGroups"){const groups={};d.forEach(x=>{const k=Math.floor(x/10)*10+"–"+(Math.floor(x/10)*10+9);groups[k]=(groups[k]||0)+1});setMath(JSON.stringify(groups,null,2),"Grouped frequency distribution using intervals of 10.");}else setMath(d.join(", "),action);break}
 case "statsAll":case "statsMean":case "statsMedian":case "statsMode":case "statsVariance":case "statsStd":case "statsQuart":case "statsRange":{const d=parseList(get("statsData"));if(!d.length)throw Error("Enter data values.");const sorted=[...d].sort((x,y)=>x-y),mean=math.mean(d),med=math.median(d),freq={};d.forEach(x=>freq[x]=(freq[x]||0)+1);const max=Math.max(...Object.values(freq)),modes=Object.keys(freq).filter(k=>freq[k]===max);const q=math.quantileSeq(sorted,[.25,.5,.75]);const r=action==="statsMean"?mean:action==="statsMedian"?med:action==="statsMode"?modes.join(", "):action==="statsVariance"?math.variance(d):action==="statsStd"?math.std(d):action==="statsQuart"?q:action==="statsRange"?sorted.at(-1)-sorted[0]:`Count: ${d.length}\nMean: ${mean}\nMedian: ${med}\nMode: ${modes.join(", ")}\nVariance: ${math.variance(d)}\nStandard deviation: ${math.std(d)}\nQuartiles: ${q}\nRange: ${sorted.at(-1)-sorted[0]}`;setMath(fmt(r),"Statistical analysis.");break}
 case "probBasic":{const f=number("fav"),t=number("total");if(t===0)throw Error("Total outcomes cannot be zero.");setMath(f/t,`Probability = favourable / total = ${f}/${t}`);break}
 case "probComp":{const p=number("fav")/number("total");setMath(1-p,"Complementary probability = 1 − P(A).");break}
 case "nCr":case "nPr":{const n=number("combN")||number("probN"),r=number("combR")||number("probR");if(r>n||n<0||r<0||!Number.isInteger(n)||!Number.isInteger(r))throw Error("Require integers with 0 ≤ r ≤ n.");const f=x=>{let z=1;for(let i=2;i<=x;i++)z*=i;return z};setMath(action==="nCr"?f(n)/(f(r)*f(n-r)):f(n)/f(n-r),action);break}
 case "factorial":{const n=number("combN");if(!Number.isInteger(n)||n<0||n>170)throw Error("Use an integer from 0 to 170.");let r=1;for(let i=2;i<=n;i++)r*=i;setMath(r,n+" factorial");break}
 case "probIndependent":{const p=number("fav")/number("total"),q=Number(prompt("Enter probability of event B"));if(!Number.isFinite(q))throw Error("Invalid probability.");setMath(p*q,"For independent events P(A∩B)=P(A)P(B).");break}
 case "probConditional":{const a=number("fav"),b=number("total");if(b===0)throw Error("P(B) cannot be zero.");setMath(a/b,"Enter P(A∩B) as the first value and P(B) as the second.");break}
 case "gcd":setMath(math.gcd(a(),b()),"Greatest common divisor.");break;
 case "lcm":setMath(math.lcm(a(),b()),"Least common multiple.");break;
 case "isPrime":{const n=a();let p=n>=2;for(let i=2;i<=Math.sqrt(n);i++)if(n%i===0)p=false;setMath(p?"Prime":"Not prime","Prime check.");break}
 case "primeFactors":{let n=Math.abs(a()),f=[];for(let i=2;i<=n/i;i++)while(n%i===0){f.push(i);n/=i}if(n>1)f.push(n);setMath(f.join(" × ")||String(n),"Prime factorisation.");break}
 case "modulo":setMath(a()%b(),"Remainder after division.");break;
 case "divisors":{const n=Math.abs(a()),d=[];for(let i=1;i<=n;i++)if(n%i===0)d.push(i);setMath(d.join(", "),"Positive divisors.");break}
 case "euclid":{let x=Math.abs(a()),y=Math.abs(b()),steps=[];while(y){steps.push(`${x} = ${Math.floor(x/y)} × ${y} + ${x%y}`);[x,y]=[y,x%y]}setMath(x,steps.join("\n"));break}
 case "seqNth":case "seqSum":case "seqList":{const a=number("seqA"),d=number("seqD"),n=number("seqN"),gp=get("seqType")==="gp";if(n<1||!Number.isInteger(n))throw Error("n must be a positive integer.");const nth=gp?a*d**(n-1):a+(n-1)*d;const sum=gp?(d===1?a*n:a*(d**n-1)/(d-1)):n/2*(2*a+(n-1)*d);const r=action==="seqNth"?nth:action==="seqSum"?sum:Array.from({length:Math.min(n,300)},(_,i)=>gp?a*d**i:a+i*d).join(", ");setMath(r,`Sequence: ${gp?"GP":"AP"}\nFirst term: ${a}\nCommon ${gp?"ratio":"difference"}: ${d}\nTerms: ${n}`);break}
 case "seqCommon":{const a=number("seqA"),d=number("seqD");setMath(d,"The entered common difference / ratio.");break}
 case "logEval":setMath(Math.log(number("logValue"))/Math.log(number("logBase")),"Change of base formula.");break;
 case "logNatural":setMath(Math.log(number("logValue")),"Natural logarithm.");break;
 case "logCommon":setMath(Math.log10(number("logValue")),"Common logarithm.");break;
 case "logChange":setMath(Math.log(number("logValue"))/Math.log(number("logBase")),"log_b(a) = ln(a)/ln(b).");break;
 case "logSolve":setMath(nerd(s()),"Symbolic simplification of entered logarithmic expression.");break;
 case "binomialTerm":{const n=number("combN"),r=number("combR");const f=x=>{let z=1;for(let i=2;i<=x;i++)z*=i;return z};setMath(f(n)/(f(r)*f(n-r)),`Binomial coefficient nCr for n=${n}, r=${r}.`);break}
 case "unitConvert":{const val=number("unitValue"),from=get("unitFrom"),to=get("unitTo"),cat=get("unitCategory");if(cat==="temperature"){const c=from==="C"?val:from==="F"?(val-32)*5/9:val-273.15;const out=to==="C"?c:to==="F"?c*9/5+32:c+273.15;setMath(out,`Temperature: ${from} to ${to}`);break}const factors={length:{m:1,km:1000,cm:.01,mm:.001,mi:1609.344,ft:.3048},mass:{kg:1,g:.001,mg:.000001,lb:.453592},time:{s:1,min:60,h:3600,day:86400},area:{m2:1,km2:1e6,cm2:.0001},volume:{L:1,mL:.001,m3:1000},speed:{mps:1,kph:1/3.6,mph:.44704}};const f=factors[cat];if(!f||!f[from]||!f[to])throw Error("Choose units belonging to the same category. Available unit options may be limited.");setMath(val*f[from]/f[to],`${val} ${from} = ${val*f[from]/f[to]} ${to}`);break}
 case "formulaInsert":{const chosen=document.querySelector("[data-formula-selected]");if(!chosen)throw Error("Select a formula first.");insertText(chosen.dataset.formulaSelected);toast("Formula inserted");break}
 case "noteSave":{const t=get("noteText");if(!t)throw Error("Write something first.");notebook.unshift({text:t,time:new Date().toLocaleString()});renderNotebook();toast("Saved to notebook");break}
 case "noteClear":$("noteText").value="";break;
 case "noteExport":{const blob=new Blob([notebook.map(n=>n.time+"\n"+n.text).join("\n\n---\n\n")],{type:"text/plain"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="Calculator-Plus-Notebook.txt";a.click();URL.revokeObjectURL(url);break}
 case "percentage":current="Percentage";render();break;
 case "sci":insertText("10^(");break;
 case "ans":insertText(lastResult);break;
 case "clear":{const e=lastInput||$("mainExpr");if(e)e.value="";break}
 default:throw Error("This operation is not available.");
 }
}
function renderNotebook(){const el=$("notebookEntries");if(el)el.innerHTML=notebook.map(n=>`<div class="history-item" style="max-width:none;margin-top:8px"><small>${esc(n.time)}</small><b>${esc(n.text)}</b></div>`).join("")||'<p class="muted">No saved notes yet.</p>'}
function renderFormulas(){
 const q=(get("formulaSearch")||"").toLowerCase(),el=$("formulaResults");if(!el)return;
 const matches=formulas.filter(f=>f.join(" ").toLowerCase().includes(q));
 el.innerHTML=matches.map((f,i)=>`<button class="history-item" style="max-width:none;width:100%;margin-top:7px" data-formula="${esc(f[1])}"><small>${esc(f[2])}</small><b>${esc(f[0])}</b><span class="muted">${esc(f[1])}</span></button>`).join("")||'<p class="muted">No matching formulas.</p>';
}
function insertText(text){
 const el=(lastInput&&document.contains(lastInput))?lastInput:$("mainExpr");if(!el)return;
 const start=el.selectionStart??el.value.length,end=el.selectionEnd??el.value.length;
 el.value=el.value.slice(0,start)+text+el.value.slice(end);el.focus();
 const p=start+text.length;try{el.setSelectionRange(p,p)}catch{}
}
function handleKey(k){
 const el=(lastInput&&document.contains(lastInput))?lastInput:$("mainExpr");if(!el)return;
 if(k==="AC"){el.value="";el.focus();return}
 if(k==="⌫"){const a=el.selectionStart??el.value.length,b=el.selectionEnd??el.value.length;if(a===b&&a>0)el.value=el.value.slice(0,a-1)+el.value.slice(b);else el.value=el.value.slice(0,a)+el.value.slice(b);el.focus();return}
 if(k==="="){try{run("evaluate")}catch(e){fail(e)}return}
 insertText(k==="÷"?"/":k==="×"?"*":k==="−"?"-":k==="Ans"?(lastResult||""):k);
}
document.addEventListener("click",e=>{
 const nav=e.target.closest("[data-workspace]");if(nav){current=nav.dataset.workspace;render();return}
 const act=e.target.closest("[data-action]");if(act){try{run(act.dataset.action)}catch(err){fail(err)}return}
 const key=e.target.closest("[data-key]");if(key){handleKey(key.dataset.key);return}
 const ins=e.target.closest("[data-insert]");if(ins){insertText(ins.dataset.insert);return}
 const hist=e.target.closest("[data-history]");if(hist){const h=history[Number(hist.dataset.history)];if(h){setResult(h.result,h.details,"Loaded from history")}return}
 const formula=e.target.closest("[data-formula]");if(formula){document.querySelectorAll("[data-formula-selected]").forEach(x=>x.removeAttribute("data-formula-selected"));formula.setAttribute("data-formula-selected","");formula.dataset.formulaSelected=formula.dataset.formula;toast("Formula selected");return}
});
$("mobileWorkspace").addEventListener("change",e=>{current=e.target.value;render()});
$("clearWorkspace").addEventListener("click",()=>{document.querySelectorAll("#workPanel input,#workPanel textarea").forEach(x=>x.value="");$("resultDisplay").innerHTML='<span class="result-placeholder">Your result will appear here.</span>';$("resultMeta").textContent="Workspace cleared";$("stepsDisplay").textContent="";});
$("saveResult").addEventListener("click",()=>{if(!lastResult){toast("There is no result to save");return}notebook.unshift({text:`${current}: ${lastResult}`,time:new Date().toLocaleString()});toast("Result saved to notebook")});
$("copyResult").addEventListener("click",()=>{if(lastResult)navigator.clipboard?.writeText(lastResult).then(()=>toast("Result copied")).catch(()=>toast("Copy unavailable"))});
$("copySteps").addEventListener("click",()=>{const t=lastResult+"\n\n"+$("stepsDisplay").textContent;navigator.clipboard?.writeText(t).then(()=>toast("Copied")).catch(()=>toast("Copy unavailable"))});
$("sendToInput").addEventListener("click",()=>{current="Calculator";render();insertText(lastResult);});
$("clearHistory").addEventListener("click",()=>{history=[];renderHistory();toast("History cleared")});
$("historyBtn").addEventListener("click",()=>{$("historyList").scrollIntoView({behavior:"smooth",block:"center"})});
$("themeBtn").addEventListener("click",()=>document.body.classList.toggle("light-mode"));
$("workPanel").addEventListener("focusin",e=>{if(e.target.matches("input,textarea"))lastInput=e.target});
$("workPanel").addEventListener("input",e=>{if(e.target.id==="formulaSearch")renderFormulas();if(e.target.id==="linearEquation")renderLinearChoices()});
$("workPanel").addEventListener("change",e=>{if(e.target.matches("[data-var]"))variables[e.target.dataset.var]=e.target.value});
const originalRender=render;
render=function(){originalRender();if(current==="Formula Library")renderFormulas();if(current==="Calculation Notebook")renderNotebook()};
render();
})();
