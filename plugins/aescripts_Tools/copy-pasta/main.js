
function emSplitChars(s,chars){var out=[],cur="";s=String(s);for(var i=0;i<s.length;i++){var ch=s.charAt(i);if(chars.indexOf(ch)>=0){if(cur)out.push(cur);cur="";}else cur+=ch;}if(cur)out.push(cur);return out;}
function emStripTag(s){s=String(s);if(s.charAt(0)==="["){var e=s.indexOf("]");if(e>0){s=s.substring(e+1);while(s.charAt(0)===" ")s=s.substring(1);}}return s;}
function emStripMemo(s){s=String(s);var i=s.indexOf("[memo:");if(i>=0){var e=s.indexOf("]",i);s=s.substring(0,i)+(e>=0?s.substring(e+1):"");}return s;}
function emNumsAll(s){var out=[],cur="",dot=false;s=String(s);for(var i=0;i<=s.length;i++){var ch=i<s.length?s.charAt(i):" ";var dig=ch>="0"&&ch<="9";if(dig||(ch==="."&&cur&&!dot)||(ch==="-"&&!cur)){if(ch===".")dot=true;cur+=ch;}else{if(cur&&cur!=="-")out.push(parseFloat(cur));cur="";dot=false;}}return out;}
function emStripNumSuffix(s){s=String(s);var i=s.length;while(i>0&&s.charAt(i-1)>="0"&&s.charAt(i-1)<="9")i--;if(i<s.length&&i>0&&s.charAt(i-1)==="_")return s.substring(0,i-1);return s;}
function emTcMatch(s){var p=String(s).split(" ");for(var i=0;i<p.length;i++){if(p[i].split(":").length>=3)return [p[i]];}return null;}
function emNameMatch(s){s=String(s);var q=s.indexOf('"');if(q>=0){var e=s.indexOf('"',q+1);if(e>q+1)return [s.substring(q,e+1),s.substring(q+1,e)];}var p=s.split(" ");for(var i=0;i<p.length;i++){if(p[i].indexOf(".")>0)return [p[i],p[i]];}return null;}
function emRangeMatch(s){var p=String(s).split(" ").filter(function(x){return x.length;});if(p.length>=2)return [s,p[0],p[p.length>2?1:1],p.slice(p.length>2?2:1).join(" ")];return null;}
// Copy Pasta - independent AUREA panel implementation. Not affiliated with aescripts.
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

// ---- extra_missing3 panel helpers ----
function emCsv(text){return emLines(text).map(function(l){return emSplitChars(l,",;").map(function(s){return s.trim();});});}
function emNums(text){var m=emNumsAll(text);return m?m.map(Number):[];}
function emPresetIdx(){return Math.floor(emN("presetChoice",0));}
function emPresetScale(){var t=[1,1,0.5,1.6,2.4,0.8,1.25,1.1,0.9,1,0.85,0.65,1.45,1.3];return t[emPresetIdx()%14]||1;}
function emApplyPreset(){var i=emPresetIdx();emSave("presetIdx.community.extra3.copy-pasta",i);
 emStatus("Preset "+(i+1)+"/14 applied (amount scale x"+emPresetScale()+"). It scales the main action until you change it.");}
function emDescribePreset(){var t="Preset "+(emPresetIdx()+1)+"/14 scale x"+emPresetScale();
 emCopy(t);emStatus(t+" (copied). Presets scale the main action; fine controls stay in the tabs.");}
function emKey(p,t,v){if(p&&p.setValueAtTime){try{p.setValueAtTime(t,v);return 1;}catch(e){}}return 0;}
function emExprAll(layers,prop,code){var n=0;layers.forEach(function(l){if(emExpr(emProp(l,prop),code))n++;});return n;}
function emBakeKeys(layers,frames,stepFn){var c=emComp(),fd=c.frameDuration||1/30,n=0;
 layers.forEach(function(l){emProps(l).forEach(function(pr){for(var i=0;i<=frames;i++){var t=(c.time||0)+i*fd;
   var v=stepFn(l,pr[0],i,frames);if(v!==null&&v!==undefined)n+=emKey(pr[1],t,v);}});});return n;}
function emMarkers(c){var out=[];try{var ms=c.markers||[];for(var i=0;i<ms.length;i++)out.push(ms[i]);}catch(e){}return out;}
function emAmpKeys(layers,prop,base,amp,times,vals){var n=0;
 layers.forEach(function(l){var p=emProp(l,prop);if(!p)return;
  times.forEach(function(t,i){var v=vals[i];var cur=emVec(emVal(p),[base,base,0]);
   if(prop==="opacity"||prop==="rotation")n+=emKey(p,t,base+v*amp);
   else if(prop==="scale")n+=emKey(p,t,[base+v*amp,base+v*amp]);
   else n+=emKey(p,t,[cur[0],cur[1]-v*amp]);});});return n;}
function emLayerByName(c,name){var a=emAll(c);for(var i=0;i<a.length;i++)if(a[i].name===name)return a[i];return null;}
function emRename(layers,prefix,suffix,start){var n=0;layers.forEach(function(l,i){
 try{l.name=(prefix||"")+emStripNumSuffix(l.name)+(suffix||"")+"_"+emPad((start||1)+i,2);n++;}catch(e){}});return n;}

function emSelectAllLayers(){var c=emComp();emSelectOnly(c,emAll(c));emStatus("Selected all layers.");}
function emHideSelected(){var c=emComp(),n=0;emSel(c,true).forEach(function(l){try{l.enabled=false;n++;}catch(e){}});emStatus("Hid "+n+" layer(s).");}
function emShowAllLayers(){var c=emComp(),n=0;emAll(c).forEach(function(l){try{l.enabled=true;n++;}catch(e){}});emStatus("Showed "+n+" layers.");}
function emStaggerSelected(){var c=emComp(),sel=emSel(c,true);emStagger(c,sel,Math.round(emN("wfStagger",4)),false,0);emStatus("Staggered "+sel.length+" layers by "+emN("wfStagger",4)+" frames.");}
function emSequenceSelected(){var c=emComp(),sel=emSel(c,true);emSequence(c,sel,Math.round(emN("wfGap",0)),false);emStatus("Sequenced "+sel.length+" layers.");}
function emCopyLayerNames(){var c=emComp();var names=emSel(c).map(function(l){return l.name;});
 if(!names.length)names=emAll(c).map(function(l){return l.name;});
 emCopy(names.join(String.fromCharCode(10)));emStatus("Copied "+names.length+" layer names.");}
function emReport(title,lines){var t=title+String.fromCharCode(10)+lines.join(String.fromCharCode(10));emCopy(t);
 emStatus(title+": "+lines.slice(0,3).join(" | ").substring(0,260)+" (full report copied)");}


function cpLayers(c){return emAll(c).filter(function(l){return l.name.indexOf("CP_")===0;});}
var cpPaste=withUndo("Copy Pasta Paste",function(){var c=emComp(),raw=String(emG("cpText","")).trim();
 if(!raw)throw new Error("Paste text, a URL or a data URI into the box first.");
 var kind=Math.floor(emN("cpKind",0));
 var isImg=emIsImg(raw);
 var isHex=emIsHex(raw,true);
 if(kind===3||(kind===0&&isHex)){var hex=raw.charAt(0)==="#"?raw:"#"+raw;
  emAddSolid(c,"CP_Swatch_"+hex.substring(1),hex,420,280,c.width/2,c.height/2);
  emStatus("Colour swatch layer created: "+hex);return;}
 if(kind===2||(kind===0&&isImg)){
  var l=emAddShape(c,"roundedSquare","CP_Image_Placeholder",c.width/2,c.height/2,emN("cpSize",100)*2.2,"#2A3242");
  emAddText(c,("IMAGE" + String.fromCharCode(10))+raw.substring(0,72),"CP_Image_Label",c.width/2,c.height/2,30,"#FFFFFF");
  emCopy(raw);
  emStatus("Image placeholder created and URL copied. AUREA panels cannot import clipboard bitmaps directly - import the file, then replace the placeholder.");return;}
 if(kind===4||(kind===0&&raw.charAt(0)==="{")){
  var data=null;try{data=JSON.parse(raw);}catch(e){}
  if(data){var lines=Object.keys(data).map(function(k){return k+": "+JSON.stringify(data[k]);});
   emAddText(c,lines.join(String.fromCharCode(10)),"CP_JSON_Data",c.width/2,c.height/2,34,"#FFFFFF");
   emStatus("JSON pasted as "+lines.length+"-line data text layer.");return;}}
 var t=emAddText(c,raw,"CP_Text",c.width/2,c.height/2,48*emN("cpSize",100)/100,"#FFFFFF");
 emStatus("Text layer pasted ("+raw.length+" chars).");});
var cpLines=withUndo("Copy Pasta Lines",function(){var c=emComp(),lines=emLines(emG("cpText",""));
 lines.forEach(function(l,i){emAddText(c,l.substring(0,90),"CP_Line_"+emPad(i+1,2),
  c.width/2,c.height*0.2+i*56,40,"#FFFFFF");});
 emStatus("Pasted "+lines.length+" lines as separate text layers.");});
var cpArrangeFn=withUndo("Copy Pasta Arrange",function(){var c=emComp(),layers=cpLayers(c);
 if(!layers.length)layers=emSel(c,true);
 var mode=Math.floor(emN("cpArrange",0)),gap=emN("cpGap",36),cols=Math.round(emN("cpCols",4));
 var r=emRand(42);
 layers.forEach(function(l,i){var x,y;
  if(mode===1){x=c.width*0.15+i*(180+gap);y=c.height/2;}
  else if(mode===2){x=c.width/2;y=c.height*0.15+i*(90+gap);}
  else if(mode===3){x=c.width*0.25+i*(54+gap*0.4);y=c.height*0.25+i*(40+gap*0.3);}
  else if(mode===4){x=c.width*(0.15+r()*0.7);y=c.height*(0.15+r()*0.7);}
  else{x=c.width/2+((i%cols)-(cols-1)/2)*(220+gap);
   y=c.height/2+(Math.floor(i/cols)-1)*(170+gap);}
  emSetPos(l,x,y);});
 emStatus("Arranged "+layers.length+" layers.");});
var cpFit=withUndo("Copy Pasta Fit",function(){var c=emComp(),sel=emSel(c,true),n=0;
 sel.forEach(function(l){var sz=emSize(l,c);var k=Math.min(c.width*0.9/sz[0],c.height*0.9/sz[1]);
  var s=emProp(l,"scale");var cur=emVec(emVal(s||{}),[100,100]);
  if(s)try{s.setValue([cur[0]*k,cur[1]*k]);n++;}catch(e){}
  emSetPos(l,c.width/2,c.height/2);});
 emStatus("Fitted "+n+" layer(s) to comp.");});
var cpCopyNames=withUndo("Copy Pasta Names",function(){var c=emComp();
 var names=emSel(c).map(function(l){return l.name;});
 if(!names.length)names=cpLayers(c).map(function(l){return l.name;});
 emCopy(names.join(String.fromCharCode(10)));emStatus("Copied "+names.length+" layer names.");});
var cpCopyText=withUndo("Copy Pasta CopyText",function(){var c=emComp(),sel=emSel(c,true);
 var txt=sel.map(emTextOf).filter(Boolean).join(String.fromCharCode(10));emCopy(txt);
 emStatus(txt?"Copied text from selection.":"Selected layers have no source text.");});
var cpSwatch=withUndo("Copy Pasta Swatch",function(){var c=emComp();
 var m=String(emG("cpText","")).split(" ").filter(function(x){return x.length>=6;});
 m.slice(0,12).forEach(function(hex,i){hex=hex.charAt(0)==="#"?hex:"#"+hex;
  emAddSolid(c,"CP_Swatch_"+hex.substring(1),hex,180,180,
   c.width*0.2+(i%6)*200,c.height*0.35+Math.floor(i/6)*220);});
 emStatus("Created "+Math.min(m.length,12)+" swatches from hex codes in the paste box.");});
var cpDelete=withUndo("Copy Pasta Delete",function(){var c=emComp(),n=0;
 cpLayers(c).forEach(function(l){try{l.remove();n++;}catch(e){}});emStatus("Deleted "+n+" pasted layers.");});
var cpReport=withUndo("Copy Pasta Report",function(){var c=emComp();
 emReport("Copy Pasta report",["Pasted layers: "+cpLayers(c).length,
 "Paste box chars: "+String(emG("cpText","")).length]);});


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
(function(){ var __orig=cpReport; cpReport=function(){ __orig(); __vdAct("all","Copy Pasta Paste Report"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","Copy Pasta Comp Info"); }; })();
