
// Sound Effects - independent MOGRT-style template panel (AureaScript, no regular expressions)
// Template entry: [name, layout, anim, motif, [primary,accent,bg,text], sizeRatio, align]
var TPL_CATALOG = [["Whoosh Fast", "cue", "bounce", "none", ["#5E1D1D", "#FF8A3B", "#2E0B0B", "#FFF3E6"], 1.22, "right"], ["Whoosh Soft", "cue", "scalePop", "diagonal", ["#641220", "#E0AAFF", "#2B0A10", "#FFFFFF"], 0.88, "center"], ["Whoosh Reverse", "cue", "slideUp", "frame", ["#F5F0E6", "#101820", "#E8E0CE", "#101820"], 0.85, "left"], ["Hit Impact", "cue", "bounce", "circles", ["#0B3954", "#FF6663", "#06222F", "#FFFFFF"], 1.22, "center"], ["Hit Boom", "cue", "blurIn", "lines", ["#283618", "#DDA15E", "#161F0E", "#FEFAE0"], 1.11, "center"], ["Riser Tension", "cue", "spinIn", "blocks", ["#073B4C", "#FFD166", "#04222D", "#FFFFFF"], 1.23, "left"], ["Riser Whoosh", "cue", "blurIn", "blocks", ["#F5F0E6", "#101820", "#E8E0CE", "#101820"], 1.01, "center"], ["Downlifter", "cue", "slideLeft", "frame", ["#FFFFFF", "#FF3B6B", "#14101C", "#FFFFFF"], 1.16, "left"], ["Glitch Burst", "cue", "maskReveal", "underline", ["#F5F0E6", "#101820", "#E8E0CE", "#101820"], 0.89, "right"], ["Glitch Stutter", "cue", "typewriter", "ring", ["#FFD23B", "#101820", "#101820", "#FFFFFF"], 0.8, "left"], ["UI Click", "cue", "maskReveal", "circles", ["#3B1D5E", "#B36BFF", "#180B2E", "#FFFFFF"], 0.89, "right"], ["UI Pop", "cue", "blurIn", "dots", ["#283618", "#DDA15E", "#161F0E", "#FEFAE0"], 0.91, "left"], ["UI Swipe", "cue", "bounce", "lines", ["#FFFFFF", "#FF3B6B", "#14101C", "#FFFFFF"], 1.22, "right"], ["Notification", "cue", "blurIn", "bar", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 0.81, "center"], ["Camera Shutter", "cue", "slideUp", "blocks", ["#073B4C", "#FFD166", "#04222D", "#FFFFFF"], 1.15, "left"], ["Record Scratch", "cue", "blurIn", "circles", ["#101820", "#FFD23B", "#0B0E14", "#FFFFFF"], 1.01, "left"], ["Vinyl Stop", "cue", "tracking", "blocks", ["#1E3A2F", "#2EE6A8", "#0C1F18", "#F5F0E6"], 1.14, "center"], ["Tape Rewind", "cue", "spinIn", "ring", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 1.13, "center"], ["Laser Zap", "cue", "typewriter", "bar", ["#3D348B", "#F7B801", "#1D1947", "#FFFFFF"], 0.9, "center"], ["Power Up", "cue", "slideUp", "bar", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 0.95, "left"], ["Power Down", "cue", "slideLeft", "diagonal", ["#2B2D42", "#EF233C", "#14151F", "#EDF2F4"], 1.06, "right"], ["Sparkle Chime", "cue", "fade", "lines", ["#22223B", "#C9ADA7", "#12121F", "#F2E9E4"], 0.77, "left"], ["Coin Pickup", "cue", "blurIn", "lines", ["#0F2B46", "#3BD1FF", "#081826", "#FFFFFF"], 0.81, "center"], ["Error Buzz", "cue", "spinIn", "dots", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 1.03, "right"], ["Success Ding", "cue", "tracking", "diagonal", ["#0B3954", "#FF6663", "#06222F", "#FFFFFF"], 0.94, "left"], ["Alarm Beep", "cue", "slideLeft", "bar", ["#FFFFFF", "#FF3B6B", "#14101C", "#FFFFFF"], 0.86, "center"], ["Heartbeat", "cue", "typewriter", "none", ["#2B2D42", "#EF233C", "#14151F", "#EDF2F4"], 1.2, "center"], ["Thunder Crack", "cue", "maskReveal", "bar", ["#073B4C", "#FFD166", "#04222D", "#FFFFFF"], 0.99, "left"], ["Rain Loop Cue", "cue", "slideUp", "circles", ["#283618", "#DDA15E", "#161F0E", "#FEFAE0"], 1.05, "left"], ["Wind Gust", "cue", "typewriter", "bar", ["#0B3954", "#FF6663", "#06222F", "#FFFFFF"], 1.2, "left"], ["Explosion Far", "cue", "slideUp", "frame", ["#0F2B46", "#3BD1FF", "#081826", "#FFFFFF"], 0.95, "center"], ["Sword Swing", "cue", "typewriter", "ring", ["#FFD23B", "#101820", "#101820", "#FFFFFF"], 1.1, "left"], ["Punch Hit", "cue", "typewriter", "ring", ["#1E3A2F", "#2EE6A8", "#0C1F18", "#F5F0E6"], 1.1, "left"], ["Cartoon Boing", "cue", "scalePop", "bar", ["#1E3A2F", "#2EE6A8", "#0C1F18", "#F5F0E6"], 0.98, "center"], ["Typewriter Key", "cue", "spinIn", "none", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 0.93, "center"], ["Mouse Click", "cue", "spinIn", "dots", ["#0F2B46", "#3BD1FF", "#081826", "#FFFFFF"], 1.23, "center"], ["Finale Sting", "cue", "slideUp", "frame", ["#123B2A", "#C9A227", "#0A241A", "#F7EFD8"], 0.75, "right"]];
var TPL_KIND = "soundfx";
var TPL_FIELDS = [["title", "Cue Label", "Whoosh In"], ["subtitle", "Note", "Place SFX file here"], ["extra", "Scene / Shot", "Shot 03"]];
var TPL_CURRENT = -1;
var TPL_DEFAULTS = null;
var TPL_FILTERED = [];
function tplStatus(m){ try{ ui.setText("status", m); }catch(e){} }
function tplFail(e){ var m=(e&&e.message)?e.message:String(e); tplStatus("Error: "+m); try{ ui.alert("Sound Effects: "+m); }catch(e2){} return false; }
function tplGuard(label, fn){ try{ try{ app.beginUndoGroup("Sound Effects "+label); }catch(e0){} var r=fn(); try{ app.endUndoGroup(); }catch(e1){} return r; }catch(e){ try{ app.endUndoGroup(); }catch(e2){} return tplFail(e); } }
function tplComp(){ var c=app.project&&app.project.activeItem; if(!c) throw new Error("Open a composition first."); return c; }
function tplNum(id,d){ var v=Number(ui.get(id)); return isFinite(v)?v:d; }
function tplBool(id){ try{ return !!ui.get(id); }catch(e){ return false; } }
function tplStr(id,d){ try{ var v=String(ui.get(id)||""); return v||d; }catch(e){ return d; } }
function tplRand(seed){ var s=(Math.abs(Math.round(seed))%2147483646)+1; return function(){ s=(s*48271)%2147483647; return s/2147483647; }; }
function tplHex(hex){ var h=String(hex||"#ffffff"); if(h.charAt(0)==="#") h=h.slice(1); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }
function tplTpl(i){ var e=TPL_CATALOG[i]; return {index:i,name:e[0],layout:e[1],anim:e[2],motif:e[3],pal:e[4],size:e[5],align:e[6]}; }
function tplRefresh(qv){
  var q=(typeof qv==="string")?qv.toLowerCase():""; if(typeof qv!=="string"){ try{ q=String(ui.get("tplSearch")||"").toLowerCase(); }catch(e){} }
  TPL_FILTERED=[];
  for(var i=0;i<TPL_CATALOG.length;i++){ var t=tplTpl(i);
    if(q && (t.name+" "+t.layout+" "+t.anim+" "+t.motif).toLowerCase().indexOf(q)<0) continue;
    TPL_FILTERED.push(i); }
  var items=TPL_FILTERED.map(function(idx){ var t=tplTpl(idx); return {id:String(idx),label:t.name,detail:t.layout+" - "+t.anim+" - "+t.motif}; });
  if(!items.length) items=[{id:"none",label:"No templates match",detail:"Clear the search"}];
  try{ ui.setItems("tplList",items); }catch(e){}
  tplStatus(TPL_FILTERED.length+" of "+TPL_CATALOG.length+" templates shown.");
  return TPL_FILTERED.length;
}
function tplShow(i){ TPL_CURRENT=i; var t=tplTpl(i);
  try{ storage.set("tpl.cur."+TPL_KIND,i); }catch(e){}
  try{ ui.setText("tplCurrent","Template: "+t.name); }catch(e){}
  try{ ui.setText("tplInfo",t.layout+" | "+t.anim+" | motif "+t.motif+" | align "+t.align); }catch(e){}
}
function tplInit(){ if(!TPL_DEFAULTS){ TPL_DEFAULTS={}; for(var di=0;di<TPL_SETTING_IDS.length;di++){ try{ TPL_DEFAULTS[TPL_SETTING_IDS[di]]=ui.get(TPL_SETTING_IDS[di]); }catch(e){} } } tplRefresh(); var cur=-1; try{ cur=Number(storage.get("tpl.cur."+TPL_KIND,-1)); }catch(e){}
  if(cur>=0&&cur<TPL_CATALOG.length) tplShow(cur); else if(TPL_CATALOG.length) tplShow(0); }
function tplPick(id){ if(!id||id==="none") return; tplShow(Number(id)); }
function tplClearSearch(){ try{ ui.set("tplSearch",""); }catch(e){} tplRefresh(); }
function tplRandom(){ if(!TPL_FILTERED.length) tplRefresh(); if(!TPL_FILTERED.length) return;
  var r=tplRand(tplNum("tplSeed",7)+Math.floor(Math.random()*100000));
  tplShow(TPL_FILTERED[Math.floor(r()*TPL_FILTERED.length)]); tplStatus("Random template: "+tplTpl(TPL_CURRENT).name); }
function tplDetails(){ if(TPL_CURRENT<0) tplShow(0); var t=tplTpl(TPL_CURRENT);
  var txt=t.name+(String.fromCharCode(10) + "Layout: ")+t.layout+(String.fromCharCode(10) + "Animation: ")+t.anim+(String.fromCharCode(10) + "Motif: ")+t.motif+(String.fromCharCode(10) + "Align: ")+t.align+
    (String.fromCharCode(10) + "Palette: ")+t.pal.join(" ")+(String.fromCharCode(10) + String.fromCharCode(10) + "Edit text/colors/timing, then Generate. Generated layers are prefixed [TPL] so Clear Generated can remove them.")+
    (TPL_KIND==="soundfx"?(String.fromCharCode(10) + String.fromCharCode(10) + "Note: no audio is synthesized or imported; cues are markers/nulls for your own SFX files."):"")+
    (TPL_KIND==="audiopreset"?(String.fromCharCode(10) + String.fromCharCode(10) + "Note: level keyframes only; no audio analysis/rendering. Check by ear."):"")+
    (TPL_KIND==="map"?(String.fromCharCode(10) + String.fromCharCode(10) + "Note: background is a stylized grid, not real map tiles."):"");
  var applied=0;
  try{ ui.set("tplPrimary",t.pal[0]); ui.set("tplAccent",t.pal[1]); ui.set("tplBg",t.pal[2]); ui.set("tplTextColor",t.pal[3]); ui.set("tplUsePal",true); applied=5; }catch(e){}
  try{ clipboard.writeText(txt); }catch(e2){}
  tplStatus(t.name+": palette applied to "+applied+" colour controls and details copied. Edit text/timing, then Generate.");
  try{ ui.alert(txt); }catch(e3){} }
function tplCopyCatalog(){ var lines=TPL_CATALOG.map(function(e){ return e[0]+" ("+e[1]+"/"+e[2]+")"; });
  try{ clipboard.writeText(lines.join(String.fromCharCode(10))); tplStatus("Catalog copied ("+lines.length+")."); }catch(e){ tplFail(e); } }
var TPL_SETTING_IDS=["tplTitle","tplSubtitle","tplExtra","tplPrimary","tplAccent","tplBg","tplTextColor","tplUsePal",
 "tplStart","tplDur","tplHold","tplOutDur","tplEase","tplSeed","tplScale","tplOffX","tplOffY","tplFontSize",
 "tplShowBg","tplShowMotif","tplParticles","tplShadow","tplMarkers","tplCount","tplOpacity"];
function tplSave(){ var s={}; for(var i=0;i<TPL_SETTING_IDS.length;i++){ try{ s[TPL_SETTING_IDS[i]]=ui.get(TPL_SETTING_IDS[i]); }catch(e){} }
  try{ storage.set("tpl.settings."+TPL_KIND,s); tplStatus("Settings saved."); }catch(e){ tplFail(e); } }
function tplLoad(){ var s=null; try{ s=storage.get("tpl.settings."+TPL_KIND,null); }catch(e){}
  if(!s){ tplStatus("No saved settings yet."); return; } var n=0;
  for(var i=0;i<TPL_SETTING_IDS.length;i++){ if(s[TPL_SETTING_IDS[i]]!==undefined){ try{ ui.set(TPL_SETTING_IDS[i],s[TPL_SETTING_IDS[i]]); n++; }catch(e){} } }
  tplStatus("Settings loaded ("+n+" controls)."); }
function tplReset(){ var n=0; try{ ui.set("tplSearch",""); }catch(e){} if(TPL_DEFAULTS){ for(var i=0;i<TPL_SETTING_IDS.length;i++){ var id=TPL_SETTING_IDS[i]; if(TPL_DEFAULTS[id]!==undefined){ try{ ui.set(id,TPL_DEFAULTS[id]); n++; }catch(e2){} } } } else { try{ ui.set("tplDur",1); ui.set("tplScale",100); ui.set("tplUsePal",true); n=3; }catch(e3){} } tplRefresh(); tplStatus("Panel reset ("+n+" controls)."); }
// ---- layer helpers ----
function tplProp(l,n){ try{ return l[n]||null; }catch(e){ return null; } }
function tplKey(p,t,v){ if(!p) return false; try{ if(p.setValueAtTime){ p.setValueAtTime(t,v); return true; } }catch(e){}
  try{ p.setValue(v); return true; }catch(e){ return false; } }
function tplEase(p,mode){ if(!p||!p.numKeys) return; for(var k=1;k<=p.numKeys;k++){
  try{ if(p.setInterpolationTypeAtKey) p.setInterpolationTypeAtKey(k, mode===1?"linear":"bezier"); }catch(e){} } }
function tplExpr(p,code){ if(!p) return false; try{ p.expression=code; try{ p.expressionEnabled=true; }catch(e){}
  var err=""; try{ err=String(p.expressionError||""); }catch(e){} if(err){ try{ p.expression=""; }catch(e2){} return false; } return true; }catch(e){ return false; } }
function tplOpts(t){
  var usePal=tplBool("tplUsePal");
  return { title:tplStr("tplTitle",TPL_FIELDS[0][2]), subtitle:tplStr("tplSubtitle",TPL_FIELDS[1][2]), extra:tplStr("tplExtra",TPL_FIELDS[2][2]),
    primary:usePal?t.pal[0]:tplStr("tplPrimary",t.pal[0]), accent:usePal?t.pal[1]:tplStr("tplAccent",t.pal[1]),
    bg:usePal?t.pal[2]:tplStr("tplBg",t.pal[2]), text:usePal?t.pal[3]:tplStr("tplTextColor",t.pal[3]),
    startMode:Math.round(tplNum("tplStart",0)), dur:Math.max(0.15,tplNum("tplDur",1)), hold:Math.max(0,tplNum("tplHold",2.5)),
    outDur:Math.max(0,tplNum("tplOutDur",0.6)), ease:Math.round(tplNum("tplEase",0)), seed:tplNum("tplSeed",7),
    scale:tplNum("tplScale",100)/100, offX:tplNum("tplOffX",0), offY:tplNum("tplOffY",0), font:tplNum("tplFontSize",100)/100,
    showBg:tplBool("tplShowBg"), showMotif:tplBool("tplShowMotif"), particles:tplBool("tplParticles"),
    shadow:tplBool("tplShadow"), markers:tplBool("tplMarkers"), count:Math.max(1,Math.round(tplNum("tplCount",6))),
    opacity:tplNum("tplOpacity",100) };
}
function tplT0(c,o){ if(o.startMode===1) return 0; if(o.startMode===2) return Math.max(0,(c.duration||10)-o.dur-o.hold-o.outDur);
  return Math.max(0,Number(c.time||0)); }
function tplStyleText(l,size,color,align,bold){
  try{ var d=l.sourceText?l.sourceText.value:null;
    if(d&&typeof d==="object"){ var nd=JSON.parse(JSON.stringify(d)); nd.fontSize=size; nd.fillColor=tplHex(color);
      try{ nd.justification=align==="left"?"left":(align==="right"?"right":"center"); }catch(e){}
      try{ nd.font=bold?"Arial-BoldMT":"ArialMT"; }catch(e){}
      l.sourceText.setValue(nd); }
  }catch(e){}
  try{ l.fontSize=size; }catch(e){}
  try{ l.fillColor=tplHex(color); }catch(e){}
}
function tplAnimIn(l,t0,dur,anim,dx,dy,opts,delay){
  var t=t0+(delay||0), pos=tplProp(l,"position"), opa=tplProp(l,"opacity"), scl=tplProp(l,"scale"), rot=tplProp(l,"rotation");
  var endPos=null; try{ endPos=pos?pos.value:null; }catch(e){}
  if(!endPos) endPos=[0,0];
  var baseScl=100; try{ if(scl&&scl.value) baseScl=scl.value[0]; }catch(e){}
  if(anim==="fade"||anim==="blurIn"){ tplKey(opa,t,0); tplKey(opa,t+dur,opts.opacity); }
  else if(anim==="scalePop"||anim==="bounce"){ tplKey(scl,t,[baseScl*0.2,baseScl*0.2]); tplKey(scl,t+dur*0.7,[baseScl*1.12,baseScl*1.12]); tplKey(scl,t+dur,[baseScl,baseScl]); tplKey(opa,t,0); tplKey(opa,t+dur*0.4,opts.opacity); }
  else if(anim==="spinIn"){ tplKey(rot,t,-90); tplKey(rot,t+dur,0); tplKey(scl,t,[baseScl*0.4,baseScl*0.4]); tplKey(scl,t+dur,[baseScl,baseScl]); tplKey(opa,t,0); tplKey(opa,t+dur,opts.opacity); }
  else if(anim==="tracking"){ tplKey(opa,t,0); tplKey(opa,t+dur,opts.opacity); tplKey(scl,t,[baseScl*1.25,baseScl]); tplKey(scl,t+dur,[baseScl,baseScl]); }
  else { var sx=endPos[0]+(anim==="slideLeft"?-Math.abs(dx||300):(anim==="maskReveal"?-Math.abs(dx||160):0));
    var sy=endPos[1]+(anim==="slideUp"?Math.abs(dy||160):0);
    tplKey(pos,t,[sx,sy]); tplKey(pos,t+dur,endPos); tplKey(opa,t,0); tplKey(opa,t+dur*0.6,opts.opacity); }
  tplEase(pos,opts.ease); tplEase(opa,opts.ease); tplEase(scl,opts.ease); tplEase(rot,opts.ease);
  if(opts.outDur>0){ var to=t+dur+opts.hold; tplKey(opa,to,opts.opacity); tplKey(opa,to+opts.outDur,0); }
}
function tplAddText(c,txt,name,x,y,size,color,align,bold,t0,opts,anim,delay){
  var l=c.layers.addText(txt); l.name="[TPL] "+name;
  try{ l.position.setValue([x,y]); }catch(e){}
  tplStyleText(l,size,color,align,bold);
  try{ l.inPoint=t0; l.outPoint=Math.min(c.duration||t0+10,t0+opts.dur+opts.hold+opts.outDur+0.5); }catch(e){}
  if(opts.shadow){ try{ if(l.effects&&l.effects.addProperty) l.effects.addProperty("ADBE Drop Shadow"); }catch(e){} }
  tplAnimIn(l,t0,opts.dur,anim,320,180,opts,delay||0);
  return l;
}
function tplAddSolid(c,color,name,x,y,w,h,t0,opts,anim,delay,opacity){
  var l=c.layers.addSolid(tplHex(color),"[TPL] "+name,Math.max(2,Math.round(w)),Math.max(2,Math.round(h)));
  try{ l.position.setValue([x,y]); }catch(e){}
  try{ l.inPoint=t0; l.outPoint=Math.min(c.duration||t0+10,t0+opts.dur+opts.hold+opts.outDur+0.5); }catch(e){}
  tplAnimIn(l,t0,opts.dur,anim||"fade",260,120,opts,delay||0);
  if(opacity!==undefined){ try{ l.opacity.setValue(opacity); }catch(e){} }
  return l;
}
function tplAddShape(c,kind,name,x,y,scalePct,color,t0,opts,anim,delay){
  var l=null; try{ l=c.layers.addShape(kind); }catch(e){ l=null; }
  if(!l) return tplAddSolid(c,color,name,x,y,120*scalePct/100,120*scalePct/100,t0,opts,anim,delay);
  l.name="[TPL] "+name;
  try{ l.position.setValue([x,y]); }catch(e){}
  try{ l.scale.setValue([scalePct,scalePct]); }catch(e){}
  try{ l.fillColor=tplHex(color); }catch(e){}
  try{ l.inPoint=t0; l.outPoint=Math.min(c.duration||t0+10,t0+opts.dur+opts.hold+opts.outDur+0.5); }catch(e){}
  tplAnimIn(l,t0,opts.dur,anim||"scalePop",200,140,opts,delay||0);
  return l;
}
function tplMotif(c,t,o,t0,cx,cy,W,H,made){
  if(!o.showMotif||t.motif==="none") return made;
  var rnd=tplRand(o.seed+t.index*13), i, x, y;
  if(t.motif==="bar"||t.motif==="underline"){ tplAddSolid(c,o.accent,"Accent Bar",cx,cy+H*0.09,W*0.34*o.scale,Math.max(4,H*0.008),t0,o,"maskReveal",0.15); made++; }
  else if(t.motif==="frame"){ var fw=W*0.86,fh=H*0.78,th=Math.max(3,H*0.006);
    tplAddSolid(c,o.accent,"Frame T",cx,cy-fh/2,fw,th,t0,o,"fade",0.1); tplAddSolid(c,o.accent,"Frame B",cx,cy+fh/2,fw,th,t0,o,"fade",0.2);
    tplAddSolid(c,o.accent,"Frame L",cx-fw/2,cy,th,fh,t0,o,"fade",0.3); tplAddSolid(c,o.accent,"Frame R",cx+fw/2,cy,th,fh,t0,o,"fade",0.4); made+=4; }
  else if(t.motif==="circles"||t.motif==="dots"||t.motif==="blocks"){
    for(i=0;i<o.count+4;i++){ x=rnd()*W; y=rnd()*H;
      tplAddShape(c,t.motif==="blocks"?"roundedSquare":"ellipse","Motif "+(i+1),x,y,(18+rnd()*70)*o.scale,i%2?o.accent:o.primary,t0,o,"scalePop",i*0.06); made++; } }
  else if(t.motif==="lines"||t.motif==="diagonal"){
    for(i=0;i<5;i++){ var ln=tplAddSolid(c,i%2?o.accent:o.primary,"Line "+(i+1),cx+(i-2)*W*0.16,cy,W*0.012,H*0.9,t0,o,"slideUp",i*0.08,55);
      try{ ln.rotation.setValue(t.motif==="diagonal"?24:0); }catch(e){} made++; } }
  else if(t.motif==="ring"){ tplAddShape(c,"ellipse","Ring",cx,cy,H*0.42*o.scale,o.accent,t0,o,"scalePop",0); made++; }
  if(o.particles){ for(i=0;i<o.count*3;i++){ x=rnd()*W; y=rnd()*H;
      var p=tplAddShape(c,"ellipse","Particle "+(i+1),x,y,(4+rnd()*14)*o.scale,o.accent,t0,o,"fade",rnd()*0.5);
      tplExpr(tplProp(p,"position"),"[value[0]+Math.sin(time*"+(0.6+rnd()).toFixed(2)+")*30, value[1]-((time*"+Math.round(20+rnd()*40)+")%120)]");
      made++; } }
  return made;
}
function tplSplitCsv(s){ var parts=String(s||"").split(","), out=[]; for(var i=0;i<parts.length;i++){ var v=parts[i].trim(); if(v) out.push(v); } return out; }

// Vendor signature: each template kind gets its own recognisable element,
// not just a recoloured shared layout.
function tplSignature(c,t,o,t0,W,H,cx,cy,base){
  var made=0,i;
  if(TPL_KIND==="wedding"){
    tplAddShape(c,"ellipse","Signature Ring L",cx-base*0.055,cy-H*0.30,base*0.11*o.scale,o.accent,t0,o,"scalePop",0.2);
    tplAddShape(c,"ellipse","Signature Ring R",cx+base*0.055,cy-H*0.30,base*0.11*o.scale,o.primary,t0,o,"scalePop",0.32);
    tplAddSolid(c,o.accent,"Signature Double Rule",cx,cy+H*0.235,W*0.30,Math.max(2,H*0.003),t0,o,"maskReveal",0.5);
    tplAddSolid(c,o.accent,"Signature Double Rule 2",cx,cy+H*0.25,W*0.22,Math.max(2,H*0.003),t0,o,"maskReveal",0.58);
    made+=4;
  } else if(TPL_KIND==="title"){
    tplAddSolid(c,o.accent,"Signature Chapter Rule",W*0.08,cy,Math.max(4,W*0.006),H*0.42,t0,o,"slideUp",0.1);
    tplAddText(c,"01","Signature Chapter",W*0.08,cy-H*0.27,base*0.04*o.font,o.accent,"center",true,t0,o,"fade",0.25);
    made+=2;
  } else if(TPL_KIND==="lower"){
    tplAddSolid(c,o.accent,"Signature Name Sweep",W*0.30,H*0.895,W*0.52,Math.max(3,H*0.006),t0,o,"maskReveal",0.35);
    tplAddShape(c,"ellipse","Signature Role Dot",W*0.075,H*0.82,base*0.035*o.scale,o.accent,t0,o,"scalePop",0.4);
    made+=2;
  } else if(TPL_KIND==="broadcast"){
    tplAddSolid(c,"#C8102E","Signature Live Bug",W*0.925,H*0.075,W*0.10,H*0.045,t0,o,"scalePop",0.15);
    tplAddText(c,"LIVE","Signature Live Text",W*0.925,H*0.075,base*0.032*o.font,"#FFFFFF","center",true,t0,o,"fade",0.25);
    tplAddSolid(c,o.primary,"Signature Clock Strap",W*0.925,H*0.125,W*0.10,H*0.04,t0,o,"slideUp",0.3);
    tplAddText(c,o.extra,"Signature Clock",W*0.925,H*0.125,base*0.026*o.font,o.text,"center",false,t0,o,"fade",0.4);
    made+=4;
  } else if(TPL_KIND==="social"){
    tplAddSolid(c,o.accent,"Signature Safe Top",cx,H*0.045,W*0.92,Math.max(2,H*0.004),t0,o,"fade",0.1,45);
    tplAddSolid(c,o.accent,"Signature Safe Bottom",cx,H*0.955,W*0.92,Math.max(2,H*0.004),t0,o,"fade",0.1,45);
    tplAddText(c,"@yourhandle","Signature Handle",W*0.16,H*0.07,base*0.028*o.font,o.accent,"left",true,t0,o,"slideLeft",0.3);
    made+=3;
  } else if(TPL_KIND==="logo"){
    tplAddShape(c,"ellipse","Signature Reveal Ring",cx,cy-H*0.13,base*0.40*o.scale,o.primary,t0,o,"scalePop",0.05);
    var shine=tplAddSolid(c,o.text,"Signature Shine Sweep",cx-W*0.22,cy-H*0.13,W*0.05,H*0.34,t0,o,"fade",0.45,55);
    try{ shine.rotation.setValue(18); }catch(e){}
    tplKey(tplProp(shine,"position"),t0+0.45,[cx-W*0.22,cy-H*0.13]);
    tplKey(tplProp(shine,"position"),t0+o.dur,[cx+W*0.22,cy-H*0.13]);
    made+=2;
  } else if(TPL_KIND==="slideshow"){
    for(i=0;i<12;i++){ tplAddSolid(c,o.text,"Signature Sprocket T"+i,W*(0.06+i*0.08),H*0.035,W*0.035,H*0.028,t0,o,"fade",i*0.03,70);
      tplAddSolid(c,o.text,"Signature Sprocket B"+i,W*(0.06+i*0.08),H*0.965,W*0.035,H*0.028,t0,o,"fade",i*0.03,70); made+=2; }
  } else if(TPL_KIND==="sports"){
    for(i=0;i<3;i++){ var sl=tplAddSolid(c,i%2?o.primary:o.accent,"Signature Slash "+i,cx+(i-1)*W*0.07,cy+H*0.20,W*0.035,H*0.16,t0,o,"slideUp",0.2+i*0.1);
      try{ sl.rotation.setValue(24); }catch(e){} made++; }
    tplAddSolid(c,o.accent,"Signature Clock Bug",W*0.90,H*0.10,W*0.13,H*0.06,t0,o,"scalePop",0.3);
    tplAddText(c,"00:00","Signature Clock",W*0.90,H*0.10,base*0.04*o.font,o.text,"center",true,t0,o,"fade",0.4);
    made+=2;
  } else if(TPL_KIND==="chart"){
    for(i=1;i<=4;i++){ tplAddSolid(c,o.primary,"Signature Gridline "+i,cx,H*0.82-i*H*0.13,W*0.72,Math.max(2,H*0.003),t0,o,"fade",0.1+i*0.06,35); made++; }
    tplAddText(c,"trend","Signature Trend Label",W*0.84,H*0.24,base*0.026*o.font,o.accent,"center",false,t0,o,"fade",0.5);
    made++;
  } else if(TPL_KIND==="map"){
    tplAddText(c,"N","Signature Compass N",W*0.92,H*0.10,base*0.04*o.font,o.accent,"center",true,t0,o,"fade",0.2);
    tplAddSolid(c,o.accent,"Signature Compass V",W*0.92,H*0.17,Math.max(3,W*0.004),H*0.10,t0,o,"fade",0.25);
    tplAddSolid(c,o.accent,"Signature Compass H",W*0.92,H*0.17,W*0.06,Math.max(3,H*0.004),t0,o,"fade",0.3);
    tplAddSolid(c,o.text,"Signature Scale Bar",W*0.14,H*0.93,W*0.16,Math.max(3,H*0.006),t0,o,"maskReveal",0.4);
    tplAddText(c,"0        5 km","Signature Scale Label",W*0.14,H*0.965,base*0.022*o.font,o.text,"center",false,t0,o,"fade",0.5);
    made+=5;
  }
  return made;
}
function tplAudioSignature(c,t,o,t0){
  var W=c.width||1920,H=c.height||1080,made=0,i;
  var n=28;
  for(i=0;i<n;i++){
    var f=i/(n-1), h;
    if(TPL_KIND==="audiopreset") h=0.25+0.75*Math.sin(Math.PI*f)*(0.55+0.45*Math.sin(f*19.0));
    else h=(i%7===3)?1.0:0.18+0.30*Math.abs(Math.sin(f*23.0));
    tplAddSolid(c,i%2?o.accent:o.primary,(TPL_KIND==="audiopreset"?"Envelope Bar ":"Hit Bar ")+(i+1),
      W*(0.14+0.72*f),H*0.86-h*H*0.07,W*0.014,Math.max(4,h*H*0.14),t0,o,"slideUp",i*0.025,85);
    made++;
  }
  tplAddText(c,TPL_KIND==="audiopreset"?"level envelope (check by ear)":"place SFX at the hit markers",
    "Signature Audio Note",W/2,H*0.94,Math.min(W,H)*0.028*o.font,o.text,"center",false,t0,o,"fade",0.4);
  return made+1;
}
function tplGenerate(){
  return tplGuard("Generate",function(){
    if(TPL_CURRENT<0) tplShow(0);
    var t=tplTpl(TPL_CURRENT), c=tplComp(), o=tplOpts(t), t0=tplT0(c,o);
    var W=c.width||1920, H=c.height||1080, cx=W/2+o.offX, cy=H/2+o.offY, made=0;
    var base=Math.min(W,H), titleSize=base*0.085*t.size*o.font*o.scale, subSize=base*0.032*o.font*o.scale;
    if(TPL_KIND==="soundfx"||TPL_KIND==="audiopreset") return tplAudio(c,t,o,t0);
    if(o.showBg){ tplAddSolid(c,o.bg,"Background",W/2,H/2,W,H,t0,o,"fade",0); made++; }
    made=tplMotif(c,t,o,t0,cx,cy,W,H,made);
    if(TPL_KIND==="title"||TPL_KIND==="wedding"){
      tplAddText(c,o.extra,"Kicker",cx,cy-H*0.17,subSize*0.9,o.accent,"center",false,t0,o,t.anim,0); made++;
      tplAddText(c,o.title,"Title",cx,cy,titleSize,o.text,t.align,true,t0,o,t.anim,0.12); made++;
      tplAddSolid(c,o.accent,"Divider",cx,cy+H*0.085,W*0.16,Math.max(3,H*0.006),t0,o,"maskReveal",0.3); made++;
      tplAddText(c,o.subtitle,"Subtitle",cx,cy+H*0.15,subSize,o.text,"center",false,t0,o,t.anim,0.35); made++;
    } else if(TPL_KIND==="lower"||TPL_KIND==="broadcast"){
      var bx=W*0.30+o.offX, by=H*0.82+o.offY;
      tplAddSolid(c,o.primary,"Strap",bx,by,W*0.52,H*0.13,t0,o,"slideLeft",0); made++;
      tplAddSolid(c,o.accent,"Strap Accent",bx-W*0.255,by,W*0.012,H*0.13,t0,o,"slideLeft",0.08); made++;
      tplAddText(c,o.title,"Name",bx-W*0.22,by-H*0.022,base*0.045*o.font,o.text,"left",true,t0,o,"slideLeft",0.15); made++;
      tplAddText(c,o.subtitle,"Role",bx-W*0.22,by+H*0.032,base*0.026*o.font,o.accent,"left",false,t0,o,"slideLeft",0.25); made++;
      tplAddText(c,o.extra,"Tag",W*0.90,H*0.10,base*0.028*o.font,o.accent,"center",true,t0,o,"scalePop",0.3); made++;
      if(TPL_KIND==="broadcast"){ tplAddSolid(c,o.accent,"Ticker Bar",W/2,H*0.955,W,H*0.055,t0,o,"slideUp",0.2); made++;
        var tick=tplAddText(c,o.extra,"Ticker",W*0.75,H*0.955,base*0.026*o.font,o.text,"center",false,t0,o,"fade",0.3);
        tplExpr(tplProp(tick,"position"),"[value[0]-((time*220)%"+Math.round(W*1.4)+"), value[1]]"); made++; }
    } else if(TPL_KIND==="social"){
      tplAddText(c,o.title,"Hook",cx,H*0.16+o.offY,base*0.075*t.size*o.font,o.text,"center",true,t0,o,"scalePop",0); made++;
      tplAddSolid(c,o.primary,"Caption Bar",cx,H*0.80,W*0.86,H*0.10,t0,o,"slideUp",0.15,88); made++;
      tplAddText(c,o.subtitle,"Caption",cx,H*0.80,base*0.034*o.font,o.text,"center",true,t0,o,"slideUp",0.25); made++;
      tplAddSolid(c,o.accent,"CTA Pill",cx,H*0.905,W*0.52,H*0.055,t0,o,"bounce",0.4); made++;
      tplAddText(c,o.extra,"CTA",cx,H*0.905,base*0.028*o.font,o.text,"center",true,t0,o,"bounce",0.45); made++;
      var prog=tplAddSolid(c,o.accent,"Progress",W*0.02,H*0.012,W*0.04,H*0.008,t0,o,"fade",0); made++;
      tplKey(tplProp(prog,"position"),t0,[W*0.02,H*0.012]); tplKey(tplProp(prog,"position"),t0+o.dur+o.hold,[W*0.5,H*0.012]);
      tplKey(tplProp(prog,"scale"),t0,[100,100]); tplKey(tplProp(prog,"scale"),t0+o.dur+o.hold,[2400,100]);
    } else if(TPL_KIND==="logo"){
      tplAddShape(c,t.motif==="ring"?"ellipse":"star","Logo Mark (replace me)",cx,cy-H*0.13,base*0.30*o.scale,o.accent,t0,o,"spinIn",0); made++;
      tplAddText(c,o.title,"Company",cx,cy+H*0.10,titleSize,o.text,"center",true,t0,o,"tracking",0.35); made++;
      tplAddText(c,o.subtitle,"Tagline",cx,cy+H*0.20,subSize,o.accent,"center",false,t0,o,"fade",0.55); made++;
      tplAddText(c,o.extra,"Badge",cx,cy+H*0.27,subSize*0.8,o.text,"center",false,t0,o,"fade",0.7); made++;
    } else if(TPL_KIND==="slideshow"){
      var n=Math.max(2,o.count), slot=(o.dur+o.hold)/n;
      tplAddText(c,o.title,"Title",cx,H*0.12,titleSize*0.8,o.text,"center",true,t0,o,t.anim,0); made++;
      for(var i=0;i<n;i++){ var st=t0+i*slot;
        var ph=tplAddSolid(c,i%2?o.primary:o.accent,"Photo "+(i+1)+" (replace me)",cx,cy+H*0.04,W*0.72,H*0.58,st,o,"fade",0,92);
        try{ ph.inPoint=st; ph.outPoint=Math.min(c.duration||st+slot,st+slot+0.4); }catch(e){}
        tplKey(tplProp(ph,"scale"),st,[104,104]); tplKey(tplProp(ph,"scale"),st+slot,[112,112]);
        tplAddText(c,(i+1)+" / "+n+"  "+o.subtitle,"Caption "+(i+1),cx,H*0.88,subSize,o.text,"center",false,st,o,"slideUp",0.1);
        made+=2; }
      tplAddText(c,o.extra,"Date",cx,H*0.94,subSize*0.85,o.accent,"center",false,t0,o,"fade",0.3); made++;
    } else if(TPL_KIND==="sports"){
      tplAddSolid(c,o.primary,"Score Bug",W*0.24,H*0.88,W*0.42,H*0.11,t0,o,"slideLeft",0); made++;
      tplAddText(c,o.title+"  vs  "+o.subtitle,"Matchup",cx,cy,titleSize*0.9,o.text,"center",true,t0,o,"scalePop",0.1); made++;
      tplAddText(c,o.extra,"Score",W*0.24,H*0.88,base*0.04*o.font,o.accent,"center",true,t0,o,"slideLeft",0.2); made++;
      tplAddSolid(c,o.accent,"Slash",cx,cy+H*0.12,W*0.5,H*0.02,t0,o,"maskReveal",0.3); made++;
    } else if(TPL_KIND==="chart"){
      var vals=tplSplitCsv(o.subtitle).map(function(v){ return Number(v)||0; });
      var labels=tplSplitCsv(o.extra); if(!vals.length) vals=[40,70,55,90];
      var maxV=Math.max.apply(null,vals.concat([1])), bw=W*0.62/vals.length, baseY=H*0.82;
      tplAddText(c,o.title,"Chart Title",cx,H*0.14,titleSize*0.75,o.text,"center",true,t0,o,"fade",0); made++;
      tplAddSolid(c,o.accent,"Axis",cx,baseY,W*0.72,Math.max(3,H*0.005),t0,o,"fade",0.1); made++;
      for(var j=0;j<vals.length;j++){ var bh=(vals[j]/maxV)*H*0.52, bx2=cx-W*0.31+bw*(j+0.5);
        var bar=tplAddSolid(c,j%2?o.accent:o.primary,"Bar "+(j+1),bx2,baseY-bh/2,bw*0.62,bh,t0,o,"fade",0.15+j*0.12);
        tplKey(tplProp(bar,"scale"),t0+0.15+j*0.12,[100,4]); tplKey(tplProp(bar,"scale"),t0+o.dur+0.15+j*0.12,[100,100]);
        tplKey(tplProp(bar,"position"),t0+0.15+j*0.12,[bx2,baseY-bh*0.02]); tplKey(tplProp(bar,"position"),t0+o.dur+0.15+j*0.12,[bx2,baseY-bh/2]);
        tplAddText(c,String(vals[j]),"Value "+(j+1),bx2,baseY-bh-H*0.035,subSize,o.text,"center",true,t0,o,"fade",0.3+j*0.12);
        tplAddText(c,labels[j]||("Item "+(j+1)),"Label "+(j+1),bx2,baseY+H*0.045,subSize*0.9,o.accent,"center",false,t0,o,"fade",0.3+j*0.12);
        made+=3; }
    } else if(TPL_KIND==="map"){
      var stops=tplSplitCsv(o.subtitle); if(!stops.length) stops=["Start","Middle","End"];
      for(var g=0;g<9;g++){ tplAddSolid(c,o.primary,"Grid V"+g,W*(g+1)/10,cy,2,H*0.8,t0,o,"fade",0,28);
        tplAddSolid(c,o.primary,"Grid H"+g,cx,H*(g+1)/10,W*0.9,2,t0,o,"fade",0,28); made+=2; }
      var rnd2=tplRand(o.seed+t.index);
      for(var s=0;s<stops.length;s++){ var px=W*(0.14+0.72*(stops.length===1?0.5:s/(stops.length-1)));
        var py=H*(0.62-0.34*Math.sin(s*1.15))+(rnd2()-0.5)*H*0.06;
        tplAddShape(c,"ellipse","Pin "+(s+1),px,py,base*0.055*o.scale,o.accent,t0,o,"bounce",0.25+s*0.35);
        tplAddText(c,stops[s],"Stop "+(s+1),px,py-H*0.075,subSize,o.text,"center",true,t0,o,"fade",0.4+s*0.35);
        if(s<stops.length-1){ for(var dI=1;dI<=6;dI++){ var fx=px+(W*0.72/(stops.length-1))*(dI/7);
          var fy=py+(H*(0.62-0.34*Math.sin((s+1)*1.15))-py)*(dI/7);
          tplAddShape(c,"ellipse","Route Dot",fx,fy,base*0.016,o.primary,t0,o,"fade",0.3+s*0.35+dI*0.04); made++; } }
        made+=2; }
      tplAddText(c,o.title,"Route Title",cx,H*0.12,titleSize*0.8,o.text,"center",true,t0,o,"fade",0); made++;
      tplAddText(c,o.extra,"Route Note",cx,H*0.90,subSize,o.accent,"center",false,t0,o,"fade",0.4); made++;
    }
    made+=tplSignature(c,t,o,t0,W,H,cx,cy,base);
    if(o.markers&&c.addMarker){ try{ c.addMarker(t0,t.name,o.accent); }catch(e){} }
    tplStatus(t.name+": generated "+made+" layers at "+t0.toFixed(2)+"s. Edit text/colors in the timeline; layers are prefixed [TPL].");
    return made;
  });
}
function tplAudio(c,t,o,t0){
  var made=0, dur=o.dur+o.hold;
  var nul=null; try{ nul=c.layers.addNull(false); }catch(e){}
  if(nul){ nul.name="[TPL] "+t.name+" cue";
    try{ nul.position.setValue([(c.width||1920)/2,(c.height||1080)/2]); }catch(e){}
    try{ nul.inPoint=t0; nul.outPoint=Math.min(c.duration||t0+dur,t0+dur); }catch(e){}
    tplKey(tplProp(nul,"opacity"),t0,100); tplKey(tplProp(nul,"opacity"),t0+dur,20);
    tplKey(tplProp(nul,"scale"),t0,[130,130]); tplKey(tplProp(nul,"scale"),t0+Math.min(0.3,dur),[100,100]); made++; }
  var sel=c.selectedLayers||[], levelNote="";
  if(!sel.length){ var allL=[]; try{ allL=c.allLayers?c.allLayers.slice():(c.layers&&c.layers.toArray?c.layers.toArray():[]); }catch(e){}
    sel=allL.filter(function(l){ return !!(tplProp(l,"audioLevels")||tplProp(l,"audioLevel")); });
    if(sel.length) levelNote=" Auto-picked "+sel.length+" audio layer(s) (select layers to refine)."; }
  for(var j=0;j<sel.length;j++){ var lvl=tplProp(sel[j],"audioLevels")||tplProp(sel[j],"audioLevel");
    if(lvl){ var peak=0, low=-24;
      if(TPL_KIND==="audiopreset"){ low=-18;
        tplKey(lvl,t0,[low,low]); tplKey(lvl,t0+o.dur,[peak,peak]);
        tplKey(lvl,t0+o.dur+o.hold,[peak,peak]); tplKey(lvl,t0+dur+o.outDur,[low-12,low-12]);
      } else { tplKey(lvl,t0,[low,low]); tplKey(lvl,t0+o.dur*0.6,[peak,peak]); tplKey(lvl,t0+dur,[low,low]); }
      levelNote=" Level keyframes added to "+sel.length+" selected layer(s)."; made++; }
    try{ if(sel[j].effects&&sel[j].effects.addProperty) sel[j].effects.addProperty(TPL_KIND==="soundfx"?"ADBE Aud Tone":"ADBE Aud Levels"); }catch(e){}
  }
  made+=tplAudioSignature(c,t,o,t0);
  if(c.addMarker){ try{ c.addMarker(t0,t.name+" - "+o.title,o.accent); made++; }catch(e){} }
  tplStatus(t.name+": cue created ("+made+"). "+(TPL_KIND==="soundfx"
    ?"No audio synthesized/imported - place your SFX file at the marker." : "Level automation only - check by ear.")+levelNote);
  return made;
}
function tplClearGenerated(){
  return tplGuard("Clear Generated",function(){
    var c=tplComp(), removed=0;
    for(var i=c.layers.length-1;i>=0;i--){ var l=c.layers[i];
      if(l&&l.name&&String(l.name).indexOf("[TPL]")===0){ try{ l.remove(); removed++; }catch(e){} } }
    tplStatus("Removed "+removed+" generated [TPL] layers.");
    return removed;
  });
}
function tplCueSheet(){
  var t=TPL_CURRENT>=0?tplTpl(TPL_CURRENT):tplTpl(0), o=tplOpts(t);
  var txt=("Sound Effects cue sheet" + String.fromCharCode(10) + "Template: ")+t.name+String.fromCharCode(10)+TPL_FIELDS[0][1]+": "+o.title+String.fromCharCode(10)+TPL_FIELDS[1][1]+": "+o.subtitle+
    String.fromCharCode(10)+TPL_FIELDS[2][1]+": "+o.extra+(String.fromCharCode(10) + "Duration: ")+o.dur+"s Hold: "+o.hold+"s Out: "+o.outDur+"s";
  try{ clipboard.writeText(txt); tplStatus("Cue sheet copied."); }catch(e){ tplFail(e); }
}

