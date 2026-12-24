
function emSplitChars(s,chars){var out=[],cur="";s=String(s);for(var i=0;i<s.length;i++){var ch=s.charAt(i);if(chars.indexOf(ch)>=0){if(cur)out.push(cur);cur="";}else cur+=ch;}if(cur)out.push(cur);return out;}
function emStripTag(s){s=String(s);if(s.charAt(0)==="["){var e=s.indexOf("]");if(e>0){s=s.substring(e+1);while(s.charAt(0)===" ")s=s.substring(1);}}return s;}
function emStripMemo(s){s=String(s);var i=s.indexOf("[memo:");if(i>=0){var e=s.indexOf("]",i);s=s.substring(0,i)+(e>=0?s.substring(e+1):"");}return s;}
function emNumsAll(s){var out=[],cur="",dot=false;s=String(s);for(var i=0;i<=s.length;i++){var ch=i<s.length?s.charAt(i):" ";var dig=ch>="0"&&ch<="9";if(dig||(ch==="."&&cur&&!dot)||(ch==="-"&&!cur)){if(ch===".")dot=true;cur+=ch;}else{if(cur&&cur!=="-")out.push(parseFloat(cur));cur="";dot=false;}}return out;}
function emStripNumSuffix(s){s=String(s);var i=s.length;while(i>0&&s.charAt(i-1)>="0"&&s.charAt(i-1)<="9")i--;if(i<s.length&&i>0&&s.charAt(i-1)==="_")return s.substring(0,i-1);return s;}
function emTcMatch(s){var p=String(s).split(" ");for(var i=0;i<p.length;i++){if(p[i].split(":").length>=3)return [p[i]];}return null;}
function emNameMatch(s){s=String(s);var q=s.indexOf('"');if(q>=0){var e=s.indexOf('"',q+1);if(e>q+1)return [s.substring(q,e+1),s.substring(q+1,e)];}var p=s.split(" ");for(var i=0;i<p.length;i++){if(p[i].indexOf(".")>0)return [p[i],p[i]];}return null;}
function emRangeMatch(s){var p=String(s).split(" ").filter(function(x){return x.length;});if(p.length>=2)return [s,p[0],p[p.length>2?1:1],p.slice(p.length>2?2:1).join(" ")];return null;}
// Flexile - independent AUREA panel implementation. Not affiliated with Flexile.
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

// ---- extra_missing3 panel helpers ----
function emCsv(text){return emLines(text).map(function(l){return emSplitChars(l,",;").map(function(s){return s.trim();});});}
function emNums(text){var m=emNumsAll(text);return m?m.map(Number):[];}
function emPresetIdx(){return Math.floor(emN("presetChoice",0));}
function emPresetScale(){var t=[1,1,0.5,1.6,2.4,0.8,1.25,1.1,0.9,1,0.85,0.65,1.45,1.3];return t[emPresetIdx()%14]||1;}
function emApplyPreset(){var i=emPresetIdx();emSave("presetIdx.community.extra3.flexile",i);
 emStatus("Preset "+(i+1)+"/14 applied (amount scale x"+emPresetScale()+"). It scales the main action until you change it.");}
function emDescribePreset(){var t="Preset "+(emPresetIdx()+1)+"/14 scale x"+emPresetScale();
 emCopy(t);emStatus(t+" (copied). Presets scale the main action; fine controls stay in the tabs.");}
function emKey(p,t,v){if(p&&p.setValueAtTime){try{p.setValueAtTime(t,v);return 1;}catch(e){}}return 0;}
function emExprAll(layers,prop,code){var n=0;layers.forEach(function(l){if(emExpr(emProp(l,prop),code))n++;});return n;}
function emBakeKeys(layers,frames,stepFn){var c=emComp(),fd=c.frameDuration||1/30,n=0;
 layers.forEach(function(l){emProps(l).forEach(function(pr){for(var i=0;i<=frames;i++){var t=(c.time||0)+i*fd;
   var v=stepFn(l,pr[0],i,frames);if(v!==null&&v!==undefined)n+=emKey(pr[1],t,v);}});});return n;}
function emMarkers(c){var out=[];try{var ms=c.markers||[];for(var i=0;i<ms.length;i++)out.push(ms[i]);}catch(e){}return out;}
function emAmpKeys(layers,prop,base,amp,times,vals){var n=0;
 layers.forEach(function(l){var p=emProp(l,prop);if(!p)return;
  times.forEach(function(t,i){var v=vals[i];var cur=emVec(emVal(p),[base,base,0]);
   if(prop==="opacity"||prop==="rotation")n+=emKey(p,t,base+v*amp);
   else if(prop==="scale")n+=emKey(p,t,[base+v*amp,base+v*amp]);
   else n+=emKey(p,t,[cur[0],cur[1]-v*amp]);});});return n;}
function emLayerByName(c,name){var a=emAll(c);for(var i=0;i<a.length;i++)if(a[i].name===name)return a[i];return null;}
function emRename(layers,prefix,suffix,start){var n=0;layers.forEach(function(l,i){
 try{l.name=(prefix||"")+emStripNumSuffix(l.name)+(suffix||"")+"_"+emPad((start||1)+i,2);n++;}catch(e){}});return n;}

function emSelectAllLayers(){var c=emComp();emSelectOnly(c,emAll(c));emStatus("Selected all layers.");}
function emHideSelected(){var c=emComp(),n=0;emSel(c,true).forEach(function(l){try{l.enabled=false;n++;}catch(e){}});emStatus("Hid "+n+" layer(s).");}
function emShowAllLayers(){var c=emComp(),n=0;emAll(c).forEach(function(l){try{l.enabled=true;n++;}catch(e){}});emStatus("Showed "+n+" layers.");}
function emStaggerSelected(){var c=emComp(),sel=emSel(c,true);emStagger(c,sel,Math.round(emN("wfStagger",4)),false,0);emStatus("Staggered "+sel.length+" layers by "+emN("wfStagger",4)+" frames.");}
function emSequenceSelected(){var c=emComp(),sel=emSel(c,true);emSequence(c,sel,Math.round(emN("wfGap",0)),false);emStatus("Sequenced "+sel.length+" layers.");}
function emCopyLayerNames(){var c=emComp();var names=emSel(c).map(function(l){return l.name;});
 if(!names.length)names=emAll(c).map(function(l){return l.name;});
 emCopy(names.join(String.fromCharCode(10)));emStatus("Copied "+names.length+" layer names.");}
function emReport(title,lines){var t=title+String.fromCharCode(10)+lines.join(String.fromCharCode(10));emCopy(t);
 emStatus(title+": "+lines.slice(0,3).join(" | ").substring(0,260)+" (full report copied)");}


function fxEaseVal(kind,t){if(kind===0)return 1-Math.pow(1-t,3);
 if(kind===1)return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
 if(kind===2){var c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2);}
 if(kind===3)return t===0?0:Math.pow(2,-10*t)*Math.sin((t*10-0.75)*2.094)+1;
 if(kind===4){var n=7.5625;if(t<1/2.75)return n*t*t;
  if(t<2/2.75)return n*(t-=1.5/2.75)*t+0.75;
  if(t<2.5/2.75)return n*(t-=2.25/2.75)*t+0.9375;
  return n*(t-=2.625/2.75)*t+0.984375;}
 return t===1?1:1-Math.pow(2,-10*t);}
var fxApplyEase=withUndo("Flexile Ease",function(){var c=emComp(),sel=emSel(c,true);
 var kind=Math.floor(emN("fxEase",0)),n=0;
 sel.forEach(function(l){emProps(l).forEach(function(pr){var p=pr[1];var keys=emKeyList(p);
  for(var k=0;k+1<keys.length;k++){var a=keys[k],b=keys[k+1];
   if(typeof a.v!=="number"&&!Array.isArray(a.v))continue;
   for(var s=1;s<6;s++){var t=s/6,e=fxEaseVal(kind,t);
    var v=Array.isArray(a.v)?a.v.map(function(x,i){return x+((b.v[i]||x)-x)*e;}):a.v+(b.v-a.v)*e;
    n+=emKey(p,a.t+(b.t-a.t)*t,v);}}});});
 emStatus(n?"Baked eased interpolation ("+n+" keys).":"Select layers with at least two keyframes first.");});
var fxEntrance=withUndo("Flexile Entrance",function(){var c=emComp(),sel=emSel(c,true);
 var kind=Math.floor(emN("fxEase",0)),dur=emN("fxDur",0.9),fd=c.frameDuration||1/30,n=0;
 sel.forEach(function(l,li){var t0=(c.time||0)+li*emN("fxStagger",3)*fd;
  var bp=emPos(l),p=emProp(l,"position"),o=emProp(l,"opacity"),s=emProp(l,"scale");
  var bs=emVec(emVal(s||{}),[100,100]);
  for(var f=0;f<=12;f++){var t=f/12,e=fxEaseVal(kind,t);
   if(p)n+=emKey(p,t0+t*dur,[bp[0],bp[1]+(1-e)*180]);
   if(s)n+=emKey(s,t0+t*dur,[bs[0]*(0.6+0.4*e),bs[1]*(0.6+0.4*e)]);
   if(o)n+=emKey(o,t0+t*dur,Math.max(0,Math.min(100,e*100)));}});
 emStatus("Entrance baked ("+n+" keys).");});
var fxBuildText=withUndo("Flexile Text",function(){var c=emComp();
 var mode=Math.floor(emN("fxText",0)),txt=emG("fxWords","Text");
 var parts=mode===2?txt.split(""):(mode===3?[txt]:txt.split(" "));
 var dur=emN("fxDur",0.9),fd=c.frameDuration||1/30,t0=c.time||0;
 var totalW=parts.length*(mode===2?44:170);
 parts.forEach(function(part,i){var x=c.width/2-totalW/2+i*(mode===2?44:170)+80;
  var l=emAddText(c,mode===3?txt:part,"FX_Text_"+emPad(i+1,2),x,c.height/2,mode===2?64:54,"#FFFFFF");
  var o=emProp(l,"opacity"),p=emProp(l,"position"),s=emProp(l,"scale");
  var t=t0+i*emN("fxStagger",3)*fd;
  if(mode===3){var chars=txt.length;
   for(var k=1;k<=8;k++){var sub=txt.substring(0,Math.round(chars*k/8));
    try{l.sourceText.setValueAtTime(t+dur*k/8,sub);}catch(e){}}
   if(o)emKey(o,t,100);return;}
  if(o){emKey(o,t,0);emKey(o,t+dur*0.5,100);}
  if(p){emKey(p,t,[x,c.height/2+90]);emKey(p,t+dur,[x,c.height/2-(mode===2?Math.sin(i)*26:0)]);}
  if(s&&mode===1){emKey(s,t,[40,40]);emKey(s,t+dur,[112,112]);emKey(s,t+dur*1.2,[100,100]);}});
 emStatus("Built "+parts.length+"-part animated text.");});
var fxTransition=withUndo("Flexile Transition",function(){var c=emComp();
 var mode=Math.floor(emN("fxTrans",0)),dur=emN("fxDur",0.9),t0=c.time||0;
 var l=emAddSolid(c,"FX_Transition",["#4A90E2","#FF7A59","#7C5CFF","#101018"][mode],
  c.width,c.height,c.width/2,c.height/2);
 var p=emProp(l,"position"),s=emProp(l,"scale"),o=emProp(l,"opacity");
 if(mode===0&&p){emKey(p,t0,[-c.width/2,c.height/2]);emKey(p,t0+dur,[c.width/2,c.height/2]);
  emKey(p,t0+dur*2,[c.width*1.5,c.height/2]);}
 else if(mode===1&&s){emKey(s,t0,[5,5]);emKey(s,t0+dur,[160,160]);
  if(o){emKey(o,t0+dur,100);emKey(o,t0+dur*1.5,0);}}
 else if(mode===2&&p){emKey(p,t0,[c.width/2,-c.height/2]);emKey(p,t0+dur,[c.width/2,c.height/2]);
  emKey(p,t0+dur*2,[c.width/2,c.height*1.5]);}
 else if(o){emKey(o,t0,0);emKey(o,t0+dur,100);emKey(o,t0+dur*2,0);}
 emStatus("Transition overlay added at playhead.");});
var fxBeat=withUndo("Flexile Beat",function(){var c=emComp(),sel=emSel(c,true);
 var spb=60/emN("fxBpm",120),t0=c.time||0,n=0;
 sel.forEach(function(l){var s=emProp(l,"scale");var bs=emVec(emVal(s||{}),[100,100]);
  for(var i=0;i<16;i++){if(s){emKey(s,t0+i*spb,[bs[0]*1.18,bs[1]*1.18]);
   emKey(s,t0+i*spb+0.15,bs);n++;}}});
 emStatus("Beat pulse keys on "+sel.length+" layer(s) at "+emN("fxBpm",120)+" BPM.");});
var fxSubtitles=withUndo("Flexile Subtitles",function(){var c=emComp(),lines=emLines(emG("fxSubs",""));
 var dur=emN("fxSubDur",2),t0=c.time||0;
 lines.forEach(function(line,i){var l=emAddText(c,line,"FX_Subtitle_"+emPad(i+1,2),
   c.width/2,c.height*0.86,46,"#FFFFFF");
  var o=emProp(l,"opacity");
  if(o){emKey(o,t0+i*dur,0);emKey(o,t0+i*dur+0.15,100);
   emKey(o,t0+(i+1)*dur-0.15,100);emKey(o,t0+(i+1)*dur,0);}});
 emStatus("Built "+lines.length+" subtitles.");});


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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("layer","Flexile Comp Info"); }; })();
