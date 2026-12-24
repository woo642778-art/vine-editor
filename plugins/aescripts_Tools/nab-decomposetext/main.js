// DecomposeText - independent AUREA panel. Not affiliated with nab.

function withUndo(name, fn) {
  return function () {
    try { app.beginUndoGroup(name); } catch (e) {}
    try { fn(); } catch (err) {
      try { ui.alert(String(err && err.message ? err.message : err)); } catch (e2) {}
    } finally { try { app.endUndoGroup(); } catch (e3) {} }
  };
}
function b1Comp() { var c = app.project && app.project.activeItem;
  if (!c) throw new Error("Open a composition first."); return c; }
function b1All(c) {
  if (c.allLayers) return c.allLayers.slice();
  if (c.layers && c.layers.toArray) return c.layers.toArray();
  var out = []; for (var i = 1; i <= (c.numLayers || 0); i++) out.push(c.layer(i));
  return out;
}
function b1Sel(c, need) { var s = (c.selectedLayers || []).slice();
  if (need && !s.length) throw new Error("Select at least one layer first."); return s; }
function b1Status(m) { try { ui.setText("status", m); } catch (e) {} }
function b1Toast(m) { try { ui.toast(m); } catch (e) {} }
function b1Get(id, d) { try { var v = ui.get(id);
  return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function b1Num(id, d) { var v = Number(b1Get(id, d)); return isFinite(v) ? v : d; }
function b1Clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function b1Pad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
function b1Store(k, d) { try { var v = storage.get(k);
  return (v === null || v === undefined) ? d : v; } catch (e) { return d; } }
function b1Save(k, v) { try { storage.set(k, v); } catch (e) {} }
function b1Copy(t) { try { clipboard.writeText(String(t)); return true; }
  catch (e) { return false; } }
function b1HexRgb(hex) {
  var h = String(hex || "#000000").split("#").join("");
  if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
  return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255,
          parseInt(h.substring(4,6),16)/255];
}
function b1Rand(seed) {
  var s = Math.floor(Math.abs(seed || 1)) % 2147483647; if (s <= 0) s += 2147483646;
  return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
}
function b1Props(l) {
  var names = ["position","scale","rotation","opacity","anchorPoint"], out = [];
  for (var i = 0; i < names.length; i++) {
    var p = null;
    try { p = l[names[i]] || (l.property ? l.property(names[i]) : null); } catch (e) {}
    if (p && p.setValueAtTime) out.push([names[i], p]);
  }
  return out;
}
function b1Prop(l, name) { var ps = b1Props(l);
  for (var i = 0; i < ps.length; i++) if (ps[i][0] === name) return ps[i][1];
  return null; }
function b1Val(p, t) { try { return (t === undefined) ? p.value : p.valueAtTime(t); }
  catch (e) { return null; } }
function b1Vec(v, d) {
  if (Array.isArray(v)) return [Number(v[0]) || 0, Number(v[1]) || 0, Number(v[2]) || 0];
  if (typeof v === "number") return [v, v, v];
  return d || [0, 0, 0];
}
function b1Pos(l) { var p = b1Prop(l, "position");
  return p ? b1Vec(b1Val(p)) : [0, 0, 0]; }
function b1SetPos(l, x, y) { var p = b1Prop(l, "position");
  if (p) { try { p.setValue([x, y]); } catch (e) {} } }
function b1Size(l, c) {
  var w = Number(l.width) || 0, h = Number(l.height) || 0;
  if (!w || !h) { w = c.width / 4; h = c.height / 4; }
  var sc = b1Vec(b1Val(b1Prop(l, "scale") || {}), [100, 100]);
  return [w * Math.abs(sc[0]) / 100, h * Math.abs(sc[1]) / 100];
}
function b1Keys(p) { try { return p.numKeys || 0; } catch (e) { return 0; } }
function b1TextOf(l) {
  try { var v = l.sourceText.value;
    if (v && typeof v === "object") return String(v.text || "");
    if (typeof v === "string") return v; } catch (e) {}
  return "";
}
function b1SetText(l, text) {
  try { var v = l.sourceText.value;
    if (v && typeof v === "object") {
      var d = JSON.parse(JSON.stringify(v)); d.text = text; l.sourceText.setValue(d);
    } else l.sourceText.setValue(text);
    return true; } catch (e) { return false; }
}
function b1IsText(l) { return l.type === "text" || !!l.sourceText; }
function b1Timecode(t, fps) {
  var f = Math.round((t - Math.floor(t)) * fps), s = Math.floor(t) % 60,
      m = Math.floor(t/60) % 60, h = Math.floor(t/3600);
  return b1Pad(h,2) + ":" + b1Pad(m,2) + ":" + b1Pad(s,2) + ":" + b1Pad(f,2);
}
function b1Lines(text) {
  return String(text || "").split(String.fromCharCode(10)).map(function (s) { return s.trim(); })
    .filter(function (s) { return s.length > 0; });
}
function b1AddNull(c, name, x, y) { var l = c.layers.addNull(false); l.name = name;
  b1SetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y);
  return l; }
function b1AddText(c, text, name, x, y, size, color) {
  var l = c.layers.addText(text); l.name = name || text.substring(0, 40);
  try { l.fontSize = size || 48; } catch (e) {}
  try { if (color) l.fillColor = color; } catch (e2) {}
  b1SetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y);
  return l;
}
function b1AddShape(c, kind, name, x, y, scale, color) {
  var l = c.layers.addShape(kind || "roundedSquare"); l.name = name;
  b1SetPos(l, x === undefined ? c.width/2 : x, y === undefined ? c.height/2 : y);
  var sc = b1Prop(l, "scale");
  if (sc && scale) { try { sc.setValue([scale, scale]); } catch (e) {} }
  try { if (color) l.fillColor = color; } catch (e2) {}
  return l;
}
function b1AddSolid(c, name, color, w, h, x, y) {
  var l = c.layers.addSolid(b1HexRgb(color || "#808080"), name,
    Math.round(w || c.width), Math.round(h || c.height));
  if (x !== undefined) b1SetPos(l, x, y); return l;
}
function b1Dup(l, suffix) { var d = l.duplicate();
  if (suffix) { try { d.name = l.name + suffix; } catch (e) {} } return d; }
function b1Shift(l, dt) {
  try { l.startTime = (l.startTime || 0) + dt; } catch (e) {}
  try { l.inPoint = l.inPoint + dt; l.outPoint = l.outPoint + dt; } catch (e2) {}
}
function b1Info() {
  var c = b1Comp(), all = b1All(c), sel = b1Sel(c), keys = 0;
  sel.forEach(function (l) { b1Props(l).forEach(function (p) {
    keys += b1Keys(p[1]); }); });
  b1Status(c.name + " " + c.width + "x" + c.height + " @ " +
    Math.round(c.frameRate || 30) + "fps, " + all.length + " layers, " +
    sel.length + " selected, " + keys + " keys on selection, playhead " +
    b1Timecode(c.time || 0, c.frameRate || 30) + ".");
}

var dtCreated=[];
function dtPieces(text){
  var mode=b1Num("dtSplit",0), pieces=[];
  if(mode===2) pieces=text.split(String.fromCharCode(10));
  else if(mode===1) pieces=text.split(" ");
  else pieces=text.split("");
  if(b1Get("dtSkipSpaces",true))
    pieces=pieces.filter(function(p){ return p.trim().length>0; });
  return pieces;
}
function dtSource(c){
  var sel=b1Sel(c,true).filter(function(l){ return b1IsText(l); });
  if(!sel.length) throw new Error("Select a text layer first.");
  return sel[0];
}
var dtPreview=withUndo("DecomposeText Preview",function(){
  var c=b1Comp(), src=dtSource(c), pieces=dtPieces(b1TextOf(src));
  b1Status(pieces.length+" "+["characters","words","lines"][b1Num("dtSplit",0)]+
    " in \""+b1TextOf(src).substring(0,40)+"\"");
});
var dtGo=withUndo("DecomposeText",function(){
  var c=b1Comp(), src=dtSource(c), text=b1TextOf(src);
  var pieces=dtPieces(text), mode=b1Num("dtMode",0);
  var pos=b1Pos(src), size=48;
  try{ size=src.fontSize||48; }catch(e){}
  dtCreated=[];
  var parent=null;
  if(b1Get("dtParentNull",false)) parent=b1AddNull(c,src.name+"_decomposed",pos[0],pos[1]);
  pieces.forEach(function(piece,i){
    var layer;
    if(mode===0){
      layer=b1Dup(src,"_"+b1Pad(i+1,3));
      b1SetText(layer,piece);
    } else {
      var advance=size*0.62;
      layer=b1AddText(c,piece,b1Get("dtPrefix","")+piece,
        pos[0]+(i-(pieces.length-1)/2)*advance*(b1Num("dtSplit",0)===0?1:2.2),
        pos[1]+(b1Num("dtSplit",0)===2?i*size*1.25:0),size,null);
    }
    try{ layer.labelColor=b1Get("dtColor","#FFD166"); }catch(e){}
    if(parent){ try{ layer.parent=parent; }catch(e2){} }
    dtCreated.push(layer);
  });
  if(b1Get("dtHideOriginal",true)){ try{ src.enabled=false; }catch(e){} }
  b1Status("Decomposed into "+dtCreated.length+" layers ("+
    (mode===0?"original position":"approximated position")+").");
});
var dtStaggerFn=withUndo("DecomposeText Stagger",function(){
  var c=b1Comp(), fd=c.frameDuration||(1/(c.frameRate||30));
  var layers=dtCreated.length?dtCreated:b1Sel(c,true);
  var order=layers.map(function(l,i){ return i; });
  if(b1Num("dtOrder",0)===1) order.reverse();
  if(b1Num("dtOrder",0)===2){
    var rnd=b1Rand(b1Num("dtSeed",7));
    order.sort(function(){ return rnd()-0.5; });
  }
  order.forEach(function(li,k){
    b1Shift(layers[li],k*b1Num("dtStagger",2)*fd);
    var p=b1Pos(layers[li]);
    b1SetPos(layers[li],p[0],p[1]+b1Num("dtRise",0));
  });
  b1Status("Staggered "+layers.length+" layers by "+b1Num("dtStagger",2)+" frames.");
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
(function(){ var __orig=b1Info; b1Info=function(){ __orig(); __vdAct("text","DecomposeText Comp Info"); }; })();
(function(){ var __orig=dtPreview; dtPreview=function(){ __orig(); __vdAct("text","DecomposeText Preview Count"); }; })();
