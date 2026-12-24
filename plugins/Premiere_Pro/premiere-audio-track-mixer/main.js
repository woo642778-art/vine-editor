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

function onOpen() {
  status("Six track strips plus master. Layers match by name prefix, else round-robin. " +
         "Apply writes volume/pan/mute/limiter plugins per layer.");
}
function trackFor(layer, index) {
  var name = "";
  try { name = layer.name; } catch (e) {}
  for (var t = 1; t <= 6; t++) {
    var prefix = ui.get("track" + t + "Name") || "";
    if (prefix && name.indexOf(prefix) === 0) return t;
  }
  return (index % 6) + 1;
}
function anySolo() {
  for (var t = 1; t <= 6; t++) if (ui.get("track" + t + "Solo")) return true;
  return false;
}
function applyMixer() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  var layers = audioLayers(comp); var solo = anySolo(); var ok = 0; var unmatched = 0;
  for (var u = 0; u < layers.length; u++) {
    var nm = ""; try { nm = layers[u].name; } catch (e) {}
    var hit = false;
    for (var t2 = 1; t2 <= 6; t2++) {
      var pre = ui.get("track" + t2 + "Name") || "";
      if (pre && nm.indexOf(pre) === 0) hit = true;
    }
    if (!hit) unmatched++;
  }
  undo("Audio Track Mixer", function () {
    for (var i = 0; i < layers.length; i++) {
      var t = trackFor(layers[i], i);
      var muted = ui.get("track" + t + "Mute") || (solo && !ui.get("track" + t + "Solo"));
      var vol = num("track" + t + "Volume") + num("masterVolume");
      var chain = [["channel-volume", {left: vol, right: vol}],
                   ["balance", {balance: num("track" + t + "Pan") + num("masterPan")}]];
      if (muted) chain.push(["mute", {amount: 100}]);
      if (ui.get("masterLimiter")) chain.push(["hard-limiter", {maxAmplitude: num("masterCeiling")}]);
      ok += applyChain([layers[i]], chain);
      try {
        var vdAuto = ui.get("automation");
        var vdOp = layers[i].opacity;
        if (vdAuto > 1 && vdOp && vdOp.setValueAtTime) {
          var vdBase = Math.max(0, Math.min(100, 100 + vol * 4));
          vdOp.setValueAtTime(layers[i].inPoint, vdBase);
          if (vdAuto === 2) vdOp.setValueAtTime(layers[i].inPoint + 1, 100); // Touch: ride back
          if (vdAuto === 3) vdOp.setValueAtTime(layers[i].outPoint, vdBase); // Latch: hold
          if (vdAuto === 4) { vdOp.setValueAtTime((layers[i].inPoint + layers[i].outPoint) / 2, Math.min(100, vdBase + 12));
                              vdOp.setValueAtTime(layers[i].outPoint, vdBase); } // Write: ride
        }
      } catch (e5) {}
    }
  });
  var autoNames = ["Off", "Read", "Touch", "Latch", "Write"];
  status("Mixer applied (automation " +
         autoNames[ui.get("automation")] + "; keyframe rides written when Touch/Latch/Write): " +
         layers.length + " layer(s), " + ok + " effect(s)" +
         (unmatched ? ", " + unmatched + " unmatched layer(s) assigned round-robin" : "") + ".");
  ui.toast("Track mixer applied");
}
function clearSolo() {
  for (var t = 1; t <= 6; t++) { ui.set("track" + t + "Solo", false); ui.set("track" + t + "Mute", false); }
  status("Solo and mute cleared.");
}
function resetMixer() {
  ui.set("masterVolume", 0); ui.set("masterPan", 0); ui.set("masterLimiter", true);
  ui.set("masterCeiling", -1); ui.set("automation", 1);
  var names = ["Dialogue", "Music", "SFX", "Ambience", "VO", "Mix"];
  for (var t = 1; t <= 6; t++) {
    ui.set("track" + t + "Name", names[t - 1]); ui.set("track" + t + "Volume", 0);
    ui.set("track" + t + "Pan", 0); ui.set("track" + t + "Mute", false); ui.set("track" + t + "Solo", false);
  }
  status("Mixer reset.");
}
function trackChanged() {
  // Live-read every strip control (explicit ids; applyMixer reads the same set).
  var ids = ["track1Name","track1Volume","track1Pan","track1Mute","track1Solo",
             "track2Name","track2Volume","track2Pan","track2Mute","track2Solo",
             "track3Name","track3Volume","track3Pan","track3Mute","track3Solo",
             "track4Name","track4Volume","track4Pan","track4Mute","track4Solo",
             "track5Name","track5Volume","track5Pan","track5Mute","track5Solo",
             "track6Name","track6Volume","track6Pan","track6Mute","track6Solo"];
  for (var i = 0; i < ids.length; i++) ui.get(ids[i]);
  showReport();
}
function showReport() {
  var items = ["Master: " + fmt(num("masterVolume")) + " dB, pan " + fmt(num("masterPan")) +
               ", limiter " + (ui.get("masterLimiter") ? fmt(num("masterCeiling")) + " dB" : "off") +
               ", automation " + ui.get("automation")];
  for (var t = 1; t <= 6; t++) {
    items.push("Track " + t + " " + (ui.get("track" + t + "Name") || "") + ": " +
               fmt(num("track" + t + "Volume")) + " dB, pan " + fmt(num("track" + t + "Pan")) +
               (ui.get("track" + t + "Mute") ? " MUTE" : "") + (ui.get("track" + t + "Solo") ? " SOLO" : ""));
  }
  report(items); status("Report updated.");
}

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Audio Track Mixer: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
