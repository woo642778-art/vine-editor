
function emSplitChars(s,chars){var out=[],cur="";s=String(s);for(var i=0;i<s.length;i++){var ch=s.charAt(i);if(chars.indexOf(ch)>=0){if(cur)out.push(cur);cur="";}else cur+=ch;}if(cur)out.push(cur);return out;}
function emStripTag(s){s=String(s);if(s.charAt(0)==="["){var e=s.indexOf("]");if(e>0){s=s.substring(e+1);while(s.charAt(0)===" ")s=s.substring(1);}}return s;}
function emStripMemo(s){s=String(s);var i=s.indexOf("[memo:");if(i>=0){var e=s.indexOf("]",i);s=s.substring(0,i)+(e>=0?s.substring(e+1):"");}return s;}
function emNumsAll(s){var out=[],cur="",dot=false;s=String(s);for(var i=0;i<=s.length;i++){var ch=i<s.length?s.charAt(i):" ";var dig=ch>="0"&&ch<="9";if(dig||(ch==="."&&cur&&!dot)||(ch==="-"&&!cur)){if(ch===".")dot=true;cur+=ch;}else{if(cur&&cur!=="-")out.push(parseFloat(cur));cur="";dot=false;}}return out;}
function emStripNumSuffix(s){s=String(s);var i=s.length;while(i>0&&s.charAt(i-1)>="0"&&s.charAt(i-1)<="9")i--;if(i<s.length&&i>0&&s.charAt(i-1)==="_")return s.substring(0,i-1);return s;}
function emTcMatch(s){var p=String(s).split(" ");for(var i=0;i<p.length;i++){if(p[i].split(":").length>=3)return [p[i]];}return null;}
function emNameMatch(s){s=String(s);var q=s.indexOf('"');if(q>=0){var e=s.indexOf('"',q+1);if(e>q+1)return [s.substring(q,e+1),s.substring(q+1,e)];}var p=s.split(" ");for(var i=0;i<p.length;i++){if(p[i].indexOf(".")>0)return [p[i],p[i]];}return null;}
function emRangeMatch(s){var p=String(s).split(" ").filter(function(x){return x.length;});if(p.length>=2)return [s,p[0],p[p.length>2?1:1],p.slice(p.length>2?2:1).join(" ")];return null;}
// Automation Toolkit Pro - independent AUREA panel implementation. Not affiliated with its original maker.
var CONFIG = {"name": "Automation Toolkit Pro", "limit": "Sequences are panel actions run on demand, not background watchers.", "presetNames": ["Automation Toolkit Tidy Project", "Automation Toolkit Rename Batch", "Automation Toolkit Audit Deep", "Automation Toolkit Snapshot Safe", "Automation Toolkit Organise Folders", "Automation Toolkit Cleanup Guides", "Automation Toolkit Find Duplicates", "Automation Toolkit Tag Review", "Automation Toolkit Proxy Ready", "Automation Toolkit Autosave Point", "Automation Toolkit Launcher Faves", "Automation Toolkit Memo Pass", "Automation Toolkit Purge Junk", "Automation Toolkit Handoff Ready"], "presetFactors": [1.0, 1.05, 1.34, 0.83, 1.12, 1.41, 0.9, 1.19, 0.68, 0.97, 1.26, 0.75, 1.04, 1.33], "allIds": ["focusText", "focusSlider", "focusChoice", "focusToggle", "pattern", "modeChoice", "threshold", "scope", "nameTpl", "prefix", "suffix", "startNum", "pad", "caseChoice", "presetChoice", "extShow", "extAmount", "extCount", "extPattern", "extMode", "extColor"], "defaults": {"focusText": "Prep For Render", "focusSlider": 100, "focusChoice": 0, "focusToggle": true, "pattern": "", "modeChoice": 0, "threshold": 4, "scope": 0, "nameTpl": "{name}", "prefix": "", "suffix": "", "startNum": 1, "pad": 2, "caseChoice": 0, "presetChoice": 0, "extShow": false, "extAmount": 100, "extCount": 200, "extPattern": "", "extMode": 0, "extColor": "#22304A"}, "modeOptions": []};
// Shared panel engine (extra_missing3 batch). Independent implementation.
// CONFIG is emitted per plugin above this block.
function withUndo(name, fn) {
  return function () {
    try { app.beginUndoGroup(name); } catch (e) {}
    try { fn(); } catch (err) {
      try { ui.alert(String(err && err.message ? err.message : err)); } catch (e2) {}
    } finally { try { app.endUndoGroup(); } catch (e3) {} }
  };
}
function emComp() { var c = app.project && app.project.activeItem; if (!c) throw new Error("Open a composition first."); return c; }
function emAll(c) {
  if (c.allLayers) return c.allLayers.slice();
  if (c.layers && c.layers.toArray) return c.layers.toArray();
  var out = []; for (var i = 1; i <= (c.numLayers || 0); i++) out.push(c.layer(i)); return out;
}
function emSel(c, need) { var s = (c.selectedLayers || []).slice(); if (need && !s.length) throw new Error("Select at least one layer first."); return s; }
function emStatus(m) { try { ui.setText("status", String(m).substring(0, 600)); } catch (e) {} }
function emG(id, d) { try { var v = ui.get(id); return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function emN(id, d) { var v = Number(emG(id, d)); return isFinite(v) ? v : d; }
function emS(id, d) { var v = emG(id, d); return (v === null || v === undefined) ? String(d || "") : String(v); }
function emB(id, d) { var v = emG(id, d); return v === true || v === 1 || v === "true"; }
function emChoice(id, options, d) {
  var v = emG(id, d || 0);
  if (typeof v === "number") return Math.max(0, Math.min(options.length - 1, Math.floor(v)));
  var i = options.indexOf(String(v)); return i >= 0 ? i : (d || 0);
}
function emClamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// AureaScript has no regex literals: small string helpers (fix_install_failures2).
function emSplitSet(s, chars, keep) { var out = [], cur = ""; s = String(s); for (var i = 0; i < s.length; i++) { var ch = s.charAt(i); if (chars.indexOf(ch) >= 0) { if (keep || cur.length) out.push(cur); cur = ""; } else cur += ch; } if (keep || cur.length) out.push(cur); return out; }
function emScanNums(text) { var out = [], s = String(text || ""), i = 0; while (i < s.length) { var ch = s.charAt(i); if ((ch >= "0" && ch <= "9") || (ch === "-" && i + 1 < s.length && s.charAt(i + 1) >= "0" && s.charAt(i + 1) <= "9")) { var j = i + 1, dot = false; while (j < s.length) { var c2 = s.charAt(j); if (c2 >= "0" && c2 <= "9") j++; else if (c2 === "." && !dot) { dot = true; j++; } else break; } out.push(Number(s.substring(i, j))); i = j; } else i++; } return out; }
function emStripNumSuffix(name) { var s = String(name), i = s.length; while (i > 0 && s.charAt(i - 1) >= "0" && s.charAt(i - 1) <= "9") i--; if (i < s.length && i > 0 && s.charAt(i - 1) === "_") return s.substring(0, i - 1); return s; }
function emIsTimeTok(w) { if (!w) return false; var hasDigit = false; for (var i = 0; i < w.length; i++) { var ch = w.charAt(i); if (ch >= "0" && ch <= "9") hasDigit = true; else if (":.,".indexOf(ch) < 0) return false; } return hasDigit; }
function emCaptionMatch(line) { var w = emSplitSet(line, (" " + String.fromCharCode(9))); if (w.length >= 2 && emIsTimeTok(w[0])) { if (w.length >= 4 && emSplitSet(w[1], "-–—>").length === 0 && emIsTimeTok(w[2])) return [line, w[0], w[2], w.slice(3).join(" ")]; return [line, w[0], w.slice(1).join(" ")]; } return null; }
function emFindTC(line) { var toks = emSplitSet(line, (" " + String.fromCharCode(9) + ",")); for (var i = 0; i < toks.length; i++) { var p = toks[i].split(":"); if (p.length === 4 && emIsTimeTok(toks[i].split(";").join(":"))) return [toks[i], toks[i]]; if (p.length === 3 && toks[i].indexOf(";") > 0) return [toks[i], toks[i]]; } return null; }
function emFindName(line) { var s = String(line); for (var i = 0; i < s.length; i++) { var q = s.charAt(i); if (q === "\"" || q === "'") { var j = s.indexOf(q, i + 1); if (j > i + 2 && j - i - 1 <= 60) return [s.substring(i, j + 1), s.substring(i + 1, j)]; } } var toks = emSplitSet(s, (" " + String.fromCharCode(9))); for (var k = 0; k < toks.length; k++) { var t = toks[k], dot = t.lastIndexOf("."); if (dot > 0 && t.length - dot - 1 >= 2 && t.length - dot - 1 <= 5) return [t, t]; } return null; }
function emStripTag(name) { var s = String(name); if (s.charAt(0) === "[") { var j = s.indexOf("]"); if (j > 0) return s.substring(j + 1).trim(); } return s; }
function emStripMemo(name) { var s = String(name), i = s.indexOf("[memo:"); if (i >= 0) { var j = s.indexOf("]", i); if (j > i) return (s.substring(0, i) + s.substring(j + 1)).trim(); } return s; }
function emHasCJK(t) { var s = String(t); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if ((c >= 0x3040 && c <= 0x30ff) || (c >= 0x3400 && c <= 0x9fff) || (c >= 0xac00 && c <= 0xd7af)) return true; } return false; }
function emIsHex(v, optHash) { var s = String(v); if (s.charAt(0) === "#") s = s.substring(1); else if (!optHash) return false; if (s.length !== 6) return false; for (var i = 0; i < 6; i++) if ("0123456789abcdefABCDEF".indexOf(s.charAt(i)) < 0) return false; return true; }
function emFindHexes(s) { var out = [], str = String(s); for (var i = 0; i + 6 <= str.length; i++) { var cand = str.substring(i, i + 6); if (emIsHex(cand, true) && (i === 0 || "0123456789abcdefABCDEF".indexOf(str.charAt(i - 1)) < 0)) { out.push((i > 0 && str.charAt(i - 1) === "#" ? "#" : "") + cand); i += 5; } } return out; }
function emStripBraces(name) { var s = String(name); if (s.indexOf("{{") === 0) s = s.substring(2); if (s.slice(-2) === "}}") s = s.substring(0, s.length - 2); return s; }
function emContainsAnyCI(s, words) { var low = String(s).toLowerCase(); for (var i = 0; i < words.length; i++) if (low.indexOf(words[i]) >= 0) return true; return false; }
function emIsDefaultName(name, bases) { var s = String(name); for (var i = 0; i < bases.length; i++) { if (s.indexOf(bases[i]) === 0) { var rest = s.substring(bases[i].length).trim(); var digits = rest.length > 0; for (var j = 0; j < rest.length; j++) if (rest.charAt(j) < "0" || rest.charAt(j) > "9") digits = false; if (rest === "" || digits) return true; } } return false; }
function emIsDigits(s) { var str = String(s); if (!str.length) return false; for (var i = 0; i < str.length; i++) if (str.charAt(i) < "0" || str.charAt(i) > "9") return false; return true; }
function emSplitBlank(raw) { var lines = String(raw).split(String.fromCharCode(10)), out = [], cur = []; for (var i = 0; i < lines.length; i++) { if (lines[i].trim() === "") { if (cur.length) { out.push(cur.join(String.fromCharCode(10))); cur = []; } } else cur.push(lines[i]); } if (cur.length) out.push(cur.join(String.fromCharCode(10))); return out; }
function emSrtMatch(l) { var p = String(l).split("-->"); if (p.length !== 2) return null; function parts(t) { var a = t.trim().split(":"); if (a.length !== 3) return null; var sec = a[2].split(",").join(".").split("."); if (sec.length !== 2) return null; return [a[0], a[1], sec[0], sec[1]]; } var a = parts(p[0]), b = parts(p[1]); if (!a || !b) return null; return [l, a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3]]; }
function emIsImg(raw) { var s = String(raw).toLowerCase(); if (s.indexOf("data:image/") === 0) return true; var exts = [".png", ".jpg", ".jpeg", ".gif", ".webp"]; for (var i = 0; i < exts.length; i++) { var j = s.indexOf(exts[i]); if (j >= 0) { var rest = s.substring(j + exts[i].length); if (rest === "" || rest.charAt(0) === "?") return true; } } return false; }

function emPad(n, w) { var s = String(Math.floor(Math.abs(n))); while (s.length < w) s = "0" + s; return (n < 0 ? "-" : "") + s; }
function emStore(k, d) { try { var v = storage.get(k); return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function emSave(k, v) { try { storage.set(k, v); } catch (e) {} }
function emCopy(t) { try { clipboard.writeText(String(t)); return true; } catch (e) { return false; } }
function emHexRgb(hex) {
  var h = String(hex || "#000000").split("#").join("");
  if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255, parseInt(h.substring(4,6),16)/255];
}
function emRand(seed) {
  var s = Math.floor(Math.abs(seed || 1)) % 2147483647; if (s <= 0) s += 2147483646;
  return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
}
function emProps(l) {
  var names = ["position","scale","rotation","opacity","anchorPoint"], out = [];
  for (var i = 0; i < names.length; i++) {
    var p = null;
    try { p = l[names[i]] || (l.property ? l.property(names[i]) : null); } catch (e) { p = null; }
    if (p && p.setValueAtTime) out.push([names[i], p]);
  }
  return out;
}
function emProp(l, name) { var ps = emProps(l); for (var i = 0; i < ps.length; i++) if (ps[i][0] === name) return ps[i][1]; return null; }
function emVal(p, t) { try { return (t === undefined) ? p.value : p.valueAtTime(t); } catch (e) { return null; } }
function emVec(v, d) {
  if (Array.isArray(v)) return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
  if (typeof v === "number") return [v, v, v];
  return d || [0, 0, 0];
}
function emPos(l) { var p = emProp(l, "position"); return p ? emVec(emVal(p)) : [0, 0, 0]; }
function emSetPos(l, x, y) { var p = emProp(l, "position"); if (p) { try { p.setValue([x, y]); } catch (e) {} } }
function emSize(l, c) {
  var w = Number(l.width) || 0, h = Number(l.height) || 0;
  if (!w || !h) { w = c.width / 4; h = c.height / 4; }
  var sc = emVec(emVal(emProp(l, "scale") || {}), [100, 100]);
  return [w * Math.abs(sc[0]) / 100, h * Math.abs(sc[1]) / 100];
}
function emKeys(p) { try { return p.numKeys || 0; } catch (e) { return 0; } }
function emShift(l, dt) {
  try { l.startTime = (l.startTime || 0) + dt; } catch (e) {}
  try { l.inPoint = l.inPoint + dt; l.outPoint = l.outPoint + dt; } catch (e2) {}
}
function emAddNull(c, name, x, y) { var l = c.layers.addNull(false); l.name = name; emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y); return l; }
function emAddText(c, text, name, x, y, size, color) {
  var l = c.layers.addText(text); l.name = name || text.substring(0, 40);
  try { l.fontSize = size || 48; } catch (e) {}
  try { if (color) l.fillColor = color; } catch (e2) {}
  emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y); return l;
}
function emAddShape(c, kind, name, x, y, scale, color) {
  var l = c.layers.addShape(kind || "roundedSquare"); l.name = name;
  emSetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y);
  var sc = emProp(l, "scale"); if (sc && scale) { try { sc.setValue([scale, scale]); } catch (e) {} }
  try { if (color) l.fillColor = color; } catch (e2) {}
  return l;
}
function emAddSolid(c, name, color, w, h, x, y) {
  var l = c.layers.addSolid(emHexRgb(color || "#808080"), name, Math.round(w || c.width), Math.round(h || c.height));
  if (x !== undefined) emSetPos(l, x, y); return l;
}
function emDup(l, suffix) { var d = l.duplicate(); if (suffix) { try { d.name = l.name + suffix; } catch (e) {} } return d; }
function emMarker(c, t, name, color) { try { c.addMarker(t, name, color || "#FFCC00"); return true; } catch (e) { return false; } }
function emSelectOnly(c, layers) { emAll(c).forEach(function (l) { try { l.selected = layers.indexOf(l) >= 0; } catch (e) {} }); }
function emExpr(p, code) { if (!p) return false; try { p.expression = code; p.expressionEnabled = true; return true; } catch (e) { return false; } }
function emEffects(l) {
  var out = [], e = l.effects; if (!e) return out;
  var n = (e.length !== undefined) ? e.length : (e.numProperties || 0);
  for (var i = 0; i <= n; i++) { var x = null; try { x = e[i]; } catch (err) {} if (x && out.indexOf(x) < 0) out.push(x); }
  return out;
}
function emTextOf(l) {
  try { var v = l.sourceText ? l.sourceText.value : null;
    if (v && typeof v === "object") return String(v.text || "");
    if (typeof v === "string") return v; } catch (e) {}
  return "";
}
function emSetText(l, text) {
  try { var v = l.sourceText.value;
    if (v && typeof v === "object") { var d = JSON.parse(JSON.stringify(v)); d.text = text; l.sourceText.setValue(d); }
    else l.sourceText.setValue(text);
    return true; } catch (e) { return false; }
}
function emIsText(l) { return l.type === "text" || !!l.sourceText; }
function emTimecode(t, fps) {
  var f = Math.round((t - Math.floor(t)) * fps), s = Math.floor(t) % 60, m = Math.floor(t/60) % 60, h = Math.floor(t/3600);
  return emPad(h,2) + ":" + emPad(m,2) + ":" + emPad(s,2) + ":" + emPad(f,2);
}
function emParseTime(s, fps) {
  var str = String(s || "").trim().split(",").join(".");
  var nums = str.split(":").map(function (p) { return parseFloat(p) || 0; });
  if (nums.length === 1) return nums[0];
  if (nums.length === 2) return nums[0]*60 + nums[1];
  if (nums.length === 3) return nums[0]*3600 + nums[1]*60 + nums[2];
  return nums[0]*3600 + nums[1]*60 + nums[2] + nums[3]/(fps || 30);
}
function emLines(text) {
  return String(text || "").split(String.fromCharCode(10)).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
}
function emScope(c) {
  var mode = emChoice("scope", ["Selected","All Layers","Text Layers","Non-Text"], 0);
  var all = emAll(c), sel = emSel(c);
  if (mode === 1) return all;
  if (mode === 2) return all.filter(emIsText);
  if (mode === 3) return all.filter(function (l) { return !emIsText(l); });
  return sel.length ? sel : all;
}
function emPresetIdx() { return emChoice("presetChoice", CONFIG.presetNames, 0); }
function emPresetFactor() { return CONFIG.presetFactors[emPresetIdx()] || 1; }
function emAmount() {
  var f = emN("focusSlider", 100) / 100;
  var ext = emB("extShow", false) ? emN("extAmount", 100) / 100 : 1;
  return f * ext * emPresetFactor();
}
function emCap() { return emB("extShow", false) ? Math.max(1, Math.floor(emN("extCount", 200))) : 500; }
function emLabel(base, i) {
  var tpl = emS("labelTpl", "") || emS("focusText", "") || base;
  var ext = emB("extShow", false) ? emS("extPattern", "") : "";
  return (tpl.split("{n}").join(String(i + 1)).split("{name}").join(CONFIG.name) + (ext ? " " + ext : "")).substring(0, 80);
}
function emColor(id, d) { return emS(id, d || "#FFCC00"); }
function emReport(lines) {
  var mode = emB("extShow", false) ? emChoice("extMode", ["Plain","TSV","JSON-ish"], 0) : 0;
  var text = mode === 1 ? lines.join(String.fromCharCode(9)) : mode === 2 ? ("[" + String.fromCharCode(10)) + lines.map(function (l) { return "  " + JSON.stringify(l); }).join(("," + String.fromCharCode(10))) + (String.fromCharCode(10) + "]") : lines.join(String.fromCharCode(10));
  return emCopy(text);
}
function emSettingsLines() {
  return CONFIG.allIds.map(function (id) { return id + " = " + String(emG(id, CONFIG.defaults[id])); });
}
function emParseRows(text) {
  return emLines(text).map(function (line) {
    var parts = line.indexOf(String.fromCharCode(9)) >= 0 ? line.split(String.fromCharCode(9)) : line.split(",");
    return parts.map(function (p) { return p.trim(); });
  });
}
function emParseRanges(text, fps) {
  var out = [];
  emLines(text).forEach(function (line) {
    var m = emSplitChars(line,"-–—>");
    if (m.length >= 2) {
      var a = emParseTime(m[0], fps), b = emParseTime(m[1], fps);
      if (b > a) out.push([a, b, line]);
    } else {
      var t = emParseTime(line, fps);
      if (t > 0 || line === "0") out.push([t, t, line]);
    }
  });
  return out.sort(function (a, b) { return a[0] - b[0]; });
}
function emInventory(c) {
  return emAll(c).map(function (l) {
    var p = emPos(l);
    return [l.name, l.type || "", Math.round(p[0]), Math.round(p[1]),
            Math.round((l.inPoint || 0) * 100) / 100, Math.round((l.outPoint || 0) * 100) / 100,
            emEffects(l).length, l.enabled === false ? "off" : "on"].join(String.fromCharCode(9));
  });
}

function runOp(op) {
  var c = emComp(), all = emAll(c), sel = emSel(c), fps = c.frameRate || 30;
  var fd = c.frameDuration || (1 / fps);
  var amt = emAmount(), cap = emCap();
  var focusText = emS("focusText", ""), pattern = emS("pattern", "") || focusText;
  var i, n, layers, lines, rows;

  if (op === "presetApply") {
    var pi = emPresetIdx();
    emSave(CONFIG.name + ":preset", CONFIG.presetNames[pi]);
    emStatus("Preset \"" + CONFIG.presetNames[pi] + "\" applied (strength x" + emPresetFactor().toFixed(2) +
             "). It scales the main actions; fine-tune with the controls above. " + CONFIG.limit);
    return;
  }
  if (op === "report") {
    lines = [CONFIG.name + " settings", "preset = " + CONFIG.presetNames[emPresetIdx()]].concat(emSettingsLines());
    emStatus(emReport(lines) ? "Settings copied (" + lines.length + " lines)." : "Clipboard unavailable.");
    return;
  }
  if (op === "audit" || op === "systemReport") {
    layers = emScope(c);
    var keys = 0, fx = 0, texts = 0, off = 0, guides = 0, dup = {}, dups = 0;
    layers.forEach(function (l) {
      emProps(l).forEach(function (p) { keys += emKeys(p[1]); });
      fx += emEffects(l).length; if (emIsText(l)) texts++;
      if (l.enabled === false) off++; if (l.guideLayer) guides++;
      if (dup[l.name]) dups++; dup[l.name] = 1;
    });
    var match = pattern ? all.filter(function (l) { return l.name.toLowerCase().indexOf(pattern.toLowerCase()) >= 0; }).length : 0;
    lines = [c.name + " " + c.width + "x" + c.height + " @ " + Math.round(fps) + "fps",
      all.length + " layers, " + sel.length + " selected, scope " + layers.length,
      keys + " keyframes, " + fx + " effects, " + texts + " text, " + off + " disabled, " + guides + " guides, " + dups + " duplicate names",
      pattern ? ("\"" + pattern + "\" matches " + match + " layer(s)") : "No pattern set",
      "Playhead " + emTimecode(c.time || 0, fps) + ", duration " + emTimecode(c.duration || 0, fps)];
    if (op === "systemReport") lines.push("Preset " + CONFIG.presetNames[emPresetIdx()] + ", amount x" + amt.toFixed(2) + ". " + CONFIG.limit);
    emReport(lines);
    emStatus(lines.join(" | ").substring(0, 420) + " (report copied)");
    return;
  }
  if (op === "selectMatch") {
    var mode = emChoice("modeChoice", ["Name Contains","Disabled","Guides","Text","Heavy (many FX)","Duplicates"], 0);
    var thresh = emN("threshold", 4);
    var seen = {};
    layers = all.filter(function (l) {
      if (mode === 1) return l.enabled === false;
      if (mode === 2) return !!l.guideLayer;
      if (mode === 3) return emIsText(l);
      if (mode === 4) return emEffects(l).length >= thresh;
      if (mode === 5) { if (seen[l.name]) return true; seen[l.name] = 1; return false; }
      return !pattern || l.name.toLowerCase().indexOf(pattern.toLowerCase()) >= 0;
    }).slice(0, cap);
    if (emB("focusToggle", false)) layers = all.filter(function (l) { return layers.indexOf(l) < 0; });
    emSelectOnly(c, layers);
    emStatus("Selected " + layers.length + " layer(s): " + layers.slice(0, 6).map(function (l) { return l.name; }).join(", "));
    return;
  }
  if (op === "rename") {
    layers = emScope(c).slice(0, cap);
    var tpl = emS("nameTpl", "") || "{name}";
    var pre = emS("prefix", ""), suf = emS("suffix", "");
    var startNum = Math.floor(emN("startNum", 1)), pad = Math.floor(emN("pad", 2));
    var caseMode = emChoice("caseChoice", ["Keep","UPPER","lower","Title Case","snake_case"], 0);
    n = 0;
    layers.forEach(function (l, idx) {
      var base = tpl.split("{name}").join(l.name).split("{n}").join(emPad(startNum + idx, pad))
                    .split("{comp}").join(c.name).split("{focus}").join(focusText);
      var nm = pre + base + suf;
      if (caseMode === 1) nm = nm.toUpperCase();
      else if (caseMode === 2) nm = nm.toLowerCase();
      else if (caseMode === 3) nm = nm.split(" ").map(function(w){return w?w.charAt(0).toUpperCase()+w.substring(1).toLowerCase():w;}).join(" ");
      else if (caseMode === 4) nm = nm.split(" ").join("_").toLowerCase();
      try { l.name = nm.substring(0, 120); n++; } catch (e) {}
    });
    emStatus("Renamed " + n + " layer(s) with pattern \"" + tpl + "\".");
    return;
  }
  if (op === "tagToggle") {
    layers = emScope(c); var tag = "[" + (focusText || CONFIG.name) + "] ";
    n = 0;
    layers.forEach(function (l) {
      try {
        if (l.name.indexOf(tag) === 0) l.name = l.name.substring(tag.length);
        else l.name = tag + l.name;
        n++;
      } catch (e) {}
    });
    emStatus("Toggled tag on " + n + " layer(s).");
    return;
  }
  if (op === "markersBpm") {
    var bpm = Math.max(20, emN("bpm", 120) * (emChoice("focusChoice", ["x1","x2","Half"], 0) === 1 ? 2 : emChoice("focusChoice", ["x1","x2","Half"], 0) === 2 ? 0.5 : 1));
    var offset = emN("offsetMs", 0) / 1000 + emN("startAt", 0);
    var every = Math.max(1, Math.floor(emN("every", 1)));
    var beatsPerBar = Math.max(1, Math.floor(emN("beatsPerBar", 4)));
    var dur = Math.min(c.duration || 60, emN("duration", 0) > 0 ? offset + emN("duration", 0) : (c.duration || 60));
    var col = emColor("colorPick", "#FFCC00");
    if (emB("extShow", false)) col = emColor("extColor", col);
    n = 0;
    for (var beat = 0; ; beat++) {
      var t = offset + beat * 60 / bpm;
      if (t > dur || n >= cap) break;
      if (beat % every !== 0) continue;
      var isBar = beat % beatsPerBar === 0;
      if (emMarker(c, t, emLabel(isBar ? "Bar {n}" : "Beat {n}", beat) + (isBar ? " |" : ""), isBar ? "#FF5533" : col)) n++;
    }
    emStatus("Placed " + n + " beat marker(s) at " + Math.round(bpm) + " BPM from " + offset.toFixed(2) + "s. " + CONFIG.limit);
    return;
  }
  if (op === "markersList" || op === "reviewMarkers") {
    lines = emLines(emS("dataText", ""));
    if (!lines.length) throw new Error("Paste times first (one per line: seconds or HH:MM:SS:FF, optional label after a space/tab).");
    n = 0;
    lines.slice(0, cap).forEach(function (line, idx) {
      var parts = line.split(" ").filter(function(s){return s.length;});
      var t = emParseTime(parts[0], fps);
      var label = parts.slice(1).join(" ") || emLabel("Mark {n}", idx);
      if (emMarker(c, t, label.substring(0, 80), emColor("colorPick", "#FFCC00"))) n++;
      if (op === "reviewMarkers" && emB("focusToggle", true)) {
        var tl = emAddText(c, label, "Review " + (idx + 1), c.width * 0.5, c.height * 0.88,
                           Math.floor(emN("textSize", 36) * amt) || 36, emHexRgb(emColor("colorPick", "#FFCC00")));
        try { tl.inPoint = t; tl.outPoint = Math.min(c.duration || t + 3, t + emN("duration", 3)); } catch (e) {}
      }
    });
    emStatus("Placed " + n + " marker(s) from pasted times.");
    return;
  }
  if (op === "cutRanges" || op === "compactRanges") {
    var ranges = emParseRanges(emS("dataText", ""), fps);
    if (!ranges.length) throw new Error("Paste ranges first, one per line: start-end (seconds or timecode).");
    n = 0;
    ranges.slice(0, cap).forEach(function (r, idx) {
      if (emMarker(c, r[0], emLabel("Cut {n}", idx) + " " + r[0].toFixed(2) + "-" + r[1].toFixed(2) + "s", "#FF5533")) n++;
    });
    var total = ranges.reduce(function (a, r) { return a + (r[1] - r[0]); }, 0);
    if (op === "compactRanges") {
      layers = emScope(c); var moved = 0;
      layers.forEach(function (l) {
        var shift = 0;
        ranges.forEach(function (r) { if (r[1] <= (l.inPoint || 0)) shift += (r[1] - r[0]); });
        shift *= amt;
        if (shift > 0.001) { emShift(l, -shift); moved++; }
      });
      emStatus("Marked " + n + " range(s) (" + total.toFixed(2) + "s total) and compacted " + moved + " layer(s) earlier. Check overlaps before rendering.");
    } else {
      lines = ranges.map(function (r, idx) { return (idx + 1) + String.fromCharCode(9) + r[0].toFixed(3) + String.fromCharCode(9) + r[1].toFixed(3) + String.fromCharCode(9) + (r[1] - r[0]).toFixed(3); });
      emReport(lines);
      emStatus("Marked " + n + " range(s), " + total.toFixed(2) + "s total. Edit list copied. " + CONFIG.limit);
    }
    return;
  }
  if (op === "createTextLines" || op === "slides" || op === "captions") {
    lines = emLines(emS("dataText", "") || focusText);
    if (!lines.length) throw new Error("Enter text lines first (one layer/slide/caption per line).");
    var size = Math.max(10, Math.floor(emN("textSize", 54) * amt));
    var colr = emHexRgb(emColor("colorPick", "#FFFFFF"));
    var stepSec = Math.max(fd, emN("duration", 3));
    var gapY = emN("gapFrames", 12) * 4;
    n = 0;
    lines.slice(0, cap).forEach(function (line, idx) {
      var text = line, t0 = idx * stepSec;
      if (op === "captions") {
        var m = emRangeMatch(line);
        if (m && m.length === 4) { t0 = emParseTime(m[1], fps); text = m[3]; }
        else if (m) { t0 = emParseTime(m[1], fps); text = m[2]; }
      }
      var y = op === "captions" ? c.height * 0.86 : c.height * 0.5 + (idx - (lines.length - 1) / 2) * (size + gapY) * (op === "slides" ? 0 : 1);
      var tl = emAddText(c, text, emLabel(CONFIG.name + " {n}", idx), c.width / 2, y, size, colr);
      if (op !== "createTextLines" || emB("focusToggle", false)) {
        try { tl.inPoint = t0; tl.outPoint = Math.min(c.duration || t0 + stepSec, t0 + stepSec); } catch (e) {}
      }
      if (op === "slides") {
        var bg = emAddSolid(c, "Slide BG " + (idx + 1), emColor("extColor", "#141432"), c.width, c.height, c.width/2, c.height/2);
        try { bg.inPoint = t0; bg.outPoint = Math.min(c.duration || t0 + stepSec, t0 + stepSec); } catch (e2) {}
      }
      n++;
    });
    emStatus("Created " + n + " text layer(s) at " + size + "px. " + CONFIG.limit);
    return;
  }
  if (op === "ticker" || op === "credits") {
    var text = emS("dataText", "") || focusText || CONFIG.name;
    var sz = Math.max(12, Math.floor(emN("textSize", 44) * amt));
    var dur2 = Math.max(1, emN("duration", 12));
    var speed = emN("speed", 160) * amt;
    var tl2 = emAddText(c, text.split(String.fromCharCode(10)).join(op === "credits" ? String.fromCharCode(10) : "   •   "),
                        CONFIG.name, c.width / 2, op === "credits" ? c.height * 0.6 : c.height * 0.9,
                        sz, emHexRgb(emColor("colorPick", "#FFFFFF")));
    var pos = emProp(tl2, "position");
    if (pos) {
      if (op === "credits") {
        pos.setValueAtTime(0, [c.width / 2, c.height + sz * 2]);
        pos.setValueAtTime(dur2, [c.width / 2, -sz * (2 + text.split(String.fromCharCode(10)).length)]);
      } else {
        var w = Math.max(c.width, text.length * sz * 0.55);
        pos.setValueAtTime(0, [c.width + w / 4, c.height * 0.9]);
        pos.setValueAtTime(dur2, [-w / 4 - speed, c.height * 0.9]);
      }
    }
    if (emB("focusToggle", true)) {
      var bar = emAddSolid(c, CONFIG.name + " Bar", emColor("extColor", "#101828"), c.width, Math.floor(sz * 1.7), c.width/2, c.height * 0.9);
      try { bar.outPoint = Math.min(c.duration || dur2, dur2); } catch (e) {}
    }
    emStatus("Created scrolling " + (op === "credits" ? "credits" : "ticker") + " over " + dur2 + "s. Edit the text layer to change wording.");
    return;
  }
  if (op === "dataPreview" || op === "dataReplicate") {
    rows = emParseRows(emS("dataText", ""));
    if (rows.length < 2) throw new Error("Paste CSV/TSV with a header row (header = layer names) plus data rows.");
    var header = rows[0], rowIdx = emClamp(Math.floor(emN("rowNum", 1)), 1, rows.length - 1);
    var byName = {};
    all.forEach(function (l) { byName[l.name] = l; });
    function applyRow(row, targets) {
      var applied = 0;
      header.forEach(function (h, hi) {
        var l = targets[h];
        if (l && row[hi] !== undefined && emSetText(l, row[hi])) applied++;
      });
      return applied;
    }
    if (op === "dataPreview") {
      n = applyRow(rows[rowIdx], byName);
      emStatus("Previewed row " + rowIdx + ": applied " + n + "/" + header.length + " column(s) to matching text layers.");
    } else {
      var maxV = Math.min(cap, Math.floor(emN("count", 20)), rows.length - 1);
      var tpl2 = emS("nameTpl", "Version_{n}");
      var made = 0;
      for (var r = 1; r <= maxV; r++) {
        var targets = {};
        header.forEach(function (h) {
          if (byName[h]) { var d = emDup(byName[h], ""); d.name = tpl2.split("{n}").join(String(r)) + " / " + h; targets[h] = d; }
        });
        applyRow(rows[r], targets);
        emMarker(c, (r - 1) * Math.max(1, emN("duration", 5)), tpl2.split("{n}").join(String(r)), "#3CA9FF");
        made++;
      }
      emStatus("Replicated " + made + " version set(s) as renamed layer copies with markers. Render each version from AUREA export. " + CONFIG.limit);
    }
    return;
  }
  if (op === "queueList" || op === "socialPlan" || op === "alphaPlan" || op === "spritePlan" || op === "proxyPlan") {
    var fmt = ["MP4 H.264","ProRes 422","ProRes 4444 + Alpha","PNG Sequence","WebM VP9 + Alpha","GIF"][emChoice("formatChoice", ["MP4","ProRes","Alpha","PNG","WebM","GIF"], 0)];
    var wpx = Math.floor(emN("widthPx", c.width)), hpx = Math.floor(emN("heightPx", c.height));
    var fpsOut = Math.floor(emN("fps", fps));
    var nameTpl = emS("nameTpl", "{comp}_{n}") || "{comp}_{n}";
    layers = emScope(c).slice(0, cap);
    lines = ["# " + CONFIG.name + " queue - " + fmt + " " + wpx + "x" + hpx + " @" + fpsOut + "fps"];
    if (op === "socialPlan") lines.push("# Safe areas: keep text inside central 80%; captions bottom 18% clear of UI.");
    if (op === "alphaPlan") lines.push("# Alpha: render ProRes 4444/WebM VP9 with alpha; check premultiplied edges on dark+light.");
    if (op === "spritePlan") lines.push("# Sprite sheet: " + Math.floor(emN("count", 8)) + " columns, frame " + wpx + "x" + hpx + ", trim transparent borders per cell.");
    if (op === "proxyPlan") lines.push("# Proxies at " + Math.round(100 * amt) + "% scale; relink originals before final render.");
    layers.forEach(function (l, idx) {
      lines.push(nameTpl.split("{comp}").join(c.name).split("{n}").join(emPad(idx + 1, 3)).split("{name}").join(l.name) +
                 String.fromCharCode(9) + l.name + String.fromCharCode(9) + (l.inPoint || 0).toFixed(2) + "-" + (l.outPoint || 0).toFixed(2) + ("s" + String.fromCharCode(9)) + fmt);
    });
    if (!layers.length) lines.push(nameTpl.split("{comp}").join(c.name).split("{n}").join("001") + String.fromCharCode(9) + c.name + (String.fromCharCode(9) + "full comp" + String.fromCharCode(9)) + fmt);
    emReport(lines);
    emSave(CONFIG.name + ":queue", lines.join(String.fromCharCode(10)));
    emStatus("Queue list copied (" + (lines.length - 1) + " item(s), " + fmt + "). " + CONFIG.limit);
    return;
  }
  if (op === "importParse") {
    lines = emLines(emS("dataText", ""));
    if (!lines.length) throw new Error("Paste the import text first (EDL/XML/CSV/JSON lines, one clip/event per line).");
    n = 0; var skipped = 0;
    lines.slice(0, cap).forEach(function (line, idx) {
      var tc = emTcMatch(line);
      var nameM = emNameMatch(line);
      var t = tc ? emParseTime(tc[1], fps) : idx * Math.max(1, emN("duration", 4));
      var nm = nameM ? nameM[1] : emLabel("Clip {n}", idx);
      if (line.indexOf("TITLE") === 0 || line.indexOf("FCM") === 0 || line.charAt(0) === "#" || line.indexOf("//") === 0 || line.indexOf("<?") === 0) { skipped++; return; }
      emMarker(c, t, nm.substring(0, 70), emColor("colorPick", "#3CA9FF"));
      if (emB("focusToggle", true)) {
        var ph = emAddSolid(c, nm.substring(0, 60), emColor("extColor", "#22304A"),
                            Math.floor(c.width * 0.8), Math.floor(c.height * 0.8), c.width/2, c.height/2);
        try { ph.inPoint = t; ph.outPoint = Math.min(c.duration || t + 4, t + Math.max(1, emN("duration", 4))); } catch (e) {}
        var lb = emAddText(c, nm, nm + " label", c.width/2, c.height * 0.85, Math.floor(emN("textSize", 34) * amt) || 34, [1,1,1]);
        try { lb.inPoint = t; lb.outPoint = ph.outPoint; } catch (e2) {}
      }
      n++;
    });
    emStatus("Imported " + n + " event(s) as markers" + (emB("focusToggle", true) ? " + placeholder layers" : "") +
             (skipped ? ", skipped " + skipped + " header line(s)" : "") + ". " + CONFIG.limit);
    return;
  }
  if (op === "promptBuild" || op === "promptPlaceholder" || op === "scriptGen" || op === "mcpGen" || op === "gsapGen" || op === "slackMsg" || op === "shortcutGen") {
    var style = emS("styleText", "");
    var modeOpts = CONFIG.modeOptions || ["Standard","Detailed","Minimal","Experimental"];
    var modeName = modeOpts[emChoice("modeChoice", modeOpts, 0)];
    var prompt = focusText || emS("dataText", "") || CONFIG.name;
    var built;
    if (op === "mcpGen") {
      built = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call",
        params: { name: prompt.split(" ").join("_").toLowerCase().substring(0, 40) || "after_effects_tool",
          arguments: { comp: c.name, mode: modeName, style: style, amount: Math.round(amt * 100),
                       layers: sel.map(function (l) { return l.name; }) } } }, null, 2);
    } else if (op === "gsapGen") {
      built = "// " + CONFIG.name + (" - GSAP starter (paste into your web project)" + String.fromCharCode(10)) +
        "gsap.to(\"." + (pattern || "layer").split(" ").join("-").toLowerCase() + "\", { x: " + Math.round(200 * amt) +
        ", opacity: 1, duration: " + emN("duration", 1.2) + ", ease: \"" + modeName.toLowerCase() + ("\", stagger: 0.08 });" + String.fromCharCode(10)) +
        "// Layers: " + emScope(c).map(function (l) { return l.name; }).join(", ");
    } else if (op === "scriptGen") {
      built = "// " + CONFIG.name + " script starter (" + modeName + (")" + String.fromCharCode(10) + "// Goal: ") + prompt + String.fromCharCode(10) +
        ("var comp = app.project.activeItem;" + String.fromCharCode(10) + "var layers = comp.selectedLayers;" + String.fromCharCode(10)) +
        "app.beginUndoGroup(\"" + CONFIG.name + ("\");" + String.fromCharCode(10)) +
        ("for (var i = 0; i < layers.length; i++) {" + String.fromCharCode(10) + "  // TODO: ") + (style || "apply your change") +
        (String.fromCharCode(10) + "  layers[i].name = layers[i].name; // amount x") + amt.toFixed(2) + (String.fromCharCode(10) + "}" + String.fromCharCode(10) + "app.endUndoGroup();");
    } else if (op === "slackMsg") {
      built = ":clapper: *" + c.name + "* render update (" + modeName + (")" + String.fromCharCode(10)) + prompt +
        (String.fromCharCode(10) + "Layers: ") + all.length + " | " + c.width + "x" + c.height + " @" + Math.round(fps) + "fps" +
        (style ? (String.fromCharCode(10) + "Notes: ") + style : "");
    } else if (op === "shortcutGen") {
      built = CONFIG.name + " shortcut plan (" + modeName + (")" + String.fromCharCode(10)) + emLines(emS("dataText", "") || prompt).map(function (l, idx) {
        return "Ctrl+" + (idx + 1) + "  ->  " + l; }).join(String.fromCharCode(10));
    } else {
      built = prompt + (style ? ", " + style : "") + " [" + modeName + ", amount " + Math.round(amt * 100) + "%" +
              (emB("extShow", false) && emS("extPattern", "") ? ", " + emS("extPattern", "") : "") + "]";
    }
    emCopy(built);
    var lib = emStore(CONFIG.name + ":library", []);
    if (!Array.isArray(lib)) lib = [];
    lib.unshift(built.substring(0, 500)); emSave(CONFIG.name + ":library", lib.slice(0, 30));
    if (op === "promptPlaceholder") {
      var ph2 = emAddSolid(c, CONFIG.name + " Placeholder", emColor("extColor", "#2A2A4A"),
                           Math.floor(emN("widthPx", c.width * 0.8)), Math.floor(emN("heightPx", c.height * 0.8)), c.width/2, c.height/2);
      var cap2 = emAddText(c, built.substring(0, 140), CONFIG.name + " Prompt", c.width/2, c.height * 0.88,
                           Math.floor(emN("textSize", 30) * amt) || 30, [1,1,1]);
      try { cap2.outPoint = ph2.outPoint; } catch (e) {}
      emStatus("Prompt copied + placeholder placed. Generate externally, then replace the placeholder. " + CONFIG.limit);
    } else {
      emStatus("Copied (" + built.length + " chars) and saved to library (" + Math.min(lib.length, 30) + "). " + CONFIG.limit);
    }
    return;
  }
  if (op === "libraryList") {
    var lib2 = emStore(CONFIG.name + ":library", []);
    if (!Array.isArray(lib2) || !lib2.length) { emStatus("Library is empty. Build/save something first."); return; }
    emReport(lib2.map(function (x, idx) { return (idx + 1) + ". " + String(x).substring(0, 160); }));
    emStatus("Library copied (" + lib2.length + " item(s)). Latest: " + String(lib2[0]).substring(0, 140));
    return;
  }
  if (op === "applyExpr" || op === "bounceExpr" || op === "pendulumExpr" || op === "curveApply") {
    layers = emScope(c).slice(0, cap);
    var propName = ["position","scale","rotation","opacity"][emChoice("propChoice", ["Position","Scale","Rotation","Opacity"], 0)];
    var freq = emN("speed", 2) * amt, decay = emN("threshold", 3);
    var code;
    if (op === "pendulumExpr") code = "var a=" + Math.round(28 * amt) + ",f=" + freq.toFixed(2) + ",d=" + decay.toFixed(2) + (";" + String.fromCharCode(10) + "value + a*Math.sin(time*f*6.2831)*Math.exp(-time*d*0.2);");
    else if (op === "bounceExpr") code = "var a=" + Math.round(60 * amt) + ",f=" + freq.toFixed(2) + ",d=" + decay.toFixed(2) + (";" + String.fromCharCode(10) + "var t=time%2;" + String.fromCharCode(10) + "value + [0,-a*Math.abs(Math.sin(t*f*3.14159))*Math.exp(-t*d)];");
    else if (op === "curveApply") code = "var e=" + (1 + amt).toFixed(2) + (";" + String.fromCharCode(10) + "var t=clamp(time/") + Math.max(0.2, emN("duration", 2)) + (",0,1);" + String.fromCharCode(10) + "value*(0.2+0.8*Math.pow(t,e));");
    else code = emS("dataText", "") || ("value + Math.sin(time*" + freq.toFixed(2) + ")*" + Math.round(20 * amt) + ";");
    n = 0;
    layers.forEach(function (l) { if (emExpr(emProp(l, propName), code)) n++; });
    emCopy(code);
    emStatus("Applied expression to " + n + " layer(s) (" + propName + ") and copied the code. " + CONFIG.limit);
    return;
  }
  if (op === "easeKeys") {
    layers = emScope(c);
    var inInf = emClamp(emN("threshold", 65) * amt, 0, 100), outInf = emClamp(emN("speed", 65), 0, 100);
    n = 0;
    layers.forEach(function (l) {
      emProps(l).forEach(function (pair) {
        var p = pair[1];
        for (var k = 1; k <= emKeys(p); k++) {
          try {
            if (p.setTemporalEaseAtKey) {
              try { p.setTemporalEaseAtKey(k, [new KeyframeEase(0, inInf)], [new KeyframeEase(0, outInf)]); }
              catch (e1) { p.setTemporalEaseAtKey(k, inInf / 100, outInf / 100); }
            }
            n++;
          } catch (e) {}
        }
      });
    });
    emStatus("Eased " + n + " keyframe(s) (in " + Math.round(inInf) + "%, out " + Math.round(outInf) + "%).");
    return;
  }
  if (op === "stagger" || op === "sequence" || op === "trimLayers") {
    layers = emScope(c).slice(0, cap);
    if (emB("reverseToggle", false)) layers = layers.slice().reverse();
    if (emN("seedNum", 0) > 0) {
      var rnd = emRand(emN("seedNum", 1));
      for (i = layers.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = layers[i]; layers[i] = layers[j]; layers[j] = tmp; }
    }
    var gap = Math.floor(emN("gapFrames", 6) * amt);
    if (op === "stagger") layers.forEach(function (l, idx) { emShift(l, idx * gap * fd); });
    else if (op === "sequence") {
      var tcur = layers.length ? layers[0].inPoint : 0;
      layers.forEach(function (l) {
        var dur3 = Math.max(fd, l.outPoint - l.inPoint);
        emShift(l, tcur - l.inPoint); tcur += dur3 + gap * fd;
      });
    } else {
      layers.forEach(function (l) {
        try {
          if (emB("focusToggle", false)) l.outPoint = Math.min(c.duration || l.outPoint, l.inPoint + Math.max(fd, emN("duration", 3)));
          else { l.inPoint = Math.max(0, (c.time || 0)); }
        } catch (e) {}
      });
    }
    emStatus(op + " applied to " + layers.length + " layer(s), gap " + gap + " frame(s).");
    return;
  }
  if (op === "alignLayers" || op === "distribute" || op === "centerLayers" || op === "randomize") {
    layers = emScope(c).slice(0, cap);
    var alignMode = emChoice("modeChoice", ["Left","Center X","Right","Top","Middle Y","Bottom"], 1);
    var rnd2 = emRand(emN("seedNum", 7));
    layers.forEach(function (l, idx) {
      var p = emPos(l), sz = emSize(l, c);
      if (op === "centerLayers") emSetPos(l, c.width / 2, c.height / 2);
      else if (op === "randomize") emSetPos(l, p[0] + (rnd2() - 0.5) * 220 * amt, p[1] + (rnd2() - 0.5) * 220 * amt);
      else if (op === "distribute") {
        var t2 = layers.length > 1 ? idx / (layers.length - 1) : 0.5;
        if (emB("focusToggle", false)) emSetPos(l, p[0], c.height * (0.12 + 0.76 * t2));
        else emSetPos(l, c.width * (0.12 + 0.76 * t2), p[1]);
      } else {
        if (alignMode === 0) emSetPos(l, sz[0] / 2 + 24, p[1]);
        else if (alignMode === 1) emSetPos(l, c.width / 2, p[1]);
        else if (alignMode === 2) emSetPos(l, c.width - sz[0] / 2 - 24, p[1]);
        else if (alignMode === 3) emSetPos(l, p[0], sz[1] / 2 + 24);
        else if (alignMode === 4) emSetPos(l, p[0], c.height / 2);
        else emSetPos(l, p[0], c.height - sz[1] / 2 - 24);
      }
    });
    emStatus(op + " applied to " + layers.length + " layer(s).");
    return;
  }
  if (op === "cleanup" || op === "restoreTagged") {
    var tag2 = "[" + CONFIG.name + "] ";
    n = 0;
    all.forEach(function (l) {
      try {
        if (op === "restoreTagged") {
          if (l.name.indexOf(tag2) === 0) { l.enabled = true; l.name = l.name.substring(tag2.length); n++; }
        } else {
          var empty = emIsText(l) && !emTextOf(l).trim();
          var junk = l.guideLayer || empty || (pattern && l.name.toLowerCase().indexOf(pattern.toLowerCase()) >= 0);
          if (junk && l.name.indexOf(tag2) !== 0) { l.name = tag2 + l.name; l.enabled = false; n++; }
        }
      } catch (e) {}
    });
    emStatus(op === "cleanup" ? ("Tagged + disabled " + n + " guide/empty/matching layer(s). Restore before final render.")
                               : ("Restored " + n + " tagged layer(s)."));
    return;
  }
  if (op === "organize") {
    layers = emScope(c).slice(0, cap);
    var folder = emS("prefix", "") || focusText || CONFIG.name;
    n = 0;
    layers.forEach(function (l, idx) {
      try {
        var clean = emStripTag(l.name);
        l.name = "[" + folder + "] " + emPad(idx + 1, 2) + " " + clean;
        n++;
      } catch (e) {}
    });
    lines = layers.map(function (l) { return folder + "/" + l.name; });
    emReport(lines);
    emStatus("Organised " + n + " layer(s) under \"" + folder + "\" (folder list copied). " + CONFIG.limit);
    return;
  }
  if (op === "snapshot" || op === "compareSnapshot" || op === "autosave") {
    var inv = emInventory(c);
    if (op === "compareSnapshot") {
      var old = emStore(CONFIG.name + ":snapshot", []);
      if (!Array.isArray(old) || !old.length) { emStatus("No snapshot saved yet. Save one first."); return; }
      var oldNames = {}; old.forEach(function (r) { oldNames[String(r).split(String.fromCharCode(9))[0]] = 1; });
      var added = inv.filter(function (r) { return !oldNames[r.split(String.fromCharCode(9))[0]]; });
      emReport(["Snapshot diff for " + c.name, "was " + old.length + " layers, now " + inv.length].concat(added));
      emStatus("Snapshot diff copied: was " + old.length + ", now " + inv.length + " layer(s), " + added.length + " new.");
    } else {
      emSave(CONFIG.name + ":snapshot", inv);
      emSave(CONFIG.name + ":snapshotTime", emTimecode(c.time || 0, fps));
      emReport([CONFIG.name + " snapshot - " + c.name].concat(inv));
      emStatus("Snapshot saved + copied (" + inv.length + " layers). " + CONFIG.limit);
    }
    return;
  }
  if (op === "stashSave" || op === "stashRestore") {
    if (op === "stashSave") {
      layers = emScope(c);
      var data = layers.map(function (l) { var p = emPos(l); return { name: l.name, x: p[0], y: p[1], inP: l.inPoint, outP: l.outPoint }; });
      emSave(CONFIG.name + ":stash", data);
      emStatus("Stashed " + data.length + " layer(s) (position + timing).");
    } else {
      var stash = emStore(CONFIG.name + ":stash", []);
      if (!Array.isArray(stash) || !stash.length) { emStatus("Stash is empty."); return; }
      n = 0;
      stash.forEach(function (s) {
        var l = all.filter(function (x) { return x.name === s.name; })[0];
        if (l) { emSetPos(l, s.x, s.y); try { l.inPoint = s.inP; l.outPoint = s.outP; } catch (e) {} n++; }
      });
      emStatus("Restored " + n + "/" + stash.length + " stashed layer(s) by name.");
    }
    return;
  }
  if (op === "intersections") {
    layers = emScope(c).slice(0, Math.min(cap, 40));
    if (layers.length < 2) throw new Error("Select at least two layers whose bounds should intersect.");
    n = 0;
    for (i = 0; i < layers.length; i++) for (var j2 = i + 1; j2 < layers.length; j2++) {
      var a = layers[i], b = layers[j2], pa = emPos(a), pb = emPos(b), sa = emSize(a, c), sb = emSize(b, c);
      var x0 = Math.max(pa[0] - sa[0]/2, pb[0] - sb[0]/2), x1 = Math.min(pa[0] + sa[0]/2, pb[0] + sb[0]/2);
      var y0 = Math.max(pa[1] - sa[1]/2, pb[1] - sb[1]/2), y1 = Math.min(pa[1] + sa[1]/2, pb[1] + sb[1]/2);
      if (x1 > x0 && y1 > y0 && n < cap) {
        emAddNull(c, "X " + a.name + " / " + b.name, (x0 + x1) / 2, (y0 + y1) / 2);
        emMarker(c, c.time || 0, "Intersect " + a.name + " x " + b.name, "#FF3CA6");
        n++;
      }
    }
    emStatus("Found " + n + " bounding-box intersection(s); placed controller nulls at overlap centres.");
    return;
  }
  if (op === "combine") {
    layers = emScope(c).slice(0, cap);
    if (!layers.length) throw new Error("Select the parts to combine first.");
    var ctrl = emAddNull(c, (focusText || CONFIG.name) + " Controller", c.width/2, c.height/2);
    n = 0;
    layers.forEach(function (l, idx) {
      var d = emDup(l, ""); d.name = (focusText || CONFIG.name) + " part " + (idx + 1) + " / " + l.name;
      emExpr(emProp(d, "position"), "value + (thisComp.layer(\"" + ctrl.name + "\").transform.position - [" + Math.round(c.width/2) + "," + Math.round(c.height/2) + "])*" + amt.toFixed(2) + ";");
      n++;
    });
    emStatus("Combined " + n + " part(s) as copies linked to \"" + ctrl.name + "\". Move the controller to move the assembly.");
    return;
  }
  if (op === "localizerApply" || op === "localizerAudit") {
    var dict = {};
    emLines(emS("dataText", "")).forEach(function (line) {
      var p = line.split("=");
      if (p.length >= 2) dict[p[0].trim()] = p.slice(1).join("=").trim();
    });
    layers = all.filter(emIsText);
    var missing = [], done = 0, cjk = 0;
    layers.forEach(function (l) {
      var t = emTextOf(l).trim();
      if (emHasCJK(t)) cjk++;
      if (dict[t]) { if (op === "localizerApply" && emSetText(l, dict[t])) done++; }
      else if (t) missing.push(t);
    });
    lines = ["Localisation audit (" + (focusText || "target") + ")", layers.length + " text layers, " + cjk + " already CJK",
             "Dictionary entries: " + Object.keys(dict).length, "Untranslated:"].concat(missing);
    emReport(lines);
    emStatus(op === "localizerApply" ? ("Translated " + done + " layer(s); " + missing.length + " untranslated (list copied).")
                                      : ("Audit copied: " + layers.length + " text, " + missing.length + " untranslated, " + cjk + " CJK."));
    return;
  }
  if (op === "lowerThird" || op === "chartShapes" || op === "sheetGrid") {
    var title = focusText || CONFIG.name;
    if (op === "lowerThird") {
      var bw = Math.floor(c.width * 0.62 * amt), bh = Math.floor(emN("textSize", 54) * 2.1);
      emAddSolid(c, title + " Bar", emColor("extColor", "#101828"), bw, bh, bw/2 + 60, c.height * 0.82);
      emAddSolid(c, title + " Accent", emColor("colorPick", "#FFC53D"), 14, bh, 67, c.height * 0.82);
      emAddText(c, title, title + " Title", bw/2 + 90, c.height * 0.80, Math.floor(emN("textSize", 54) * amt) || 54, [1,1,1]);
      emAddText(c, emS("styleText", "Subtitle / role"), title + " Subtitle", bw/2 + 90, c.height * 0.80 + bh * 0.42,
                Math.floor(emN("textSize", 54) * 0.55) || 30, emHexRgb(emColor("colorPick", "#FFC53D")));
      emStatus("Lower third built: bar, accent, title, subtitle. Edit text layers to personalise.");
    } else if (op === "chartShapes") {
      var nums = (emS("dataText", "") || "40,65,30,80,55,90").split(",").map(function (x) { return parseFloat(x) || 0; }).filter(function (x) { return x > 0; });
      var maxV2 = Math.max.apply(null, nums.concat([1]));
      nums.slice(0, cap).forEach(function (v, idx) {
        var h = c.height * 0.55 * (v / maxV2) * amt;
        var x = c.width * (0.12 + 0.76 * (nums.length > 1 ? idx / (nums.length - 1) : 0.5));
        emAddSolid(c, "Bar " + (idx + 1) + " (" + v + ")", idx % 2 ? emColor("extColor", "#3CA9FF") : emColor("colorPick", "#FFC53D"),
                   Math.floor(c.width * 0.7 / Math.max(nums.length, 1)), Math.floor(h), x, c.height * 0.85 - h / 2);
        emAddText(c, String(v), "Bar label " + (idx + 1), x, c.height * 0.85 - h - 26, 30, [1,1,1]);
      });
      emStatus("Built " + Math.min(nums.length, cap) + " chart bar(s) from data.");
    } else {
      var cols = Math.max(1, Math.floor(emN("count", 6))), rowsN = Math.max(1, Math.floor(emN("every", 4)));
      var cw = c.width / cols, ch = c.height / rowsN;
      n = 0;
      for (var ry = 0; ry < rowsN && n < cap; ry++) for (var cx = 0; cx < cols && n < cap; cx++) {
        emAddSolid(c, "Cell " + (n + 1), (cx + ry) % 2 ? emColor("extColor", "#22304A") : emColor("colorPick", "#FFC53D"),
                   Math.floor(cw * 0.92), Math.floor(ch * 0.92), cw * (cx + 0.5), ch * (ry + 0.5));
        emAddText(c, String(n + 1), "Cell label " + (n + 1), cw * (cx + 0.5), ch * (ry + 0.5), 34, [1,1,1]);
        n++;
      }
      emStatus("Built " + n + " sheet cell(s) (" + cols + "x" + rowsN + "). Replace cells with frames/sprites.");
    }
    return;
  }
  if (op === "findReplace") {
    var find = pattern, repl = emS("nameTpl", "");
    if (!find) throw new Error("Enter the text/name to find first.");
    n = 0;
    emScope(c).forEach(function (l) {
      if (emIsText(l) && emTextOf(l).indexOf(find) >= 0) { if (emSetText(l, emTextOf(l).split(find).join(repl))) n++; }
      else if (l.name.indexOf(find) >= 0) { try { l.name = l.name.split(find).join(repl); n++; } catch (e) {} }
    });
    emStatus("Replaced \"" + find + "\" in " + n + " layer(s).");
    return;
  }
  if (op === "duplicateVersions") {
    layers = emScope(c).slice(0, cap);
    var count = Math.max(1, Math.floor(emN("count", 3) * amt));
    n = 0;
    for (i = 1; i <= count; i++) layers.forEach(function (l) {
      var d = emDup(l, ""); d.name = l.name + " v" + (i + 1) + (focusText ? " " + focusText : "");
      emShift(d, i * Math.max(1, emN("duration", 5)));
      n++;
    });
    emStatus("Created " + n + " version copie(s) offset in time.");
    return;
  }
  if (op === "launchTool") {
    var tool = focusText || CONFIG.name;
    var starter = emChoice("modeChoice", ["Null Controller","Text Starter","Shape Starter","Solid Starter"], 0);
    var made;
    if (starter === 1) made = emAddText(c, tool, tool + " Starter", c.width/2, c.height/2, Math.floor(emN("textSize", 54) * amt) || 54, [1,1,1]);
    else if (starter === 2) made = emAddShape(c, "roundedSquare", tool + " Starter", c.width/2, c.height/2, 160, emHexRgb(emColor("colorPick", "#FFC53D")));
    else if (starter === 3) made = emAddSolid(c, tool + " Starter", emColor("extColor", "#22304A"), Math.floor(c.width*0.6), Math.floor(c.height*0.6), c.width/2, c.height/2);
    else made = emAddNull(c, tool + " Controller", c.width/2, c.height/2);
    var favs = emStore(CONFIG.name + ":favourites", []);
    if (!Array.isArray(favs)) favs = [];
    if (favs.indexOf(tool) < 0) favs.unshift(tool);
    emSave(CONFIG.name + ":favourites", favs.slice(0, 24));
    emSelectOnly(c, [made]);
    emStatus("Launched \"" + tool + "\" starter (" + made.name + "). Favourites: " + favs.slice(0, 6).join(", ") + ". " + CONFIG.limit);
    return;
  }
  if (op === "memoApply") {
    layers = emScope(c);
    var memo = emS("dataText", "") || focusText;
    n = 0;
    layers.forEach(function (l) {
      try { l.name = emStripMemo(l.name) + " [memo: " + memo.substring(0, 40) + "]"; n++; } catch (e) {}
    });
    emSave(CONFIG.name + ":memo", memo);
    emStatus("Memo attached to " + n + " layer name(s) and saved in the panel.");
    return;
  }
  emStatus("Ready. " + CONFIG.limit);
}

var f1_audit = withUndo("Automation Toolkit Pro Audit Project / Comp", function () { runOp("audit"); });
var f2_selectMatch = withUndo("Automation Toolkit Pro Select Matching", function () { runOp("selectMatch"); });
var f3_systemReport = withUndo("Automation Toolkit Pro System Report", function () { runOp("systemReport"); });
var f4_rename = withUndo("Automation Toolkit Pro Rename Layers", function () { runOp("rename"); });
var f5_organize = withUndo("Automation Toolkit Pro Organise Under Folder Tag", function () { runOp("organize"); });
var f6_tagToggle = withUndo("Automation Toolkit Pro Toggle Tag", function () { runOp("tagToggle"); });
var f7_cleanup = withUndo("Automation Toolkit Pro Tag + Disable Junk", function () { runOp("cleanup"); });
var f8_restoreTagged = withUndo("Automation Toolkit Pro Restore Tagged", function () { runOp("restoreTagged"); });
var f9_snapshot = withUndo("Automation Toolkit Pro Save Snapshot", function () { runOp("snapshot"); });
var f10_compareSnapshot = withUndo("Automation Toolkit Pro Compare Snapshot", function () { runOp("compareSnapshot"); });
var f11_stashSave = withUndo("Automation Toolkit Pro Stash Selection", function () { runOp("stashSave"); });
var f12_stashRestore = withUndo("Automation Toolkit Pro Restore Stash", function () { runOp("stashRestore"); });
var f13_findReplace = withUndo("Automation Toolkit Pro Find & Replace", function () { runOp("findReplace"); });
var f14_report = withUndo("Automation Toolkit Pro Copy Settings", function () { runOp("report"); });
var f15_presetApply = withUndo("Automation Toolkit Pro Apply Preset", function () { runOp("presetApply"); });
var f16_report = withUndo("Automation Toolkit Pro Copy All Settings", function () { runOp("report"); });
var f17_audit = withUndo("Automation Toolkit Pro Comp Info / Audit", function () { runOp("audit"); });
var f18_audit = withUndo("Automation Toolkit Pro Audit Project / Comp", function () { runOp("audit"); });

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
(function(){ var __orig=f17_audit; f17_audit=function(){ __orig(); __vdAct("layer","Automation Toolkit Pro Comp Info / Audit"); }; })();
(function(){ var __orig=f18_audit; f18_audit=function(){ __orig(); __vdAct("layer","Automation Toolkit Pro Audit Project / Comp"); }; })();
(function(){ var __orig=f1_audit; f1_audit=function(){ __orig(); __vdAct("layer","Automation Toolkit Pro Audit Project / Comp"); }; })();
(function(){ var __orig=f3_systemReport; f3_systemReport=function(){ __orig(); __vdAct("all","Automation Toolkit Pro System Report"); }; })();
