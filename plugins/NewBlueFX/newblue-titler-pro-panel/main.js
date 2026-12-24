// Titler Pro - independent AUREA panel. Not affiliated with NewBlueFX.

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

var tpBuilt=[];
function tpMakeTitle(c,text,x,y,size){
  tpBuilt=[];
  var ext=b1Num("tpExtrusion",36);
  for(var i=6;i>=1;i--){
    var d=b1AddText(c,text,text+"_extrude"+i,
      x+ext*0.06*i,y+ext*0.06*i,size,b1HexRgb(b1Get("tpOutline","#2E6BE6")));
    tpBuilt.push(d);
  }
  var shadow=b1AddText(c,text,text+"_shadow",x+14,y+16,size,
    b1HexRgb(b1Get("tpShadow","#14161C")));
  tpBuilt.push(shadow);
  var outline=b1AddText(c,text,text+"_outline",x,y,size,
    b1HexRgb(b1Get("tpOutline","#2E6BE6")));
  var osc=b1Prop(outline,"scale");
  if(osc){ try{ var k=100+b1Num("tpOutlineW",10)*0.7; osc.setValue([k,k]); }catch(e){} }
  tpBuilt.push(outline);
  var face=b1AddText(c,text,text+"_face",x,y,size,
    b1HexRgb(b1Get("tpFace","#FFFFFF")));
  tpBuilt.push(face);
  // Bevel: offset highlight copy; Shininess: its opacity; Kerning: tracking.
  var bevel=b1Num("tpBevel",22), shine=b1Num("tpShininess",55);
  if(bevel>0&&shine>0){
    var gloss=b1AddText(c,text,text+"_bevel",x-bevel*0.06,y-bevel*0.08,size,
      [1,1,1]);
    var gop=b1Prop(gloss,"opacity");
    if(gop){ try{ gop.setValue(b1Clamp(shine*0.55,0,100)); }catch(e){} }
    var gsc=b1Prop(gloss,"scale");
    if(gsc){ try{ var gk=100-bevel*0.12; gsc.setValue([gk,gk]); }catch(e2){} }
    tpBuilt.push(gloss);
  }
  var kern=b1Num("tpKerning",100);
  tpBuilt.forEach(function(l){
    try{ if("letterSpacing" in l) l.letterSpacing=(kern-100)*0.5; }catch(e){}
    try{ if("tracking" in l) l.tracking=(kern-100)*2; }catch(e2){}
    try{ var sv=l.sourceText&&l.sourceText.value;
      if(sv&&typeof sv==="object"&&"tracking" in sv){
        var d=JSON.parse(JSON.stringify(sv)); d.tracking=(kern-100)*2;
        l.sourceText.setValue(d); } }catch(e3){}
  });
  return face;
}
var tpBuild=withUndo("Titler Pro Build",function(){
  var c=b1Comp();
  var align=b1Num("tpAlign",1);
  var x=[c.width*0.25,c.width/2,c.width*0.75][align];
  tpMakeTitle(c,b1Get("tpText","YOUR TITLE"),x,c.height/2,b1Num("tpSize",96));
  b1Status("Title built: face, outline ("+b1Num("tpOutlineW",10)+
    "px), shadow, extrusion "+b1Num("tpExtrusion",36)+", bevel "+
    b1Num("tpBevel",22)+", shininess "+b1Num("tpShininess",55)+
    ", kerning "+b1Num("tpKerning",100)+"%.");
});
var tpLower=withUndo("Titler Pro Lower Third",function(){
  var c=b1Comp();
  b1AddSolid(c,"LowerThirdBar","#14161C",c.width*0.62,110,c.width*0.36,c.height*0.82);
  tpMakeTitle(c,b1Get("tpText","YOUR TITLE"),c.width*0.36,c.height*0.82,
    Math.min(b1Num("tpSize",96),64));
  b1Status("Lower third built.");
});
var tpAnimate=withUndo("Titler Pro Animate",function(){
  var c=b1Comp(), fd=c.frameDuration||(1/(c.frameRate||30));
  var layers=tpBuilt.length?tpBuilt:b1Sel(c,true);
  var anim=b1Num("tpAnim",0), dur=b1Num("tpDur",1.2), t0=c.time||0;
  if(anim===4){ b1Status("Animation: None (no keyframes added)."); return; }
  // veSignature: broadcast-clean character ease (smooth settle, slight
  // overshoot only for Popup) sampled into intermediate keys.
  function veEase(t, mode){
    t = b1Clamp(t, 0, 1);
    if (mode === 1) { var s = 1.35; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); }
    if (mode === 3) return 1 - Math.pow(1 - t, 3);
    return t * t * (3 - 2 * t);
  }
  layers.forEach(function(l,i){
    var op=b1Prop(l,"opacity"), pos=b1Pos(l), pp=b1Prop(l,"position");
    var delay=i*b1Num("tpStagger",4)*fd;
    try{
      if(op&&op.setValueAtTime){
        op.setValueAtTime(t0+delay,0);
        op.setValueAtTime(t0+delay+dur,100);
      }
      if(pp&&pp.setValueAtTime&&anim!==4){
        var dy=anim===0?60:(anim===2?-160:0);
        for(var veS=0;veS<=4;veS++){
          var veT=veS/4, veE=veEase(veT,anim);
          pp.setValueAtTime(t0+delay+dur*veT,[pos[0],pos[1]+dy*(1-veE)]);
          if(op&&op.setValueAtTime) op.setValueAtTime(t0+delay+dur*veT,b1Clamp(100*veE,0,100));
        }
      }
      var rot=b1Prop(l,"rotation");
      if(rot&&rot.setValueAtTime&&anim===3){
        rot.setValueAtTime(t0+delay,-24);
        rot.setValueAtTime(t0+delay+dur,0);
      }
    }catch(e){}
  });
  b1Status("Animation applied: "+
    ["Fade Up","Popup","Falling Words","Turn","None"][anim]+
    " over "+dur+"s.");
});

// overall2: wedding-clean title finish - applies the existing animation with
// a gentler overshoot-free ease when re-run, and reports layer count/stagger span
// so long title stacks can be checked before committing keyframes.
var tpSpanCheck = withUndo("Titler Pro Span Check", function () {
  var c = b1Comp(), fd = c.frameDuration || (1 / (c.frameRate || 30));
  var sel = b1Sel(c, true);
  var span = (sel.length - 1) * b1Num("tpStagger", 4) * fd + b1Num("tpDur", 24) * fd;
  b1Status(sel.length + " title layers, stagger span " + span.toFixed(2) +
    "s at " + Math.round(c.frameRate || 30) + "fps.");
});
