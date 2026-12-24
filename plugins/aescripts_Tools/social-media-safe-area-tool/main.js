// Social Media Safe Area Tool - independent AUREA panel implementation. Not affiliated with aescripts.

function withUndo(name, fn) { return function () {
  try { app.beginUndoGroup(name); } catch (e) {}
  try { fn(); } catch (err) { try { ui.alert(String(err && err.message ? err.message : err)); } catch (e2) {} }
  finally { try { app.endUndoGroup(); } catch (e3) {} } }; }
function emComp() { var c = app.project && app.project.activeItem; if (!c) throw new Error("Open a composition first."); return c; }
function emAll(c) { if (c.allLayers) return c.allLayers.slice();
  if (c.layers && c.layers.toArray) return c.layers.toArray();
  var out = []; for (var i = 1; i <= (c.numLayers || 0); i++) out.push(c.layer(i)); return out; }
function emSel(c, need) { var s = (c.selectedLayers || []).slice(); if (need && !s.length) throw new Error("Select at least one layer first."); return s; }
function emStatus(m) { try { ui.setText("status", m); } catch (e) {} }
function emToast(m) { try { ui.toast(m); } catch (e) {} }
function emG(id, d) { try { var v = ui.get(id); return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function emN(id, d) { var v = Number(emG(id, d)); return isFinite(v) ? v : d; }
function emClamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function emPad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
function emCopy(t) { try { clipboard.writeText(String(t)); return true; } catch (e) { return false; } }
function emHexRgb(hex) { var h = String(hex || "#000000").split("#").join("");
  if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255, parseInt(h.substring(4,6),16)/255]; }
function emRand(seed) { var s = Math.floor(Math.abs(seed || 1)) % 2147483647; if (s <= 0) s += 2147483646;
  return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }
function emProps(l) { var names = ["position","scale","rotation","opacity","anchorPoint"], out = [];
  for (var i = 0; i < names.length; i++) { var p = null;
    try { p = l[names[i]] || (l.property ? l.property(names[i]) : null); } catch (e) { p = null; }
    if (p && p.setValueAtTime) out.push([names[i], p]); } return out; }
function emProp(l, name) { var ps = emProps(l); for (var i = 0; i < ps.length; i++) if (ps[i][0] === name) return ps[i][1]; return null; }
function emVal(p, t) { try { return (t === undefined) ? p.value : p.valueAtTime(t); } catch (e) { return null; } }
function emVec(v, d) { if (Array.isArray(v)) return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
  if (typeof v === "number") return [v, v, v]; return d || [0, 0, 0]; }
function emPos(l) { var p = emProp(l, "position"); return p ? emVec(emVal(p)) : [0, 0, 0]; }
function emSetPos(l, x, y) { var p = emProp(l, "position"); if (p) { try { p.setValue([x, y]); } catch (e) {} } }
function emKey(p, t, v) { if (p) { try { p.setValueAtTime(t, v); } catch (e) {} } }
function emShift(l, dt) { try { l.startTime = (l.startTime || 0) + dt; } catch (e) {}
  try { l.inPoint = l.inPoint + dt; l.outPoint = l.outPoint + dt; } catch (e2) {} }
function emAddNull(c, name, x, y) { var l = c.layers.addNull(false); l.name = name;
  emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y); return l; }
function emAddText(c, text, name, x, y, size, color) { var l = c.layers.addText(text);
  l.name = name || String(text).substring(0, 40);
  try { l.fontSize = size || 48; } catch (e) {}
  try { if (color) l.fillColor = color; } catch (e2) {}
  emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y); return l; }
function emAddShape(c, kind, name, x, y, scale, color) { var l;
  try { l = c.layers.addShape(kind || "roundedSquare"); }
  catch (e0) { l = c.layers.addShape("roundedSquare"); }
  l.name = name; emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y);
  var sc = emProp(l, "scale"); if (sc && scale) { try { sc.setValue([scale, scale]); } catch (e) {} }
  try { if (color) l.fillColor = color; } catch (e2) {} return l; }
function emAddSolid(c, name, color, w, h, x, y) {
  var l = c.layers.addSolid(emHexRgb(color || "#808080"), name, Math.round(w || c.width), Math.round(h || c.height));
  if (x !== undefined) emSetPos(l, x, y); return l; }
function emTextOf(l) { try { var v = l.sourceText ? l.sourceText.value : null;
    if (v && typeof v === "object") return String(v.text || "");
    if (typeof v === "string") return v; } catch (e) {} return ""; }
function emSetText(l, text) { try { var v = l.sourceText.value;
    if (v && typeof v === "object") { var d = JSON.parse(JSON.stringify(v)); d.text = text; l.sourceText.setValue(d); }
    else l.sourceText.setValue(text); return true; } catch (e) { return false; } }
function emIsText(l) { return l.type === "text" || !!l.sourceText; }
function emExpr(p, code) { if (!p) return false; try { p.expression = code; p.expressionEnabled = true; return true; } catch (e) { return false; } }
function emLines(text) { return String(text || "").split(String.fromCharCode(10)).map(function (s) { return s.trim(); })
  .filter(function (s) { return s.length > 0; }); }
function emTimecode(t, fps) { var f = Math.round((t - Math.floor(t)) * fps), s = Math.floor(t) % 60,
  m = Math.floor(t/60) % 60, h = Math.floor(t/3600);
  return emPad(h,2) + ":" + emPad(m,2) + ":" + emPad(s,2) + ":" + emPad(f,2); }

var CONFIG = {"name": "Social Media Safe Area Tool", "engine": "safearea", "sample": "SAFE AREA", "styles": ["TikTok", "Reels", "Shorts", "YouTube 16:9", "Square 1:1"]};

// ---- presets (14) ----
var PRESET_NAMES = ["Default","Promo Hero","Subtle","Bold","Minimal","Neon Night","Pastel Pop","Mono Ink","Sunset","Ocean","Broadcast","Social Vertical","Retro","Clean Corporate"];
var PRESET_PALETTES = [null,
 ["#FF2E88","#FFC933","#14181F"],["#8A94A6","#C9D2DE","#2B2F36"],["#E64533","#14181F","#FFC933"],
 ["#111111","#F2F2F2","#9AA3B2"],["#00E5FF","#FF2E88","#0B0B12"],["#FFB3D9","#A8E6CF","#5B4A8A"],
 ["#111111","#FFFFFF","#666666"],["#FF6B35","#FFC933","#7A1F3D"],["#2E6BE6","#3CE8C3","#0E2A4A"],
 ["#D90429","#FFFFFF","#14213D"],["#FFE600","#111111","#FF2E88"],["#E07B2A","#F2E8D5","#5B3A1E"],
 ["#1F4E79","#D9E2EC","#24304A"]];
var PRESET_SCALE = [1,1.25,0.8,1.4,0.9,1.1,1.05,1,1.15,1.05,1.1,1.3,1,0.95];
var PRESET_DUR = [1,0.8,1.3,0.7,1.2,1,1.1,1,1,1.1,0.9,0.75,1.25,1.15];
function cfg() {
  var pi = Math.floor(emN("preset", 0));
  var pal = PRESET_PALETTES[pi];
  return {
    text: String(emG("txt", CONFIG.sample)), style: Math.floor(emN("style", 0)),
    count: Math.max(1, Math.round(emN("count", 8))), size: emN("size", 60) * PRESET_SCALE[pi],
    spacing: emN("spacing", 90), dur: Math.max(0.1, emN("dur", 0.7) * PRESET_DUR[pi]),
    stag: Math.max(0, Math.round(emN("stag", 3))), amount: emN("amount", 60),
    colA: pal ? pal[0] : String(emG("colA", "#FFC933")), colB: pal ? pal[1] : String(emG("colB", "#2E6BE6")),
    colC: pal ? pal[2] : String(emG("colC", "#14181F")), seed: Math.round(emN("seed", 7)),
    opacity: emN("opacity", 100), rotAmt: emN("rotAmt", 18), scaleVar: emN("scaleVar", 25),
    fontSize: emN("fontSize", 54) * PRESET_SCALE[pi], leading: emN("leading", 120),
    shadow: !!emG("shadowT", true), box: !!emG("boxT", true), reverse: !!emG("reverseT", false),
    scope: Math.floor(emN("scope", 0)), offset: emN("offset", 0), preset: pi,
    presetName: PRESET_NAMES[pi] || "Default"
  };
}
function scopeLayers(c, g) { return g.scope === 1 ? emAll(c) : emSel(c, true); }
function done(msg, g) { emStatus(msg + "  [Preset: " + g.presetName + "]"); emToast(CONFIG.name + ": done"); }
function animIn(c, l, i, g, kind) {
  var fd = c.frameDuration || (1 / (c.frameRate || 30));
  var t0 = (c.time || 0) + i * g.stag * fd, t1 = t0 + g.dur;
  var pos = emProp(l, "position"), sc = emProp(l, "scale"),
      ro = emProp(l, "rotation"), op = emProp(l, "opacity");
  var p = emPos(l), s = emVec(emVal(sc || {}), [100, 100]);
  var r = emVal(ro || {}); r = (typeof r === "number") ? r : 0;
  var o = emVal(op || {}); o = (typeof o === "number") ? o : 100;
  o = o * g.opacity / 100;
  var k = (kind === undefined) ? g.style : kind;
  var off = [0, g.amount * 2.2], s0 = [s[0], s[1]], r0 = r;
  if (k === 1) off = [-g.amount * 3.2, 0];
  else if (k === 2) { s0 = [0, 0]; off = [0, 0]; }
  else if (k === 3) { r0 = r - g.rotAmt * 3; s0 = [s[0] * 0.4, s[1] * 0.4]; off = [0, 0]; }
  else if (k === 4) off = [0, -g.amount * 2.6];
  else if (k === 5) { off = [g.amount * 2, g.amount * 1.4]; r0 = r + g.rotAmt; }
  emKey(pos, t0, [p[0] + off[0], p[1] + off[1]]); emKey(pos, t1, [p[0], p[1]]);
  emKey(sc, t0, s0);
  if (k === 2 || k === 3) emKey(sc, t0 + g.dur * 0.65, [s[0] * 1.16, s[1] * 1.16]);
  emKey(sc, t1, [s[0], s[1]]);
  emKey(ro, t0, r0); emKey(ro, t1, r);
  emKey(op, t0, 0); emKey(op, t0 + g.dur * 0.45, o); emKey(op, t1, o);
  if (g.shadow) { try { l.shadow = true; } catch (e) {} }
}
function animOut(c, l, i, g) {
  var fd = c.frameDuration || (1 / (c.frameRate || 30));
  var t0 = (c.time || 0) + i * g.stag * fd, t1 = t0 + g.dur;
  var pos = emProp(l, "position"), op = emProp(l, "opacity"), sc = emProp(l, "scale");
  var p = emPos(l), s = emVec(emVal(sc || {}), [100, 100]);
  emKey(pos, t0, [p[0], p[1]]); emKey(pos, t1, [p[0], p[1] - g.amount * 2.4]);
  emKey(sc, t0, [s[0], s[1]]); emKey(sc, t1, [s[0] * 0.7, s[1] * 0.7]);
  emKey(op, t0, g.opacity); emKey(op, t1, 0);
}
function splitWords(text) { return String(text || "").split(" ").join(String.fromCharCode(10)).split("	").join(String.fromCharCode(10))
  .split(String.fromCharCode(10)).map(function (x) { return x.trim(); }).filter(function (x) { return x.length > 0; }); }
function isDigitCh(ch) { return ch >= "0" && ch <= "9"; }
function isAlphaCh(ch) { return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z"); }
function parseNums(text) {
  var out = [], cur = "", str = String(text || "");
  for (var i = 0; i <= str.length; i++) {
    var ch = i < str.length ? str[i] : " ";
    if (isDigitCh(ch) || ch === "." || (ch === "-" && cur === "")) cur += ch;
    else { if (cur && cur !== "-" && cur !== ".") { var n = parseFloat(cur); if (isFinite(n)) out.push(n); } cur = ""; }
  }
  return out;
}
function srtTime(part) { // "00:00:02,000"
  var bits = part.trim().split(":");
  if (bits.length !== 3) return null;
  var sec = bits[2].split(",").join(".");
  return (+bits[0])*3600 + (+bits[1])*60 + parseFloat(sec);
}
function parseSRT(text) {
  var out = [], cur = null;
  String(text || "").split(String.fromCharCode(10)).forEach(function (raw) {
    var ln = raw.trim();
    if (ln.indexOf("-->") >= 0) {
      var parts = ln.split("-->");
      cur = { a: srtTime(parts[0]), b: srtTime(parts[1] || ""), text: "" };
      out.push(cur);
    } else if (ln && cur && !isDigitCh(ln[0])) {
      cur.text = cur.text ? cur.text + " " + ln : ln;
    } else if (ln && !cur) {
      out.push({ a: null, b: null, text: ln });
    }
  });
  return out.filter(function (c) { return c.text; });
}
function boxBehind(c, name, x, y, w, h, color, opacity) {
  var l = emAddSolid(c, name, color, Math.max(8, w), Math.max(8, h), x, y);
  var op = emProp(l, "opacity"); if (op) { try { op.setValue(opacity); } catch (e) {} }
  return l;
}
function recipe(g, extra) {
  return CONFIG.name + " recipe | preset=" + g.presetName + " style=" + g.style +
    " count=" + g.count + " size=" + Math.round(g.size) + " spacing=" + Math.round(g.spacing) +
    " dur=" + g.dur.toFixed(2) + " stagger=" + g.stag + "f amount=" + Math.round(g.amount) +
    " colours=" + g.colA + "," + g.colB + "," + g.colC + " seed=" + g.seed +
    (extra ? " | " + extra : "") + " | text: " + g.text.split(String.fromCharCode(10)).join(" / ");
}

// ---------- engines ----------
function engShapes(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied to clipboard.", g); return; }
  if (op === 2) { var sel = scopeLayers(c, g);
    sel.forEach(function (l, i) { animIn(c, l, g.reverse ? sel.length - 1 - i : i, g); });
    done("Animated " + sel.length + " layers.", g); return; }
  var kinds = ["circle", "roundedSquare", "triangle", "star", "hexagon"];
  var cols = [g.colA, g.colB, g.colC, "#3CE8C3", "#FF2E88"];
  var rnd = emRand(g.seed), n = g.count, made = [];
  var style = (op === 1) ? (g.style + 1) % 5 : g.style;
  for (var i = 0; i < n; i++) {
    var x = c.width / 2, y = c.height / 2;
    if (style === 0) { var colsN = Math.ceil(Math.sqrt(n));
      x = c.width/2 + (i % colsN - (colsN-1)/2) * g.spacing;
      y = c.height/2 + (Math.floor(i/colsN) - (Math.ceil(n/colsN)-1)/2) * g.spacing; }
    else if (style === 1 || style === 4) { var a = i / n * Math.PI * 2;
      var rr = g.spacing * (style === 4 ? (0.6 + i / n * 2.2) : 2.6);
      x += Math.cos(a) * rr; y += Math.sin(a) * rr * 0.72; }
    else if (style === 2) { var a2 = rnd() * Math.PI * 2, r2 = rnd() * g.spacing * 3.4;
      x += Math.cos(a2) * r2; y += Math.sin(a2) * r2 * 0.7; }
    else { x = c.width/2 + (i - (n-1)/2) * g.spacing;
      y = c.height/2 + Math.sin(i * 0.9) * g.amount * 1.4; }
    var sc = g.size * (1 + (rnd() - 0.5) * g.scaleVar / 50);
    var l = emAddShape(c, kinds[i % kinds.length], CONFIG.name + " " + (i+1), x, y, sc, cols[i % cols.length]);
    var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue((rnd()-0.5) * g.rotAmt * 2); } catch (e) {} }
    made.push(l);
  }
  made.forEach(function (l, i) { animIn(c, l, g.reverse ? made.length-1-i : i, g, 2); });
  done("Built " + n + " shapes (" + CONFIG.styles[style] + ").", g);
}
function engAnimate(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var sel = scopeLayers(c, g);
  if (op === 1) sel.forEach(function (l, i) { animOut(c, l, i, g); });
  else if (op === 2) { var fd = c.frameDuration || 1/30;
    sel.forEach(function (l, i) { emShift(l, (g.reverse ? sel.length-1-i : i) * g.stag * fd); }); }
  else sel.forEach(function (l, i) { animIn(c, l, g.reverse ? sel.length-1-i : i, g); });
  done("Applied to " + sel.length + " layers.", g);
}
function engLayers(c, g, op) {
  var sel = scopeLayers(c, g);
  if (op === 3) { var info = sel.map(function (l, i) {
      return (i+1) + ". " + l.name + " in=" + (l.inPoint||0).toFixed(2) + " out=" + (l.outPoint||0).toFixed(2); }).join(String.fromCharCode(10));
    emCopy(info); done(sel.length + " layers reported to clipboard.", g); return; }
  if (op === 2) { var base = emLines(g.text)[0] || "Layer";
    sel.forEach(function (l, i) { try { l.name = base + " " + emPad(i+1, 2); } catch (e) {} });
    done("Renamed " + sel.length + " layers.", g); return; }
  var fd = c.frameDuration || 1/30;
  if (op === 1) { var t = c.time || 0;
    sel.forEach(function (l) { var dur = Math.max(fd, l.outPoint - l.inPoint); emShift(l, t - l.inPoint); t += dur + g.stag * fd; }); }
  else if (g.style === 3) { var colsN = Math.ceil(Math.sqrt(sel.length));
    sel.forEach(function (l, i) { emSetPos(l, c.width/2 + (i%colsN-(colsN-1)/2)*g.spacing*2,
      c.height/2 + (Math.floor(i/colsN)-1)*g.spacing*1.6); }); }
  else sel.forEach(function (l, i) { emShift(l, (g.reverse ? sel.length-1-i : i) * g.stag * fd); });
  done("Tidied " + sel.length + " layers.", g);
}
function engLayout(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var sel = scopeLayers(c, g), n = sel.length;
  if (op === 2) { var nul = emAddNull(c, CONFIG.name + " Spin", c.width/2, c.height/2);
    sel.forEach(function (l) { try { l.parent = nul; } catch (e) {} });
    var ro = emProp(nul, "rotation");
    emKey(ro, c.time || 0, 0); emKey(ro, (c.time || 0) + Math.max(g.dur*4, 1), g.amount * 3);
    done("Spin null created, " + n + " layers parented.", g); return; }
  var style = (op === 1) ? Math.min(g.style + 1, 4) : g.style;
  sel.forEach(function (l, i) {
    var x = c.width/2, y = c.height/2, a = (n > 1 ? i/(n-1) : 0.5);
    if (style === 0) { var ang = i/n*Math.PI*2; x += Math.cos(ang)*g.spacing*3; y += Math.sin(ang)*g.spacing*2.1; }
    else if (style === 1) { var ang2 = Math.PI*(0.15+0.7*a); x += Math.cos(ang2)*g.spacing*3.4; y = c.height*0.72-Math.sin(ang2)*g.spacing*2.2; }
    else if (style === 2) { x += (a-0.5)*g.spacing*(n-1); y += Math.abs(a-0.5)*g.amount*2; }
    else if (style === 3) { var ang3 = i/n*Math.PI*2; x += Math.cos(ang3)*g.spacing*3.6; y += Math.sin(ang3)*g.spacing*0.9; }
    else { var ang4 = i/n*Math.PI*2; x += Math.cos(ang4)*g.spacing*2.2; y += Math.sin(ang4)*g.spacing*2.2; }
    emSetPos(l, x, y);
    var ro = emProp(l, "rotation");
    if (ro) { try { ro.setValue(style === 2 ? (a-0.5)*g.rotAmt*2 : 0); } catch (e) {} }
    animIn(c, l, i, g, 2);
  });
  done("Arranged " + n + " layers (" + CONFIG.styles[style] + ").", g);
}
var TYPOS = { teh:"the", recieve:"receive", seperate:"separate", adress:"address", occurr:"occur",
  untill:"until", wich:"which", thier:"their", freind:"friend", beleive:"believe", definately:"definitely",
  enviroment:"environment", goverment:"government", happenned:"happened", neccessary:"necessary",
  occasionnally:"occasionally", publich:"public", realy:"really", tommorow:"tomorrow", wierd:"weird",
  writen:"written", langauge:"language", libary:"library", maintenence:"maintenance", noticable:"noticeable",
  posession:"possession", preferance:"preference", refering:"referring", rember:"remember", similiar:"similar" };
function fixTypos(s) { var out = "", word = "", str = String(s);
  function flush() { if (!word) return; var fix = TYPOS[word.toLowerCase()];
    out += fix ? ((word[0] === word[0].toUpperCase()) ? fix[0].toUpperCase() + fix.substring(1) : fix) : word;
    word = ""; }
  for (var i = 0; i < str.length; i++) { if (isAlphaCh(str[i])) word += str[i]; else { flush(); out += str[i]; } }
  flush(); return out; }
function engTextFix(c, g, op) {
  var lines = emLines(g.text);
  function transform(s) {
    if (CONFIG.engine === "textfix" && CONFIG.name === "Monospacer") return s;
    var out = fixTypos(s);
    if (g.style === 1) out = splitWords(out).map(function (w) {
      return w.charAt(0).toUpperCase() + w.substring(1); }).join(" ");
    else if (g.style === 2) out = out.charAt(0).toUpperCase() + out.substring(1).toLowerCase();
    else if (g.style === 3) { out = splitWords(out).join(" ");
      var last = out.charAt(out.length - 1);
      if (last !== "." && last !== "!" && last !== "?") out += "."; }
    return out;
  }
  if (CONFIG.name === "Monospacer") {
    var rows = lines.map(function (ln) {
      return (ln.indexOf("|") >= 0 ? ln.split("|") : splitWords(ln))
        .map(function (s){ return s.trim(); }); });
    var widths = [];
    rows.forEach(function (r) { r.forEach(function (cell, j) { widths[j] = Math.max(widths[j]||0, cell.length); }); });
    var aligned = rows.map(function (r) { return r.map(function (cell, j) {
      var pad = cell; while (pad.length < (widths[j]||cell.length)) pad += (g.style===3 ? "." : " ");
      return pad; }).join("  "); }).join(String.fromCharCode(10));
    if (op === 3) { emCopy(aligned); done("Aligned text copied.", g); return; }
    var l = emAddText(c, aligned, "Monospacer Block", c.width/2, c.height/2, g.fontSize*0.7, g.colA);
    if (g.box) boxBehind(c, "Monospacer Box", c.width/2, c.height/2, c.width*0.72, g.fontSize*rows.length*1.15, g.colC, 82);
    animIn(c, l, 0, g, 1); done("Monospaced " + rows.length + " rows.", g); return;
  }
  if (op === 2) { var suspects = [];
    splitWords(lines.join(" ")).forEach(function (w) {
      var low = w.split("").filter(isAlphaCh).join("").toLowerCase();
      if (TYPOS[low]) suspects.push(w + " -> " + TYPOS[low]); });
    emStatus(suspects.length ? ("Suspects: " + suspects.join(", ")) : "No known typos found (built-in list only).");
    return; }
  var fixed = lines.map(transform).join(String.fromCharCode(10));
  if (op === 3) { emCopy(fixed); done("Corrected text copied.", g); return; }
  var sel = [];
  try { sel = emSel(c).filter(emIsText); } catch (e) {}
  if (sel.length && op === 0) { sel.forEach(function (l) { emSetText(l, transform(emTextOf(l))); });
    done("Fixed " + sel.length + " text layers.", g); return; }
  var t = emAddText(c, fixed, CONFIG.name + " Text", c.width/2, c.height/2, g.fontSize, g.colA);
  animIn(c, t, 0, g, 4); done("Built corrected text layer.", g);
}
function engTypeAnim(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var lines = emLines(g.text); if (!lines.length) lines = [CONFIG.sample];
  var t0 = c.time || 0, made = [];
  if (op === 1 && CONFIG.name === "GoType") {
    var cur = emAddText(c, "|", "GoType Cursor", c.width/2 + g.fontSize*2.2, c.height/2, g.fontSize, g.colA);
    var opP = emProp(cur, "opacity");
    for (var k = 0; k < 8; k++) { emKey(opP, t0 + k*0.5, k%2 ? 0 : 100); }
    done("Blinking cursor added.", g); return; }
  lines.forEach(function (ln, li) {
    var y = c.height/2 + (li - (lines.length-1)/2) * g.fontSize * g.leading/100;
    var isKey = (li === lines.length - 1 && g.style === 1);
    if (g.box && (CONFIG.name === "Texto" || CONFIG.name === "TypoKit")) {
      var bw = Math.max(120, ln.length * g.fontSize * 0.62);
      var bx = boxBehind(c, CONFIG.name + " Bar " + (li+1), c.width/2, y, bw, g.fontSize*1.35,
        isKey ? g.colA : g.colC, isKey ? 95 : 72);
      animIn(c, bx, li, g, 1); made.push(bx);
    }
    var l = emAddText(c, ln, CONFIG.name + " " + (li+1), c.width/2, y,
      g.fontSize * (li === 0 ? 1.25 : 1), isKey ? g.colC : g.colA);
    made.push(l);
    if (g.style === 0 && CONFIG.name === "GoType") {
      for (var ch = 0; ch <= ln.length; ch++) {
        try { l.sourceText.setValueAtTime(t0 + li*g.dur + g.dur*ch/Math.max(1,ln.length),
          ln.substring(0, ch) + (ch < ln.length ? "|" : "")); } catch (e) {} }
    } else if (op === 2) {
      var words = splitWords(ln);
      words.forEach(function (w, wi) { animIn(c, l, li*words.length+wi, g, 2); });
    } else animIn(c, l, li, g, g.style === 2 ? 2 : (g.style === 3 ? 5 : 4));
  });
  if (CONFIG.name === "TypoKit") {
    var rule = boxBehind(c, "TypoKit Rule", c.width/2, c.height/2 - g.fontSize*1.5,
      c.width*0.34, Math.max(3, g.size*0.06), g.colA, 100);
    animIn(c, rule, 0, g, 1);
  }
  done("Built " + lines.length + " animated text lines.", g);
}
function engPathText(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var text = emLines(g.text).join(" ") || CONFIG.sample;
  var style = (op === 1) ? 2 : g.style, n = text.length, made = [];
  for (var i = 0; i < n; i++) {
    var a = n > 1 ? i/(n-1) : 0.5, x = c.width/2, y = c.height/2, rot = 0;
    if (style === 0) { var ang = Math.PI*(1.15-0.7*a); x += Math.cos(ang)*g.spacing*3.4;
      y = c.height*0.78-Math.sin(ang)*g.spacing*2.4; rot = (a-0.5)*70; }
    else if (style === 1) { x = c.width/2+(a-0.5)*g.spacing*(n*0.62);
      y += Math.sin(a*Math.PI*2.4)*g.amount*1.5; rot = Math.cos(a*Math.PI*2.4)*22; }
    else if (style === 2) { var ang2 = a*Math.PI*2-Math.PI/2;
      x += Math.cos(ang2)*g.spacing*2.7; y += Math.sin(ang2)*g.spacing*2.7; rot = a*360; }
    else if (style === 3) { x = c.width/2+(a-0.5)*g.spacing*(n*0.62);
      y += Math.sin(a*Math.PI)*g.amount*2.2*(a<0.5?-1:1); rot = (a-0.5)*36; }
    else { var ang3 = a*Math.PI*4; var rr = g.spacing*(0.5+a*2.6);
      x += Math.cos(ang3)*rr; y += Math.sin(ang3)*rr*0.8; rot = a*540; }
    var l = emAddText(c, text[i] === " " ? "\u00A0" : text[i], "Path " + (i+1), x, y, g.fontSize, i%2 ? g.colB : g.colA);
    var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue(rot); } catch (e) {} }
    made.push(l);
  }
  made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("Placed " + n + " letters on " + CONFIG.styles[style] + " path.", g);
}
function engCredits(c, g, op) {
  var lines = emLines(g.text);
  if (op === 3) { emCopy(lines.join(String.fromCharCode(10))); done("Credits copied.", g); return; }
  var made = [];
  if (g.style === 0) { // billing block: condensed centred lines
    lines.forEach(function (ln, i) {
      var l = emAddText(c, ln.toUpperCase(), "Billing " + (i+1), c.width/2,
        c.height*0.72 + i*g.fontSize*0.72, g.fontSize*0.52, g.colA);
      animIn(c, l, i, g, 4); made.push(l); });
  } else {
    var block = emAddText(c, lines.join(String.fromCharCode(10)), "Credit Roll", c.width/2, c.height*1.05, g.fontSize*0.8, g.colA);
    var pos = emProp(block, "position"), t0 = c.time || 0;
    var travel = c.height * (0.9 + lines.length * 0.09);
    emKey(pos, t0, [c.width/2, c.height*1.05]);
    emKey(pos, t0 + Math.max(g.dur*8, lines.length*1.6), [c.width/2, c.height*1.05 - travel]);
    made.push(block);
    if (g.style === 2) { var title = emAddText(c, lines[0] || "A FILM", "Trailer Card",
        c.width/2, c.height*0.3, g.fontSize*1.5, g.colB); animIn(c, title, 0, g, 2); made.push(title); }
  }
  done("Built credits (" + lines.length + " lines).", g);
}
function engParallax(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var sel = scopeLayers(c, g);
  var cam = emAddNull(c, "Parallax Camera", c.width/2, c.height/2);
  sel.forEach(function (l, i) {
    var depth = sel.length > 1 ? i/(sel.length-1) : 0.5;
    var p = emPos(l), pos = emProp(l, "position"), t0 = c.time || 0;
    var amp = g.amount * (0.25 + depth*1.6);
    var dx = g.style === 2 ? 0 : amp*2.2, dy = g.style === 3 ? Math.sin(depth*3)*amp : amp*0.5;
    emKey(pos, t0, [p[0]-dx, p[1]-dy]);
    emKey(pos, t0 + Math.max(g.dur*5, 2), [p[0]+dx, p[1]+dy]);
    var sc = emProp(l, "scale"), s = emVec(emVal(sc || {}), [100,100]);
    if (g.style === 2) { emKey(sc, t0, [s[0]*(1-depth*0.12), s[1]*(1-depth*0.12)]);
      emKey(sc, t0 + Math.max(g.dur*5,2), [s[0]*(1+depth*0.22), s[1]*(1+depth*0.22)]); }
    try { l.name = l.name + " [depth " + Math.round(depth*100) + "%]"; } catch (e) {}
  });
  done("Parallax rig: " + sel.length + " layers + camera null.", g);
}
function engBento(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var lines = emLines(g.text);
  var cells = [];
  if (CONFIG.name === "Grid Composer" || g.style === 2) {
    var colsN = Math.max(2, Math.round(Math.sqrt(g.count))), rows = Math.ceil(g.count/colsN);
    for (var i = 0; i < g.count; i++) cells.push({ x:(i%colsN)/colsN, y:Math.floor(i/colsN)/rows,
      w:1/colsN, h:1/rows });
  } else if (g.style === 1) cells = [{x:0,y:0,w:0.66,h:0.62},{x:0.66,y:0,w:0.34,h:0.31},
    {x:0.66,y:0.31,w:0.34,h:0.31},{x:0,y:0.62,w:0.33,h:0.38},{x:0.33,y:0.62,w:0.33,h:0.38},{x:0.66,y:0.62,w:0.34,h:0.38}];
  else if (g.style === 2) cells = [{x:0,y:0,w:0.34,h:1},{x:0.34,y:0,w:0.66,h:0.5},
    {x:0.34,y:0.5,w:0.33,h:0.5},{x:0.67,y:0.5,w:0.33,h:0.5}];
  else cells = [{x:0,y:0,w:0.5,h:0.5},{x:0.5,y:0,w:0.5,h:0.5},{x:0,y:0.5,w:0.34,h:0.5},
    {x:0.34,y:0.5,w:0.33,h:0.5},{x:0.67,y:0.5,w:0.33,h:0.5}];
  var W = c.width*0.84, H = c.height*0.78, x0 = c.width*0.08, y0 = c.height*0.11;
  var cols = [g.colA, g.colB, g.colC, "#3CE8C3", "#FF2E88", "#FFC933"];
  var made = [];
  cells.forEach(function (cell, i) {
    var gap = g.spacing*0.14;
    var bx = x0 + (cell.x+cell.w/2)*W, by = y0 + (cell.y+cell.h/2)*H;
    var bw = cell.w*W-gap, bh = cell.h*H-gap;
    var l = boxBehind(c, CONFIG.name + " Cell " + (i+1), bx, by, bw, bh, cols[i%cols.length], 92);
    made.push(l);
    var label = lines[i % Math.max(1, lines.length)] || ("Cell " + (i+1));
    var t = emAddText(c, label, CONFIG.name + " Label " + (i+1), bx, by,
      Math.min(g.fontSize, bh*0.34), i%2 ? "#FFFFFF" : g.colC);
    made.push(t);
  });
  made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("Built " + cells.length + " cells with labels.", g);
}
function isoBox(c, g, x, y, w, h, name) {
  var dx = w*0.42, dy = w*0.24;
  var top = boxBehind(c, name + " Top", x, y-h, w, w*0.5, g.colA, 96);
  var left = boxBehind(c, name + " Left", x-w*0.21, y-h/2+dy*0.4, w*0.58, h, g.colB, 96);
  var right = boxBehind(c, name + " Right", x+w*0.21, y-h/2+dy*0.4, w*0.58, h, g.colC, 96);
  [left, right].forEach(function (l) { var ro = emProp(l, "rotation");
    if (ro) { try { ro.setValue(0); } catch (e) {} } });
  return [top, left, right];
}
function engIso(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  if (CONFIG.name === "Isometric Rigger" && op !== 2) {
    var sel = scopeLayers(c, g), cell = g.spacing;
    sel.forEach(function (l, i) {
      var p = emPos(l);
      var gx = Math.round((p[0]-c.width/2)/cell), gy = Math.round((p[1]-c.height/2)/(cell*0.5));
      var x = c.width/2 + (gx-gy)*cell*0.866, y = c.height/2 + (gx+gy)*cell*0.5;
      if (op === 1 || g.style === 0) emSetPos(l, x, y);
      if (g.style === 1) { var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue(30); } catch (e) {} } }
      animIn(c, l, i, g, 4);
    });
    done("Rigged " + sel.length + " layers to iso grid.", g); return;
  }
  var made = [], rnd = emRand(g.seed);
  if (op === 1 || g.style === 1) { // city / skyline
    var n = Math.max(4, g.count);
    for (var i = 0; i < n; i++) {
      var col = i % 5, row = Math.floor(i/5);
      var x = c.width/2 + (col-row)*g.spacing*1.15, y = c.height*0.72 + (col+row)*g.spacing*0.32;
      var h = g.size*(1.2+rnd()*2.6);
      made = made.concat(isoBox(c, g, x, y, g.spacing*0.95, h, "Iso Building " + (i+1)));
      if (g.box) for (var wn = 0; wn < 3; wn++)
        made.push(boxBehind(c, "Window", x-g.spacing*0.18, y-h*0.7+wn*h*0.22, 10, 13, "#FFE9A8", 95));
    }
  } else if (CONFIG.name === "Volume n' Tricks 2" && op === 1) {
    var sel2 = scopeLayers(c, g);
    sel2.forEach(function (l, i) { var p = emPos(l);
      made = made.concat(isoBox(c, g, p[0], p[1]+g.size, g.spacing*1.6, g.size*1.6, "Volume " + (i+1))); });
  } else {
    var floors = Math.max(2, Math.round(g.count/2));
    for (var f = 0; f < floors; f++) {
      var w = g.spacing*2.2*(1-f*0.06), y2 = c.height*0.8-f*g.size*0.92;
      made = made.concat(isoBox(c, g, c.width/2, y2, w, g.size*0.92, "Tower Floor " + (f+1)));
    }
    var roof = emAddShape(c, "triangle", "Tower Roof", c.width/2,
      c.height*0.8-floors*g.size*0.92-g.size*0.5, g.size*1.1, g.colC);
    made.push(roof);
  }
  made.forEach(function (l, i) { animIn(c, l, Math.floor(i/3), g, 4); });
  done("Built isometric scene (" + made.length + " layers).", g);
}
function engUI(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var made = [], lines = emLines(g.text);
  var phone = g.style === 0;
  var fw = phone ? c.width*0.34 : c.width*0.78, fh = phone ? c.height*0.86 : c.height*0.78;
  var fx = c.width/2, fy = c.height/2;
  made.push(boxBehind(c, "UI Frame", fx, fy, fw, fh, "#FFFFFF", 98));
  made.push(boxBehind(c, "UI Nav", fx, fy-fh/2+34, fw, 68, g.colC, 100));
  made.push(emAddText(c, lines[0] || "APP UI", "UI Title", fx-fw/2+90, fy-fh/2+34, g.fontSize*0.55, "#FFFFFF"));
  var rows = g.style === 2 ? 4 : 3;
  for (var i = 0; i < rows; i++) {
    var cy = fy-fh/2+130+i*(fh-190)/rows;
    made.push(boxBehind(c, "UI Card " + (i+1), fx, cy, fw*0.88, (fh-210)/rows, i%2 ? g.colB : "#EEF3F9", 96));
    made.push(boxBehind(c, "UI Skeleton", fx-fw*0.18, cy-12, fw*0.5, 13, "#C9D2DE", 100));
    made.push(boxBehind(c, "UI Skeleton 2", fx-fw*0.24, cy+14, fw*0.38, 11, "#DCE8F5", 100));
    made.push(emAddShape(c, "circle", "UI Avatar", fx-fw*0.36, cy, g.size*0.55, g.colA));
  }
  var btn = boxBehind(c, "UI Button", fx, fy+fh/2-44, fw*0.62, 52, g.colA, 100);
  made.push(btn);
  made.push(emAddText(c, "Get Started", "UI Button Label", fx, fy+fh/2-44, g.fontSize*0.5, "#FFFFFF"));
  if (g.style === 1) for (var d = 0; d < 3; d++)
    made.push(emAddShape(c, "circle", "Browser Dot", fx-fw/2+26+d*26, fy-fh/2+20, 13,
      ["#E64533","#FFC933","#3CE8C3"][d]));
  made.forEach(function (l, i) { animIn(c, l, i, g, 4); });
  done("Built UI mockup (" + made.length + " layers).", g);
}
function engSafeArea(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  if (op === 1) { var sel = scopeLayers(c, g), bad = 0;
    sel.forEach(function (l) { var p = emPos(l);
      if (p[0] < c.width*0.08 || p[0] > c.width*0.86 || p[1] < c.height*0.12 || p[1] > c.height*0.78) bad++; });
    emStatus(bad + " of " + sel.length + " layers sit in UI danger zones for " + CONFIG.styles[g.style] + ".");
    return; }
  var made = [];
  function zone(name, x, y, w, h, col) {
    var l = boxBehind(c, name, x, y, w, h, col, 26); made.push(l);
    made.push(emAddText(c, name, name + " Label", x, y, Math.max(18, g.fontSize*0.42), col)); }
  zone("Top UI", c.width/2, c.height*0.06, c.width*0.96, c.height*0.12, "#E64533");
  zone("Caption Band", c.width/2, c.height*0.82, c.width*0.8, c.height*0.13, "#3CE8C3");
  zone("Right Rail", c.width*0.93, c.height*0.55, c.width*0.13, c.height*0.5, "#FFC933");
  zone("Bottom UI", c.width/2, c.height*0.95, c.width*0.96, c.height*0.1, "#E64533");
  var safe = boxBehind(c, "Safe Centre", c.width*0.46, c.height*0.46, c.width*0.78, c.height*0.6, g.colB, 10);
  made.push(safe);
  if (op === 2) made.push(boxBehind(c, "Caption Backing", c.width/2, c.height*0.82,
    c.width*0.76, g.fontSize*1.7, "#000000", 55));
  done("Safe-area overlay for " + CONFIG.styles[g.style] + " added.", g);
}
function engRandomize(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Seed recipe copied.", g); return; }
  var sel = scopeLayers(c, g), rnd = emRand(g.seed), fd = c.frameDuration || 1/30;
  sel.forEach(function (l, i) {
    if (op === 2 || g.style === 1) emShift(l, (rnd()-0.5) * g.stag * 4 * fd);
    if (op === 1 || g.style === 0) emSetPos(l, c.width*(0.14+rnd()*0.72), c.height*(0.16+rnd()*0.68));
    if (g.style === 2 || op === 0) {
      var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue((rnd()-0.5)*g.rotAmt*2); } catch (e) {} }
      var sc = emProp(l, "scale"), s = emVec(emVal(sc || {}), [100,100]);
      var f = 1+(rnd()-0.5)*g.scaleVar/50;
      if (sc) { try { sc.setValue([s[0]*f, s[1]*f]); } catch (e2) {} }
      var opP = emProp(l, "opacity"); if (opP) { try { opP.setValue(55+rnd()*45); } catch (e3) {} }
    }
    if (g.style === 3) { try { l.fillColor = [g.colA, g.colB, g.colC, "#3CE8C3"][i%4]; } catch (e4) {} }
  });
  done("Randomized " + sel.length + " layers (seed " + g.seed + ").", g);
}
function engSeparate(c, g, op) {
  var sel = scopeLayers(c, g);
  if (op === 3) { emStatus(sel.length + " layers, padding " + Math.round(g.spacing) +
    "px. Simple push-apart stand-in, not physics."); return; }
  var pts = sel.map(function (l) { var p = emPos(l); return { l:l, x:p[0], y:p[1] }; });
  if (op === 2 || g.style === 2) {
    pts.forEach(function (pt, i) { var a = i/pts.length*Math.PI*2;
      pt.x = c.width/2+Math.cos(a)*g.spacing*3; pt.y = c.height/2+Math.sin(a)*g.spacing*2.1; });
  } else {
    for (var iter = 0; iter < 60; iter++) {
      for (var i = 0; i < pts.length; i++) for (var j = i+1; j < pts.length; j++) {
        var dx = pts[j].x-pts[i].x, dy = pts[j].y-pts[i].y;
        var d = Math.sqrt(dx*dx+dy*dy) || 0.01, min = g.spacing*1.7;
        if (d < min) { var push = (min-d)/2, ux = dx/d, uy = dy/d;
          pts[i].x -= ux*push; pts[i].y -= uy*push; pts[j].x += ux*push; pts[j].y += uy*push; }
      }
      pts.forEach(function (pt) { pt.x = emClamp(pt.x, 60, c.width-60);
        pt.y = emClamp(pt.y, 60, c.height-60); });
    }
  }
  pts.forEach(function (pt, i) { emSetPos(pt.l, pt.x, pt.y); animIn(c, pt.l, i, g, 2); });
  done("Separated " + sel.length + " layers.", g);
}
function engDelay(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var sel = scopeLayers(c, g), fd = c.frameDuration || 1/30, made = 0;
  sel.forEach(function (l) {
    for (var i = 1; i <= g.count; i++) {
      var d = l.duplicate(); d.name = l.name + " echo " + i;
      emShift(d, i * Math.max(1, g.stag) * fd * (g.style === 2 ? 2.2 : 1));
      var opP = emProp(d, "opacity");
      if (opP) { try { opP.setValue(g.opacity * Math.pow(1-g.amount/160, i)); } catch (e) {} }
      var sc = emProp(d, "scale"), s = emVec(emVal(sc || {}), [100,100]);
      var f = 1 - i*g.scaleVar/600;
      if (sc) { try { sc.setValue([s[0]*f, s[1]*f]); } catch (e2) {} }
      var p = emPos(d); emSetPos(d, p[0]-i*g.spacing*0.22, p[1]+i*g.spacing*0.1);
      made++;
    }
  });
  done("Built " + made + " delay echoes.", g);
}
function engFlowPath(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var sel = scopeLayers(c, g), n = sel.length;
  sel.forEach(function (l, i) {
    var a = n > 1 ? i/(n-1) : 0.5, x, y, rot = 0;
    if (g.style === 0) { var ang = Math.PI*(1.1-0.7*a); x = c.width/2+Math.cos(ang)*g.spacing*3.6;
      y = c.height*0.8-Math.sin(ang)*g.spacing*2.5; rot = (a-0.5)*64; }
    else if (g.style === 1) { x = c.width*(0.12+0.76*a); y = c.height/2+Math.sin(a*Math.PI*2.6)*g.amount*1.8;
      rot = Math.cos(a*Math.PI*2.6)*24; }
    else if (g.style === 2) { var ang2 = a*Math.PI*4.4, rr = g.spacing*(0.5+a*2.8);
      x = c.width/2+Math.cos(ang2)*rr; y = c.height/2+Math.sin(ang2)*rr*0.78; rot = a*500; }
    else { x = c.width*(0.12+0.76*a); y = c.height/2+Math.sin(a*Math.PI)*g.amount*2.4*(a<0.5?-1:1);
      rot = (a-0.5)*40; }
    emSetPos(l, x, y);
    var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue(rot); } catch (e) {} }
    animIn(c, l, i, g, 2);
    if (op === 2) { var pos = emProp(l, "position"), t0 = c.time || 0;
      emKey(pos, t0 + g.dur, [x, y]);
      emKey(pos, t0 + g.dur + Math.max(g.dur*3, 1.2), [x + g.spacing*0.8, y - g.amount*0.5]); }
  });
  done("Flowed " + n + " layers along " + CONFIG.styles[g.style] + ".", g);
}
function engNullRig(c, g, op) {
  if (op === 3) { emCopy(recipe(g, "expression follow with offset/delay")); done("Recipe copied.", g); return; }
  var sel = [];
  try { sel = emSel(c); } catch (e) {}
  if (CONFIG.name === "Faux Parent") {
    if (sel.length < 2) throw new Error("Select follower layer(s) plus the leader layer last.");
    var leader = sel[sel.length-1];
    sel.slice(0, -1).forEach(function (l, i) {
      var p = emPos(l), lp = emPos(leader);
      var code = "var L=thisComp.layer(\"" + leader.name + "\");" +
        (g.style === 2 ? "L.position.valueAtTime(Math.max(0,time-" + (g.stag*0.04).toFixed(2) + "))" : "L.position") +
        " + [" + Math.round(p[0]-lp[0]) + "," + Math.round(p[1]-lp[1]) + "];";
      if (g.style === 3) code = "var L=thisComp.layer(\"" + leader.name + "\"); [L.position[0]+" +
        Math.round(p[0]-lp[0]) + ", value[1]];";
      emExpr(emProp(l, "position"), code);
      if (g.style === 1) emExpr(emProp(l, "rotation"),
        "thisComp.layer(\"" + leader.name + "\").rotation + " + Math.round(g.rotAmt) + ";");
    });
    done("Faux-parented " + (sel.length-1) + " layers to " + leader.name + ".", g); return;
  }
  var master = emAddNull(c, "Power Null", c.width/2, c.height/2);
  if (op === 2 || g.style === 2) {
    var prev = master;
    for (var i = 0; i < Math.max(2, Math.round(g.count/2)); i++) {
      var link = emAddNull(c, "Chain Null " + (i+1), c.width/2+(i+1)*g.spacing, c.height/2);
      try { link.parent = prev; } catch (e) {} prev = link; }
  }
  if (g.style === 3) { var ro = emProp(master, "rotation"), t0 = c.time || 0;
    emKey(ro, t0, 0); emKey(ro, t0+Math.max(g.dur*6,2), 360); }
  sel.forEach(function (l, i) {
    if (g.style === 1) { var off = emAddNull(c, "Offset Null " + (i+1), emPos(l)[0], emPos(l)[1]);
      try { l.parent = off; off.parent = master; } catch (e) {} }
    else { try { l.parent = master; } catch (e2) {} }
  });
  animIn(c, master, 0, g, 2);
  done("Power Null created" + (sel.length ? ", " + sel.length + " layers parented." : "."), g);
}
// ---------- character ----------
function joint(c, name, x, y, col) {
  var l = emAddShape(c, "circle", name, x, y, 26, col || "#FF2E88"); return l; }
function limb(c, g, name, x, y, len, ang, col) {
  var l = boxBehind(c, name, x+Math.cos(ang)*len/2, y+Math.sin(ang)*len/2, len, Math.max(14, g.size*0.34), col, 98);
  var ro = emProp(l, "rotation"); if (ro) { try { ro.setValue(ang*180/Math.PI); } catch (e) {} }
  return l;
}
function engIK(c, g, op) {
  if (op === 3) { emCopy(recipe(g, "2-bone IK expression stand-in")); done("Recipe copied.", g); return; }
  var cx = c.width/2, cy = c.height/2, L = g.spacing*1.7;
  var root = joint(c, "IK Root", cx-L, cy, g.colA);
  var mid = joint(c, "IK Mid", cx, cy-g.amount*0.8, g.colB);
  var end = joint(c, "IK End", cx+L, cy, g.colC);
  var pole = joint(c, "IK Pole", cx, cy-g.spacing*1.8, "#3CE8C3");
  var upper = limb(c, g, "Upper Limb", cx-L, cy, L*1.08, -0.42, g.colB);
  var lower = limb(c, g, "Lower Limb", cx, cy-g.amount*0.8, L*1.08, 0.42, g.colA);
  try { mid.parent = root; end.parent = mid; upper.parent = root; lower.parent = mid; } catch (e) {}
  if (op === 2) { var t0 = c.time || 0, pos = emProp(end, "position");
    emKey(pos, t0, [cx+L, cy]); emKey(pos, t0+g.dur, [cx+L*0.45, cy-g.spacing*1.3]);
    emKey(pos, t0+g.dur*2, [cx+L, cy]);
    var ro = emProp(mid, "rotation");
    emKey(ro, t0, 0); emKey(ro, t0+g.dur, -g.rotAmt*2.4); emKey(ro, t0+g.dur*2, 0); }
  [root, mid, end, pole, upper, lower].forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("IK chain built (root/mid/end/pole). Expression stand-in, no solver.", g);
}
function engHands(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var cx = c.width/2, cy = c.height*0.58, made = [];
  var palm = emAddShape(c, "roundedSquare", "Palm", cx, cy, g.size*1.7, "#F2C49B"); made.push(palm);
  var curls = [0.1, 0.95, 0.15, 0.1, 0.85][g.style] || 0.1;
  if (op === 1) curls = [0.1,0.95,0.15,0.1,0.85][(g.style+1)%5];
  for (var f = 0; f < 5; f++) {
    var fx = cx + (f-2)*g.spacing*0.52, fy = cy-g.size*0.95;
    var spread = (f-2)*0.16;
    var segLen = g.size*(f===2?1.05:0.85);
    var px = fx, py = fy;
    for (var s = 0; s < 3; s++) {
      var ang = -Math.PI/2 + spread + curls*s*0.85;
      var seg = limb(c, g, "Finger " + (f+1) + "." + (s+1), px, py, segLen*0.62, ang, "#F2C49B");
      made.push(seg); made.push(joint(c, "Knuckle " + (f+1) + "." + (s+1), px, py, g.colA));
      px += Math.cos(ang)*segLen*0.62; py += Math.sin(ang)*segLen*0.62;
    }
  }
  if (op === 2 || g.style === 4) { var ro = emProp(palm, "rotation"), t0 = c.time || 0;
    for (var k = 0; k <= 4; k++) emKey(ro, t0+k*g.dur*0.5, (k%2? -1:1)*g.rotAmt); }
  made.forEach(function (l, i) { animIn(c, l, Math.floor(i/4), g, 2); });
  done("Hand rig built (" + CONFIG.styles[g.style] + " pose).", g);
}
function buildCharacter(c, g) {
  var cx = c.width/2, cy = c.height*0.52, u = g.size, made = [];
  var chibi = g.style === 1, robot = g.style === 3, stick = g.style === 2;
  var headR = u*(chibi?1.5:1.0);
  var head = emAddShape(c, robot?"roundedSquare":"circle", "Head", cx, cy-u*2.1, headR*1.5,
    robot ? "#C9D2DE" : "#F2C49B"); made.push(head);
  [-0.32,0.32].forEach(function (dx) {
    made.push(emAddShape(c, "circle", "Eye", cx+dx*headR, cy-u*2.2, u*0.2, g.colC)); });
  made.push(boxBehind(c, "Mouth", cx, cy-u*1.82, u*0.55, Math.max(4,u*0.08), g.colC, 100));
  var torso = boxBehind(c, "Torso", cx, cy-u*0.55, u*(stick?0.28:1.5), u*1.9, g.colA, 98); made.push(torso);
  [-1,1].forEach(function (side) {
    var arm = limb(c, g, side<0?"Arm L":"Arm R", cx+side*u*0.8, cy-u*1.25, u*1.7,
      side<0?2.45:0.7, g.colB); made.push(arm);
    made.push(joint(c, side<0?"Hand L":"Hand R", cx+side*u*1.85, cy-u*0.25, g.colA));
    var leg = limb(c, g, side<0?"Leg L":"Leg R", cx+side*u*0.42, cy+u*0.4, u*1.9, Math.PI/2+side*0.14, g.colC);
    made.push(leg);
    made.push(boxBehind(c, side<0?"Shoe L":"Shoe R", cx+side*u*0.72, cy+u*2.35, u*0.85, u*0.3, g.colC, 100));
  });
  var ctrl = emAddNull(c, "Character Control", cx, cy+u*2.6); made.push(ctrl);
  return made;
}
function engCharacter(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  if (CONFIG.name === "RIGOMATOR" && op === 0) {
    var sel = [];
    try { sel = emSel(c); } catch (e) {}
    if (sel.length) {
      var ctrl = emAddNull(c, "RIGOMATOR Control", c.width/2, c.height*0.85);
      sel.forEach(function (l, i) { var p = emPos(l);
        var j = joint(c, "Joint " + l.name, p[0], p[1], g.colA);
        try { l.parent = j; j.parent = ctrl; } catch (e2) {}
        animIn(c, j, i, g, 2); });
      done("Rigged " + sel.length + " named parts with joints + control.", g); return;
    }
  }
  var made = buildCharacter(c, g);
  var t0 = c.time || 0;
  made.forEach(function (l, i) {
    animIn(c, l, Math.floor(i/3), g, 2);
    if (op === 1) { var p = emPos(l), pos = emProp(l, "position");
      emKey(pos, t0+g.dur, [p[0], p[1]]);
      emKey(pos, t0+g.dur+1, [p[0], p[1]-g.amount*0.22]);
      emKey(pos, t0+g.dur+2, [p[0], p[1]]); }
  });
  if (op === 2) { var head = made[0], ro = emProp(head, "rotation");
    for (var k = 0; k <= 4; k++) emKey(ro, t0+k*0.45, (k%2?-1:1)*g.rotAmt*0.7); }
  done("Character built (" + made.length + " parts, pivots + control null).", g);
}
function engWalker(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var made = buildCharacter(c, g), t0 = c.time || 0;
  var cycle = g.style === 3 ? 0.55 : (g.style === 2 ? 1.7 : 1.0);
  var swing = g.style === 1 ? 42 : (g.style === 3 ? 52 : 34);
  made.forEach(function (l) {
    var ro = emProp(l, "rotation"); if (!ro) return;
    var phase = 0;
    if (l.name.indexOf("Leg L") >= 0 || l.name.indexOf("Arm R") >= 0) phase = 0;
    else if (l.name.indexOf("Leg R") >= 0 || l.name.indexOf("Arm L") >= 0) phase = Math.PI;
    else return;
    for (var k = 0; k <= 8; k++) {
      var tt = t0 + k*cycle/4;
      emKey(ro, tt, Math.sin(k*Math.PI/2+phase)*swing*(g.amount/60));
    }
  });
  var torso = made.filter(function (l) { return l.name === "Torso"; })[0];
  if (torso) { var p = emPos(torso), pos = emProp(torso, "position");
    for (var b = 0; b <= 8; b++) emKey(pos, t0+b*cycle/4, [p[0], p[1]-Math.abs(Math.sin(b*Math.PI/2))*g.amount*0.3]); }
  if (op === 2) for (var m = 0; m < 6; m++)
    boxBehind(c, "Contact Mark " + (m+1), c.width*0.2+m*c.width*0.12, c.height*0.86, 34, 7, g.colA, 90);
  boxBehind(c, "Ground Line", c.width/2, c.height*0.88, c.width*0.8, 5, g.colC, 80);
  done("Walk cycle keyframed (" + CONFIG.styles[g.style] + ", " + cycle + "s cycle).", g);
}
function engHeadRig(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var cx = c.width/2, cy = c.height/2, u = g.size, made = [];
  var head = emAddShape(c, "circle", "Head", cx, cy, u*2.6, "#F2C49B"); made.push(head);
  var eyes = [];
  [-0.4,0.4].forEach(function (dx) {
    var e = emAddShape(c, "circle", "Eye", cx+dx*u, cy-u*0.25, u*0.34, g.colC);
    eyes.push(e); made.push(e); });
  var mouth = boxBehind(c, "Mouth", cx, cy+u*0.62, u*0.9, Math.max(5,u*0.1), g.colC, 100); made.push(mouth);
  var turn = emAddNull(c, "Head Turn", cx, cy), tilt = emAddNull(c, "Head Tilt", cx, cy);
  made.push(turn); made.push(tilt);
  try { head.parent = tilt; eyes.forEach(function (e){ e.parent = turn; }); mouth.parent = turn; } catch (e2) {}
  var t0 = c.time || 0;
  if (op === 1 || g.style === 3) {
    var pos = emProp(turn, "position");
    [[0,0],[1,-0.6],[2,0.6],[3,0]].forEach(function (kf) {
      emKey(pos, t0+kf[0]*g.dur, [cx+kf[1]*g.amount*1.4, cy+Math.abs(kf[1])*g.amount*0.3]); });
    var ro = emProp(tilt, "rotation");
    emKey(ro, t0, 0); emKey(ro, t0+g.dur, -g.rotAmt); emKey(ro, t0+g.dur*2, g.rotAmt); emKey(ro, t0+g.dur*3, 0);
  }
  if (op === 2) eyes.forEach(function (e) { var sc = emProp(e, "scale");
    for (var k = 0; k < 4; k++) { emKey(sc, t0+k*1.1, [100,100]);
      emKey(sc, t0+k*1.1+0.09, [100,8]); emKey(sc, t0+k*1.1+0.18, [100,100]); } });
  made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("Head rig built (turn/tilt nulls, eyes, mouth).", g);
}
// ---------- charts / maps / tables ----------
function chartData(g) { var nums = parseNums(g.text);
  if (!nums.length) nums = [42,68,35,90,57,74];
  return nums.slice(0, 16); }
function engChart(c, g, op) {
  var data = chartData(g);
  if (op === 3) { emCopy(CONFIG.name + " data: " + data.join(", ")); done("Chart data copied.", g); return; }
  var made = [], cols = [g.colA, g.colB, g.colC, "#3CE8C3", "#FF2E88", "#FFC933"];
  var maxV = Math.max.apply(null, data.concat([1]));
  var total = data.reduce(function (a,b){return a+b;}, 0) || 1;
  var W = c.width*0.72, H = c.height*0.58, x0 = c.width*0.14, y0 = c.height*0.78;
  var name = CONFIG.name;
  if (name === "Easy Pie Chart" || (name === "Infocharts Creator" && g.style === 0)) {
    var cx = c.width/2, cy = c.height/2, R = Math.min(c.width,c.height)*0.3, ang = -90;
    data.forEach(function (v, i) {
      var sweep = v/total*360, mid = (ang+sweep/2)*Math.PI/180;
      var explode = (op === 1 || g.style === 2) ? g.spacing*0.35 : 0;
      var wx = cx+Math.cos(mid)*(R*0.52+explode), wy = cy+Math.sin(mid)*(R*0.52+explode);
      var wedge = emAddShape(c, "circle", "Slice " + (i+1), wx, wy, R*(0.55+sweep/360*0.9), cols[i%cols.length]);
      made.push(wedge);
      var pct = Math.round(v/total*100);
      made.push(emAddText(c, pct + "%", "Slice Label " + (i+1),
        cx+Math.cos(mid)*(R+46), cy+Math.sin(mid)*(R+46), g.fontSize*0.62, g.colC));
      ang += sweep;
    });
    if (g.style === 1 || g.style === 3)
      made.push(emAddShape(c, "circle", "Donut Hole", cx, cy, R*0.85, "#FFFFFF"));
  } else if (name === "The Parliament") {
    var seats = data.reduce(function(a,b){return a+b;},0);
    var perRow = Math.ceil(Math.sqrt(seats)*1.9), idx = 0;
    data.forEach(function (v, pi) {
      for (var s = 0; s < v; s++) {
        var row = Math.floor(idx/perRow), colI = idx%perRow;
        var a = Math.PI*(1-colI/Math.max(1,perRow-1));
        var rr = g.spacing*(1.1+row*0.52);
        made.push(emAddShape(c, "circle", "Seat", c.width/2+Math.cos(a)*rr*1.55,
          c.height*0.8-Math.sin(a)*rr, Math.max(9,g.size*0.34), cols[pi%cols.length]));
        idx++;
      }
      made.push(emAddText(c, String(v), "Party Count " + (pi+1),
        c.width*0.16+pi*c.width*0.17, c.height*0.9, g.fontSize*0.7, cols[pi%cols.length]));
    });
    if (op === 2 || g.style === 2)
      made.push(boxBehind(c, "Majority Line", c.width/2, c.height*0.52, 5, c.height*0.5, g.colC, 90));
  } else if (name === "Dynamic Line Chart") {
    made.push(boxBehind(c, "Chart Baseline", c.width/2, y0, W, 4, g.colC, 85));
    var pts = data.map(function (v, i) {
      return [x0 + (data.length>1 ? i/(data.length-1) : 0.5)*W, y0 - v/maxV*H]; });
    pts.forEach(function (pt, i) {
      if (i > 0) { var prev = pts[i-1];
        var mx = (pt[0]+prev[0])/2, my = (pt[1]+prev[1])/2;
        var len = Math.sqrt(Math.pow(pt[0]-prev[0],2)+Math.pow(pt[1]-prev[1],2));
        var seg = boxBehind(c, "Line Seg " + i, mx, my, len, Math.max(4,g.size*0.1), g.colA, 100);
        var ro = emProp(seg, "rotation");
        if (ro) { try { ro.setValue(Math.atan2(pt[1]-prev[1], pt[0]-prev[0])*180/Math.PI); } catch (e) {} }
        made.push(seg);
        if (g.style === 1) made.push(boxBehind(c, "Area Fill", mx, (my+y0)/2,
          Math.abs(pt[0]-prev[0]), Math.max(4,y0-my), g.colB, 34));
      }
      made.push(emAddShape(c, "circle", "Data Point " + (i+1), pt[0], pt[1], Math.max(13,g.size*0.4), g.colB));
      made.push(emAddText(c, String(data[i]), "Value " + (i+1), pt[0], pt[1]-34, g.fontSize*0.52, g.colC));
    });
  } else if (name === "AEInfoGraphics 2" && g.style === 1) {
    data.slice(0,4).forEach(function (v, i) {
      var cx2 = c.width*(0.2+i*0.2), cy2 = c.height/2;
      made.push(emAddShape(c, "circle", "Ring Track", cx2, cy2, g.size*2.1, "#E4EAF2"));
      made.push(emAddShape(c, "circle", "Ring Value", cx2, cy2, g.size*2.1*emClamp(v/100,0.08,1), cols[i%cols.length]));
      made.push(emAddShape(c, "circle", "Ring Hole", cx2, cy2, g.size*1.35, "#FFFFFF"));
      made.push(emAddText(c, v + "%", "Ring Label", cx2, cy2, g.fontSize*0.72, g.colC));
    });
  } else { // bars / columns / funnel / ranking / stat blocks
    var horizontal = (name === "Chartist" && g.style === 0) || g.style === 3 ||
      (name === "Infocharts Creator" && (g.style === 2 || g.style === 3));
    made.push(boxBehind(c, "Chart Baseline", horizontal ? x0 : c.width/2,
      horizontal ? c.height/2 : y0, horizontal ? 4 : W, horizontal ? H : 4, g.colC, 85));
    data.forEach(function (v, i) {
      var frac = v/maxV, bw, bh, bx, by;
      if (horizontal) { bw = frac*W*0.92; bh = Math.min(g.size*0.85, H/data.length*0.68);
        bx = x0+bw/2; by = c.height*0.24 + i*(H/data.length) + bh/2; }
      else { bw = Math.min(g.size*1.15, W/data.length*0.66); bh = Math.max(8, frac*H);
        bx = x0 + (i+0.5)*(W/data.length); by = y0-bh/2; }
      var bar = boxBehind(c, "Bar " + (i+1), bx, by, bw, bh, cols[i%cols.length], 97);
      made.push(bar);
      made.push(emAddText(c, String(v), "Bar Value " + (i+1),
        horizontal ? bx+bw/2+36 : bx, horizontal ? by : by-bh/2-30, g.fontSize*0.55, g.colC));
      var sc = emProp(bar, "scale"), t0 = c.time || 0;
      emKey(sc, t0+i*g.stag*(c.frameDuration||1/30), horizontal ? [0,100] : [100,0]);
      emKey(sc, t0+i*g.stag*(c.frameDuration||1/30)+g.dur, [100,100]);
    });
  }
  if (op === 2 && name !== "The Parliament")
    made.push(emAddText(c, emLines(g.text)[0] || CONFIG.name, "Chart Title",
      c.width/2, c.height*0.1, g.fontSize*0.85, g.colC));
  made.forEach(function (l, i) { if (l.name.indexOf("Bar ") !== 0) animIn(c, l, Math.floor(i/2), g, 2); });
  done("Built " + CONFIG.styles[g.style] + " from " + data.length + " values.", g);
}
function engMap(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Recipe copied.", g); return; }
  var lines = emLines(g.text); if (!lines.length) lines = ["SEOUL","TOKYO","OSAKA"];
  var made = [], rnd = emRand(g.seed);
  made.push(boxBehind(c, "Map Stage", c.width/2, c.height/2, c.width*0.86, c.height*0.76, "#DCE8F5", 96));
  for (var b = 0; b < 7; b++) {
    var bx = c.width*(0.16+rnd()*0.68), by = c.height*(0.2+rnd()*0.6);
    made.push(boxBehind(c, "Land Block " + (b+1), bx, by,
      g.spacing*(1+rnd()*1.8), g.spacing*(0.7+rnd()*1.2), b%2 ? "#B9D2A8" : "#A8C69A", 92));
  }
  var pts = lines.map(function (ln, i) {
    var a = lines.length > 1 ? i/(lines.length-1) : 0.5;
    return [c.width*(0.18+0.64*a), c.height*(0.66-0.38*Math.sin(a*Math.PI))]; });
  pts.forEach(function (pt, i) {
    if (i > 0) { var prev = pts[i-1];
      var len = Math.sqrt(Math.pow(pt[0]-prev[0],2)+Math.pow(pt[1]-prev[1],2));
      var seg = boxBehind(c, "Route Seg " + i, (pt[0]+prev[0])/2, (pt[1]+prev[1])/2, len, 6, g.colA, 95);
      var ro = emProp(seg, "rotation");
      if (ro) { try { ro.setValue(Math.atan2(pt[1]-prev[1], pt[0]-prev[0])*180/Math.PI); } catch (e) {} }
      made.push(seg); }
    made.push(emAddShape(c, "circle", "Pin " + lines[i], pt[0], pt[1], Math.max(18,g.size*0.55), g.colA));
    made.push(emAddShape(c, "circle", "Pin Core", pt[0], pt[1], Math.max(8,g.size*0.24), "#FFFFFF"));
    made.push(emAddText(c, lines[i], "Map Label " + lines[i], pt[0], pt[1]-44, g.fontSize*0.6, g.colC));
  });
  made.forEach(function (l, i) { animIn(c, l, Math.floor(i/3), g, 2); });
  if (op === 1) { var cam = emAddNull(c, "Map Zoom", c.width/2, c.height/2);
    var sc = emProp(cam, "scale"), t0 = c.time || 0;
    emKey(sc, t0, [100,100]); emKey(sc, t0+Math.max(g.dur*4,1.6), [100+g.amount,100+g.amount]); }
  done("Schematic map built with " + lines.length + " locations (no real geodata).", g);
}
function engTable(c, g, op) {
  var lines = emLines(g.text);
  if (op === 3) { emCopy(lines.join(String.fromCharCode(10))); done("Table data copied.", g); return; }
  var rows = lines.map(function (ln) { return ln.split("|").map(function (s){return s.trim();}); });
  var colsN = Math.max.apply(null, rows.map(function(r){return r.length;}));
  var W = c.width*0.8, rowH = Math.min(g.size*1.05, c.height*0.7/Math.max(1,rows.length));
  var x0 = c.width/2-W/2, y0 = c.height/2-(rows.length*rowH)/2, made = [];
  rows.forEach(function (row, r) {
    var isHead = r === 0;
    var bg = boxBehind(c, "Table Row " + (r+1), c.width/2, y0+rowH*(r+0.5), W, rowH-4,
      isHead ? g.colC : (r%2 ? "#EEF3F9" : "#FFFFFF"), 97);
    made.push(bg);
    row.forEach(function (cell, ci) {
      made.push(emAddText(c, cell, "Cell " + r + "," + ci,
        x0 + (ci+0.5)*(W/colsN), y0+rowH*(r+0.5), g.fontSize*0.58,
        isHead ? "#FFFFFF" : g.colC)); });
  });
  made.forEach(function (l, i) { animIn(c, l, Math.floor(i/(colsN+1)), g, 1); });
  done("Built table " + rows.length + "x" + colsN + ".", g);
}
function engWordCloud(c, g, op) {
  var words = splitWords(String(g.text || "").toLowerCase().split(",").join(" ").split(".").join(" "));
  var freq = {}; words.forEach(function (w) { freq[w] = (freq[w]||0)+1; });
  var list = Object.keys(freq).sort(function (a,b){ return freq[b]-freq[a]; }).slice(0, 28);
  if (op === 3) { emCopy(list.map(function(w){return w+": "+freq[w];}).join(String.fromCharCode(10)));
    done("Word frequencies copied.", g); return; }
  var maxF = Math.max.apply(null, list.map(function(w){return freq[w];}).concat([1]));
  var cols = [g.colA, g.colB, g.colC, "#3CE8C3", "#FF2E88"];
  var made = [];
  list.forEach(function (w, i) {
    var frac = freq[w]/maxF, x, y;
    if (g.style === 1) { var colsN = 4;
      x = c.width*(0.2+(i%colsN)*0.2); y = c.height*(0.2+Math.floor(i/colsN)*0.13); }
    else if (g.style === 3) { x = c.width/2; y = c.height*0.16+i*c.height*0.055; }
    else { var a = i*2.399963, rr = Math.sqrt(i+0.5)*g.spacing*0.78;
      x = c.width/2+Math.cos(a)*rr*1.35; y = c.height/2+Math.sin(a)*rr*0.85; }
    var l = emAddText(c, w, "Cloud " + w, x, y, g.fontSize*(0.45+frac*1.25), cols[i%cols.length]);
    var ro = emProp(l, "rotation");
    if (ro && g.style !== 3) { try { ro.setValue((i%3-1)*g.rotAmt*0.5); } catch (e) {} }
    made.push(l);
  });
  made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("Word cloud: " + list.length + " words by frequency.", g);
}
function engRulers(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Measure recipe copied.", g); return; }
  var made = [], step = Math.max(10, g.spacing);
  for (var x = step; x < c.width; x += step) {
    var major = Math.round(x/step) % 5 === 0;
    made.push(boxBehind(c, "Ruler Tick", x, major?16:9, 2, major?32:18, g.colA, 90));
    if (major) made.push(emAddText(c, String(Math.round(x)), "Ruler Num", x, 44, 17, g.colC));
  }
  for (var y = step; y < c.height; y += step) {
    var majorY = Math.round(y/step) % 5 === 0;
    made.push(boxBehind(c, "Ruler Tick Y", majorY?16:9, y, majorY?32:18, 2, g.colA, 90));
    if (majorY) made.push(emAddText(c, String(Math.round(y)), "Ruler Num Y", 48, y, 17, g.colC));
  }
  if (op === 1 || op === 2) {
    var sel = scopeLayers(c, g);
    sel.forEach(function (l, i) { var p = emPos(l);
      made.push(boxBehind(c, "Dim W", p[0], p[1]-g.size*1.3, g.spacing*2.4, 4, g.colB, 95));
      made.push(emAddText(c, Math.round(p[0]) + ", " + Math.round(p[1]), "Dim Label",
        p[0], p[1]-g.size*1.3-26, g.fontSize*0.5, g.colC)); });
  }
  done("Rulers added (" + Math.round(step) + "px ticks).", g);
}
// ---------- captions ----------
function engCaption(c, g, op) {
  if (op === 3) { emCopy(recipe(g, "paste transcript/SRT; no speech recognition"));
    done("Caption recipe copied. Note: no ASR - paste text/SRT.", g); return; }
  var cues = parseSRT(g.text);
  var hasTimes = cues.length && cues[0].a !== null;
  if (!hasTimes) cues = emLines(g.text).map(function (ln) { return { a:null, b:null, text:ln }; });
  if (!cues.length) cues = [{ a:null, b:null, text:CONFIG.sample }];
  var vertical = CONFIG.name === "Social Media Video Captions" || g.preset === 11;
  var baseY = vertical ? c.height*0.68 : c.height*0.82;
  var made = [], tCursor = c.time || 0;
  cues.forEach(function (cue, i) {
    var words = splitWords(cue.text);
    var start = hasTimes ? cue.a : tCursor;
    var dur = hasTimes ? Math.max(0.4, cue.b-cue.a) : Math.max(0.9, words.length*0.34);
    tCursor = start + dur + 0.12;
    var isSpeaker = cue.text.indexOf(":") > 1 && cue.text.indexOf(":") < 14;
    var txtCol = isSpeaker && g.style === 2 ? g.colB : "#FFFFFF";
    if (g.box) {
      var bw = Math.min(c.width*0.88, Math.max(220, cue.text.length*g.fontSize*0.5));
      var bx = boxBehind(c, "Caption Box " + (i+1), c.width/2, baseY, bw, g.fontSize*1.6,
        g.style === 3 ? g.colA : "#000000", g.style === 3 ? 92 : 58);
      try { bx.inPoint = start; bx.outPoint = start+dur; } catch (e) {}
      made.push(bx);
    }
    if (g.style === 0 && words.length > 1 && CONFIG.name !== "QuickCaption") {
      // word-by-word highlight: full line + highlighted word layers
      var line = emAddText(c, cue.text.toUpperCase(), "Caption " + (i+1),
        c.width/2, baseY, g.fontSize, txtCol);
      try { line.inPoint = start; line.outPoint = start+dur; } catch (e2) {}
      made.push(line);
      words.forEach(function (w, wi) {
        var hl = emAddText(c, w.toUpperCase(), "Highlight " + (i+1) + "." + (wi+1),
          c.width/2 + (wi-(words.length-1)/2)*g.fontSize*1.15, baseY-g.fontSize*1.15,
          g.fontSize*0.92, g.colA);
        var ws = start + dur*wi/words.length;
        try { hl.inPoint = ws; hl.outPoint = ws + dur/words.length; } catch (e3) {}
        animIn(c, hl, 0, g, 2); made.push(hl);
      });
    } else {
      var l = emAddText(c, g.style === 3 ? cue.text : cue.text.toUpperCase(),
        "Caption " + (i+1), c.width/2, baseY, g.fontSize, txtCol);
      try { l.inPoint = start; l.outPoint = start+dur; } catch (e4) {}
      var pos = emProp(l, "position"), p = emPos(l);
      if (g.style === 0) { emKey(pos, start, [p[0], p[1]+g.amount]); emKey(pos, start+g.dur*0.6, [p[0], p[1]]); }
      var opP = emProp(l, "opacity");
      emKey(opP, start, 0); emKey(opP, start+Math.min(0.25, dur*0.3), g.opacity);
      emKey(opP, start+dur-Math.min(0.2, dur*0.25), g.opacity); emKey(opP, start+dur, 0);
      var sc = emProp(l, "scale");
      emKey(sc, start, [72,72]); emKey(sc, start+g.dur*0.55, [108,108]); emKey(sc, start+g.dur*0.8, [100,100]);
      made.push(l);
    }
    if (op === 2 && CONFIG.name === "VoxMark") {
      try { c.addMarker(start, cue.text.substring(0, 32), g.colA); } catch (e5) {}
    }
  });
  if (CONFIG.name === "Social Media Video Captions" && (op === 1 || g.style === 2)) {
    var total = tCursor - (c.time || 0);
    var bar = boxBehind(c, "Caption Progress", c.width*0.06, c.height*0.965, 8, 10, g.colA, 100);
    var sc2 = emProp(bar, "scale"), pos2 = emProp(bar, "position"), t0 = c.time || 0;
    emKey(sc2, t0, [100,100]); emKey(sc2, t0+Math.max(total,1), [c.width*11,100]);
    emKey(pos2, t0, [c.width*0.06, c.height*0.965]);
    emKey(pos2, t0+Math.max(total,1), [c.width*0.5, c.height*0.965]);
    made.push(bar);
  }
  done("Built " + cues.length + " captions" + (hasTimes ? " from SRT timings." : " (timed by word count).") +
    " No speech recognition - paste transcript/SRT.", g);
}
// ---------- broadcast / social / wedding ----------
function lowerThird(c, g, title, sub, y, colMain) {
  var made = [];
  var bar = boxBehind(c, "Lower Third Bar", c.width*0.3, y, c.width*0.52, g.fontSize*1.9, colMain, 94);
  var accent = boxBehind(c, "Lower Third Accent", c.width*0.045, y, 14, g.fontSize*1.9, g.colA, 100);
  var t = emAddText(c, title, "Lower Third Title", c.width*0.32, y-g.fontSize*0.38, g.fontSize*0.92, "#FFFFFF");
  var s = emAddText(c, sub, "Lower Third Sub", c.width*0.32, y+g.fontSize*0.48, g.fontSize*0.55, "#E4EAF2");
  made = [bar, accent, t, s];
  made.forEach(function (l, i) { animIn(c, l, i, g, 1); });
  return made;
}
function engBroadcast(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Pack recipe copied.", g); return; }
  var lines = emLines(g.text);
  var title = lines[0] || CONFIG.name, sub = lines[1] || "";
  var made = [];
  if (g.style === 2 && CONFIG.name === "Blueprint") { // ticker
    var band = boxBehind(c, "Ticker Band", c.width/2, c.height*0.93, c.width, g.fontSize*1.15, g.colC, 96);
    var tick = emAddText(c, (title + "  +++  " + sub + "  +++  " + title + "  +++  " + sub + "  +++  " + title + "  +++  "), "Ticker Text",
      c.width*0.75, c.height*0.93, g.fontSize*0.62, "#FFFFFF");
    var pos = emProp(tick, "position"), t0 = c.time || 0;
    emKey(pos, t0, [c.width*0.85, c.height*0.93]);
    emKey(pos, t0+Math.max(g.dur*14, 6), [-c.width*0.35, c.height*0.93]);
    made = [band, tick];
    made = made.concat(lowerThird(c, g, title, sub, c.height*0.74, g.colB));
  } else if (CONFIG.name === "Game Zone") {
    if (g.style === 3) { // countdown
      for (var n = 3; n >= 1; n--) {
        var num = emAddText(c, String(n), "Countdown " + n, c.width/2, c.height/2, g.fontSize*3.2, g.colA);
        try { num.inPoint = (c.time||0)+(3-n)*g.dur*1.4; num.outPoint = (c.time||0)+(4-n)*g.dur*1.4; } catch (e) {}
        animIn(c, num, 0, g, 2); made.push(num); }
      var go = emAddText(c, "GO!", "Countdown GO", c.width/2, c.height/2, g.fontSize*3.2, "#3CE8C3");
      try { go.inPoint = (c.time||0)+3*g.dur*1.4; } catch (e2) {}
      animIn(c, go, 0, g, 2); made.push(go);
    } else {
      var left = boxBehind(c, "Versus Left", c.width*0.26, c.height/2, c.width*0.44, c.height*0.52, g.colB, 94);
      var right = boxBehind(c, "Versus Right", c.width*0.74, c.height/2, c.width*0.44, c.height*0.52, g.colA, 94);
      var vs = emAddShape(c, "circle", "VS Badge", c.width/2, c.height/2, g.size*1.5, "#FFFFFF");
      var vsT = emAddText(c, "VS", "VS Text", c.width/2, c.height/2, g.fontSize*1.1, g.colC);
      var lt = emAddText(c, title.split("VS")[0].trim() || "PLAYER ONE", "Player L",
        c.width*0.26, c.height*0.42, g.fontSize, "#FFFFFF");
      var rt = emAddText(c, (title.split("VS")[1] || "PLAYER TWO").trim(), "Player R",
        c.width*0.74, c.height*0.42, g.fontSize, "#FFFFFF");
      made = [left, right, vs, vsT, lt, rt];
      made = made.concat(lowerThird(c, g, sub || "ROUND 3", "Best of five", c.height*0.86, g.colC));
      made.forEach(function (l, i) { animIn(c, l, i, g, i<2 ? 1 : 2); });
    }
  } else if (CONFIG.name === "ToonShow") {
    var burst = emAddShape(c, "star", "Starburst", c.width*0.78, c.height*0.24, g.size*2.6, g.colA);
    var card = boxBehind(c, "Toon Title Card", c.width/2, c.height*0.42, c.width*0.66, g.fontSize*2.6, g.colB, 96);
    var tt = emAddText(c, title, "Toon Title", c.width/2, c.height*0.42, g.fontSize*1.7, "#FFFFFF");
    var bubble = emAddShape(c, "roundedSquare", "Speech Bubble", c.width*0.24, c.height*0.68, g.size*2.2, "#FFFFFF");
    var bt = emAddText(c, sub || "Let's go!", "Bubble Text", c.width*0.24, c.height*0.68, g.fontSize*0.66, g.colC);
    made = [burst, card, tt, bubble, bt];
    made = made.concat(lowerThird(c, g, title, sub, c.height*0.86, g.colC));
    made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  } else {
    made = lowerThird(c, g, title, sub, c.height*0.8, g.colC);
    if (g.style === 1) { // scorebug
      var bug = boxBehind(c, "Scorebug", c.width*0.16, c.height*0.1, c.width*0.26, g.fontSize*1.25, g.colC, 94);
      var bugT = emAddText(c, title.substring(0, 18), "Scorebug Text", c.width*0.16, c.height*0.1,
        g.fontSize*0.58, "#FFFFFF");
      made.push(bug); made.push(bugT); animIn(c, bug, 0, g, 1); animIn(c, bugT, 1, g, 1);
    }
    if (g.style === 3) { // full frame panel
      var panel = boxBehind(c, "Info Panel", c.width*0.72, c.height*0.44, c.width*0.42, c.height*0.62, g.colB, 94);
      made.push(panel); animIn(c, panel, 0, g, 1);
      lines.forEach(function (ln, i) {
        var lt2 = emAddText(c, ln, "Panel Line " + (i+1), c.width*0.72,
          c.height*0.24+i*g.fontSize*1.25, g.fontSize*0.72, "#FFFFFF");
        made.push(lt2); animIn(c, lt2, i+1, g, 1); });
    }
  }
  done("Built " + CONFIG.name + " pack (" + CONFIG.styles[g.style] + ", " + made.length + " layers).", g);
}
function engSocial(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Kit recipe copied.", g); return; }
  var lines = emLines(g.text), made = [];
  if (g.style === 1) { // end screen
    made.push(boxBehind(c, "End Screen BG", c.width/2, c.height/2, c.width*0.94, c.height*0.9, g.colC, 92));
    [-0.24, 0.24].forEach(function (dx, i) {
      made.push(boxBehind(c, "End Card " + (i+1), c.width*(0.5+dx), c.height*0.44,
        c.width*0.4, c.height*0.42, "#FFFFFF", 96));
      made.push(emAddText(c, i ? "Watch Next" : "Latest Video", "End Label",
        c.width*(0.5+dx), c.height*0.7, g.fontSize*0.62, "#FFFFFF")); });
    made.push(emAddShape(c, "circle", "Channel Avatar", c.width/2, c.height*0.82, g.size*1.3, g.colA));
  } else if (g.style === 2) {
    made.push(boxBehind(c, "Chapter Card", c.width/2, c.height/2, c.width*0.62, g.fontSize*3.1, g.colC, 94));
    made.push(emAddText(c, lines[0] || "CHAPTER 1", "Chapter Title", c.width/2, c.height/2-g.fontSize*0.5,
      g.fontSize*1.3, "#FFFFFF"));
    made.push(emAddText(c, lines[1] || "", "Chapter Sub", c.width/2, c.height/2+g.fontSize*0.7,
      g.fontSize*0.62, g.colA));
  } else {
    var btn = boxBehind(c, "Subscribe Button", c.width*0.8, c.height*0.88, c.width*0.3, g.fontSize*1.35, "#E64533", 100);
    var bt = emAddText(c, "SUBSCRIBE", "Subscribe Text", c.width*0.8, c.height*0.88, g.fontSize*0.72, "#FFFFFF");
    var bell = emAddShape(c, "circle", "Bell", c.width*0.62, c.height*0.88, g.size*0.85, g.colA);
    made = [btn, bt, bell];
    var sc = emProp(btn, "scale"), t0 = c.time || 0;
    emKey(sc, t0+g.dur, [100,100]); emKey(sc, t0+g.dur+0.28, [112,112]); emKey(sc, t0+g.dur+0.56, [100,100]);
    if (g.style === 3) {
      made.push(emAddText(c, "Like  |  Comment  |  Share", "Engage Prompt",
        c.width*0.3, c.height*0.88, g.fontSize*0.66, "#FFFFFF"));
      made.push(boxBehind(c, "Engage Bar", c.width*0.3, c.height*0.88, c.width*0.42, g.fontSize*1.2, g.colC, 82));
    }
    made = made.concat(lowerThird(c, g, lines[0] || "SUBSCRIBE", lines[1] || "", c.height*0.72, g.colC));
  }
  made.forEach(function (l, i) { animIn(c, l, i, g, 2); });
  done("Built YouTube kit (" + CONFIG.styles[g.style] + ").", g);
}
function engWedding(c, g, op) {
  if (op === 3) { emCopy(recipe(g)); done("Wedding recipe copied.", g); return; }
  var lines = emLines(g.text);
  var names = lines[0] || "Emma & James", date = lines[1] || "";
  var made = [], gold = "#C9A227";
  var amp = names.indexOf("&") >= 0 ? names.split("&") : [names, ""];
  var n1 = emAddText(c, amp[0].trim(), "Name One", c.width/2, c.height*0.4, g.fontSize*1.9, g.colC);
  var ampL = emAddText(c, "&", "Ampersand", c.width/2, c.height*0.52, g.fontSize*1.2, gold);
  var n2 = emAddText(c, (amp[1]||"").trim(), "Name Two", c.width/2, c.height*0.64, g.fontSize*1.9, g.colC);
  made = [n1, ampL, n2];
  [-1,1].forEach(function (side) {
    made.push(boxBehind(c, "Flourish Rule", c.width/2+side*c.width*0.17, c.height*0.52,
      c.width*0.2, 3, gold, 95));
    made.push(emAddShape(c, "diamond", "Flourish Gem", c.width/2+side*c.width*0.285,
      c.height*0.52, 15, gold));
  });
  if (date) made.push(emAddText(c, date, "Wedding Date", c.width/2, c.height*0.78, g.fontSize*0.78, gold));
  if (g.style === 1) made.push(emAddText(c, "SAVE THE DATE", "Save The Date",
    c.width/2, c.height*0.24, g.fontSize*0.72, g.colC));
  if (g.style === 2) {
    var mono = (amp[0].trim()[0]||"E") + " & " + ((amp[1]||"J").trim()[0]||"J");
    made.push(emAddShape(c, "circle", "Monogram Ring", c.width/2, c.height*0.2, g.size*1.7, gold));
    made.push(emAddText(c, mono, "Monogram", c.width/2, c.height*0.2, g.fontSize*0.8, "#FFFFFF"));
  }
  made.forEach(function (l, i) { animIn(c, l, i, g, 4); });
  done("Wedding titles built for " + names + ".", g);
}
var ENGINES = { shapes:engShapes, animate:engAnimate, layers:engLayers, layout:engLayout,
  textfix:engTextFix, typeanim:engTypeAnim, pathtext:engPathText, credits:engCredits,
  parallax:engParallax, bento:engBento, iso:engIso, ui:engUI, safearea:engSafeArea,
  randomize:engRandomize, separate:engSeparate, delay:engDelay, flowpath:engFlowPath,
  nullrig:engNullRig, ik:engIK, hands:engHands, character:engCharacter, walker:engWalker,
  headrig:engHeadRig, chart:engChart, map:engMap, table:engTable, wordcloud:engWordCloud,
  rulers:engRulers, caption:engCaption, broadcast:engBroadcast, social:engSocial, wedding:engWedding };
function runOp(op) {
  var c = emComp(), g = cfg();
  var fn = ENGINES[CONFIG.engine];
  if (!fn) throw new Error("Unknown engine " + CONFIG.engine);
  fn(c, g, op);
}

var act0 = withUndo("Social Media Safe Area Tool", function () { runOp(0); });
var act1 = withUndo("Social Media Safe Area Tool", function () { runOp(1); });
var act2 = withUndo("Social Media Safe Area Tool", function () { runOp(2); });
var act3 = withUndo("Social Media Safe Area Tool", function () { runOp(3); });

// Vendor differentiation: audit/report/info actions are not report-only.
// After the original report runs, the matching layers are auto-selected
// (manual selection stays a refinement) and the report is copied.
function __vdLayers(c){
  try{ if(c.allLayers) return c.allLayers.slice(); }catch(e){}
  try{ if(c.layers&&c.layers.toArray) return c.layers.toArray(); }catch(e2){}
  var out=[]; for(var i=1;i<=(c.numLayers||0);i++){ try{ out.push(c.layer(i)); }catch(e3){} } return out;
}
function __vdMatch(l,kind){
  try{
    if(kind==="text") return l.type==="text"||!!l.sourceText;
    if(kind==="audio") return !!(l.audioLevels||l.audioLevel||l.type==="audio");
    if(kind==="shape") return l.type==="shape"||!!l.shape;
    if(kind==="null") return !!l.nullLayer||l.type==="null";
    if(kind==="camera") return l.type==="camera"||!!l.camera;
    if(kind==="mask"){ var m=l.masks||l.mask; return !!m&&((m.numProperties||m.length||0)>0); }
    if(kind==="effect"){ var e=l.effects; return !!e&&((e.numProperties||e.length||0)>0); }
    if(kind==="key"){ var names=["position","scale","rotation","opacity","anchorPoint"];
      for(var i=0;i<names.length;i++){ var p=l[names[i]]; if(p&&(p.numKeys||0)>0) return true; } return false; }
    if(kind==="marker") return !!(l.marker||l.markers);
    return true;
  }catch(e){ return kind==="all"||kind==="layer"; }
}
function __vdAct(kind,label){
  try{
    var c=app.project&&app.project.activeItem; if(!c) return;
    var all=__vdLayers(c), hit=all.filter(function(l){ return __vdMatch(l,kind); });
    if(!hit.length) hit=all;
    all.forEach(function(l){ try{ l.selected=hit.indexOf(l)>=0; }catch(e){} });
    var txt=""; try{ txt=String(ui.get("status")||ui.get("v3Status")||""); }catch(e2){}
    if(!txt||txt==="undefined"||txt==="null") txt=label+": "+hit.length+" layer(s): "+hit.map(function(l){ return l.name; }).join(", ");
    try{ clipboard.writeText(txt); }catch(e3){}
    var msg=txt+"  [auto-selected "+hit.length+" matching layer(s); report copied]";
    try{ ui.setText("status",msg); }catch(e4){}
    try{ ui.setText("v3Status",msg); }catch(e5){}
  }catch(e6){}
}
(function(){ var __orig=act1; act1=function(){ __orig(); __vdAct("all","Social Media Safe Area Tool Check Selection"); }; })();
