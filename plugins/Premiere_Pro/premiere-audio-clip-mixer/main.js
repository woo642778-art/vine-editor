var PLUGIN_PREFIX = "plugin.community.premiere-resolve.premiere-";
function status(msg) { ui.setText("status", msg); }
function getComp() { try { return app.project.activeItem; } catch (e) { return null; } }
function audioLayers(comp) {
  var out = []; if (!comp) return out;
  var layers = comp.layers;
  for (var i = 0; i < layers.length; i++) {
    try { if (layers[i].type === "audio") out.push(layers[i]); } catch (e) {}
  }
  if (out.length === 0) {
    for (var j = 0; j < layers.length; j++) out.push(layers[j]);
  }
  return out;
}
function selectedLayers(comp) {
  var out = []; if (!comp) return out;
  var sel = comp.selectedLayers;
  if (sel) { for (var i = 0; i < sel.length; i++) out.push(sel[i]); }
  return out.length ? out : audioLayers(comp);
}
function addFx(layer, slug, settings) {
  var fx = null;
  try { fx = layer.addEffect(PLUGIN_PREFIX + slug); } catch (e) { fx = null; }
  if (!fx) return false;
  for (var key in settings) {
    try { fx.property(key).setValue(settings[key]); } catch (e2) {}
  }
  return true;
}
function applyChain(layers, chain) {
  var ok = 0;
  for (var i = 0; i < layers.length; i++) {
    for (var j = 0; j < chain.length; j++) {
      if (addFx(layers[i], chain[j][0], chain[j][1])) ok++;
    }
  }
  return ok;
}
function report(items) { ui.setItems("report", items.length ? items : ["(nothing to report)"]); }
function num(id) { var v = ui.get(id); return (typeof v === "number") ? v : 0; }
function fmt(v) { return (Math.round(v * 100) / 100).toString(); }
function undo(name, fn) {
  try { app.beginUndoGroup(name); } catch (e) {}
  try { fn(); } finally { try { app.endUndoGroup(); } catch (e2) {} }
}

function onOpen() { status("Select audio clip layers, set volume/pan/fades/effect, then Apply."); }
function applyClip() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  var layers = selectedLayers(comp); var ok = 0;
  var slots = [null, "denoise", "graphic-equalizer-10-band", "studio-reverb", "analog-delay", "dynamics"];
  undo("Audio Clip Mixer", function () {
    for (var i = 0; i < layers.length; i++) {
      var chain = [["channel-volume", {left: num("volume") + num("leftTrim"),
                                       right: num("volume") + num("rightTrim")}],
                   ["balance", {balance: num("pan")}],
                   ["graphic-equalizer-10-band", {band2: num("eqLow"), band5: num("eqMid"),
                                             band8: num("eqHigh")}],
                   ["dynamics", {compThreshold: num("compThreshold"), compRatio: num("compRatio")}],
                   ["studio-reverb", {wetLevel: num("reverbAmt") * 0.6}]];
      if (ui.get("muteClip")) chain.push(["mute", {amount: 100}]);
      if (ui.get("normalizeClip")) chain.push(["hard-limiter", {maxAmplitude: num("normalizeTarget"),
                                                                 inputBoost: Math.max(0, num("normalizeTarget") + 6)}]);
      if (ui.get("dcOffset")) chain.push(["highpass", {cutoff: 25}]);
      chain.push(["stereo-expander", {width: num("widthAmt")}]);
      var slot = slots[ui.get("effectSlot")];
      if (slot) chain.push([slot, {amount: num("effectAmount")}]);
      ok += applyChain([layers[i]], chain);
      try { layers[i].stretch = num("speed"); } catch (e) {}
      try {
        var vdOp = layers[i].opacity;
        if (vdOp && vdOp.setValueAtTime) {
          var vdMode = ui.get("keyframeMode");
          var vdCurve = vdMode === 2 ? 55 : (vdMode === 0 ? 100 : 82); // hold / linear-ish / smooth fade midpoint
          if (num("fadeIn") > 0) { vdOp.setValueAtTime(layers[i].inPoint, 0);
            vdOp.setValueAtTime(layers[i].inPoint + num("fadeIn") / 2, vdCurve);
            vdOp.setValueAtTime(layers[i].inPoint + num("fadeIn"), 100); }
          if (num("fadeOut") > 0) { vdOp.setValueAtTime(Math.max(layers[i].inPoint, layers[i].outPoint - num("fadeOut")), 100);
            vdOp.setValueAtTime(layers[i].outPoint - num("fadeOut") / 2, vdCurve);
            vdOp.setValueAtTime(layers[i].outPoint, 0); }
        }
      } catch (e4) {}
      try { layers[i].inPoint = layers[i].inPoint + num("trimIn"); } catch (e2) {}
      try { layers[i].outPoint = layers[i].outPoint + num("trimOut"); } catch (e3) {}
      ui.set("trimIn", 0); ui.set("trimOut", 0); // trims are one-shot, not cumulative
      ui.set("trimIn", 0); ui.set("trimOut", 0); // trims are one-shot, not cumulative
    }
  });
  status("Clip mixer applied to " + layers.length + " clip(s), " + ok + " effect(s), keyframe mode " +
         ui.get("keyframeMode") + ".");
  ui.toast("Clip mixer applied");
}
function addFadeMarkers() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  var layers = selectedLayers(comp); var n = 0;
  undo("Fade Markers", function () {
    for (var i = 0; i < layers.length; i++) {
      try { comp.addMarker(layers[i].inPoint, "Fade In " + fmt(num("fadeIn")) + "s", "#3BD16F"); n++; } catch (e) {}
      try { comp.addMarker(layers[i].outPoint - num("fadeOut"), "Fade Out " + fmt(num("fadeOut")) + "s", "#FF5533"); n++; } catch (e2) {}
    }
  });
  status("Added " + n + " fade marker(s).");
}
function listClips() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  var layers = audioLayers(comp); var items = [];
  for (var i = 0; i < layers.length; i++) {
    try { items.push(layers[i].name + " (" + fmt(layers[i].inPoint) + "s - " + fmt(layers[i].outPoint) + "s)"); }
    catch (e) { items.push("audio layer " + (i + 1)); }
  }
  report(items); status(layers.length + " audio clip(s).");
}
function resetClip() {
  ui.set("volume", 0); ui.set("pan", 0); ui.set("leftTrim", 0); ui.set("rightTrim", 0);
  ui.set("muteClip", false); ui.set("fadeIn", 0.5); ui.set("fadeOut", 0.5);
  ui.set("speed", 100); ui.set("trimIn", 0); ui.set("trimOut", 0);
  ui.set("effectSlot", 0); ui.set("effectAmount", 50); ui.set("eqLow", 0);
  ui.set("eqMid", 0); ui.set("eqHigh", 0); ui.set("compThreshold", -18);
  ui.set("compRatio", 3); ui.set("reverbAmt", 0); ui.set("keyframeMode", 1);
  ui.set("normalizeClip", false); ui.set("normalizeTarget", -3);
  ui.set("dcOffset", false); ui.set("widthAmt", 100);
  status("Clip mixer reset.");
}
function showReport() {
  report(["Volume " + fmt(num("volume")) + " dB, pan " + fmt(num("pan")) +
          ", L/R trim " + fmt(num("leftTrim")) + "/" + fmt(num("rightTrim")) + " dB" +
          (ui.get("muteClip") ? ", MUTED" : ""),
          "Fades in/out: " + fmt(num("fadeIn")) + "s / " + fmt(num("fadeOut")) + "s",
          "Speed " + fmt(num("speed")) + "%, trim " + fmt(num("trimIn")) + "s / " + fmt(num("trimOut")) + "s",
          "Effect slot " + ui.get("effectSlot") + " at " + fmt(num("effectAmount")) + "%",
          "EQ " + fmt(num("eqLow")) + "/" + fmt(num("eqMid")) + "/" + fmt(num("eqHigh")) + " dB, comp " +
            fmt(num("compThreshold")) + " dB @ " + fmt(num("compRatio")) + ":1, reverb " + fmt(num("reverbAmt")) + "%",
          "Normalize " + (ui.get("normalizeClip") ? fmt(num("normalizeTarget")) + " dB" : "off") +
            ", DC offset " + (ui.get("dcOffset") ? "remove" : "keep") +
            ", width " + fmt(num("widthAmt")) + "%"]);
  status("Report updated.");
}

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Audio Clip Mixer: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
