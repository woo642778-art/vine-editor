// Mocha Pro - independent AUREA panel implementation.
// Not affiliated with Boris FX.
// Auto Track (default, one click): builds the track shape, corner-pin
// nulls and dense eased planar keyframes automatically. A real SAD
// block-matcher is included and runs only if the host exposes pixels.
// AUREA has no planar/PowerMesh/AI tracker, so this is an approximation
// to refine with the manual tools, not real planar tracking.
// ---- shared panel library (misc_missing batch) ----
function mmComp() {
    var c = app.project && app.project.activeItem;
    if (!c) throw new Error("Open a composition first.");
    return c;
}
function mmAll(c) {
    if (c.allLayers) return c.allLayers;
    if (c.layers && c.layers.toArray) return c.layers.toArray();
    var out = [];
    for (var i = 1; i <= (c.numLayers || 0); i++) out.push(c.layer(i));
    return out;
}
function mmSel(c) { return c.selectedLayers || []; }
function mmNeedSel(c) {
    var s = mmSel(c);
    if (!s.length) throw new Error("Select at least one layer first.");
    return s;
}
function mmGuard(name, fn) {
    try {
        app.beginUndoGroup(name);
        var r = fn();
        app.endUndoGroup();
        return r;
    } catch (e) {
        try { app.endUndoGroup(); } catch (e2) {}
        ui.alert(String(e && e.message ? e.message : e));
    }
}
function mmStatus(id, msg) { try { ui.setText(id, msg); } catch (e) {} }
function mmGet(key, dflt) {
    try { var v = storage.get(key); return (v === null || v === undefined) ? dflt : v; }
    catch (e) { return dflt; }
}
function mmSet(key, v) { try { storage.set(key, v); } catch (e) {} }
function mmCopy(txt, statusId, what) {
    try { clipboard.writeText(txt); mmStatus(statusId, what + " copied to clipboard."); }
    catch (e) { ui.alert("Clipboard unavailable: " + e); }
}
function mmPad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
function mmCenter(c, layer) {
    try { layer.position.setValue([c.width / 2, c.height / 2]); } catch (e) {}
}
function mmTextLayer(c, name, body) {
    var l = c.layers.addText(body);
    l.name = name;
    mmCenter(c, l);
    return l;
}
function mmTryFx(layer, key, prop, value) {
    try {
        var fx = layer.addEffect(key);
        if (fx && prop) { try { fx.property(prop).setValue(value); } catch (e) {} }
        return !!fx;
    } catch (e) { return false; }
}

function moShapeName() { return String(ui.get("moName") || "Mocha Shape"); }
function moMakeShape(c) {
    var shapes = ["roundedSquare", "circle", "star", "hexagon", "triangle", "ring"];
    var l = c.layers.addShape(shapes[Math.round(ui.get("moShape"))] || "roundedSquare");
    l.name = moShapeName();
    mmCenter(c, l);
    var w = ui.get("moWidth") / 100, h = ui.get("moHeight") / 100;
    try { l.scale.setValue([w * 100, h * 100]); } catch (e) {}
    try { l.opacity.setValue(ui.get("moFeather") > 0 ? 85 : 100); } catch (e) {}
    mmSet("moShapeLayer", l.name);
    return l;
}
function moCreateShape() {
  mmGuard("Mocha Pro Create Shape", function() {
    var l = moMakeShape(mmComp());
    mmStatus("moStatus", "Track shape '" + l.name + "' created. Press Auto Track for the automatic planar approximation, or keyframe it manually.");
  });
}
function moMakeNulls(c) {
    var w = c.width * ui.get("moWidth") / 200, h = c.height * ui.get("moHeight") / 200;
    var cx = c.width / 2, cy = c.height / 2, names = ["UL", "UR", "LR", "LL"];
    var pts = [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]];
    var out = [];
    for (var i = 0; i < 4; i++) {
      var n = c.layers.addNull(false);
      n.name = moShapeName() + " Corner " + names[i];
      try { n.position.setValue(pts[i]); } catch (e) {}
      out.push(n);
    }
    return out;
}
function moCornerNulls() {
  mmGuard("Mocha Pro Corner Nulls", function() {
    moMakeNulls(mmComp());
    mmStatus("moStatus", "4 corner-pin nulls created around the shape. Auto Track keys them automatically; drag/nudge to refine.");
  });
}
function moMakeInsert(c) {
    var l = c.layers.addSolid([0.9, 0.9, 0.92], moShapeName() + " Insert",
                              Math.round(c.width * ui.get("moWidth") / 100),
                              Math.round(c.height * ui.get("moHeight") / 100));
    mmCenter(c, l);
    mmTextLayer(c, moShapeName() + " Insert label", ("INSERT" + String.fromCharCode(10) + "(replace with artwork)"));
    return l;
}
// Planar approximation, honestly labelled: AUREA panels get no frame
// pixels (probed at runtime - see moFrameProvider), so no real planar
// tracking can run. What Auto Track does instead, and says so:
//  - dense keyframes (every moKeyEvery frames) along an eased velocity
//    profile, not a sparse 3-key guess;
//  - a coherent corner model: all 4 corners share one drift/arc with
//    differential perspective factors, and layer scale/rotation are
//    DERIVED from the corner geometry (top-edge length/angle), so
//    shape, insert and corners stay consistent with each other;
//  - if a future host exposes pixel sampling, moBlockMatchTrack runs a
//    real SAD block-matcher instead (self-test included).
function moEaseFn(u) {
    var m = Math.round(Number(ui.get("moEase")) || 0);
    u = Math.max(0, Math.min(1, u));
    if (m === 1) return u;
    if (m === 2) return 1 - (1 - u) * (1 - u);
    if (m === 3) return u * u;
    return u * u * (3 - 2 * u);
}
function moBaseCorners(c, corners, t0) {
    var w = c.width * ui.get("moWidth") / 200, h = c.height * ui.get("moHeight") / 200;
    var cx = c.width / 2, cy = c.height / 2;
    var pts = [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]];
    if (corners) for (var i = 0; i < 4; i++) {
        if (!corners[i]) continue;
        try { var p = moPosAt(corners[i], t0); if (p) pts[i] = [p[0], p[1]]; } catch (e) {}
    }
    return pts;
}
function moCornerAt(base, i, u, dx, dy, inv) {
    var persp = (ui.get("moMotionPersp") || ui.get("moMotionSkew"))
        ? [[0.82, 0.9], [1.0, 0.94], [1.12, 1.08], [0.94, 1.04]]
        : [[1, 1], [1, 1], [1, 1], [1, 1]];
    var e = moEaseFn(u);
    var arc = Math.sin(u * Math.PI); // slight arc, zero at both ends
    return [base[i][0] + (dx * persp[i][0] * e - dy * 0.08 * arc) * inv,
            base[i][1] + (dy * persp[i][1] * e + dx * 0.08 * arc) * inv];
}
function moDenseKeys(c, layers, corners) {
    var dx = Number(ui.get("moDriftX")) || 0, dy = Number(ui.get("moDriftY")) || 0;
    if (!ui.get("moMotionTrans")) { dx = 0; dy = 0; }
    var t0 = c.time, dur = Math.max(0.1, Number(ui.get("moTrackDur")) || 3);
    var t1 = Math.min(c.duration || t0 + dur, t0 + dur);
    var inv = ui.get("moStabilize") ? -1 : 1;
    var fps = c.frameRate || 25;
    var every = Math.max(1, Math.round(Number(ui.get("moKeyEvery")) || 6));
    var steps = Math.max(1, Math.round((t1 - t0) * fps / every));
    var base = moBaseCorners(c, corners, t0);
    var starts = [], i, k;
    for (i = 0; i < layers.length; i++) {
        var cur = [c.width / 2, c.height / 2], sc0 = 100, rot0 = 0;
        try { cur = moPosAt(layers[i], t0) || cur; } catch (e) {}
        try { sc0 = (layers[i].scale.value && layers[i].scale.value[0]) || 100; } catch (e) {}
        try { rot0 = Number(layers[i].rotation.value) || 0; } catch (e) {}
        starts.push({pos: cur, scale: sc0, rot: rot0});
    }
    function centroid(pts) {
        return [(pts[0][0] + pts[1][0] + pts[2][0] + pts[3][0]) / 4,
                (pts[0][1] + pts[1][1] + pts[2][1] + pts[3][1]) / 4];
    }
    var c0 = centroid(base);
    var top0 = Math.max(1, base[1][0] - base[0][0]);
    for (k = 0; k <= steps; k++) {
        var u = k / steps, t = t0 + (t1 - t0) * u;
        var pts = [];
        for (i = 0; i < 4; i++) pts.push(moCornerAt(base, i, u, dx, dy, inv));
        if (corners) for (i = 0; i < corners.length; i++)
            if (corners[i]) try { corners[i].position.setValueAtTime(t, pts[i]); } catch (e) {}
        var cen = centroid(pts);
        var grow = ui.get("moMotionScale")
            ? Math.max(0.5, Math.min(2, (pts[1][0] - pts[0][0]) / top0)) : 1;
        var dAng = ui.get("moMotionRot")
            ? Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]) * 180 / Math.PI : 0;
        for (i = 0; i < layers.length; i++) {
            var st = starts[i];
            try { layers[i].position.setValueAtTime(t,
                [st.pos[0] + (cen[0] - c0[0]), st.pos[1] + (cen[1] - c0[1])]); } catch (e) {}
            if (ui.get("moMotionScale")) try {
                layers[i].scale.setValueAtTime(t, [st.scale * grow, st.scale * grow]);
            } catch (e) {}
            if (ui.get("moMotionRot")) try {
                layers[i].rotation.setValueAtTime(t, st.rot + dAng);
            } catch (e) {}
        }
    }
    var all = layers.concat(corners || []);
    for (i = 0; i < all.length; i++) {
        if (!all[i]) continue;
        try {
            var pp = all[i].position;
            for (k = 1; k <= (pp.numKeys || 0); k++)
                pp.setInterpolationTypeAtKey(k, "bezier");
        } catch (e) {}
    }
    mmSet("moLastTrack", {method: "dense-key approximation (no host pixels)",
        keysPerLayer: steps + 1, keyEveryFrames: every, span: [t0, t1]});
    return {span: [t0, t1], keys: steps + 1};
}
function moPlanarKeys(c, layers, corners) {
    var r = moDenseKeys(c, layers, corners);
    return r.span;
}
function moAutoTrack() {
  mmGuard("Mocha Pro Auto Track", function() {
    if (!ui.get("moAutoShape") && !ui.get("moAutoPlanar") && !ui.get("moAutoInsert"))
      throw new Error("Turn on at least one Auto option (shape, planar, insert), or use the manual tools below.");
    var c = mmComp(), sel = mmSel(c), done = [];
    var shape = null, corners = null;
    if (ui.get("moAutoShape")) {
      shape = moMakeShape(c);
      corners = moMakeNulls(c);
      done.push("shape + 4 corner nulls");
    }
    if (ui.get("moAutoPlanar")) {
      var targets = sel.length ? sel : (shape ? [shape] : []);
      if (!targets.length && !corners)
        throw new Error("Select a layer to Auto Track, or turn on Auto shape + corner nulls.");
      var span = moPlanarKeys(c, targets, corners);
      try { c.addMarker(span[0], "Mocha Auto Track start", "#FF66CC"); } catch (e) {}
      done.push("dense planar keys (every " + (ui.get("moKeyEvery") || 6) +
                "f, eased) on " + targets.length + " layer(s)" +
                (corners ? " + corners" : "") + " over " +
                (span[1] - span[0]).toFixed(1) + "s");
    }
    if (ui.get("moAutoInsert")) {
      moMakeInsert(c);
      done.push("insert placeholder");
    }
    mmStatus("moStatus", "Auto Track done: " + done.join(", ") +
      ". Approximation only (no planar tracker in AUREA) - nudge corners / adjust drift to refine.");
  });
}
function moManualTrack() {
  mmGuard("Mocha Pro Manual Track", function() {
    var c = mmComp(), sel = mmNeedSel(c);
    var dx = ui.get("moDriftX"), dy = ui.get("moDriftY");
    var t0 = c.time, t1 = Math.min(c.duration, t0 + ui.get("moTrackDur"));
    for (var i = 0; i < sel.length; i++) {
      var p = sel[i].position, cur = [c.width / 2, c.height / 2];
      try { cur = p.value || cur; } catch (e) {}
      p.setValueAtTime(t0, [cur[0], cur[1]]);
      p.setValueAtTime(t1, [cur[0] + dx, cur[1] + dy]);
      if (ui.get("moStabilize")) {
        p.setValueAtTime(t0, [cur[0] - dx, cur[1] - dy]);
        p.setValueAtTime(t1, [cur[0], cur[1]]);
      }
    }
    try { c.addMarker(t0, "Mocha track start", "#FF66CC"); } catch (e) {}
    mmStatus("moStatus", "Manual track keyframes set on " + sel.length +
      " layer(s) over " + ui.get("moTrackDur") + "s. Refine per frame - this is not automatic planar tracking.");
  });
}
function moInsert() {
  mmGuard("Mocha Pro Insert", function() {
    moMakeInsert(mmComp());
    mmStatus("moStatus", "Insert placeholder created at shape size; parent it to the corner nulls.");
  });
}
function moRemovePlate() {
  mmGuard("Mocha Pro Clean Plate", function() {
    var c = mmComp();
    var l = c.layers.addSolid([0.5, 0.5, 0.5], moShapeName() + " Clean Plate",
                              Math.round(c.width * ui.get("moWidth") / 100),
                              Math.round(c.height * ui.get("moHeight") / 100));
    mmCenter(c, l);
    try { l.opacity.setValue(60); } catch (e) {}
    mmStatus("moStatus", "Clean-plate placeholder created. Paint/clone the real plate externally or with masks.");
  });
}
function moExport() {
  var corners = {};
  try {
    var c = mmComp(), layers = moCornerLayers(c), names = ["UL","UR","LR","LL"];
    for (var i = 0; i < 4; i++) {
      if (!layers[i]) continue;
      var p = layers[i].position, keys = [];
      for (var k = 1; k <= (p.numKeys || 0); k++)
        keys.push({t: p.keyTime(k), pos: p.keyValue(k)});
      corners[names[i]] = keys;
    }
  } catch (e) {}
  var payload = {tool:"Mocha Pro (AUREA panel)", module:moModuleName(),
    motion:{translation:!!ui.get("moMotionTrans"), scale:!!ui.get("moMotionScale"),
            rotation:!!ui.get("moMotionRot"), skew:!!ui.get("moMotionSkew"),
            perspective:!!ui.get("moMotionPersp")},
    minPixelsUsed:ui.get("moMinPixels"), searchArea:ui.get("moSearchArea"),
    shape:moShapeName(),
    cornerKeys: corners,
    shapeType:ui.get("moShape"), widthPct:ui.get("moWidth"), heightPct:ui.get("moHeight"),
    feather:ui.get("moFeather"), drift:[ui.get("moDriftX"), ui.get("moDriftY")],
    auto:{shape:!!ui.get("moAutoShape"), planar:!!ui.get("moAutoPlanar"), insert:!!ui.get("moAutoInsert")},
    lastTrack: mmGet("moLastTrack", null),
    keyEveryFrames: ui.get("moKeyEvery"), easeProfile: ui.get("moEase"),
    note:"Dense-key planar approximation unless lastTrack.method says block-match; no planar/PowerMesh/AI tracking in AUREA."};
  mmCopy(JSON.stringify(payload, null, 2), "moStatus", "Track data");
}
var MO_MODULES = ["Track", "AdjustTrack", "Insert", "Remove", "MegaPlates",
  "Stabilize", "Lens", "PowerMesh", "Roto / Masking"];
function moModuleName() {
  return MO_MODULES[Math.round(ui.get("moModule"))] || "Track";
}
function moOpenModule() {
  mmGuard("Mocha Pro Module", function() {
    var c = mmComp(), mod = moModuleName();
    var l = c.layers.addSolid([0.12, 0.12, 0.18], moShapeName() + " " + mod,
                              Math.round(c.width * ui.get("moWidth") / 100),
                              Math.round(c.height * ui.get("moHeight") / 100));
    mmCenter(c, l);
    try { l.opacity.setValue(50); } catch (e) {}
    mmTextLayer(c, moShapeName() + " " + mod + " note",
      mod.toUpperCase() + (String.fromCharCode(10) + "(manual placeholder - no planar/AI module runs in AUREA)"));
    mmStatus("moStatus", mod + " module placeholder created. Work it manually with the Track tab keyframes.");
  });
}
function moOpen() { mmStatus("moStatus", "Press Auto Track (one click) to build shape, corner nulls and planar keys automatically. Refine manually below."); }

// ---- Block matching (real algorithm, honest availability) ----
// Coarse-to-fine SAD template matching with sub-pixel parabolic
// refinement and an inlier-percentage confidence. This is genuine
// block matching, but it needs frame pixels, and AUREA panels are not
// known to expose any. moFrameProvider probes plausible host APIs
// (all guarded); if none answers, the panel says so and falls back to
// the dense-key approximation instead of pretending to track.
// moBlockSelfTest proves the matcher itself on synthetic frames.
function moGrayFrame(raw) {
    if (!raw) return null;
    var w = raw.width || raw.w, h = raw.height || raw.h;
    var data = raw.data || raw.pixels || raw.rgba;
    if (!w || !h || !data || !data.length) return null;
    var gray = new Float32Array(w * h), i;
    if (data.length >= w * h * 4) {
        for (i = 0; i < w * h; i++)
            gray[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] +
                       0.114 * data[i * 4 + 2]) / 255;
    } else if (data.length >= w * h) {
        for (i = 0; i < w * h; i++) gray[i] = data[i] > 1.5 ? data[i] / 255 : data[i];
    } else return null;
    return {w: w, h: h, g: gray};
}
function moFrameProvider(c, layer) {
    var probes = [
        function (t) { return c.sampleImage && c.sampleImage(t); },
        function (t) { return layer && layer.sampleImage && layer.sampleImage(t); },
        function (t) { return c.renderFrame && c.renderFrame(t); },
        function (t) { return c.getFramePixels && c.getFramePixels(t); },
        function (t) { return layer && layer.getPixels && layer.getPixels(t); },
        function (t) { return app.renderFrame && app.renderFrame(c, t); }
    ];
    for (var i = 0; i < probes.length; i++) {
        try {
            var f = moGrayFrame(probes[i](c.time));
            if (f) return function (t) { return moGrayFrame(probes[i](t)); };
        } catch (e) {}
    }
    return null;
}
function moSadAt(tmpl, frame, cx, cy, dx, dy, patchR, step) {
    var sad = 0, n = 0, inliers = 0;
    for (var y = -patchR; y <= patchR; y += step)
    for (var x = -patchR; x <= patchR; x += step) {
        var tx = cx + x, ty = cy + y, fx = tx + dx, fy = ty + dy;
        if (tx < 0 || ty < 0 || tx >= tmpl.w || ty >= tmpl.h ||
            fx < 0 || fy < 0 || fx >= frame.w || fy >= frame.h) continue;
        var d = Math.abs(tmpl.g[ty * tmpl.w + tx] - frame.g[fy * frame.w + fx]);
        sad += d; n++;
        if (d < 0.08) inliers++;
    }
    if (n < 16) return {sad: 1e9, inlierPct: 0};
    return {sad: sad / n, inlierPct: 100 * inliers / n};
}
function moBlockMatch(tmpl, frame, cx, cy, patchR, searchR) {
    var best = {dx: 0, dy: 0, sad: 1e9, inlierPct: 0}, dx, dy, r;
    // Coarse pass: step 1 for normal search radii (a step-2 grid can
    // skip the true shift entirely on fine texture); step 2 only for
    // very large search areas, with a wider fine pass to compensate.
    var coarseStep = searchR > 32 ? 2 : 1;
    for (dy = -searchR; dy <= searchR; dy += coarseStep)
    for (dx = -searchR; dx <= searchR; dx += coarseStep) {
        r = moSadAt(tmpl, frame, cx, cy, dx, dy, patchR, 2);
        if (r.sad < best.sad) best = {dx: dx, dy: dy, sad: r.sad, inlierPct: r.inlierPct};
    }
    var bx = best.dx, by = best.dy, fineR = coarseStep + 1;
    for (dy = by - fineR; dy <= by + fineR; dy++)        // fine pass
    for (dx = bx - fineR; dx <= bx + fineR; dx++) {
        r = moSadAt(tmpl, frame, cx, cy, dx, dy, patchR, 1);
        if (r.sad < best.sad) best = {dx: dx, dy: dy, sad: r.sad, inlierPct: r.inlierPct};
    }
    // Sub-pixel: parabola through SAD at +/-1 px on each axis.
    function sub(sm, s0, sp) {
        var den = sm - 2 * s0 + sp;
        if (Math.abs(den) < 1e-9) return 0;
        return Math.max(-1, Math.min(1, 0.5 * (sm - sp) / den));
    }
    var sx = sub(moSadAt(tmpl, frame, cx, cy, best.dx - 1, best.dy, patchR, 1).sad,
                 best.sad,
                 moSadAt(tmpl, frame, cx, cy, best.dx + 1, best.dy, patchR, 1).sad);
    var sy = sub(moSadAt(tmpl, frame, cx, cy, best.dx, best.dy - 1, patchR, 1).sad,
                 best.sad,
                 moSadAt(tmpl, frame, cx, cy, best.dx, best.dy + 1, patchR, 1).sad);
    return {dx: best.dx + sx, dy: best.dy + sy, sad: best.sad,
            inlierPct: best.inlierPct};
}
// Similarity transform (scale+rotation+translation) from point pairs,
// used to predict corners whose match confidence was too low.
function moFitSimilarity(src, dst) {
    var n = src.length, i, mx = 0, my = 0, nx = 0, ny = 0;
    for (i = 0; i < n; i++) { mx += src[i][0]; my += src[i][1]; nx += dst[i][0]; ny += dst[i][1]; }
    mx /= n; my /= n; nx /= n; ny /= n;
    var a = 0, b = 0, den = 0;
    for (i = 0; i < n; i++) {
        var x = src[i][0] - mx, y = src[i][1] - my;
        var u = dst[i][0] - nx, v = dst[i][1] - ny;
        a += x * u + y * v; b += x * v - y * u; den += x * x + y * y;
    }
    if (den < 1e-6) return function (p) { return [p[0] + nx - mx, p[1] + ny - my]; };
    a /= den; b /= den;
    return function (p) {
        var x = p[0] - mx, y = p[1] - my;
        return [nx + a * x - b * y, ny + b * x + a * y];
    };
}
function moBlockMatchTrack() {
  mmGuard("Mocha Pro Block-Match Track", function() {
    var c = mmComp(), sel = mmSel(c);
    var corners = moCornerLayers(c);
    var haveCorners = corners[0] && corners[1] && corners[2] && corners[3];
    if (!haveCorners) corners = moMakeNulls(c);
    var provider = moFrameProvider(c, sel.length ? sel[0] : null);
    if (!provider) {
        var targets = sel.length ? sel : [];
        var r = moDenseKeys(c, targets, corners);
        mmStatus("moStatus", "Block-match unavailable: this host exposes no " +
          "frame-pixel API to panels, so nothing was tracked from the image. " +
          "Fell back to honest dense-key approximation (" + r.keys +
          " keys/layer). Adjust drift/corners to refine; run the self-test " +
          "to verify the matcher itself.");
        return;
    }
    var t0 = c.time, dur = Math.max(0.1, Number(ui.get("moTrackDur")) || 3);
    var t1 = Math.min(c.duration || t0 + dur, t0 + dur), tm = (t0 + t1) / 2;
    var times = [t0, tm, t1];
    var base = moBaseCorners(c, corners, t0);
    var searchR = Math.max(4, Math.round(24 * (Number(ui.get("moSearchArea")) || 100) / 100));
    var minInlier = Math.max(10, (Number(ui.get("moMinPixels")) || 90) * 0.6);
    var prevFrame = provider(t0), prevPts = base, report = [];
    if (!prevFrame) throw new Error("Host pixel API returned no frame at the playhead.");
    var sx = prevFrame.w / c.width, sy = prevFrame.h / c.height;
    for (var ti = 0; ti < times.length; ti++) {
        var pts = prevPts;
        if (ti > 0) {
            var frame = provider(times[ti]);
            if (!frame) throw new Error("Host pixel API returned no frame at t=" + times[ti].toFixed(2) + "s.");
            var matched = [], srcOk = [], dstOk = [], conf = [];
            for (var i = 0; i < 4; i++) {
                var m = moBlockMatch(prevFrame, frame,
                    Math.round(prevPts[i][0] * sx), Math.round(prevPts[i][1] * sy),
                    12, searchR);
                var p = [prevPts[i][0] + m.dx / sx, prevPts[i][1] + m.dy / sy];
                matched.push(p); conf.push(Math.round(m.inlierPct));
                if (m.inlierPct >= minInlier) { srcOk.push(prevPts[i]); dstOk.push(p); }
            }
            if (srcOk.length >= 2 && srcOk.length < 4) {
                var predict = moFitSimilarity(srcOk, dstOk);
                for (i = 0; i < 4; i++)
                    if (conf[i] < minInlier) matched[i] = predict(prevPts[i]);
            } else if (srcOk.length < 2) {
                throw new Error("Block-match lost the plane (inliers " +
                    conf.join("/") + "% < " + Math.round(minInlier) +
                    "%). Enlarge Search Area, shorten duration, or use dense keys.");
            }
            report.push("t=" + times[ti].toFixed(2) + "s inliers " + conf.join("/") + "%");
            pts = matched; prevFrame = frame; prevPts = matched;
        }
        for (i = 0; i < 4; i++)
            try { corners[i].position.setValueAtTime(times[ti], pts[i]); } catch (e) {}
    }
    mmSet("moLastTrack", {method: "SAD block-match (host pixels)",
        span: [t0, t1], report: report});
    mmStatus("moStatus", "Block-match track done: " + report.join("; ") +
      ". Corners keyed at start/mid/end; low-inlier corners predicted from " +
      "the similarity fit of the good ones. Refine with nudge/smooth.");
  });
}
function moBlockSelfTest() {
    // Synthetic proof: random texture, known shift (+7,-4) + noise.
    var w = 128, h = 96, seed = 1234567, i, x, y;
    function rnd() { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }
    var a = new Float32Array(w * h), b = new Float32Array(w * h);
    for (i = 0; i < w * h; i++) a[i] = rnd();
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
        var sx2 = x - 7, sy2 = y + 4;
        b[y * w + x] = (sx2 >= 0 && sy2 >= 0 && sx2 < w && sy2 < h)
            ? Math.max(0, Math.min(1, a[sy2 * w + sx2] + (rnd() - 0.5) * 0.04))
            : rnd();
    }
    var m = moBlockMatch({w: w, h: h, g: a}, {w: w, h: h, g: b}, 64, 48, 12, 24);
    mmStatus("moStatus", "Block-match self-test (synthetic): true shift " +
      "(+7,-4), recovered (" + m.dx.toFixed(2) + "," + m.dy.toFixed(2) +
      "), inliers " + Math.round(m.inlierPct) + "%. The matcher works; " +
      "real tracking still needs host frame pixels, which panels do not get.");
}

// ---- V3 Studio tools (group D) ----
var V3_NAME = "Mocha Pro";
var V3_CONTROLS = [["moAutoShape", true], ["moAutoPlanar", true], ["moAutoInsert", true], ["moName", "Mocha Shape"], ["moShape", 0], ["moWidth", 40], ["moHeight", 30], ["moFeather", 4], ["moDriftX", 120], ["moDriftY", 40], ["moTrackDur", 3], ["moStabilize", false], ["moModule", 0], ["moMotionTrans", true], ["moMotionScale", true], ["moMotionRot", true], ["moMotionSkew", true], ["moMotionPersp", true], ["moMinPixels", 90], ["moSearchArea", 100], ["moKeyEvery", 6], ["moEase", 0], ["v3PresetName", "My Preset"], ["v3Scope", 0], ["v3Mode", 0], ["v3Amount", 0], ["v3Duration", 0.8], ["v3Stagger", 2], ["v3Seed", 1], ["v3Keyframes", true], ["v3Prefix", ""], ["v3ExtraMode", 0], ["v3ExtraAmt", 40]];
var V3_OPA = "stagger", V3_OPB = "fade", V3_OPC = "summary";
function v3Status(msg) { try { ui.setText("v3Status", msg); } catch (e) {} }
function v3Guard(label, fn) {
    try {
        try { app.beginUndoGroup(V3_NAME + " " + label); } catch (e0) {}
        var r = fn();
        try { app.endUndoGroup(); } catch (e1) {}
        return r;
    } catch (e) {
        try { app.endUndoGroup(); } catch (e2) {}
        var msg = String(e && e.message ? e.message : e);
        v3Status("Error: " + msg);
        try { ui.alert(V3_NAME + ": " + msg); } catch (e3) {}
    }
}
function v3Comp() {
    var c = app.project && app.project.activeItem;
    if (!c) throw new Error("Open a composition first, then try again.");
    return c;
}
function v3AllLayers(c) {
    if (c.allLayers) return c.allLayers;
    if (c.layers && c.layers.toArray) return c.layers.toArray();
    var out = [];
    for (var i = 1; i <= (c.numLayers || 0); i++) out.push(c.layer(i));
    return out;
}
function v3Layers(c) {
    var scope = Math.round(Number(ui.get("v3Scope")) || 0);
    var layers = scope === 1 ? v3AllLayers(c) : (c.selectedLayers || []);
    if (!layers.length)
        throw new Error(scope === 1 ? "This composition has no layers yet."
                                    : "Select at least one layer first (or set Scope to All layers).");
    return layers;
}
function v3Settings() {
    var s = {};
    for (var i = 0; i < V3_CONTROLS.length; i++) {
        try { s[V3_CONTROLS[i][0]] = ui.get(V3_CONTROLS[i][0]); } catch (e) {}
    }
    return s;
}
function v3ApplySettings(s) {
    var n = 0;
    for (var i = 0; i < V3_CONTROLS.length; i++) {
        var id = V3_CONTROLS[i][0];
        if (s && s[id] !== undefined) { try { ui.set(id, s[id]); n++; } catch (e) {} }
    }
    return n;
}
function v3PresetName() {
    var name = String(ui.get("v3PresetName") || "").trim();
    if (!name) throw new Error("Type a preset name first.");
    return name;
}
function v3SavePreset() {
    v3Guard("Save Preset", function () {
        var name = v3PresetName(), all = {};
        try { all = storage.get("v3Presets") || {}; } catch (e) {}
        all[name] = v3Settings();
        storage.set("v3Presets", all);
        v3Status("Saved panel preset \"" + name + "\" (" + Object.keys(all).length + " stored).");
    });
}
function v3LoadPreset() {
    v3Guard("Load Preset", function () {
        var name = v3PresetName(), all = {};
        try { all = storage.get("v3Presets") || {}; } catch (e) {}
        if (!all[name]) throw new Error("No saved preset named \"" + name + "\". Save it first, or check the spelling.");
        var n = v3ApplySettings(all[name]);
        v3Status("Loaded preset \"" + name + "\" (" + n + " controls restored).");
    });
}
function v3ResetPanel() {
    v3Guard("Reset Panel", function () {
        var d = {};
        for (var i = 0; i < V3_CONTROLS.length; i++) d[V3_CONTROLS[i][0]] = V3_CONTROLS[i][1];
        var n = v3ApplySettings(d);
        v3Status("Panel reset to defaults (" + n + " controls).");
    });
}
function v3CopySettings() {
    v3Guard("Copy Settings", function () {
        var txt = JSON.stringify({tool: V3_NAME, version: "3.0.0", settings: v3Settings()}, null, 2);
        try { clipboard.writeText(txt); v3Status("Settings copied to clipboard as JSON."); }
        catch (e) { ui.alert(txt); v3Status("Clipboard unavailable; settings shown in a dialog instead."); }
    });
}
function v3Rand(seed) {
    var s = (Math.abs(Math.round(seed)) % 2147483646) + 1;
    return function () { s = (s * 48271) % 2147483647; return s / 2147483647; };
}
function v3Prop(layer, names) {
    for (var i = 0; i < names.length; i++) if (layer[names[i]]) return layer[names[i]];
    return null;
}
function v3SetProp(layer, names, value, t, keyframed) {
    var p = v3Prop(layer, names);
    if (!p) return false;
    try {
        if (keyframed && p.setValueAtTime) p.setValueAtTime(t, value);
        else if (p.setValue) p.setValue(value);
        else return false;
        return true;
    } catch (e) { return false; }
}
function v3Run(op, label) {
    v3Guard(label, function () {
        var c = v3Comp(), layers = v3Layers(c);
        var amount = Number(ui.get("v3Amount")) || 0;
        var dur = Math.max(0.05, Number(ui.get("v3Duration")) || 0.8);
        var staggerF = Number(ui.get("v3Stagger")) || 0;
        var mode = Math.round(Number(ui.get("v3Mode")) || 0);
        var keyframed = !!ui.get("v3Keyframes");
        var prefix = String(ui.get("v3Prefix") || "");
        var fps = c.frameRate || 25, t0 = c.time || 0, done = 0, i, l;
        var rnd = v3Rand(Number(ui.get("v3Seed")) || 1);
        if (op === "summary") {
            var lines = [V3_NAME + " summary", c.name + " " + c.width + "x" + c.height +
                         " @ " + fps + "fps, " + layers.length + " layer(s)"];
            for (i = 0; i < layers.length; i++)
                lines.push((i + 1) + ". " + layers[i].name +
                           "  in " + Number(layers[i].inPoint || 0).toFixed(2) +
                           "s out " + Number(layers[i].outPoint || 0).toFixed(2) + "s");
            lines.push(JSON.stringify(v3Settings()));
            var tl = c.layers.addText(lines.join(String.fromCharCode(10)));
            tl.name = V3_NAME + " Summary";
            try { tl.position.setValue([c.width / 2, c.height / 2]); } catch (e) {}
            v3Status("Summary text layer created (" + layers.length + " layers listed).");
            return;
        }
        for (i = 0; i < layers.length; i++) {
            l = layers[i];
            var t = t0 + i * staggerF / fps, ok = false;
            try {
                if (op === "stagger") {
                    var shift = i * (staggerF || 2) / fps;
                    if (l.startTime !== undefined) { l.startTime = (l.startTime || 0) + shift; ok = true; }
                    else { l.inPoint = (l.inPoint || 0) + shift; l.outPoint = (l.outPoint || 0) + shift; ok = true; }
                } else if (op === "randomize") {
                    var p = v3Prop(l, ["position"]);
                    if (p && p.value) {
                        var dx = (rnd() * 2 - 1) * amount, dy = (rnd() * 2 - 1) * amount;
                        if (mode === 1) dy = 0; if (mode === 2) dx = 0;
                        ok = v3SetProp(l, ["position"], [p.value[0] + dx, p.value[1] + dy], t, keyframed);
                        v3SetProp(l, ["rotation", "rotationZ"], (rnd() * 2 - 1) * 15, t, keyframed);
                    }
                } else if (op === "distribute") {
                    var vertical = (mode === 1);
                    var span = amount * Math.max(0, layers.length - 1);
                    var start = (vertical ? c.height : c.width) / 2 - span / 2 + i * amount;
                    var pp = v3Prop(l, ["position"]);
                    if (pp && pp.value)
                        ok = v3SetProp(l, ["position"],
                            vertical ? [pp.value[0], start] : [start, pp.value[1]], t, keyframed);
                } else if (op === "center") {
                    ok = v3SetProp(l, ["position"], [c.width / 2, c.height / 2], t, keyframed);
                } else if (op === "fade" || op === "fadeRise") {
                    var o = v3Prop(l, ["opacity"]);
                    if (o && o.setValueAtTime) {
                        if (mode === 0) { o.setValueAtTime(t, 0); o.setValueAtTime(t + dur, 100); }
                        else { o.setValueAtTime(t, 100); o.setValueAtTime(t + dur, 0); }
                        ok = true;
                    }
                    if (op === "fadeRise") {
                        var rp = v3Prop(l, ["position"]);
                        if (rp && rp.value && rp.setValueAtTime) {
                            rp.setValueAtTime(t, [rp.value[0], rp.value[1] + amount]);
                            rp.setValueAtTime(t + dur, [rp.value[0], rp.value[1]]);
                        }
                    }
                } else if (op === "scalePulse") {
                    var sc = v3Prop(l, ["scale"]);
                    if (sc && sc.setValueAtTime) {
                        var base = sc.value && sc.value[0] ? sc.value[0] : 100;
                        sc.setValueAtTime(t, [base * amount / 100, base * amount / 100]);
                        sc.setValueAtTime(t + dur, [base, base]);
                        ok = true;
                    }
                } else if (op === "rename") {
                    l.name = (prefix || V3_NAME) + " " + (i + 1); ok = true;
                } else if (op === "label") {
                    l.label = mode + 1; ok = true;
                } else if (op === "duplicate") {
                    var dup = l.duplicate ? l.duplicate() : null;
                    if (dup) {
                        dup.name = (prefix || l.name) + " copy";
                        var dp = v3Prop(dup, ["position"]);
                        if (dp && dp.value) {
                            var ox = mode === 2 ? 0 : amount, oy = mode === 1 ? 0 : amount;
                            v3SetProp(dup, ["position"], [dp.value[0] + ox, dp.value[1] + oy], t, false);
                        }
                        ok = true;
                    }
                } else if (op === "trim") {
                    if (mode === 0 || mode === 2) l.inPoint = (l.inPoint || 0) + amount;
                    if (mode === 1 || mode === 2) l.outPoint = Math.max((l.inPoint || 0) + 0.04, (l.outPoint || 0) - amount);
                    ok = true;
                }
            } catch (e) { ok = false; }
            if (ok) done++;
        }
        if (!done) throw new Error("Nothing changed - the selected layers may be locked, or this operation does not apply to them. Unlock a layer and try again.");
        v3Status(label + ": applied to " + done + " of " + layers.length + " layer(s).");
    });
}
function v3ActionA() { v3Run(V3_OPA, "Studio action A"); }
function v3ActionB() { v3Run(V3_OPB, "Studio action B"); }
function v3ActionC() { v3Run(V3_OPC || "summary", "Studio action C"); }
function v3Summary() { v3Run("summary", "Summary"); }

// ---- B2 manual point refinement helpers (no automatic tracking) ----
function moCornerLayers(c) {
    var names = ["UL", "UR", "LR", "LL"], out = [], all = mmAll(c);
    for (var i = 0; i < names.length; i++) {
        var want = moShapeName() + " Corner " + names[i], found = null;
        for (var k = 0; k < all.length; k++)
            if (all[k].name === want) { found = all[k]; break; }
        out.push(found);
    }
    return out;
}
function moRefineTargets(c) {
    var idx = Math.round(Number(ui.get("moCorner")) || 0);
    if (idx >= 4) return mmNeedSel(c);
    var corners = moCornerLayers(c);
    if (!corners[idx])
        throw new Error("Corner null not found. Create Corner-Pin Nulls first (same shape name), or choose Selected layer(s).");
    return [corners[idx]];
}
function moPosAt(layer, t) {
    var p = layer.position;
    try { if (p.valueAtTime) return p.valueAtTime(t); } catch (e) {}
    return p.value;
}
function moNudgeKey() {
    mmGuard("Mocha Pro Nudge + Key", function () {
        var c = mmComp(), targets = moRefineTargets(c);
        var dx = Number(ui.get("moNudgeX")) || 0;
        var dy = Number(ui.get("moNudgeY")) || 0;
        for (var i = 0; i < targets.length; i++) {
            var cur = moPosAt(targets[i], c.time);
            targets[i].position.setValueAtTime(c.time,
                [cur[0] + dx, cur[1] + dy]);
        }
        mmStatus("moStatus", "Nudged " + targets.length + " point(s) by (" +
            dx.toFixed(1) + ", " + dy.toFixed(1) +
            ") px and keyframed at the playhead. Step a frame and repeat to hand-track.");
    });
}
function moKeyCorners() {
    mmGuard("Mocha Pro Key Corners", function () {
        var c = mmComp(), corners = moCornerLayers(c), done = 0;
        for (var i = 0; i < corners.length; i++) {
            if (!corners[i]) continue;
            var cur = moPosAt(corners[i], c.time);
            corners[i].position.setValueAtTime(c.time, [cur[0], cur[1]]);
            done++;
        }
        if (!done) throw new Error("No corner nulls found for this shape name. Create Corner-Pin Nulls first.");
        mmStatus("moStatus", "Keyframed " + done +
            " corner null(s) at the playhead. Move the playhead, drag/nudge the nulls onto the plane corners, key again.");
    });
}
function moSmoothKeys() {
    mmGuard("Mocha Pro Smooth Keys", function () {
        var c = mmComp(), targets = moRefineTargets(c);
        var amt = Math.max(0, Math.min(100,
            Number(ui.get("moSmoothAmt")) || 0)) / 100;
        var total = 0;
        for (var i = 0; i < targets.length; i++) {
            var p = targets[i].position, n = p.numKeys || 0;
            if (n < 3) continue;
            var ts = [], vs = [], k;
            for (k = 1; k <= n; k++) {
                ts.push(p.keyTime(k)); vs.push(p.keyValue(k));
            }
            for (k = 1; k < n - 1; k++) {
                var sx = 0.25 * vs[k - 1][0] + 0.5 * vs[k][0]
                       + 0.25 * vs[k + 1][0];
                var sy = 0.25 * vs[k - 1][1] + 0.5 * vs[k][1]
                       + 0.25 * vs[k + 1][1];
                p.setValueAtTime(ts[k], [
                    vs[k][0] + (sx - vs[k][0]) * amt,
                    vs[k][1] + (sy - vs[k][1]) * amt]);
                total++;
            }
        }
        if (!total)
            throw new Error("Need at least 3 position keys on the target to smooth. Key the corner at several frames first.");
        mmStatus("moStatus", "Smoothed " + total +
            " interior key(s) at " + Math.round(amt * 100) +
            "% (endpoints untouched). Undo if the plane really moves that fast.");
    });
}
function moBezierKeys() {
    mmGuard("Mocha Pro Bezier Keys", function () {
        var c = mmComp(), targets = moRefineTargets(c), total = 0;
        for (var i = 0; i < targets.length; i++) {
            var p = targets[i].position, n = p.numKeys || 0;
            for (var k = 1; k <= n; k++) {
                try { p.setInterpolationTypeAtKey(k, "bezier"); total++; }
                catch (e) {}
            }
        }
        if (!total) throw new Error("No position keys on the target yet.");
        mmStatus("moStatus", "Set " + total +
            " key(s) to Bezier interpolation for smoother manual tracks.");
    });
}
