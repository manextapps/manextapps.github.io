/* Classic binary puzzle (0 and 1, no copied rows or columns) on /puzzles/binary-puzzle/.
   Rules: every row and column has as many 0s as 1s, never three of the same side by side, and no two rows (or two
   columns) are the same. The engine is shared with tools/binary_classic_build.js, which makes the boards in
   BCL_BOARDS; build.py checks each one has exactly one answer. Cells: -1 empty, 0, 1. */
(function (root) {
  "use strict";

  var PATTERNS = {};
  /* Every valid complete line of length n as a bitmask (bit k set = a 1 in place k). */
  function patterns(n) {
    if (PATTERNS[n]) return PATTERNS[n];
    var out = [];
    for (var m = 0; m < (1 << n); m++) {
      var ones = 0, ok = true;
      for (var k = 0; k < n; k++) {
        var b = (m >> k) & 1;
        ones += b;
        if (k >= 2 && b === ((m >> (k - 1)) & 1) && b === ((m >> (k - 2)) & 1)) { ok = false; break; }
      }
      if (ok && ones * 2 === n) out.push(m);
    }
    PATTERNS[n] = out;
    return out;
  }

  function lineCells(n, L) {
    var a = [];
    for (var k = 0; k < n; k++) a.push(L < n ? L * n + k : k * n + (L - n));
    return a;
  }
  function lineName(n, L) { return L < n ? "row " + (L + 1) : "column " + (L - n + 1); }

  /* Ones and zeros masks of a line as it stands. */
  function masks(v, cells) {
    var one = 0, zero = 0;
    for (var k = 0; k < cells.length; k++) {
      if (v[cells[k]] === 1) one |= 1 << k;
      else if (v[cells[k]] === 0) zero |= 1 << k;
    }
    return { one: one, zero: zero, full: (one | zero) === (1 << cells.length) - 1 };
  }

  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Broken rules on a board in progress: cells in a run of three, lines with too many of one digit,
     and complete lines that copy another complete line. */
  function mistakes(n, v) {
    var bad = {}, half = n / 2, full = {};
    for (var L = 0; L < 2 * n; L++) {
      var cells = lineCells(n, L), c0 = 0, c1 = 0;
      for (var k = 0; k < n; k++) {
        var x = v[cells[k]];
        if (x === 0) c0++; else if (x === 1) c1++;
        if (k >= 2 && x >= 0 && x === v[cells[k - 1]] && x === v[cells[k - 2]]) bad[cells[k]] = bad[cells[k - 1]] = bad[cells[k - 2]] = true;
      }
      if (c0 > half || c1 > half) cells.forEach(function (c) { if (v[c] >= 0) bad[c] = true; });
      if (c0 + c1 === n) {
        var key = (L < n ? "r" : "c") + cells.map(function (c) { return v[c]; }).join("");
        if (full[key] != null) { cells.concat(lineCells(n, full[key])).forEach(function (c) { bad[c] = true; }); }
        else full[key] = L;
      }
    }
    return bad;
  }

  /* The simplest next step from v, or null. Levels: pair 1, gap 1, balance 2, line 3, unique 4. */
  function next(n, v, maxLevel) {
    if (maxLevel == null) maxLevel = 4;
    var half = n / 2, L, k, cells;
    for (L = 0; L < 2 * n; L++) {
      cells = lineCells(n, L);
      for (k = 0; k + 1 < n; k++) {
        var a = v[cells[k]], b = v[cells[k + 1]];
        if (a >= 0 && a === b) {
          var t = [];
          if (k > 0 && v[cells[k - 1]] < 0) t.push(cells[k - 1]);
          if (k + 2 < n && v[cells[k + 2]] < 0) t.push(cells[k + 2]);
          if (t.length) return { technique: "pair", level: 1, line: L, focus: [cells[k], cells[k + 1]], targets: t, value: 1 - a };
        }
      }
      for (k = 0; k + 2 < n; k++) {
        var x = v[cells[k]];
        if (x >= 0 && x === v[cells[k + 2]] && v[cells[k + 1]] < 0) return { technique: "gap", level: 1, line: L, focus: [cells[k], cells[k + 2]], targets: [cells[k + 1]], value: 1 - x };
      }
    }
    if (maxLevel < 2) return null;
    for (L = 0; L < 2 * n; L++) {
      cells = lineCells(n, L);
      var c = [0, 0], empty = [];
      cells.forEach(function (i) { if (v[i] < 0) empty.push(i); else c[v[i]]++; });
      if (!empty.length) continue;
      for (var d = 0; d < 2; d++) {
        if (c[d] === half) return { technique: "balance", level: 2, line: L, focus: cells.filter(function (i) { return v[i] === d; }), targets: empty, value: 1 - d, count: half, digit: d };
      }
    }
    if (maxLevel < 3) return null;
    for (var level = 3; level <= Math.min(4, maxLevel); level++) {
      for (L = 0; L < 2 * n; L++) {
        cells = lineCells(n, L);
        var m = masks(v, cells);
        if (m.full) continue;
        var taken = [];
        if (level === 4) {
          for (var o = L < n ? 0 : n; o < (L < n ? n : 2 * n); o++) {
            if (o === L) continue;
            var mo = masks(v, lineCells(n, o));
            if (mo.full) taken.push(mo.one);
          }
        }
        var all = (1 << n) - 1, and1 = all, or1 = 0, count = 0, without = 0;
        patterns(n).forEach(function (p) {
          if ((p & m.zero) || (~p & m.one & all)) return;
          if (taken.indexOf(p) >= 0) { without++; return; }
          count++;
          and1 &= p;
          or1 |= p;
        });
        if (!count) continue;
        var t1 = [], t0 = [];
        for (k = 0; k < n; k++) {
          if (v[cells[k]] >= 0) continue;
          if ((and1 >> k) & 1) t1.push(cells[k]);
          else if (!((or1 >> k) & 1)) t0.push(cells[k]);
        }
        if (level === 4 && !without) continue;
        if (t1.length || t0.length) {
          var targets = t1.length ? t1 : t0;
          var st = { technique: level === 3 ? "line" : "unique", level: level, line: L, focus: cells.filter(function (i) { return v[i] >= 0; }), targets: targets, value: t1.length ? 1 : 0, options: count };
          if (level === 4) {
            st.copies = [];
            for (var q = L < n ? 0 : n; q < (L < n ? n : 2 * n); q++) {
              if (q !== L && masks(v, lineCells(n, q)).full && (function (mq) { return !(mq.one & m.zero) && !(~mq.one & m.one & all); })(masks(v, lineCells(n, q)))) st.copies.push(q);
            }
          }
          return st;
        }
      }
    }
    return null;
  }

  /* Solve by logic alone. */
  function grade(n, givens, maxLevel) {
    var v = givens.slice(), steps = [], top = 0, uses = { pair: 0, gap: 0, balance: 0, line: 0, unique: 0 };
    for (;;) {
      if (v.indexOf(-1) < 0) return { solved: true, values: v, steps: steps, top: top, uses: uses };
      var st = next(n, v, maxLevel);
      if (!st) return { solved: false, values: v, steps: steps, top: top, uses: uses };
      st.targets.forEach(function (i) { v[i] = st.value; });
      steps.push(st);
      uses[st.technique]++;
      top = Math.max(top, st.level);
    }
  }

  /* Count answers, stopping at `limit`: every line must be a valid complete line that fits its cells and doesn't
     copy a full line beside it; when that stops filling cells, try both digits in the first empty cell.
     Returns null if it gives up after maxNodes branches. */
  function count(n, givens, limit, maxNodes) {
    limit = limit || 2;
    var pats = patterns(n), all = (1 << n) - 1, found = [], nodes = 0, gaveUp = false, L, lines = [];
    for (L = 0; L < 2 * n; L++) lines.push(lineCells(n, L));
    function propagate(v) {
      var changed = true;
      while (changed) {
        changed = false;
        for (var li = 0; li < 2 * n; li++) {
          var cells = lines[li], m = masks(v, cells), fulls = [];
          for (var o = li < n ? 0 : n; o < (li < n ? n : 2 * n); o++) {
            if (o === li) continue;
            var mo = masks(v, lines[o]);
            if (mo.full) fulls.push(mo.one);
          }
          if (m.full) {
            if (pats.indexOf(m.one) < 0 || fulls.indexOf(m.one) >= 0) return false;
            continue;
          }
          var and1 = all, or1 = 0, any = false;
          for (var j = 0; j < pats.length; j++) {
            var p = pats[j];
            if ((p & m.zero) || (~p & m.one & all) || fulls.indexOf(p) >= 0) continue;
            any = true;
            and1 &= p;
            or1 |= p;
          }
          if (!any) return false;
          for (var k = 0; k < n; k++) {
            var c = cells[k];
            if (v[c] >= 0) continue;
            if ((and1 >> k) & 1) { v[c] = 1; changed = true; }
            else if (!((or1 >> k) & 1)) { v[c] = 0; changed = true; }
          }
        }
      }
      return true;
    }
    function run(v) {
      if (found.length >= limit || gaveUp) return;
      if (maxNodes && ++nodes > maxNodes) { gaveUp = true; return; }
      if (!propagate(v)) return;
      var i = v.indexOf(-1);
      if (i < 0) { found.push(v); return; }
      for (var x = 0; x < 2; x++) {
        var w = v.slice();
        w[i] = x;
        run(w);
      }
    }
    run(givens.slice());
    return gaveUp ? null : found;
  }

  function encode(v) { return v.map(function (x) { return x < 0 ? "." : String(x); }).join(""); }
  function decode(s) { return s.split("").map(function (ch) { return ch === "." ? -1 : Number(ch); }); }

  var api = { patterns: patterns, lineCells: lineCells, lineName: lineName, mistakes: mistakes, next: next, grade: grade, count: count, rng: rng, encode: encode, decode: decode };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BinaryClassic = api;
})(this);
