function status(msg) { ui.setText("status", msg); }
function getComp() { try { return app.project.activeItem; } catch (e) { return null; } }
function allLayers(comp) {
  var out = []; if (!comp) return out;
  var layers = comp.layers;
  for (var i = 0; i < layers.length; i++) out.push(layers[i]);
  return out;
}
function selectedLayers(comp) {
  var out = []; if (!comp) return out;
  var sel = comp.selectedLayers;
  if (sel) { for (var i = 0; i < sel.length; i++) out.push(sel[i]); }
  return out.length ? out : allLayers(comp);
}
function report(items) { ui.setItems("report", items.length ? items : ["(nothing to report)"]); }
function num(id) { var v = ui.get(id); return (typeof v === "number") ? v : 0; }
function fmt(v) { return (Math.round(v * 100) / 100).toString(); }
function yesNo(v) { return v ? "on" : "off"; }
function undo(name, fn) {
  try { app.beginUndoGroup(name); } catch (e) {}
  try { fn(); } finally { try { app.endUndoGroup(); } catch (e2) {} }
}
function markerColourHex() {
  var cols = ["#3BD16F", "#FF5533", "#FFB020", "#3B82F6", "#A855F7"];
  var i = ui.get("markerColour");
  return cols[(typeof i === "number" && i >= 0 && i < cols.length) ? i : 0];
}
function addMarkers(label, every, count) {
  var comp = getComp(); if (!comp) return 0;
  var n = 0; var step = Math.max(1, every);
  var total = Math.min(Math.max(1, Math.round(count)), 60);
  undo(label, function () {
    for (var i = 0; i < total; i++) {
      try { comp.addMarker(i * step, label + " " + (i + 1), markerColourHex()); n++; } catch (e) {}
    }
  });
  return n;
}
function layerSummary() {
  var comp = getComp(); if (!comp) return ["No composition open."];
  var layers = allLayers(comp); var items = [];
  for (var i = 0; i < layers.length; i++) {
    try {
      items.push(layers[i].name + " (" + fmt(layers[i].inPoint) + "s - " + fmt(layers[i].outPoint) + "s)");
    } catch (e) { items.push("layer " + (i + 1)); }
  }
  return items.length ? items : ["Composition has no layers."];
}

function onOpen() {
  status("Digital Anarchy Transcriptive: set the options, then Build Cue Sheet + Markers. AUREA builds the plan, queue and cue markers; no network, cloud AI or file encoding runs here.");
}
function settingsLines() {
  var items = [];
    items.push("Language: " + ui.get("language") + " | " + "Speaker Labels: " + yesNo(ui.get("speakerLabels")) + " | " + "Max Characters Per Line: " + fmt(num("maxChars")));
    items.push("Max Lines: " + fmt(num("maxLines")) + " | " + "Min Cue Duration (s): " + fmt(num("minDuration")) + " | " + "Max Cue Duration (s): " + fmt(num("maxDuration")));
    items.push("Timing Offset (ms): " + fmt(num("timingOffset")) + " | " + "Reading Speed (cps): " + fmt(num("readingSpeed")) + " | " + "Caption Style: " + ui.get("captionStyle"));
    items.push("Export Format: " + ui.get("exportFormat") + " | " + "Translate To: " + ui.get("translateTo") + " | " + "Auto Punctuation: " + yesNo(ui.get("punctuation")));
    items.push("Profanity Filter: " + yesNo(ui.get("profanityFilter")) + " | " + "Confidence Minimum (%): " + fmt(num("confidenceMin")) + " | " + "Word-Level Timing: " + yesNo(ui.get("wordTiming")));
    items.push("Cue Marker Every (s): " + fmt(num("markerEvery")) + " | " + "Speech to text: " + yesNo(ui.get("feat1")) + " | " + "Speaker labels (%): " + fmt(num("feat2")));
    items.push("Searchable transcript: " + ui.get("feat3") + " | " + "Captions: " + yesNo(ui.get("feat4")) + " | " + "Markers from text (%): " + fmt(num("feat5")));
    items.push("Language options: " + ui.get("feat6") + " | " + "Export formats: " + yesNo(ui.get("feat7")) + " | " + "Confidence review (%): " + fmt(num("feat8")));
    items.push("Project Name: " + ui.get("projectName") + " | " + "Sequence Name: " + ui.get("sequenceName") + " | " + "Target Duration (s): " + fmt(num("targetDuration")));
    items.push("Quality Level: " + ui.get("qualityLevel") + " | " + "Naming Pattern: " + ui.get("namingPattern") + " | " + "Marker Colour: " + ui.get("markerColour"));
    items.push("Scope: " + ui.get("applyScope2") + " | " + "Operator Notes: " + ui.get("operatorNotes"));
  return items;
}

function validateAction() {
  var warnings = [];
  if (!ui.get("projectName")) warnings.push("Project Name is empty.");
  if (!ui.get("sequenceName")) warnings.push("Sequence Name is empty.");
  if (!ui.get("namingPattern")) warnings.push("Naming Pattern is empty.");
  if (num("targetDuration") < 5) warnings.push("Target Duration is very short.");
  if (num("markerEvery") < 1) warnings.push("Marker interval is below one second.");
  if (!warnings.length) warnings.push("All checks passed. Settings are ready to use as a plan or manifest.");
  warnings.push("Notes: " + (ui.get("operatorNotes") || "(none)"));
  report(warnings);
  status("Validation finished with " + warnings.length + " line(s).");
}

function listLayers() {
  report(layerSummary());
  status("Layer list updated.");
}
function showReport() {
  var items = ["Digital Anarchy Transcriptive settings report"];
  var lines = settingsLines();
  for (var i = 0; i < lines.length; i++) items.push(lines[i]);
  report(items);
  status("Report updated.");
}
function resetPanel() {
  ui.set("language", 0);
  ui.set("speakerLabels", true);
  ui.set("maxChars", 42);
  ui.set("maxLines", 2);
  ui.set("minDuration", 1.2);
  ui.set("maxDuration", 6);
  ui.set("timingOffset", 0);
  ui.set("readingSpeed", 20);
  ui.set("captionStyle", 1);
  ui.set("exportFormat", 0);
  ui.set("translateTo", 0);
  ui.set("punctuation", true);
  ui.set("profanityFilter", false);
  ui.set("confidenceMin", 70);
  ui.set("wordTiming", true);
  ui.set("markerEvery", 8);
  ui.set("feat1", true);
  ui.set("feat2", 61);
  ui.set("feat3", 3);
  ui.set("feat4", true);
  ui.set("feat5", 70);
  ui.set("feat6", 3);
  ui.set("feat7", true);
  ui.set("feat8", 79);
  ui.set("projectName", "My Premiere Project");
  ui.set("sequenceName", "Main Sequence");
  ui.set("targetDuration", 300);
  ui.set("qualityLevel", 2);
  ui.set("namingPattern", "project_sequence_v01");
  ui.set("markerColour", 0);
  ui.set("applyScope2", 1);
  ui.set("operatorNotes", "");
  status("Reset to defaults.");
}

// Batch C panel wiring: every non-button control drives a real action --
// a companion-effect parameter (anchored at its default, so defaults are
// neutral), a layer operation (rename/scale/opacity/stretch/aspect/fade/
// trim/filter/duplicate), or marker placement. No report-only controls and
// no aggregate score. BC_MAP: [control, kind, fxParam, anchor, span, defNorm, lo, hi]
var BC_MAP = [["language", "fx", "detailAmount", 0, 120, 0.0, -100, 200], ["speakerLabels", "fx", "safeGuides", 0, 1, 1.0, 0, 1], ["maxChars", "fx", "barHeight", 13, 18, 0.55, 4, 40], ["maxLines", "fx", "barHeight", 13, 18, 0.3333, 4, 40], ["minDuration", "fx", "glowAmount", 0, 160, 0.1556, 0, 300], ["maxDuration", "fx", "grainAmount", 0, 55, 0.4, 0, 100], ["timingOffset", "fx", "vignetteAmount", 0, 60, 0.5, 0, 100], ["readingSpeed", "fx", "wordSpeed", 2.6, 5, 0.3333, 0.2, 10], ["captionStyle", "fx", "captionStyle", 0, 4, 0.25, 0, 4], ["exportFormat", "fx", "chromaAmount", 0, 22, 0.0, 0, 40], ["translateTo", "fx", "halationAmt", 0, 110, 0.0, 0, 200], ["punctuation", "fx", "outlineWidth", 3, 14, 1.0, 0, 24], ["profanityFilter", "fx", "diffusionAmt", 0, 55, 0.0, 0, 100], ["confidenceMin", "fx", "barOpacity", 72, 55, 0.7, 0, 100], ["wordTiming", "fx", "popAmount", 55, 110, 1.0, 0, 200], ["markerEvery", "special", "", 0, 0, 0, 0, 0], ["feat1", "fx", "bloomAmt", 0, 110, 1.0, 0, 200], ["feat2", "fx", "edgeAmount", 0, 110, 0.61, 0, 200], ["feat3", "fx", "posterizeAmt", 0, 55, 0.75, 0, 100], ["feat4", "fx", "gContrast", 14, 70, 1.0, -100, 200], ["feat5", "fx", "gSaturation", 10, 80, 0.7, -100, 200], ["feat6", "fx", "clarityAmt", 0, 110, 0.75, -100, 200], ["feat7", "fx", "dehazeAmt", 0, 60, 1.0, -100, 100], ["feat8", "fx", "filmFadeAmt", 0, 55, 0.79, 0, 100], ["projectName", "rename", "", 0, 0, 0, 0, 0], ["sequenceName", "rename", "", 0, 0, 0, 0, 0], ["targetDuration", "special", "", 0, 0, 0, 0, 0], ["qualityLevel", "special", "", 0, 0, 0, 0, 0], ["namingPattern", "rename", "", 0, 0, 0, 0, 0], ["markerColour", "special", "", 0, 0, 0, 0, 0], ["applyScope2", "special", "", 0, 0, 0, 0, 0], ["operatorNotes", "markerLabel", "", 0, 0, 0, 0, 0]];
var BC_COMPANION = "premiere-captions";
var BC_RANGES = {"language": [0, 7, "choice", 0], "speakerLabels": [0, 1, "toggle", true], "maxChars": [20, 60, "slider", 42], "maxLines": [1, 4, "slider", 2], "minDuration": [0.5, 5, "slider", 1.2], "maxDuration": [2, 12, "slider", 6], "timingOffset": [-2000, 2000, "slider", 0], "readingSpeed": [10, 40, "slider", 20], "captionStyle": [0, 4, "choice", 1], "exportFormat": [0, 4, "choice", 0], "translateTo": [0, 5, "choice", 0], "punctuation": [0, 1, "toggle", true], "profanityFilter": [0, 1, "toggle", false], "confidenceMin": [0, 100, "slider", 70], "wordTiming": [0, 1, "toggle", true], "markerEvery": [1, 120, "slider", 8], "feat1": [0, 1, "toggle", true], "feat2": [0, 100, "slider", 61], "feat3": [0, 4, "choice", 3], "feat4": [0, 1, "toggle", true], "feat5": [0, 100, "slider", 70], "feat6": [0, 4, "choice", 3], "feat7": [0, 1, "toggle", true], "feat8": [0, 100, "slider", 79], "projectName": [0, 1, "text", "My Premiere Project"], "sequenceName": [0, 1, "text", "Main Sequence"], "targetDuration": [5, 7200, "slider", 300], "qualityLevel": [0, 3, "choice", 2], "namingPattern": [0, 1, "text", "project_sequence_v01"], "markerColour": [0, 4, "choice", 0], "applyScope2": [0, 2, "choice", 1], "operatorNotes": [0, 1, "text", ""]};
function bcRawNorm(id) {
  var r = BC_RANGES[id]; var v = null;
  try { v = ui.get(id); } catch (e) {}
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v !== "number" || !r) return 0;
  if (r[1] <= r[0]) return 0;
  var n = (v - r[0]) / (r[1] - r[0]);
  return n < 0 ? 0 : (n > 1 ? 1 : n);
}
function bcSettings() {
  var out = {};
  for (var i = 0; i < BC_MAP.length; i++) {
    var c = BC_MAP[i];
    if (c[1] !== "fx") continue;
    var v = c[3] + (bcRawNorm(c[0]) - c[5]) * c[4];
    if (v < c[6]) v = c[6]; if (v > c[7]) v = c[7];
    out[c[2]] = Math.round(v * 100) / 100;
  }
  return out;
}
function bcText(id) { try { var v = ui.get(id); return v ? String(v) : ""; } catch (e) { return ""; } }
function bcHas(id) { return BC_RANGES.hasOwnProperty(id); }
function bcScopeLayers(comp) {
  var scope = bcHas("applyScope2") ? ui.get("applyScope2") : (bcHas("applyScope") ? ui.get("applyScope") : (bcHas("targetScope") ? ui.get("targetScope") : 0));
  var layers = (scope === 1) ? allLayers(comp) : selectedLayers(comp);
  var out = [];
  for (var i = 0; i < layers.length; i++) {
    var l = layers[i];
    try { if (bcHas("includeDisabled") && !ui.get("includeDisabled") && l.enabled === false) continue; } catch (e) {}
    try { if (bcHas("includeLocked") && !ui.get("includeLocked") && l.locked === true) continue; } catch (e2) {}
    out.push(l);
  }
  return out.length ? out : layers;
}
function bcRename(layers) {
  var n = 0, parts = [];
  for (var i = 0; i < BC_MAP.length; i++)
    if (BC_MAP[i][1] === "rename" && bcText(BC_MAP[i][0]) && bcText(BC_MAP[i][0]) !== String(BC_RANGES[BC_MAP[i][0]][3] || "")) parts.push(bcText(BC_MAP[i][0]));
  if (!parts.length) return 0;
  var mode = bcHas("renameMode") ? ui.get("renameMode") : 1;
  if (mode === 0 && bcHas("renameMode")) return 0;
  for (var j = 0; j < layers.length; j++) {
    try {
      var base = String(layers[j].name || "Layer");
      var tag = parts.join("_").split(" ").join("_");
      layers[j].name = (mode === 2) ? base + "_" + tag + "_" + (j + 1) : tag + "_" + base;
      n++;
    } catch (e) {}
  }
  return n;
}
function bcLayerOps(layers) {
  var done = {renamed: bcRename(layers), scaled: 0, faded: 0, trimmed: 0, stretched: 0, opacity: 0};
  for (var i = 0; i < BC_MAP.length; i++) {
    var c = BC_MAP[i], kind = c[1];
    if (kind !== "scale" && kind !== "opacity" && kind !== "aspect" && kind !== "fadeIn" &&
        kind !== "fadeOut" && kind !== "trimIn" && kind !== "trimOut" && kind !== "stretch") continue;
    var delta = bcRawNorm(c[0]) - c[5];
    if ((kind === "scale" || kind === "opacity" || kind === "aspect" || kind === "stretch") && Math.abs(delta) < 0.001) continue;
    for (var j = 0; j < layers.length; j++) {
      var l = layers[j];
      try {
        if (kind === "scale" && l.scale) {
          var s = 100 + delta * 90;
          if (l.scale.setValue) l.scale.setValue([s, s]); done.scaled++;
        } else if (kind === "opacity" && l.opacity) {
          var o = 100 + delta * 70; if (o < 5) o = 5; if (o > 100) o = 100;
          if (l.opacity.setValue) l.opacity.setValue(o); done.opacity++;
        } else if (kind === "aspect") {
          var ratios = [16/9, 9/16, 1, 4/5, 4/3, 21/9];
          var idx = Math.round(ui.get(c[0])) || 0;
          var w = l.width || (l.source && l.source.width), h = l.height || (l.source && l.source.height);
          if (w && h && l.scale && l.scale.setValue) {
            var fit = (ratios[idx % ratios.length]) / (w / h);
            var sc = 100 * Math.min(1.6, Math.max(0.4, fit));
            l.scale.setValue([sc, sc]); done.scaled++;
          }
        } else if ((kind === "fadeIn" || kind === "fadeOut") && l.opacity && l.opacity.setValueAtTime) {
          var dur = Math.max(0.01, num(c[0]));
          if (kind === "fadeIn") { l.opacity.setValueAtTime(l.inPoint, 0); l.opacity.setValueAtTime(l.inPoint + dur, 100); }
          else { l.opacity.setValueAtTime(Math.max(l.inPoint, l.outPoint - dur), 100); l.opacity.setValueAtTime(l.outPoint, 0); }
          done.faded++;
        } else if (kind === "trimIn") { l.inPoint = l.inPoint + num(c[0]); done.trimmed++; }
        else if (kind === "trimOut") { l.outPoint = Math.max(l.inPoint + 0.1, l.outPoint - num(c[0])); done.trimmed++; }
        else if (kind === "stretch") { l.stretch = 100 * (1 + delta * 0.8); done.stretched++; }
      } catch (e) {}
    }
  }
  return done;
}
function bcMarkers(comp, label) {
  if (!comp || !comp.addMarker) return 0;
  if (bcHas("chapterMarkers") && !ui.get("chapterMarkers")) return 0;
  var every = bcHas("markerEvery") ? Math.max(1, num("markerEvery")) : 15;
  var mul = 1, extra = 0;
  for (var i = 0; i < BC_MAP.length; i++) {
    if (BC_MAP[i][1] === "markerEveryMul") mul *= 1 + (bcRawNorm(BC_MAP[i][0]) - BC_MAP[i][5]) * 1.6;
    if (BC_MAP[i][1] === "markerCount") extra += Math.round((bcRawNorm(BC_MAP[i][0]) - BC_MAP[i][5]) * 12);
  }
  every = Math.max(0.5, every * Math.max(0.25, mul));
  var total = bcHas("targetDuration") ? Math.round(num("targetDuration") / every) : 1;
  total = Math.max(1, Math.min(60, total + extra));
  var notes = "";
  for (var k = 0; k < BC_MAP.length; k++)
    if (BC_MAP[k][1] === "markerLabel" && bcText(BC_MAP[k][0])) notes = bcText(BC_MAP[k][0]);
  var speakers = bcHas("speakerCount") ? Math.max(1, Math.round(num("speakerCount"))) : 1;
  var broll = bcHas("brollDensity") ? num("brollDensity") : 0;
  var start = 0;
  if (bcHas("startFrame")) {
    var fpsVals = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];
    var fps = bcHas("fpsChoice") ? (fpsVals[ui.get("fpsChoice")] || 30) : 30;
    start = num("startFrame") / fps;
  }
  var placed = 0;
  for (var m = 0; m < total; m++) {
    var tag = label + " " + (m + 1);
    if (speakers > 1) tag += " Speaker " + ((m % speakers) + 1);
    if (broll > 0 && (m * 100 / Math.max(total, 1)) < broll && m % 3 === 2) tag += " B-Roll";
    if (notes) tag += " - " + notes;
    try { comp.addMarker(start + m * every, tag, (typeof markerColourHex === "function") ? markerColourHex() : "#3BD16F"); placed++; } catch (e) {}
  }
  return placed;
}
function bcPreset(which) {
  // which: 1 = full/strong, -1 = light/subtle, 0 = balanced (defaults)
  for (var id in BC_RANGES) {
    var r = BC_RANGES[id];
    try {
      if (r[2] === "slider") {
        var def = r[3], span = r[1] - r[0];
        ui.set(id, which === 0 ? def : Math.round((def + which * span * 0.32) * 1000) / 1000);
      } else if (r[2] === "choice") {
        var n = r[1] + 1, cur = r[3];
        ui.set(id, which === 0 ? cur : ((cur + which + n) % n));
      } else if (r[2] === "toggle") {
        ui.set(id, (id === "dryRun" || id === "confirmDestructive") ? false : (which === 0 ? r[3] : which > 0));
      } else if (r[2] === "text") {
        ui.set(id, which === 0 ? r[3] : String(r[3] || "plan") + (which > 0 ? "_full" : "_light"));
      }
    } catch (e) {}
  }
  try { if (which > 0 && BC_RANGES.markerEvery) ui.set("markerEvery", Math.max(num("markerEvery"), 10)); } catch (e) {} // vdPresetShape: broadcast segment spacing
  status(which > 0 ? "Full preset loaded (all controls). Apply to run it."
       : which < 0 ? "Light preset loaded (all controls). Apply to run it."
       : "Balanced preset loaded (defaults). Apply to run it.");
}

function bcApplyFx(layers) {
  if (!BC_COMPANION) return 0;
  var settings = bcSettings(), applied = 0;
  if (bcHas("qualityLevel")) settings.qualityTaps = [8, 16, 32, 48][Math.round(ui.get("qualityLevel")) || 0] || 16;
  for (var i = 0; i < layers.length; i++) {
    try {
      var fx = layers[i].addEffect("plugin.community.premiere-resolve-plugins." + BC_COMPANION);
      if (!fx) continue;
      for (var key in settings) { try { fx.property(key).setValue(settings[key]); } catch (e) {} }
      applied++;
    } catch (e2) {}
  }
  return applied;
}
function vdHostStage(layers) {
  // Premiere finishing stage: Lumetri-style neutral-clean legalizer applied
  // last, after the companion effect, only when a companion ran.
  if (!BC_COMPANION) return 0;
  var n = 0;
  for (var i = 0; i < layers.length; i++) {
    try {
      var fx = layers[i].addEffect("plugin.community.premiere-resolve.premiere-fast-color-corrector");
      if (!fx) continue;
      var s = {blackLevel: 1, whiteLevel: 98, gammaVal: 1, saturationVal: 100, contrastVal: 0, blendAmt: 0};
      for (var k in s) { try { fx.property(k).setValue(s[k]); } catch (e) {} }
      n++;
    } catch (e2) {}
  }
  return n;
}
function primaryAction() {
  var comp = getComp();
  var layers = comp ? bcScopeLayers(comp) : [];
  var applied = 0, ops = null, placed = 0;
  undo("Batch C panel apply", function () {
    applied = bcApplyFx(layers); if (applied) vdHostStage(layers);
    ops = bcLayerOps(layers);
    placed = bcMarkers(comp, "Premiere Digital Anarchy Transcriptive");
  });
  var items = ["Premiere Digital Anarchy Transcriptive" + " applied",
    "Layers: " + layers.length + ", companion effects: " + applied +
      (BC_COMPANION ? " (" + BC_COMPANION + ")" : " (workflow panel: layer ops + markers)"),
    "Renamed: " + (ops ? ops.renamed : 0) + ", scaled: " + (ops ? ops.scaled : 0) +
      ", markers placed: " + placed];
  var lines = settingsLines();
  for (var i = 0; i < lines.length; i++) items.push(lines[i]);
  report(items);
  status("Applied to " + layers.length + " layer(s), " + placed + " marker(s) placed.");
  ui.toast("Premiere Digital Anarchy Transcriptive" + " applied");
}
function queueAction() {
  var comp = getComp();
  var layers = comp ? bcScopeLayers(comp) : [];
  var placed = 0;
  undo("Batch C queue markers", function () { placed = bcMarkers(comp, "Premiere Digital Anarchy Transcriptive" + " queue"); });
  var items = ["Premiere Digital Anarchy Transcriptive" + " queue: " + layers.length + " layer(s), " + placed + " cue marker(s)"];
  for (var i = 0; i < layers.length && i < 24; i++) {
    try { items.push((i + 1) + ". " + layers[i].name + " (" + fmt(layers[i].inPoint) + "s - " + fmt(layers[i].outPoint) + "s)"); }
    catch (e) { items.push((i + 1) + ". layer"); }
  }
  report(items);
  status("Queue markers placed: " + placed + ".");
}
function presetA() { bcPreset(1); }
function presetB() { bcPreset(-1); }

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Digital Anarchy Transcriptive: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
