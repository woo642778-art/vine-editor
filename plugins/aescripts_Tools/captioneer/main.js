// Captioneer - independent AUREA panel implementation. Not affiliated with aescripts.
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

var GM_PRESETS=[{"capWpc": 4, "capDur": 1.6, "capStart": 0, "capSentence": true, "capStyle": 0, "capSize": 54, "capCol": "#FFFFFF", "capHi": "#FFCC00", "capBg": "#101828", "capBar": true, "capY": 84, "capPop": 35}, {"capWpc": 5, "capDur": 3.4, "capStart": 77.6, "capSentence": true, "capStyle": 5, "capSize": 60, "capCol": "#7FE0FF", "capHi": "#F39C12", "capBg": "#9B59B6", "capBar": true, "capY": 22, "capPop": 35}, {"capWpc": 8, "capDur": 4.8, "capStart": 23.9, "capSentence": true, "capStyle": 0, "capSize": 97, "capCol": "#F39C12", "capHi": "#9B59B6", "capBg": "#27AE60", "capBar": true, "capY": 46, "capPop": 70}, {"capWpc": 3, "capDur": 2.3, "capStart": 55.0, "capSentence": false, "capStyle": 1, "capSize": 134, "capCol": "#9B59B6", "capHi": "#27AE60", "capBg": "#ECF0F1", "capBar": false, "capY": 70, "capPop": 100}, {"capWpc": 6, "capDur": 3.7, "capStart": 86.0, "capSentence": true, "capStyle": 2, "capSize": 70, "capCol": "#27AE60", "capHi": "#ECF0F1", "capBg": "#FF4422", "capBar": true, "capY": 29, "capPop": 45}, {"capWpc": 9, "capDur": 1.2, "capStart": 32.3, "capSentence": true, "capStyle": 3, "capSize": 107, "capCol": "#ECF0F1", "capHi": "#FF4422", "capBg": "#3355FF", "capBar": true, "capY": 53, "capPop": 75}, {"capWpc": 4, "capDur": 2.7, "capStart": 63.4, "capSentence": false, "capStyle": 4, "capSize": 43, "capCol": "#FF4422", "capHi": "#3355FF", "capBg": "#FFCC00", "capBar": false, "capY": 77, "capPop": 20}, {"capWpc": 7, "capDur": 4.1, "capStart": 94.4, "capSentence": true, "capStyle": 5, "capSize": 80, "capCol": "#3355FF", "capHi": "#FFCC00", "capBg": "#2E6BE6", "capBar": true, "capY": 35, "capPop": 55}, {"capWpc": 10, "capDur": 1.6, "capStart": 40.7, "capSentence": true, "capStyle": 0, "capSize": 117, "capCol": "#FFCC00", "capHi": "#2E6BE6", "capBg": "#E74C3C", "capBar": true, "capY": 59, "capPop": 85}, {"capWpc": 5, "capDur": 3.1, "capStart": 71.8, "capSentence": false, "capStyle": 1, "capSize": 53, "capCol": "#2E6BE6", "capHi": "#E74C3C", "capBg": "#3CE8C3", "capBar": false, "capY": 83, "capPop": 30}, {"capWpc": 8, "capDur": 4.5, "capStart": 18.0, "capSentence": true, "capStyle": 2, "capSize": 90, "capCol": "#E74C3C", "capHi": "#3CE8C3", "capBg": "#FF6B9D", "capBar": true, "capY": 42, "capPop": 60}, {"capWpc": 3, "capDur": 2.0, "capStart": 49.1, "capSentence": true, "capStyle": 3, "capSize": 127, "capCol": "#3CE8C3", "capHi": "#FF6B9D", "capBg": "#FFFFFF", "capBar": true, "capY": 66, "capPop": 95}, {"capWpc": 6, "capDur": 3.5, "capStart": 80.2, "capSentence": false, "capStyle": 4, "capSize": 63, "capCol": "#FF6B9D", "capHi": "#FFFFFF", "capBg": "#101828", "capBar": false, "capY": 24, "capPop": 40}, {"capWpc": 9, "capDur": 4.9, "capStart": 26.4, "capSentence": true, "capStyle": 5, "capSize": 100, "capCol": "#FFFFFF", "capHi": "#101828", "capBg": "#7FE0FF", "capBar": true, "capY": 48, "capPop": 70}];
var GM_PRESET_NAMES=["Default", "Karaoke Yellow", "Big Pop", "Minimal White", "Bounce Social", "Typewriter Doc", "Slide Up News", "Small Subtitle", "Neon Highlight", "Bold Bar", "Clean No Bar", "Fast Shorts", "Slow Lecture", "Cinema Lower"];
var gmApplyPreset=withUndo("Captioneer Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Captioneer Save",function(){var s={};s["capWpc"]=emG("capWpc",null);s["capDur"]=emG("capDur",null);s["capStart"]=emG("capStart",null);s["capSentence"]=emG("capSentence",null);s["capStyle"]=emG("capStyle",null);s["capSize"]=emG("capSize",null);s["capCol"]=emG("capCol",null);s["capHi"]=emG("capHi",null);s["capBg"]=emG("capBg",null);s["capBar"]=emG("capBar",null);s["capY"]=emG("capY",null);s["capPop"]=emG("capPop",null);emSave("gmSettings.community.aescripts.captioneer",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Captioneer Load",function(){var raw=emStore("gmSettings.community.aescripts.captioneer",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function capChunks(text,wpc,sentence){
  var clean=String(text||"").split(String.fromCharCode(10)).join(" ");
  var words=clean.split(" ").filter(function(w){return w.length>0;});
  var out=[],cur=[];
  words.forEach(function(w){
    cur.push(w);
    var end=w.charAt(w.length-1);
    if(cur.length>=wpc||(sentence&&(end==="."||end==="!"||end==="?"))){out.push(cur.join(" "));cur=[];}
  });
  if(cur.length)out.push(cur.join(" "));
  return out;
}
function capParseSrt(text){
  var blocks=String(text||"").split((String.fromCharCode(10) + String.fromCharCode(10))),out=[];
  blocks.forEach(function(b){
    var lines=b.split(String.fromCharCode(10)).filter(function(s){return s.trim().length>0;});
    for(var i=0;i<lines.length;i++){
      if(lines[i].indexOf("-->")>=0){
        var parts=lines[i].split("-->");
        function pt(s){var p=s.trim().split(":");var sec=parseFloat(p[p.length-1].split(",").join("."))||0;
          var m=p.length>1?parseFloat(p[p.length-2])||0:0;var h=p.length>2?parseFloat(p[p.length-3])||0:0;return h*3600+m*60+sec;}
        out.push({t0:pt(parts[0]),t1:pt(parts[1]),text:lines.slice(i+1).join(" ")});
        break;
      }
    }
  });
  return out;
}
function capMake(c,text,t0,t1,idx){
  var style=Math.floor(emN("capStyle",0)),size=emN("capSize",54),y=c.height*emN("capY",84)/100;
  if(emG("capBar",true)){
    var bar=emAddSolid(c,"CAP_bar_"+idx,emG("capBg","#101828"),Math.min(c.width*0.86,Math.max(320,text.length*size*0.34)),size*1.55,c.width/2,y);
    bar.inPoint=t0;bar.outPoint=t1;try{bar.opacity.setValue(72);}catch(e){}
  }
  var l=emAddText(c,text,"CAP_"+emPad(idx,3),c.width/2,y,size,emHexRgb(emG("capCol","#FFFFFF")));
  l.inPoint=t0;l.outPoint=t1;
  var pop=emN("capPop",35)/100,sc=emProp(l,"scale"),op=emProp(l,"opacity"),pos=emProp(l,"position");
  try{
    if(style===0){sc.setValueAtTime(t0,[70,70]);sc.setValueAtTime(Math.min(t1,t0+0.18),[100+pop*40,100+pop*40]);sc.setValueAtTime(Math.min(t1,t0+0.34),[100,100]);}
    else if(style===2){op.setValueAtTime(t0,0);op.setValueAtTime(Math.min(t1,t0+0.25),100);}
    else if(style===3){pos.setValueAtTime(t0,[c.width/2,y+70]);pos.setValueAtTime(Math.min(t1,t0+0.3),[c.width/2,y]);op.setValueAtTime(t0,0);op.setValueAtTime(Math.min(t1,t0+0.3),100);}
    else if(style===4){sc.setValueAtTime(t0,[40,40]);sc.setValueAtTime(Math.min(t1,t0+0.22),[100+pop*70,100+pop*70]);sc.setValueAtTime(Math.min(t1,t0+0.4),[92,92]);sc.setValueAtTime(Math.min(t1,t0+0.55),[100,100]);}
    else{op.setValueAtTime(t0,0);op.setValueAtTime(Math.min(t1,t0+0.12),100);}
  }catch(e){}
  if(style===1){
    var words=text.split(" "),step=(t1-t0)/Math.max(words.length,1);
    words.forEach(function(w,wi){
      var hl=emAddText(c,w,"CAP_hi_"+idx+"_"+wi,c.width/2+(wi-(words.length-1)/2)*size*0.62,y-size*0.02,size,emHexRgb(emG("capHi","#FFCC00")));
      hl.inPoint=t0+wi*step;hl.outPoint=Math.min(t1,t0+(wi+1)*step);
    });
  }
  return l;
}
var capBuild=withUndo("Captioneer Build",function(){
  var c=emComp(),chunks=capChunks(emG("capText",""),Math.max(1,Math.floor(emN("capWpc",4))),emG("capSentence",true));
  if(!chunks.length)throw new Error("Paste a transcript first. AUREA has no speech recognition, so Captioneer builds from your text.");
  var t=emN("capStart",0),dur=emN("capDur",1.6);
  chunks.forEach(function(tx,i){capMake(c,tx,t+i*dur,t+(i+1)*dur,i+1);});
  emStatus("Built "+chunks.length+" animated captions from transcript ("+dur+"s each). Adjust timing by trimming CAP_ layers.");
});
var capBuildSrt=withUndo("Captioneer SRT",function(){
  var c=emComp(),items=capParseSrt(emG("capText",""));
  if(!items.length)throw new Error("No SRT cues found. Paste SRT with 00:00:01,000 --> 00:00:03,000 timing lines.");
  items.forEach(function(it,i){capMake(c,it.text,it.t0,Math.max(it.t1,it.t0+0.2),i+1);});
  emStatus("Built "+items.length+" captions from SRT timings.");
});
var capRestyle=withUndo("Captioneer Restyle",function(){
  var c=emComp(),sel=emSel(c),targets=sel.length?sel:emAll(c).filter(function(l){return l.name.indexOf("CAP_")===0;});
  var n=0;targets.forEach(function(l){try{l.fontSize=emN("capSize",54);l.fillColor=emHexRgb(emG("capCol","#FFFFFF"));n++;}catch(e){}});
  emStatus("Restyled "+n+" caption layer(s).");
});
function capCues(c){
  return emAll(c).filter(function(l){return l.name.indexOf("CAP_")===0&&l.name.indexOf("CAP_bar")!==0&&l.name.indexOf("CAP_hi")!==0;})
    .sort(function(a,b){return a.inPoint-b.inPoint;});
}
var capExport=withUndo("Captioneer Export",function(){
  var c=emComp(),cues=capCues(c);if(!cues.length)throw new Error("Build captions first.");
  function tc(t){var h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=Math.floor(t)%60,ms=Math.round((t-Math.floor(t))*1000);
    return emPad(h,2)+":"+emPad(m,2)+":"+emPad(s,2)+","+emPad(ms,3);}
  var srt=cues.map(function(l,i){return (i+1)+String.fromCharCode(10)+tc(l.inPoint)+" --> "+tc(l.outPoint)+String.fromCharCode(10)+(emTextOf(l)||l.name);}).join((String.fromCharCode(10) + String.fromCharCode(10)));
  emCopy(srt);emSave("capSrt",srt);
  emStatus("Copied "+cues.length+"-cue SRT to clipboard.");
});
var capMarkers=withUndo("Captioneer Markers",function(){
  var c=emComp(),cues=capCues(c),n=0;
  cues.forEach(function(l){if(emMarker(c,l.inPoint,emTextOf(l).substring(0,40),"#FFCC00"))n++;});
  emStatus("Added "+n+" caption markers.");
});
var capClear=withUndo("Captioneer Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("CAP_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" caption layer(s).");
});
var capAudit=withUndo("Captioneer Audit",function(){
  var c=emComp(),cues=capCues(c),words=0;
  cues.forEach(function(l){words+=emTextOf(l).split(" ").length;});
  emStatus(cues.length+" captions, ~"+words+" words, span "+(cues.length?emTimecode(cues[cues.length-1].outPoint,c.frameRate||30):"0")+".");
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
(function(){ var __orig=capAudit; capAudit=function(){ __orig(); __vdAct("text","Captioneer Audit Captions"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("text","Captioneer Comp Info"); }; })();
