// Cloners + Effectors - independent AUREA panel implementation. Not affiliated with Crunchy.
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

var GM_PRESETS=[{"ceMode": 0, "ceCountX": 6, "ceCountY": 4, "ceSpacingX": 170, "ceSpacingY": 170, "ceRadius": 380, "ceEffector": 0, "ceEffScale": 130, "ceEffRot": 24, "ceEffOffset": 40, "ceFalloff": 55, "ceSeed": 7}, {"ceMode": 1, "ceCountX": 13, "ceCountY": 16, "ceSpacingX": 460, "ceSpacingY": 115, "ceRadius": 380, "ceEffector": 2, "ceEffScale": 165, "ceEffRot": 55, "ceEffOffset": 165, "ceFalloff": 20, "ceSeed": 304}, {"ceMode": 2, "ceCountX": 19, "ceCountY": 6, "ceSpacingX": 200, "ceSpacingY": 270, "ceRadius": 680, "ceEffector": 3, "ceEffScale": 240, "ceEffRot": -106, "ceEffOffset": -105, "ceFalloff": 45, "ceSeed": 563}, {"ceMode": 3, "ceCountX": 9, "ceCountY": 12, "ceSpacingX": 350, "ceSpacingY": 420, "ceRadius": 990, "ceEffector": 4, "ceEffScale": 110, "ceEffRot": -13, "ceEffOffset": 50, "ceFalloff": 70, "ceSeed": 821}, {"ceMode": 4, "ceCountX": 15, "ceCountY": 17, "ceSpacingX": 505, "ceSpacingY": 155, "ceRadius": 470, "ceEffector": 0, "ceEffScale": 185, "ceEffRot": 81, "ceEffOffset": 205, "ceFalloff": 25, "ceSeed": 374}, {"ceMode": 0, "ceCountX": 4, "ceCountY": 7, "ceSpacingX": 240, "ceSpacingY": 310, "ceRadius": 770, "ceEffector": 1, "ceEffScale": 55, "ceEffRot": -81, "ceEffOffset": -65, "ceFalloff": 50, "ceSeed": 633}, {"ceMode": 1, "ceCountX": 10, "ceCountY": 13, "ceSpacingX": 390, "ceSpacingY": 460, "ceRadius": 250, "ceEffector": 2, "ceEffScale": 130, "ceEffRot": 13, "ceEffOffset": 90, "ceFalloff": 75, "ceSeed": 186}, {"ceMode": 2, "ceCountX": 16, "ceCountY": 19, "ceSpacingX": 125, "ceSpacingY": 200, "ceRadius": 550, "ceEffector": 3, "ceEffScale": 205, "ceEffRot": 106, "ceEffOffset": -175, "ceFalloff": 30, "ceSeed": 444}, {"ceMode": 3, "ceCountX": 6, "ceCountY": 9, "ceSpacingX": 280, "ceSpacingY": 350, "ceRadius": 850, "ceEffector": 4, "ceEffScale": 75, "ceEffRot": -55, "ceEffOffset": -20, "ceFalloff": 60, "ceSeed": 703}, {"ceMode": 4, "ceCountX": 12, "ceCountY": 15, "ceSpacingX": 435, "ceSpacingY": 505, "ceRadius": 330, "ceEffector": 0, "ceEffScale": 150, "ceEffRot": 38, "ceEffOffset": 135, "ceFalloff": 85, "ceSeed": 255}, {"ceMode": 0, "ceCountX": 18, "ceCountY": 4, "ceSpacingX": 170, "ceSpacingY": 240, "ceRadius": 630, "ceEffector": 1, "ceEffScale": 225, "ceEffRot": -123, "ceEffOffset": -135, "ceFalloff": 40, "ceSeed": 514}, {"ceMode": 1, "ceCountX": 8, "ceCountY": 10, "ceSpacingX": 320, "ceSpacingY": 390, "ceRadius": 930, "ceEffector": 2, "ceEffScale": 95, "ceEffRot": -30, "ceEffOffset": 20, "ceFalloff": 65, "ceSeed": 772}, {"ceMode": 2, "ceCountX": 14, "ceCountY": 16, "ceSpacingX": 475, "ceSpacingY": 125, "ceRadius": 410, "ceEffector": 3, "ceEffScale": 170, "ceEffRot": 63, "ceEffOffset": 175, "ceFalloff": 20, "ceSeed": 325}, {"ceMode": 3, "ceCountX": 20, "ceCountY": 6, "ceSpacingX": 210, "ceSpacingY": 280, "ceRadius": 710, "ceEffector": 4, "ceEffScale": 245, "ceEffRot": -98, "ceEffOffset": -90, "ceFalloff": 45, "ceSeed": 584}];
var GM_PRESET_NAMES=["Default", "Grid Array", "Linear Row", "Radial Ring", "Honeycomb", "Scatter", "Random Effector", "Step Effector", "Delay Wave", "Shader Effector", "Dense Grid", "Sparse Ring", "Falloff Centre", "Animate Wave"];
var gmApplyPreset=withUndo("Cloners + Effectors Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Cloners + Effectors Save",function(){var s={};s["ceMode"]=emG("ceMode",null);s["ceCountX"]=emG("ceCountX",null);s["ceCountY"]=emG("ceCountY",null);s["ceSpacingX"]=emG("ceSpacingX",null);s["ceSpacingY"]=emG("ceSpacingY",null);s["ceRadius"]=emG("ceRadius",null);s["ceEffector"]=emG("ceEffector",null);s["ceEffScale"]=emG("ceEffScale",null);s["ceEffRot"]=emG("ceEffRot",null);s["ceEffOffset"]=emG("ceEffOffset",null);s["ceFalloff"]=emG("ceFalloff",null);s["ceSeed"]=emG("ceSeed",null);emSave("gmSettings.community.crunchy.cloners-effectors",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Cloners + Effectors Load",function(){var raw=emStore("gmSettings.community.crunchy.cloners-effectors",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function ceClones(c){return emAll(c).filter(function(l){return l.name.indexOf("CE_clone_")===0;});}
var ceClone=withUndo("Cloners Clone",function(){
  var c=emComp(),sel=emSel(c);
  var mode=Math.floor(emN("ceMode",0));
  var nx=Math.max(1,Math.floor(emN("ceCountX",6))),ny=Math.max(1,Math.floor(emN("ceCountY",4)));
  var sx=emN("ceSpacingX",170),sy=emN("ceSpacingY",170),radius=emN("ceRadius",380);
  var cx=c.width/2,cy=c.height/2,total=mode===1?nx:(mode===2?nx:nx*ny);
  if(total>160)throw new Error("That is "+total+" clones; keep it under 160 for performance.");
  var source=sel.length?sel[0]:null;
  var rnd=emRand(emN("ceSeed",7));
  var made=0;
  for(var i=0;i<total;i++){
    var x,y;
    if(mode===0){var gx=i%nx,gy=Math.floor(i/nx);x=cx+(gx-(nx-1)/2)*sx;y=cy+(gy-(ny-1)/2)*sy;}
    else if(mode===1){x=cx+(i-(nx-1)/2)*sx;y=cy;}
    else if(mode===2){var a=i/nx*Math.PI*2;x=cx+Math.cos(a)*radius;y=cy+Math.sin(a)*radius*0.72;}
    else if(mode===3){var hx=i%nx,hy=Math.floor(i/nx);x=cx+(hx-(nx-1)/2)*sx+(hy%2?sx/2:0);y=cy+(hy-(ny-1)/2)*sy*0.86;}
    else{x=cx+(rnd()-0.5)*c.width*0.8;y=cy+(rnd()-0.5)*c.height*0.7;}
    var l;
    if(source){l=emDup(source,"");try{l.name="CE_clone_"+emPad(i,3);}catch(e){}}
    else l=emAddShape(c,i%3?"roundedSquare":"circle","CE_clone_"+emPad(i,3),x,y,90,emHexRgb(["#2E6BE6","#FFCC00","#E74C3C","#3CE8C3"][i%4]));
    emSetPos(l,x,y);
    made++;
  }
  emStatus("Cloned "+made+" instances ("+(source?("from "+source.name):"generated shapes")+"). Apply an effector next.");
});
function ceEffValue(i,total,rnd){
  var kind=Math.floor(emN("ceEffector",0));
  if(kind===0)return 1;
  if(kind===1)return rnd();
  if(kind===2)return total>1?i/(total-1):0;
  if(kind===3)return 0.5+0.5*Math.sin(i*0.85);
  return ((i*37)%101)/100;
}
var ceApplyEff=withUndo("Cloners Effector",function(){
  var c=emComp(),clones=ceClones(c);
  if(!clones.length)throw new Error("Clone something first.");
  var rnd=emRand(emN("ceSeed",7)),fall=emN("ceFalloff",55)/100;
  var cx=c.width/2,cy=c.height/2;
  clones.forEach(function(l,i){
    var v=ceEffValue(i,clones.length,rnd);
    var p=emPos(l),d=Math.sqrt((p[0]-cx)*(p[0]-cx)+(p[1]-cy)*(p[1]-cy));
    var f=1-fall*Math.min(1,d/(c.width*0.55));
    var s=100+(emN("ceEffScale",130)-100)*v*f;
    try{var sc=emProp(l,"scale");sc.setValue([s,s]);
      var rr=emProp(l,"rotation");rr.setValue(emN("ceEffRot",24)*(v-0.5)*2*f);
      emSetPos(l,p[0],p[1]+emN("ceEffOffset",40)*(v-0.5)*f);}catch(e){}
  });
  emStatus("Effector applied to "+clones.length+" clones with "+emN("ceFalloff",55)+"% falloff.");
});
var ceAnimate=withUndo("Cloners Animate",function(){
  var c=emComp(),clones=ceClones(c);
  if(!clones.length)throw new Error("Clone something first.");
  var t=c.time||0;
  clones.forEach(function(l,i){
    var p=emPos(l),phase=i*0.14;
    try{var pp=emProp(l,"position"),sc=emProp(l,"scale");
      pp.setValueAtTime(t+phase,p);
      pp.setValueAtTime(t+phase+0.5,[p[0],p[1]-46]);
      pp.setValueAtTime(t+phase+1.0,p);
      sc.setValueAtTime(t+phase,[100,100]);
      sc.setValueAtTime(t+phase+0.5,[118,118]);
      sc.setValueAtTime(t+phase+1.0,[100,100]);}catch(e){}
  });
  emStatus("Delay-wave animation keyframed across "+clones.length+" clones.");
});
var ceClear=withUndo("Cloners Clear",function(){
  var c=emComp(),n=0;
  ceClones(c).forEach(function(l){try{l.remove();n++;}catch(e){}});
  emStatus("Removed "+n+" clone(s).");
});
var ceAudit=withUndo("Cloners Audit",function(){
  var c=emComp();
  emStatus(ceClones(c).length+" CE_clone_ instances in comp.");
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
(function(){ var __orig=ceAudit; ceAudit=function(){ __orig(); __vdAct("effect","Cloners + Effectors Audit Clones"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("effect","Cloners + Effectors Comp Info"); }; })();
