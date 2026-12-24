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
  status("Mister Horse Premiere Composer: set the options, then Build Template Plan. AUREA builds the plan, queue and cue markers; no network, cloud AI or file encoding runs here.");
}
function settingsLines() {
  var items = [];
    items.push("Pack Name: " + ui.get("packName") + " | " + "Template Category: " + ui.get("templateCategory") + " | " + "Template Search: " + ui.get("searchText"));
    items.push("Template Duration (s): " + fmt(num("templateDuration")) + " | " + "Responsive Timing: " + yesNo(ui.get("responsiveTime")) + " | " + "Main Text: " + ui.get("textContent"));
    items.push("Subtitle Text: " + ui.get("subtitleContent") + " | " + "Primary Colour: " + ui.get("primaryColour") + " | " + "Animation Speed (%): " + fmt(num("animationSpeed")));
    items.push("Insert Mode: " + ui.get("insertMode") + " | " + "Preview Quality: " + ui.get("previewQuality") + " | " + "Favourites Only: " + yesNo(ui.get("favouritesOnly")));
    items.push("Queue Downloads: " + yesNo(ui.get("downloadQueue")) + " | " + "Check Licence: " + yesNo(ui.get("licenceCheck")) + " | " + "Scale To Sequence: " + yesNo(ui.get("scaleToSequence")));
    items.push("Marker Every (s): " + fmt(num("markerEvery")) + " | " + "Template browser: " + yesNo(ui.get("feat1")) + " | " + "Title templates (%): " + fmt(num("feat2")));
    items.push("Lower thirds: " + ui.get("feat3") + " | " + "Transitions: " + yesNo(ui.get("feat4")) + " | " + "Editable text (%): " + fmt(num("feat5")));
    items.push("Colour controls: " + ui.get("feat6") + " | " + "Responsive timing: " + yesNo(ui.get("feat7")) + " | " + "Favourites (%): " + fmt(num("feat8")));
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
  var items = ["Mister Horse Premiere Composer settings report"];
  var lines = settingsLines();
  for (var i = 0; i < lines.length; i++) items.push(lines[i]);
  report(items);
  status("Report updated.");
}
function resetPanel() {
  ui.set("packName", "Starter Pack");
  ui.set("templateCategory", 0);
  ui.set("searchText", "");
  ui.set("templateDuration", 4);
  ui.set("responsiveTime", true);
  ui.set("textContent", "Your Title Here");
  ui.set("subtitleContent", "Subtitle line");
  ui.set("primaryColour", 0);
  ui.set("animationSpeed", 100);
  ui.set("insertMode", 0);
  ui.set("previewQuality", 1);
  ui.set("favouritesOnly", false);
  ui.set("downloadQueue", true);
  ui.set("licenceCheck", true);
  ui.set("scaleToSequence", true);
  ui.set("markerEvery", 10);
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
var BC_MAP = [["packName", "rename", "", 0, 0, 0, 0, 0], ["templateCategory", "fx", "detailAmount", 0, 120, 0.0, -100, 200], ["searchText", "rename", "", 0, 0, 0, 0, 0], ["templateDuration", "fx", "glowAmount", 0, 160, 0.1186, 0, 300], ["responsiveTime", "fx", "grainAmount", 0, 55, 1.0, 0, 100], ["textContent", "markerLabel", "", 0, 0, 0, 0, 0], ["subtitleContent", "markerLabel", "", 0, 0, 0, 0, 0], ["primaryColour", "fx", "vignetteAmount", 0, 60, 0.0, 0, 100], ["animationSpeed", "fx", "chromaAmount", 0, 22, 0.2727, 0, 40], ["insertMode", "fx", "halationAmt", 0, 110, 0.0, 0, 200], ["previewQuality", "fx", "diffusionAmt", 0, 55, 0.5, 0, 100], ["favouritesOnly", "fx", "bloomAmt", 0, 110, 0.0, 0, 200], ["downloadQueue", "fx", "edgeAmount", 0, 110, 1.0, 0, 200], ["licenceCheck", "fx", "posterizeAmt", 0, 55, 1.0, 0, 100], ["scaleToSequence", "fx", "gContrast", 14, 70, 1.0, -100, 200], ["markerEvery", "special", "", 0, 0, 0, 0, 0], ["feat1", "fx", "gSaturation", 10, 80, 1.0, -100, 200], ["feat2", "fx", "clarityAmt", 0, 110, 0.61, -100, 200], ["feat3", "fx", "dehazeAmt", 0, 60, 0.75, -100, 100], ["feat4", "fx", "filmFadeAmt", 0, 55, 1.0, 0, 100], ["feat5", "fx", "sharpenAmount", 0, 110, 0.7, 0, 200], ["feat6", "fx", "softBlur", 0, 28, 0.75, 0, 60], ["feat7", "fx", "pulseAmount", 0, 45, 1.0, 0, 100], ["feat8", "fx", "gGlow", 7, 90, 0.79, 0, 200], ["projectName", "rename", "", 0, 0, 0, 0, 0], ["sequenceName", "rename", "", 0, 0, 0, 0, 0], ["targetDuration", "special", "", 0, 0, 0, 0, 0], ["qualityLevel", "special", "", 0, 0, 0, 0, 0], ["namingPattern", "rename", "", 0, 0, 0, 0, 0], ["markerColour", "special", "", 0, 0, 0, 0, 0], ["applyScope2", "special", "", 0, 0, 0, 0, 0], ["operatorNotes", "markerLabel", "", 0, 0, 0, 0, 0]];
var BC_COMPANION = "aejuice-transitions";
var BC_RANGES = {"packName": [0, 1, "text", "Starter Pack"], "templateCategory": [0, 5, "choice", 0], "searchText": [0, 1, "text", ""], "templateDuration": [0.5, 30, "slider", 4], "responsiveTime": [0, 1, "toggle", true], "textContent": [0, 1, "text", "Your Title Here"], "subtitleContent": [0, 1, "text", "Subtitle line"], "primaryColour": [0, 5, "choice", 0], "animationSpeed": [25, 300, "slider", 100], "insertMode": [0, 3, "choice", 0], "previewQuality": [0, 2, "choice", 1], "favouritesOnly": [0, 1, "toggle", false], "downloadQueue": [0, 1, "toggle", true], "licenceCheck": [0, 1, "toggle", true], "scaleToSequence": [0, 1, "toggle", true], "markerEvery": [1, 120, "slider", 10], "feat1": [0, 1, "toggle", true], "feat2": [0, 100, "slider", 61], "feat3": [0, 4, "choice", 3], "feat4": [0, 1, "toggle", true], "feat5": [0, 100, "slider", 70], "feat6": [0, 4, "choice", 3], "feat7": [0, 1, "toggle", true], "feat8": [0, 100, "slider", 79], "projectName": [0, 1, "text", "My Premiere Project"], "sequenceName": [0, 1, "text", "Main Sequence"], "targetDuration": [5, 7200, "slider", 300], "qualityLevel": [0, 3, "choice", 2], "namingPattern": [0, 1, "text", "project_sequence_v01"], "markerColour": [0, 4, "choice", 0], "applyScope2": [0, 2, "choice", 1], "operatorNotes": [0, 1, "text", ""]};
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
    placed = bcMarkers(comp, "Premiere Mister Horse Premiere Composer");
  });
  var items = ["Premiere Mister Horse Premiere Composer" + " applied",
    "Layers: " + layers.length + ", companion effects: " + applied +
      (BC_COMPANION ? " (" + BC_COMPANION + ")" : " (workflow panel: layer ops + markers)"),
    "Renamed: " + (ops ? ops.renamed : 0) + ", scaled: " + (ops ? ops.scaled : 0) +
      ", markers placed: " + placed];
  var lines = settingsLines();
  for (var i = 0; i < lines.length; i++) items.push(lines[i]);
  report(items);
  status("Applied to " + layers.length + " layer(s), " + placed + " marker(s) placed.");
  ui.toast("Premiere Mister Horse Premiere Composer" + " applied");
}
function queueAction() {
  var comp = getComp();
  var layers = comp ? bcScopeLayers(comp) : [];
  var placed = 0;
  undo("Batch C queue markers", function () { placed = bcMarkers(comp, "Premiere Mister Horse Premiere Composer" + " queue"); });
  var items = ["Premiere Mister Horse Premiere Composer" + " queue: " + layers.length + " layer(s), " + placed + " cue marker(s)"];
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
  items.unshift("Premiere Mister Horse Premiere Composer: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
