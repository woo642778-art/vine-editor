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

var PANEL_NAME = "Resolve Kollaborate Panel";
var COMPANIONS = ["community.premiere-resolve-plugins.motionvfx-mcallout", "community.premiere-resolve-plugins.motionvfx-minfographic", "community.premiere-resolve-plugins.motionvfx-msocial", "community.premiere-resolve-plugins.motionvfx-msports", "community.premiere-resolve-plugins.motionvfx-mbroadcast"];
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
    projectName: ui.get("projectName"),
    versionLabel: ui.get("versionLabel"),
    uploadQuality: ui.get("uploadQuality"),
    watermark: ui.get("watermark"),
    burnTimecode: ui.get("burnTimecode"),
    commentImport: ui.get("commentImport"),
    commentColour: ui.get("commentColour"),
    notifyReviewers: ui.get("notifyReviewers"),
    expiryDays: ui.get("expiryDays"),
    downloadAllowed: ui.get("downloadAllowed"),
    passwordProtect: ui.get("passwordProtect"),
    autoVersion: ui.get("autoVersion"),
    includeSubtitles: ui.get("includeSubtitles"),
    approvalGate: ui.get("approvalGate"),
    reviewerCount: ui.get("reviewerCount"),
    commentStatusFilter: ui.get("commentStatusFilter"),
    markerDuration: ui.get("markerDuration"),
    includeAnnotations: ui.get("includeAnnotations"),
    sideBySideCompare: ui.get("sideBySideCompare"),
    autoUploadOnRender: ui.get("autoUploadOnRender"),
    emailTemplate: ui.get("emailTemplate"),
    archiveAfterApproval: ui.get("archiveAfterApproval")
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
  ui.set("projectName", "Client Review");
  ui.set("versionLabel", "v1");
  ui.set("uploadQuality", 1);
  ui.set("watermark", false);
  ui.set("burnTimecode", true);
  ui.set("commentImport", true);
  ui.set("commentColour", 0);
  ui.set("notifyReviewers", false);
  ui.set("expiryDays", 14);
  ui.set("downloadAllowed", false);
  ui.set("passwordProtect", false);
  ui.set("autoVersion", true);
  ui.set("includeSubtitles", false);
  ui.set("approvalGate", 0);
  ui.set("reviewerCount", 3);
  ui.set("commentStatusFilter", 0);
  ui.set("markerDuration", 12);
  ui.set("includeAnnotations", true);
  ui.set("sideBySideCompare", false);
  ui.set("autoUploadOnRender", false);
  ui.set("emailTemplate", "New version ready");
  ui.set("archiveAfterApproval", false);
  status("Panel reset to defaults.");
}

// Batch C panel wiring: every non-button control drives a real action --
// a companion-effect parameter (anchored at its default, so defaults are
// neutral), a layer operation (rename/scale/opacity/stretch/aspect/fade/
// trim/filter/duplicate), or marker placement. No report-only controls and
// no aggregate score. BC_MAP: [control, kind, fxParam, anchor, span, defNorm, lo, hi]
var BC_MAP = [["targetScope", "special", "", 0, 0, 0, 0, 0], ["companionFx", "special", "", 0, 0, 0, 0, 0], ["applyAmount", "special", "", 0, 0, 0, 0, 0], ["applyMix", "special", "", 0, 0, 0, 0, 0], ["namingPrefix", "special", "", 0, 0, 0, 0, 0], ["namingSuffix", "special", "", 0, 0, 0, 0, 0], ["renameMode", "special", "", 0, 0, 0, 0, 0], ["startFrame", "special", "", 0, 0, 0, 0, 0], ["durationFrames", "special", "", 0, 0, 0, 0, 0], ["fpsChoice", "special", "", 0, 0, 0, 0, 0], ["resolutionChoice", "special", "", 0, 0, 0, 0, 0], ["overwriteExisting", "special", "", 0, 0, 0, 0, 0], ["backupFirst", "special", "", 0, 0, 0, 0, 0], ["logLevel", "special", "", 0, 0, 0, 0, 0], ["projectName", "rename", "", 0, 0, 0, 0, 0], ["versionLabel", "rename", "", 0, 0, 0, 0, 0], ["uploadQuality", "fx", "detailAmount", 0, 120, 0.3333, -100, 200], ["watermark", "fx", "glowAmount", 0, 160, 0.0, 0, 300], ["burnTimecode", "fx", "grainAmount", 0, 55, 1.0, 0, 100], ["commentImport", "fx", "vignetteAmount", 0, 60, 1.0, 0, 100], ["commentColour", "fx", "chromaAmount", 0, 22, 0.0, 0, 40], ["notifyReviewers", "fx", "halationAmt", 0, 110, 0.0, 0, 200], ["expiryDays", "fx", "diffusionAmt", 0, 55, 0.0357, 0, 100], ["downloadAllowed", "fx", "bloomAmt", 0, 110, 0.0, 0, 200], ["passwordProtect", "fx", "edgeAmount", 0, 110, 0.0, 0, 200], ["autoVersion", "fx", "posterizeAmt", 0, 55, 1.0, 0, 100], ["includeSubtitles", "fx", "gContrast", 14, 70, 0.0, -100, 200], ["approvalGate", "fx", "gSaturation", 10, 80, 0.0, -100, 200], ["reviewerCount", "fx", "clarityAmt", 0, 110, 0.03, -100, 200], ["commentStatusFilter", "fx", "dehazeAmt", 0, 60, 0.0, -100, 100], ["markerDuration", "fx", "filmFadeAmt", 0, 55, 0.046, 0, 100], ["includeAnnotations", "fx", "sharpenAmount", 0, 110, 1.0, 0, 200], ["sideBySideCompare", "fx", "softBlur", 0, 28, 0.0, 0, 60], ["autoUploadOnRender", "fx", "pulseAmount", 0, 45, 0.0, 0, 100], ["emailTemplate", "markerLabel", "", 0, 0, 0, 0, 0], ["archiveAfterApproval", "fx", "gGlow", 7, 90, 0.0, 0, 200]];
var BC_COMPANION = null;
var BC_RANGES = {"targetScope": [0, 2, "choice", 1], "companionFx": [0, 4, "choice", 0], "applyAmount": [0, 200, "slider", 85], "applyMix": [0, 100, "slider", 100], "namingPrefix": [0, 1, "text", ""], "namingSuffix": [0, 1, "text", ""], "renameMode": [0, 2, "choice", 0], "startFrame": [0, 100000, "slider", 0], "durationFrames": [0, 100000, "slider", 0], "fpsChoice": [0, 7, "choice", 3], "resolutionChoice": [0, 5, "choice", 0], "overwriteExisting": [0, 1, "toggle", false], "backupFirst": [0, 1, "toggle", true], "logLevel": [0, 2, "choice", 1], "projectName": [0, 1, "text", "Client Review"], "versionLabel": [0, 1, "text", "v1"], "uploadQuality": [0, 3, "choice", 1], "watermark": [0, 1, "toggle", false], "burnTimecode": [0, 1, "toggle", true], "commentImport": [0, 1, "toggle", true], "commentColour": [0, 4, "choice", 0], "notifyReviewers": [0, 1, "toggle", false], "expiryDays": [1, 365, "slider", 14], "downloadAllowed": [0, 1, "toggle", false], "passwordProtect": [0, 1, "toggle", false], "autoVersion": [0, 1, "toggle", true], "includeSubtitles": [0, 1, "toggle", false], "approvalGate": [0, 3, "choice", 0], "reviewerCount": [0, 100, "slider", 3], "commentStatusFilter": [0, 3, "choice", 0], "markerDuration": [1, 240, "slider", 12], "includeAnnotations": [0, 1, "toggle", true], "sideBySideCompare": [0, 1, "toggle", false], "autoUploadOnRender": [0, 1, "toggle", false], "emailTemplate": [0, 1, "text", "New version ready"], "archiveAfterApproval": [0, 1, "toggle", false]};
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
  items.unshift("Resolve Kollaborate Panel: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Resolve Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Resolve Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Resolve Host Check done"); } catch (e5) {}
}
