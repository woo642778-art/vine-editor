// ProAnimator - independent AUREA panel implementation. Not affiliated with Zaxwerks.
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

var GM_PRESETS=[{"paSize": 110, "paCol": "#FFFFFF", "paAccent": "#FF6B35", "paStyle": 0, "paDur": 2.4, "paStagger": 4, "paEnergy": 100}, {"paSize": 120, "paCol": "#E74C3C", "paAccent": "#3CE8C3", "paStyle": 4, "paDur": 2.1, "paStagger": 9, "paEnergy": 105}, {"paSize": 182, "paCol": "#3CE8C3", "paAccent": "#FF6B9D", "paStyle": 5, "paDur": 4.6, "paStagger": 17, "paEnergy": 170}, {"paSize": 76, "paCol": "#FF6B9D", "paAccent": "#FFFFFF", "paStyle": 6, "paDur": 7.1, "paStagger": 24, "paEnergy": 55}, {"paSize": 138, "paCol": "#FFFFFF", "paAccent": "#101828", "paStyle": 0, "paDur": 2.8, "paStagger": 11, "paEnergy": 120}, {"paSize": 198, "paCol": "#101828", "paAccent": "#7FE0FF", "paStyle": 1, "paDur": 5.3, "paStagger": 19, "paEnergy": 185}, {"paSize": 92, "paCol": "#7FE0FF", "paAccent": "#F39C12", "paStyle": 2, "paDur": 7.8, "paStagger": 5, "paEnergy": 75}, {"paSize": 154, "paCol": "#F39C12", "paAccent": "#9B59B6", "paStyle": 3, "paDur": 3.5, "paStagger": 13, "paEnergy": 140}, {"paSize": 214, "paCol": "#9B59B6", "paAccent": "#27AE60", "paStyle": 4, "paDur": 5.9, "paStagger": 21, "paEnergy": 205}, {"paSize": 108, "paCol": "#27AE60", "paAccent": "#ECF0F1", "paStyle": 5, "paDur": 8.4, "paStagger": 7, "paEnergy": 90}, {"paSize": 170, "paCol": "#ECF0F1", "paAccent": "#FF4422", "paStyle": 6, "paDur": 4.1, "paStagger": 15, "paEnergy": 155}, {"paSize": 64, "paCol": "#FF4422", "paAccent": "#3355FF", "paStyle": 0, "paDur": 6.6, "paStagger": 23, "paEnergy": 45}, {"paSize": 126, "paCol": "#3355FF", "paAccent": "#FFCC00", "paStyle": 1, "paDur": 2.3, "paStagger": 10, "paEnergy": 110}, {"paSize": 186, "paCol": "#FFCC00", "paAccent": "#2E6BE6", "paStyle": 2, "paDur": 4.8, "paStagger": 17, "paEnergy": 175}];
var GM_PRESET_NAMES=["Default", "Cascade Drop", "Orbit In", "Explode Assemble", "Wave Title", "Type On", "Spin Letters", "Slide Stack", "High Energy", "Calm Title", "Big Wordmark", "Accent Letters", "Fast Stagger", "Slow Cinematic"];
var gmApplyPreset=withUndo("ProAnimator Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("ProAnimator Save",function(){var s={};s["paSize"]=emG("paSize",null);s["paCol"]=emG("paCol",null);s["paAccent"]=emG("paAccent",null);s["paStyle"]=emG("paStyle",null);s["paDur"]=emG("paDur",null);s["paStagger"]=emG("paStagger",null);s["paEnergy"]=emG("paEnergy",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("ProAnimator Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function paLetters(c){return emAll(c).filter(function(l){return l.name.indexOf("PA_letter_")===0;});}
var paBuild=withUndo("ProAnimator Build",function(){
  var c=emComp(),text=String(emG("paText","PRO ANIMATOR")||"TITLE"),size=emN("paSize",110);
  var chars=text.split(""),totalW=chars.length*size*0.62,x0=c.width/2-totalW/2+size*0.31;
  var rig=emAddNull(c,"PA_rig",c.width/2,c.height/2);
  chars.forEach(function(ch,i){
    if(ch===" ")return;
    var l=emAddText(c,ch,"PA_letter_"+emPad(i,2),x0+i*size*0.62,c.height/2,size,
      emHexRgb(i%4===3?emG("paAccent","#FF6B35"):emG("paCol","#FFFFFF")));
    try{l.parent=rig;}catch(e){}
  });
  emStatus("Built "+paLetters(c).length+" letter layers for '"+text+"'. Choose a style and Apply Animation.");
});
function paAnimate(out){
  var c=emComp(),letters=paLetters(c);
  if(!letters.length)throw new Error("Build letter layers first.");
  var style=Math.floor(emN("paStyle",0)),dur=emN("paDur",2.4),energy=emN("paEnergy",100)/100;
  var stag=emN("paStagger",4)/(c.frameRate||30),t0=c.time||0;
  letters.forEach(function(l,i){
    var p=emPos(l),t=t0+i*stag;
    var pp=emProp(l,"position"),sc=emProp(l,"scale"),rr=emProp(l,"rotation"),oo=emProp(l,"opacity");
    try{
      if(out){
        pp.setValueAtTime(t,p);pp.setValueAtTime(t+dur,[p[0],p[1]-c.height*0.45*energy]);
        oo.setValueAtTime(t,100);oo.setValueAtTime(t+dur,0);
        rr.setValueAtTime(t,0);rr.setValueAtTime(t+dur,120*energy);
      }else if(style===0){
        pp.setValueAtTime(t,[p[0],p[1]-c.height*0.5]);pp.setValueAtTime(t+dur*0.7,[p[0],p[1]+24*energy]);pp.setValueAtTime(t+dur,p);
        oo.setValueAtTime(t,0);oo.setValueAtTime(t+dur*0.4,100);
      }else if(style===1){
        var a=i/Math.max(letters.length,1)*Math.PI*2;
        pp.setValueAtTime(t,[c.width/2+Math.cos(a)*420*energy,c.height/2+Math.sin(a)*260*energy]);
        pp.setValueAtTime(t+dur,p);
        rr.setValueAtTime(t,180);rr.setValueAtTime(t+dur,0);
      }else if(style===2){
        var rnd=emRand(i*13+5);
        pp.setValueAtTime(t,[p[0]+(rnd()-0.5)*900*energy,p[1]+(rnd()-0.5)*620*energy]);
        pp.setValueAtTime(t+dur,p);
        rr.setValueAtTime(t,(rnd()-0.5)*260);rr.setValueAtTime(t+dur,0);
        sc.setValueAtTime(t,[30,30]);sc.setValueAtTime(t+dur,[100,100]);
      }else if(style===3){
        pp.setValueAtTime(t,[p[0],p[1]+Math.sin(i*0.9)*90*energy]);
        pp.setValueAtTime(t+dur*0.55,[p[0],p[1]-Math.sin(i*0.9)*46*energy]);
        pp.setValueAtTime(t+dur,p);
        oo.setValueAtTime(t,0);oo.setValueAtTime(t+dur*0.5,100);
      }else if(style===4){
        oo.setValueAtTime(t,0);oo.setValueAtTime(t+0.05,100);
        sc.setValueAtTime(t,[130,130]);sc.setValueAtTime(t+0.22,[100,100]);
      }else if(style===5){
        rr.setValueAtTime(t,-360*energy);rr.setValueAtTime(t+dur,0);
        sc.setValueAtTime(t,[0,0]);sc.setValueAtTime(t+dur*0.75,[112,112]);sc.setValueAtTime(t+dur,[100,100]);
      }else{
        pp.setValueAtTime(t,[p[0]-c.width*0.55,p[1]]);pp.setValueAtTime(t+dur,p);
        oo.setValueAtTime(t,0);oo.setValueAtTime(t+dur*0.6,100);
      }
    }catch(e){}
  });
  emStatus((out?"Animate-out":"Animation")+" applied to "+letters.length+" letters (style "+style+", "+dur+"s).");
}
var paApply=withUndo("ProAnimator Apply",function(){paAnimate(false);});
var paOut=withUndo("ProAnimator Out",function(){paAnimate(true);});
var paClear=withUndo("ProAnimator Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("PA_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" PA_ layer(s).");
});
var paAudit=withUndo("ProAnimator Audit",function(){
  var c=emComp();
  emStatus(paLetters(c).length+" ProAnimator letter layers.");
});

