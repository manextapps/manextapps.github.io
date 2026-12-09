/* Classic binary puzzle board on /puzzles/binary-puzzle/. Needs binary-classic.js (window.BinaryClassic) and the
   #bcl-data boards the build checked. Tap cycles empty, 0, 1. Hint names the simplest step and marks its cells;
   Apply fills them. "Solve your own" takes givens typed onto an empty board and solves them. */
(function () {
  "use strict";
  var root = document.getElementById("bcl");
  var C = window.BinaryClassic;
  var dataEl = document.getElementById("bcl-data");
  if (!root || !C || !dataEl) return;
  var BOARDS = JSON.parse(dataEl.textContent).boards;
  var boardEl = root.querySelector(".bcl-board"), msgEl = root.querySelector(".bn-msg"), titleEl = root.querySelector(".bn-title");
  var applyBtn = root.querySelector("[data-apply]"), playTools = root.querySelector(".bcl-play"), ownTools = root.querySelector(".bcl-own");
  var n = 10, level = "easy", index = {}, givens, v, answer, history, step = null, cursor = 0, started, done, mode = "play";

  function pick() {
    var list = BOARDS.filter(function (b) { return b.n === n && b.level === level; });
    var key = n + level;
    index[key] = ((index[key] == null ? -1 : index[key]) + 1) % list.length;
    return { board: list[index[key]], number: index[key] + 1, of: list.length };
  }

  function load(g, title) {
    givens = g;
    v = g.slice();
    var sol = C.grade(n, g, 4);
    answer = sol.solved ? sol.values : null;
    history = [];
    step = null;
    done = false;
    started = Date.now();
    titleEl.textContent = title;
    root.classList.remove("is-solved");
    build();
    say("");
  }

  function loadNext() {
    var p = pick();
    mode = "play";
    syncMode();
    load(C.decode(p.board.g), "Classic " + n + "x" + n + ", " + level + ", board " + p.number + " of " + p.of);
  }

  function build() {
    var h = "";
    for (var i = 0; i < n * n; i++) h += '<div class="bn-cell' + (givens[i] >= 0 ? " fixed" : "") + '" data-i="' + i + '" role="gridcell"></div>';
    boardEl.style.setProperty("--n", n);
    boardEl.className = "bn-board bcl-board bcl-n" + n;
    boardEl.innerHTML = h;
    paint();
  }

  function paint() {
    var bad = C.mistakes(n, v), cells = boardEl.children;
    for (var i = 0; i < cells.length; i++) {
      var el = cells[i], x = v[i];
      var cls = "bn-cell" + (givens[i] >= 0 && mode !== "own" ? " fixed" : "") + (bad[i] ? " bad" : "") + (i === cursor ? " cursor" : "");
      if (step && step.focus.indexOf(i) >= 0) cls += " focus";
      if (step && step.targets.indexOf(i) >= 0) cls += " target";
      el.className = cls;
      el.innerHTML = x >= 0 ? '<span class="bn-digit">' + x + "</span>" : step && step.targets.indexOf(i) >= 0 ? '<span class="bn-digit bcl-ghost">' + step.value + "</span>" : "";
      el.setAttribute("aria-label", "Row " + (Math.floor(i / n) + 1) + ", column " + (i % n + 1) + ": " + (x >= 0 ? x : "empty") + (givens[i] >= 0 && mode === "play" ? ", fixed" : ""));
    }
  }

  function say(html) { msgEl.innerHTML = html; }

  function set(i, x) {
    if (mode === "play" && (givens[i] >= 0 || done)) return;
    if (v[i] === x) return;
    history.push([i, v[i]]);
    v[i] = x;
    if (mode === "own") givens = v.slice();
    step = null;
    applyBtn.hidden = true;
    paint();
    if (mode === "play") checkDone(); else say("");
  }

  function checkDone() {
    if (v.indexOf(-1) >= 0) { say(""); return; }
    var bad = C.mistakes(n, v);
    if (Object.keys(bad).length) { say("Every cell is filled, but the red cells break a rule."); return; }
    done = true;
    root.classList.add("is-solved");
    var s = Math.round((Date.now() - started) / 1000);
    say("<strong>Solved.</strong> " + (s >= 60 ? Math.floor(s / 60) + " min " : "") + (s % 60) + " s. Press New board for the next one.");
  }

  function where(L) { return C.lineName(n, L); }
  function cellName(i) { return "row " + (Math.floor(i / n) + 1) + ", column " + (i % n + 1); }

  function explain(st) {
    var d = st.value, other = 1 - d, line = where(st.line);
    switch (st.technique) {
      case "pair": return "<strong>Pair.</strong> Two " + other + "s sit side by side in " + line + ", so the cell" + (st.targets.length > 1 ? "s at both ends" : " next to them") + " must be " + d + ", or there'd be three in a row.";
      case "gap": return "<strong>Gap.</strong> " + line.charAt(0).toUpperCase() + line.slice(1) + " has a " + other + ", an empty cell, then another " + other + ". The middle cell must be " + d + ".";
      case "balance": return "<strong>Balance.</strong> " + line.charAt(0).toUpperCase() + line.slice(1) + " already has all " + st.count + " of its " + st.digit + "s, so every empty cell in it is " + d + ".";
      case "line": return "<strong>Whole line.</strong> There " + (st.options === 1 ? "is only one way" : "are only " + st.options + " ways") + " to finish " + line + " without three in a row or too many of one digit, and " + (st.options === 1 ? "it puts" : "they all put") + " " + (st.targets.length > 1 ? d + "s in the marked cells" : "a " + d + " in the marked cell") + ".";
      case "unique": return "<strong>No copies.</strong> " + line.charAt(0).toUpperCase() + line.slice(1) + " can't end up the same as " + st.copies.map(where).join(" or ") + ". Leave out that way of finishing it, and every way that's left puts " + (st.targets.length > 1 ? d + "s in the marked cells" : "a " + d + " in the marked cell") + ".";
    }
    return "";
  }

  function hint() {
    if (done) return;
    if (answer) {
      for (var i = 0; i < n * n; i++) {
        if (v[i] >= 0 && givens[i] < 0 && v[i] !== answer[i]) {
          step = { focus: [i], targets: [], value: answer[i] };
          paint();
          say("The " + v[i] + " in " + cellName(i) + " isn't part of the answer. Take it out, or Undo back to before it.");
          applyBtn.hidden = true;
          return;
        }
      }
    }
    var st = C.next(n, v, 4);
    if (!st) {
      say(answer ? "No single step from here. Check the red cells first." : "No step found from here.");
      return;
    }
    step = st;
    paint();
    say(explain(st) + ' <span class="bcl-again">Press Apply to fill it in.</span>');
    applyBtn.hidden = false;
  }

  function apply() {
    if (!step || !step.targets.length) return;
    var st = step;
    step = null;
    st.targets.forEach(function (i) { history.push([i, v[i]]); v[i] = st.value; });
    applyBtn.hidden = true;
    paint();
    checkDone();
  }

  function solveOwn() {
    var filled = v.filter(function (x) { return x >= 0; }).length;
    if (!filled) { say("Type the puzzle's digits onto the board first: tap a cell for 0, again for 1."); return; }
    var bad = C.mistakes(n, v);
    if (Object.keys(bad).length) { say("The red cells already break a rule, so this board has no answer. Check them against your puzzle."); paint(); return; }
    var found = C.count(n, v, 2, 50000);
    if (found === null) { say("That's a lot of open cells. There are many ways to fill this board, so add more of the puzzle's digits and try again."); return; }
    if (!found.length) { say("No answer. There's no way to fill this board without breaking a rule, so a digit is probably off."); return; }
    if (found.length > 1) { say("More than one answer. A real puzzle has one, so some of its digits are missing here."); return; }
    var g = C.grade(n, v, 4);
    var mine = v.slice();
    givens = mine;
    v = found[0];
    mode = "solved";
    root.classList.add("is-solved");
    paint();
    say("<strong>One answer.</strong> " + (g.solved ? "It can be solved step by step without guessing, in " + g.steps.length + " steps. " : "Logic alone stalls partway, so somewhere it needs a guess. ") +
      '<button type="button" class="button bcl-inline" data-play-own>Solve it here with hints</button>');
    root.querySelector("[data-play-own]").addEventListener("click", function () {
      mode = "play";
      syncMode();
      load(mine, "Your " + n + "x" + n + " puzzle");
    });
  }

  function startOwn() {
    mode = "own";
    syncMode();
    givens = new Array(n * n).fill(-1);
    v = givens.slice();
    history = [];
    step = null;
    done = false;
    titleEl.textContent = "Your own " + n + "x" + n + " puzzle";
    root.classList.remove("is-solved");
    build();
    say("Tap each cell that has a digit in your puzzle: once for 0, twice for 1. Then press Solve.");
  }

  function syncMode() {
    playTools.hidden = mode !== "play";
    ownTools.hidden = mode === "play";
    root.setAttribute("data-mode", mode);
  }

  function sizeButtons() {
    root.querySelectorAll("[data-size]").forEach(function (b) { b.setAttribute("aria-pressed", Number(b.getAttribute("data-size")) === n ? "true" : "false"); });
    root.querySelectorAll("[data-level]").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-level") === level ? "true" : "false"); });
  }

  boardEl.addEventListener("click", function (e) {
    var el = e.target.closest("[data-i]");
    if (!el) return;
    var i = Number(el.getAttribute("data-i"));
    cursor = i;
    if (mode === "solved") return;
    set(i, v[i] < 0 ? 0 : v[i] === 0 ? 1 : -1);
  });
  boardEl.addEventListener("keydown", function (e) {
    var r = Math.floor(cursor / n), c = cursor % n, moved = true;
    if (e.key === "ArrowUp") r = Math.max(0, r - 1);
    else if (e.key === "ArrowDown") r = Math.min(n - 1, r + 1);
    else if (e.key === "ArrowLeft") c = Math.max(0, c - 1);
    else if (e.key === "ArrowRight") c = Math.min(n - 1, c + 1);
    else moved = false;
    if (moved) { e.preventDefault(); cursor = r * n + c; paint(); return; }
    if (mode === "solved") return;
    if (e.key === "0" || e.key === "1") { e.preventDefault(); set(cursor, Number(e.key)); }
    else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); set(cursor, -1); }
    else if (e.key === " ") { e.preventDefault(); set(cursor, v[cursor] < 0 ? 0 : v[cursor] === 0 ? 1 : -1); }
  });
  root.querySelectorAll("[data-size]").forEach(function (b) {
    b.addEventListener("click", function () {
      n = Number(b.getAttribute("data-size"));
      sizeButtons();
      if (mode === "play") loadNext(); else startOwn();
    });
  });
  root.querySelectorAll("[data-level]").forEach(function (b) {
    b.addEventListener("click", function () { level = b.getAttribute("data-level"); sizeButtons(); loadNext(); });
  });
  root.querySelector("[data-hint]").addEventListener("click", hint);
  applyBtn.addEventListener("click", apply);
  root.querySelector("[data-undo]").addEventListener("click", function () {
    var h = history.pop();
    if (!h || done) return;
    v[h[0]] = h[1];
    step = null;
    applyBtn.hidden = true;
    paint();
    say("");
  });
  root.querySelector("[data-clear]").addEventListener("click", function () {
    if (done) return;
    v = givens.slice();
    history = [];
    step = null;
    applyBtn.hidden = true;
    paint();
    say("");
  });
  root.querySelector("[data-new]").addEventListener("click", loadNext);
  root.querySelector("[data-own]").addEventListener("click", startOwn);
  root.querySelector("[data-solve]").addEventListener("click", function () { if (mode === "own") solveOwn(); });
  root.querySelector("[data-own-clear]").addEventListener("click", startOwn);
  root.querySelector("[data-back]").addEventListener("click", function () { index[n + level] = (index[n + level] || 0) - 1; loadNext(); });

  sizeButtons();
  loadNext();
  root.setAttribute("data-ready", "1");
})();
