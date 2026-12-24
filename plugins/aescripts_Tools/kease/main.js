// Kease - independent AUREA panel implementation. Not affiliated with Davide Boscolo.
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

var GM_PRESETS=[{"keCurve": 0, "keX1": 25, "keY1": 10, "keX2": 25, "keY2": 100, "keStrength": 100, "keProp": 0, "keSteps": 12, "keSelectedOnly": true}, {"keCurve": 1, "keX1": 53, "keY1": 82, "keX2": 77, "keY2": -21, "keStrength": 60, "keProp": 2, "keSteps": 22, "keSelectedOnly": false}, {"keCurve": 2, "keX1": 79, "keY1": -16, "keX2": 32, "keY2": 36, "keStrength": 110, "keProp": 3, "keSteps": 32, "keSelectedOnly": true}, {"keCurve": 3, "keX1": 34, "keY1": 41, "keX2": 58, "keY2": 93, "keStrength": 165, "keProp": 4, "keSteps": 15, "keSelectedOnly": true}, {"keCurve": 4, "keX1": 60, "keY1": 98, "keX2": 84, "keY2": -5, "keStrength": 75, "keProp": 0, "keSteps": 25, "keSelectedOnly": false}, {"keCurve": 5, "keX1": 15, "keY1": -1, "keX2": 39, "keY2": 52, "keStrength": 125, "keProp": 1, "keSteps": 8, "keSelectedOnly": true}, {"keCurve": 6, "keX1": 41, "keY1": 56, "keX2": 65, "keY2": 109, "keStrength": 35, "keProp": 2, "keSteps": 18, "keSelectedOnly": true}, {"keCurve": 7, "keX1": 67, "keY1": 113, "keX2": 20, "keY2": 10, "keStrength": 85, "keProp": 3, "keSteps": 28, "keSelectedOnly": false}, {"keCurve": 0, "keX1": 22, "keY1": 15, "keX2": 46, "keY2": 67, "keStrength": 140, "keProp": 4, "keSteps": 11, "keSelectedOnly": true}, {"keCurve": 1, "keX1": 48, "keY1": 72, "keX2": 72, "keY2": 124, "keStrength": 50, "keProp": 0, "keSteps": 20, "keSelectedOnly": true}, {"keCurve": 2, "keX1": 74, "keY1": -27, "keX2": 27, "keY2": 25, "keStrength": 100, "keProp": 1, "keSteps": 30, "keSelectedOnly": false}, {"keCurve": 3, "keX1": 29, "keY1": 30, "keX2": 53, "keY2": 82, "keStrength": 155, "keProp": 2, "keSteps": 13, "keSelectedOnly": true}, {"keCurve": 4, "keX1": 55, "keY1": 87, "keX2": 79, "keY2": -16, "keStrength": 65, "keProp": 3, "keSteps": 23, "keSelectedOnly": true}, {"keCurve": 5, "keX1": 81, "keY1": -12, "keX2": 34, "keY2": 41, "keStrength": 115, "keProp": 4, "keSteps": 33, "keSelectedOnly": false}];
var GM_PRESET_NAMES=["Default", "Ease Out Cubic", "Smooth In Out", "Back Pop", "Elastic", "Bounce", "Expo Snap", "Custom Bezier", "Gentle", "Strong Back", "Slow Elastic", "Position Bake", "Scale Bake", "All Transform"];
var gmApplyPreset=withUndo("Kease Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Kease Save",function(){var s={};s["keCurve"]=emG("keCurve",null);s["keX1"]=emG("keX1",null);s["keY1"]=emG("keY1",null);s["keX2"]=emG("keX2",null);s["keY2"]=emG("keY2",null);s["keStrength"]=emG("keStrength",null);s["keProp"]=emG("keProp",null);s["keSteps"]=emG("keSteps",null);s["keSelectedOnly"]=emG("keSelectedOnly",null);emSave("gmSettings.community.davide-boscolo.kease",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Kease Load",function(){var raw=emStore("gmSettings.community.davide-boscolo.kease",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function keEaseFn(){
  var kind=Math.floor(emN("keCurve",0)),s=emN("keStrength",100)/100;
  var x1=emN("keX1",25)/100,y1=emN("keY1",10)/100,x2=emN("keX2",25)/100,y2=emN("keY2",100)/100;
  function bez(t){
    var lo=0,hi=1,u=t;
    for(var i=0;i<18;i++){
      u=(lo+hi)/2;
      var x=3*(1-u)*(1-u)*u*x1+3*(1-u)*u*u*x2+u*u*u;
      if(x<t)lo=u;else hi=u;
    }
    return 3*(1-u)*(1-u)*u*y1+3*(1-u)*u*u*y2+u*u*u;
  }
  var fns=[
    function(t){return 1-Math.pow(1-t,3);},
    function(t){return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;},
    function(t){var c=1.70158*s;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);},
    function(t){return t===0?0:t===1?1:Math.pow(2,-10*t)*Math.sin((t*10-0.75)*(2*Math.PI/3))*s+1;},
    function(t){var n=7.5625,d=2.75;
      if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+0.75;
      if(t<2.5/d)return n*(t-=2.25/d)*t+0.9375;return n*(t-=2.625/d)*t+0.984375;},
    function(t){return t*t;},
    function(t){return t>=1?1:1-Math.pow(2,-10*t);},
    bez
  ];
  var fn=fns[Math.min(kind,fns.length-1)];
  return function(t){return fn(emClamp(t,0,1));};
}
var kePreview=withUndo("Kease Preview",function(){
  var fn=keEaseFn(),vals=[];
  for(var i=0;i<=10;i++)vals.push(Math.round(fn(i/10)*100));
  emStatus("Curve at 0..100%: "+vals.join(" -> "));
});
function keLayers(c){return emG("keSelectedOnly",true)?emSel(c,true):emAll(c);}
function keProps(l){
  var mode=Math.floor(emN("keProp",0));
  var names=["position","scale","rotation","opacity"];
  if(mode<4){var p=emProp(l,names[mode]);return p?[[names[mode],p]]:[];}
  return emProps(l);
}
function keBakeImpl(reverse){
  var c=emComp(),layers=keLayers(c),fn=keEaseFn(),steps=Math.max(2,Math.floor(emN("keSteps",12))),total=0;
  layers.forEach(function(l){
    keProps(l).forEach(function(pair){
      var p=pair[1],keys=emKeyList(p);
      if(keys.length<2)return;
      for(var k=0;k<keys.length-1;k++){
        var a=keys[k],b=keys[k+1];
        if(b.t<=a.t)continue;
        for(var s2=1;s2<steps;s2++){
          var u=s2/steps,e=reverse?1-fn(1-u):fn(u),t=a.t+(b.t-a.t)*u,v;
          if(Array.isArray(a.v)&&Array.isArray(b.v)){
            v=a.v.map(function(av,i){return av+((b.v[i]||0)-av)*e;});
          }else v=Number(a.v)+(Number(b.v)-Number(a.v))*e;
          try{p.setValueAtTime(t,v);total++;}catch(e2){}
        }
      }
    });
  });
  if(!total)throw new Error("No keyframe pairs found on the chosen property. Add at least 2 keyframes first.");
  emStatus("Baked "+total+" eased keyframes"+(reverse?" (reversed curve)":"")+" across "+layers.length+" layer(s).");
}
var keBake=withUndo("Kease Bake",function(){keBakeImpl(false);});
var keReverse=withUndo("Kease Reverse",function(){keBakeImpl(true);});
var keEase=withUndo("Kease Temporal Ease",function(){
  var c=emComp(),layers=keLayers(c);
  var inf=emClamp(emN("keStrength",100)*0.75,1,100);
  var n=emEaseKeys(layers,inf,inf,null);
  emStatus("Applied temporal ease ("+Math.round(inf)+"% influence) to "+n+" keyframe(s). Bake for back/elastic/bounce shapes.");
});
var keSave=withUndo("Kease Save",function(){
  var name=emG("keName","My Curve")||"My Curve",lib={};
  try{lib=JSON.parse(emStore("keCurves","{}"));}catch(e){}
  lib[name]={curve:Math.floor(emN("keCurve",0)),x1:emN("keX1",25),y1:emN("keY1",10),x2:emN("keX2",25),y2:emN("keY2",100),strength:emN("keStrength",100)};
  emSave("keCurves",JSON.stringify(lib));
  emStatus("Saved curve '"+name+"'. Library: "+Object.keys(lib).join(", "));
});
var keList=withUndo("Kease List",function(){
  var lib={};try{lib=JSON.parse(emStore("keCurves","{}"));}catch(e){}
  var names=Object.keys(lib);
  emStatus(names.length?("Saved curves: "+names.join(", ")):"No saved curves yet.");
});
var keCopy=withUndo("Kease Copy",function(){
  var fn=keEaseFn(),pts=[];
  for(var i=0;i<=20;i++)pts.push(Math.round(fn(i/20)*1000)/1000);
  var code=("// Kease curve samples (t 0..1)" + String.fromCharCode(10) + "var kease = [")+pts.join(", ")+("];" + String.fromCharCode(10))+
    ("function keaseAt(t){ var x = clamp(t,0,1)*20; var i = Math.floor(x); var f = x-i;" + String.fromCharCode(10))+
    "  return kease[Math.min(i,19)]*(1-f) + kease[Math.min(i+1,20)]*f; }";
  emCopy(code);
  emStatus("Copied easing curve as expression helper ("+pts.length+" samples).");
});
var keAudit=withUndo("Kease Audit",function(){
  var c=emComp(),layers=keLayers(c),total=0;
  layers.forEach(function(l){keProps(l).forEach(function(pair){total+=emKeys(pair[1]);});});
  emStatus(total+" keyframes on chosen property across "+layers.length+" layer(s).");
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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("key","Kease Comp Info"); }; })();
(function(){ var __orig=keAudit; keAudit=function(){ __orig(); __vdAct("key","Kease Audit Keyframes"); }; })();
(function(){ var __orig=keList; keList=function(){ __orig(); __vdAct("key","Kease List Saved Curves"); }; })();
(function(){ var __orig=kePreview; kePreview=function(){ __orig(); __vdAct("key","Kease Preview Curve Values"); }; })();
