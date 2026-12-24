
function emSplitChars(s,chars){var out=[],cur="";s=String(s);for(var i=0;i<s.length;i++){var ch=s.charAt(i);if(chars.indexOf(ch)>=0){if(cur)out.push(cur);cur="";}else cur+=ch;}if(cur)out.push(cur);return out;}
function emStripTag(s){s=String(s);if(s.charAt(0)==="["){var e=s.indexOf("]");if(e>0){s=s.substring(e+1);while(s.charAt(0)===" ")s=s.substring(1);}}return s;}
function emStripMemo(s){s=String(s);var i=s.indexOf("[memo:");if(i>=0){var e=s.indexOf("]",i);s=s.substring(0,i)+(e>=0?s.substring(e+1):"");}return s;}
function emNumsAll(s){var out=[],cur="",dot=false;s=String(s);for(var i=0;i<=s.length;i++){var ch=i<s.length?s.charAt(i):" ";var dig=ch>="0"&&ch<="9";if(dig||(ch==="."&&cur&&!dot)||(ch==="-"&&!cur)){if(ch===".")dot=true;cur+=ch;}else{if(cur&&cur!=="-")out.push(parseFloat(cur));cur="";dot=false;}}return out;}
function emStripNumSuffix(s){s=String(s);var i=s.length;while(i>0&&s.charAt(i-1)>="0"&&s.charAt(i-1)<="9")i--;if(i<s.length&&i>0&&s.charAt(i-1)==="_")return s.substring(0,i-1);return s;}
function emTcMatch(s){var p=String(s).split(" ");for(var i=0;i<p.length;i++){if(p[i].split(":").length>=3)return [p[i]];}return null;}
function emNameMatch(s){s=String(s);var q=s.indexOf('"');if(q>=0){var e=s.indexOf('"',q+1);if(e>q+1)return [s.substring(q,e+1),s.substring(q+1,e)];}var p=s.split(" ");for(var i=0;i<p.length;i++){if(p[i].indexOf(".")>0)return [p[i],p[i]];}return null;}
function emRangeMatch(s){var p=String(s).split(" ").filter(function(x){return x.length;});if(p.length>=2)return [s,p[0],p[p.length>2?1:1],p.slice(p.length>2?2:1).join(" ")];return null;}
// MographAE - independent AUREA panel implementation. Not affiliated with aescripts.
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
function emApplyPreset(){var i=emPresetIdx();emSave("presetIdx.community.extra3.mographae",i);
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


function mgClones(c){return emAll(c).filter(function(l){return l.name.indexOf("MG_Clone")===0;});}
function mgPosFor(i,nx,ny,sp,mode,c){var x=i%nx,y=Math.floor(i/nx);
 if(mode===1){var a=i/Math.max(nx*ny,1)*6.28318;var r=sp*Math.max(nx,ny)*0.32;
  return [c.width/2+Math.cos(a)*r,c.height/2+Math.sin(a)*r*0.72];}
 if(mode===2)return [c.width/2+(i-(nx*ny-1)/2)*sp*0.55,c.height/2];
 if(mode===3)return [c.width/2+(x-(nx-1)/2)*sp+(y%2)*sp*0.5,c.height/2+(y-(ny-1)/2)*sp*0.86];
 if(mode===4){var r=emRand(1000+i*17+emN("mgSeed",7));return [c.width*(0.12+r()*0.76),c.height*(0.12+r()*0.76)];}
 return [c.width/2+(x-(nx-1)/2)*sp,c.height/2+(y-(ny-1)/2)*sp];}
var mgBuild=withUndo("MographAE Build",function(){var c=emComp(),nx=Math.round(emN("mgCountX",6)),ny=Math.round(emN("mgCountY",4));
 var sp=emN("mgSpacing",130),mode=Math.floor(emN("mgMode",0)),sc=emN("mgScale",100)*emPresetScale();
 var sel=emSel(c);var src=(emG("mgUseSel",true)&&sel.length)?sel[0]:null;var n=0;
 for(var i=0;i<nx*ny;i++){var p=mgPosFor(i,nx,ny,sp,mode,c);var l;
  if(src){l=emDup(src);l.name="MG_Clone_"+emPad(i+1,3);}
  else l=emAddShape(c,i%3===0?"circle":"roundedSquare","MG_Clone_"+emPad(i+1,3),p[0],p[1],sc,emG("mgColor","#4A90E2"));
  emSetPos(l,p[0],p[1]);var s=emProp(l,"scale");if(s)try{s.setValue([sc,sc]);}catch(e){}
  try{l.mgBaseX=p[0];l.mgBaseY=p[1];}catch(e){}n++;}
 emStatus("Built "+n+" clones ("+nx+"x"+ny+"). Apply an effector or field next; clones are real layers named MG_Clone_.");});
function mgEach(fn){var c=emComp(),cl=mgClones(c);if(!cl.length)throw new Error("Build the cloner first.");
 cl.forEach(function(l,i){fn(l,i,cl.length,c);});return cl.length;}
var mgEffector=withUndo("MographAE Effector",function(){var eff=Math.floor(emN("mgEff",3)),amt=emN("mgEffAmt",60)*emPresetScale();
 var freq=emN("mgEffFreq",2),seed=emN("mgSeed",7),rot=emN("mgRot",35);var r=emRand(seed);
 var n=mgEach(function(l,i,total,c){var p=emPos(l),u=total>1?i/(total-1):0;var dy=0,sc=100,rr=0;
  if(eff===0)dy=-amt*1.2*u;else if(eff===1){dy=(r()-0.5)*amt*2.4;rr=(r()-0.5)*rot*2;sc=100+(r()-0.5)*amt;}
  else if(eff===2){dy=-amt*0.9*Math.abs(u-0.5)*2;sc=60+amt*u;}
  else if(eff===3){dy=Math.sin(u*freq*6.28318)*amt*1.1;rr=Math.cos(u*freq*6.28318)*rot*0.4;}
  else{var d=Math.hypot(p[0]-c.width/2,p[1]-c.height/2);sc=Math.max(15,130-d*amt*0.0016);}
  emSetPos(l,p[0],p[1]+dy);var s=emProp(l,"scale");if(s&&eff!==0&&eff!==3)try{s.setValue([sc,sc]);}catch(e){}
  var rp=emProp(l,"rotation");if(rp)try{rp.setValue(rr);}catch(e){}});
 emStatus("Effector applied to "+n+" clones.");});
var mgAnimate=withUndo("MographAE Animate",function(){var c=emComp(),amt=emN("mgEffAmt",60),frames=48;
 var n=mgEach(function(l,i,total){var p=emPos(l),pp=emProp(l,"position");if(!pp)return;
  for(var f=0;f<=frames;f+=4){var t=(c.time||0)+f*(c.frameDuration||1/30);
   var dy=Math.sin(f/frames*6.28318*emN("mgEffFreq",2)-i*0.45)*amt*0.9;
   emKey(pp,t,[p[0],p[1]+dy]);}});
 emStatus("Baked wave keys on "+n+" clones over 48 frames.");});
var mgFieldApply=withUndo("MographAE Field",function(){var c=emComp(),R=emN("mgFieldR",420),soft=emN("mgFieldSoft",55)/100;
 var shape=Math.floor(emN("mgField",1)),amt=emN("mgEffAmt",60);
 var n=mgEach(function(l,i,total){var p=emPos(l);var d;
  if(shape===0)d=Math.abs(p[0]-c.width/2);else if(shape===2)d=Math.max(Math.abs(p[0]-c.width/2),Math.abs(p[1]-c.height/2));
  else if(shape===3)d=R*(0.4+emRand(i*31+7)()*0.9);else d=Math.hypot(p[0]-c.width/2,p[1]-c.height/2);
  var w=Math.max(0,Math.min(1,1-(d-R*(1-soft))/(R*soft+1)));
  var s=emProp(l,"scale");if(s)try{s.setValue([30+w*amt*1.4,30+w*amt*1.4]);}catch(e){}
  var o=emProp(l,"opacity");if(o)try{o.setValue(25+w*75);}catch(e){}});
 emStatus("Field falloff applied to "+n+" clones.");});
var mgFieldNull=withUndo("MographAE Field Null",function(){var c=emComp();
 emAddNull(c,"MG_Field_Controller",c.width/2,c.height/2);
 emStatus("Field controller null added at comp centre. Move it, then re-apply falloff from the centre reference.");});
var mgReset=withUndo("MographAE Reset",function(){var n=mgEach(function(l){var r=emProp(l,"rotation");if(r)try{r.setValue(0);}catch(e){}
 var o=emProp(l,"opacity");if(o)try{o.setValue(100);}catch(e){}});emStatus("Reset rotation/opacity on "+n+" clones.");});
var mgDelete=withUndo("MographAE Delete",function(){var c=emComp(),cl=mgClones(c),n=0;
 cl.forEach(function(l){try{l.remove();n++;}catch(e){}});emStatus("Deleted "+n+" clones.");});
var mgSelect=withUndo("MographAE Select",function(){var c=emComp();emSelectOnly(c,mgClones(c));emStatus("Selected clones.");});
var mgReport=withUndo("MographAE Report",function(){var c=emComp(),cl=mgClones(c);
 emReport("MographAE report",["Clones: "+cl.length,"Mode: "+emN("mgMode",0),"Effector amount: "+emN("mgEffAmt",60)+"%"]);});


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
(function(){ var __orig=emInfo; emInfo=function(){ __orig(); __vdAct("key","MographAE Comp Info"); }; })();
(function(){ var __orig=mgReport; mgReport=function(){ __orig(); __vdAct("key","MographAE Clone Report"); }; })();
