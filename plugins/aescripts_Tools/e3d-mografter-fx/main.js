// E3D Mografter FX - independent AUREA panel implementation. Not affiliated with Fremox.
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



var buildMografter=withUndo("E3D Mografter FX Build",function(){ var c=emComp(); var gen=emN("generator",1);
  if(gen===5){ var words=String(emG("motext","MOGRAPH")).split("");
    words.forEach(function(ch,i){ emAddText(c,ch,"MoText "+ch,c.width/2+(i-(words.length-1)/2)*emN("textSize",96)*0.72,c.height/2,emN("textSize",96),emG("cloneColor","#FFD27A")); });
    emStatus(words.length+" MoText character layer(s) created."); return; }
  var src=emN("scope",0)===0?emSel(c,true):emAll(c);
  if(!src.length) throw new Error("Select a source layer to clone first.");
  var made=[];
  if(gen===4){ for(var i=0;i<Math.round(emN("countX",6)*emN("countY",4));i++){ var d=emDup(src[0]," fracture "+(i+1)); made.push(d); }
    xGrid(c,made,0,Math.round(emN("countX",6)),emN("spacing",190)*0.7,emN("spacing",190)*0.7,emN("radius",380),8);
  } else { var total=gen===0?Math.round(emN("countX",6)):Math.round(emN("countX",6)*emN("countY",4));
    for(var j=0;j<total;j++){ made.push(emDup(src[j%src.length]," clone "+(j+1))); }
    var mode=gen===0?3:(gen===2?1:(gen===3?2:0));
    xGrid(c,made,mode,Math.round(emN("countX",6)),emN("spacing",190),emN("spacing",190),emN("radius",380),gen===2?360/Math.max(1,total):0); }
  emStagger(c,made,emN("stagger",3),false,0);
  effectorMografter();
  emStatus(made.length+" clone/fracture layer(s) built."); });
var effectorMografter=withUndo("E3D Mografter FX Effector",function(){ var c=emComp();
  emAddNull(c,"Mografter Effector "+emN("effector",120)+"% falloff "+emN("falloff",65)+"%",c.width/2,c.height/2);
  emAddShape(c,"ring","Effector Falloff Guide",c.width/2,c.height/2,emN("radius",380)/3,"#FFCC00");
  emStatus("Effector null + falloff guide created."); });
var animMografter=withUndo("E3D Mografter FX Animate",function(){ var c=emComp();
  var sel=emSel(c,false); if(!sel.length) sel=emAll(c);
  xAnim(c,sel,3,emN("effector",120),emN("dur",1.1),emN("stagger",3),0);
  emStatus(sel.length+" layer(s) animated by effector preset."); });
var explodeMografter=withUndo("E3D Mografter FX Explode",function(){ var c=emComp();
  var sel=emSel(c,false); if(!sel.length) sel=emAll(c);
  var r=emRand(42);
  sel.forEach(function(l){ var p=emPos(l); var a=r()*Math.PI*2, d=emN("explode",260)*(0.4+r());
    var pos=emProp(l,"position"),ro=emProp(l,"rotation"),t0=c.time||0;
    xKey(pos,t0,[p[0],p[1]]); xKey(pos,t0+emN("dur",1.1),[p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d]);
    if(ro){ xKey(ro,t0,emVal(ro)||0); xKey(ro,t0+emN("dur",1.1),(emVal(ro)||0)+(r()-0.5)*240); } });
  emStatus(sel.length+" piece(s) exploded."); });


var __ov=null;
function emG(id,d){ if(__ov && __ov[id]!==undefined) return __ov[id];
  try{ var v=ui.get(id); return (v===null||v===undefined)?d:v; }catch(e){ return d; } }
var PRESETS_X=[{"name": "Default", "vals": {"generator": 1, "countX": 6.0, "countY": 4.0, "spacing": 190.0, "radius": 380.0, "effector": 120.0, "falloff": 65.0, "explode": 260.0, "textSize": 96.0, "stagger": 3.0, "dur": 1.1, "scope": 0}}, {"name": "Promo", "vals": {"generator": 1, "countX": 7.681, "countY": 4.587, "spacing": 219.18, "radius": 484.913, "effector": 158.107, "falloff": 84.018, "explode": 291.779, "textSize": 115.428, "stagger": 3.558, "dur": 1.175, "scope": 0}}, {"name": "Subtle", "vals": {"generator": 1, "countX": 5.72, "countY": 3.272, "spacing": 166.929, "radius": 299.922, "effector": 99.198, "falloff": 58.955, "explode": 201.481, "textSize": 84.869, "stagger": 2.399, "dur": 1.095, "scope": 0}}, {"name": "Bold", "vals": {"generator": 0, "countX": 7.973, "countY": 6.608, "spacing": 245.069, "radius": 531.033, "effector": 208.994, "falloff": 100.0, "explode": 411.141, "textSize": 135.143, "stagger": 4.343, "dur": 1.6, "scope": 0}}, {"name": "Soft Glow", "vals": {"generator": 1, "countX": 6.646, "countY": 4.203, "spacing": 228.379, "radius": 386.615, "effector": 129.034, "falloff": 72.88, "explode": 249.874, "textSize": 97.467, "stagger": 3.399, "dur": 1.272, "scope": 0}}, {"name": "Neon Night", "vals": {"generator": 2, "countX": 10.015, "countY": 6.391, "spacing": 254.817, "radius": 542.776, "effector": 147.844, "falloff": 86.071, "explode": 346.543, "textSize": 158.512, "stagger": 4.402, "dur": 1.279, "scope": 1}}, {"name": "Vintage Print", "vals": {"generator": 0, "countX": 6.546, "countY": 4.354, "spacing": 232.402, "radius": 475.571, "effector": 145.685, "falloff": 82.733, "explode": 315.082, "textSize": 94.941, "stagger": 3.154, "dur": 1.342, "scope": 0}}, {"name": "Clean Studio", "vals": {"generator": 1, "countX": 7.771, "countY": 5.207, "spacing": 184.641, "radius": 413.799, "effector": 141.475, "falloff": 88.206, "explode": 256.177, "textSize": 113.744, "stagger": 3.98, "dur": 1.418, "scope": 0}}, {"name": "High Energy", "vals": {"generator": 2, "countX": 9.137, "countY": 6.641, "spacing": 338.031, "radius": 537.763, "effector": 184.938, "falloff": 96.717, "explode": 396.474, "textSize": 134.626, "stagger": 4.153, "dur": 1.89, "scope": 1}}, {"name": "Dreamy", "vals": {"generator": 0, "countX": 6.355, "countY": 4.499, "spacing": 208.29, "radius": 332.622, "effector": 106.182, "falloff": 66.907, "explode": 225.015, "textSize": 92.549, "stagger": 2.623, "dur": 1.11, "scope": 0}}, {"name": "Mono Drama", "vals": {"generator": 1, "countX": 8.1, "countY": 4.569, "spacing": 264.531, "radius": 493.503, "effector": 158.988, "falloff": 68.002, "explode": 320.669, "textSize": 105.293, "stagger": 3.21, "dur": 1.597, "scope": 0}}, {"name": "Warm Sunset", "vals": {"generator": 2, "countX": 7.417, "countY": 4.841, "spacing": 228.167, "radius": 487.626, "effector": 160.89, "falloff": 80.06, "explode": 318.078, "textSize": 110.636, "stagger": 3.802, "dur": 1.546, "scope": 1}}, {"name": "Cool Tech", "vals": {"generator": 0, "countX": 9.297, "countY": 5.772, "spacing": 251.253, "radius": 597.51, "effector": 154.986, "falloff": 85.35, "explode": 340.246, "textSize": 125.663, "stagger": 3.921, "dur": 1.656, "scope": 0}}, {"name": "Maximum", "vals": {"generator": 1, "countX": 10.767, "countY": 6.48, "spacing": 402.486, "radius": 697.839, "effector": 193.747, "falloff": 100.0, "explode": 388.882, "textSize": 165.583, "stagger": 4.302, "dur": 1.746, "scope": 0}}];
var CTRL_IDS_X=["generator", "countX", "countY", "spacing", "radius", "effector", "falloff", "explode", "motext", "textSize", "cloneColor", "stagger", "dur", "scope"];
var applyPresetX=withUndo("E3D Mografter FX Preset",function(){
  var p=PRESETS_X[emN("presetChoice",1)]||PRESETS_X[0];
  __ov=p.vals; try{ buildMografter(); } finally { __ov=null; }
  emStatus("Preset '"+p.name+"' applied."); });
var saveSettingsX=function(){ var s={}; CTRL_IDS_X.forEach(function(id){ s[id]=emG(id,null); });
  emSave("e3d-mografter-fxSettings",s); emStatus("Settings saved ("+CTRL_IDS_X.length+" controls)."); };
var loadSettingsX=withUndo("E3D Mografter FX Load",function(){ var s=emStore("e3d-mografter-fxSettings",null);
  if(!s){ emStatus("No saved settings yet."); return; }
  __ov=s; try{ buildMografter(); } finally { __ov=null; } emStatus("Saved settings loaded and applied."); });
var infoX=function(){ emInfo(); };
var reportX=function(){ var c=emComp(); var lines=["E3D Mografter FX settings report",
  "Comp: "+c.name+" "+c.width+"x"+c.height+" @ "+Math.round(c.frameRate||30)+"fps"];
  CTRL_IDS_X.forEach(function(id){ lines.push(id+": "+JSON.stringify(emG(id,null))); });
  xReport("E3D Mografter FX report",lines); };
var selectAllX=function(){ var c=emComp(); emSelectOnly(c,emAll(c)); emStatus(emAll(c).length+" layer(s) selected."); };
var deselectX=function(){ var c=emComp(); emSelectOnly(c,[]); emStatus("Selection cleared."); };
