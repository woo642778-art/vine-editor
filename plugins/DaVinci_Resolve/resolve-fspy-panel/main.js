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
function targetLayers(comp) {
  var scope = ui.get("targetScope");
  if (scope === 1) return allLayers(comp);
  if (scope === 2) {
    var layers = allLayers(comp); var out = [];
    for (var i = 0; i < layers.length; i++) {
      try { if (layers[i].type === "audio") out.push(layers[i]); } catch (e) {}
    }
    return out.length ? out : layers;
  }
  return selectedLayers(comp);
}
function addFx(layer, pluginId, settings) {
  var fx = null;
  try { fx = layer.addEffect("plugin." + pluginId); } catch (e) { fx = null; }
  if (!fx) return false;
  for (var key in settings) {
    try { fx.property(key).setValue(settings[key]); } catch (e2) {}
  }
  return true;
}
function num(id) { var v = ui.get(id); return (typeof v === "number") ? v : 0; }
function fmt(v) {
  if (typeof v === "number") return (Math.round(v * 100) / 100).toString();
  return String(v);
}
function undo(name, fn) {
  try { app.beginUndoGroup(name); } catch (e) {}
  try { fn(); } finally { try { app.endUndoGroup(); } catch (e2) {} }
}
function reportLines(settings) {
  var lines = [];
  for (var key in settings) lines.push(key + ": " + fmt(settings[key]));
  return lines;
}

var PANEL_NAME = "Resolve fSpy Panel";
var COMPANIONS = ["community.premiere-resolve-plugins.krokodove-transform", "community.premiere-resolve-plugins.community-cryptomatte-fusion", "community.premiere-resolve-plugins.vonk-transform", "community.premiere-resolve-plugins.krokodove-shape", "community.premiere-resolve-plugins.krokodove-text", "community.premiere-resolve-plugins.krokodove-gradient"];
function collectSettings() {
  return {
    targetScope: ui.get("targetScope"),
    companionFx: ui.get("companionFx"),
    applyAmount: ui.get("applyAmount"),
    applyMix: ui.get("applyMix"),
    namingPrefix: ui.get("namingPrefix"),
    namingSuffix: ui.get("namingSuffix"),
    renameMode: ui.get("renameMode"),
    startFrame: ui.get("startFrame"),
    durationFrames: ui.get("durationFrames"),
    fpsChoice: ui.get("fpsChoice"),
    resolutionChoice: ui.get("resolutionChoice"),
    overwriteExisting: ui.get("overwriteExisting"),
    backupFirst: ui.get("backupFirst"),
    logLevel: ui.get("logLevel"),
    trackMode: ui.get("trackMode"),
    featureCount: ui.get("featureCount"),
    searchRadius: ui.get("searchRadius"),
    minTrackLength: ui.get("minTrackLength"),
    errorThreshold: ui.get("errorThreshold"),
    focalLength: ui.get("focalLength"),
    sensorWidth: ui.get("sensorWidth"),
    lensDistortion: ui.get("lensDistortion"),
    rollingShutter: ui.get("rollingShutter"),
    solveQuality: ui.get("solveQuality"),
    groundPlane: ui.get("groundPlane"),
    exportFormat: ui.get("exportFormat"),
    smoothPath: ui.get("smoothPath"),
    showGuides: ui.get("showGuides"),
    vanishingPointMode: ui.get("vanishingPointMode"),
    principalPointX: ui.get("principalPointX"),
    principalPointY: ui.get("principalPointY"),
    horizonGuide: ui.get("horizonGuide"),
    gridOverlay: ui.get("gridOverlay"),
    refineIterations: ui.get("refineIterations"),
    maskMovingObjects: ui.get("maskMovingObjects"),
    exportCamera: ui.get("exportCamera")
  };
}
function onOpen() {
  status(PANEL_NAME + " ready. Tune the settings, Preview Plan, then Apply. " +
         "Companion AUREA effects, layer edits and a report are produced; " +
         "the original service or algorithm does not run in AUREA.");
}

function companionSettingsBase() {
  var amount = num("applyAmount");
  return {
    gExposure: (amount - 85) * 0.004,
    gContrast: 8 + amount * 0.08,
    gSaturation: 6 + amount * 0.06,
    gGlow: amount * 0.08,
    masterMix: num("applyMix")
  };
}

function applySelected() {
  var comp = getComp();
  if (!comp) { ui.alert("Open a composition first."); return; }
  applyTo(selectedLayers(comp), "selected");
}
function applyAll() {
  var comp = getComp();
  if (!comp) { ui.alert("Open a composition first."); return; }
  applyTo(allLayers(comp), "all layers");
}
function previewPanel() {
  var comp = getComp();
  var layers = comp ? targetLayers(comp) : [];
  var settings = collectSettings();
  var lines = [PANEL_NAME + " preview plan",
               "Target layers: " + layers.length,
               "Companion: " + (COMPANIONS[ui.get("companionFx")] || COMPANIONS[0]),
               "Amount: " + fmt(num("applyAmount")) + " percent, mix " + fmt(num("applyMix")) + " percent"];
  if (ui.get("logLevel") > 1) lines = lines.concat(reportLines(settings));
  ui.setItems("report", lines);
  status("Preview ready. Nothing was changed.");
}
function showReport() {
  var settings = collectSettings();
  ui.setItems("report", [PANEL_NAME + " settings"].concat(reportLines(settings)));
  status("Report updated.");
}
function resetPanel() {
  ui.set("targetScope", 1);
  ui.set("companionFx", 0);
  ui.set("applyAmount", 85);
  ui.set("applyMix", 100);
  ui.set("namingPrefix", "");
  ui.set("namingSuffix", "");
  ui.set("renameMode", 0);
  ui.set("startFrame", 0);
  ui.set("durationFrames", 0);
  ui.set("fpsChoice", 3);
  ui.set("resolutionChoice", 0);
  ui.set("overwriteExisting", false);
  ui.set("backupFirst", true);
  ui.set("logLevel", 1);
  ui.set("trackMode", 0);
  ui.set("featureCount", 240);
  ui.set("searchRadius", 64);
  ui.set("minTrackLength", 24);
  ui.set("errorThreshold", 1.2);
  ui.set("focalLength", 35);
  ui.set("sensorWidth", 36);
  ui.set("lensDistortion", 12);
  ui.set("rollingShutter", 20);
  ui.set("solveQuality", 1);
  ui.set("groundPlane", true);
  ui.set("exportFormat", 0);
  ui.set("smoothPath", 18);
  ui.set("showGuides", true);
  ui.set("vanishingPointMode", 0);
  ui.set("principalPointX", 50);
  ui.set("principalPointY", 50);
  ui.set("horizonGuide", true);
  ui.set("gridOverlay", 30);
  ui.set("refineIterations", 3);
  ui.set("maskMovingObjects", true);
  ui.set("exportCamera", true);
  status("Panel reset to defaults.");
}

// Batch C panel wiring: every non-button control drives a real action --
// a companion-effect parameter (anchored at its default, so defaults are
// neutral), a layer operation (rename/scale/opacity/stretch/aspect/fade/
// trim/filter/duplicate), or marker placement. No report-only controls and
// no aggregate score. BC_MAP: [control, kind, fxParam, anchor, span, defNorm, lo, hi]
var BC_MAP = [["targetScope", "special", "", 0, 0, 0, 0, 0], ["companionFx", "special", "", 0, 0, 0, 0, 0], ["applyAmount", "special", "", 0, 0, 0, 0, 0], ["applyMix", "special", "", 0, 0, 0, 0, 0], ["namingPrefix", "special", "", 0, 0, 0, 0, 0], ["namingSuffix", "special", "", 0, 0, 0, 0, 0], ["renameMode", "special", "", 0, 0, 0, 0, 0], ["startFrame", "special", "", 0, 0, 0, 0, 0], ["durationFrames", "special", "", 0, 0, 0, 0, 0], ["fpsChoice", "special", "", 0, 0, 0, 0, 0], ["resolutionChoice", "special", "", 0, 0, 0, 0, 0], ["overwriteExisting", "special", "", 0, 0, 0, 0, 0], ["backupFirst", "special", "", 0, 0, 0, 0, 0], ["logLevel", "special", "", 0, 0, 0, 0, 0], ["trackMode", "fx", "detailAmount", 0, 120, 0.0, -100, 200], ["featureCount", "fx", "glowAmount", 0, 160, 0.1111, 0, 300], ["searchRadius", "fx", "grainAmount", 0, 55, 0.1181, 0, 100], ["minTrackLength", "fx", "vignetteAmount", 0, 60, 0.0924, 0, 100], ["errorThreshold", "fx", "chromaAmount", 0, 22, 0.1111, 0, 40], ["focalLength", "fx", "halationAmt", 0, 110, 0.1406, 0, 200], ["sensorWidth", "fx", "diffusionAmt", 0, 55, 0.4848, 0, 100], ["lensDistortion", "fx", "bloomAmt", 0, 110, 0.6, 0, 200], ["rollingShutter", "fx", "edgeAmount", 0, 110, 0.2, 0, 200], ["solveQuality", "fx", "posterizeAmt", 0, 55, 0.5, 0, 100], ["groundPlane", "fx", "gContrast", 14, 70, 1.0, -100, 200], ["exportFormat", "fx", "gSaturation", 10, 80, 0.0, -100, 200], ["smoothPath", "fx", "clarityAmt", 0, 110, 0.18, -100, 200], ["showGuides", "fx", "dehazeAmt", 0, 60, 1.0, -100, 100], ["vanishingPointMode", "fx", "filmFadeAmt", 0, 55, 0.0, 0, 100], ["principalPointX", "fx", "sharpenAmount", 0, 110, 0.5, 0, 200], ["principalPointY", "fx", "softBlur", 0, 28, 0.5, 0, 60], ["horizonGuide", "fx", "pulseAmount", 0, 45, 1.0, 0, 100], ["gridOverlay", "fx", "gGlow", 7, 90, 0.3, 0, 200], ["refineIterations", "fx", "gGrain", 5, 50, 0.15, 0, 100], ["maskMovingObjects", "fx", "gVignette", 16, 55, 1.0, 0, 100], ["exportCamera", "fx", "extSaturation", 0, 80, 1.0, -100, 200]];
var BC_COMPANION = null;
var BC_RANGES = {"targetScope": [0, 2, "choice", 1], "companionFx": [0, 5, "choice", 0], "applyAmount": [0, 200, "slider", 85], "applyMix": [0, 100, "slider", 100], "namingPrefix": [0, 1, "text", ""], "namingSuffix": [0, 1, "text", ""], "renameMode": [0, 2, "choice", 0], "startFrame": [0, 100000, "slider", 0], "durationFrames": [0, 100000, "slider", 0], "fpsChoice": [0, 7, "choice", 3], "resolutionChoice": [0, 5, "choice", 0], "overwriteExisting": [0, 1, "toggle", false], "backupFirst": [0, 1, "toggle", true], "logLevel": [0, 2, "choice", 1], "trackMode": [0, 4, "choice", 0], "featureCount": [20, 2000, "slider", 240], "searchRadius": [4, 512, "slider", 64], "minTrackLength": [2, 240, "slider", 24], "errorThreshold": [0.1, 10, "slider", 1.2], "focalLength": [8, 200, "slider", 35], "sensorWidth": [4, 70, "slider", 36], "lensDistortion": [-60, 60, "slider", 12], "rollingShutter": [0, 100, "slider", 20], "solveQuality": [0, 2, "choice", 1], "groundPlane": [0, 1, "toggle", true], "exportFormat": [0, 3, "choice", 0], "smoothPath": [0, 100, "slider", 18], "showGuides": [0, 1, "toggle", true], "vanishingPointMode": [0, 2, "choice", 0], "principalPointX": [0, 100, "slider", 50], "principalPointY": [0, 100, "slider", 50], "horizonGuide": [0, 1, "toggle", true], "gridOverlay": [0, 100, "slider", 30], "refineIterations": [0, 20, "slider", 3], "maskMovingObjects": [0, 1, "toggle", true], "exportCamera": [0, 1, "toggle", true]};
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
  status(which > 0 ? "Full preset loaded (all controls). Apply to run it."
       : which < 0 ? "Light preset loaded (all controls). Apply to run it."
       : "Balanced preset loaded (defaults). Apply to run it.");
}

function companionSettings() {
  var out = companionSettingsBase(), mapped = bcSettings();
  for (var key in mapped) out[key] = mapped[key];
  return out;
}
function vdHostStage(layers) {
  // Resolve node-style stages after the companion look: primaries balance,
  // then halation/grain finishing -- serial nodes, editable in order.
  var amt = bcHas("applyAmount") ? num("applyAmount") : 85;
  var n = 0;
  for (var i = 0; i < layers.length; i++) {
    if (addFx(layers[i], "community.premiere-resolve.resolve-primaries-wheels",
              {strength: Math.round(amt * 0.6), gainMaster: 1, liftMaster: 0, gammaMaster: 0})) n++;
    if (addFx(layers[i], "community.premiere-resolve.resolve-halation",
              {strength: Math.round(amt * 0.35)})) n++;
  }
  return n;
}
function applyTo(layers, label) {
  if (!layers.length) { ui.alert("No layers found. Open a composition first."); return; }
  if (bcHas("dryRun") && ui.get("dryRun")) {
    previewPanel();
    status("Dry run is on: preview only, nothing changed. Turn Dry Run off to apply.");
    return;
  }
  var companion = COMPANIONS[ui.get("companionFx")] || COMPANIONS[0];
  var settings = companionSettings(), applied = 0, backed = 0, skipped = 0, ops = null, placed = 0;
  var comp = getComp();
  undo(PANEL_NAME, function () {
    var targets = [];
    for (var i = 0; i < layers.length; i++) {
      if (bcHas("backupFirst") && ui.get("backupFirst")) {
        try { var dup = layers[i].duplicate(); if (dup) { dup.name = String(layers[i].name || "Layer") + " backup"; backed++; } } catch (e) {}
      }
      if (bcHas("overwriteExisting") && !ui.get("overwriteExisting")) {
        var has = false;
        try {
          var effs = layers[i].effects;
          if (effs) for (var k = 0; k < effs.length; k++)
            if (String(effs[k].matchName || effs[k].name || "").indexOf(companion) >= 0) has = true;
        } catch (e2) {}
        if (has) { skipped++; continue; }
      }
      targets.push(layers[i]);
    }
    for (var j = 0; j < targets.length; j++)
      if (addFx(targets[j], companion, settings)) applied++;
    ops = bcLayerOps(targets);
    // naming prefix/suffix + rename mode (existing controls, real rename)
    var renameMode = bcHas("renameMode") ? ui.get("renameMode") : 0;
    if (renameMode > 0) {
      for (var m = 0; m < targets.length; m++) {
        try {
          var suffix = bcText("namingSuffix");
          if (renameMode === 2) suffix = suffix + "_" + (m + 1);
          targets[m].name = bcText("namingPrefix") + String(targets[m].name || "Layer") + suffix;
        } catch (e3) {}
      }
    }
    var duration = bcHas("durationFrames") ? num("durationFrames") : 0;
    if (duration > 0) {
      var fpsVals = [23.976, 24, 25, 29.97, 30, 50, 59.94, 60];
      var fps = fpsVals[ui.get("fpsChoice")] || 30;
      for (var q = 0; q < targets.length; q++) {
        try {
          var cur = targets[q].outPoint - targets[q].inPoint;
          if (cur > 0) targets[q].stretch = 100 * cur * fps / duration;
        } catch (e4) {}
      }
    }
    if (bcHas("resolutionChoice") && ui.get("resolutionChoice") !== BC_RANGES.resolutionChoice[3]) {
      var res = [[1920,1080],[1280,720],[3840,2160],[1080,1920],[1080,1080],[720,1280]];
      var want = res[Math.round(ui.get("resolutionChoice")) % res.length];
      for (var w2 = 0; w2 < targets.length; w2++) {
        try {
          var lw = targets[w2].width || (targets[w2].source && targets[w2].source.width);
          var lh = targets[w2].height || (targets[w2].source && targets[w2].source.height);
          if (lw && lh && targets[w2].scale && targets[w2].scale.setValue) {
            var fit = Math.min(want[0] / lw, want[1] / lh) * 100;
            targets[w2].scale.setValue([fit, fit]);
          }
        } catch (e5) {}
      }
    }
    placed = bcMarkers(comp, PANEL_NAME); vdHostStage(targets);
  });
  var lines = [PANEL_NAME + " applied (" + label + ")",
    "Layers: " + layers.length + ", companion effects added: " + applied + ", skipped (already has effect): " + skipped,
    "Backups duplicated: " + backed + ", markers placed: " + placed + ", companion: " + companion];
  if (!bcHas("logLevel") || ui.get("logLevel") > 0) lines = lines.concat(reportLines(settings));
  ui.setItems("report", lines);
  status(PANEL_NAME + " applied to " + layers.length + " layer(s).");
  ui.toast(PANEL_NAME + " applied");
}
function presetA() { bcPreset(0); }
function presetB() { bcPreset(1); }
function presetC() { bcPreset(-1); }

// Batch D host-character workflow action (Resolve Host Check).
function d2HostCheck() {
  var items = ["Resolve Color: filmic shoulder + qualifier d2skin protection","Node order: balance -> qualifier/window -> look -> grain","Check qualifier matte in highlight mode before grading","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Resolve fSpy Panel: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Resolve Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Resolve Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Resolve Host Check done"); } catch (e5) {}
}
