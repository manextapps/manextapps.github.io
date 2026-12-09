/* Stair length on /tools/stair-length-calculator/. Needs inch-math.js (window.InchMath).
   Risers are the fewest at or under the max (the Stair Calculator app's StairEngine rule), treads are one fewer.
   Straight: floor length = run + a landing at the foot as deep as the stair is wide.
   L shape: the risers split in two flights, the extra one in the first, with a square landing at the turn.
   U shape: the dog legged page's stair hall, longer flight + mid landing + floor landing, two flights wide with no gap.
   build.py works out the page's tables with the same rules, and the QA script checks the two agree. */
(function () {
  "use strict";
  var root = document.getElementById("sl");
  var M = window.InchMath;
  if (!root || !M) return;
  var F = ["ceiling", "floor", "maxRiser", "tread", "width"];
  var DEFAULTS = { ceiling: "10'", floor: "10 1/2", maxRiser: "7 3/4", tread: "10", width: "36" };
  var LABEL = { ceiling: "ceiling height", floor: "floor thickness", maxRiser: "max riser", tread: "tread depth", width: "stair width" };
  var MM = M.of(254, 10), MAX_RISERS = 60, FLIGHT_MAX = M.of(151);
  var out = root.querySelector(".st-out"), draw = root.querySelector(".st-draw"), msg = root.querySelector(".st-msg");
  var shapes = root.querySelector(".sl-shapes"), plan = root.querySelector(".sl-plan"), preset = root.querySelector("[name=preset]");

  function field(name) { return root.querySelector("[name=" + name + "]"); }
  function store(v) {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem("stairLength:last") || "null");
      localStorage.setItem("stairLength:last", JSON.stringify(v));
    } catch (e) {
      return null;
    }
  }

  /* Inches as an exact fraction. Feet and inches, inches, or mm, cm and m. A plain number in the ceiling box reads as
     feet under 30, inches from 30 to 299 and millimeters from 300; in the other boxes, inches under 60, else mm. */
  function parse(text, name) {
    var s = String(text).trim().toLowerCase().replace(/(\d),(\d)/g, "$1.$2");
    if (!s) return null;
    var m = /^(\d+(?:\.\d+)?|\.\d+)\s*(mm|cm|m)$/.exec(s);
    if (m) {
      var v = M.number(m[1]);
      return v && M.div(M.mul(v, M.of(m[2] === "m" ? 1000 : m[2] === "cm" ? 10 : 1)), MM);
    }
    if (/^[\d.\s\/]+$/.test(s)) {
      var x = M.number(s);
      if (!x) return null;
      var n = M.num(x);
      if (name === "ceiling") return n < 30 ? M.mul(x, M.of(12)) : n < 300 ? x : M.div(x, MM);
      return n < 60 ? x : M.div(x, MM);
    }
    return M.parseLength(s);
  }

  function len(x) { return M.feetInches(x, 16).replace(/′ (\d+\/\d+″)$/, "′ 0 $1"); }
  function ftIn(inches) { return len(M.frac(BigInt(Math.round(inches * 16)), BigInt(16))); }
  function meters(x) { return (M.num(x) * 0.0254).toFixed(2) + " m"; }
  function both(x) { return len(x) + '<span class="sl-m">' + meters(x) + "</span>"; }

  function read() {
    var v = {}, bad = null;
    F.forEach(function (name) {
      var x = parse(field(name).value, name);
      field(name).removeAttribute("aria-invalid");
      if (!x || x.n < BigInt(0)) { if (!bad) bad = name; field(name).setAttribute("aria-invalid", "true"); }
      v[name] = x;
    });
    return bad ? { bad: bad } : v;
  }

  function calculate() {
    var v = read();
    if (v.bad) return { error: "Check the " + LABEL[v.bad] + ". Type it like 10', 9' 6\", 120 or 3000 mm." };
    if (v.ceiling.n <= BigInt(0) || v.maxRiser.n <= BigInt(0) || v.tread.n <= BigInt(0) || v.width.n <= BigInt(0)) {
      return { error: "Ceiling height, max riser, tread depth and stair width need to be above zero." };
    }
    var rise = M.add(v.ceiling, v.floor), n = Number(M.ceil(M.div(rise, v.maxRiser)));
    if (n < 2) return { error: "That rise fits in one step. Check the max riser." };
    if (n > MAX_RISERS) return { error: "That makes more than " + MAX_RISERS + " risers. Check the values." };
    var riser = M.div(rise, M.of(n)), treads = n - 1, run = M.mul(v.tread, M.of(treads)), W = v.width;
    var r = {
      v: v, rise: rise, risers: n, riser: riser, treads: treads, run: run,
      stringer: Math.hypot(M.num(rise), M.num(run)), angle: Math.atan2(M.num(riser), M.num(v.tread)) * 180 / Math.PI,
      straight: { len: M.add(run, W), wide: W }, tall: M.cmp(rise, FLIGHT_MAX) > 0,
    };
    if (n >= 4) {
      var n1 = Math.ceil(n / 2), n2 = n - n1;
      var g1 = M.mul(v.tread, M.of(n1 - 1)), g2 = M.mul(v.tread, M.of(n2 - 1));
      r.n1 = n1; r.n2 = n2; r.g1 = g1; r.g2 = g2;
      r.l = { len: M.add(M.add(W, g1), W), wide: M.add(W, g2) };
      r.u = { len: M.add(M.add(g1, W), W), wide: M.mul(W, M.of(2)) };
    }
    return r;
  }

  function side(r) {
    var W = 620, H = 330, pad = 36;
    var rise = M.num(r.rise), run = Math.max(M.num(r.run), 1), T = M.num(r.v.tread), R = M.num(r.riser), land = M.num(r.v.width);
    var s = Math.min((W - 2 * pad - 70) / (land + run), (H - 2 * pad - 20) / rise);
    var X = function (x) { return pad + (x + land) * s; }, Y = function (y) { return H - pad - 14 - y * s; };
    var d = "M" + X(0).toFixed(1) + " " + Y(0).toFixed(1), x = 0, y = 0;
    for (var i = 0; i < r.risers; i++) {
      y += R; d += " L" + X(x).toFixed(1) + " " + Y(y).toFixed(1);
      if (i < r.treads) { x += T; d += " L" + X(x).toFixed(1) + " " + Y(y).toFixed(1); }
    }
    var o = '<svg class="st-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Side view drawn to scale: ' + r.risers + " risers climbing " +
      len(r.rise) + " over a run of " + len(r.run) + ", with a landing at the foot " + len(r.v.width) + ' deep">';
    o += '<line class="st-floor" x1="8" y1="' + Y(0) + '" x2="' + (W - 8) + '" y2="' + Y(0) + '"/>';
    o += '<rect class="sl-land" x="' + X(-land).toFixed(1) + '" y="' + (Y(0) - 6) + '" width="' + (land * s).toFixed(1) + '" height="6"/>';
    o += '<path class="st-steps" d="' + d + '"/>';
    o += '<line class="st-stringer" x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(run) + '" y2="' + Y(rise) + '"/>';
    o += '<text class="st-t" x="' + ((X(0) + X(run)) / 2) + '" y="' + (Y(0) + 26) + '" text-anchor="middle">' + len(r.run) + " run</text>";
    o += '<text class="st-t" x="' + (X(run) + 8) + '" y="' + ((Y(0) + Y(rise)) / 2) + '">' + len(r.rise) + "</text>";
    o += '<text class="st-t muted" x="' + ((X(0) + X(run)) / 2 - 14) + '" y="' + ((Y(0) + Y(rise)) / 2 - 10) + '" text-anchor="end">' + ftIn(r.stringer) + " stringer</text>";
    return o + "</svg>";
  }

  /* Plan views of the three shapes at one scale: the dashed box is the floor the stair takes, gray is landing. */
  function planSvg(r) {
    if (!r.l) return "";
    var Wd = M.num(r.v.width), T = M.num(r.v.tread), g1 = M.num(r.g1), g2 = M.num(r.g2);
    var boxes = [["Straight", M.num(r.straight.len), Wd], ["L shape", M.num(r.l.len), M.num(r.l.wide)], ["U shape", M.num(r.u.len), M.num(r.u.wide)]];
    var VW = 620, gap = 24, pad = 10, label = 44;
    var total = boxes.reduce(function (a, b) { return a + b[1]; }, 0);
    var s = Math.min((VW - 2 * pad - 2 * gap) / total, 150 / Math.max(boxes[1][2], boxes[2][2]));
    var Hh = Math.max(boxes[1][2], boxes[2][2]) * s, VH = Hh + label + 2 * pad;
    var o = '<svg class="st-svg sl-plan-svg" viewBox="0 0 ' + VW + " " + VH.toFixed(0) + '" role="img" aria-label="Plan views at one scale. Straight ' +
      len(r.straight.len) + " by " + len(r.straight.wide) + ", L shape " + len(r.l.len) + " by " + len(r.l.wide) + ", U shape " + len(r.u.len) + " by " + len(r.u.wide) + '">';
    function f(v) { return v.toFixed(1); }
    function rect(cls, x, y, w, h) { return '<rect class="' + cls + '" x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '"/>'; }
    /* A flight from (x, y), size w by h inches, climbing along +x, -x or -y, with a line at every tread edge. */
    function flight(x, y, w, h, dir, treads) {
      var t = rect("sl-flight", x * s, y * s, w * s, h * s);
      for (var i = 1; i < treads; i++) {
        if (dir === "x") t += '<line class="sl-tr" x1="' + f((x + i * T) * s) + '" y1="' + f(y * s) + '" x2="' + f((x + i * T) * s) + '" y2="' + f((y + h) * s) + '"/>';
        else if (dir === "-x") t += '<line class="sl-tr" x1="' + f((x + w - i * T) * s) + '" y1="' + f(y * s) + '" x2="' + f((x + w - i * T) * s) + '" y2="' + f((y + h) * s) + '"/>';
        else t += '<line class="sl-tr" x1="' + f(x * s) + '" y1="' + f((y + h - i * T) * s) + '" x2="' + f((x + w) * s) + '" y2="' + f((y + h - i * T) * s) + '"/>';
      }
      return t;
    }
    var x0 = pad;
    boxes.forEach(function (b, k) {
      var L = b[1], H = b[2], top = pad / s + (Hh / s - H);
      o += '<g transform="translate(' + f(x0) + ' 0)">';
      o += rect("sl-box", 0, top * s, L * s, H * s);
      if (k === 0) {
        o += rect("sl-landing", 0, top * s, Wd * s, H * s) + flight(Wd, top, M.num(r.run), Wd, "x", r.treads);
      } else if (k === 1) {
        var base = top + H - Wd;
        o += rect("sl-landing", 0, base * s, Wd * s, Wd * s) + flight(Wd, base, g1, Wd, "x", r.n1 - 1);
        o += rect("sl-landing", (Wd + g1) * s, base * s, Wd * s, Wd * s) + flight(Wd + g1, top, Wd, g2, "-y", r.n2 - 1);
      } else {
        o += rect("sl-landing", 0, top * s, Wd * s, H * s) + rect("sl-landing", (Wd + g1) * s, top * s, Wd * s, H * s);
        o += flight(Wd, top + Wd, g1, Wd, "x", r.n1 - 1) + flight(Wd + g1 - g2, top, g2, Wd, "-x", r.n2 - 1);
      }
      var mid = f(L * s / 2), y = pad + Hh;
      o += '<text class="st-t" x="' + mid + '" y="' + f(y + 22) + '" text-anchor="middle">' + b[0] + "</text>";
      o += '<text class="st-t muted" x="' + mid + '" y="' + f(y + 40) + '" text-anchor="middle">' + ftIn(L) + " × " + ftIn(H) + "</text></g>";
      x0 += L * s + gap;
    });
    return o + "</svg>";
  }

  function render() {
    var r = calculate(), vals = {};
    F.forEach(function (n) { vals[n] = field(n).value; });
    store(vals);
    if (r.error) { msg.textContent = r.error; out.innerHTML = ""; draw.innerHTML = ""; shapes.innerHTML = ""; plan.innerHTML = ""; return; }
    msg.textContent = r.tall ? "More than 151″ (12′ 7″) of rise in one flight. Many US codes want a landing partway up, so look at the L and U shapes." : "";
    var rows = [
      ["Floor to floor", both(r.rise), "Ceiling height plus the floor between"],
      ["Steps", r.risers + " risers", "Each " + len(r.riser) + ", " + M.decimal(r.riser, 3) + "″ or " + (M.num(r.riser) * 25.4).toFixed(1) + " mm"],
      ["Treads", String(r.treads), "One fewer than risers"],
      ["Stair length (run)", both(r.run), "Bottom riser to top riser, along the floor"],
      ["With a landing at the foot", both(r.straight.len), "Run plus " + len(r.v.width) + " of clear floor"],
      ["Stringer line", "about " + ftIn(r.stringer) + '<span class="sl-m">' + (r.stringer * 0.0254).toFixed(2) + " m</span>", "The sloped length, before cuts"],
      ["Angle", r.angle.toFixed(1) + "°", "7 3/4″ risers on 10″ treads come to 37.8°"],
    ];
    out.innerHTML = '<dl class="st-res">' + rows.map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + x[1] + "<span>" + x[2] + "</span></dd></div>"; }).join("") + "</dl>";
    draw.innerHTML = side(r);
    if (r.l) {
      shapes.innerHTML = '<table><caption>The floor each shape takes, landings included</caption><thead><tr><th>Shape</th><th class="num">Length</th><th class="num">Width</th><th>How it splits</th></tr></thead><tbody>' +
        '<tr><th scope="row">Straight</th><td class="num">' + both(r.straight.len) + '</td><td class="num">' + both(r.straight.wide) + "</td><td>" + r.treads + " treads in one flight</td></tr>" +
        '<tr><th scope="row">L shape</th><td class="num">' + both(r.l.len) + '</td><td class="num">' + both(r.l.wide) + "</td><td>" + r.n1 + " risers, a square landing, then " + r.n2 + "</td></tr>" +
        '<tr><th scope="row">U shape</th><td class="num">' + both(r.u.len) + '</td><td class="num">' + both(r.u.wide) + "</td><td>" + r.n1 + " risers, a landing across both flights, then " + r.n2 + "</td></tr>" +
        "</tbody></table>";
      plan.innerHTML = planSvg(r);
    } else {
      shapes.innerHTML = ""; plan.innerHTML = "";
    }
  }

  function syncPreset() {
    var f = parse(field("floor").value, "floor"), match = "";
    Array.prototype.forEach.call(preset.options, function (o) {
      if (o.value && f && M.cmp(parse(o.value, "floor"), f) === 0) match = o.value;
    });
    preset.value = match;
  }

  var saved = store();
  if (saved) F.forEach(function (n) { if (typeof saved[n] === "string" && saved[n]) field(n).value = saved[n]; });
  syncPreset();
  preset.addEventListener("change", function () {
    if (preset.value) field("floor").value = preset.value;
    render();
  });
  root.addEventListener("input", function (e) {
    if (e.target === preset) return;
    if (e.target.name === "floor") syncPreset();
    render();
  });
  root.addEventListener("submit", function (e) { e.preventDefault(); });
  Array.prototype.forEach.call(root.querySelectorAll("[data-ceiling]"), function (b) {
    b.addEventListener("click", function () { field("ceiling").value = b.getAttribute("data-ceiling"); render(); });
  });
  root.querySelector("[data-reset]").addEventListener("click", function () {
    F.forEach(function (n) { field(n).value = DEFAULTS[n]; });
    syncPreset();
    render();
  });
  render();
  root.setAttribute("data-ready", "1");
})();
