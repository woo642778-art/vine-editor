// Templater - independent AUREA panel implementation. Not affiliated with Dataclay.
// Bodymovin - independent AUREA panel implementation. Not affiliated with Hernan Torrisi.
// Shared panel helpers (extra_missing batch). Independent implementation.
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
function emStatus(m) { try { ui.setText("status", m); } catch (e) {} }
function emToast(m) { try { ui.toast(m); } catch (e) {} }
function emG(id, d) { try { var v = ui.get(id); return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function emN(id, d) { var v = Number(emG(id, d)); return isFinite(v) ? v : d; }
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

function emPad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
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
function emKeyList(p) {
  var out = [];
  for (var k = 1; k <= emKeys(p); k++) { var item = { t: 0, v: null }; try { item.t = p.keyTime(k); item.v = p.keyValue(k); } catch (e) {} out.push(item); }
  return out;
}
function emEaseKeys(layers, inInf, outInf, interp) {
  var n = 0;
  layers.forEach(function (l) { emProps(l).forEach(function (pair) {
    var p = pair[1];
    for (var k = 1; k <= emKeys(p); k++) {
      try {
        if (interp) p.setInterpolationTypeAtKey(k, interp);
        else if (p.setTemporalEaseAtKey) {
          try { p.setTemporalEaseAtKey(k, [new KeyframeEase(0, inInf)], [new KeyframeEase(0, outInf)]); }
          catch (e1) { p.setTemporalEaseAtKey(k, inInf / 100, outInf / 100); }
        }
        n++;
      } catch (e) {}
    }
  }); });
  return n;
}
function emShift(l, dt) {
  try { l.startTime = (l.startTime || 0) + dt; } catch (e) {}
  try { l.inPoint = l.inPoint + dt; l.outPoint = l.outPoint + dt; } catch (e2) {}
}
function emStagger(c, layers, frames, reverse, shuffleSeed) {
  var list = layers.slice(); if (reverse) list.reverse();
  if (shuffleSeed) { var r = emRand(shuffleSeed);
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = list[i]; list[i] = list[j]; list[j] = t; } }
  var fd = c.frameDuration || (1 / (c.frameRate || 30));
  list.forEach(function (l, i) { emShift(l, i * frames * fd); });
  return list.length;
}
function emSequence(c, layers, gapFrames, reverse) {
  var list = layers.slice(); if (reverse) list.reverse();
  var fd = c.frameDuration || (1 / (c.frameRate || 30));
  var t = list.length ? list[0].inPoint : 0;
  list.forEach(function (l) { var dur = Math.max(fd, l.outPoint - l.inPoint); emShift(l, t - l.inPoint); t += dur + gapFrames * fd; });
  return list.length;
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
function emClearExpr(layers) {
  var n = 0;
  layers.forEach(function (l) { emProps(l).forEach(function (pair) {
    try { if (pair[1].expression) { pair[1].expression = ""; n++; } } catch (e) {} }); });
  return n;
}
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
  var nums = String(s || "").split(":").map(function (p) { return parseFloat(p) || 0; });
  if (nums.length === 1) return nums[0];
  if (nums.length === 2) return nums[0]*60 + nums[1];
  if (nums.length === 3) return nums[0]*3600 + nums[1]*60 + nums[2];
  return nums[0]*3600 + nums[1]*60 + nums[2] + nums[3]/(fps || 30);
}
function emLines(text) {
  return String(text || "").split(String.fromCharCode(10)).map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
}
function emInfo() {
  var c = emComp(), all = emAll(c), sel = emSel(c), keys = 0;
  sel.forEach(function (l) { emProps(l).forEach(function (p) { keys += emKeys(p[1]); }); });
  emStatus(c.name + " " + c.width + "x" + c.height + " @ " + Math.round(c.frameRate || 30) + "fps, " +
    all.length + " layers, " + sel.length + " selected, " + keys + " keys on selection, playhead " +
    emTimecode(c.time || 0, c.frameRate || 30) + ".");
}

function tmRows(){var lines=emLines(emG("tmData",""));if(lines.length<2)throw new Error("Paste TSV with a header row (layer names) plus data rows.");
 var head=lines[0].split(String.fromCharCode(9)).map(function(s){return s.trim();});
 return {head:head,rows:lines.slice(1).map(function(l){return l.split(String.fromCharCode(9));})};}
function tmApply(c,row,head,suffix){var byName={},n=0;emAll(c).forEach(function(l){byName[l.name]=l;byName[l.name.split("{{").join("").split("}}").join("")]=l;});
 head.forEach(function(h,i){var l=byName[h];if(!l||row[i]===undefined)return;var v=String(row[i]).trim();
  if(emIsText(l)){if(emSetText(l,v))n++;}
  else if(emIsHex(v)){try{l.fillColor=emHexRgb(v);n++;}catch(e){}}
  else if(!isNaN(parseFloat(v))){var o=emProp(l,"opacity");if(o)try{o.setValue(emClamp(parseFloat(v),0,100));n++;}catch(e2){}}});
 return n;}
var tmAudit=withUndo("Templater Audit",function(){var c=emComp(),d=tmRows(),names=emAll(c).map(function(l){return l.name.split("{{").join("").split("}}").join("");});
 var mapped=d.head.filter(function(h){return names.indexOf(h)>=0;});
 emStatus(d.rows.length+" data rows, columns "+d.head.join(", ")+"; mapped to layers: "+(mapped.join(", ")||"none - rename layers to match headers")+".");});
var tmPreview=withUndo("Templater Preview",function(){var c=emComp(),d=tmRows(),i=emClamp(Math.round(emN("tmRow",1))-1,0,d.rows.length-1);
 emStatus("Preview row "+(i+1)+": updated "+tmApply(c,d.rows[i],d.head)+" dynamic layer(s).");});
var tmReplicate=withUndo("Templater Replicate",function(){var c=emComp(),d=tmRows(),sel=emSel(c,true),max=Math.min(Math.round(emN("tmMax",20)),d.rows.length),made=0;
 for(var r=0;r<max;r++){var vn=emG("tmPattern","Version_{n}").split("{n}").join(String(r+1));
  sel.forEach(function(l){var dup=emDup(l,"");try{dup.name=vn+"_"+l.name;}catch(e){}made++;});
  tmApply(c,d.rows[r],d.head);}
 emStatus("Replicated "+max+" version(s) ("+made+" layers) and applied final row values; earlier versions keep duplicated values - preview/apply per row before export. True comp replication needs comp-duplicate API.");});
var tmQueue=withUndo("Templater Queue",function(){var d=tmRows(),rows=d.rows.map(function(r,i){return emG("tmPattern","Version_{n}").split("{n}").join(String(i+1))+String.fromCharCode(9)+r.join(String.fromCharCode(9));});
 emStatus(emCopy(rows.join(String.fromCharCode(10)))?"Render queue list copied ("+rows.length+" jobs).":"Clipboard unavailable.");});
var tmTag=withUndo("Templater Tag",function(){var c=emComp(),n=0;emSel(c,true).forEach(function(l){if(l.name.indexOf("{{")!==0){try{l.name="{{"+l.name+"}}";n++;}catch(e){}}});
 emStatus("Tagged "+n+" layer(s) as dynamic {{name}}; match spreadsheet headers to the inner name.");});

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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","Templater Comp Info"); }; })();
(function(){ var __orig=tmAudit; tmAudit=function(){ __orig(); __vdAct("all","Templater Audit Data / Mapping"); }; })();
(function(){ var __orig=tmPreview; tmPreview=function(){ __orig(); __vdAct("all","Templater Preview Row On Template"); }; })();
