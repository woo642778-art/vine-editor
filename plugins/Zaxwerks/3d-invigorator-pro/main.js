// 3D Invigorator PRO - independent AUREA panel implementation. Not affiliated with Zaxwerks.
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

var GM_PRESETS=[{"invSize": 150, "invDepth": 42, "invLayers": 20, "invAngle": -32, "invFront": "#F2C14E", "invSide": "#8A5A1E", "invMaterial": 0, "invShine": 70, "invDur": 3}, {"invSize": 148, "invDepth": 85, "invLayers": 32, "invAngle": 96, "invFront": "#FFFFFF", "invSide": "#101828", "invMaterial": 1, "invShine": 105, "invDur": 6.7}, {"invSize": 224, "invDepth": 126, "invLayers": 11, "invAngle": -66, "invFront": "#101828", "invSide": "#7FE0FF", "invMaterial": 2, "invShine": 160, "invDur": 2.4}, {"invSize": 94, "invDepth": 56, "invLayers": 23, "invAngle": 28, "invFront": "#7FE0FF", "invSide": "#F39C12", "invMaterial": 3, "invShine": 70, "invDur": 4.9}, {"invSize": 168, "invDepth": 96, "invLayers": 35, "invAngle": 121, "invFront": "#F39C12", "invSide": "#9B59B6", "invMaterial": 4, "invShine": 120, "invDur": 7.4}, {"invSize": 244, "invDepth": 26, "invLayers": 14, "invAngle": -40, "invFront": "#9B59B6", "invSide": "#27AE60", "invMaterial": 5, "invShine": 30, "invDur": 3.0}, {"invSize": 114, "invDepth": 67, "invLayers": 26, "invAngle": 53, "invFront": "#27AE60", "invSide": "#ECF0F1", "invMaterial": 0, "invShine": 85, "invDur": 5.5}, {"invSize": 190, "invDepth": 108, "invLayers": 38, "invAngle": -108, "invFront": "#ECF0F1", "invSide": "#FF4422", "invMaterial": 1, "invShine": 135, "invDur": 8.0}, {"invSize": 264, "invDepth": 37, "invLayers": 18, "invAngle": -15, "invFront": "#FF4422", "invSide": "#3355FF", "invMaterial": 2, "invShine": 45, "invDur": 3.7}, {"invSize": 134, "invDepth": 78, "invLayers": 30, "invAngle": 78, "invFront": "#3355FF", "invSide": "#FFCC00", "invMaterial": 3, "invShine": 95, "invDur": 6.2}, {"invSize": 210, "invDepth": 119, "invLayers": 9, "invAngle": -83, "invFront": "#FFCC00", "invSide": "#2E6BE6", "invMaterial": 4, "invShine": 150, "invDur": 1.9}, {"invSize": 80, "invDepth": 48, "invLayers": 21, "invAngle": 10, "invFront": "#2E6BE6", "invSide": "#E74C3C", "invMaterial": 5, "invShine": 60, "invDur": 4.4}, {"invSize": 154, "invDepth": 89, "invLayers": 33, "invAngle": 103, "invFront": "#E74C3C", "invSide": "#3CE8C3", "invMaterial": 0, "invShine": 110, "invDur": 6.9}, {"invSize": 230, "invDepth": 130, "invLayers": 12, "invAngle": -58, "invFront": "#3CE8C3", "invSide": "#FF6B9D", "invMaterial": 1, "invShine": 165, "invDur": 2.6}];
var GM_PRESET_NAMES=["Default", "Gold Logo", "Chrome Title", "Plastic Pop", "Glass Word", "Matte Editorial", "Neon Sign", "Deep Extrude", "Shallow Extrude", "Orbit Intro", "Spin In", "Big Wordmark", "Small Badge", "Steep Angle"];
var gmApplyPreset=withUndo("3D Invigorator PRO Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("3D Invigorator PRO Save",function(){var s={};s["invSize"]=emG("invSize",null);s["invDepth"]=emG("invDepth",null);s["invLayers"]=emG("invLayers",null);s["invAngle"]=emG("invAngle",null);s["invFront"]=emG("invFront",null);s["invSide"]=emG("invSide",null);s["invMaterial"]=emG("invMaterial",null);s["invShine"]=emG("invShine",null);s["invDur"]=emG("invDur",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("3D Invigorator PRO Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function invLayersAll(c){return emAll(c).filter(function(l){return l.name.indexOf("INV_")===0;});}
var invBuild=withUndo("Invigorator Build",function(){
  var c=emComp(),text=emG("invText","AUREA")||"AUREA",size=emN("invSize",150);
  var depth=emN("invDepth",42),count=Math.max(2,Math.floor(emN("invLayers",20)));
  var ang=emN("invAngle",-32)*Math.PI/180;
  var dx=Math.sin(ang)*depth,dy=-Math.cos(ang)*depth*0.45;
  var cx=c.width/2,cy=c.height/2;
  var rig=emAddNull(c,"INV_rig",cx,cy);
  for(var i=count-1;i>=0;i--){
    var f=i/Math.max(count-1,1);
    var isFront=i===0;
    var l=emAddText(c,text,isFront?"INV_front":"INV_extrude_"+emPad(i,2),
      cx+dx*f,cy+dy*f,size,emHexRgb(isFront?emG("invFront","#F2C14E"):emG("invSide","#8A5A1E")));
    try{l.opacity.setValue(isFront?100:72+28*(1-f));}catch(e){}
    try{l.parent=rig;}catch(e){}
  }
  emStatus("Built extruded '"+text+"' ("+count+" layers, depth "+depth+"px) under INV_rig. Move/rotate the rig; front face is INV_front.");
});
var invMaterialApply=withUndo("Invigorator Material",function(){
  var c=emComp(),mats=[["#F2C14E","#8A5A1E"],["#E8EEF4","#5A6A7A"],["#2E6BE6","#16305E"],
    ["#BFE8FF","#4A7A9E"],["#E8E2D6","#8A8272"],["#00FFCC","#0A5A4A"]];
  var m=mats[Math.min(Math.floor(emN("invMaterial",0)),mats.length-1)],n=0;
  invLayersAll(c).forEach(function(l){
    try{l.fillColor=emHexRgb(l.name==="INV_front"?m[0]:m[1]);n++;}catch(e){}
  });
  if(!n)throw new Error("Build extruded text first.");
  emStatus("Applied material colours to "+n+" layers.");
});
var invBevel=withUndo("Invigorator Bevel",function(){
  var c=emComp(),front=emAll(c).filter(function(l){return l.name==="INV_front";})[0];
  if(!front)throw new Error("Build extruded text first.");
  var p=emPos(front);
  var hi=emDup(front,"_bevel");
  try{hi.name="INV_bevel";hi.fillColor=emHexRgb("#FFFFFF");hi.opacity.setValue(emN("invShine",70)*0.55);}catch(e){}
  emSetPos(hi,p[0]-3,p[1]-3);
  emStatus("Added bevel highlight copy offset up-left (shine "+emN("invShine",70)+"%).");
});
var invOrbit=withUndo("Invigorator Orbit",function(){
  var c=emComp(),rig=emAll(c).filter(function(l){return l.name==="INV_rig";})[0];
  if(!rig)throw new Error("Build extruded text first.");
  var t=c.time||0,dur=emN("invDur",3),p=emPos(rig);
  try{var pp=emProp(rig,"position"),rr=emProp(rig,"rotation"),ss=emProp(rig,"scale");
    pp.setValueAtTime(t,[p[0]-220,p[1]+40]);pp.setValueAtTime(t+dur*0.5,[p[0],p[1]-30]);pp.setValueAtTime(t+dur,p);
    rr.setValueAtTime(t,-14);rr.setValueAtTime(t+dur*0.5,7);rr.setValueAtTime(t+dur,0);
    ss.setValueAtTime(t,[82,82]);ss.setValueAtTime(t+dur,[100,100]);}catch(e){}
  emStatus("Orbit animation keyframed on INV_rig over "+dur+"s (2D approximation of camera orbit).");
});
var invSpin=withUndo("Invigorator Spin",function(){
  var c=emComp(),rig=emAll(c).filter(function(l){return l.name==="INV_rig";})[0];
  if(!rig)throw new Error("Build extruded text first.");
  var t=c.time||0,dur=emN("invDur",3);
  try{var rr=emProp(rig,"rotation"),ss=emProp(rig,"scale"),oo=emProp(rig,"opacity");
    rr.setValueAtTime(t,-180);rr.setValueAtTime(t+dur,0);
    ss.setValueAtTime(t,[10,10]);ss.setValueAtTime(t+dur*0.7,[112,112]);ss.setValueAtTime(t+dur,[100,100]);
    oo.setValueAtTime(t,0);oo.setValueAtTime(t+dur*0.35,100);}catch(e){}
  emStatus("Spin-in keyframed on INV_rig.");
});
var invClear=withUndo("Invigorator Clear",function(){
  var c=emComp(),n=0;
  invLayersAll(c).forEach(function(l){try{l.remove();n++;}catch(e){}});
  emStatus("Removed "+n+" INV_ layer(s).");
});
var invAudit=withUndo("Invigorator Audit",function(){
  var c=emComp();
  emStatus(invLayersAll(c).length+" INV_ layers in extrusion stack.");
});

