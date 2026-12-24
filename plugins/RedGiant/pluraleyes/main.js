// PluralEyes - independent AUREA panel implementation. Not affiliated with Red Giant.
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

var GM_PRESETS=[{"peRefTime": 2.5, "peTargetTime": 4.1, "peApplyTo": 0, "peNudge": 1, "peDrift": 0}, {"peRefTime": 245.4, "peTargetTime": 316.8, "peApplyTo": 3, "peNudge": 64, "peDrift": -3.2}, {"peRefTime": 400.8, "peTargetTime": 472.2, "peApplyTo": 0, "peNudge": -44, "peDrift": -0.6}, {"peRefTime": 132.0, "peTargetTime": 203.4, "peApplyTo": 1, "peNudge": 18, "peDrift": 2.0}, {"peRefTime": 287.4, "peTargetTime": 358.8, "peApplyTo": 2, "peNudge": 81, "peDrift": -2.5}, {"peRefTime": 442.8, "peTargetTime": 90.0, "peApplyTo": 3, "peNudge": -27, "peDrift": 0.1}, {"peRefTime": 174.0, "peTargetTime": 245.4, "peApplyTo": 0, "peNudge": 35, "peDrift": 2.7}, {"peRefTime": 329.4, "peTargetTime": 400.8, "peApplyTo": 1, "peNudge": -72, "peDrift": -1.8}, {"peRefTime": 484.8, "peTargetTime": 132.0, "peApplyTo": 2, "peNudge": -10, "peDrift": 0.8}, {"peRefTime": 216.0, "peTargetTime": 287.4, "peApplyTo": 3, "peNudge": 52, "peDrift": 3.4}, {"peRefTime": 371.4, "peTargetTime": 442.8, "peApplyTo": 0, "peNudge": -55, "peDrift": -1.1}, {"peRefTime": 102.6, "peTargetTime": 174.0, "peApplyTo": 1, "peNudge": 7, "peDrift": 1.5}, {"peRefTime": 258.0, "peTargetTime": 329.4, "peApplyTo": 2, "peNudge": 69, "peDrift": -3.0}, {"peRefTime": 413.4, "peTargetTime": 484.8, "peApplyTo": 3, "peNudge": -39, "peDrift": -0.4}];
var GM_PRESET_NAMES=["Default", "Two Cameras", "Audio To Video", "CAM Layers", "AUD Layers", "Frame Nudge", "Align Starts", "Drift Fix", "Markers Only", "Report Export", "Big Offset", "Small Offset", "Select Sync", "Audit Timing"];
var gmApplyPreset=withUndo("PluralEyes Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("PluralEyes Save",function(){var s={};s["peRefTime"]=emG("peRefTime",null);s["peTargetTime"]=emG("peTargetTime",null);s["peApplyTo"]=emG("peApplyTo",null);s["peNudge"]=emG("peNudge",null);s["peDrift"]=emG("peDrift",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("PluralEyes Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function peOffset(){return emN("peRefTime",2.5)-emN("peTargetTime",4.1);}
function peTargets(c){
  var mode=Math.floor(emN("peApplyTo",0)),all=emAll(c);
  if(mode===0)return emSel(c,true);
  if(mode===1)return all.slice(1);
  if(mode===2)return all.filter(function(l){return l.name.toUpperCase().indexOf("CAM")>=0;});
  return all.filter(function(l){return l.name.toUpperCase().indexOf("AUD")>=0;});
}
var peCalc=withUndo("PluralEyes Calculate",function(){
  var c=emComp(),off=peOffset(),fps=c.frameRate||30;
  var msg="Offset = reference - target = "+off.toFixed(3)+"s ("+Math.round(off*fps)+" frames @ "+fps+"fps). Sync shifts target layers by this amount.";
  var sel=emSel(c);
  if(sel.length>=2){
    var auto=sel[0].inPoint-sel[1].inPoint;
    msg+=" Auto estimate from in-points of '"+sel[0].name+"' vs '"+sel[1].name+"': "+auto.toFixed(3)+"s ("+Math.round(auto*fps)+" frames); set Reference/Target to those in-points to use it.";
  } else {
    msg+=" Select the reference and target layers to get an automatic in-point estimate.";
  }
  emStatus(msg);
});
var peSync=withUndo("PluralEyes Sync",function(){
  var c=emComp(),layers=peTargets(c),off=peOffset();
  if(!layers.length)throw new Error("No target layers matched. Select layers or rename with CAM/AUD.");
  layers.forEach(function(l){emShift(l,off);});
  emMarker(c,emN("peRefTime",2.5),"PluralEyes sync point","#3CE8C3");
  emStatus("Shifted "+layers.length+" layer(s) by "+off.toFixed(3)+"s to align events at "+emN("peRefTime",2.5)+"s.");
});
var peNudgeApply=withUndo("PluralEyes Nudge",function(){
  var c=emComp(),sel=emSel(c,true),dt=emN("peNudge",1)/(c.frameRate||30);
  sel.forEach(function(l){emShift(l,dt);});
  emStatus("Nudged "+sel.length+" layer(s) by "+emN("peNudge",1)+" frame(s).");
});
var peAlign=withUndo("PluralEyes Align",function(){
  var c=emComp(),layers=peTargets(c);
  if(!layers.length)throw new Error("No target layers matched.");
  var t=emN("peRefTime",2.5);
  layers.forEach(function(l){emShift(l,t-l.inPoint);});
  emStatus("Aligned in-points of "+layers.length+" layer(s) to "+t+"s.");
});
var peDriftApply=withUndo("PluralEyes Drift",function(){
  var c=emComp(),sel=emSel(c,true),factor=1+emN("peDrift",0)/100,n=0;
  sel.forEach(function(l){
    emProps(l).forEach(function(pair){
      var keys=emKeyList(pair[1]);
      keys.forEach(function(k){
        try{pair[1].setValueAtTime(l.inPoint+(k.t-l.inPoint)*factor,k.v);n++;}catch(e){}
      });
    });
  });
  emStatus(n?("Drift-corrected "+n+" keyframe times by "+emN("peDrift",0)+"%."):"No keyframes on selected layers to drift-correct.");
});
var peMarkers=withUndo("PluralEyes Markers",function(){
  var c=emComp();
  emMarker(c,emN("peRefTime",2.5),"PE reference","#FFCC00");
  emMarker(c,emN("peTargetTime",4.1),"PE target (before sync)","#FF3355");
  emStatus("Marked reference and target sync events.");
});
var peReport=withUndo("PluralEyes Report",function(){
  var c=emComp(),off=peOffset();
  var report=("PluralEyes sync report" + String.fromCharCode(10) + "Reference event: ")+emN("peRefTime",2.5)+("s" + String.fromCharCode(10) + "Target event: ")+
    emN("peTargetTime",4.1)+("s" + String.fromCharCode(10) + "Offset applied: ")+off.toFixed(3)+"s ("+Math.round(off*(c.frameRate||30))+(" frames)" + String.fromCharCode(10))+
    ("Layers:" + String.fromCharCode(10))+emAll(c).map(function(l){return "- "+l.name+" in "+l.inPoint.toFixed(2)+"s out "+l.outPoint.toFixed(2)+"s";}).join(String.fromCharCode(10));
  emCopy(report);
  emStatus("Copied sync report ("+emAll(c).length+" layers).");
});
var peAudit=withUndo("PluralEyes Audit",function(){
  var c=emComp(),all=emAll(c);
  emStatus(all.map(function(l){return l.name+"@"+l.inPoint.toFixed(2)+"s";}).join(", ").substring(0,320));
});

