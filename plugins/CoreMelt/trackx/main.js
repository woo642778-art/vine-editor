// TrackX - independent AUREA panel implementation. Not affiliated with CoreMelt.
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



var trackxCreate=withUndo("TrackX Create",function(){ var c=emComp(); var tpl=emN("template",1);
  if(tpl===1) emAddText(c,emG("text","TRACKED TITLE"),"TrackX Text",c.width*0.3,c.height*0.62,emN("textSize",84),emG("textColor","#FFFFFF"));
  else if(tpl===3) emAddShape(c,"circle","TrackX Flare",c.width*0.3,c.height*0.62,54,"#FFD27A");
  else emAddNull(c,"TrackX "+(tpl===0?"Simple Tracker":"Track Layer"),c.width*0.3,c.height*0.62);
  if(emG("surface",true)) trackxSurface();
  trackxAnim();
  emStatus("Tracked insert created and animated."); });
var trackxAnim=withUndo("TrackX Animate",function(){ var c=emComp();
  var sel=emN("scope",0)===0?emSel(c,false):emAll(c);
  if(!sel.length) sel=emAll(c).slice(-1);
  var dur=emN("dur",6),t0=c.time||0;
  sel.forEach(function(l){ var p=emPos(l),pos=emProp(l,"position"),sc=emProp(l,"scale"),ro=emProp(l,"rotation"),b=xBase(l);
    for(var i=0;i<=20;i++){ var k=i/20;
      xKey(pos,t0+dur*k,[p[0]+emN("driftX",380)*k+Math.sin(k*8)*22,p[1]+emN("driftY",-120)*k+Math.cos(k*6)*14]);
      xKey(sc,t0+dur*k,[b.sc[0]*(1+(emN("scaleEnd",118)/100-1)*k),b.sc[1]*(1+(emN("scaleEnd",118)/100-1)*k)]);
      xKey(ro,t0+dur*k,b.rot+emN("persp",14)*k); } });
  if(emG("markers",true)){ emMarker(c,t0,"TrackX start","#22C3EE"); emMarker(c,t0+dur,"TrackX end","#22C3EE"); }
  emStatus(sel.length+" layer(s) tracked."); });
var trackxSurface=withUndo("TrackX Surface",function(){ var c=emComp();
  emAddShape(c,"roundedSquare","TrackX Surface Guide",c.width*0.42,c.height*0.55,c.width*0.24,"#334155");
  emStatus("Surface guide created."); });
var trackxReport=function(){ xReport("TrackX report",["Template index: "+emN("template",1),
  "Text: "+emG("text",""),"Duration: "+emN("dur",6)+"s",
  "Note: generated track; no Mocha planar solver."]); };


var __ov=null;
function emG(id,d){ if(__ov && __ov[id]!==undefined) return __ov[id];
  try{ var v=ui.get(id); return (v===null||v===undefined)?d:v; }catch(e){ return d; } }
var PRESETS_X=[{"name": "Default", "vals": {"template": 1, "textSize": 84.0, "dur": 6.0, "driftX": 380.0, "driftY": -120.0, "persp": 14.0, "scaleEnd": 118.0, "surface": true, "markers": true, "scope": 0}}, {"name": "Promo", "vals": {"template": 1, "textSize": 113.23, "dur": 7.551, "driftX": 487.586, "driftY": -164.714, "persp": 16.695, "scaleEnd": 167.981, "surface": true, "markers": true, "scope": 0}}, {"name": "Subtle", "vals": {"template": 1, "textSize": 70.585, "dur": 4.732, "driftX": 323.102, "driftY": -99.96, "persp": 12.222, "scaleEnd": 93.185, "surface": true, "markers": true, "scope": 0}}, {"name": "Bold", "vals": {"template": 0, "textSize": 126.128, "dur": 10.307, "driftX": 656.3, "driftY": -149.248, "persp": 21.24, "scaleEnd": 205.695, "surface": true, "markers": true, "scope": 0}}, {"name": "Soft Glow", "vals": {"template": 1, "textSize": 90.149, "dur": 5.598, "driftX": 444.754, "driftY": -138.996, "persp": 15.186, "scaleEnd": 126.956, "surface": true, "markers": true, "scope": 0}}, {"name": "Neon Night", "vals": {"template": 2, "textSize": 123.046, "dur": 8.322, "driftX": 575.137, "driftY": -169.938, "persp": 21.608, "scaleEnd": 139.507, "surface": true, "markers": true, "scope": 1}}, {"name": "Vintage Print", "vals": {"template": 0, "textSize": 87.68, "dur": 7.119, "driftX": 471.53, "driftY": -136.225, "persp": 15.894, "scaleEnd": 150.631, "surface": true, "markers": true, "scope": 0}}, {"name": "Clean Studio", "vals": {"template": 1, "textSize": 111.015, "dur": 7.583, "driftX": 399.795, "driftY": -140.059, "persp": 14.036, "scaleEnd": 117.131, "surface": false, "markers": false, "scope": 0}}, {"name": "High Energy", "vals": {"template": 2, "textSize": 139.243, "dur": 9.061, "driftX": 729.215, "driftY": -226.6, "persp": 22.59, "scaleEnd": 226.387, "surface": true, "markers": true, "scope": 1}}, {"name": "Dreamy", "vals": {"template": 0, "textSize": 78.66, "dur": 5.228, "driftX": 376.566, "driftY": -107.342, "persp": 12.114, "scaleEnd": 129.117, "surface": false, "markers": false, "scope": 0}}, {"name": "Mono Drama", "vals": {"template": 1, "textSize": 112.502, "dur": 6.243, "driftX": 494.604, "driftY": -141.942, "persp": 18.961, "scaleEnd": 140.889, "surface": true, "markers": true, "scope": 0}}, {"name": "Warm Sunset", "vals": {"template": 2, "textSize": 115.196, "dur": 8.152, "driftX": 416.418, "driftY": -159.493, "persp": 16.401, "scaleEnd": 148.724, "surface": false, "markers": false, "scope": 1}}, {"name": "Cool Tech", "vals": {"template": 0, "textSize": 98.451, "dur": 7.176, "driftX": 506.487, "driftY": -162.191, "persp": 21.765, "scaleEnd": 138.716, "surface": true, "markers": true, "scope": 0}}, {"name": "Maximum", "vals": {"template": 1, "textSize": 176.115, "dur": 12.184, "driftX": 720.553, "driftY": -206.22, "persp": 26.997, "scaleEnd": 249.006, "surface": false, "markers": false, "scope": 0}}];
var CTRL_IDS_X=["template", "text", "textSize", "textColor", "dur", "driftX", "driftY", "persp", "scaleEnd", "surface", "markers", "scope"];
var applyPresetX=withUndo("TrackX Preset",function(){
  var p=PRESETS_X[emN("presetChoice",1)]||PRESETS_X[0];
  __ov=p.vals; try{ trackxCreate(); } finally { __ov=null; }
  emStatus("Preset '"+p.name+"' applied."); });
var saveSettingsX=function(){ var s={}; CTRL_IDS_X.forEach(function(id){ s[id]=emG(id,null); });
  emSave("trackxSettings",s); emStatus("Settings saved ("+CTRL_IDS_X.length+" controls)."); };
var loadSettingsX=withUndo("TrackX Load",function(){ var s=emStore("trackxSettings",null);
  if(!s){ emStatus("No saved settings yet."); return; }
  __ov=s; try{ trackxCreate(); } finally { __ov=null; } emStatus("Saved settings loaded and applied."); });
var infoX=function(){ emInfo(); };
var reportX=function(){ var c=emComp(); var lines=["TrackX settings report",
  "Comp: "+c.name+" "+c.width+"x"+c.height+" @ "+Math.round(c.frameRate||30)+"fps"];
  CTRL_IDS_X.forEach(function(id){ lines.push(id+": "+JSON.stringify(emG(id,null))); });
  xReport("TrackX report",lines); };
var selectAllX=function(){ var c=emComp(); emSelectOnly(c,emAll(c)); emStatus(emAll(c).length+" layer(s) selected."); };
var deselectX=function(){ var c=emComp(); emSelectOnly(c,[]); emStatus("Selection cleared."); };
