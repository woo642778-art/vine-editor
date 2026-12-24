// Silhouette - independent AUREA panel implementation. Not affiliated with Boris FX.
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

var GM_PRESETS=[{"silShape": 0, "silW": 520, "silH": 640, "silFeather": 25, "silPaintCol": "#FF3355", "silBrush": 36, "silDabs": 14}, {"silShape": 1, "silW": 860, "silH": 1050, "silFeather": 75, "silPaintCol": "#FFFFFF", "silBrush": 62, "silDabs": 26}, {"silShape": 2, "silW": 1270, "silH": 350, "silFeather": 30, "silPaintCol": "#101828", "silBrush": 112, "silDabs": 41}, {"silShape": 3, "silW": 570, "silH": 750, "silFeather": 60, "silPaintCol": "#7FE0FF", "silBrush": 164, "silDabs": 15}, {"silShape": 0, "silW": 970, "silH": 1160, "silFeather": 85, "silPaintCol": "#F39C12", "silBrush": 76, "silDabs": 30}, {"silShape": 1, "silW": 270, "silH": 460, "silFeather": 40, "silPaintCol": "#9B59B6", "silBrush": 126, "silDabs": 45}, {"silShape": 2, "silW": 680, "silH": 860, "silFeather": 65, "silPaintCol": "#27AE60", "silBrush": 38, "silDabs": 19}, {"silShape": 3, "silW": 1080, "silH": 1270, "silFeather": 20, "silPaintCol": "#ECF0F1", "silBrush": 90, "silDabs": 34}, {"silShape": 0, "silW": 380, "silH": 570, "silFeather": 45, "silPaintCol": "#FF4422", "silBrush": 140, "silDabs": 49}, {"silShape": 1, "silW": 790, "silH": 970, "silFeather": 70, "silPaintCol": "#3355FF", "silBrush": 52, "silDabs": 23}, {"silShape": 2, "silW": 1190, "silH": 270, "silFeather": 25, "silPaintCol": "#FFCC00", "silBrush": 104, "silDabs": 38}, {"silShape": 3, "silW": 490, "silH": 680, "silFeather": 55, "silPaintCol": "#2E6BE6", "silBrush": 154, "silDabs": 12}, {"silShape": 0, "silW": 900, "silH": 1080, "silFeather": 80, "silPaintCol": "#E74C3C", "silBrush": 66, "silDabs": 27}, {"silShape": 1, "silW": 1300, "silH": 380, "silFeather": 35, "silPaintCol": "#3CE8C3", "silBrush": 118, "silDabs": 42}];
var GM_PRESET_NAMES=["Default", "Ellipse Roto", "Rect Roto", "Ring Matte", "Soft Feather", "Hard Edge", "Paint Stroke", "Clone Patch", "Big Matte", "Small Matte", "Invert Matte", "Export Points", "Keyframed Roto", "Audit Ready"];
var gmApplyPreset=withUndo("Silhouette Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Silhouette Save",function(){var s={};s["silShape"]=emG("silShape",null);s["silW"]=emG("silW",null);s["silH"]=emG("silH",null);s["silFeather"]=emG("silFeather",null);s["silPaintCol"]=emG("silPaintCol",null);s["silBrush"]=emG("silBrush",null);s["silDabs"]=emG("silDabs",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Silhouette Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function silLayers(c){return emAll(c).filter(function(l){return l.name.indexOf("SIL_")===0;});}
var silAdd=withUndo("Silhouette Roto",function(){
  var c=emComp(),kinds=["circle","roundedSquare","square","ring"];
  var kind=kinds[Math.floor(emN("silShape",0))];
  var idx=silLayers(c).length+1;
  var l=emAddShape(c,kind,"SIL_roto_"+emPad(idx,2),c.width/2,c.height/2,100,emHexRgb("#FFFFFF"));
  var sc=emProp(l,"scale");
  try{sc.setValue([emN("silW",520)/3.2,emN("silH",640)/3.2]);}catch(e){}
  try{l.opacity.setValue(100-emN("silFeather",25)*0.45);}catch(e){}
  emStatus("Added roto shape SIL_roto_"+emPad(idx,2)+". Keyframe position/scale to follow the subject; use as matte via track-matte/blend in AUREA.");
});
var silKey=withUndo("Silhouette Key",function(){
  var c=emComp(),sel=emSel(c),targets=sel.length?sel:silLayers(c),t=c.time||0,n=0;
  targets.forEach(function(l){
    emProps(l).forEach(function(pair){try{pair[1].setValueAtTime(t,emVal(pair[1]));n++;}catch(e){}});
  });
  emStatus("Keyframed "+n+" properties at playhead. Move playhead, adjust shape, key again to roto-animate.");
});
var silPaint=withUndo("Silhouette Paint",function(){
  var c=emComp(),dabs=Math.max(2,Math.floor(emN("silDabs",14))),brush=emN("silBrush",36);
  var y=c.height/2,x0=c.width*0.18,x1=c.width*0.82;
  for(var i=0;i<dabs;i++){
    var f=i/Math.max(dabs-1,1);
    var l=emAddShape(c,"circle","SIL_paint_"+emPad(i+1,2),x0+(x1-x0)*f,y+Math.sin(f*Math.PI*2)*70,brush,emHexRgb(emG("silPaintCol","#FF3355")));
    try{l.opacity.setValue(82);}catch(e){}
  }
  emStatus("Painted "+dabs+"-dab stroke. Move/trim SIL_paint_ layers to place the stroke.");
});
var silClone=withUndo("Silhouette Clone",function(){
  var c=emComp(),sel=emSel(c,true),n=0;
  sel.forEach(function(l){
    var d=emDup(l,"_clone");
    try{d.name="SIL_clone_"+l.name;}catch(e){}
    var p=emPos(l);emSetPos(d,p[0]+emN("silBrush",36)*2,p[1]);
    try{d.opacity.setValue(88);}catch(e){}
    n++;
  });
  emStatus("Clone-stamped "+n+" layer(s) offset by brush size. Feather via opacity/scale.");
});
var silInvert=withUndo("Silhouette Invert",function(){
  var c=emComp(),n=0;
  silLayers(c).forEach(function(l){
    if(l.name.indexOf("SIL_roto")===0){
      var inv=l.name.indexOf("_inv")>=0;
      try{l.name=inv?l.name.split("_inv").join(""):l.name+"_inv";n++;}catch(e){}
    }
  });
  emStatus(n?("Toggled invert flag on "+n+" roto shape(s) (_inv suffix). Apply inverted matte in layer blend settings."):"Add a roto shape first.");
});
var silExport=withUndo("Silhouette Export",function(){
  var c=emComp(),layers=silLayers(c);
  if(!layers.length)throw new Error("Add roto/paint layers first.");
  var csv=("name,x,y,scaleX,scaleY" + String.fromCharCode(10))+layers.map(function(l){
    var p=emPos(l),s=emVec(emVal(emProp(l,"scale")||{}),[100,100]);
    return l.name+","+Math.round(p[0])+","+Math.round(p[1])+","+Math.round(s[0])+","+Math.round(s[1]);
  }).join(String.fromCharCode(10));
  emCopy(csv);
  emStatus("Copied "+layers.length+" roto/paint points as CSV.");
});
var silClear=withUndo("Silhouette Clear",function(){
  var c=emComp(),n=0;
  silLayers(c).forEach(function(l){try{l.remove();n++;}catch(e){}});
  emStatus("Removed "+n+" SIL_ layer(s).");
});
var silAudit=withUndo("Silhouette Audit",function(){
  var c=emComp(),all=silLayers(c);
  var roto=all.filter(function(l){return l.name.indexOf("SIL_roto")===0;}).length;
  var paint=all.filter(function(l){return l.name.indexOf("SIL_paint")===0;}).length;
  emStatus(roto+" roto shapes, "+paint+" paint dabs, "+all.length+" SIL_ layers total.");
});

