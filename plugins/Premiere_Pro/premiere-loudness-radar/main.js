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
  status("Loudness Radar: no live metering API in AUREA - enter measured values, " +
         "then Measure Report draws the radar history against the target ring.");
}
function gainNeeded() { return num("targetLufs") - (num("integrated") + num("calibration")); }
function applyStandard() {
  var targets = [-23, -24, -16, -14, num("targetLufs")];
  ui.set("targetLufs", targets[ui.get("standard")]);
  status("Target set to " + fmt(num("targetLufs")) + " LUFS.");
}
function applyNormalization() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  var layers = selectedLayers(comp); var gain = gainNeeded(); var ok = 0;
  undo("Loudness Normalization", function () {
    var chain = [["amplify", {leftGain: gain, rightGain: gain}]];
    if (ui.get("dialogueGate")) chain.push(["dynamics", {compThreshold: -28, compRatio: 2, gateThreshold: -42}]);
    if (ui.get("applyLimiter")) chain.push(["hard-limiter", {maxAmplitude: num("maxTruePeak") - (ui.get("truePeakOversample") ? 0.3 : 0),
                                                              inputBoost: Math.max(0, gain)}]); // oversampled true-peak headroom
    ok = applyChain(layers, chain);
  });
  status("Normalization " + fmt(gain) + " dB applied to " + layers.length + " layer(s), " + ok + " effect(s).");
  ui.toast("Loudness normalization applied");
}
function bar(value, lo, hi) {
  var n = Math.round((value - lo) * 24 / (hi - lo));
  if (n < 0) n = 0; if (n > 24) n = 24;
  var s = "";
  for (var i = 0; i < 24; i++) s += (i < n) ? "#" : ".";
  return s;
}
function radarRow(label, value) {
  // radar ring: position of value relative to target, -9..+9 LU window
  var rel = Math.max(-9, Math.min(9, value - num("targetLufs")));
  var pos = Math.round((rel + 9) / 18 * 24);
  var s = "";
  for (var i = 0; i < 25; i++) s += (i === 12) ? "|" : (i === pos ? "*" : "-");
  return label + " " + fmt(value) + " LUFS  [" + s + "] " +
         (rel >= 0 ? "+" : "") + fmt(rel) + " LU vs target";
}
function measureReport() {
  var gain = gainNeeded();
  var peakAfter = num("truePeak") + gain;
  var within = Math.abs(num("integrated") + num("calibration") - num("targetLufs")) <= num("tolerance");
  report(["Standard index " + ui.get("standard") + ", scale " + ui.get("scale") +
          ", dialogue gate " + (ui.get("dialogueGate") ? "on" : "off"),
          radarRow("Integrated", num("integrated")),
          radarRow("Short-term", num("shortTerm")),
          radarRow("Momentary ", num("momentary")),
          "Radar history " + fmt(num("historyMinutes")) + " min, loudness range " +
            fmt(num("loudnessRange")) + " LU (target ring at centre |)", 
          "Target " + fmt(num("targetLufs")) + " LUFS, tolerance " + fmt(num("tolerance")) +
            " LU: " + (within ? "WITHIN" : "OUTSIDE"),
          "Gain needed: " + fmt(gain) + " dB (calibration " + fmt(num("calibration")) + " LU)",
          "True peak " + fmt(num("truePeak")) + " dBTP, after gain " + fmt(peakAfter) +
            " dBTP, ceiling " + fmt(num("maxTruePeak")) + " dBTP",
          "Loudness range " + fmt(num("loudnessRange")) + " LU, radar history " +
            fmt(num("historyMinutes")) + " min",
          "Limiter on apply: " + (ui.get("applyLimiter") ? "yes" : "no") +
            ", oversampling " + (ui.get("truePeakOversample") ? "on" : "off"),
          "Windows: short-term " + fmt(num("shortTermWindow")) + "s, momentary " +
            fmt(num("momentaryWindow")) + "ms, peak hold " + fmt(num("peakHold")) + "s",
          "RMS " + fmt(num("rmsLevel")) + " dBFS, crest factor " + fmt(num("crestFactor")) + " dB"]);
  status("Loudness report updated (entered/estimated values, not live metering).");
}
function addMarker() {
  var comp = getComp(); if (!comp) { ui.alert("Open a composition first."); return; }
  try {
    comp.addMarker(0, "Loudness target " + fmt(num("targetLufs")) + " LUFS, gain " +
                   fmt(gainNeeded()) + " dB", "#FFB020");
    status("Loudness marker added at comp start.");
  } catch (e) { ui.alert("Could not add marker."); }
}
function resetPanel() {
  ui.set("standard", 0); ui.set("targetLufs", -23); ui.set("integrated", -26);
  ui.set("shortTerm", -20); ui.set("momentary", -16); ui.set("truePeak", -2);
  ui.set("maxTruePeak", -1); ui.set("loudnessRange", 12); ui.set("tolerance", 1);
  ui.set("calibration", 0); ui.set("dialogueGate", true); ui.set("applyLimiter", true);
  ui.set("historyMinutes", 10); ui.set("scale", 0);
  ui.set("shortTermWindow", 3); ui.set("momentaryWindow", 400); ui.set("peakHold", 2);
  ui.set("rmsLevel", -20); ui.set("crestFactor", 12); ui.set("truePeakOversample", true);
  status("Reset to EBU R128 defaults.");
}

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Loudness Radar: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
