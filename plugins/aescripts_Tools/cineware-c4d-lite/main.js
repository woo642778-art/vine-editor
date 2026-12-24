// Cineware / C4D Lite - independent AUREA panel implementation. Not affiliated with Maxon.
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

var GM_PRESETS=[{"cwPreset": 0, "cwRenderer": 0, "cwSamples": 64, "cwShadows": true, "cwReflections": true}, {"cwPreset": 1, "cwRenderer": 2, "cwSamples": 166, "cwShadows": true, "cwReflections": true}, {"cwPreset": 2, "cwRenderer": 3, "cwSamples": 52, "cwShadows": true, "cwReflections": false}, {"cwPreset": 3, "cwRenderer": 0, "cwSamples": 118, "cwShadows": false, "cwReflections": true}, {"cwPreset": 4, "cwRenderer": 1, "cwSamples": 184, "cwShadows": true, "cwReflections": true}, {"cwPreset": 0, "cwRenderer": 2, "cwSamples": 70, "cwShadows": true, "cwReflections": false}, {"cwPreset": 1, "cwRenderer": 3, "cwSamples": 136, "cwShadows": false, "cwReflections": true}, {"cwPreset": 2, "cwRenderer": 0, "cwSamples": 202, "cwShadows": true, "cwReflections": true}, {"cwPreset": 3, "cwRenderer": 1, "cwSamples": 87, "cwShadows": true, "cwReflections": false}, {"cwPreset": 4, "cwRenderer": 2, "cwSamples": 153, "cwShadows": false, "cwReflections": true}, {"cwPreset": 0, "cwRenderer": 3, "cwSamples": 39, "cwShadows": true, "cwReflections": true}, {"cwPreset": 1, "cwRenderer": 0, "cwSamples": 105, "cwShadows": true, "cwReflections": false}, {"cwPreset": 2, "cwRenderer": 1, "cwSamples": 171, "cwShadows": false, "cwReflections": true}, {"cwPreset": 3, "cwRenderer": 2, "cwSamples": 57, "cwShadows": true, "cwReflections": true}];
var GM_PRESET_NAMES=["Default", "Product Turntable", "Logo Room", "Abstract Shapes", "City Blocks", "Studio Lights", "Physical Render", "Preview Render", "Sketch Look", "High Samples", "No Shadows", "Camera Dolly", "Export Scene", "Import Scene"];
var gmApplyPreset=withUndo("Cineware / C4D Lite Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Cineware / C4D Lite Save",function(){var s={};s["cwPreset"]=emG("cwPreset",null);s["cwRenderer"]=emG("cwRenderer",null);s["cwSamples"]=emG("cwSamples",null);s["cwShadows"]=emG("cwShadows",null);s["cwReflections"]=emG("cwReflections",null);emSave("gmSettings.community.maxon.cineware-c4d-lite",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Cineware / C4D Lite Load",function(){var raw=emStore("gmSettings.community.maxon.cineware-c4d-lite",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function cwLayers(c){return emAll(c).filter(function(l){return l.name.indexOf("CW_")===0;});}
var cwBuild=withUndo("Cineware Build",function(){
  var c=emComp(),preset=Math.floor(emN("cwPreset",0)),name=emG("cwSceneName","Main Scene");
  var cam=emAddNull(c,"CW_camera",c.width/2,c.height*0.42);
  var target=emAddNull(c,"CW_camera_target",c.width/2,c.height/2);
  var key=emAddNull(c,"CW_light_key",c.width*0.24,c.height*0.2);
  var fill=emAddNull(c,"CW_light_fill",c.width*0.78,c.height*0.3);
  var ground=emAddSolid(c,"CW_ground","#1A2230",c.width,c.height*0.3,c.width/2,c.height*0.85);
  try{ground.opacity.setValue(85);}catch(e){}
  var made=5,rnd=emRand(preset*17+3);
  var counts=[1,5,12,14,4][preset]||6;
  for(var i=0;i<counts;i++){
    var kind=i%3===0?"ring":(i%3===1?"roundedSquare":"circle");
    var obj=emAddShape(c,kind,"CW_object_"+emPad(i+1,2),
      c.width*(0.2+rnd()*0.6),c.height*(0.3+rnd()*0.42),70+rnd()*170,
      emHexRgb(["#F2C14E","#2E6BE6","#E74C3C","#3CE8C3","#E8EEF4"][i%5]));
    try{obj.opacity.setValue(88);}catch(e){}
    made++;
  }
  var label=emAddText(c,name,"CW_scene_label",c.width/2,c.height*0.12,40,emHexRgb("#FFFFFF"));
  emStatus("Built Cineware stand-in '"+name+"' ("+made+" scene layers). Keyframe CW_camera/CW_object_ layers; export JSON to exchange the layout.");
});
var cwCamera=withUndo("Cineware Camera",function(){
  var c=emComp(),cam=emAll(c).filter(function(l){return l.name==="CW_camera";})[0];
  if(!cam)throw new Error("Build the scene first.");
  var t=c.time||0,p=emPos(cam);
  var out=emAddNull(c,"CW_extracted_camera",p[0],p[1]);
  try{var pp=emProp(out,"position");
    pp.setValueAtTime(t,p);pp.setValueAtTime(t+3,[p[0]+180,p[1]-60]);pp.setValueAtTime(t+6,p);}catch(e){}
  emStatus("Extracted camera null with a gentle dolly move. Parent scene layers to it for parallax.");
});
var cwRenderInfo=withUndo("Cineware Render",function(){
  var renderers=["Standard","Physical","OpenGL Preview","Sketch"];
  emStatus("Renderer "+renderers[Math.floor(emN("cwRenderer",0))]+", "+emN("cwSamples",64)+" samples, shadows "+
    (emG("cwShadows",true)?"on":"off")+", reflections "+(emG("cwReflections",true)?"on":"off")+
    ". AUREA renders these layers natively; settings are recorded for exchange.");
});
var cwExport=withUndo("Cineware Export",function(){
  var c=emComp(),layers=cwLayers(c);
  if(!layers.length)throw new Error("Build the scene first.");
  var data={scene:emG("cwSceneName","Main Scene"),renderer:Math.floor(emN("cwRenderer",0)),
    samples:emN("cwSamples",64),objects:layers.map(function(l){
      var p=emPos(l);return {name:l.name,x:Math.round(p[0]),y:Math.round(p[1]),type:l.type||"layer"};})};
  emCopy(JSON.stringify(data,null,1));
  emStatus("Copied scene JSON ("+layers.length+" objects).");
});
var cwImport=withUndo("Cineware Import",function(){
  var c=emComp(),raw=String(emG("cwJson","")).trim();
  if(!raw)throw new Error("Paste scene JSON from Export first.");
  var data=JSON.parse(raw),objs=data.objects||[],n=0;
  objs.slice(0,80).forEach(function(o){
    emAddNull(c,String(o.name||"CW_object"),Number(o.x)||c.width/2,Number(o.y)||c.height/2);n++;
  });
  emStatus("Imported "+n+" scene object null(s) from '"+(data.scene||"scene")+"'.");
});
var cwClear=withUndo("Cineware Clear",function(){
  var c=emComp(),n=0;
  cwLayers(c).forEach(function(l){try{l.remove();n++;}catch(e){}});
  emStatus("Removed "+n+" CW_ layer(s).");
});
var cwAudit=withUndo("Cineware Audit",function(){
  var c=emComp(),all=cwLayers(c);
  emStatus(all.length+" CW_ scene layers: "+all.map(function(l){return l.name;}).join(", ").substring(0,280));
});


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
(function(){ var __orig=cwAudit; cwAudit=function(){ __orig(); __vdAct("all","Cineware / C4D Lite Audit Scene"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","Cineware / C4D Lite Comp Info"); }; })();
