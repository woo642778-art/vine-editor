// MonkeyWords - independent AUREA panel implementation. Not affiliated with Ebberts+Zucker.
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

var GM_PRESETS=[{"mwStyle": 0, "mwSize": 72, "mwCol": "#FFFFFF", "mwAccent": "#FFCC00", "mwStagger": 6, "mwCallX": 72, "mwCallY": 34}, {"mwStyle": 1, "mwSize": 126, "mwCol": "#3CE8C3", "mwAccent": "#FF6B9D", "mwStagger": 7, "mwCallX": 31, "mwCallY": 42}, {"mwStyle": 2, "mwSize": 178, "mwCol": "#FF6B9D", "mwAccent": "#FFFFFF", "mwStagger": 17, "mwCallX": 55, "mwCallY": 67}, {"mwStyle": 3, "mwSize": 88, "mwCol": "#FFFFFF", "mwAccent": "#101828", "mwStagger": 28, "mwCallX": 80, "mwCallY": 24}, {"mwStyle": 4, "mwSize": 140, "mwCol": "#101828", "mwAccent": "#7FE0FF", "mwStagger": 10, "mwCallX": 37, "mwCallY": 49}, {"mwStyle": 0, "mwSize": 50, "mwCol": "#7FE0FF", "mwAccent": "#F39C12", "mwStagger": 20, "mwCallX": 62, "mwCallY": 74}, {"mwStyle": 1, "mwSize": 102, "mwCol": "#F39C12", "mwAccent": "#9B59B6", "mwStagger": 31, "mwCallX": 19, "mwCallY": 31}, {"mwStyle": 2, "mwSize": 154, "mwCol": "#9B59B6", "mwAccent": "#27AE60", "mwStagger": 13, "mwCallX": 44, "mwCallY": 55}, {"mwStyle": 3, "mwSize": 64, "mwCol": "#27AE60", "mwAccent": "#ECF0F1", "mwStagger": 23, "mwCallX": 69, "mwCallY": 80}, {"mwStyle": 4, "mwSize": 116, "mwCol": "#ECF0F1", "mwAccent": "#FF4422", "mwStagger": 33, "mwCallX": 26, "mwCallY": 37}, {"mwStyle": 0, "mwSize": 168, "mwCol": "#FF4422", "mwAccent": "#3355FF", "mwStagger": 16, "mwCallX": 51, "mwCallY": 62}, {"mwStyle": 1, "mwSize": 78, "mwCol": "#3355FF", "mwAccent": "#FFCC00", "mwStagger": 26, "mwCallX": 76, "mwCallY": 19}, {"mwStyle": 2, "mwSize": 130, "mwCol": "#FFCC00", "mwAccent": "#2E6BE6", "mwStagger": 8, "mwCallX": 33, "mwCallY": 44}, {"mwStyle": 3, "mwSize": 182, "mwCol": "#2E6BE6", "mwAccent": "#E74C3C", "mwStagger": 18, "mwCallX": 57, "mwCallY": 69}];
var GM_PRESET_NAMES=["Default", "Pop Words", "Slide Words", "Typewriter", "Highlight Sweep", "Stack Lines", "Big Headline", "Small Caption", "Fast Stagger", "Slow Reveal", "Callout Focus", "Accent Words", "Minimal", "Social Bold"];
var gmApplyPreset=withUndo("MonkeyWords Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("MonkeyWords Save",function(){var s={};s["mwStyle"]=emG("mwStyle",null);s["mwSize"]=emG("mwSize",null);s["mwCol"]=emG("mwCol",null);s["mwAccent"]=emG("mwAccent",null);s["mwStagger"]=emG("mwStagger",null);s["mwCallX"]=emG("mwCallX",null);s["mwCallY"]=emG("mwCallY",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("MonkeyWords Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function mwWords(c){return emAll(c).filter(function(l){return l.name.indexOf("MW_word_")===0;});}
var mwBuild=withUndo("MonkeyWords Build",function(){
  var c=emComp(),words=String(emG("mwText","")).split(String.fromCharCode(10)).join(" ").split(" ").filter(function(w){return w.length>0;});
  if(!words.length)throw new Error("Type some text first.");
  var size=emN("mwSize",72),style=Math.floor(emN("mwStyle",0));
  var stag=emN("mwStagger",6)/(c.frameRate||30),t0=c.time||0;
  var perLine=style===4?1:4,lines=Math.ceil(words.length/perLine);
  words.forEach(function(w,i){
    var line=Math.floor(i/perLine),col=i%perLine;
    var inLine=Math.min(perLine,words.length-line*perLine);
    var x=c.width/2+(col-(inLine-1)/2)*size*2.05;
    var y=c.height/2+(line-(lines-1)/2)*size*1.35;
    var l=emAddText(c,w,"MW_word_"+emPad(i,2),x,y,size,emHexRgb(i%4===3?emG("mwAccent","#FFCC00"):emG("mwCol","#FFFFFF")));
    var t=t0+i*stag;
    try{var op=emProp(l,"opacity"),sc=emProp(l,"scale"),pp=emProp(l,"position");
      op.setValueAtTime(t,0);op.setValueAtTime(t+0.14,100);
      if(style===0){sc.setValueAtTime(t,[40,40]);sc.setValueAtTime(t+0.24,[114,114]);sc.setValueAtTime(t+0.4,[100,100]);}
      else if(style===1){pp.setValueAtTime(t,[x-260,y]);pp.setValueAtTime(t+0.45,[x,y]);}
      else if(style===2){sc.setValueAtTime(t,[130,130]);sc.setValueAtTime(t+0.16,[100,100]);}
      else if(style===3){
        var bar=emAddSolid(c,"MW_highlight_"+i,emG("mwAccent","#FFCC00"),w.length*size*0.58,size*1.06,x,y);
        try{bar.opacity.setValue(38);}catch(e){}
        bar.inPoint=t;bar.outPoint=t+2.6;
      }else{pp.setValueAtTime(t,[x,y+70]);pp.setValueAtTime(t+0.4,[x,y]);}
    }catch(e){}
    l.inPoint=t0;l.outPoint=t0+words.length*stag+3;
  });
  emStatus("Built "+words.length+" animated words. Add callouts to point at details.");
});
function mwCalloutAt(c,label,x,y,idx){
  var t=c.time||0;
  var dot=emAddShape(c,"circle","MW_call_dot_"+idx,x,y,26,emHexRgb(emG("mwAccent","#FFCC00")));
  var lx=Math.min(c.width-220,x+240),ly=Math.max(90,y-130);
  var line=emAddSolid(c,"MW_call_line_"+idx,emG("mwAccent","#FFCC00"),Math.max(60,Math.abs(lx-x)),4,(x+lx)/2,(y+ly)/2);
  try{var rr=emProp(line,"rotation");rr.setValue(Math.atan2(ly-y,lx-x)*180/Math.PI);}catch(e){}
  var bg=emAddSolid(c,"MW_call_bg_"+idx,"#101828",Math.max(190,label.length*19+44),58,lx,ly);
  try{bg.opacity.setValue(88);}catch(e){}
  var tx=emAddText(c,label,"MW_call_label_"+idx,lx,ly,32,emHexRgb("#FFFFFF"));
  [dot,line,bg,tx].forEach(function(l){
    l.inPoint=t;l.outPoint=t+4;
    try{var op=emProp(l,"opacity");var target=l===bg?88:100;
      op.setValueAtTime(t,0);op.setValueAtTime(t+0.3,target);}catch(e){}
  });
}
var mwCalloutAdd=withUndo("MonkeyWords Callout",function(){
  var c=emComp();
  mwCalloutAt(c,emG("mwCallout","Look here"),c.width*emN("mwCallX",72)/100,c.height*emN("mwCallY",34)/100,1);
  emStatus("Callout added at "+emN("mwCallX",72)+"%, "+emN("mwCallY",34)+"%.");
});
var mwCalloutsAll=withUndo("MonkeyWords Callouts",function(){
  var c=emComp(),words=mwWords(c);
  if(!words.length)throw new Error("Build animated words first.");
  words.slice(0,8).forEach(function(l,i){
    var p=emPos(l);
    mwCalloutAt(c,emTextOf(l),p[0],p[1]-emN("mwSize",72)*0.7,i+1);
  });
  emStatus("Added callouts for "+Math.min(words.length,8)+" word(s).");
});
var mwClear=withUndo("MonkeyWords Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("MW_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" MW_ layer(s).");
});
var mwAudit=withUndo("MonkeyWords Audit",function(){
  var c=emComp();
  emStatus(mwWords(c).length+" animated word layers.");
});

