// MonkeyBars - independent AUREA panel implementation. Not affiliated with Ebberts+Zucker.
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

var GM_PRESETS=[{"mbStyle": 0, "mbBarCol": "#101828", "mbAccent": "#FFCC00", "mbWidth": 52, "mbY": 84, "mbDur": 4, "mbAnim": 0, "mbBatchGap": 5}, {"mbStyle": 1, "mbBarCol": "#E74C3C", "mbAccent": "#3CE8C3", "mbWidth": 77, "mbY": 50, "mbDur": 4.8, "mbAnim": 3, "mbBatchGap": 11.0}, {"mbStyle": 2, "mbBarCol": "#3CE8C3", "mbAccent": "#FF6B9D", "mbWidth": 44, "mbY": 65, "mbDur": 8.6, "mbAnim": 0, "mbBatchGap": 16.0}, {"mbStyle": 3, "mbBarCol": "#FF6B9D", "mbAccent": "#FFFFFF", "mbWidth": 63, "mbY": 80, "mbDur": 12.3, "mbAnim": 1, "mbBatchGap": 7.5}, {"mbStyle": 4, "mbBarCol": "#FFFFFF", "mbAccent": "#101828", "mbWidth": 83, "mbY": 54, "mbDur": 5.8, "mbAnim": 2, "mbBatchGap": 12.5}, {"mbStyle": 5, "mbBarCol": "#101828", "mbAccent": "#7FE0FF", "mbWidth": 49, "mbY": 69, "mbDur": 9.6, "mbAnim": 3, "mbBatchGap": 4.0}, {"mbStyle": 0, "mbBarCol": "#7FE0FF", "mbAccent": "#F39C12", "mbWidth": 69, "mbY": 84, "mbDur": 3.1, "mbAnim": 0, "mbBatchGap": 9.0}, {"mbStyle": 1, "mbBarCol": "#F39C12", "mbAccent": "#9B59B6", "mbWidth": 35, "mbY": 58, "mbDur": 6.8, "mbAnim": 1, "mbBatchGap": 14.0}, {"mbStyle": 2, "mbBarCol": "#9B59B6", "mbAccent": "#27AE60", "mbWidth": 54, "mbY": 73, "mbDur": 10.6, "mbAnim": 2, "mbBatchGap": 5.5}, {"mbStyle": 3, "mbBarCol": "#27AE60", "mbAccent": "#ECF0F1", "mbWidth": 74, "mbY": 88, "mbDur": 4.1, "mbAnim": 3, "mbBatchGap": 10.0}, {"mbStyle": 4, "mbBarCol": "#ECF0F1", "mbAccent": "#FF4422", "mbWidth": 40, "mbY": 63, "mbDur": 7.9, "mbAnim": 0, "mbBatchGap": 15.0}, {"mbStyle": 5, "mbBarCol": "#FF4422", "mbAccent": "#3355FF", "mbWidth": 60, "mbY": 78, "mbDur": 11.6, "mbAnim": 1, "mbBatchGap": 6.5}, {"mbStyle": 0, "mbBarCol": "#3355FF", "mbAccent": "#FFCC00", "mbWidth": 79, "mbY": 52, "mbDur": 5.1, "mbAnim": 2, "mbBatchGap": 11.5}, {"mbStyle": 1, "mbBarCol": "#FFCC00", "mbAccent": "#2E6BE6", "mbWidth": 45, "mbY": 67, "mbDur": 8.9, "mbAnim": 3, "mbBatchGap": 16.5}];
var GM_PRESET_NAMES=["Default", "Clean Bar", "Accent Tab", "Split Bars", "Outline", "Gradient Feel", "Social Handle", "Wide Bar", "Narrow Bar", "Slide In", "Wipe Bars", "Pop In", "Batch Sequence", "News Style"];
var gmApplyPreset=withUndo("MonkeyBars Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("MonkeyBars Save",function(){var s={};s["mbStyle"]=emG("mbStyle",null);s["mbBarCol"]=emG("mbBarCol",null);s["mbAccent"]=emG("mbAccent",null);s["mbWidth"]=emG("mbWidth",null);s["mbY"]=emG("mbY",null);s["mbDur"]=emG("mbDur",null);s["mbAnim"]=emG("mbAnim",null);s["mbBatchGap"]=emG("mbBatchGap",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("MonkeyBars Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function mbBuildOne(c,name,role,t0,idx){
  var dur=emN("mbDur",4),style=Math.floor(emN("mbStyle",0)),anim=Math.floor(emN("mbAnim",0));
  var w=c.width*emN("mbWidth",52)/100,y=c.height*emN("mbY",84)/100,x=c.width*0.06+w/2;
  var parts=[];
  var bar=emAddSolid(c,"MB_bar_"+idx,emG("mbBarCol","#101828"),w,style===2?64:104,x,y);
  parts.push(bar);
  if(style===1||style===5){
    var tab=emAddSolid(c,"MB_tab_"+idx,emG("mbAccent","#FFCC00"),18,104,x-w/2+9,y);parts.push(tab);
  }
  if(style===2){
    var bar2=emAddSolid(c,"MB_bar2_"+idx,emG("mbAccent","#FFCC00"),w*0.62,44,x-w*0.19,y+56);parts.push(bar2);
  }
  if(style===3){
    try{bar.opacity.setValue(42);}catch(e){}
    var edge=emAddSolid(c,"MB_edge_"+idx,emG("mbAccent","#FFCC00"),w,4,x,y-52);parts.push(edge);
  }
  if(style===4){
    var sheen=emAddSolid(c,"MB_sheen_"+idx,"#FFFFFF",w,26,x,y-38);
    try{sheen.opacity.setValue(16);}catch(e){}parts.push(sheen);
  }
  var nameL=emAddText(c,name,"MB_name_"+idx,x-w/2+44+name.length*13,y-16,48,emHexRgb("#FFFFFF"));
  var roleL=emAddText(c,role,"MB_role_"+idx,x-w/2+44+role.length*9,y+28,32,emHexRgb(emG("mbAccent","#FFCC00")));
  parts.push(nameL);parts.push(roleL);
  parts.forEach(function(l,i){
    l.inPoint=t0;l.outPoint=t0+dur+0.7;
    var p=emPos(l);
    try{var pp=emProp(l,"position"),op=emProp(l,"opacity"),sc=emProp(l,"scale");
      var delay=i*0.09;
      if(anim===0){
        pp.setValueAtTime(t0+delay,[p[0]-w*0.75,p[1]]);
        pp.setValueAtTime(t0+delay+0.55,p);
        pp.setValueAtTime(t0+dur,[p[0]-w*0.75,p[1]]);
        op.setValueAtTime(t0+delay,0);op.setValueAtTime(t0+delay+0.3,100);
        op.setValueAtTime(t0+dur-0.2,100);op.setValueAtTime(t0+dur+0.4,0);
      }else if(anim===1){
        sc.setValueAtTime(t0+delay,[4,100]);sc.setValueAtTime(t0+delay+0.55,[100,100]);
        sc.setValueAtTime(t0+dur,[4,100]);
      }else if(anim===2){
        sc.setValueAtTime(t0+delay,[50,50]);sc.setValueAtTime(t0+delay+0.35,[108,108]);sc.setValueAtTime(t0+delay+0.55,[100,100]);
        op.setValueAtTime(t0+delay,0);op.setValueAtTime(t0+delay+0.25,100);
      }else{
        pp.setValueAtTime(t0+delay,[p[0],p[1]+56]);pp.setValueAtTime(t0+delay+0.5,p);
        op.setValueAtTime(t0+delay,0);op.setValueAtTime(t0+delay+0.5,100);
      }
    }catch(e){}
  });
  return parts.length;
}
var mbBuild=withUndo("MonkeyBars Build",function(){
  var c=emComp();
  var n=mbBuildOne(c,emG("mbName","Name"),emG("mbRole","Role"),c.time||0,1);
  emStatus("Built lower third for "+emG("mbName","Name")+" ("+n+" layers, hold "+emN("mbDur",4)+"s).");
});
var mbAnimate=withUndo("MonkeyBars Animate",function(){
  var c=emComp(),layers=emAll(c).filter(function(l){return l.name.indexOf("MB_")===0;});
  if(!layers.length)throw new Error("Build a lower third first.");
  var t=c.time||0;
  layers.forEach(function(l,i){
    var p=emPos(l);
    try{var pp=emProp(l,"position"),op=emProp(l,"opacity");
      pp.setValueAtTime(t+i*0.07,[p[0]-420,p[1]]);
      pp.setValueAtTime(t+i*0.07+0.55,p);
      op.setValueAtTime(t+i*0.07,0);op.setValueAtTime(t+i*0.07+0.3,100);}catch(e){}
  });
  emStatus("Re-animated "+layers.length+" bar layers from playhead.");
});
var mbBatchBuild=withUndo("MonkeyBars Batch",function(){
  var c=emComp(),lines=emLines(emG("mbBatch",""));
  if(!lines.length)throw new Error("Add batch lines like: Name | Role");
  var t=c.time||0,gap=emN("mbBatchGap",5);
  lines.forEach(function(line,i){
    var p=line.split("|");
    mbBuildOne(c,(p[0]||"Name").trim(),(p[1]||"").trim(),t+i*gap,i+1);
  });
  emStatus("Built "+lines.length+" lower thirds sequenced every "+gap+"s.");
});
var mbClear=withUndo("MonkeyBars Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("MB_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" MB_ layer(s).");
});
var mbAudit=withUndo("MonkeyBars Audit",function(){
  var c=emComp(),names=emAll(c).filter(function(l){return l.name.indexOf("MB_name_")===0;});
  emStatus(names.length+" lower third(s): "+names.map(function(l){return emTextOf(l);}).join(", "));
});

