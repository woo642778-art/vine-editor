// AutoCaption - independent AUREA panel implementation. Not affiliated with aescripts.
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

var GM_PRESETS=[{"acLang": 0, "acMaxChars": 38, "acWpm": 165, "acRemoveFillers": true, "acMaskProfanity": false, "acStyle": 0, "acSize": 56, "acCol": "#FFFFFF", "acHi": "#FFE600", "acY": 86, "acUpper": false}, {"acLang": 1, "acMaxChars": 52, "acWpm": 230, "acRemoveFillers": true, "acMaskProfanity": true, "acStyle": 1, "acSize": 77, "acCol": "#F39C12", "acHi": "#9B59B6", "acY": 77, "acUpper": true}, {"acLang": 2, "acMaxChars": 73, "acWpm": 110, "acRemoveFillers": true, "acMaskProfanity": false, "acStyle": 2, "acSize": 114, "acCol": "#9B59B6", "acHi": "#27AE60", "acY": 35, "acUpper": false}, {"acLang": 3, "acMaxChars": 37, "acWpm": 180, "acRemoveFillers": false, "acMaskProfanity": true, "acStyle": 3, "acSize": 50, "acCol": "#27AE60", "acHi": "#ECF0F1", "acY": 59, "acUpper": true}, {"acLang": 4, "acMaxChars": 58, "acWpm": 245, "acRemoveFillers": true, "acMaskProfanity": true, "acStyle": 4, "acSize": 87, "acCol": "#ECF0F1", "acHi": "#FF4422", "acY": 83, "acUpper": true}, {"acLang": 5, "acMaxChars": 22, "acWpm": 130, "acRemoveFillers": true, "acMaskProfanity": false, "acStyle": 0, "acSize": 124, "acCol": "#FF4422", "acHi": "#3355FF", "acY": 42, "acUpper": false}, {"acLang": 6, "acMaxChars": 43, "acWpm": 195, "acRemoveFillers": false, "acMaskProfanity": true, "acStyle": 1, "acSize": 60, "acCol": "#3355FF", "acHi": "#FFCC00", "acY": 66, "acUpper": true}, {"acLang": 7, "acMaxChars": 63, "acWpm": 265, "acRemoveFillers": true, "acMaskProfanity": true, "acStyle": 2, "acSize": 97, "acCol": "#FFCC00", "acHi": "#2E6BE6", "acY": 24, "acUpper": true}, {"acLang": 8, "acMaxChars": 28, "acWpm": 150, "acRemoveFillers": true, "acMaskProfanity": false, "acStyle": 3, "acSize": 134, "acCol": "#2E6BE6", "acHi": "#E74C3C", "acY": 48, "acUpper": false}, {"acLang": 9, "acMaxChars": 48, "acWpm": 215, "acRemoveFillers": false, "acMaskProfanity": true, "acStyle": 4, "acSize": 70, "acCol": "#E74C3C", "acHi": "#3CE8C3", "acY": 72, "acUpper": true}, {"acLang": 0, "acMaxChars": 69, "acWpm": 100, "acRemoveFillers": true, "acMaskProfanity": true, "acStyle": 0, "acSize": 107, "acCol": "#3CE8C3", "acHi": "#FF6B9D", "acY": 31, "acUpper": true}, {"acLang": 1, "acMaxChars": 33, "acWpm": 165, "acRemoveFillers": true, "acMaskProfanity": false, "acStyle": 1, "acSize": 43, "acCol": "#FF6B9D", "acHi": "#FFFFFF", "acY": 55, "acUpper": false}, {"acLang": 2, "acMaxChars": 54, "acWpm": 235, "acRemoveFillers": false, "acMaskProfanity": true, "acStyle": 2, "acSize": 80, "acCol": "#FFFFFF", "acHi": "#101828", "acY": 79, "acUpper": true}, {"acLang": 3, "acMaxChars": 75, "acWpm": 115, "acRemoveFillers": true, "acMaskProfanity": true, "acStyle": 3, "acSize": 117, "acCol": "#101828", "acHi": "#7FE0FF", "acY": 37, "acUpper": true}];
var GM_PRESET_NAMES=["Default", "Word Highlight", "Karaoke Sweep", "Pop Words", "Clean Lines", "Bold Social", "All Caps Shorts", "Korean Clean", "Large Access", "Fast Social", "Slow Lecture", "Yellow Highlight", "Minimal", "Documentary"];
var gmApplyPreset=withUndo("AutoCaption Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("AutoCaption Save",function(){var s={};s["acLang"]=emG("acLang",null);s["acMaxChars"]=emG("acMaxChars",null);s["acWpm"]=emG("acWpm",null);s["acRemoveFillers"]=emG("acRemoveFillers",null);s["acMaskProfanity"]=emG("acMaskProfanity",null);s["acStyle"]=emG("acStyle",null);s["acSize"]=emG("acSize",null);s["acCol"]=emG("acCol",null);s["acHi"]=emG("acHi",null);s["acY"]=emG("acY",null);s["acUpper"]=emG("acUpper",null);emSave("gmSettings.community.aescripts.autocaption",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("AutoCaption Load",function(){var raw=emStore("gmSettings.community.aescripts.autocaption",null) || emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function acClean(text){
  var t=String(text||"");
  if(emG("acRemoveFillers",true)){
    [" um,"," uh,"," um "," uh "," er,"," like, "].forEach(function(f){
      t=t.split(f).join(" ");t=t.split(f.toUpperCase()).join(" ");
    });
  }
  if(emG("acMaskProfanity",false)){
    ["damn","hell","shit","fuck"].forEach(function(w){
      t=t.split(w).join(w.charAt(0)+"***");
    });
  }
  if(emG("acUpper",false))t=t.toUpperCase();
  return t;
}
function acChunks(text,maxChars){
  var words=String(text).split(String.fromCharCode(10)).join(" ").split(" ").filter(function(w){return w.length>0;});
  var out=[],cur="";
  words.forEach(function(w){
    if(cur.length+w.length+1>maxChars&&cur.length){out.push(cur);cur=w;}
    else cur=cur?cur+" "+w:w;
    var end=w.charAt(w.length-1);
    if((end==="."||end==="!"||end==="?")&&cur.length>maxChars*0.45){out.push(cur);cur="";}
  });
  if(cur)out.push(cur);
  return out;
}
var acBuild=withUndo("AutoCaption Build",function(){
  var c=emComp(),text=acClean(emG("acText",""));
  var chunks=acChunks(text,Math.max(8,Math.floor(emN("acMaxChars",38))));
  if(!chunks.length)throw new Error("Paste a transcript first (speech recognition is not available in AUREA).");
  var wpm=emN("acWpm",165),t=c.time||0,size=emN("acSize",56),y=c.height*emN("acY",86)/100;
  var style=Math.floor(emN("acStyle",0));
  chunks.forEach(function(tx,i){
    var words=tx.split(" ").length,dur=Math.max(0.7,words/wpm*60);
    var l=emAddText(c,tx,"ACAP_"+emPad(i+1,3),c.width/2,y,size,emHexRgb(emG("acCol","#FFFFFF")));
    l.inPoint=t;l.outPoint=t+dur;
    try{var op=emProp(l,"opacity"),sc=emProp(l,"scale");
      op.setValueAtTime(t,0);op.setValueAtTime(t+0.1,100);
      if(style===2){sc.setValueAtTime(t,[75,75]);sc.setValueAtTime(t+0.2,[108,108]);sc.setValueAtTime(t+0.35,[100,100]);}}catch(e){}
    if(style===0||style===1||style===4){
      var ws=tx.split(" "),step=dur/Math.max(ws.length,1);
      ws.forEach(function(w,wi){
        var hl=emAddText(c,w,"ACAP_hi_"+i+"_"+wi,c.width/2+(wi-(ws.length-1)/2)*size*0.6,y,size,emHexRgb(emG("acHi","#FFE600")));
        hl.inPoint=t+wi*step;hl.outPoint=style===1?t+dur:t+(wi+1)*step;
        try{var hs=emProp(hl,"scale");hs.setValueAtTime(hl.inPoint,[112,112]);hs.setValueAtTime(Math.min(hl.outPoint,hl.inPoint+0.15),[100,100]);}catch(e){}
      });
    }
    t+=dur;
  });
  emStatus("Built "+chunks.length+" captions at "+wpm+" wpm with word highlighting. Nudge ACAP_ trims to sync to voice.");
});
function acCues(c){return emAll(c).filter(function(l){return l.name.indexOf("ACAP_")===0&&l.name.indexOf("ACAP_hi")!==0;}).sort(function(a,b){return a.inPoint-b.inPoint;});}
var acRestyle=withUndo("AutoCaption Restyle",function(){
  var c=emComp(),n=0;
  acCues(c).forEach(function(l){try{l.fontSize=emN("acSize",56);l.fillColor=emHexRgb(emG("acCol","#FFFFFF"));n++;}catch(e){}});
  emStatus("Restyled "+n+" captions.");
});
function acTc(t,vtt){var h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=Math.floor(t)%60,ms=Math.round((t-Math.floor(t))*1000);
  return emPad(h,2)+":"+emPad(m,2)+":"+emPad(s,2)+(vtt?".":",")+emPad(ms,3);}
var acExportSrt=withUndo("AutoCaption SRT",function(){
  var c=emComp(),cues=acCues(c);if(!cues.length)throw new Error("Build captions first.");
  emCopy(cues.map(function(l,i){return (i+1)+String.fromCharCode(10)+acTc(l.inPoint,false)+" --> "+acTc(l.outPoint,false)+String.fromCharCode(10)+emTextOf(l);}).join((String.fromCharCode(10) + String.fromCharCode(10))));
  emStatus("Copied SRT ("+cues.length+" cues).");
});
var acExportVtt=withUndo("AutoCaption VTT",function(){
  var c=emComp(),cues=acCues(c);if(!cues.length)throw new Error("Build captions first.");
  emCopy(("WEBVTT" + String.fromCharCode(10) + String.fromCharCode(10))+cues.map(function(l){return acTc(l.inPoint,true)+" --> "+acTc(l.outPoint,true)+String.fromCharCode(10)+emTextOf(l);}).join((String.fromCharCode(10) + String.fromCharCode(10))));
  emStatus("Copied WebVTT ("+cues.length+" cues).");
});
var acClear=withUndo("AutoCaption Clear",function(){
  var c=emComp(),n=0;
  emAll(c).forEach(function(l){if(l.name.indexOf("ACAP_")===0){try{l.remove();n++;}catch(e){}}});
  emStatus("Removed "+n+" caption layer(s).");
});
var acAudit=withUndo("AutoCaption Audit",function(){
  var c=emComp(),cues=acCues(c),words=0;
  cues.forEach(function(l){words+=emTextOf(l).split(" ").length;});
  emStatus(cues.length+" captions, ~"+words+" words.");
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
(function(){ var __orig=acAudit; acAudit=function(){ __orig(); __vdAct("text","AutoCaption Audit Captions"); }; })();
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("text","AutoCaption Comp Info"); }; })();
