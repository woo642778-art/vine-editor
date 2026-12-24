// MonkeyWipes - independent AUREA panel implementation. Not affiliated with Ebberts+Zucker.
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

var GM_PRESETS=[{"wipeStyle": 0, "wipeColA": "#101828", "wipeColB": "#FFCC00", "wipeDur": 1.2, "wipeDir": 0, "wipeCount": 9}, {"wipeStyle": 1, "wipeColA": "#E74C3C", "wipeColB": "#3CE8C3", "wipeDur": 4.7, "wipeDir": 0, "wipeCount": 14}, {"wipeStyle": 2, "wipeColA": "#3CE8C3", "wipeColB": "#FF6B9D", "wipeDur": 2.1, "wipeDir": 1, "wipeCount": 24}, {"wipeStyle": 3, "wipeColA": "#FF6B9D", "wipeColB": "#FFFFFF", "wipeDur": 3.6, "wipeDir": 2, "wipeCount": 33}, {"wipeStyle": 4, "wipeColA": "#FFFFFF", "wipeColB": "#101828", "wipeDur": 5.1, "wipeDir": 3, "wipeCount": 17}, {"wipeStyle": 5, "wipeColA": "#101828", "wipeColB": "#7FE0FF", "wipeDur": 2.5, "wipeDir": 4, "wipeCount": 26}, {"wipeStyle": 6, "wipeColA": "#7FE0FF", "wipeColB": "#F39C12", "wipeDur": 4.0, "wipeDir": 0, "wipeCount": 10}, {"wipeStyle": 0, "wipeColA": "#F39C12", "wipeColB": "#9B59B6", "wipeDur": 1.4, "wipeDir": 1, "wipeCount": 19}, {"wipeStyle": 1, "wipeColA": "#9B59B6", "wipeColB": "#27AE60", "wipeDur": 2.9, "wipeDir": 2, "wipeCount": 29}, {"wipeStyle": 2, "wipeColA": "#27AE60", "wipeColB": "#ECF0F1", "wipeDur": 4.4, "wipeDir": 3, "wipeCount": 12}, {"wipeStyle": 3, "wipeColA": "#ECF0F1", "wipeColB": "#FF4422", "wipeDur": 1.8, "wipeDir": 4, "wipeCount": 22}, {"wipeStyle": 4, "wipeColA": "#FF4422", "wipeColB": "#3355FF", "wipeDur": 3.3, "wipeDir": 0, "wipeCount": 31}, {"wipeStyle": 5, "wipeColA": "#3355FF", "wipeColB": "#FFCC00", "wipeDur": 4.8, "wipeDir": 1, "wipeCount": 15}, {"wipeStyle": 6, "wipeColA": "#FFCC00", "wipeColB": "#2E6BE6", "wipeDur": 2.2, "wipeDir": 2, "wipeCount": 24}];
var GM_PRESET_NAMES=["Default", "Bars Wipe", "Circles Wipe", "Diagonal Wipe", "Block Grid", "Ring Expand", "Curtain", "Checker", "Logo Reveal", "Fast Cut", "Slow Sweep", "Reverse Direction", "Centre Out", "Bold Colours"];
var gmApplyPreset=withUndo("MonkeyWipes Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("MonkeyWipes Save",function(){var s={};s["wipeStyle"]=emG("wipeStyle",null);s["wipeColA"]=emG("wipeColA",null);s["wipeColB"]=emG("wipeColB",null);s["wipeDur"]=emG("wipeDur",null);s["wipeDir"]=emG("wipeDir",null);s["wipeCount"]=emG("wipeCount",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("MonkeyWipes Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function wipeLayers(c){return emAll(c).filter(function(l){return l.name.indexOf("WIPE_")===0;});}
function wipeBuildImpl(withLogo){
  var c=emComp(),style=Math.floor(emN("wipeStyle",0)),dir=Math.floor(emN("wipeDir",0));
  var dur=emN("wipeDur",1.2),count=Math.max(3,Math.floor(emN("wipeCount",9))),t=c.time||0;
  var colA=emG("wipeColA","#101828"),colB=emG("wipeColB","#FFCC00"),made=0;
  function sweep(l,i,total){
    var p=emPos(l),delay=(dir===1||dir===3)?(total-1-i)*dur*0.05:i*dur*0.05;
    if(dir===4)delay=Math.abs(i-total/2)*dur*0.07;
    l.inPoint=t;l.outPoint=t+dur+delay+0.4;
    try{var pp=emProp(l,"position"),sc=emProp(l,"scale"),op=emProp(l,"opacity");
      if(style===1||style===4){
        sc.setValueAtTime(t+delay,[0,0]);
        sc.setValueAtTime(t+delay+dur*0.55,[260,260]);
        sc.setValueAtTime(t+delay+dur,[0,0]);
      }else if(dir===0||dir===1){
        var sign=dir===0?1:-1;
        pp.setValueAtTime(t+delay,[p[0]-sign*c.width*0.62,p[1]]);
        pp.setValueAtTime(t+delay+dur*0.55,p);
        pp.setValueAtTime(t+delay+dur,[p[0]+sign*c.width*0.62,p[1]]);
      }else{
        var sign2=dir===2?1:-1;
        pp.setValueAtTime(t+delay,[p[0],p[1]-sign2*c.height*0.72]);
        pp.setValueAtTime(t+delay+dur*0.55,p);
        pp.setValueAtTime(t+delay+dur,[p[0],p[1]+sign2*c.height*0.72]);
      }
      op.setValueAtTime(t+delay,100);
    }catch(e){}
  }
  if(style===0||style===5){
    var n=style===5?2:count;
    for(var i=0;i<n;i++){
      var l=emAddSolid(c,"WIPE_bar_"+i,i%2?colB:colA,c.width/n+3,c.height,c.width*(i+0.5)/n,c.height/2);
      sweep(l,i,n);made++;
    }
  }else if(style===1||style===4){
    var cols=Math.ceil(Math.sqrt(count*1.7)),rows=Math.ceil(count/cols),idx=0;
    for(var r=0;r<rows;r++)for(var q=0;q<cols&&idx<count;q++,idx++){
      var sh=emAddShape(c,style===4?"ring":"circle","WIPE_circ_"+idx,
        c.width*(q+0.5)/cols,c.height*(r+0.5)/rows,150,emHexRgb(idx%2?colB:colA));
      sweep(sh,idx,count);made++;
    }
  }else if(style===2){
    for(var d2=0;d2<count;d2++){
      var dl=emAddSolid(c,"WIPE_diag_"+d2,d2%2?colB:colA,c.width*0.34,c.height*1.7,
        c.width*(d2+0.5)/count,c.height/2);
      try{emProp(dl,"rotation").setValue(24);}catch(e){}
      sweep(dl,d2,count);made++;
    }
  }else{
    var cols2=Math.ceil(Math.sqrt(count*1.7)),rows2=Math.ceil(count/cols2),idx2=0;
    for(var r2=0;r2<rows2;r2++)for(var q2=0;q2<cols2&&idx2<count;q2++,idx2++){
      if(style===6&&(r2+q2)%2===1){idx2++;continue;}
      var bl=emAddSolid(c,"WIPE_block_"+idx2,idx2%2?colB:colA,
        c.width/cols2+3,c.height/rows2+3,c.width*(q2+0.5)/cols2,c.height*(r2+0.5)/rows2);
      sweep(bl,idx2,count);made++;
    }
  }
  if(withLogo){
    var logo=emAddText(c,emG("wipeLogo","LOGO"),"WIPE_logo",c.width/2,c.height/2,120,emHexRgb("#FFFFFF"));
    logo.inPoint=t+dur*0.4;logo.outPoint=t+dur+2.2;
    try{var op2=emProp(logo,"opacity"),sc2=emProp(logo,"scale");
      op2.setValueAtTime(t+dur*0.4,0);op2.setValueAtTime(t+dur*0.75,100);
      sc2.setValueAtTime(t+dur*0.4,[70,70]);sc2.setValueAtTime(t+dur*0.85,[108,108]);sc2.setValueAtTime(t+dur,[100,100]);}catch(e){}
    made++;
  }
  emStatus("Built wipe transition ("+made+" WIPE_ layers, "+dur+"s). Place over the cut; shapes cover mid-transition.");
}
var wipeBuild=withUndo("MonkeyWipes Build",function(){wipeBuildImpl(false);});
var wipeLogoBuild=withUndo("MonkeyWipes Logo",function(){wipeBuildImpl(true);});
var wipeClear=withUndo("MonkeyWipes Clear",function(){
  var c=emComp(),n=0;
  wipeLayers(c).forEach(function(l){try{l.remove();n++;}catch(e){}});
  emStatus("Removed "+n+" WIPE_ layer(s).");
});
var wipeAudit=withUndo("MonkeyWipes Audit",function(){
  var c=emComp();
  emStatus(wipeLayers(c).length+" WIPE_ transition layers.");
});

