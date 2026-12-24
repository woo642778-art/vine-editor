// Subtitle Pro - independent AUREA panel implementation. Not affiliated with LetsMotion.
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

var GM_PRESETS=[{"subLang": 0, "subStyle": 0, "subSize": 44, "subCol": "#FFFFFF", "subBox": "#000000", "subBoxOp": 55, "subY": 90, "subMaxChars": 42, "subShift": 0}, {"subLang": 1, "subStyle": 2, "subSize": 96, "subCol": "#FF6B9D", "subBox": "#FFFFFF", "subBoxOp": 30, "subY": 44, "subMaxChars": 48, "subShift": 92}, {"subLang": 2, "subStyle": 3, "subSize": 41, "subCol": "#FFFFFF", "subBox": "#101828", "subBoxOp": 55, "subY": 68, "subMaxChars": 66, "subShift": -176}, {"subLang": 3, "subStyle": 4, "subSize": 73, "subCol": "#101828", "subBox": "#7FE0FF", "subBoxOp": 80, "subY": 26, "subMaxChars": 36, "subShift": -21}, {"subLang": 4, "subStyle": 5, "subSize": 105, "subCol": "#7FE0FF", "subBox": "#F39C12", "subBoxOp": 35, "subY": 50, "subMaxChars": 53, "subShift": 134}, {"subLang": 5, "subStyle": 0, "subSize": 49, "subCol": "#F39C12", "subBox": "#9B59B6", "subBoxOp": 65, "subY": 74, "subMaxChars": 23, "subShift": -134}, {"subLang": 6, "subStyle": 1, "subSize": 81, "subCol": "#9B59B6", "subBox": "#27AE60", "subBoxOp": 20, "subY": 33, "subMaxChars": 40, "subShift": 21}, {"subLang": 7, "subStyle": 2, "subSize": 114, "subCol": "#27AE60", "subBox": "#ECF0F1", "subBoxOp": 45, "subY": 57, "subMaxChars": 58, "subShift": 176}, {"subLang": 0, "subStyle": 3, "subSize": 58, "subCol": "#ECF0F1", "subBox": "#FF4422", "subBoxOp": 70, "subY": 81, "subMaxChars": 27, "subShift": -92}, {"subLang": 1, "subStyle": 4, "subSize": 90, "subCol": "#FF4422", "subBox": "#3355FF", "subBoxOp": 25, "subY": 39, "subMaxChars": 45, "subShift": 63}, {"subLang": 2, "subStyle": 5, "subSize": 35, "subCol": "#3355FF", "subBox": "#FFCC00", "subBoxOp": 50, "subY": 63, "subMaxChars": 63, "subShift": -206}, {"subLang": 3, "subStyle": 0, "subSize": 67, "subCol": "#FFCC00", "subBox": "#2E6BE6", "subBoxOp": 75, "subY": 22, "subMaxChars": 32, "subShift": -50}, {"subLang": 4, "subStyle": 1, "subSize": 99, "subCol": "#2E6BE6", "subBox": "#E74C3C", "subBoxOp": 30, "subY": 46, "subMaxChars": 50, "subShift": 105}, {"subLang": 5, "subStyle": 2, "subSize": 43, "subCol": "#E74C3C", "subBox": "#3CE8C3", "subBoxOp": 60, "subY": 70, "subMaxChars": 67, "subShift": -164}];
var GM_PRESET_NAMES=["Default", "Broadcast", "Netflix Clean", "YouTube Bold", "Cinema", "Karaoke", "Boxed", "Korean Drama", "Large Access", "Small Clean", "News Lower", "Social Square", "Documentary", "Kids Big"];
var gmApplyPreset=withUndo("Subtitle Pro Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("Subtitle Pro Save",function(){var s={};s["subLang"]=emG("subLang",null);s["subStyle"]=emG("subStyle",null);s["subSize"]=emG("subSize",null);s["subCol"]=emG("subCol",null);s["subBox"]=emG("subBox",null);s["subBoxOp"]=emG("subBoxOp",null);s["subY"]=emG("subY",null);s["subMaxChars"]=emG("subMaxChars",null);s["subShift"]=emG("subShift",null);emSave("gmSettings.community.letsmotion.subtitle-pro",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("Subtitle Pro Load",function(){var raw=emStore("gmSettings.community.letsmotion.subtitle-pro",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function subParse(text){
  var raw=String(text||"").split("WEBVTT").join("");
  var blocks=raw.split((String.fromCharCode(10) + String.fromCharCode(10))),out=[];
  blocks.forEach(function(b){
    var lines=b.split(String.fromCharCode(10)).filter(function(s){return s.trim().length>0;});
    for(var i=0;i<lines.length;i++){
      if(lines[i].indexOf("-->")>=0){
        var parts=lines[i].split("-->");
        function pt(s){var p=s.trim().split(" ")[0].split(":");var sec=parseFloat(p[p.length-1].split(",").join("."))||0;
          var m=p.length>1?parseFloat(p[p.length-2])||0:0;var h=p.length>2?parseFloat(p[p.length-3])||0:0;return h*3600+m*60+sec;}
        out.push({t0:pt(parts[0]),t1:pt(parts[1]),text:lines.slice(i+1).join(String.fromCharCode(10))});
        break;
      }
    }
  });
  return out;
}
function subWrap(text,maxChars){
  var words=String(text).split(String.fromCharCode(10)).join(" ").split(" ").filter(function(w){return w.length>0;});
  var lines=[],cur="";
  words.forEach(function(w){
    if(cur.length+w.length+1>maxChars&&cur.length){lines.push(cur);cur=w;}
    else cur=cur?cur+" "+w:w;
  });
  if(cur)lines.push(cur);
  return lines.join(String.fromCharCode(10));
}
function subMake(c,it,idx){
  var size=emN("subSize",44),y=c.height*emN("subY",90)/100;
  var text=subWrap(it.text,Math.max(8,Math.floor(emN("subMaxChars",42))));
  var style=Math.floor(emN("subStyle",0));
  if(style===5||emN("subBoxOp",55)>0){
    var longest=0;text.split(String.fromCharCode(10)).forEach(function(s){longest=Math.max(longest,s.length);});
    var box=emAddSolid(c,"SUB_box_"+idx,emG("subBox","#000000"),Math.min(c.width*0.92,longest*size*0.36+50),size*1.5*text.split(String.fromCharCode(10)).length,c.width/2,y);
    box.inPoint=it.t0;box.outPoint=it.t1;try{box.opacity.setValue(emN("subBoxOp",55));}catch(e){}
  }
  var l=emAddText(c,text,"SUB_"+emPad(idx,3),c.width/2,y,size,emHexRgb(emG("subCol","#FFFFFF")));
  l.inPoint=it.t0;l.outPoint=it.t1;
  try{var op=emProp(l,"opacity");op.setValueAtTime(it.t0,0);op.setValueAtTime(Math.min(it.t1,it.t0+0.12),100);}catch(e){}
  return l;
}
var subBuild=withUndo("Subtitle Pro Build",function(){
  var c=emComp(),items=subParse(emG("subText",""));
  if(!items.length)throw new Error("No cues found. Paste SRT or WebVTT with --> timing lines.");
  items.forEach(function(it,i){subMake(c,it,i+1);});
  emStatus("Built "+items.length+" subtitles ("+["English","Korean","Japanese","Spanish","German","French","Portuguese","Chinese"][Math.floor(emN("subLang",0))]+").");
});
var subValidate=withUndo("Subtitle Pro Validate",function(){
  var items=subParse(emG("subText","")),issues=[];
  items.forEach(function(it,i){
    if(it.t1<=it.t0)issues.push("cue "+(i+1)+" ends before it starts");
    if(it.text.length>84)issues.push("cue "+(i+1)+" is long ("+it.text.length+" chars)");
    if(i>0&&it.t0<items[i-1].t1)issues.push("cue "+(i+1)+" overlaps previous");
    var cps=it.text.length/Math.max(it.t1-it.t0,0.1);
    if(cps>22)issues.push("cue "+(i+1)+" reads fast ("+Math.round(cps)+" cps)");
  });
  emStatus(items.length+" cues. "+(issues.length?issues.slice(0,4).join("; "):"No timing/readability issues found."));
});
function subCues(c){return emAll(c).filter(function(l){return l.name.indexOf("SUB_")===0&&l.name.indexOf("SUB_box")!==0;}).sort(function(a,b){return a.inPoint-b.inPoint;});}
var subRestyle=withUndo("Subtitle Pro Restyle",function(){
  var c=emComp(),n=0;
  subCues(c).forEach(function(l){try{l.fontSize=emN("subSize",44);l.fillColor=emHexRgb(emG("subCol","#FFFFFF"));emSetPos(l,c.width/2,c.height*emN("subY",90)/100);n++;}catch(e){}});
  emStatus("Restyled "+n+" subtitles.");
});
var subGuides=withUndo("Subtitle Pro Guides",function(){
  var c=emComp();
  [[0.05,"left"],[0.95,"right"]].forEach(function(g){
    var s=emAddSolid(c,"SUB_guide_"+g[1],"#FFCC00",3,c.height,c.width*g[0],c.height/2);
    try{s.opacity.setValue(45);}catch(e){}
  });
  var b=emAddSolid(c,"SUB_guide_bottom","#FFCC00",c.width,3,c.width/2,c.height*0.95);
  try{b.opacity.setValue(45);}catch(e){}
  emStatus("Added 5% safe-area guides (SUB_guide_ layers).");
});
var subShiftApply=withUndo("Subtitle Pro Shift",function(){
  var c=emComp(),dt=emN("subShift",0)/(c.frameRate||30),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("SUB_")===0){emShift(l,dt);n++;}});
  emStatus("Shifted "+n+" subtitle layers by "+emN("subShift",0)+" frames.");
});
var subSplit=withUndo("Subtitle Pro Split",function(){
  var c=emComp(),cues=subCues(c),made=0;
  cues.forEach(function(l){
    var text=emTextOf(l);
    if(text.length>70){
      var words=text.split(" "),half=Math.ceil(words.length/2),mid=(l.inPoint+l.outPoint)/2;
      var a=words.slice(0,half).join(" "),b=words.slice(half).join(" ");
      emSetText(l,a);var oldOut=l.outPoint;l.outPoint=mid;
      subMake(c,{t0:mid,t1:oldOut,text:b},900+made);made++;
    }
  });
  emStatus(made?("Split "+made+" long cue(s) in two."):"No cues over 70 characters to split.");
});
var subTranslate=withUndo("Subtitle Pro Translate",function(){
  var c=emComp(),pairs=emLines(emG("subGlossary","")).map(function(s){var p=s.split("=");return [p[0].trim(),(p[1]||"").trim()];}).filter(function(p){return p[0]&&p[1];});
  if(!pairs.length)throw new Error("Add glossary lines like: hello=안녕 (machine translation is not available in AUREA).");
  var n=0;
  subCues(c).forEach(function(l){
    var text=emTextOf(l),orig=text;
    pairs.forEach(function(p){text=text.split(p[0]).join(p[1]);});
    if(text!==orig){emSetText(l,text);n++;}
  });
  emStatus("Glossary applied to "+n+" subtitle(s) using "+pairs.length+" term(s).");
});
function subTc(t,vtt){var h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=Math.floor(t)%60,ms=Math.round((t-Math.floor(t))*1000);
  return emPad(h,2)+":"+emPad(m,2)+":"+emPad(s,2)+(vtt?".":",")+emPad(ms,3);}
var subExportSrt=withUndo("Subtitle Pro SRT",function(){
  var c=emComp(),cues=subCues(c);if(!cues.length)throw new Error("Build subtitles first.");
  var out=cues.map(function(l,i){return (i+1)+String.fromCharCode(10)+subTc(l.inPoint,false)+" --> "+subTc(l.outPoint,false)+String.fromCharCode(10)+emTextOf(l);}).join((String.fromCharCode(10) + String.fromCharCode(10)));
  emCopy(out);emStatus("Copied "+cues.length+"-cue SRT to clipboard.");
});
var subExportVtt=withUndo("Subtitle Pro VTT",function(){
  var c=emComp(),cues=subCues(c);if(!cues.length)throw new Error("Build subtitles first.");
  var out=("WEBVTT" + String.fromCharCode(10) + String.fromCharCode(10))+cues.map(function(l){return subTc(l.inPoint,true)+" --> "+subTc(l.outPoint,true)+String.fromCharCode(10)+emTextOf(l);}).join((String.fromCharCode(10) + String.fromCharCode(10)));
  emCopy(out);emStatus("Copied "+cues.length+"-cue WebVTT to clipboard.");
});
var subClear=withUndo("Subtitle Pro Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("SUB_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" subtitle layer(s).");
});
var subAudit=withUndo("Subtitle Pro Audit",function(){
  var c=emComp(),cues=subCues(c),chars=0;
  cues.forEach(function(l){chars+=emTextOf(l).length;});
  emStatus(cues.length+" subtitles, "+chars+" characters total.");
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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("text","Subtitle Pro Comp Info"); }; })();
(function(){ var __orig=subAudit; subAudit=function(){ __orig(); __vdAct("text","Subtitle Pro Audit Subtitles"); }; })();
