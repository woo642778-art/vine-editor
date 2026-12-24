var PLUGIN_PREFIX = "plugin.community.premiere-resolve-plugins.";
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
  status("Pick a collection, design the sound, then Apply Finishing. " +
         "Room tone and de-reverb land as Premiere plugins on the layers.");
}
function chainBase() {
  var out = [["era-room-tone-match",
              {amount: num("roomAmt"), matchAmt: num("designAmt")}],
             ["izotope-rx-de-reverb",
              {reduction: num("dereverbAmt")}],
             ["antares-auto-tune",
              {amount: Math.abs(num("pitchAmt") - 50) * 1.1}]];
  if (ui.get("normalizeClip")) {
    out.push(["waves-l2",
              {ceiling: -1, inputBoost: num("previewVolume") * 0.05}]);
  }
  return out;
}

function applyFinish() { applyTo(selectedLayers(getComp()), "selected"); }
function applyAll() { applyTo(audioLayers(getComp()), "all audio"); }
function showReport() {
  var cols = ["Cinematic", "Nature", "Vehicles", "Weapons", "Sci-Fi", "Horror"];
  var cats = ["Impact", "Whoosh", "Ambience", "Foley", "Creature", "UI"];
  report(["Search: " + ui.get("searchText") + " in " + cols[ui.get("collection")] +
            " / " + cats[ui.get("category")],
          "Preview " + fmt(num("previewVolume")) + "%" +
            (ui.get("loopPreview") ? " (looping)" : "") + ", pitch " + fmt(num("pitchAmt")) + "%",
          "Design " + fmt(num("designAmt")) + "%, room tone " + fmt(num("roomAmt")) +
            "%, de-reverb " + fmt(num("dereverbAmt")) + "%",
          "Fades in/out: " + fmt(num("fadeIn")) + "s / " + fmt(num("fadeOut")) + "s",
          "Normalize " + (ui.get("normalizeClip") ? "on" : "off")]);
  status("Report updated.");
}
function resetPanel() {
  ui.set("searchText", "cinematic impact"); ui.set("collection", 0); ui.set("category", 0);
  ui.set("previewVolume", 72); ui.set("pitchAmt", 50); ui.set("designAmt", 55);
  ui.set("roomAmt", 35); ui.set("dereverbAmt", 30);
  ui.set("fadeIn", 0.15); ui.set("fadeOut", 0.5);
  ui.set("normalizeClip", true); ui.set("loopPreview", false);
  status("Boom Library reset.");
}

// Batch C panel wiring: every non-button control drives a real action --
// a companion-effect parameter (anchored at its default, so defaults are
// neutral), a layer operation (rename/scale/opacity/stretch/aspect/fade/
// trim/filter/duplicate), or marker placement. No report-only controls and
// no aggregate score. BC_MAP: [control, kind, fxParam, anchor, span, defNorm, lo, hi]
var BC_MAP = [["searchText", "rename", "", 0, 0, 0, 0, 0], ["collection", "fx", "wetOut", 100, 80, 0.0, 0, 200], ["category", "fx", "tailPresenceGain", 0, 14, 0.0, -30, 30], ["previewVolume", "fx", "dynThreshold", -14, -26, 0.72, -60, 0], ["pitchAmt", "fx", "ambLevel", 0, 45, 0.5, 0, 100], ["designAmt", "fx", "widthLevel", 0, 45, 0.55, 0, 100], ["roomAmt", "fx", "tailLowGain", 0, 12, 0.35, -30, 30], ["dereverbAmt", "fx", "tailHighGain", 0, 12, 0.3, -30, 30], ["fadeIn", "fadeIn", "", 0, 0, 0.03, 0, 0], ["fadeOut", "fadeOut", "", 0, 0, 0.1, 0, 0], ["normalizeClip", "fx", "chanWidth", 100, 90, 1.0, 0, 200], ["loopPreview", "fx", "presenceGain", 2.5, 12, 0.0, -30, 30]];
var BC_COMPANION = null;
var BC_RANGES = {"searchText": [0, 1, "text", "cinematic impact"], "collection": [0, 5, "choice", 0], "category": [0, 5, "choice", 0], "previewVolume": [0, 100, "slider", 72], "pitchAmt": [0, 100, "slider", 50], "designAmt": [0, 100, "slider", 55], "roomAmt": [0, 100, "slider", 35], "dereverbAmt": [0, 100, "slider", 30], "fadeIn": [0, 5, "slider", 0.15], "fadeOut": [0, 5, "slider", 0.5], "normalizeClip": [0, 1, "toggle", true], "loopPreview": [0, 1, "toggle", false]};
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

function chain() {
  var out = chainBase();
  var settings = bcSettings();
  var has = false; for (var k in settings) has = true;
  if (has) out.push(["waves-clarity", settings]);
  out.push(["hard-limiter", {maxAmplitude: -1}]); // Premiere broadcast-legal final stage
  return out;
}
function bcAudioApply(layers, label) {
  if (!layers.length) { ui.alert("No audio layers found."); return; }
  var ok = 0, ops = null, placed = 0, comp = getComp();
  undo("Batch C audio panel", function () {
    ok = applyChain(layers, chain());
    ops = bcLayerOps(layers);
    placed = bcMarkers(comp, "Premiere Boom Library Sounds");
  });
  status(label + ": " + ok + " effect(s) on " + layers.length + " layer(s), " +
         (ops ? ops.renamed : 0) + " renamed, " + placed + " marker(s).");
  ui.toast("Premiere Boom Library Sounds" + " applied");
}

function applyTo(layers, label) { bcAudioApply(layers, label || "Applied"); }

// Batch D host-character workflow action (Premiere Host Check).
function d2HostCheck() {
  var items = ["Lumetri legal-clean: highlights soft-clipped at broadcast ceiling","Chroma limited; check d2skin tones on vectorscope","Sequence: confirm frame size/rate before export","Markers: host check written at comp start"];
  var comp = null; try { comp = app.project.activeItem; } catch (e) {}
  var layers = 0, selected = 0;
  if (comp && comp.layers) { layers = comp.layers.length; }
  if (comp && comp.selectedLayers) { selected = comp.selectedLayers.length; }
  items.unshift("Premiere Boom Library Sounds: " + layers + " layer(s), " + selected + " selected");
  try { if (comp && comp.addMarker) comp.addMarker(0, "Premiere Host Check: " + items[1], "#37E08B"); } catch (e2) {}
  try { if (typeof report === "function") report(items); } catch (e3) {}
  try { ui.setText("status", "Premiere Host Check done: " + layers + " layer(s), marker written."); } catch (e4) {}
  try { ui.toast("Premiere Host Check done"); } catch (e5) {}
}
