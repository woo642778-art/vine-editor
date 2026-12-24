
// Resolve Gallery Stills - independent panel (AureaScript, no regular expressions)
var RV_CATALOG = [{"name": "Hero Still", "detail": "Gallery Stills preset: hero still starting point, fully editable after applying.", "values": {"galExposure": -1.02, "galContrast": -47, "galSat": 14, "galTemp": -38, "galTint": 11, "galFade": 26, "galGrain": 19, "galVig": 42, "galDur": 19.8, "galSeed": 0}}, {"name": "Warm Film", "detail": "Gallery Stills preset: warm film starting point, fully editable after applying.", "values": {"galExposure": -1.33, "galContrast": 33, "galSat": 100, "galTemp": 5, "galTint": 33, "galFade": 31, "galGrain": 20, "galVig": 14, "galDur": 11.3, "galSeed": 0}}, {"name": "Cool Print", "detail": "Gallery Stills preset: cool print starting point, fully editable after applying.", "values": {"galExposure": -0.06, "galContrast": 65, "galSat": 110, "galTemp": 9, "galTint": -24, "galFade": 17, "galGrain": 13, "galVig": 39, "galDur": 1.8, "galSeed": 134}}, {"name": "Bleach Bypass", "detail": "Gallery Stills preset: bleach bypass starting point, fully editable after applying.", "values": {"galExposure": 0.05, "galContrast": -20, "galSat": 82, "galTemp": -6, "galTint": 25, "galFade": 1, "galGrain": 35, "galVig": 21, "galDur": 0.5, "galSeed": 81}}, {"name": "Teal Shadow", "detail": "Gallery Stills preset: teal shadow starting point, fully editable after applying.", "values": {"galExposure": -0.38, "galContrast": 54, "galSat": 50, "galTemp": 37, "galTint": -10, "galFade": 0, "galGrain": 29, "galVig": 48, "galDur": 20.8, "galSeed": 10}}, {"name": "Golden Hour", "detail": "Gallery Stills preset: golden hour starting point, fully editable after applying.", "values": {"galExposure": 0.9, "galContrast": 1, "galSat": 32, "galTemp": 26, "galTint": 43, "galFade": 33, "galGrain": 22, "galVig": 9, "galDur": 0.5, "galSeed": 0}}, {"name": "Overcast Soft", "detail": "Gallery Stills preset: overcast soft starting point, fully editable after applying.", "values": {"galExposure": 0.58, "galContrast": 81, "galSat": 114, "galTemp": 12, "galTint": -35, "galFade": 0, "galGrain": 0, "galVig": 3, "galDur": 8.2, "galSeed": 187}}, {"name": "Night Neon", "detail": "Gallery Stills preset: night neon starting point, fully editable after applying.", "values": {"galExposure": 0.15, "galContrast": -36, "galSat": 18, "galTemp": -38, "galTint": -46, "galFade": 12, "galGrain": 40, "galVig": 25, "galDur": 14.5, "galSeed": 240}}, {"name": "Pastel Wedding", "detail": "Gallery Stills preset: pastel wedding starting point, fully editable after applying.", "values": {"galExposure": -1.33, "galContrast": -52, "galSat": 71, "galTemp": 48, "galTint": -3, "galFade": 22, "galGrain": 45, "galVig": 26, "galDur": 0.5, "galSeed": 99}}, {"name": "Documentary", "detail": "Gallery Stills preset: documentary starting point, fully editable after applying.", "values": {"galExposure": 1.22, "galContrast": 12, "galSat": 93, "galTemp": 58, "galTint": 1, "galFade": 0, "galGrain": 31, "galVig": 19, "galDur": 12.4, "galSeed": 0}}, {"name": "Product Clean", "detail": "Gallery Stills preset: product clean starting point, fully editable after applying.", "values": {"galExposure": 1.54, "galContrast": 17, "galSat": 36, "galTemp": 30, "galTint": -14, "galFade": 19, "galGrain": 15, "galVig": 41, "galDur": 1.8, "galSeed": 0}}, {"name": "Skin Glow", "detail": "Gallery Stills preset: skin glow starting point, fully editable after applying.", "values": {"galExposure": 0.69, "galContrast": -4, "galSat": 85, "galTemp": -2, "galTint": 29, "galFade": 1, "galGrain": 6, "galVig": 35, "galDur": 17.7, "galSeed": 258}}, {"name": "Vintage Fade", "detail": "Gallery Stills preset: vintage fade starting point, fully editable after applying.", "values": {"galExposure": -0.27, "galContrast": 60, "galSat": 50, "galTemp": -20, "galTint": 18, "galFade": 28, "galGrain": 47, "galVig": 28, "galDur": 0.5, "galSeed": 0}}, {"name": "Mono Contrast", "detail": "Gallery Stills preset: mono contrast starting point, fully editable after applying.", "values": {"galExposure": -0.8, "galContrast": 44, "galSat": 103, "galTemp": 62, "galTint": 4, "galFade": 0, "galGrain": 0, "galVig": 3, "galDur": 0.5, "galSeed": 45}}, {"name": "Sunset Punch", "detail": "Gallery Stills preset: sunset punch starting point, fully editable after applying.", "values": {"galExposure": 1.65, "galContrast": 22, "galSat": 25, "galTemp": -34, "galTint": -46, "galFade": 0, "galGrain": 26, "galVig": 46, "galDur": 3.9, "galSeed": 152}}, {"name": "Forest Green", "detail": "Gallery Stills preset: forest green starting point, fully editable after applying.", "values": {"galExposure": -1.23, "galContrast": -52, "galSat": 14, "galTemp": 19, "galTint": 40, "galFade": 5, "galGrain": 36, "galVig": 51, "galDur": 5.0, "galSeed": 0}}, {"name": "Ocean Blue", "detail": "Gallery Stills preset: ocean blue starting point, fully editable after applying.", "values": {"galExposure": 0.37, "galContrast": 75, "galSat": 57, "galTemp": 41, "galTint": 50, "galFade": 6, "galGrain": 8, "galVig": 37, "galDur": 0.8, "galSeed": 116}}, {"name": "Desert Warm", "detail": "Gallery Stills preset: desert warm starting point, fully editable after applying.", "values": {"galExposure": 1.01, "galContrast": 91, "galSat": 61, "galTemp": -16, "galTint": 22, "galFade": 0, "galGrain": 33, "galVig": 21, "galDur": 13.4, "galSeed": 0}}, {"name": "Studio Beauty", "detail": "Gallery Stills preset: studio beauty starting point, fully editable after applying.", "values": {"galExposure": -0.7, "galContrast": 49, "galSat": 46, "galTemp": 33, "galTint": -10, "galFade": 21, "galGrain": 15, "galVig": 12, "galDur": 10.3, "galSeed": 205}}, {"name": "Broadcast News", "detail": "Gallery Stills preset: broadcast news starting point, fully editable after applying.", "values": {"galExposure": 0.79, "galContrast": 1, "galSat": 89, "galTemp": -2, "galTint": -28, "galFade": 15, "galGrain": 42, "galVig": 53, "galDur": 6.1, "galSeed": 0}}, {"name": "Music Video", "detail": "Gallery Stills preset: music video starting point, fully editable after applying.", "values": {"galExposure": -0.27, "galContrast": -26, "galSat": 78, "galTemp": 51, "galTint": 54, "galFade": 8, "galGrain": 3, "galVig": 5, "galDur": 0.5, "galSeed": 0}}, {"name": "Horror Cold", "detail": "Gallery Stills preset: horror cold starting point, fully editable after applying.", "values": {"galExposure": 1.33, "galContrast": 97, "galSat": 64, "galTemp": -27, "galTint": -42, "galFade": 0, "galGrain": 0, "galVig": 32, "galDur": 16.6, "galSeed": 0}}, {"name": "Romance Soft", "detail": "Gallery Stills preset: romance soft starting point, fully editable after applying.", "values": {"galExposure": -0.14, "galContrast": 18, "galSat": 55, "galTemp": -4, "galTint": 47, "galFade": 45, "galGrain": 40, "galVig": 56, "galDur": 27.3, "galSeed": 164}}, {"name": "Final Grade", "detail": "Gallery Stills preset: final grade starting point, fully editable after applying.", "values": {"galExposure": -0.25, "galContrast": 85, "galSat": 125, "galTemp": 49, "galTint": 74, "galFade": 45, "galGrain": 39, "galVig": 33, "galDur": 22.0, "galSeed": 135}}];
var RV_FIELDS = [{"id": "galExposure", "label": "Exposure (stops)", "min": -3, "max": 3, "def": 0.15, "step": 0.05, "unit": "EV"}, {"id": "galContrast", "label": "Contrast (%)", "min": -100, "max": 200, "def": 22, "step": 1, "unit": "%"}, {"id": "galSat", "label": "Saturation (%)", "min": 0, "max": 200, "def": 64, "step": 1, "unit": "%"}, {"id": "galTemp", "label": "Temperature (%)", "min": -100, "max": 100, "def": 12, "step": 1, "unit": "%"}, {"id": "galTint", "label": "Tint (%)", "min": -100, "max": 100, "def": 4, "step": 1, "unit": "%"}, {"id": "galFade", "label": "Fade (%)", "min": 0, "max": 100, "def": 8, "step": 1, "unit": "%"}, {"id": "galGrain", "label": "Grain (%)", "min": 0, "max": 100, "def": 22, "step": 1, "unit": "%"}, {"id": "galVig", "label": "Vignette (%)", "min": 0, "max": 100, "def": 28, "step": 1, "unit": "%"}, {"id": "galDur", "label": "Still Duration (s)", "min": 0.5, "max": 60, "def": 6, "step": 0.1, "unit": "s"}, {"id": "galSeed", "label": "Seed", "min": 0, "max": 999, "def": 9, "step": 1, "unit": ""}];
var RV_KIND = "gallery";
var RV_NAME = "Resolve Gallery Stills";
var RV_CURRENT = -1;
var RV_FILTERED = [];
function rvStatus(m){ try{ ui.setText("status", m); }catch(e){} }
function rvFail(e){ var m=(e&&e.message)?e.message:String(e); rvStatus("Error: "+m); try{ ui.alert(RV_NAME+": "+m); }catch(e2){} return false; }
function rvGuard(label, fn){ try{ try{ app.beginUndoGroup(RV_NAME+" "+label); }catch(e0){} var r=fn(); try{ app.endUndoGroup(); }catch(e1){} return r; }catch(e){ try{ app.endUndoGroup(); }catch(e2){} return rvFail(e); } }
function rvComp(){ var c=app.project&&app.project.activeItem; if(!c) throw new Error("Open a composition first."); return c; }
function rvNum(id,d){ var v=Number(ui.get(id)); return isFinite(v)?v:d; }
function rvBool(id){ try{ return !!ui.get(id); }catch(e){ return false; } }
function rvStr(id,d){ try{ var v=String(ui.get(id)||""); return v||d; }catch(e){ return d; } }
function rvRand(seed){ var s=(Math.abs(Math.round(seed))%2147483646)+1; return function(){ s=(s*48271)%2147483647; return s/2147483647; }; }
function rvRefresh(){
  var q=""; try{ q=String(ui.get("rvSearch")||"").toLowerCase(); }catch(e){}
  RV_FILTERED=[];
  for(var i=0;i<RV_CATALOG.length;i++){ var t=RV_CATALOG[i];
    if(q && t.name.toLowerCase().indexOf(q)<0) continue;
    RV_FILTERED.push(i); }
  var items=RV_FILTERED.map(function(idx){ var t=RV_CATALOG[idx]; return {id:String(idx),label:t.name,detail:t.detail}; });
  if(!items.length) items=[{id:"none",label:"No presets match",detail:"Clear the search"}];
  try{ ui.setItems("rvList",items); }catch(e){}
  rvStatus(RV_FILTERED.length+" of "+RV_CATALOG.length+" presets shown.");
  return RV_FILTERED.length;
}
function rvApplyPreset(i){
  if(i<0||i>=RV_CATALOG.length) return;
  RV_CURRENT=i; var t=RV_CATALOG[i];
  for(var k=0;k<RV_FIELDS.length;k++){ var f=RV_FIELDS[k];
    if(t.values[f.id]!==undefined){ try{ ui.set(f.id,t.values[f.id]); }catch(e){} } }
  try{ ui.setText("rvCurrent","Preset: "+t.name); }catch(e){}
  try{ ui.setText("rvInfo",t.detail); }catch(e){}
  try{ storage.set("rv.cur."+RV_KIND,i); }catch(e){}
  rvReadout();
}
function rvInit(){ rvRefresh(); var cur=-1; try{ cur=Number(storage.get("rv.cur."+RV_KIND,-1)); }catch(e){}
  if(cur>=0&&cur<RV_CATALOG.length) rvApplyPreset(cur); else if(RV_CATALOG.length) rvApplyPreset(0); }
function rvPick(id){ if(!id||id==="none") return; rvApplyPreset(Number(id)); }
function rvRandom(){ if(!RV_FILTERED.length) rvRefresh(); if(!RV_FILTERED.length) return;
  var r=rvRand(Math.floor(Math.random()*100000));
  rvApplyPreset(RV_FILTERED[Math.floor(r()*RV_FILTERED.length)]); }
function rvVals(){ var v={}; for(var i=0;i<RV_FIELDS.length;i++){ var f=RV_FIELDS[i]; v[f.id]=rvNum(f.id,f.def); } return v; }

// Batch B: deeper per-tool readout maths (own calculations from settings)
function rvDeep(v){
  function n(x,d){ return (x===undefined||!isFinite(x))?d:x; }
  function f(x){ return Math.round(x*100)/100; }
  if(RV_KIND==="meter"){ var gain=n(v.metTarget,-14)-n(v.metLufs,-18);
    var peak=n(v.metPeak,-6)+gain; var over=peak-n(v.metCeiling,-1);
    return " Crest "+f(peak-n(v.metTarget,-14))+" dB; LRA "+n(v.metRange,9)+" LU; "+
      (over>0?("limiter must catch "+f(over)+" dB to hold ceiling."):("ceiling held with "+f(-over)+" dB spare.")); }
  if(RV_KIND==="phase"){ var corr=n(v.phCorr,0.6); var monoDb=10*Math.log(Math.max(0.02,(1+corr)/2))/Math.LN10;
    return " Predicted mono sum "+f(monoDb)+" dB vs stereo; side energy "+f((1-corr)/2*100)+
      "%; balance offset "+f(n(v.phBalance,0)*0.06)+" dB R-L."; }
  if(RV_KIND==="analyser"){ var bands=[n(v.faSub,-14),n(v.faBass,-8),n(v.faLowMid,-6),n(v.faMid,-5),n(v.faPresence,-7),n(v.faAir,-11)];
    var mean=0; for(var i=0;i<6;i++) mean+=bands[i]; mean/=6;
    var dev=0; for(var j=0;j<6;j++) dev+=Math.abs(bands[j]-mean);
    return " Mean band level "+f(mean)+" dB, mean deviation "+f(dev/6)+" dB; tilt error "+
      f((bands[5]-bands[0])/5-n(v.faTarget,-1.5))+" dB/oct vs target."; }
  if(RV_KIND==="surround"){ var front=(n(v.surL,-12)+n(v.surR,-12))/2;
    var rear=(n(v.surLs,-18)+n(v.surRs,-18))/2;
    return " Dialogue anchor (C-front) "+f(n(v.surC,-10)-front)+" dB; envelopment (rear-front) "+
      f(rear-front)+" dB; LFE trim suggestion "+f(front-2-n(v.surLfe,-14))+" dB."; }
  if(RV_KIND==="scopes"){ var range=n(v.scopeWhite,96)-n(v.scopeBlack,4);
    var legal=(n(v.scopeBlack,4)>=0&&n(v.scopeWhite,96)<=109)?"inside Rec.709 legal headroom":"check legal range";
    return " Tonal range "+f(range)+" IRE, mid placement "+f((n(v.scopeBlack,4)+n(v.scopeWhite,96))/2)+
      " IRE, "+legal+"; skin saturation target "+f(n(v.scopeSat,72)*n(v.scopeSkin,65)/100)+" %."; }
  if(RV_KIND==="node"){ var total=n(v.nodeSerial,6)+n(v.nodeParallel,2)+n(v.nodeLayer,1)+n(v.nodeKey,2);
    return " Total "+total+" nodes; est. grade cost "+f(total*n(v.nodeGrade,80)/100)+
      " units; tree width "+f(Math.max(n(v.nodeParallel,2),n(v.nodeLayer,1))*n(v.nodeSpacing,150))+" px."; }
  if(RV_KIND==="foley"){ var cues=n(v.folRate,72)*n(v.folDur,24)/60;
    return " Expected "+f(cues)+" cues, mean gap "+f(60/Math.max(n(v.folRate,72),1))+
      " s, jitter window +/-"+f(60/Math.max(n(v.folRate,72),1)*n(v.folVar,28)/200)+" s, pan RMS "+
      f(n(v.folPan,45)*0.707)+" %."; }
  if(RV_KIND==="gallery"){ var ev=Math.pow(2,n(v.galExposure,0.15));
    return " Exposure gain x"+f(ev)+"; effective saturation "+f(n(v.galSat,64)*(1-n(v.galFade,8)/160))+
      " %; print contrast "+f(100+n(v.galContrast,22)-n(v.galFade,8)*0.6)+" %."; }
  if(RV_KIND==="stabilizer"){ var cropNeeded=100+n(v.stabAmt,22)*0.35+n(v.stabRot,2.5)*1.8;
    return " Suggested zoom crop "+f(cropNeeded)+" % (set "+n(v.stabZoom,108)+" %); residual shake ~"+
      f(n(v.stabAmt,22)*(1-n(v.stabSmooth,72)/130)*(n(v.stabStrength,85)/100))+" px at "+n(v.stabFreq,6)+" Hz."; }
  if(RV_KIND==="surface"){ var drift=Math.sqrt(Math.pow(n(v.surfDriftX,10),2)+Math.pow(n(v.surfDriftY,4),2));
    return " Corner travel "+f(drift*n(v.surfDur,6))+" px over clip; mesh cells "+
      (n(v.surfMesh,8)*n(v.surfMesh,8))+"; perspective shear "+f(n(v.surfPersp,14)*n(v.surfH,38)/100)+" %."; }
  if(RV_KIND==="tracker"){ var drift2=Math.sqrt(Math.pow(n(v.trkDriftX,18),2)+Math.pow(n(v.trkDriftY,-6),2));
    var endX=n(v.trkX,50)+n(v.trkDriftX,18)*n(v.trkDur,6)/19.2;
    var endY=n(v.trkY,50)+n(v.trkDriftY,-6)*n(v.trkDur,6)/10.8;
    return " Track travel "+f(drift2*n(v.trkDur,6))+" px; predicted end ("+f(endX)+" %, "+f(endY)+
      " %); keyframe spacing "+f(n(v.trkDur,6)/Math.max(n(v.trkKeys,25)-1,1))+" s at "+n(v.trkConfidence,82)+" % confidence."; }
  return "";
}
function rvReadout(){
  var v=rvVals(); var lines=[];
  var keys=Object.keys(v);
  for(var i=0;i<keys.length;i++) lines.push(keys[i]+" = "+Math.round(v[keys[i]]*100)/100);
  var extra="";
  if(RV_KIND==="meter"){ var gain=v.metTarget-v.metLufs; var peakAfter=v.metPeak+gain;
    extra="Gain change "+gain.toFixed(1)+" dB; peak after "+peakAfter.toFixed(1)+" dBFS; ceiling headroom "+(v.metCeiling-peakAfter).toFixed(1)+" dB."; }
  else if(RV_KIND==="phase"){ extra=v.phCorr<0?"Out of phase: narrow width toward "+Math.max(20,Math.round(v.phWidth*0.45))+"%.":
    (v.phCorr<0.35?"Weak mono compatibility: reduce width and check mono loss.":"Mono compatible. Width "+v.phWidth+"% is safe."); }
  else if(RV_KIND==="analyser"){ var bands=[v.faSub,v.faBass,v.faLowMid,v.faMid,v.faPresence,v.faAir];
    var names=["40Hz","120Hz","400Hz","1kHz","3.5kHz","10kHz"]; var parts=[];
    for(var b=0;b<6;b++){ var target=-6+v.faTarget*(b-2.5); parts.push(names[b]+" "+(target-bands[b]>=0?"+":"")+(target-bands[b]).toFixed(1)+"dB"); }
    extra="Suggested EQ: "+parts.join(", ")+"."; }
  else if(RV_KIND==="surround"){ var front=(v.surL+v.surR)/2; var rear=(v.surLs+v.surRs)/2;
    extra="Center vs front "+(v.surC-front).toFixed(1)+" dB; rear vs front "+(rear-front).toFixed(1)+" dB; LFE vs front "+(v.surLfe-front).toFixed(1)+" dB."; }
  else if(RV_KIND==="scopes"){ extra="Black "+v.scopeBlack+"%, white "+v.scopeWhite+"%, exposure "+v.scopeExposure+" EV. Keep skin near the vectorscope skin line at "+v.scopeSkin+"% saturation."; }
  else if(RV_KIND==="node"){ extra="Tree: "+v.nodeSerial+" serial, "+v.nodeParallel+" parallel, "+v.nodeLayer+" layer, "+v.nodeKey+" key nodes."; }
  else if(RV_KIND==="foley"){ extra="About "+Math.round(v.folRate*v.folDur/60)+" cues over "+v.folDur+" s at "+v.folLevel+"% level."; }
  else { extra="Settings ready. Apply creates editable keys/nulls in the active comp."; }
  extra=extra+rvDeep(v);
  var txt=extra+"  |  "+lines.join("; ");
  try{ ui.setText("rvReadout",txt); }catch(e){}
  rvStatus(extra);
  return txt;
}
function rvKey(p,t,val){ if(!p) return false; try{ if(p.setValueAtTime){ p.setValueAtTime(t,val); return true; } }catch(e){}
  try{ p.setValue(val); return true; }catch(e){ return false; } }
function rvSelected(c){ var s=c.selectedLayers||[]; return s.length?s[0]:null; }
function vdNodeStages(layer, v) {
  // Resolve: apply real node-stage effects to the selected layer, not just
  // planning keys. Colour kinds get primaries -> qualifier -> halation;
  // audio kinds get a Fairlight levelling stage.
  var n = 0;
  function add(id, settings) {
    try {
      var fx = layer.addEffect("plugin." + id);
      if (!fx) return;
      for (var k in settings) { try { fx.property(k).setValue(settings[k]); } catch (e) {} }
      n++;
    } catch (e2) {}
  }
  var grade = (v.nodeGrade !== undefined ? v.nodeGrade : (v.galSat !== undefined ? 70 : 75));
  if (RV_KIND === "meter" || RV_KIND === "phase" || RV_KIND === "analyser" ||
      RV_KIND === "surround" || RV_KIND === "foley") {
    add("community.premiere-resolve.resolve-dialogue-leveler",
        {compThreshold: -18, compRatio: 2.5, limitThreshold: -1});
  } else {
    add("community.premiere-resolve.resolve-primaries-wheels",
        {strength: Math.round(grade * 0.7), gainMaster: 1, liftMaster: 0, gammaMaster: 0});
    if (RV_KIND === "node" || RV_KIND === "gallery" || RV_KIND === "scopes")
      add("community.premiere-resolve.resolve-qualifier", {strength: Math.round(grade * 0.5)});
    add("community.premiere-resolve.resolve-halation", {strength: Math.round(grade * 0.3)});
  }
  return n;
}
function rvApply(){
  return rvGuard("Apply",function(){
    var c=rvComp(); var v=rvVals();
    var t0=Number(c.time||0);
    var dur=10; var keysN=25;
    var durIds=["trkDur","stabDur","surfDur","nodeDur","scopeDur","galDur","faDur","metDur","phDur","surDur","folDur"];
    for(var i=0;i<durIds.length;i++) if(v[durIds[i]]!==undefined) dur=v[durIds[i]];
    var keyIds=["trkKeys","stabKeys","surfKeys"];
    for(var j=0;j<keyIds.length;j++) if(v[keyIds[j]]!==undefined) keysN=Math.max(2,Math.round(v[keyIds[j]]));
    var seed=7; var seedIds=["trkSeed","stabSeed","surfSeed","nodeSeed","scopeSeed","galSeed","faSeed","metSeed","phSeed","surSeed","folSeed"];
    for(var s=0;s<seedIds.length;s++) if(v[seedIds[s]]!==undefined) seed=v[seedIds[s]];
    var rnd=rvRand(seed*131+17);
    var rvAuto=0; for(var ai=0;ai<RV_FIELDS.length;ai++){ var af=RV_FIELDS[ai];
      if(v[af.id]!==undefined && af.max>af.min) rvAuto+=((v[af.id]-af.def)/(af.max-af.min)); }
    rvAuto=RV_FIELDS.length?rvAuto/RV_FIELDS.length:0;
    var W=c.width||1920, H=c.height||1080;
    var layer=null;
    try{ layer=c.layers.addNull(); }catch(e){ layer=null; }
    if(!layer){ try{ layer=c.layers.addSolid([0.2,0.6,1.0],"[RV] "+RV_NAME,80,80); }catch(e2){} }
    if(!layer) throw new Error("Could not create a layer in this comp.");
    layer.name="[RV] "+RV_NAME+(RV_CURRENT>=0?" - "+RV_CATALOG[RV_CURRENT].name:"");
    try{ layer.inPoint=t0; layer.outPoint=Math.min(c.duration||t0+dur,t0+dur); }catch(e){}
    var pos=null,opa=null,scl=null,rot=null;
    try{ pos=layer.position; }catch(e){}
    try{ opa=layer.opacity; }catch(e){}
    try{ scl=layer.scale; }catch(e){}
    try{ rot=layer.rotation; }catch(e){}
    var cx=W*0.5, cy=H*0.5;
    if(v.trkX!==undefined){ cx=W*v.trkX/100; cy=H*v.trkY/100; }
    var driftX=(v.trkDriftX||v.surfDriftX||0), driftY=(v.trkDriftY||v.surfDriftY||0);
    var pan=(v.trkPan||0), tilt=(v.trkTilt||0);
    var shake=(v.stabAmt||0), zoomBase=(v.stabZoom||100);
    var smooth=((v.trkSmooth!==undefined?v.trkSmooth:(v.stabSmooth!==undefined?v.stabSmooth:(v.surfSmooth!==undefined?v.surfSmooth:65))))/100;
    for(var k=0;k<keysN;k++){
      var f=keysN<=1?0:k/(keysN-1); var t=t0+f*dur;
      var wob=(rnd()-0.5)*2*(1-smooth*0.8);
      var x=cx+driftX*f*dur+Math.sin(f*6.28318)*pan*0.5+wob*shake;
      var y=cy+driftY*f*dur+Math.cos(f*6.28318)*tilt*0.5+(rnd()-0.5)*2*shake*(1-smooth*0.8);
      if(RV_KIND==="node"){ x=W*0.18+(k%6)*(v.nodeSpacing||150); y=H*0.25+Math.floor(k/6)*130; }
      if(RV_KIND==="foley"){ x=W*(0.1+0.8*f); y=H*(0.75-0.4*Math.abs(Math.sin(f*20))); }
      rvKey(pos,t,[x,y]);
      var zoom=zoomBase+((v.trkZoom||v.surfZoom||0))*f+rvAuto*8;
      rvKey(scl,t,[zoom,zoom]);
      rvKey(rot,t,((v.trkRot||v.surfRot||0))*f+(rnd()-0.5)*(v.stabRot||0));
      var op=Math.max(35,Math.min(100,100-Math.abs(rvAuto)*18));
      if(RV_KIND==="scopes") op=v.scopeOpacity||55;
      if(RV_KIND==="foley") op=(v.folLevel||82)*(0.7+rnd()*0.5);
      if(RV_KIND==="meter") op=Math.max(5,Math.min(100,100+(v.metTarget-v.metLufs)*4));
      rvKey(opa,t,Math.max(0,Math.min(100,op)));
    }
    // markers for cue / node / still kinds
    try{
      if(layer.marker && layer.marker.setValueAtTime){
        var nMark=(RV_KIND==="foley")?Math.min(60,Math.round((v.folRate||72)*(v.folDur||24)/60)):Math.min(24,keysN);
        for(var m=0;m<nMark;m++){ var mf=nMark<=1?0:m/(nMark-1);
          layer.marker.setValueAtTime(t0+mf*dur,{comment:RV_NAME+" cue "+(m+1)}); }
      }
    }catch(e){}
    // also keyframe selected layer opacity for meter/foley level rides
    if(RV_KIND==="meter"||RV_KIND==="foley"){
      var sel=rvSelected(c);
      if(sel && sel!==layer){ try{ var lp=sel.opacity;
        for(var q=0;q<keysN;q++){ var qf=keysN<=1?0:q/(keysN-1);
          rvKey(lp,t0+qf*dur,Math.max(0,Math.min(100,(RV_KIND==="meter"?100+(v.metTarget-v.metLufs)*4:(v.folLevel||82))))); }
      }catch(e){} }
    }
    var vdSel=rvSelected(c); var vdN=vdSel?vdNodeStages(vdSel,v):0;
    rvStatus("Applied "+RV_NAME+": "+keysN+" keys over "+dur+" s on "+layer.name+", "+vdN+" node-stage effect(s) on the selected layer. Keys stay editable.");
    return true;
  });
}
function rvCopy(){
  var txt=RV_NAME+"\n"+rvReadout();
  try{ clipboard.writeText(txt); rvStatus("Settings copied."); }catch(e){ try{ ui.alert(txt); }catch(e2){ rvStatus(txt); } }
}
function rvSave(){ var s=rvVals(); try{ storage.set("rv.settings."+RV_KIND,s); rvStatus("Settings saved."); }catch(e){ rvFail(e); } }
function rvLoad(){ var s=null; try{ s=storage.get("rv.settings."+RV_KIND,null); }catch(e){}
  if(!s){ rvStatus("No saved settings yet."); return; }
  var n=0; for(var i=0;i<RV_FIELDS.length;i++){ var f=RV_FIELDS[i];
    if(s[f.id]!==undefined){ try{ ui.set(f.id,s[f.id]); n++; }catch(e){} } }
  rvReadout(); rvStatus("Settings loaded ("+n+" controls)."); }
function rvReset(){ try{ ui.set("rvSearch",""); }catch(e){} rvRefresh();
  for(var i=0;i<RV_FIELDS.length;i++){ try{ ui.set(RV_FIELDS[i].id,RV_FIELDS[i].def); }catch(e){} }
  rvReadout(); rvStatus("Panel reset."); }
function rvDetails(){
  var t=RV_CURRENT>=0?RV_CATALOG[RV_CURRENT]:null;
  var txt=RV_NAME+(t?"\nPreset: "+t.name+"\n"+t.detail:"")+"\n\n"+rvReadout()+"\n\nStills store settings and markers, not frame grabs; apply the numbers in your grade node.";
  try{ ui.alert(txt); }catch(e){ rvStatus(txt); }
}

// Batch D host-character workflow action (Resolve Host Check).
function d2HostCheck() {
  var items = ["Resolve Color: filmic shoulder + qualifier d2skin protection","Node order: balance -> qualifier/window -> look -> grain","Check qualifier matte in highlight mode before grading","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Resolve Gallery Stills: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Resolve Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Resolve Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Resolve Host Check done"); } catch (e5) {}
}
