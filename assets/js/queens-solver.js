/* Queens solver on /puzzles/queens-puzzle-solver/. Needs queens-engine.js (window.QueensEngine).
   Paint the colored regions of any board from 5x5 to 11x11, or type them as rows of letters. The exhaustive solver
   counts answers (stopping at two), and the same human style logic as the Queens page's Hint button explains a
   unique answer step by step. */
(function () {
  "use strict";
  var root = document.getElementById("qs");
  if (!root || !window.QueensEngine) return;
  var Q = window.QueensEngine;
  var LETTERS = "ABCDEFGHIJK";
  var EXAMPLE = "AADDDDDH/AAADGDDF/AAGGGGDF/AGGGFFFF/AEGGFBBF/CEGBBBBF/CEGBBBFF/EEEBBBBB";
  var CROWN = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 20 1 5l8 6 7-10 7 10 8-6-2 15Z" fill="currentColor"/></svg>';
  var boardEl = root.querySelector(".qn-board"), paletteEl = root.querySelector(".qs-palette"), text = root.querySelector("[name=regions]");
  var msg = root.querySelector(".qs-msg"), stepsEl = root.querySelector(".qs-steps"), sizeBtns = root.querySelectorAll("[data-size]");
  var n = 8, regions = [], color = 0, result = null, at = -1, painting = false;

  function letter(g) { return LETTERS[g]; }
  function cellName(c) { return "row " + (Math.floor(c / n) + 1) + ", column " + (c % n + 1); }

  function fromText(t) {
    var rows = String(t).toUpperCase().split(/[\s\/,;|]+/).filter(Boolean);
    if (rows.length < 5 || rows.length > 11) return { error: "Type 5 to 11 rows of letters, one row per line." };
    var size = rows.length, out = [];
    for (var r = 0; r < size; r++) {
      if (rows[r].length !== size) return { error: "Row " + (r + 1) + " has " + rows[r].length + " letters. A " + size + " by " + size + " board needs " + size + " in every row." };
      for (var k = 0; k < size; k++) {
        var g = LETTERS.indexOf(rows[r][k]);
        if (g < 0 || g >= size) return { error: "Use the letters A to " + LETTERS[size - 1] + " for a " + size + " by " + size + " board. Row " + (r + 1) + " has " + rows[r][k] + "." };
        out.push(g);
      }
    }
    return { n: size, regions: out };
  }
  function toText() {
    var rows = [];
    for (var r = 0; r < n; r++) rows.push(regions.slice(r * n, r * n + n).map(function (g) { return g < 0 ? "." : letter(g); }).join(""));
    return rows.join("\n");
  }

  function setBoard(size, regs) {
    n = size;
    regions = regs || new Array(n * n).fill(-1);
    color = 0;
    sizeBtns.forEach(function (b) { b.setAttribute("aria-pressed", Number(b.getAttribute("data-size")) === n ? "true" : "false"); });
    clearResult();
    drawPalette();
    draw();
    text.value = toText();
  }

  function clearResult() { result = null; at = -1; stepsEl.innerHTML = ""; msg.textContent = ""; root.classList.remove("is-solved"); }

  function drawPalette() {
    var h = "";
    for (var g = 0; g < n; g++) {
      h += '<button type="button" class="qs-swatch r' + g + '" data-color="' + g + '" aria-pressed="' + (g === color) + '" aria-label="Paint region ' + letter(g) + '">' + letter(g) + "</button>";
    }
    paletteEl.innerHTML = h;
  }

  /* The board as it stands after `upto` steps of the explanation, with step `upto` highlighted. */
  function draw() {
    boardEl.style.setProperty("--n", n);
    var crown = {}, out = {}, step = null;
    if (result && result.answer) {
      if (at >= result.steps.length) result.answer.forEach(function (c) { crown[c] = true; });
      else {
        var s = new Q.State(result.p);
        for (var i = 0; i < at; i++) s.apply(result.steps[i]);
        s.crown.forEach(function (v, c) { if (v) crown[c] = true; });
        s.open.forEach(function (v, c) { if (!v && !crown[c]) out[c] = true; });
        step = at >= 0 ? result.steps[at] : null;
      }
    }
    var diff = result && result.other ? result.other : null;
    var h = "";
    for (var c = 0; c < n * n; c++) {
      var g = regions[c], r = Math.floor(c / n), k = c % n;
      var cls = "qn-cell" + (g >= 0 ? " r" + g : " qs-empty");
      if (k < n - 1 && regions[c + 1] !== g) cls += " eR";
      if (r < n - 1 && regions[c + n] !== g) cls += " eB";
      if (step && step.focus.indexOf(c) >= 0) cls += " focus";
      if (step && step.crown === c) cls += " will-q";
      if (step && step.clear.indexOf(c) >= 0) cls += " will-x";
      if (diff && diff.indexOf(c) >= 0) cls += " qs-diff";
      var mark = crown[c] ? CROWN : out[c] || (step && step.clear.indexOf(c) >= 0) ? '<span class="qn-x">&times;</span>' : step && step.crown === c ? CROWN : "";
      h += '<button type="button" class="' + cls + '" data-c="' + c + '" aria-label="Row ' + (r + 1) + ", column " + (k + 1) + (g >= 0 ? ", region " + letter(g) : ", not painted") +
        (crown[c] ? ", queen" : "") + '"><span class="qn-l" aria-hidden="true">' + (g >= 0 ? letter(g) : "") + "</span>" + mark + "</button>";
    }
    boardEl.innerHTML = h;
  }

  function paint(c) {
    if (regions[c] === color) return;
    regions[c] = color;
    clearResult();
    draw();
    text.value = toText();
  }

  function connected(g) {
    var cells = [];
    regions.forEach(function (x, c) { if (x === g) cells.push(c); });
    if (!cells.length) return true;
    var seen = {}, stack = [cells[0]], count = 0;
    seen[cells[0]] = true;
    while (stack.length) {
      var c = stack.pop(), r = Math.floor(c / n), k = c % n;
      count++;
      [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]].forEach(function (p) {
        if (p[0] < 0 || p[1] < 0 || p[0] >= n || p[1] >= n) return;
        var x = p[0] * n + p[1];
        if (!seen[x] && regions[x] === g) { seen[x] = true; stack.push(x); }
      });
    }
    return count === cells.length;
  }

  var NAMES = { lastCell: "Last cell", regionInLine: "Region in one line", lineInRegion: "Line in one region", noRoom: "No room",
    regionsFillLines: "Regions fill lines", linesFillRegions: "Lines fill regions", deadEnd: "Dead end" };

  function groupName(kind, cells) {
    var c = cells[0];
    if (kind === "region") return "region " + letter(regions[c]);
    if (kind === "row") return "row " + (Math.floor(c / n) + 1);
    return "column " + (c % n + 1);
  }
  function join(a) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]; }
  function names(gs) { return join(gs.map(letter)); }
  function nums(ls) { return join(ls.map(function (v) { return String(v + 1); })); }

  function explain(st) {
    var g = groupName(st.group, st.focus);
    switch (st.technique) {
      case "lastCell": return "Only one cell of " + g + " can still hold a queen, so the queen goes on " + cellName(st.crown) + ".";
      case "regionInLine": return "Every open cell of region " + letter(regions[st.focus[0]]) + " is in one " + st.group +
        ". That " + st.group + " belongs to region " + letter(regions[st.focus[0]]) + ", so the other cells in it can't hold a queen.";
      case "lineInRegion": return "All the open cells of " + g + " are in region " + letter(regions[st.clear[0]]) +
        ". Its queen is that region's queen, so the rest of region " + letter(regions[st.clear[0]]) + " is out.";
      case "noRoom": return "A queen on any crossed cell would rule out every open cell of " + g + ", which still needs a queen. So those cells are out.";
      case "regionsFillLines": return "Regions " + names(st.regions) + " fit inside " + st.group + "s " + nums(st.lines) +
        ". Those " + st.count + " " + st.group + "s hold the queens of those regions, so no other region can use them.";
      case "linesFillRegions": return st.group.charAt(0).toUpperCase() + st.group.slice(1) + "s " + nums(st.lines) + " only have open cells in regions " +
        names(st.regions) + ". Their queens are the queens of those regions, so the rest of those regions is out.";
      case "deadEnd": return "Imagine a queen on " + cellName(st.clear[0]) + ". Follow the forced moves and " + g + " ends up with no room at all. So that cell is out.";
    }
    return "";
  }

  function solve() {
    clearResult();
    var missing = regions.filter(function (g) { return g < 0; }).length;
    if (missing) { msg.textContent = missing + (missing === 1 ? " cell isn't" : " cells aren't") + " painted yet. Every cell needs a region."; return; }
    var used = [];
    for (var g = 0; g < n; g++) if (regions.indexOf(g) < 0) used.push(letter(g));
    if (used.length) { msg.textContent = "Region " + join(used) + (used.length === 1 ? " has" : " have") + " no cells. A " + n + " by " + n + " board needs " + n + " regions."; return; }
    var split = [];
    for (g = 0; g < n; g++) if (!connected(g)) split.push(letter(g));
    var sols = Q.solve(n, regions.slice(), 2);
    var warn = split.length ? " Region " + join(split) + " is in more than one piece, which is unusual, but I solved it as painted." : "";
    if (!sols.length) {
      result = { none: true };
      msg.textContent = "There's no way to place " + n + " queens on this board. Check the colors against your puzzle." + warn;
      draw();
      return;
    }
    var answer = sols[0].map(function (k, r) { return r * n + k; });
    if (sols.length > 1) {
      var other = sols[1].map(function (k, r) { return r * n + k; });
      result = { answer: answer, steps: [], other: answer.filter(function (c) { return other.indexOf(c) < 0; }).concat(other.filter(function (c) { return answer.indexOf(c) < 0; })) };
      at = 0;
      msg.textContent = "This board has more than one answer, so here's one of them. The outlined cells are where a second answer differs. A real Queens puzzle has exactly one, so a color is probably off." + warn;
      draw();
      return;
    }
    var p = new Q.Puzzle(n, regions.slice(), sols[0]);
    var graded = Q.grade(p, 6);
    result = { p: p, answer: answer, steps: graded.steps, logic: graded.solved };
    at = 0;
    root.classList.add("is-solved");
    msg.textContent = "One answer, found in " + graded.steps.length + " steps of logic" + (graded.solved ? "." : ", then the logic gets stuck. The queens shown are the answer anyway.") + warn;
    showStep();
  }

  function showStep() {
    var total = result.steps.length;
    if (at > total) at = total;
    draw();
    if (!total) { stepsEl.innerHTML = ""; return; }
    var body;
    if (at >= total) body = "<p><strong>The answer.</strong> Every row, column and region has one queen, and no two queens touch.</p>";
    else {
      var st = result.steps[at];
      body = "<p><strong>Step " + (at + 1) + " of " + total + ": " + NAMES[st.technique] + ".</strong> " + explain(st) + "</p>";
    }
    var used = {};
    result.steps.forEach(function (s) { used[s.technique] = (used[s.technique] || 0) + 1; });
    stepsEl.innerHTML = body + '<div class="qs-nav"><button type="button" class="button" data-step="-1"' + (at <= 0 ? " disabled" : "") + ">Back</button>" +
      '<button type="button" class="button button-play" data-step="1"' + (at >= total ? " disabled" : "") + ">Next step</button>" +
      '<button type="button" class="button" data-step="end"' + (at >= total ? " disabled" : "") + ">Show the answer</button></div>" +
      '<p class="qs-used">Steps used: ' + Object.keys(NAMES).filter(function (k) { return used[k]; }).map(function (k) { return NAMES[k] + " " + used[k]; }).join(", ") + ".</p>";
  }

  boardEl.addEventListener("pointerdown", function (e) {
    var b = e.target.closest("[data-c]");
    if (!b) return;
    painting = true;
    paint(Number(b.getAttribute("data-c")));
    if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
  });
  boardEl.addEventListener("pointerover", function (e) {
    if (!painting) return;
    var b = e.target.closest("[data-c]");
    if (b) paint(Number(b.getAttribute("data-c")));
  });
  boardEl.addEventListener("pointermove", function (e) {
    if (!painting || e.pointerType === "mouse") return;
    var el = document.elementFromPoint(e.clientX, e.clientY), b = el && el.closest("[data-c]");
    if (b && boardEl.contains(b)) paint(Number(b.getAttribute("data-c")));
  });
  window.addEventListener("pointerup", function () { painting = false; });
  boardEl.addEventListener("keydown", function (e) {
    var b = e.target.closest("[data-c]");
    if (!b) return;
    var c = Number(b.getAttribute("data-c")), to = null;
    if (e.key === "ArrowRight" && c % n < n - 1) to = c + 1;
    if (e.key === "ArrowLeft" && c % n > 0) to = c - 1;
    if (e.key === "ArrowDown" && c + n < n * n) to = c + n;
    if (e.key === "ArrowUp" && c - n >= 0) to = c - n;
    var key = e.key.toUpperCase(), g = LETTERS.indexOf(key);
    if (key.length === 1 && g >= 0 && g < n) { color = g; drawPalette(); paint(c); to = c; e.preventDefault(); }
    if (e.key === " " || e.key === "Enter") { paint(c); to = c; e.preventDefault(); }
    if (to != null) { e.preventDefault(); var t = boardEl.querySelector('[data-c="' + to + '"]'); if (t) t.focus(); }
  });
  paletteEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-color]");
    if (!b) return;
    color = Number(b.getAttribute("data-color"));
    drawPalette();
  });
  sizeBtns.forEach(function (b) {
    b.addEventListener("click", function () { setBoard(Number(b.getAttribute("data-size"))); msg.textContent = "Pick a color, then tap or drag over the cells of that region."; });
  });
  root.querySelector("[data-use-text]").addEventListener("click", function () {
    var t = fromText(text.value);
    if (t.error) { msg.textContent = t.error; return; }
    setBoard(t.n, t.regions);
  });
  root.querySelector("[data-example]").addEventListener("click", function () { var t = fromText(EXAMPLE); setBoard(t.n, t.regions); });
  root.querySelector("[data-solve]").addEventListener("click", solve);
  stepsEl.addEventListener("click", function (e) {
    var b = e.target.closest("[data-step]");
    if (!b || !result) return;
    var v = b.getAttribute("data-step");
    at = v === "end" ? result.steps.length : Math.max(0, at + Number(v));
    showStep();
  });

  var ex = fromText(EXAMPLE);
  setBoard(ex.n, ex.regions);
  root.setAttribute("data-ready", "1");
})();
