// FaceBuilder - independent AUREA panel implementation. Not affiliated with KeenTools.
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

var GM_PRESETS=[{"fbScale": 100, "fbSkin": "#E8B48C", "fbYaw": 0, "fbPitch": 0, "fbTilt": 0, "fbExpr": 0, "fbExprAmt": 100}, {"fbScale": 140, "fbSkin": "#E74C3C", "fbYaw": 18, "fbPitch": 24, "fbTilt": -29, "fbExpr": 6, "fbExprAmt": 85}, {"fbScale": 210, "fbSkin": "#3CE8C3", "fbYaw": -36, "fbPitch": -16, "fbTilt": -6, "fbExpr": 7, "fbExprAmt": 135}, {"fbScale": 90, "fbSkin": "#FF6B9D", "fbYaw": -5, "fbPitch": 7, "fbTilt": 18, "fbExpr": 0, "fbExprAmt": 45}, {"fbScale": 160, "fbSkin": "#FFFFFF", "fbYaw": 26, "fbPitch": 30, "fbTilt": -23, "fbExpr": 1, "fbExprAmt": 95}, {"fbScale": 230, "fbSkin": "#101828", "fbYaw": -28, "fbPitch": -10, "fbTilt": 1, "fbExpr": 2, "fbExprAmt": 150}, {"fbScale": 110, "fbSkin": "#7FE0FF", "fbYaw": 3, "fbPitch": 13, "fbTilt": 24, "fbExpr": 3, "fbExprAmt": 60}, {"fbScale": 180, "fbSkin": "#F39C12", "fbYaw": 34, "fbPitch": -27, "fbTilt": -16, "fbExpr": 4, "fbExprAmt": 110}, {"fbScale": 250, "fbSkin": "#9B59B6", "fbYaw": -19, "fbPitch": -4, "fbTilt": 7, "fbExpr": 5, "fbExprAmt": 165}, {"fbScale": 125, "fbSkin": "#27AE60", "fbYaw": 12, "fbPitch": 20, "fbTilt": 30, "fbExpr": 6, "fbExprAmt": 75}, {"fbScale": 195, "fbSkin": "#ECF0F1", "fbYaw": -42, "fbPitch": -21, "fbTilt": -10, "fbExpr": 7, "fbExprAmt": 125}, {"fbScale": 75, "fbSkin": "#FF4422", "fbYaw": -11, "fbPitch": 3, "fbTilt": 13, "fbExpr": 0, "fbExprAmt": 35}, {"fbScale": 145, "fbSkin": "#3355FF", "fbYaw": 20, "fbPitch": 26, "fbTilt": -27, "fbExpr": 1, "fbExprAmt": 85}, {"fbScale": 215, "fbSkin": "#FFCC00", "fbYaw": -34, "fbPitch": -14, "fbTilt": -4, "fbExpr": 2, "fbExprAmt": 140}];
var GM_PRESET_NAMES=["Default", "Smile", "Grin", "Frown", "Surprise", "Wink", "Blink", "Angry", "Yaw Left", "Yaw Right", "Pitch Down", "Tilt Playful", "Big Head", "Small Head"];
var gmApplyPreset=withUndo("FaceBuilder Preset",function(){var i=Math.floor(emN("gmPresetSel",0));var s=GM_PRESETS[Math.max(0,Math.min(GM_PRESETS.length-1,i))];var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Preset '"+GM_PRESET_NAMES[i]+"' applied to "+n+" controls. Now run the main action.");});
var gmSaveSettings=withUndo("FaceBuilder Save",function(){var s={};s["fbScale"]=emG("fbScale",null);s["fbSkin"]=emG("fbSkin",null);s["fbYaw"]=emG("fbYaw",null);s["fbPitch"]=emG("fbPitch",null);s["fbTilt"]=emG("fbTilt",null);s["fbExpr"]=emG("fbExpr",null);s["fbExprAmt"]=emG("fbExprAmt",null);emSave("gmSettings",JSON.stringify(s));emStatus("Settings saved for this panel.");});
var gmLoadSettings=withUndo("FaceBuilder Load",function(){var raw=emStore("gmSettings",null);if(!raw)throw new Error("No saved settings yet.");var s=JSON.parse(raw);var n=0;for(var k in s){try{ui.set(k,s[k]);n++;}catch(e){}}emStatus("Loaded "+n+" saved settings.");});

function fbCtrls(c){return emAll(c).filter(function(l){return l.name.indexOf("FB_")===0;});}
var fbBuild=withUndo("FaceBuilder Build",function(){
  var c=emComp(),name=emG("fbName","Hero")||"Hero",s=emN("fbScale",100)/100;
  var cx=c.width/2,cy=c.height/2;
  var head=emAddShape(c,"circle","FB_head_guide",cx,cy,340*s,emHexRgb(emG("fbSkin","#E8B48C")));
  try{head.opacity.setValue(28);}catch(e){}
  var parts=[["head",0,0],["brow_L",-62,-72],["brow_R",62,-72],["eye_L",-62,-38],["eye_R",62,-38],
    ["nose",0,18],["cheek_L",-92,42],["cheek_R",92,42],["mouth",0,92],["jaw",0,142],["ear_L",-168,0],["ear_R",168,0]];
  parts.forEach(function(p){
    var l=emAddNull(c,"FB_"+name+"_"+p[0],cx+p[1]*s,cy+p[2]*s);
    var dot=emAddShape(c,"circle","FB_dot_"+p[0],cx+p[1]*s,cy+p[2]*s,18,emHexRgb("#FFCC00"));
    try{dot.parent=l;}catch(e){emExpr(emProp(dot,"position"),"thisComp.layer(\""+l.name+"\").transform.position");}
  });
  emStatus("Built face rig for "+name+" ("+parts.length+" controls). Parent facial artwork to FB_ controls; pose/expression sliders move them.");
});
var fbGuides=withUndo("FaceBuilder Guides",function(){
  var c=emComp(),cx=c.width/2,cy=c.height/2;
  [["FB_guide_eye_line",cy-38],["FB_guide_nose_line",cy+18],["FB_guide_mouth_line",cy+92]].forEach(function(g){
    var s=emAddSolid(c,g[0],"#3CE8C3",520,2,cx,g[1]);
    try{s.opacity.setValue(55);}catch(e){}
  });
  var v=emAddSolid(c,"FB_guide_centre","#3CE8C3",2,560,cx,cy);
  try{v.opacity.setValue(55);}catch(e){}
  emStatus("Added face alignment guides. Line up a photo under the rig, then pose.");
});
function fbFind(c,suffix){
  var all=fbCtrls(c);
  for(var i=0;i<all.length;i++)if(all[i].name.substring(all[i].name.length-suffix.length)===suffix)return all[i];
  return null;
}
var fbPose=withUndo("FaceBuilder Pose",function(){
  var c=emComp(),yaw=emN("fbYaw",0),pitch=emN("fbPitch",0),tilt=emN("fbTilt",0),cx=c.width/2,cy=c.height/2,n=0;
  fbCtrls(c).forEach(function(l){
    if(l.name.indexOf("FB_dot")===0||l.name.indexOf("FB_guide")===0)return;
    var p=emPos(l),dx=p[0]-cx,dy=p[1]-cy;
    var squash=1-Math.abs(yaw)/160;
    var nx=cx+dx*squash+yaw*1.6,ny=cy+dy*(1-Math.abs(pitch)/260)+pitch*1.1;
    var a=tilt*Math.PI/180;
    var rx=cx+(nx-cx)*Math.cos(a)-(ny-cy)*Math.sin(a);
    var ry=cy+(nx-cx)*Math.sin(a)+(ny-cy)*Math.cos(a);
    emSetPos(l,rx,ry);n++;
  });
  emStatus("Posed "+n+" face controls (yaw "+yaw+", pitch "+pitch+", tilt "+tilt+"). 2D approximation of head rotation.");
});
var fbExprApply=withUndo("FaceBuilder Expression",function(){
  var c=emComp(),kind=Math.floor(emN("fbExpr",0)),amt=emN("fbExprAmt",100)/100;
  function move(suffix,dx,dy){var l=fbFind(c,suffix);if(l){var p=emPos(l);emSetPos(l,p[0]+dx*amt,p[1]+dy*amt);}}
  function scaleY(suffix,sy){var l=fbFind(c,suffix);if(l){var sc=emProp(l,"scale");try{sc.setValue([100,sy]);}catch(e){}}}
  if(kind===1){move("_mouth",0,-8);move("_cheek_L",0,-14);move("_cheek_R",0,-14);}
  else if(kind===2){move("_mouth",0,-14);scaleY("_mouth",150);move("_brow_L",0,-10);move("_brow_R",0,-10);}
  else if(kind===3){move("_mouth",0,14);move("_brow_L",0,12);move("_brow_R",0,12);}
  else if(kind===4){move("_brow_L",0,-26);move("_brow_R",0,-26);move("_jaw",0,30);scaleY("_eye_L",135);scaleY("_eye_R",135);}
  else if(kind===5){scaleY("_eye_L",12);move("_mouth",8,-6);}
  else if(kind===6){scaleY("_eye_L",10);scaleY("_eye_R",10);}
  else if(kind===7){move("_brow_L",10,18);move("_brow_R",-10,18);move("_mouth",0,8);}
  emStatus("Applied expression #"+kind+" at "+emN("fbExprAmt",100)+"%. Keyframe to animate between expressions.");
});
var fbKey=withUndo("FaceBuilder Key",function(){
  var c=emComp(),t=c.time||0,n=0;
  fbCtrls(c).forEach(function(l){
    emProps(l).forEach(function(pair){try{pair[1].setValueAtTime(t,emVal(pair[1]));n++;}catch(e){}});
  });
  emStatus("Keyframed "+n+" face control properties at playhead.");
});
var fbReset=withUndo("FaceBuilder Reset",function(){
  var c=emComp(),n=0;
  fbCtrls(c).forEach(function(l){
    var r=emProp(l,"rotation"),sc=emProp(l,"scale");
    try{if(r)r.setValue(0);if(sc)sc.setValue([100,100]);n++;}catch(e){}
  });
  emStatus("Reset rotation/scale on "+n+" FB_ layers. Rebuild for a fresh neutral layout.");
});
var fbAudit=withUndo("FaceBuilder Audit",function(){
  var c=emComp(),all=fbCtrls(c);
  emStatus(all.length+" FB_ layers: "+all.map(function(l){return l.name;}).join(", ").substring(0,300));
});

