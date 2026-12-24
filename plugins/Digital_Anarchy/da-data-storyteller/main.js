// Data Storyteller - independent AUREA panel. Not affiliated with Digital Anarchy.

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

var dsBuilt=[];
function dsParseData(){
  return b1Lines(b1Get("dsData","")).map(function(line){
    var parts=line.split(":");
    return {label:(parts[0]||"").trim(), value:parseFloat(parts[1])||0};
  }).filter(function(r){ return r.label.length>0; });
}
var dsParse=withUndo("Data Storyteller Parse",function(){
  var rows=dsParseData(), max=0;
  rows.forEach(function(r){ max=Math.max(max,r.value); });
  b1Status(rows.length+" data rows, max value "+max+": "+
    rows.map(function(r){ return r.label+"="+r.value; }).join(", "));
});
var dsBuild=withUndo("Data Storyteller Build",function(){
  var c=b1Comp(), rows=dsParseData(), max=1, type=b1Num("dsChart",0);
  rows.forEach(function(r){ max=Math.max(max,r.value); });
  dsBuilt=[];
  var baseY=c.height*0.82, maxH=b1Num("dsMaxHeight",420),
      bw=b1Num("dsBarWidth",56), gap=bw*0.7;
  var totalW=rows.length*(bw+gap)-gap, startX=c.width/2-totalW/2+bw/2;
  rows.forEach(function(r,i){
    var h=maxH*r.value/max, x=startX+i*(bw+gap);
    var color=i%2===0?b1Get("dsColorA","#2E6BE6"):b1Get("dsColorB","#FF8C42");
    var shape;
    if(type===2){
      shape=b1AddShape(c,"ellipse",r.label+"_slice",c.width/2,c.height/2,
        40+120*r.value/max,b1HexRgb(color));
    } else if(type===3){
      shape=b1AddShape(c,"ellipse",r.label+"_pin",x,baseY-h,26,b1HexRgb(color));
    } else {
      shape=b1AddSolid(c,r.label+"_bar",color,bw,Math.max(h,4),x,baseY-h/2);
    }
    dsBuilt.push(shape);
    if(b1Get("dsLabels",true))
      b1AddText(c,r.label,r.label+"_label",x,baseY+34,b1Num("dsLabelSize",28),[1,1,1]);
    if(b1Get("dsValues",true))
      b1AddText(c,String(r.value),r.label+"_value",x,baseY-h-18,
        b1Num("dsLabelSize",28),[1,1,1]);
  });
  b1Status("Built "+["bar chart","line chart","pie chart","map pins"][type]+
    " with "+rows.length+" entries.");
});
var dsAnimate=withUndo("Data Storyteller Animate",function(){
  var c=b1Comp(), fd=c.frameDuration||(1/(c.frameRate||30));
  var layers=dsBuilt.length?dsBuilt:b1Sel(c,true);
  layers.forEach(function(l,i){
    b1Shift(l,i*b1Num("dsStagger",6)*fd);
    var sc=b1Prop(l,"scale");
    if(sc&&sc.setValueAtTime){
      var t0=c.time||0, dur=b1Num("dsDuration",1.5);
      try{
        sc.setValueAtTime(t0,[100,0]);
        sc.setValueAtTime(t0+dur,[100,100]);
      }catch(e){}
    }
  });
  b1Status("Reveal animated over "+b1Num("dsDuration",1.5)+"s, easing "+
    ["Linear","Ease Out","Ease In Out","Bounce"][b1Num("dsEase",0)]+".");
});
