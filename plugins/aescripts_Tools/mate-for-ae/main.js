// MATE for AE - independent AUREA panel implementation. Not affiliated with aescripts.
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

var GM_PRESETS=[{"mateTarget": 0, "mateAmount": 100, "mateDur": 1.6}, {"mateTarget": 1, "mateAmount": 160, "mateDur": 6.5}, {"mateTarget": 2, "mateAmount": 235, "mateDur": 2.2}, {"mateTarget": 3, "mateAmount": 100, "mateDur": 4.7}, {"mateTarget": 0, "mateAmount": 180, "mateDur": 7.2}, {"mateTarget": 1, "mateAmount": 45, "mateDur": 2.8}, {"mateTarget": 2, "mateAmount": 125, "mateDur": 5.4}, {"mateTarget": 3, "mateAmount": 200, "mateDur": 7.9}, {"mateTarget": 0, "mateAmount": 65, "mateDur": 3.5}, {"mateTarget": 1, "mateAmount": 145, "mateDur": 6.1}, {"mateTarget": 2, "mateAmount": 220, "mateDur": 1.7}, {"mateTarget": 3, "mateAmount": 85, "mateDur": 4.2}, {"mateTarget": 0, "mateAmount": 165, "mateDur": 6.7}, {"mateTarget": 1, "mateAmount": 240, "mateDur": 2.4}];
var GM_PRESET_NAMES=["Default", "Bounce In", "Gentle Fade", "Wiggle Fun", "Fast Stagger", "Slow Cinematic", "Typewriter", "Lower Third", "Chart Build", "Spin Logo", "Slide Titles", "Pulse Loop", "Align Row", "Rename Batch"];
var gmApplyPreset=withUndo("MATE for AE Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("MATE for AE Save",function(){var s={};s["mateTarget"]=emG("mateTarget",null);s["mateAmount"]=emG("mateAmount",null);s["mateDur"]=emG("mateDur",null);emSave("gmSettings.community.aescripts.mate-for-ae",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("MATE for AE Load",function(){var raw=emStore("gmSettings.community.aescripts.mate-for-ae",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function mateParse(){
  var p=String(emG("matePrompt","")).toLowerCase();
  function has(words){for(var i=0;i<words.length;i++)if(p.indexOf(words[i])>=0)return true;return false;}
  var tasks=[];
  if(has(["bounce","pop","spring","elastic"]))tasks.push("bounce");
  if(has(["fade","opacity","appear"]))tasks.push("fade");
  if(has(["stagger","cascade","one by one","sequence"]))tasks.push("stagger");
  if(has(["wiggle","shake","jitter"]))tasks.push("wiggle");
  if(has(["typewriter","typing","type on"]))tasks.push("typewriter");
  if(has(["lower third","name bar","title bar"]))tasks.push("lowerthird");
  if(has(["chart","graph","bars"]))tasks.push("chart");
  if(has(["spin","rotate","rotation"]))tasks.push("rotate");
  if(has(["slide","fly in","move in"]))tasks.push("slide");
  if(has(["loop","repeat","pulse"]))tasks.push("pulse");
  if(has(["rename","prefix","suffix"]))tasks.push("rename");
  if(has(["align","centre","center","distribute"]))tasks.push("align");
  if(!tasks.length)tasks.push("fade");
  return tasks;
}
function mateTargets(c){
  var mode=Math.floor(emN("mateTarget",0)),all=emAll(c);
  if(mode===0)return emSel(c,true);
  if(mode===1)return all;
  if(mode===2)return all.filter(function(l){return emIsText(l);});
  return all.filter(function(l){return l.name.toLowerCase().indexOf("null")>=0||l.type==="null";});
}
function mateRemember(tasks){
  var h=[];try{h=JSON.parse(emStore("mateHist","[]"));}catch(e){}
  h=[String(emG("matePrompt","")).substring(0,80)+" -> "+tasks.join("+")].concat(h).slice(0,10);
  emSave("mateHist",JSON.stringify(h));
}
var matePlan=withUndo("MATE Plan",function(){
  var tasks=mateParse();mateRemember(tasks);
  var names={bounce:"scale bounce keyframes",fade:"opacity fade keyframes",stagger:"stagger layer start times",
    wiggle:"wiggle expression on position",typewriter:"per-character text layers",lowerthird:"build lower-third bars+text",
    chart:"build animated bar chart",rotate:"rotation keyframes",slide:"slide-in position keyframes",
    pulse:"looping scale pulse",rename:"rename layers with prefix",align:"align layers to comp centre row"};
  emStatus("Plan: "+tasks.map(function(t){return names[t];}).join("; ")+". Amount "+emN("mateAmount",100)+"%, duration "+emN("mateDur",1.6)+"s. Press Apply.");
});
var mateApply=withUndo("MATE Apply",function(){
  var c=emComp(),tasks=mateParse(),t=c.time||0,dur=emN("mateDur",1.6),amt=emN("mateAmount",100)/100;
  var layers=[];
  var needsLayers=tasks.some(function(x){return ["bounce","fade","stagger","wiggle","rotate","slide","pulse","rename","align"].indexOf(x)>=0;});
  if(needsLayers)layers=mateTargets(c);
  var done=[];
  tasks.forEach(function(task){
    if(task==="bounce")layers.forEach(function(l,i){
      var sc=emProp(l,"scale"),t0=t+i*0.08;
      try{sc.setValueAtTime(t0,[0,0]);sc.setValueAtTime(t0+dur*0.55,[100+45*amt,100+45*amt]);
        sc.setValueAtTime(t0+dur*0.8,[92,92]);sc.setValueAtTime(t0+dur,[100,100]);}catch(e){}
    });
    else if(task==="fade")layers.forEach(function(l){
      try{var op=emProp(l,"opacity");op.setValueAtTime(t,0);op.setValueAtTime(t+dur,100);}catch(e){}
    });
    else if(task==="stagger")emStagger(c,layers,Math.max(1,Math.round(dur*6)),false,0);
    else if(task==="wiggle")layers.forEach(function(l){
      emExpr(emProp(l,"position"),"wiggle("+(2+amt*3)+", "+Math.round(18*amt)+")");
    });
    else if(task==="rotate")layers.forEach(function(l){
      try{var r=emProp(l,"rotation");r.setValueAtTime(t,0);r.setValueAtTime(t+dur,360*amt);}catch(e){}
    });
    else if(task==="slide")layers.forEach(function(l,i){
      var p=emPos(l);
      try{var pp=emProp(l,"position");
        pp.setValueAtTime(t+i*0.07,[p[0]-c.width*0.35*amt,p[1]]);
        pp.setValueAtTime(t+i*0.07+dur,p);}catch(e){}
    });
    else if(task==="pulse")layers.forEach(function(l){
      emExpr(emProp(l,"scale"),"s = 100 + Math.sin(time*"+(3+amt*3)+")*"+Math.round(10*amt)+"; [s, s]");
    });
    else if(task==="rename")layers.forEach(function(l,i){try{l.name="MATE_"+emPad(i+1,2)+"_"+l.name;}catch(e){}});
    else if(task==="align")layers.forEach(function(l,i){
      emSetPos(l,c.width*(i+1)/(layers.length+1),c.height/2);
    });
    else if(task==="typewriter"){
      var text=String(emG("matePrompt","")).length>60?"Typewriter text":emG("matePrompt","Typewriter");
      var chars=String(text).split("");
      chars.forEach(function(ch,i){
        var l=emAddText(c,ch,"MATE_char_"+i,c.width/2+(i-chars.length/2)*34,c.height/2,54,emHexRgb("#FFFFFF"));
        l.inPoint=t+i*dur/Math.max(chars.length,1);l.outPoint=t+dur+2;
      });
    }
    else if(task==="lowerthird"){
      var bar=emAddSolid(c,"MATE_lower_bar","#101828",Math.min(c.width*0.7,760),110,c.width*0.37,c.height*0.82);
      bar.inPoint=t;bar.outPoint=t+dur+3;
      var nm=emAddText(c,"Name Here","MATE_lower_name",c.width*0.39,c.height*0.82-14,46,emHexRgb("#FFFFFF"));
      nm.inPoint=t;nm.outPoint=t+dur+3;
      var rl=emAddText(c,"Role / Title","MATE_lower_role",c.width*0.39,c.height*0.82+30,30,emHexRgb("#FFCC00"));
      rl.inPoint=t;rl.outPoint=t+dur+3;
    }
    else if(task==="chart"){
      [0.4,0.7,0.55,0.9].forEach(function(v,i){
        var h=c.height*0.44*v*amt;
        var bar=emAddSolid(c,"MATE_chart_"+i,i%2?"#FFCC00":"#2E6BE6",84,h,c.width*(0.3+i*0.14),c.height*0.78-h/2);
        try{var sc=emProp(bar,"scale");sc.setValueAtTime(t,[100,5]);sc.setValueAtTime(t+dur,[100,100]);}catch(e){}
        bar.inPoint=t;bar.outPoint=t+dur+3;
      });
    }
    done.push(task);
  });
  mateRemember(tasks);
  emStatus("Applied: "+done.join(", ")+(layers.length?" to "+layers.length+" layer(s)":"")+". Undo if it is not what you meant.");
});
var mateExpr=withUndo("MATE Expression",function(){
  var tasks=mateParse(),code="";
  if(tasks.indexOf("wiggle")>=0)code="wiggle(3, 18)";
  else if(tasks.indexOf("pulse")>=0)code="s = 100 + Math.sin(time*4)*10; [s, s]";
  else if(tasks.indexOf("bounce")>=0)code="t = time - inPoint; s = t < 0.6 ? easeOut(t, 0, 0.6, 0, 118) : 100; [s, s]";
  else if(tasks.indexOf("rotate")>=0)code="time * 90";
  else code="opacity fade: linear(time, inPoint, inPoint + 0.5, 0, 100)";
  emCopy(code);
  emStatus("Copied expression: "+code);
});
var mateScript=withUndo("MATE Script",function(){
  var tasks=mateParse();
  var code=("// MATE plan (rule-based outline)" + String.fromCharCode(10) + "// Tasks: ")+tasks.join(", ")+String.fromCharCode(10)+
    ("var comp = app.project.activeItem;" + String.fromCharCode(10) + "var layers = comp.selectedLayers;" + String.fromCharCode(10))+
    tasks.map(function(t){return "// TODO: "+t+" on each selected layer (amount "+emN("mateAmount",100)+"%, "+emN("mateDur",1.6)+"s)";}).join(String.fromCharCode(10));
  emCopy(code);
  emStatus("Copied script outline for: "+tasks.join(", "));
});
var mateExplain=withUndo("MATE Explain",function(){
  var tasks=mateParse();
  emStatus("I matched keywords for: "+tasks.join(", ")+". This is a local rule-based parser, not an AI model; rephrase with words like bounce, fade, stagger, wiggle, chart, lower third.");
});
var mateHist=withUndo("MATE History",function(){
  var h="[]";try{h=emStore("mateHist","[]");}catch(e){}
  emStatus("Recent: "+h.substring(0,320));
});
var mateClearHist=withUndo("MATE Clear History",function(){
  emSave("mateHist","[]");emStatus("MATE history cleared.");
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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","MATE for AE Comp Info"); }; })();
