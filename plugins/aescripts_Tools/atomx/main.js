// ATOMX - independent AUREA panel implementation. Not affiliated with Handy.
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

var GM_PRESETS=[{"atxCat": 0, "atxColA": "#2E6BE6", "atxColB": "#FFCC00", "atxDur": 2.2, "atxSize": 84}, {"atxCat": 1, "atxColA": "#E74C3C", "atxColB": "#3CE8C3", "atxDur": 6.2, "atxSize": 56}, {"atxCat": 2, "atxColA": "#3CE8C3", "atxColB": "#FF6B9D", "atxDur": 2.8, "atxSize": 100}, {"atxCat": 3, "atxColA": "#FF6B9D", "atxColB": "#FFFFFF", "atxDur": 4.8, "atxSize": 146}, {"atxCat": 4, "atxColA": "#FFFFFF", "atxColB": "#101828", "atxDur": 6.8, "atxSize": 68}, {"atxCat": 5, "atxColA": "#101828", "atxColB": "#7FE0FF", "atxDur": 3.3, "atxSize": 114}, {"atxCat": 6, "atxColA": "#7FE0FF", "atxColB": "#F39C12", "atxDur": 5.3, "atxSize": 158}, {"atxCat": 0, "atxColA": "#F39C12", "atxColB": "#9B59B6", "atxDur": 1.9, "atxSize": 80}, {"atxCat": 1, "atxColA": "#9B59B6", "atxColB": "#27AE60", "atxDur": 3.9, "atxSize": 126}, {"atxCat": 2, "atxColA": "#27AE60", "atxColB": "#ECF0F1", "atxDur": 5.8, "atxSize": 172}, {"atxCat": 3, "atxColA": "#ECF0F1", "atxColB": "#FF4422", "atxDur": 2.4, "atxSize": 92}, {"atxCat": 4, "atxColA": "#FF4422", "atxColB": "#3355FF", "atxDur": 4.4, "atxSize": 138}, {"atxCat": 5, "atxColA": "#3355FF", "atxColB": "#FFCC00", "atxDur": 6.4, "atxSize": 60}, {"atxCat": 6, "atxColA": "#FFCC00", "atxColB": "#2E6BE6", "atxDur": 3.0, "atxSize": 104}];
var GM_PRESET_NAMES=["Default", "Bold Title", "Clean Lower", "Social Pop", "Chart Blue", "Neon Social", "Minimal Title", "Warm Reveal", "Corporate", "YouTube Pack", "Story Vertical", "Infographic Pro", "Dark Background", "Gold Logo"];
var gmApplyPreset=withUndo("ATOMX Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("ATOMX Save",function(){var s={};s["atxCat"]=emG("atxCat",null);s["atxColA"]=emG("atxColA",null);s["atxColB"]=emG("atxColB",null);s["atxDur"]=emG("atxDur",null);s["atxSize"]=emG("atxSize",null);emSave("gmSettings.community.handy.atomx",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("ATOMX Load",function(){var raw=emStore("gmSettings.community.handy.atomx",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

var ATX_CATS=["Transitions","Titles","Lower Thirds","Social","Infographics","Backgrounds","Logo Reveals"];
var ATX_ITEMS={
 "Transitions":["Bar Wipe","Circle Reveal","Diagonal Slice","Block Grid","Zoom Blur Cut"],
 "Titles":["Bold Pop Title","Minimal Line Title","Kinetic Words","Gradient Title"],
 "Lower Thirds":["Clean Bar","Accent Tab","Two-Line Name","Social Handle"],
 "Social":["Story Frame","Subscribe Button","Like Pop","Quote Card"],
 "Infographics":["Bar Chart","Donut Percent","Stat Counter","Timeline"],
 "Backgrounds":["Gradient Wash","Moving Shapes","Grid Dots","Diagonal Stripes"],
 "Logo Reveals":["Ring Reveal","Shape Burst","Line Draw","Scale Pop"]};
function atxCat(){return ATX_CATS[Math.floor(emN("atxCat",0))]||ATX_CATS[0];}
var atxBrowse=withUndo("ATOMX Browse",function(){
  var cat=atxCat(),q=String(emG("atxSearch","")).toLowerCase();
  var items=(ATX_ITEMS[cat]||[]).filter(function(s){return !q||s.toLowerCase().indexOf(q)>=0;});
  emStatus(cat+": "+(items.length?items.join(" | "):"no templates match '"+q+"'")+". Set Title/Subtitle/colours, then Insert.");
});
var atxFav=withUndo("ATOMX Favourite",function(){
  var favs=[];try{favs=JSON.parse(emStore("atxFavs","[]"));}catch(e){}
  if(favs.indexOf(atxCat())<0)favs.push(atxCat());
  emSave("atxFavs",JSON.stringify(favs));
  emStatus("Favourites: "+favs.join(", "));
});
var atxRecent=withUndo("ATOMX Recent",function(){
  var favs="[]",recent="[]";
  try{favs=emStore("atxFavs","[]");recent=emStore("atxRecent","[]");}catch(e){}
  emStatus("Favourites "+favs+"  Recent "+recent);
});
function atxRemember(cat){
  var r=[];try{r=JSON.parse(emStore("atxRecent","[]"));}catch(e){}
  r=[cat].concat(r.filter(function(x){return x!==cat;})).slice(0,6);
  emSave("atxRecent",JSON.stringify(r));
}
function atxInsertCat(c,cat,offsetY){
  var t=c.time||0,dur=emN("atxDur",2.2),title=emG("atxTitle","YOUR TITLE"),sub=emG("atxSub","");
  var colA=emG("atxColA","#2E6BE6"),colB=emG("atxColB","#FFCC00"),size=emN("atxSize",84);
  var cy=c.height/2+(offsetY||0);
  function animIn(l,delay){
    try{var op=emProp(l,"opacity"),sc=emProp(l,"scale");
      op.setValueAtTime(t+delay,0);op.setValueAtTime(t+delay+0.35,100);
      sc.setValueAtTime(t+delay,[70,70]);sc.setValueAtTime(t+delay+0.45,[100,100]);}catch(e){}
    l.inPoint=t;l.outPoint=t+dur;
  }
  if(cat==="Transitions"){
    for(var i=0;i<5;i++){
      var bar=emAddSolid(c,"ATX_wipe_"+i,i%2?colB:colA,c.width/5+2,c.height,c.width*(i+0.5)/5,c.height/2);
      try{var p=emProp(bar,"position");
        p.setValueAtTime(t,[c.width*(i+0.5)/5,-c.height/2]);
        p.setValueAtTime(t+dur*0.45,[c.width*(i+0.5)/5,c.height/2]);
        p.setValueAtTime(t+dur,[c.width*(i+0.5)/5,c.height*1.5]);}catch(e){}
      bar.inPoint=t;bar.outPoint=t+dur;
    }
    return 5;
  }
  if(cat==="Titles"||cat==="Logo Reveals"){
    if(cat==="Logo Reveals"){var ring=emAddShape(c,"ring","ATX_ring",c.width/2,cy-90,150,emHexRgb(colB));animIn(ring,0);}
    var tl=emAddText(c,title,"ATX_title",c.width/2,cy,size,emHexRgb(colA));animIn(tl,0.05);
    var sl=emAddText(c,sub,"ATX_subtitle",c.width/2,cy+size*0.85,size*0.36,emHexRgb(colB));animIn(sl,0.2);
    var line=emAddSolid(c,"ATX_line",colB,Math.min(c.width*0.5,title.length*size*0.4),6,c.width/2,cy+size*0.45);animIn(line,0.12);
    return 3;
  }
  if(cat==="Lower Thirds"||cat==="Social"){
    var y=c.height*0.82+(offsetY||0);
    var bg=emAddSolid(c,"ATX_lower_bg",colA,Math.min(c.width*0.72,760),118,c.width*0.36,y);animIn(bg,0);
    var tab=emAddSolid(c,"ATX_lower_tab",colB,16,118,c.width*0.36-Math.min(c.width*0.72,760)/2,y);animIn(tab,0.05);
    var n1=emAddText(c,title,"ATX_lower_name",c.width*0.38,y-18,46,emHexRgb("#FFFFFF"));animIn(n1,0.1);
    var n2=emAddText(c,sub,"ATX_lower_role",c.width*0.38,y+28,30,emHexRgb(colB));animIn(n2,0.18);
    return 4;
  }
  if(cat==="Infographics"){
    var vals=[0.45,0.8,0.62,0.95],n=0;
    vals.forEach(function(v,i){
      var h=c.height*0.42*v;
      var bar=emAddSolid(c,"ATX_chart_"+i,i%2?colB:colA,90,h,c.width*(0.28+i*0.15),c.height*0.78-h/2);
      try{var sc=emProp(bar,"scale");sc.setValueAtTime(t,[100,8]);sc.setValueAtTime(t+dur*0.7,[100,100]);}catch(e){}
      bar.inPoint=t;bar.outPoint=t+dur;n++;
      var lab=emAddText(c,Math.round(v*100)+"%","ATX_chart_lab_"+i,c.width*(0.28+i*0.15),c.height*0.78-h-34,34,emHexRgb("#FFFFFF"));
      lab.inPoint=t;lab.outPoint=t+dur;n++;
    });
    var ct=emAddText(c,title,"ATX_chart_title",c.width/2,c.height*0.16,size*0.6,emHexRgb(colA));animIn(ct,0);
    return n+1;
  }
  // Backgrounds
  var bg2=emAddSolid(c,"ATX_bg",colA,c.width,c.height,c.width/2,c.height/2);
  try{bg2.opacity.setValue(88);}catch(e){} bg2.inPoint=t;bg2.outPoint=t+dur;
  var rnd=emRand(42),made=1;
  for(var k=0;k<14;k++){
    var sh=emAddShape(c,k%3?"circle":"roundedSquare","ATX_bg_shape_"+k,rnd()*c.width,rnd()*c.height,40+rnd()*130,emHexRgb(k%2?colB:"#FFFFFF"));
    try{sh.opacity.setValue(16+rnd()*22);
      var pp=emProp(sh,"position"),p0=emPos(sh);
      pp.setValueAtTime(t,p0);pp.setValueAtTime(t+dur,[p0[0]+(rnd()-0.5)*160,p0[1]-60-rnd()*80]);}catch(e){}
    sh.inPoint=t;sh.outPoint=t+dur;made++;
  }
  return made;
}
var atxInsert=withUndo("ATOMX Insert",function(){
  var c=emComp(),cat=atxCat(),n=atxInsertCat(c,cat,0);
  atxRemember(cat);
  emStatus("Inserted "+cat+" template ("+n+" layers, ATX_ prefix) at playhead. Edit text/colours freely.");
});
var atxPack=withUndo("ATOMX Pack",function(){
  var c=emComp(),cats=["Titles","Lower Thirds","Infographics","Backgrounds"],total=0;
  cats.forEach(function(cat){total+=atxInsertCat(c,cat,0);});
  emStatus("Inserted starter pack: "+cats.join(", ")+" ("+total+" layers). Trim/offset as needed.");
});
var atxClear=withUndo("ATOMX Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("ATX_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" ATX_ layer(s).");
});
var atxAudit=withUndo("ATOMX Audit",function(){
  var c=emComp(),n=emAll(c).filter(function(l){return l.name.indexOf("ATX_")===0;}).length;
  emStatus(n+" ATX_ layers in comp.");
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
(function(){ var __orig=atxAudit; atxAudit=function(){ __orig(); __vdAct("layer","ATOMX Audit ATOMX Layers"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","ATOMX Comp Info"); }; })();
