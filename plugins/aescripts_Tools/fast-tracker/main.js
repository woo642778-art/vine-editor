// Fast Tracker - independent AUREA panel implementation. Not affiliated with aescripts.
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

// ---- extra_missing3 shared library (independent implementation) ----
function xScope(c,id){ return emN(id,0)===1 ? emSel(c,true) : emAll(c); }
function xText(list){ return list.filter(function(l){ return emIsText(l); }); }
function xRep(s,f,r){ return f ? String(s).split(f).join(r) : String(s); }
function xKey(p,t,v){ if(p){ try{ p.setValueAtTime(t,v); }catch(e){} } }
function xBase(l){ var sc=emVec(emVal(emProp(l,"scale")||{}),[100,100]);
  var ro=emVal(emProp(l,"rotation")||{}); var op=emVal(emProp(l,"opacity")||{});
  return {pos:emPos(l),sc:sc,rot:(typeof ro==="number"?ro:0),op:(typeof op==="number"?op:100)}; }
function xAnim(c,sel,style,amt,dur,stag,phase){
  var fd=c.frameDuration||(1/(c.frameRate||30)), t0=c.time||0;
  sel.forEach(function(l,i){
    var b=xBase(l), t=t0+i*stag*fd, e=t+Math.max(dur,fd);
    var pos=emProp(l,"position"),sc=emProp(l,"scale"),ro=emProp(l,"rotation"),op=emProp(l,"opacity");
    var off=[0,0], s0=[b.sc[0],b.sc[1]], r0=b.rot, o0=b.op;
    if(style===1) off=[-amt*4,0]; else if(style===2){ s0=[b.sc[0]*0.2,b.sc[1]*0.2]; }
    else if(style===3){ s0=[0,0]; } else if(style===4){ r0=b.rot-amt*2; }
    else if(style===5) off=[0,-amt*4]; else if(style===6) off=[0,amt*4];
    else if(style===7) off=[amt*4,0]; else if(style===8){ s0=[b.sc[0]*1.6,b.sc[1]*1.6]; }
    else if(style===9){ off=[-amt*2,amt*2]; r0=b.rot-amt; s0=[b.sc[0]*0.6,b.sc[1]*0.6]; }
    function frame(tt,k){ // k 0=hidden/offset 1=rest
      xKey(pos,tt,[b.pos[0]+off[0]*(1-k),b.pos[1]+off[1]*(1-k)]);
      xKey(sc,tt,[s0[0]+(b.sc[0]-s0[0])*k,s0[1]+(b.sc[1]-s0[1])*k]);
      xKey(ro,tt,r0+(b.rot-r0)*k); xKey(op,tt,o0*k); }
    if(phase===1){ frame(t,1); frame(e,0); }
    else if(phase===2){ frame(t,0); frame(t+dur*0.45,1); frame(t+dur*0.75,1); frame(t+dur*1.2,0); }
    else { frame(t,0);
      if(style===3){ xKey(sc,t+dur*0.6,[b.sc[0]*1.18,b.sc[1]*1.18]); xKey(op,t+dur*0.4,o0); }
      frame(e,1); }
    if(style===10 && emIsText(l)){ var full=emTextOf(l);
      for(var k2=0;k2<=full.length;k2++){ try{ l.sourceText.setValueAtTime(t+dur*k2/Math.max(1,full.length),full.substring(0,k2)); }catch(e2){} }
      try{ l.sourceText.setValueAtTime(e+fd,full); }catch(e3){} }
  });
  emEaseKeys(sel,70,85); return sel.length;
}
function xGrid(c,sel,mode,cols,spX,spY,rad,rotEach){
  var cx=c.width/2, cy=c.height/2, n=sel.length;
  sel.forEach(function(l,i){
    var x=cx,y=cy;
    if(mode===0){ var col=i%cols,row=Math.floor(i/cols),rows=Math.ceil(n/cols);
      x=cx+(col-(cols-1)/2)*spX; y=cy+(row-(rows-1)/2)*spY; }
    else if(mode===1){ var a=i/Math.max(1,n)*Math.PI*2-Math.PI/2; x=cx+Math.cos(a)*rad; y=cy+Math.sin(a)*rad; }
    else if(mode===2){ var a2=i*0.55, r2=rad*(0.25+0.75*i/Math.max(1,n-1)); x=cx+Math.cos(a2)*r2; y=cy+Math.sin(a2)*r2; }
    else if(mode===3){ x=cx+(i-(n-1)/2)*spX; y=cy; }
    else if(mode===4){ x=cx+(i-(n-1)/2)*spX*0.7; y=cy+(i-(n-1)/2)*spY*0.7; }
    else { var col2=i%cols,row2=Math.floor(i/cols); x=cx+(col2-(cols-1)/2)*spX*(1+row2*0.12);
      y=cy+(row2-Math.ceil(n/cols)/2)*spY; var sc=emProp(l,"scale");
      if(sc){ var b=xBase(l); try{ sc.setValue([b.sc[0]*(1-row2*0.08),b.sc[1]*(1-row2*0.08)]); }catch(e){} } }
    emSetPos(l,x,y);
    if(rotEach){ var ro=emProp(l,"rotation"); if(ro){ try{ ro.setValue(i*rotEach); }catch(e2){} } }
  });
  return n;
}
function xShapes(c,kind,count,layout,color,size,name,stag){
  var kinds=["circle","square","roundedSquare","ring","line"];
  var made=[];
  for(var i=0;i<count;i++){
    var x=c.width/2,y=c.height/2;
    if(layout===0){ var cols=Math.ceil(Math.sqrt(count)); x=c.width/2+((i%cols)-(cols-1)/2)*size*2.2;
      y=c.height/2+(Math.floor(i/cols)-Math.ceil(count/cols)/2)*size*2.2; }
    else if(layout===1){ var a=i/Math.max(1,count)*Math.PI*2; x=c.width/2+Math.cos(a)*c.width*0.28; y=c.height/2+Math.sin(a)*c.height*0.28; }
    else if(layout===2){ x=c.width*(0.15+0.7*(count===1?0.5:i/(count-1))); y=c.height/2+Math.sin(i*1.3)*c.height*0.15; }
    else { var r=emRand(1000+i*17); x=c.width*(0.1+0.8*r()); y=c.height*(0.1+0.8*r()); }
    var l=null;
    try{ l=emAddShape(c,kinds[kind%kinds.length],name+" "+(i+1),x,y,size,color); }catch(e){ l=null; }
    if(l) made.push(l);
  }
  if(stag) emStagger(c,made,stag,false,0);
  return made;
}
function xReport(title,lines){
  var txt=title+String.fromCharCode(10)+lines.join(String.fromCharCode(10)); emCopy(txt);
  emStatus(title+": "+lines.slice(0,4).join(" | ")+(lines.length>4?" (full report copied)":""));
}
function xRename(list,find,repl,prefix,suffix,numbering){
  var n=0;
  list.forEach(function(l,i){ var nm=String(l.name||"");
    if(find) nm=xRep(nm,find,repl);
    nm=prefix+nm+suffix;
    if(numbering) nm=nm+" "+emPad(i+1,2);
    try{ l.name=nm; n++; }catch(e){} });
  return n;
}
function xSetSwitch(list,prop,val){
  var n=0; list.forEach(function(l){ try{ l[prop]=val; n++; }catch(e){} }); return n;
}
function xKeyClone(c,sel,offsetFrames,reverse,repeat){
  var fd=c.frameDuration||(1/(c.frameRate||30)), total=0;
  sel.forEach(function(l){ emProps(l).forEach(function(pair){
    var p=pair[1], keys=emKeyList(p); if(!keys.length) return;
    var t0=keys[0].t, span=keys[keys.length-1].t-t0;
    for(var r=1;r<=repeat;r++){
      keys.forEach(function(k,ki){
        var src=reverse?keys[keys.length-1-ki]:k;
        var tt=(c.time||0)+offsetFrames*fd*r+(reverse?(span-(src.t-t0)):(src.t-t0));
        try{ p.setValueAtTime(tt,src.v); total++; }catch(e){}
      });
    }
  }); });
  return total;
}



function fastPoint(c,k,i){ return [c.width*(0.2+0.15*i)+emN("driftX",420)*k+Math.sin(k*9+i)*emN("wobble",30),
  c.height*(0.65-0.08*i)+emN("driftY",-140)*k+Math.cos(k*7+i*2)*emN("wobble",30)*0.6]; }
var fastTrack=withUndo("Fast Tracker Track",function(){ var c=emComp();
  var n=Math.round(emN("trackers",4)),dur=emN("dur",6),t0=c.time||0;
  for(var i=0;i<n;i++){ var p=fastPoint(c,0,i);
    var nul=emAddNull(c,emG("prefix","Track")+" "+(i+1),p[0],p[1]); var pos=emProp(nul,"position");
    for(var s=0;s<=20;s++){ var k=s/20,q=fastPoint(c,k,i); xKey(pos,t0+dur*k,q); }
    emAddShape(c,"ring",emG("prefix","Track")+" Guide "+(i+1),p[0],p[1],28,emG("trackColor","#FF5A3D")); }
  if(emG("attach",true)){ var sel=emN("scope",0)===0?emSel(c,false):emAll(c);
    sel.forEach(function(l,li){ var p0=emPos(l),pos=emProp(l,"position");
      for(var s2=0;s2<=20;s2++){ var k2=s2/20,q2=fastPoint(c,k2,li%n),q0=fastPoint(c,0,li%n);
        xKey(pos,t0+dur*k2,[p0[0]+q2[0]-q0[0],p0[1]+q2[1]-q0[1]]); } }); }
  if(emG("markers",true)) fastMarkers();
  emStatus(n+" tracker(s) created and attached."); });
var fastGuides=withUndo("Fast Tracker Guides",function(){ var c=emComp(); var n=Math.round(emN("trackers",4));
  for(var i=0;i<n;i++){ var p=fastPoint(c,0,i);
    emAddShape(c,"roundedSquare","Search Area "+(i+1),p[0],p[1],emN("search",180)/2,emG("trackColor","#FF5A3D")); }
  emStatus(n+" search area guide(s) created."); });
var fastMarkers=withUndo("Fast Tracker Markers",function(){ var c=emComp(); var dur=emN("dur",6),t0=c.time||0,n=0;
  for(var i=0;i<=12;i++){ if(emMarker(c,t0+dur*i/12,"Track "+Math.round(i/12*100)+"%","#FF5A3D"))n++; }
  emStatus(n+" track marker(s) added."); });
var fastReport=function(){ xReport("Fast Tracker report",["Trackers: "+emN("trackers",4),
  "Duration: "+emN("dur",6)+"s","Search: "+emN("search",180)+"px",
  "Note: generated track path; no pixel tracker."]); };


var __ov=null;
function emG(id,d){ if(__ov && __ov[id]!==undefined) return __ov[id];
  try{ var v=ui.get(id); return (v===null||v===undefined)?d:v; }catch(e){ return d; } }
var PRESETS_X=[{"name": "Default", "vals": {"trackers": 4.0, "dur": 6.0, "driftX": 420.0, "driftY": -140.0, "wobble": 30.0, "search": 180.0, "attach": true, "markers": true, "scope": 0}}, {"name": "Promo", "vals": {"trackers": 4.738, "dur": 8.022, "driftX": 598.907, "driftY": -204.385, "wobble": 43.912, "search": 216.627, "attach": true, "markers": true, "scope": 0}}, {"name": "Subtle", "vals": {"trackers": 3.126, "dur": 4.837, "driftX": 405.036, "driftY": -115.8, "wobble": 23.586, "search": 176.666, "attach": true, "markers": true, "scope": 0}}, {"name": "Bold", "vals": {"trackers": 5.561, "dur": 8.628, "driftX": 742.358, "driftY": -183.754, "wobble": 49.078, "search": 291.105, "attach": true, "markers": true, "scope": 0}}, {"name": "Soft Glow", "vals": {"trackers": 4.547, "dur": 5.788, "driftX": 450.102, "driftY": -132.978, "wobble": 31.817, "search": 220.033, "attach": true, "markers": true, "scope": 0}}, {"name": "Neon Night", "vals": {"trackers": 6.53, "dur": 8.869, "driftX": 643.641, "driftY": -212.903, "wobble": 49.115, "search": 274.076, "attach": true, "markers": true, "scope": 1}}, {"name": "Vintage Print", "vals": {"trackers": 4.393, "dur": 6.478, "driftX": 548.916, "driftY": -137.308, "wobble": 34.722, "search": 192.609, "attach": true, "markers": true, "scope": 0}}, {"name": "Clean Studio", "vals": {"trackers": 4.889, "dur": 6.621, "driftX": 548.203, "driftY": -139.54, "wobble": 39.71, "search": 197.534, "attach": false, "markers": false, "scope": 0}}, {"name": "High Energy", "vals": {"trackers": 7.471, "dur": 8.105, "driftX": 560.067, "driftY": -194.973, "wobble": 41.672, "search": 344.168, "attach": true, "markers": true, "scope": 1}}, {"name": "Dreamy", "vals": {"trackers": 4.167, "dur": 5.892, "driftX": 459.794, "driftY": -131.655, "wobble": 28.478, "search": 190.823, "attach": false, "markers": false, "scope": 0}}, {"name": "Mono Drama", "vals": {"trackers": 5.312, "dur": 7.951, "driftX": 473.499, "driftY": -166.109, "wobble": 33.191, "search": 251.32, "attach": true, "markers": true, "scope": 0}}, {"name": "Warm Sunset", "vals": {"trackers": 4.188, "dur": 8.857, "driftX": 625.625, "driftY": -174.122, "wobble": 33.695, "search": 237.623, "attach": false, "markers": false, "scope": 1}}, {"name": "Cool Tech", "vals": {"trackers": 6.207, "dur": 7.993, "driftX": 489.244, "driftY": -211.017, "wobble": 35.797, "search": 245.751, "attach": true, "markers": true, "scope": 0}}, {"name": "Maximum", "vals": {"trackers": 7.825, "dur": 9.09, "driftX": 736.123, "driftY": -282.297, "wobble": 47.905, "search": 351.152, "attach": false, "markers": false, "scope": 0}}];
var CTRL_IDS_X=["trackers", "dur", "driftX", "driftY", "wobble", "search", "trackColor", "attach", "markers", "scope", "prefix"];
var applyPresetX=withUndo("Fast Tracker Preset",function(){
  var p=PRESETS_X[emN("presetChoice",1)]||PRESETS_X[0];
  __ov=p.vals; try{ fastTrack(); } finally { __ov=null; }
  emStatus("Preset '"+p.name+"' applied."); });
var saveSettingsX=function(){ var s={}; CTRL_IDS_X.forEach(function(id){ s[id]=emG(id,null); });
  emSave("fast-trackerSettings",s); emStatus("Settings saved ("+CTRL_IDS_X.length+" controls)."); };
var loadSettingsX=withUndo("Fast Tracker Load",function(){ var s=emStore("fast-trackerSettings",null);
  if(!s){ emStatus("No saved settings yet."); return; }
  __ov=s; try{ fastTrack(); } finally { __ov=null; } emStatus("Saved settings loaded and applied."); });
var infoX=function(){ emInfo(); };
var reportX=function(){ var c=emComp(); var lines=["Fast Tracker settings report",
  "Comp: "+c.name+" "+c.width+"x"+c.height+" @ "+Math.round(c.frameRate||30)+"fps"];
  CTRL_IDS_X.forEach(function(id){ lines.push(id+": "+JSON.stringify(emG(id,null))); });
  xReport("Fast Tracker report",lines); };
var selectAllX=function(){ var c=emComp(); emSelectOnly(c,emAll(c)); emStatus(emAll(c).length+" layer(s) selected."); };
var deselectX=function(){ var c=emComp(); emSelectOnly(c,[]); emStatus("Selection cleared."); };
