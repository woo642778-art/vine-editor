// GeoTracker - independent AUREA panel implementation. Not affiliated with KeenTools.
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

var GM_PRESETS=[{"geoObject": 0, "geoPoints": 8, "geoRadius": 260, "geoSmooth": 40}, {"geoObject": 1, "geoPoints": 14, "geoRadius": 600, "geoSmooth": 75}, {"geoObject": 2, "geoPoints": 20, "geoRadius": 210, "geoSmooth": 30}, {"geoObject": 3, "geoPoints": 10, "geoRadius": 430, "geoSmooth": 60}, {"geoObject": 4, "geoPoints": 16, "geoRadius": 660, "geoSmooth": 85}, {"geoObject": 0, "geoPoints": 6, "geoRadius": 270, "geoSmooth": 40}, {"geoObject": 1, "geoPoints": 12, "geoRadius": 490, "geoSmooth": 65}, {"geoObject": 2, "geoPoints": 17, "geoRadius": 720, "geoSmooth": 20}, {"geoObject": 3, "geoPoints": 8, "geoRadius": 330, "geoSmooth": 45}, {"geoObject": 4, "geoPoints": 13, "geoRadius": 550, "geoSmooth": 70}, {"geoObject": 0, "geoPoints": 18, "geoRadius": 170, "geoSmooth": 25}, {"geoObject": 1, "geoPoints": 9, "geoRadius": 390, "geoSmooth": 55}, {"geoObject": 2, "geoPoints": 15, "geoRadius": 610, "geoSmooth": 80}, {"geoObject": 3, "geoPoints": 20, "geoRadius": 230, "geoSmooth": 35}];
var GM_PRESET_NAMES=["Default", "Head Track", "Face Track", "Product Box", "Car Track", "Many Points", "Few Points", "Wide Spread", "Tight Spread", "Smooth Heavy", "Grid Align", "CSV Import", "Attach Logo", "Audit Ready"];
var gmApplyPreset=withUndo("GeoTracker Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("GeoTracker Save",function(){var s={};s["geoObject"]=emG("geoObject",null);s["geoPoints"]=emG("geoPoints",null);s["geoRadius"]=emG("geoRadius",null);s["geoSmooth"]=emG("geoSmooth",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("GeoTracker Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function geoPts(c){return emAll(c).filter(function(l){return l.name.indexOf("GEO_pt_")===0;});}
var geoCreate=withUndo("GeoTracker Create",function(){
  var c=emComp(),n=Math.max(3,Math.floor(emN("geoPoints",8))),r=emN("geoRadius",260);
  var cx=c.width/2,cy=c.height/2,kind=Math.floor(emN("geoObject",0));
  for(var i=0;i<n;i++){
    var a=i/n*Math.PI*2;
    var x=cx+Math.cos(a)*r*(kind===1?0.62:1),y=cy+Math.sin(a)*r*(kind===0||kind===1?1.25:0.7);
    if(i===0){x=cx;y=cy;}
    var l=emAddNull(c,"GEO_pt_"+emPad(i+1,2),x,y);
    var dot=emAddShape(c,"circle","GEO_dot_"+emPad(i+1,2),x,y,16,emHexRgb("#FFCC00"));
    try{dot.parent=l;}catch(e){emExpr(emProp(dot,"position"),"thisComp.layer(\""+l.name+"\").transform.position");}
  }
  var ctr=emAddNull(c,"GEO_object_centre",cx,cy);
  emStatus("Created "+n+" track points + object centre. Keyframe GEO_pt_ nulls to follow the object, then Solve.");
});
var geoSolve=withUndo("GeoTracker Solve",function(){
  var c=emComp(),pts=geoPts(c);
  if(pts.length<3)throw new Error("Create track points first.");
  var cx=0,cy=0;pts.forEach(function(l){var p=emPos(l);cx+=p[0];cy+=p[1];});
  cx/=pts.length;cy/=pts.length;
  var spread=0;pts.forEach(function(l){var p=emPos(l);spread+=Math.sqrt((p[0]-cx)*(p[0]-cx)+(p[1]-cy)*(p[1]-cy));});
  spread/=pts.length;
  var cam=emAddNull(c,"GEO_camera_solve",cx,cy);
  var focal=Math.round(60000/Math.max(spread,1));
  emExpr(emProp(cam,"position"),"thisComp.layer(\"GEO_object_centre\").transform.position");
  emMarker(c,c.time||0,"GeoTracker solve focal~"+focal+"px pts="+pts.length,"#3CE8C3");
  emStatus("Approx solve: centre ("+Math.round(cx)+","+Math.round(cy)+"), mean radius "+Math.round(spread)+"px, focal ~"+focal+"px. Camera null follows object centre; refine by keyframing points.");
});
var geoAttach=withUndo("GeoTracker Attach",function(){
  var c=emComp(),sel=emSel(c,true),n=0;
  sel.forEach(function(l){
    try{l.parent=emAll(c).filter(function(x){return x.name==="GEO_object_centre";})[0];n++;}
    catch(e){if(emExpr(emProp(l,"position"),"thisComp.layer(\"GEO_object_centre\").transform.position"))n++;}
  });
  emStatus("Attached "+n+" layer(s) to GEO_object_centre.");
});
var geoGrid=withUndo("GeoTracker Grid",function(){
  var c=emComp(),n=0;
  for(var i=-4;i<=4;i++){
    var v=emAddSolid(c,"GEO_grid_v"+(i+4),"#3CE8C3",2,c.height*0.5,c.width/2+i*140,c.height*0.74);
    try{v.opacity.setValue(35);}catch(e){}n++;
    var h=emAddSolid(c,"GEO_grid_h"+(i+4),"#3CE8C3",c.width*0.8,2,c.width/2,c.height*0.74+i*54);
    try{h.opacity.setValue(35);}catch(e){}n++;
  }
  emStatus("Added ground grid ("+n+" lines) for alignment checks.");
});
var geoSmoothApply=withUndo("GeoTracker Smooth",function(){
  var c=emComp(),pts=geoPts(c),amt=emN("geoSmooth",40)/100,n=0;
  pts.forEach(function(l){
    var p=emProp(l,"position"),keys=emKeyList(p);
    for(var k=1;k<keys.length-1;k++){
      var prev=emVec(keys[k-1].v),cur=emVec(keys[k].v),next=emVec(keys[k+1].v);
      var sx=cur[0]+((prev[0]+next[0])/2-cur[0])*amt;
      var sy=cur[1]+((prev[1]+next[1])/2-cur[1])*amt;
      try{p.setValueAtTime(keys[k].t,[sx,sy]);n++;}catch(e){}
    }
  });
  emStatus(n?("Smoothed "+n+" track keyframe(s)."):"No interior track keyframes to smooth yet.");
});
var geoExport=withUndo("GeoTracker Export",function(){
  var c=emComp(),pts=geoPts(c);
  if(!pts.length)throw new Error("Create track points first.");
  var csv=("name,x,y" + String.fromCharCode(10))+pts.map(function(l){var p=emPos(l);return l.name+","+Math.round(p[0])+","+Math.round(p[1]);}).join(String.fromCharCode(10));
  emCopy(csv);emStatus("Copied "+pts.length+" track points as CSV.");
});
var geoImport=withUndo("GeoTracker Import",function(){
  var c=emComp(),lines=emLines(emG("geoCsv","")),n=0;
  lines.forEach(function(line){
    var p=line.split(",");
    if(p.length>=3&&p[0]!=="name"){
      emAddNull(c,"GEO_pt_"+p[0].trim(),parseFloat(p[1])||c.width/2,parseFloat(p[2])||c.height/2);n++;
    }
  });
  if(!n)throw new Error("No CSV rows like: pt1,960,540");
  emStatus("Imported "+n+" track point(s).");
});
var geoClear=withUndo("GeoTracker Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("GEO_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" GEO_ layer(s).");
});
var geoAudit=withUndo("GeoTracker Audit",function(){
  var c=emComp(),pts=geoPts(c),keys=0;
  pts.forEach(function(l){keys+=emKeys(emProp(l,"position"));});
  emStatus(pts.length+" track points, "+keys+" position keyframes.");
});

