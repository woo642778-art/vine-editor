// CI Move Anchor - independent AUREA panel. Not affiliated with Creative Impatience.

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

function maLayers(c){ return b1Num("maScope",0)===1 ? b1All(c) : b1Sel(c,true); }
function maSet(l,nx,ny){
  var ap=b1Prop(l,"anchorPoint"); if(!ap) return false;
  var old=b1Vec(b1Val(ap),[0,0]), pos=b1Pos(l);
  try{ ap.setValue([nx,ny]);
    if(b1Get("maKeepPath",true)) b1SetPos(l,pos[0]+(nx-old[0]),pos[1]+(ny-old[1]));
    return true; }catch(e){ return false; }
}
var maMove=withUndo("CI Move Anchor",function(){
  var c=b1Comp(), idx=b1Num("maPoint",0), n=0;
  var fx=[0.5,0,0.5,1,0,1,0,0.5,1][idx], fy=[0.5,0,0,0,0.5,0.5,1,1,1][idx];
  maLayers(c).forEach(function(l){ var s=b1Size(l,c);
    if(maSet(l,fx*s[0],fy*s[1])) n++; });
  b1Status("Anchor moved on "+n+" layer(s), animation path "+
    (b1Get("maKeepPath",true)?"retained.":"not compensated."));
});
var maCenter=withUndo("CI Center Anchor",function(){
  var c=b1Comp(), n=0;
  maLayers(c).forEach(function(l){ var s=b1Size(l,c);
    if(maSet(l,s[0]/2,s[1]/2)) n++; });
  b1Status("Centered anchors on "+n+" layers.");
});
var maCustom=withUndo("CI Anchor Custom",function(){
  var c=b1Comp(), n=0;
  maLayers(c).forEach(function(l){
    if(maSet(l,b1Num("maX",0),b1Num("maY",0))) n++; });
  b1Status("Anchor set to ("+b1Num("maX",0)+", "+b1Num("maY",0)+") on "+n+" layers.");
});
var maPercent=withUndo("CI Anchor Percent",function(){
  var c=b1Comp(), n=0;
  maLayers(c).forEach(function(l){ var s=b1Size(l,c);
    if(maSet(l,s[0]*b1Num("maPctX",50)/100,s[1]*b1Num("maPctY",50)/100)) n++; });
  b1Status("Anchor set by percent on "+n+" layers.");
});
function maNudge(dx,dy){
  var c=b1Comp(), step=b1Num("maStep",10), n=0;
  maLayers(c).forEach(function(l){
    var old=b1Vec(b1Val(b1Prop(l,"anchorPoint")),[0,0]);
    if(maSet(l,old[0]+dx*step,old[1]+dy*step)) n++; });
  b1Status("Nudged anchors on "+n+" layers by "+step+"px.");
}
var maLeft=withUndo("CI Nudge L",function(){ maNudge(-1,0); });
var maRight=withUndo("CI Nudge R",function(){ maNudge(1,0); });
var maUp=withUndo("CI Nudge U",function(){ maNudge(0,-1); });
var maDown=withUndo("CI Nudge D",function(){ maNudge(0,1); });
var maReport=withUndo("CI Anchor Report",function(){
  var c=b1Comp();
  b1Status(maLayers(c).slice(0,6).map(function(l){
    var a=b1Vec(b1Val(b1Prop(l,"anchorPoint")),[0,0]), s=b1Size(l,c);
    return l.name+" anchor ("+Math.round(a[0])+","+Math.round(a[1])+") size "+
      Math.round(s[0])+"x"+Math.round(s[1]); }).join(" | "));
});
