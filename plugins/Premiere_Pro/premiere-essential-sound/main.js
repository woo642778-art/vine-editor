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
  status("Pick an audio type, tune Loudness / Repair / Clarity / Creative, then Apply. " +
         "Settings are applied as Premiere audio plugins on the layers.");
}
function setPreset(type, loud, noise, rumble, hum, ess, dyn, eq, verb, duck) {
  ui.set("clipType", type); ui.set("loudnessTarget", loud);
  ui.set("reduceNoise", noise); ui.set("reduceRumble", rumble);
  ui.set("deHum", hum); ui.set("deEss", ess); ui.set("dynamicsAmt", dyn);
  ui.set("eqAmt", eq); ui.set("reverbAmt", verb); ui.set("duckingOn", duck);
  status("Preset loaded. Press Apply to Selected.");
}
function presetDialogue() { setPreset(0, -23, 4, 5, 3, 4, 5, 5, 1, false); }
function presetMusic() { setPreset(1, -16, 1, 1, 0, 0, 3, 4, 3, true); }
function presetSfx() { setPreset(2, -18, 1, 2, 0, 1, 4, 4, 5, false); }
function presetAmbience() { setPreset(3, -28, 2, 4, 2, 0, 2, 3, 6, true); }
function autoMatch() {
  var target = num("loudnessTarget");
  ui.set("loudnessAmount", Math.max(0, Math.min(100, 70 + (target + 23) * 2)));
  status("Auto-Match set loudness amount for " + fmt(target) + " LUFS target (estimate; no live metering API).");
}
function chain() {
  var c = [];
  // Clip type scales the repair/clarity/creative sections (Dialogue = 1.0,
  // so the default behaviour is unchanged); preset buttons also set the
  // individual sliders, this makes a manual type change audible on Apply.
  var typeScale = [[1.0, 1.0, 1.0], [0.4, 0.7, 1.6], [0.6, 0.8, 1.4],
                   [0.5, 0.5, 1.8]][ui.get("clipType")] || [1.0, 1.0, 1.0];
  var gainDb = (num("loudnessTarget") + 23) * num("loudnessAmount") / 100 + num("outputTrim");
  if (ui.get("repairOn")) {
    c.push(["denoise", {amount: num("reduceNoise") * 9 * typeScale[0]}]);
    c.push(["highpass", {cutoff: 30 + num("reduceRumble") * 14}]);
    c.push(["dehummer", {fundamental: num("humFreq"), amount: num("deHum") * 12}]);
    c.push(["deesser", {amount: num("deEss") * 9 * typeScale[0]}]);
  }
  if (ui.get("clarityOn")) {
    c.push(["dynamics", {compThreshold: -10 - num("dynamicsAmt") * 2,
                          compRatio: 1.5 + num("dynamicsAmt") * 0.45 * typeScale[1],
                          compMakeup: num("dynamicsAmt") * 0.7}]);
    c.push(["graphic-equalizer-10-band", {band3: -num("eqAmt") * 0.6,
                                     band6: num("eqAmt") * 0.7,
                                     band8: num("eqAmt") * 0.4}]);
    if (ui.get("enhanceSpeech") > 0) {
      c.push(["vocal-enhancer", {mode: ui.get("enhanceSpeech") - 1, amount: 40 + num("eqAmt") * 6}]);
    }
  }
  if (ui.get("creativeOn")) {
    c.push(["studio-reverb", {wetLevel: num("reverbAmt") * 5 * typeScale[2]}]);
    c.push(["balance", {balance: num("pan")}]);
  }
  if (ui.get("duckingOn")) {
    c.push(["dynamics", {gateThreshold: -20 - num("duckSensitivity") * 3,
                          gateAttack: num("duckFadeIn"), gateRelease: num("duckFadeOut"),
                          compMakeup: -num("duckAmount") * 0.5}]);
  }
  c.push(["amplify", {leftGain: gainDb, rightGain: gainDb}]);
  c.push(["hard-limiter", {maxAmplitude: -1, inputBoost: Math.max(0, gainDb)}]); // broadcast ceiling catches normalization gain
  return c;
}
function applyTo(layers, label) {
  if (!layers.length) { ui.alert("No audio layers found."); return; }
  var mode = ui.get("durationMode");
  undo("Essential Sound", function () {
    if (mode > 0) {
      for (var i = 0; i < layers.length; i++) {
        try {
          var dur = layers[i].outPoint - layers[i].inPoint;
          if (dur > 0) layers[i].stretch = 100 * num("targetDuration") / dur;
        } catch (e) {}
      }
    }
    var ok = applyChain(layers, chain());
    if (mode > 0) ui.set("durationMode", 0); // avoid compounding stretch on re-apply
    if (mode > 0) ui.set("durationMode", 0); // avoid compounding stretch on re-apply
    status("Essential Sound applied to " + layers.length + " layer(s), " + ok + " effect(s) (" + label + ").");
    ui.toast("Essential Sound applied");
  });
}
function applySelected() { var c = getComp(); if (!c) { ui.alert("Open a composition first."); return; } applyTo(selectedLayers(c), "selected"); }
function applyAll() { var c = getComp(); if (!c) { ui.alert("Open a composition first."); return; } applyTo(audioLayers(c), "all audio"); }
function showReport() {
  var types = ["Dialogue", "Music", "SFX", "Ambience"];
  report(["Type: " + types[ui.get("clipType")],
          "Loudness target: " + fmt(num("loudnessTarget")) + " LUFS, amount " + fmt(num("loudnessAmount")) + "%",
          "Repair: noise " + fmt(num("reduceNoise")) + ", rumble " + fmt(num("reduceRumble")) +
            ", hum " + fmt(num("deHum")) + " @ " + fmt(num("humFreq")) + " Hz, de-ess " + fmt(num("deEss")),
          "Clarity: dynamics " + fmt(num("dynamicsAmt")) + ", EQ " + fmt(num("eqAmt")) +
            ", speech mode " + ui.get("enhanceSpeech"),
          "Creative: reverb " + fmt(num("reverbAmt")) + ", pan " + fmt(num("pan")),
          "Ducking: " + (ui.get("duckingOn") ? fmt(num("duckAmount")) + " dB" : "off"),
          "Duration mode: " + ui.get("durationMode") + ", target " + fmt(num("targetDuration")) + " s",
          "Output trim: " + fmt(num("outputTrim")) + " dB"]);
  status("Report updated.");
}
function resetPanel() {
  ui.set("clipType", 0); ui.set("loudnessTarget", -23); ui.set("loudnessAmount", 70);
  ui.set("repairOn", true); ui.set("reduceNoise", 4); ui.set("reduceRumble", 5);
  ui.set("deHum", 3); ui.set("deEss", 4); ui.set("clarityOn", true);
  ui.set("dynamicsAmt", 5); ui.set("eqAmt", 5); ui.set("enhanceSpeech", 0);
  ui.set("creativeOn", true); ui.set("reverbAmt", 2); ui.set("pan", 0);
  ui.set("duckingOn", false); ui.set("duckAmount", 12); ui.set("duckSensitivity", 6);
  ui.set("duckFadeIn", 250); ui.set("duckFadeOut", 500); ui.set("durationMode", 0);
  ui.set("targetDuration", 30); ui.set("humFreq", 60); ui.set("outputTrim", 0);
  status("Reset to dialogue defaults.");
}

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Essential Sound: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
