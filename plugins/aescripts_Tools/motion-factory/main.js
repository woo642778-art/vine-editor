// Motion Factory - independent AUREA panel implementation. Not affiliated with Pixflow.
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

var GM_PRESETS=[{"mfCat": 0, "mfColA": "#7A2EFF", "mfColB": "#00E0C8", "mfDur": 3, "mfEnergy": 100}, {"mfCat": 1, "mfColA": "#E74C3C", "mfColB": "#3CE8C3", "mfDur": 7.8, "mfEnergy": 35}, {"mfCat": 2, "mfColA": "#3CE8C3", "mfColB": "#FF6B9D", "mfDur": 3.5, "mfEnergy": 85}, {"mfCat": 3, "mfColA": "#FF6B9D", "mfColB": "#FFFFFF", "mfDur": 6.0, "mfEnergy": 140}, {"mfCat": 4, "mfColA": "#FFFFFF", "mfColB": "#101828", "mfDur": 8.4, "mfEnergy": 50}, {"mfCat": 5, "mfColA": "#101828", "mfColB": "#7FE0FF", "mfDur": 4.2, "mfEnergy": 100}, {"mfCat": 6, "mfColA": "#7FE0FF", "mfColB": "#F39C12", "mfDur": 6.6, "mfEnergy": 155}, {"mfCat": 0, "mfColA": "#F39C12", "mfColB": "#9B59B6", "mfDur": 2.4, "mfEnergy": 65}, {"mfCat": 1, "mfColA": "#9B59B6", "mfColB": "#27AE60", "mfDur": 4.9, "mfEnergy": 115}, {"mfCat": 2, "mfColA": "#27AE60", "mfColB": "#ECF0F1", "mfDur": 7.3, "mfEnergy": 165}, {"mfCat": 3, "mfColA": "#ECF0F1", "mfColB": "#FF4422", "mfDur": 3.1, "mfEnergy": 80}, {"mfCat": 4, "mfColA": "#FF4422", "mfColB": "#3355FF", "mfDur": 5.5, "mfEnergy": 130}, {"mfCat": 5, "mfColA": "#3355FF", "mfColB": "#FFCC00", "mfDur": 8.0, "mfEnergy": 40}, {"mfCat": 6, "mfColA": "#FFCC00", "mfColB": "#2E6BE6", "mfDur": 3.7, "mfEnergy": 90}];
var GM_PRESET_NAMES=["Default", "Purple Opener", "Clean Title", "Neon Sting", "Chart Kit", "Map Story", "Aurora Bg", "Social Quote", "Corporate Blue", "Gold Sting", "Minimal Kit", "High Energy", "Calm Scene", "Bold Social"];
var gmApplyPreset=withUndo("Motion Factory Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Motion Factory Save",function(){var s={};s["mfCat"]=emG("mfCat",null);s["mfColA"]=emG("mfColA",null);s["mfColB"]=emG("mfColB",null);s["mfDur"]=emG("mfDur",null);s["mfEnergy"]=emG("mfEnergy",null);emSave("gmSettings.community.pixflow.motion-factory",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Motion Factory Load",function(){var raw=emStore("gmSettings.community.pixflow.motion-factory",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

var MF_CATS=["Openers","Titles","Logo Stings","Charts","Maps","Backgrounds","Social Kits"];
var MF_ITEMS={
 "Openers":["Shape Burst Opener","Line Sweep Opener","Grid Zoom Opener"],
 "Titles":["Stacked Title","Outline Title","Split Title"],
 "Logo Stings":["Ring Sting","Particle Sting","Bar Sting"],
 "Charts":["Growth Chart","Share Donut","Ranking Bars"],
 "Maps":["Pin Drop Map","Route Map","Region Highlight"],
 "Backgrounds":["Aurora Wash","Dot Grid","Diagonal Flow"],
 "Social Kits":["Quote Kit","Countdown Kit","Poll Kit"]};
function mfCat(){return MF_CATS[Math.floor(emN("mfCat",0))]||MF_CATS[0];}
var mfBrowse=withUndo("Motion Factory Browse",function(){
  var q=String(emG("mfSearch","")).toLowerCase(),cat=mfCat();
  var items=(MF_ITEMS[cat]||[]).filter(function(s){return !q||s.toLowerCase().indexOf(q)>=0;});
  emStatus(cat+": "+(items.length?items.join(" | "):"no match for '"+q+"'")+". Insert generates editable MF_ layers.");
});
var mfFav=withUndo("Motion Factory Favourite",function(){
  var f=[];try{f=JSON.parse(emStore("mfFavs","[]"));}catch(e){}
  if(f.indexOf(mfCat())<0)f.push(mfCat());
  emSave("mfFavs",JSON.stringify(f));
  emStatus("Motion Factory favourites: "+f.join(", "));
});
function mfAnim(c,l,t,dur,delay,energy){
  try{var op=emProp(l,"opacity"),sc=emProp(l,"scale"),rot=emProp(l,"rotation");
    op.setValueAtTime(t+delay,0);op.setValueAtTime(t+delay+0.4,100);
    sc.setValueAtTime(t+delay,[60,60]);sc.setValueAtTime(t+delay+0.55,[100+energy*0.12,100+energy*0.12]);
    sc.setValueAtTime(t+delay+0.8,[100,100]);
    if(rot){rot.setValueAtTime(t+delay,-4*energy/100);rot.setValueAtTime(t+delay+0.6,0);}}catch(e){}
  l.inPoint=t;l.outPoint=t+dur;
}
function mfInsertCat(c,cat){
  var t=c.time||0,dur=emN("mfDur",3),energy=emN("mfEnergy",100);
  var title=emG("mfTitle","MOTION FACTORY"),sub=emG("mfSub","");
  var colA=emG("mfColA","#7A2EFF"),colB=emG("mfColB","#00E0C8"),n=0;
  if(cat==="Backgrounds"||cat==="Openers"){
    var bg=emAddSolid(c,"MF_bg",colA,c.width,c.height,c.width/2,c.height/2);
    try{bg.opacity.setValue(90);}catch(e){}bg.inPoint=t;bg.outPoint=t+dur;n++;
    var rnd=emRand(7);
    for(var i=0;i<16;i++){
      var sh=emAddShape(c,i%3?"circle":"square","MF_shape_"+i,rnd()*c.width,rnd()*c.height,30+rnd()*150,emHexRgb(i%2?colB:"#FFFFFF"));
      try{sh.opacity.setValue(14+rnd()*26);}catch(e){}
      mfAnim(c,sh,t,dur,i*0.04,energy);n++;
    }
    if(cat==="Backgrounds")return n;
  }
  if(cat==="Charts"){
    var vals=[0.35,0.55,0.48,0.78,0.96];
    vals.forEach(function(v,i){
      var h=c.height*0.46*v;
      var bar=emAddSolid(c,"MF_bar_"+i,i%2?colB:colA,76,h,c.width*(0.24+i*0.13),c.height*0.8-h/2);
      try{var sc=emProp(bar,"scale");sc.setValueAtTime(t,[100,5]);sc.setValueAtTime(t+dur*0.65,[100,100]);}catch(e){}
      bar.inPoint=t;bar.outPoint=t+dur;n++;
    });
    var axis=emAddSolid(c,"MF_axis","#FFFFFF",c.width*0.72,4,c.width/2,c.height*0.8);
    axis.inPoint=t;axis.outPoint=t+dur;n++;
  } else if(cat==="Maps"){
    var map=emAddSolid(c,"MF_map_bg","#16202E",c.width*0.8,c.height*0.62,c.width/2,c.height*0.54);
    map.inPoint=t;map.outPoint=t+dur;n++;
    var rnd2=emRand(21);
    for(var j=0;j<7;j++){
      var pin=emAddShape(c,"circle","MF_pin_"+j,c.width*(0.22+rnd2()*0.56),c.height*(0.32+rnd2()*0.42),34,emHexRgb(j%2?colB:colA));
      mfAnim(c,pin,t,dur,j*0.12,energy);n++;
      var lab=emAddText(c,"City "+(j+1),"MF_pin_lab_"+j,emPos(pin)[0]+52,emPos(pin)[1],26,emHexRgb("#FFFFFF"));
      lab.inPoint=t;lab.outPoint=t+dur;n++;
    }
  } else if(cat==="Social Kits"){
    var card=emAddSolid(c,"MF_card","#FFFFFF",Math.min(c.width*0.66,820),c.height*0.42,c.width/2,c.height/2);
    mfAnim(c,card,t,dur,0,energy);n++;
    var q=emAddText(c,"\""+title+"\"","MF_quote",c.width/2,c.height/2-20,52,emHexRgb(colA));
    mfAnim(c,q,t,dur,0.15,energy);n++;
    var a=emAddText(c,sub,"MF_quote_by",c.width/2,c.height/2+64,32,emHexRgb(colB));
    mfAnim(c,a,t,dur,0.3,energy);n++;
    return n;
  }
  if(cat==="Logo Stings"){
    var ring=emAddShape(c,"ring","MF_sting_ring",c.width/2,c.height/2-70,190,emHexRgb(colB));
    mfAnim(c,ring,t,dur,0,energy);n++;
  }
  var tl=emAddText(c,title,"MF_title",c.width/2,c.height/2+40,88,emHexRgb(cat==="Openers"?"#FFFFFF":colA));
  mfAnim(c,tl,t,dur,0.1,energy);n++;
  var sl=emAddText(c,sub,"MF_subtitle",c.width/2,c.height/2+118,36,emHexRgb(colB));
  mfAnim(c,sl,t,dur,0.28,energy);n++;
  return n;
}
var mfInsert=withUndo("Motion Factory Insert",function(){
  var c=emComp(),cat=mfCat(),n=mfInsertCat(c,cat);
  emStatus("Inserted "+cat+" asset ("+n+" MF_ layers) at playhead.");
});
var mfScene=withUndo("Motion Factory Scene",function(){
  var c=emComp(),total=0;
  ["Backgrounds","Titles","Charts"].forEach(function(cat){total+=mfInsertCat(c,cat);});
  emStatus("Inserted full scene (background + title + chart, "+total+" layers). Offset trims to sequence them.");
});
var mfClear=withUndo("Motion Factory Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("MF_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" MF_ layer(s).");
});
var mfAudit=withUndo("Motion Factory Audit",function(){
  var c=emComp();
  emStatus(emAll(c).filter(function(l){return l.name.indexOf("MF_")===0;}).length+" MF_ layers in comp.");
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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","Motion Factory Comp Info"); }; })();
(function(){ var __orig=mfAudit; mfAudit=function(){ __orig(); __vdAct("layer","Motion Factory Audit MF Layers"); }; })();
