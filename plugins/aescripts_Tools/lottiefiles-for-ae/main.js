// LottieFiles for AE - independent AUREA panel implementation. Not affiliated with LottieFiles.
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

var GM_PRESETS=[{"lotPrecision": 2, "lotSelectedOnly": false}, {"lotPrecision": 2, "lotSelectedOnly": true}, {"lotPrecision": 3, "lotSelectedOnly": false}, {"lotPrecision": 1, "lotSelectedOnly": true}, {"lotPrecision": 2, "lotSelectedOnly": true}, {"lotPrecision": 3, "lotSelectedOnly": false}, {"lotPrecision": 1, "lotSelectedOnly": true}, {"lotPrecision": 2, "lotSelectedOnly": true}, {"lotPrecision": 3, "lotSelectedOnly": false}, {"lotPrecision": 1, "lotSelectedOnly": true}, {"lotPrecision": 2, "lotSelectedOnly": true}, {"lotPrecision": 1, "lotSelectedOnly": false}, {"lotPrecision": 2, "lotSelectedOnly": true}, {"lotPrecision": 3, "lotSelectedOnly": true}];
var GM_PRESET_NAMES=["Default", "Selected Only", "Precise", "Compact", "Icon Export", "Text Export", "Full Comp", "Web Ready", "Mobile Ready", "Validate First", "Import Test", "Share Summary", "High Precision", "Low Precision"];
var gmApplyPreset=withUndo("LottieFiles for AE Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("LottieFiles for AE Save",function(){var s={};s["lotPrecision"]=emG("lotPrecision",null);s["lotSelectedOnly"]=emG("lotSelectedOnly",null);emSave("gmSettings.community.lottiefiles.lottiefiles-for-ae",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("LottieFiles for AE Load",function(){var raw=emStore("gmSettings.community.lottiefiles.lottiefiles-for-ae",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function lotRound(v){var p=Math.pow(10,Math.floor(emN("lotPrecision",2)));return Math.round(v*p)/p;}
function lotKeys(p,comp,mapper){
  var keys=emKeyList(p);
  if(!keys.length)return {a:0,k:mapper(emVal(p))};
  return {a:1,k:keys.map(function(kk,i){
    var out={t:Math.round(kk.t*(comp.frameRate||30)),s:[].concat(mapper(kk.v))};
    if(i<keys.length-1){out.e=[].concat(mapper(keys[i+1].v));out.o={x:[0.33],y:[0]};out.i={x:[0.67],y:[1]};}
    return out;
  })};
}
function lotBuild(){
  var c=emComp();
  var layers=emG("lotSelectedOnly",false)?emSel(c,true):emAll(c);
  var fps=c.frameRate||30;
  var out={v:"5.7.4",fr:fps,ip:0,op:Math.round((c.duration||5)*fps),w:c.width,h:c.height,
    nm:emG("lotName","AUREA Animation"),ddd:0,assets:[],layers:[]};
  layers.forEach(function(l,i){
    var isText=emIsText(l);
    var layer={ddd:0,ind:i+1,ty:isText?5:4,nm:l.name,sr:1,
      ks:{o:lotKeys(emProp(l,"opacity")||{},c,function(v){return lotRound(Number(v)||100);}),
          r:lotKeys(emProp(l,"rotation")||{},c,function(v){return lotRound(Number(v)||0);}),
          p:lotKeys(emProp(l,"position")||{},c,function(v){var a=emVec(v,[c.width/2,c.height/2]);return [lotRound(a[0]),lotRound(a[1]),0];}),
          a:{a:0,k:[0,0,0]},
          s:lotKeys(emProp(l,"scale")||{},c,function(v){var a=emVec(v,[100,100]);return [lotRound(a[0]),lotRound(a[1]),100];})},
      ip:Math.round(l.inPoint*fps),op:Math.round(l.outPoint*fps),st:Math.round(l.inPoint*fps),bm:0};
    if(isText){
      layer.t={d:{k:[{s:{s:Math.round(l.fontSize||48),f:"Arial",t:emTextOf(l),j:2,tr:0,lh:Math.round((l.fontSize||48)*1.2),ls:0,fc:[1,1,1]}}]}};
    }else{
      var sz=emSize(l,c);
      layer.shapes=[{ty:"gr",nm:"Shape",it:[
        {ty:"rc",d:1,s:{a:0,k:[lotRound(sz[0]),lotRound(sz[1])]},p:{a:0,k:[0,0]},r:{a:0,k:8}},
        {ty:"fl",c:{a:0,k:[0.18,0.42,0.9,1]},o:{a:0,k:100}},
        {ty:"tr",p:{a:0,k:[0,0]},a:{a:0,k:[0,0]},s:{a:0,k:[100,100]},r:{a:0,k:0},o:{a:0,k:100}}]}];
    }
    out.layers.push(layer);
  });
  return out;
}
var lotExport=withUndo("LottieFiles Export",function(){
  var data=lotBuild(),json=JSON.stringify(data);
  emCopy(json);emSave("lotLast",json);
  emStatus("Copied Lottie JSON: "+data.layers.length+" layers, "+data.w+"x"+data.h+" @ "+data.fr+"fps, "+json.length+" chars. Paste into LottieFiles / lottie-web.");
});
var lotValidate=withUndo("LottieFiles Validate",function(){
  var data=lotBuild(),issues=[];
  if(!data.layers.length)issues.push("no layers");
  data.layers.forEach(function(l){if(l.op<=l.ip)issues.push(l.nm+" has empty time range");});
  if(data.op<=0)issues.push("comp duration is zero");
  emStatus(issues.length?("Issues: "+issues.slice(0,4).join("; ")):"Lottie subset looks valid: "+data.layers.length+" layers, frames 0-"+data.op+".");
});
function lotParse(){
  var raw=String(emG("lotJson","")).trim();
  if(!raw)throw new Error("Paste Lottie JSON first.");
  var data=JSON.parse(raw);
  if(!data.layers)throw new Error("That JSON has no Lottie layers array.");
  return data;
}
var lotInfo=withUndo("LottieFiles Info",function(){
  var d=lotParse();
  emStatus((d.nm||"Lottie")+": "+(d.layers||[]).length+" layers, "+d.w+"x"+d.h+", "+d.fr+"fps, frames "+d.ip+"-"+d.op+", version "+d.v+".");
});
var lotImport=withUndo("LottieFiles Import",function(){
  var c=emComp(),d=lotParse(),fps=d.fr||30,made=0;
  (d.layers||[]).slice(0,60).forEach(function(ly,i){
    var pos=[c.width/2,c.height/2];
    try{var k=ly.ks.p.k;if(Array.isArray(k)&&typeof k[0]==="number")pos=[k[0],k[1]];
      else if(Array.isArray(k)&&k[0]&&k[0].s)pos=[k[0].s[0],k[0].s[1]];}catch(e){}
    var text=null;
    try{text=ly.t.d.k[0].s.t;}catch(e){}
    var l;
    if(text!==null&&text!==undefined)l=emAddText(c,String(text),"LOT_"+(ly.nm||("layer"+i)),pos[0],pos[1],48,emHexRgb("#FFFFFF"));
    else l=emAddShape(c,"roundedSquare","LOT_"+(ly.nm||("layer"+i)),pos[0],pos[1],100,emHexRgb("#2E6BE6"));
    try{l.inPoint=(ly.ip||0)/fps;l.outPoint=Math.max(l.inPoint+0.1,(ly.op||fps*3)/fps);}catch(e){}
    try{
      var pk=ly.ks.p.k;
      if(Array.isArray(pk)&&pk[0]&&pk[0].s){
        var pp=emProp(l,"position");
        pk.forEach(function(kk){pp.setValueAtTime(kk.t/fps,[kk.s[0],kk.s[1]]);});
      }
    }catch(e2){}
    made++;
  });
  emStatus("Imported "+made+" Lottie layer(s) as editable LOT_ layers (transform subset).");
});
var lotSummary=withUndo("LottieFiles Share",function(){
  var c=emComp(),data=lotBuild();
  var s=data.nm+" - "+data.layers.length+" layers, "+data.w+"x"+data.h+" @ "+data.fr+"fps, "+
    Math.round(data.op/data.fr*10)/10+"s. Exported from AUREA (Lottie subset).";
  emCopy(s);emStatus("Copied share summary: "+s);
});
var lotClear=withUndo("LottieFiles Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("LOT_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" imported LOT_ layer(s).");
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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","LottieFiles for AE Comp Info"); }; })();
(function(){ var __orig=lotInfo; lotInfo=function(){ __orig(); __vdAct("all","LottieFiles for AE Lottie Info"); }; })();
