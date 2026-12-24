// Film LUT Pack - main.js
// Searchable pack of 42 generic film looks. Every look is an original
// semantic approximation (temperature / tint / exposure / saturation /
// contrast / grain / halation / vignette / fade / split tone) written from
// scratch for this panel. No manufacturer LUT data, presets or code is used,
// and the pack is not affiliated with or endorsed by any film manufacturer.
// A look is applied by adding (or reusing) one of the companion film effects
// on the selected layer(s) and setting its parameters by id.
// AureaScript: ES2020 subset, no classes, no regular expressions.

// Catalog rows: [name, category, temp, tint, exposure, saturation, contrast,
//   grain, halation, vignette, fade, glow, softness, shadowTint, shadowAmt,
//   highlightTint, highlightAmt, nitrateStock, dehancerProfile, bccLook, hazyStyle]
// temp > 0 warms, tint > 0 goes green (companion shader semantics).
var FL_CATALOG = [
 [
  "Kodak Portra 400 (generic)",
  "Color Negative",
  14,
  -4,
  0.15,
  92,
  -8,
  22,
  18,
  12,
  8,
  18,
  30,
  "#33503F",
  26,
  "#F6E3C2",
  30,
  7,
  2,
  5,
  6
 ],
 [
  "Kodak Portra 800 (generic)",
  "Color Negative",
  16,
  -3,
  0.05,
  94,
  -6,
  38,
  24,
  14,
  8,
  20,
  34,
  "#2E4A3E",
  28,
  "#F4DFBB",
  30,
  7,
  2,
  5,
  6
 ],
 [
  "Kodak Ektar 100 (generic)",
  "Color Negative",
  8,
  -6,
  0.0,
  128,
  18,
  10,
  12,
  10,
  0,
  8,
  12,
  "#1E3A5F",
  24,
  "#FFE9C4",
  22,
  6,
  3,
  9,
  0
 ],
 [
  "Kodak Gold 200 (generic)",
  "Color Negative",
  26,
  -8,
  0.1,
  112,
  4,
  26,
  20,
  16,
  14,
  22,
  28,
  "#4A3A22",
  26,
  "#FFD98F",
  38,
  6,
  2,
  7,
  7
 ],
 [
  "Kodak Vision3 500T (generic)",
  "Cinema",
  -14,
  2,
  0.0,
  96,
  6,
  34,
  30,
  14,
  4,
  14,
  22,
  "#1D3A4A",
  36,
  "#F2D8AE",
  26,
  1,
  1,
  0,
  0
 ],
 [
  "Kodak Vision3 250D (generic)",
  "Cinema",
  6,
  -2,
  0.05,
  102,
  4,
  24,
  22,
  12,
  2,
  12,
  20,
  "#24404A",
  28,
  "#F6E0B8",
  26,
  0,
  0,
  9,
  0
 ],
 [
  "Kodak 2383 Print (generic)",
  "Cinema",
  10,
  -4,
  -0.05,
  108,
  28,
  16,
  20,
  16,
  0,
  10,
  14,
  "#16283F",
  34,
  "#FFE3B0",
  28,
  0,
  1,
  0,
  0
 ],
 [
  "Fuji Pro 400H (generic)",
  "Color Negative",
  4,
  8,
  0.3,
  88,
  -12,
  24,
  16,
  12,
  16,
  26,
  36,
  "#3E5A4A",
  34,
  "#F8ECD2",
  30,
  4,
  2,
  5,
  6
 ],
 [
  "Fuji Eterna 500 (generic)",
  "Cinema",
  -4,
  6,
  0.0,
  78,
  -6,
  30,
  20,
  14,
  8,
  10,
  24,
  "#2A4442",
  32,
  "#EADFC4",
  22,
  3,
  1,
  4,
  8
 ],
 [
  "Fuji Velvia (generic)",
  "Slide",
  6,
  -10,
  0.0,
  145,
  26,
  8,
  10,
  12,
  0,
  10,
  10,
  "#14365E",
  30,
  "#FFF0C8",
  20,
  17,
  3,
  9,
  3
 ],
 [
  "Fuji Provia 100F (generic)",
  "Slide",
  -8,
  -4,
  0.0,
  118,
  14,
  10,
  12,
  10,
  0,
  8,
  12,
  "#1E3E5E",
  26,
  "#F2E8D2",
  20,
  16,
  3,
  9,
  0
 ],
 [
  "Fuji Superia 400 (generic)",
  "Color Negative",
  2,
  14,
  0.05,
  110,
  8,
  28,
  18,
  16,
  10,
  14,
  24,
  "#27473A",
  34,
  "#F0E2BC",
  24,
  6,
  2,
  1,
  8
 ],
 [
  "CineStill 800T (generic)",
  "Cinema",
  -22,
  0,
  -0.05,
  98,
  10,
  42,
  85,
  18,
  4,
  30,
  26,
  "#1B3049",
  36,
  "#FFD9A8",
  26,
  1,
  4,
  8,
  1
 ],
 [
  "Ilford HP5 (generic)",
  "Black & White",
  0,
  0,
  0.05,
  0,
  14,
  44,
  8,
  16,
  6,
  6,
  18,
  "#2A2A2A",
  18,
  "#EDEDED",
  14,
  10,
  5,
  2,
  8
 ],
 [
  "Ilford Delta 3200 (generic)",
  "Black & White",
  0,
  0,
  -0.05,
  0,
  8,
  70,
  10,
  30,
  12,
  8,
  26,
  "#222222",
  20,
  "#E4E4E4",
  14,
  11,
  5,
  2,
  9
 ],
 [
  "Kodak Tri-X 400 (generic)",
  "Black & White",
  0,
  0,
  0.0,
  0,
  30,
  38,
  8,
  20,
  2,
  5,
  14,
  "#1C1C1C",
  20,
  "#F2F2F2",
  16,
  14,
  6,
  2,
  0
 ],
 [
  "Teal & Orange",
  "Stylized",
  8,
  -4,
  0.05,
  112,
  20,
  16,
  16,
  18,
  0,
  14,
  16,
  "#0E4A56",
  52,
  "#FFB066",
  44,
  0,
  0,
  0,
  0
 ],
 [
  "Bleach Bypass",
  "Stylized",
  -6,
  2,
  0.0,
  38,
  42,
  18,
  8,
  20,
  4,
  4,
  10,
  "#26313D",
  30,
  "#E8E4D8",
  20,
  2,
  6,
  6,
  0
 ],
 [
  "Noir",
  "Black & White",
  0,
  0,
  -0.2,
  0,
  48,
  26,
  6,
  42,
  0,
  4,
  12,
  "#101010",
  22,
  "#FFFFFF",
  18,
  12,
  6,
  2,
  0
 ],
 [
  "Sepia Archive",
  "Vintage",
  30,
  -6,
  0.05,
  24,
  -4,
  30,
  14,
  26,
  28,
  18,
  34,
  "#4A2E18",
  55,
  "#F0D9A8",
  50,
  8,
  7,
  1,
  8
 ],
 [
  "Technicolor",
  "Stylized",
  12,
  -8,
  0.05,
  138,
  22,
  14,
  18,
  14,
  2,
  16,
  16,
  "#14424E",
  38,
  "#FFE0A0",
  34,
  0,
  3,
  7,
  3
 ],
 [
  "Cross Process",
  "Stylized",
  -4,
  18,
  0.1,
  125,
  24,
  22,
  16,
  18,
  4,
  12,
  18,
  "#1E4A2E",
  48,
  "#FFE98A",
  42,
  16,
  3,
  8,
  3
 ],
 [
  "Faded 70s",
  "Vintage",
  20,
  -4,
  0.12,
  76,
  -14,
  36,
  22,
  24,
  42,
  24,
  38,
  "#54402A",
  40,
  "#F4DFAE",
  38,
  6,
  7,
  1,
  4
 ],
 [
  "Blockbuster",
  "Stylized",
  -6,
  -4,
  0.05,
  118,
  30,
  12,
  20,
  20,
  0,
  20,
  14,
  "#123A5E",
  48,
  "#FFC07A",
  40,
  0,
  0,
  0,
  1
 ],
 [
  "Pastel Wedding",
  "Stylized",
  12,
  -6,
  0.35,
  82,
  -16,
  14,
  20,
  10,
  20,
  45,
  52,
  "#5A6E66",
  26,
  "#FFF0DC",
  36,
  5,
  2,
  5,
  6
 ],
 [
  "Cyberpunk Neon",
  "Stylized",
  -24,
  -16,
  -0.05,
  132,
  26,
  20,
  55,
  24,
  2,
  60,
  22,
  "#3A145E",
  55,
  "#7AE8FF",
  48,
  1,
  4,
  8,
  5
 ],
 [
  "Golden Hour",
  "Stylized",
  34,
  -8,
  0.15,
  116,
  8,
  16,
  35,
  14,
  4,
  50,
  36,
  "#4A2E3A",
  32,
  "#FFC478",
  52,
  6,
  2,
  3,
  1
 ],
 [
  "Cold Thriller",
  "Stylized",
  -34,
  4,
  -0.1,
  72,
  24,
  20,
  10,
  28,
  8,
  6,
  16,
  "#14283E",
  46,
  "#D8E6F2",
  26,
  3,
  1,
  4,
  9
 ],
 [
  "Super 8 Home Movie",
  "Vintage",
  16,
  -4,
  0.1,
  94,
  -10,
  55,
  30,
  38,
  30,
  28,
  60,
  "#4A3626",
  38,
  "#F6DCAC",
  40,
  8,
  7,
  1,
  8
 ],
 [
  "Instant Print",
  "Vintage",
  8,
  -2,
  0.18,
  90,
  -10,
  18,
  24,
  20,
  24,
  25,
  42,
  "#3E4A42",
  30,
  "#FFF2DC",
  34,
  8,
  8,
  5,
  6
 ],
 [
  "Kodak Portra 160 (generic)",
  "Color Negative",
  12,
  -4,
  0.2,
  90,
  -10,
  16,
  16,
  10,
  10,
  16,
  34,
  "#38503F",
  24,
  "#F8E6C6",
  30,
  7,
  2,
  5,
  6
 ],
 [
  "Agfa Vista 200 (generic)",
  "Color Negative",
  18,
  -10,
  0.05,
  118,
  10,
  30,
  18,
  16,
  12,
  16,
  24,
  "#3A2E4A",
  30,
  "#FFDCA0",
  32,
  6,
  2,
  7,
  8
 ],
 [
  "Fuji Astia 100F (generic)",
  "Slide",
  4,
  -6,
  0.1,
  104,
  2,
  10,
  14,
  10,
  4,
  20,
  30,
  "#2E4A44",
  24,
  "#F6E8CC",
  28,
  15,
  3,
  5,
  6
 ],
 [
  "Aerochrome Infrared (generic)",
  "Stylized",
  10,
  -20,
  0,
  135,
  18,
  24,
  30,
  16,
  2,
  30,
  26,
  "#5E1430",
  50,
  "#FF9A7A",
  44,
  16,
  3,
  8,
  3
 ],
 [
  "Purple Haze Film",
  "Stylized",
  -6,
  -24,
  0,
  120,
  12,
  26,
  28,
  22,
  8,
  34,
  30,
  "#3A1E5E",
  52,
  "#D8A8FF",
  40,
  9,
  3,
  8,
  3
 ],
 [
  "Day for Night",
  "Stylized",
  -38,
  2,
  -0.85,
  62,
  18,
  18,
  12,
  30,
  0,
  8,
  18,
  "#0E243E",
  52,
  "#BFD4E8",
  24,
  1,
  1,
  4,
  9
 ],
 [
  "Moonlight Blue",
  "Stylized",
  -30,
  -6,
  -0.35,
  78,
  10,
  20,
  26,
  26,
  4,
  26,
  30,
  "#16283F",
  48,
  "#DCE9F5",
  30,
  1,
  4,
  8,
  1
 ],
 [
  "Desert Western",
  "Vintage",
  28,
  -6,
  -0.05,
  96,
  16,
  34,
  16,
  26,
  18,
  14,
  22,
  "#4A3018",
  42,
  "#FFD9A0",
  40,
  6,
  7,
  1,
  4
 ],
 [
  "Rainy London",
  "Stylized",
  -18,
  8,
  -0.1,
  68,
  12,
  22,
  10,
  24,
  10,
  6,
  20,
  "#24343A",
  44,
  "#D8E2DC",
  24,
  3,
  1,
  4,
  9
 ],
 [
  "Tokyo Night",
  "Stylized",
  -16,
  -12,
  -0.05,
  124,
  22,
  24,
  62,
  20,
  0,
  48,
  20,
  "#1B2A5E",
  50,
  "#FF9AC4",
  42,
  1,
  4,
  8,
  5
 ],
 [
  "Scandinavian Minimal",
  "Stylized",
  -8,
  2,
  0.22,
  74,
  -12,
  10,
  8,
  8,
  14,
  10,
  24,
  "#3E4E52",
  26,
  "#F2F4F2",
  28,
  5,
  2,
  5,
  8
 ],
 [
  "90s Music Video",
  "Stylized",
  6,
  -14,
  0.05,
  128,
  30,
  28,
  24,
  26,
  0,
  22,
  18,
  "#2E1E4A",
  44,
  "#FFE28A",
  38,
  2,
  3,
  8,
  3
 ]
];
var FL_CATS = ["All Categories", "Color Negative", "Cinema", "Slide",
               "Black & White", "Stylized", "Vintage"];
var FL_TARGETS = [
    {name: "Nitrate",       id: "community.filmconvert.nitrate",        kind: "nitrate"},
    {name: "DehancerPro",   id: "community.dehancerpro.dehancerpro",    kind: "dehancer"},
    {name: "BCC+ Looks",    id: "community.borisfx-continuum.looks",    kind: "bcc"},
    {name: "Filmbox Looks", id: "community.extra-missing3.filmbox-looks", kind: "filmbox"},
    {name: "Hazy",          id: "community.filmconvert.hazy",           kind: "hazy"},
    {name: "Halation",      id: "community.filmconvert.halation",       kind: "halation"},
    {name: "Cinematch",     id: "community.filmconvert.cinematch",      kind: "cinematch"}
];
var FL_FILTERED = [];
var FL_CURRENT = -1;

function flStatus(msg) { try { ui.setText("status", msg); } catch (e) {} }
function flFail(e) {
    var msg = (e && e.message) ? e.message : String(e);
    flStatus("Error: " + msg);
    try { ui.alert("Film LUT Pack: " + msg); } catch (e2) {}
    return false;
}
function flGuard(label, fn) {
    try {
        try { app.beginUndoGroup("Film LUT Pack " + label); } catch (e0) {}
        var r = fn();
        try { app.endUndoGroup(); } catch (e1) {}
        return r;
    } catch (e) {
        try { app.endUndoGroup(); } catch (e2) {}
        return flFail(e);
    }
}
function flComp() {
    var c = app.project && app.project.activeItem;
    if (!c) throw new Error("Open a composition first.");
    return c;
}
function flNum(id, d) { var v = Number(ui.get(id)); return isFinite(v) ? v : d; }
function flBool(id) { try { return !!ui.get(id); } catch (e) { return false; } }
function flClamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function flLook(i) {
    var e = FL_CATALOG[i];
    return {index: i, name: e[0], cat: e[1], temp: e[2], tint: e[3], exp: e[4],
            sat: e[5], con: e[6], grain: e[7], hal: e[8], vig: e[9], fade: e[10],
            glow: e[11], soft: e[12], shadow: e[13], shAmt: e[14], high: e[15],
            hiAmt: e[16], nstock: e[17], dprof: e[18], blook: e[19], hstyle: e[20]};
}
function flFavs() { try { return storage.get("fl.favs", []) || []; } catch (e) { return []; } }
function flIsFav(name) { return flFavs().indexOf(name) >= 0; }

function flRefresh(qv) {
    var q = "";
    if (typeof qv === "string") q = qv.toLowerCase(); else try { q = String(ui.get("flSearch") || "").toLowerCase(); } catch (e) { q = ""; }
    var ci = Math.round(flNum("flCat", 0));
    var favOnly = flBool("flFavOnly");
    FL_FILTERED = [];
    for (var i = 0; i < FL_CATALOG.length; i++) {
        var p = flLook(i);
        if (ci > 0 && p.cat !== FL_CATS[ci]) continue;
        if (favOnly && !flIsFav(p.name)) continue;
        if (q && (p.name + " " + p.cat).toLowerCase().indexOf(q) < 0) continue;
        FL_FILTERED.push(i);
    }
    var items = FL_FILTERED.map(function (idx) {
        var p = flLook(idx);
        return {id: String(idx),
                label: (flIsFav(p.name) ? "* " : "") + p.name,
                detail: p.cat + " - grain " + p.grain + ", halation " + p.hal +
                        ", fade " + p.fade + ", saturation " + p.sat + "%"};
    });
    if (!items.length) items = [{id: "none", label: "No looks match",
                                 detail: "Clear the search or category filter"}];
    try { ui.setItems("flList", items); } catch (e) {}
    flStatus(FL_FILTERED.length + " of " + FL_CATALOG.length + " generic film looks shown.");
    return FL_FILTERED.length;
}
function flShow(i) {
    FL_CURRENT = i;
    var p = flLook(i);
    try { storage.set("fl.cur", i); } catch (e) {}
    try { ui.setText("flCurrent", "Look: " + p.name); } catch (e) {}
    try {
        ui.setText("flInfo", p.cat + " | temp " + p.temp + ", tint " + p.tint +
            ", exposure " + p.exp + " stops, saturation " + p.sat + "%, contrast " +
            (p.con >= 0 ? "+" : "") + p.con + " | grain " + p.grain + ", halation " +
            p.hal + ", vignette " + p.vig + ", fade " + p.fade + ", glow " + p.glow);
    } catch (e) {}
}
function flPick(id) {
    if (!id || id === "none") return;
    flShow(Number(id));
}
function flInit() {
    flRefresh();
    var recent = [];
    try { recent = storage.get("fl.recent", []) || []; } catch (e) {}
    try { ui.setText("flRecent", "Recent: " + (recent.length ? recent.join(", ") : "-")); } catch (e) {}
    var cur = -1;
    try { cur = Number(storage.get("fl.cur", -1)); } catch (e) {}
    if (cur >= 0 && cur < FL_CATALOG.length) flShow(cur);
    else if (FL_CATALOG.length) flShow(0);
}
function flClearSearch() { try { ui.set("flSearch", ""); } catch (e) {} flRefresh(); }
function flRandom() {
    if (!FL_FILTERED.length) flRefresh();
    if (!FL_FILTERED.length) return;
    var i = FL_FILTERED[Math.floor(Math.random() * FL_FILTERED.length)];
    flShow(i);
    flStatus("Random look: " + flLook(i).name);
}
function flFav() {
    if (FL_CURRENT < 0) { flStatus("Select a look first."); return; }
    var p = flLook(FL_CURRENT), favs = flFavs(), i = favs.indexOf(p.name);
    if (i >= 0) favs.splice(i, 1); else favs.push(p.name);
    try { storage.set("fl.favs", favs); } catch (e) {}
    flRefresh(); flShow(FL_CURRENT);
    flStatus((i >= 0 ? "Removed favorite: " : "Favorite: ") + p.name);
}

// ---- look scaling: panel intensity / trims / texture scales ----
function flScaled(p) {
    var k = flNum("flIntensity", 100) / 100;
    var s = {
        name: p.name, cat: p.cat, shadow: p.shadow, high: p.high,
        nstock: p.nstock, dprof: p.dprof, blook: p.blook, hstyle: p.hstyle,
        temp: p.temp * k + flNum("flTempTrim", 0),
        tint: p.tint * k,
        exp: p.exp * k + flNum("flExpTrim", 0),
        sat: flClamp((100 + (p.sat - 100) * k) * flNum("flSatScale", 100) / 100, 0, 200),
        con: p.con * k,
        grain: p.grain * k * flNum("flGrainScale", 100) / 100,
        hal: p.hal * k * flNum("flHalScale", 100) / 100,
        vig: p.vig * k * flNum("flVigScale", 100) / 100,
        fade: p.fade * k * flNum("flFadeScale", 100) / 100,
        glow: p.glow * k * flNum("flGlowScale", 100) / 100,
        soft: p.soft,
        shAmt: p.shAmt * k, hiAmt: p.hiAmt * k
    };
    if (p.sat === 0 && k > 0.5) s.sat = 0; // keep B&W looks monochrome
    return s;
}
function flHexRgb(h) {
    if (h.charAt(0) === "#") h = h.slice(1);
    return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255,
            parseInt(h.slice(4, 6), 16) / 255, 1];
}
function flV3(s, satScale, fadeScale, out) {
    out.v3ShowColor = true;
    out.v3Vibrance = flClamp((s.sat - 100) * satScale, -90, 90);
    out.v3Fade = s.fade * fadeScale;
    out.v3MidContrast = 1 + s.con / 200;
    out.v3ShadowTintAmt = s.shAmt * 0.55;
    out.v3HighTintAmt = s.hiAmt * 0.55;
    out.v3GlowAmt = s.glow * 1.1;
    out.v3Halation = s.hal * 0.55;
    return out;
}
// Semantic look -> companion effect parameters (by param id / label meaning).
function flParams(kind, s) {
    var d = {};
    if (kind === "nitrate") {
        d = {filmStock: s.nstock, exposure: s.exp, temp: s.temp * 0.85, tint: s.tint * 0.85,
             primarySaturation: s.sat, filmColor: s.sat ? 88 : 20, cineonToPrint: 85,
             filmChroma: flClamp(s.sat, 0, 100), grainStrength: s.grain,
             grainSize: 78 + s.grain * 1.1, grainSaturation: s.sat === 0 ? 12 : 55,
             imageSoftness: s.soft * 0.55, halationEnable: s.hal > 3,
             halStrength: s.hal * 0.8, halSensitivity: 24 + s.hal * 0.5,
             halSoften: 34 + s.soft * 0.4, printContrast: 45 + s.con,
             shadowWheel: s.shadow, shadowWheelAmount: s.shAmt * 0.7,
             highlightWheel: s.high, highlightWheelAmount: s.hiAmt * 0.7,
             levelsBlack: s.fade * 0.22, fade: s.fade, vignette: s.vig, amount: 100};
        flV3(s, 0.35, 0.6, d);
    } else if (kind === "dehancer") {
        d = {filmProfile: s.dprof, printProfile: s.sat === 0 ? 4 : 1, exposure: s.exp,
             temperature: s.temp * 1.4, tintAmount: s.tint * 1.4,
             contrastBoost: s.con * 0.8, colourBoost: flClamp(s.sat - 100, -60, 100),
             colorSeparation: (s.sat - 100) * 0.45, printContrast: s.con * 0.7,
             printSaturation: s.sat, headCyan: -s.temp * 0.25, headYellow: s.temp * 0.2,
             shadowTone: s.shadow, highlightTone: s.high,
             toningAmount: Math.max(s.shAmt, s.hiAmt) * 0.9,
             filmGrain: s.grain * 0.9, grainSize: 1.15 + s.grain / 42,
             grainColor: s.sat === 0 ? 8 : 38, halationImpact: s.hal * 1.1,
             halationAmplify: 28 + s.hal * 0.6, bloomImpact: s.glow * 0.9,
             filmVignette: s.vig, totalImpact: 100, showExtColor: true,
             extFade: s.fade * 0.5, extVibrance: (s.sat - 100) * 0.4};
    } else if (kind === "bcc") {
        d = {look: s.blook, amount: 100, exposure: s.exp, contrast: s.con,
             saturation: s.sat - 100, temperature: s.temp * 1.6, tint: s.tint * 1.6,
             fade: s.fade, splitAmount: Math.max(s.shAmt, s.hiAmt),
             grainAmount: s.grain * 0.8, grainSize: 1.15 + s.grain / 45,
             vignette: s.vig, glowAmount: s.glow, glowRadius: 30 + s.glow * 0.5,
             clarity: s.con * 0.5, skinProtect: 55, xGradeShow: true,
             xVibrance: (s.sat - 100) * 0.4, xGlowShow: true, xGlowAmt: s.glow * 0.6};
        var sh = flHexRgb(s.shadow), hi = flHexRgb(s.high), ax = ["R", "G", "B"];
        for (var i = 0; i < 3; i++) {
            d["xLift" + ax[i]] = (sh[i] - 0.35) * s.shAmt / 100 * 0.35;
            d["xGain" + ax[i]] = 1 + (hi[i] - 0.75) * s.hiAmt / 100 * 0.5;
        }
    } else if (kind === "filmbox") {
        d = {amount: 100, tempAmt: s.temp * 1.5, tintAmt: s.tint * 1.5,
             liftAmt: s.fade * 0.35, gainAmt: 100 + s.exp * 18,
             contrastAmt: 100 + s.con, satAmt: s.sat, fadeAmt: s.fade,
             halationCore: s.hal, grainCore: s.grain, grainSizeCore: 1.15 + s.grain / 42,
             lutMix: 85, interpAmt: 70, colorA: s.high, colorB: s.shadow,
             wheelShadowColor: s.shadow, wheelShadowAmt: s.shAmt,
             wheelHighColor: s.high, wheelHighAmt: s.hiAmt, glowAmt: s.glow,
             halationAmt: s.hal * 0.6, grainAmount: s.grain * 0.5,
             vignetteAmount: s.vig, blackPoint: s.fade * 0.2 - s.con * 0.08, masterMix: 100};
    } else if (kind === "hazy") {
        d = {filterStyle: s.hstyle, filterStrength: s.soft < 25 ? 1 : (s.soft < 55 ? 2 : 3),
             intensity: 52 + s.soft * 0.7 + s.glow * 0.35, spread: 34 + s.soft * 0.5,
             mistTemperature: s.temp, mistTint: s.tint, mistSaturation: s.sat,
             mistExposure: s.exp, mixAmount: 100,
             contrastLoss: flClamp(18 - s.con * 0.5 + s.fade * 0.4, 0, 70),
             blackLift: s.fade * 0.55, threshold: flClamp(32 - s.glow * 0.18, 8, 60),
             skinSoftness: s.soft, grainAmount: s.grain * 0.55,
             grainSize: 1.2 + s.grain / 50, vignette: s.vig, amount: 100};
        flV3(s, 0.8, 0.7, d);
        if (s.sat < 90 || s.sat > 118) {
            d.v3ShowHsl = true;
            var ranges = ["Red", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
            for (var r = 0; r < ranges.length; r++)
                d["v3Hsl" + ranges[r] + "Sat"] = flClamp(s.sat - 100, -100, 70);
        }
    } else if (kind === "halation") {
        d = {sensitivity: 34 + s.hal * 0.55, strength: 24 + s.hal * 1.05,
             soften: 44 + s.soft * 0.4, highlights: 55, brightness: 52 + s.hal * 0.38,
             saturation: flClamp(78 + s.hal * 0.32, 0, 150), spread: 44 + s.hal * 0.45,
             antiHalation: flClamp(72 - s.hal * 0.65, 5, 95),
             diffusionAmount: s.soft * 0.55, baseExposure: s.exp, baseSaturation: s.sat,
             baseContrast: s.con, temperature: s.temp, tintShift: s.tint,
             filmBaseTint: s.shadow, filmBaseAmount: s.shAmt * 0.45,
             grainAmount: s.grain * 0.55, grainSize: 1.2 + s.grain / 50,
             vignette: s.vig, amount: 100};
        flV3(s, 0.35, 0.8, d);
    } else { // cinematch: grade-only (no reference match)
        d = {matchStrength: 0, matchMode: 0, exposure: s.exp, temperature: s.temp,
             tint: s.tint, saturation: s.sat, shadowWheel: s.shadow,
             shadowWheelAmount: s.shAmt * 0.8, midtoneWheel: s.shadow,
             midtoneWheelAmount: s.shAmt * 0.3, highlightWheel: s.high,
             highlightWheelAmount: s.hiAmt * 0.8, skinProtect: 55,
             redTrim: s.temp * 0.15, blueTrim: -s.temp * 0.15, amount: 100,
             v3GrainAmt: s.grain * 0.7, v3GrainSize: 1.15 + s.grain / 45, v3VigAmt: s.vig};
        flV3(s, 0.4, 1.0, d);
    }
    return d;
}

// ---- effect acquisition + parameter writes (existing panel API patterns) ----
function flEffects(layer) {
    var out = [], e = layer.effects;
    if (!e) return out;
    var n = e.length !== undefined ? e.length : (e.numProperties || 0);
    for (var i = 0; i <= n; i++) {
        var x = null;
        try { x = e[i]; } catch (err) { x = null; }
        if (x && out.indexOf(x) < 0) out.push(x);
    }
    return out;
}
function flFindEffect(layer, target) {
    var fx = null;
    try { fx = layer.effect(target.name); } catch (e) { fx = null; }
    if (!fx) { try { fx = layer.effect(target.id); } catch (e) { fx = null; } }
    if (!fx) {
        var all = flEffects(layer);
        for (var i = 0; i < all.length; i++) {
            if (all[i].matchName === target.id || all[i].name === target.name) { fx = all[i]; break; }
        }
    }
    return fx;
}
function flAddEffect(layer, target) {
    var fx = null;
    try { if (layer.addEffect) fx = layer.addEffect(target.id); } catch (e) { fx = null; }
    if (!fx) { try { if (layer.addEffect) fx = layer.addEffect(target.name); } catch (e) { fx = null; } }
    if (!fx) {
        try { if (layer.effects && layer.effects.addProperty) fx = layer.effects.addProperty(target.id); }
        catch (e) { fx = null; }
    }
    if (!fx) throw new Error("Could not add " + target.name + " (" + target.id +
        "). Install that effect first, then apply again.");
    return fx;
}
function flSetParam(fx, id, value) {
    var p = null;
    try { p = fx.property ? fx.property(id) : null; } catch (e) { p = null; }
    if (!p || !p.setValue) return false;
    try { while (p.numKeys && p.numKeys > 0) p.removeKey(p.numKeys); } catch (e) {}
    if (typeof value === "string" && value.charAt(0) === "#") {
        try { p.setValue(flHexRgb(value)); return true; } catch (e) {}
    }
    try { p.setValue(value); return true; } catch (e) {}
    return false;
}
function flApplyInternal() {
    if (FL_CURRENT < 0) throw new Error("Select a look first.");
    var c = flComp();
    var sel = (c.selectedLayers || []).slice();
    if (!sel.length) throw new Error("Select at least one layer first.");
    if (!flBool("flAllSelected")) sel = sel.slice(0, 1);
    var target = FL_TARGETS[flClamp(Math.round(flNum("flTarget", 0)), 0, FL_TARGETS.length - 1)];
    var look = flLook(FL_CURRENT);
    var params = flParams(target.kind, flScaled(look));
    var ids = Object.keys(params);
    var done = 0, setCount = 0, missCount = 0;
    for (var i = 0; i < sel.length; i++) {
        var fx = flBool("flReuse") ? flFindEffect(sel[i], target) : null;
        if (!fx) fx = flAddEffect(sel[i], target);
        for (var j = 0; j < ids.length; j++) {
            if (flSetParam(fx, ids[j], params[ids[j]])) setCount++; else missCount++;
        }
        done++;
    }
    if (flBool("flMarker") && c.addMarker) {
        try { c.addMarker(c.time || 0, "Film LUT Pack: " + look.name); } catch (e) {}
    }
    var recent = [];
    try { recent = storage.get("fl.recent", []) || []; } catch (e) {}
    recent.unshift(look.name);
    recent = recent.slice(0, 5);
    try {
        storage.set("fl.recent", recent);
        ui.setText("flRecent", "Recent: " + recent.join(", "));
    } catch (e) {}
    var msg = look.name + " applied via " + target.name + " to " + done +
        " layer(s); " + setCount + " parameter writes" +
        (missCount ? ", " + missCount + " not found on this effect version" : "") + ".";
    flStatus(msg);
    return msg;
}
function flApply() { return flGuard("Apply", flApplyInternal); }
function flApplyRandom() {
    flRandom();
    return flGuard("Apply Random", flApplyInternal);
}
function flCopyRecipe() {
    if (FL_CURRENT < 0) { flStatus("Select a look first."); return; }
    var p = flLook(FL_CURRENT);
    var target = FL_TARGETS[flClamp(Math.round(flNum("flTarget", 0)), 0, FL_TARGETS.length - 1)];
    var params = flParams(target.kind, flScaled(p));
    var lines = ["Film LUT Pack (generic look, not a manufacturer LUT)",
                 "Look: " + p.name + " [" + p.cat + "]", "Target effect: " + target.name];
    var ids = Object.keys(params);
    for (var i = 0; i < ids.length; i++) lines.push(ids[i] + " = " + params[ids[i]]);
    try {
        clipboard.writeText(lines.join(String.fromCharCode(10)));
        flStatus("Recipe for " + p.name + " copied (" + ids.length + " parameters).");
    } catch (e) { flFail(e); }
}
var FL_SETTING_IDS = ["flCat", "flTarget", "flIntensity", "flExpTrim", "flTempTrim",
    "flSatScale", "flGrainScale", "flHalScale", "flVigScale", "flFadeScale",
    "flGlowScale", "flReuse", "flAllSelected", "flMarker", "flFavOnly"];
function flSaveSettings() {
    var s = {};
    for (var i = 0; i < FL_SETTING_IDS.length; i++) {
        try { s[FL_SETTING_IDS[i]] = ui.get(FL_SETTING_IDS[i]); } catch (e) {}
    }
    try { storage.set("fl.settings", s); flStatus("Settings saved."); } catch (e) { flFail(e); }
}
function flLoadSettings() {
    var s = null;
    try { s = storage.get("fl.settings", null); } catch (e) {}
    if (!s) { flStatus("No saved settings yet."); return; }
    var n = 0;
    for (var i = 0; i < FL_SETTING_IDS.length; i++) {
        if (s[FL_SETTING_IDS[i]] !== undefined) {
            try { ui.set(FL_SETTING_IDS[i], s[FL_SETTING_IDS[i]]); n++; } catch (e) {}
        }
    }
    flRefresh();
    flStatus("Settings loaded (" + n + " controls).");
}
function flReset() {
    try {
        ui.set("flSearch", ""); ui.set("flCat", 0); ui.set("flTarget", 0);
        ui.set("flIntensity", 100); ui.set("flExpTrim", 0); ui.set("flTempTrim", 0);
        ui.set("flSatScale", 100); ui.set("flGrainScale", 100); ui.set("flHalScale", 100);
        ui.set("flVigScale", 100); ui.set("flFadeScale", 100); ui.set("flGlowScale", 100);
        ui.set("flReuse", true); ui.set("flAllSelected", true);
        ui.set("flMarker", false); ui.set("flFavOnly", false);
    } catch (e) {}
    flRefresh();
    flStatus("Panel reset.");
}
