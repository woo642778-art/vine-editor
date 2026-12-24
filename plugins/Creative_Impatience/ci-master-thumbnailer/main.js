// CI Master Thumbnailer - independent AUREA panel. Not affiliated with Creative Impatience.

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

var mtLastList="";
function mtLayers(c){
  return b1Num("mtSource",0)===1 ? b1All(c) : b1Sel(c,false);
}
var mtMake=withUndo("CI Master Thumbnailer",function(){
  var c=b1Comp(), layers=mtLayers(c), count=b1Num("mtCount",12), n=0;
  var scale=b1Num("mtScale",25);
  for(var i=0;i<Math.min(count,Math.max(layers.length,1));i++){
    var src=layers[i%Math.max(layers.length,1)];
    if(!src) break;
    var d=b1Dup(src,"_thumb");
    var sc=b1Prop(d,"scale"); if(sc){ try{ sc.setValue([scale,scale]); }catch(e){} }
    var cols=b1Num("mtCols",4), gap=b1Num("mtGap",24);
    b1SetPos(d,120+(i%cols)*(c.width*scale/100+gap),
               120+Math.floor(i/cols)*(c.height*scale/100+gap));
    if(b1Get("mtLabels",true))
      b1AddText(c,src.name,src.name+"_label",
        120+(i%cols)*(c.width*scale/100+gap),
        150+Math.floor(i/cols)*(c.height*scale/100+gap)+c.height*scale/100,
        b1Num("mtLabelSize",24),[1,1,1]);
    n++;
  }
  b1Status("Made "+n+" thumbnails at "+scale+"% scale.");
});
var mtGrid=withUndo("CI Thumbnail Grid",function(){
  var c=b1Comp();
  b1AddSolid(c,"Thumbnail Background",b1Get("mtBg","#14161C"),c.width,c.height,c.width/2,c.height/2);
  b1Status("Contact-sheet background added ("+b1Num("mtCols",4)+" columns, "+
    b1Num("mtGap",24)+"px gap). Run Make Thumbnails to populate it.");
});
function mtBuildList(c){
  var count=b1Num("mtCount",12), start=b1Num("mtStart",0),
      interval=b1Num("mtInterval",1), lines=[];
  for(var i=0;i<count;i++){
    var t=start+i*interval, name="";
    var mode=b1Num("mtNaming",0);
    if(mode===1) name=b1Get("mtPrefix","thumb_")+b1Pad(i+1,3);
    else if(mode===2) name=b1Get("mtPrefix","thumb_")+b1Timecode(t,c.frameRate||30).split(":").join("-");
    else name=b1Get("mtPrefix","thumb_")+(mtLayers(c)[i]||{}).name;
    lines.push(name+" @ "+t.toFixed(2)+"s ("+b1Timecode(t,c.frameRate||30)+")");
  }
  return lines.join(String.fromCharCode(10));
}
var mtList=withUndo("CI Thumbnail List",function(){
  mtLastList=mtBuildList(b1Comp()); b1Save("mtList",mtLastList);
  b1Status("Frame list built: "+mtLastList.split(String.fromCharCode(10)).length+" thumbnails from "+
    b1Num("mtStart",0)+"s every "+b1Num("mtInterval",1)+"s.");
});
var mtCopy=withUndo("CI Thumbnail Copy",function(){
  if(!mtLastList) mtLastList=String(b1Store("mtList",""));
  b1Status(b1Copy(mtLastList)?"Thumbnail list copied.":"Build the list first.");
});
var mtSheet=withUndo("CI Contact Sheet",function(){
  var c=b1Comp();
  b1AddSolid(c,"Contact Sheet BG",b1Get("mtBg","#14161C"),c.width,c.height,c.width/2,c.height/2);
  mtMake();
});
