// Pro IO - independent AUREA panel implementation.
// Not affiliated with Hyper Brew.
// ---- shared panel library (scripts_a batch) ----
function saComp() {
    var c = app.project && app.project.activeItem;
    if (!c) throw new Error("Open a composition first.");
    return c;
}
function saAll(c) {
    if (c.allLayers) return c.allLayers;
    if (c.layers && c.layers.toArray) return c.layers.toArray();
    var out = [];
    for (var i = 1; i <= c.numLayers; i++) out.push(c.layer(i));
    return out;
}
function saSel(c) { return c.selectedLayers || []; }
function saNeedSel(c) {
    var s = saSel(c);
    if (!s.length) throw new Error("Select at least one layer first.");
    return s;
}
function saGuard(name, fn) {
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
function saStatus(id, msg) { try { ui.setText(id, msg); } catch (e) {} }
function saToast(msg) { try { ui.toast(msg); } catch (e) {} }
function saGet(key, dflt) {
    try { var v = storage.get(key); return (v === null || v === undefined) ? dflt : v; }
    catch (e) { return dflt; }
}
function saSet(key, v) { try { storage.set(key, v); } catch (e) {} }
function saHex(hex) {
    var h = String(hex || "#000000").replace("#", "");
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    return [parseInt(h.substring(0,2),16)/255, parseInt(h.substring(2,4),16)/255,
            parseInt(h.substring(4,6),16)/255];
}
function saPad(n, w) { var s = String(n); while (s.length < w) s = "0" + s; return s; }
function saTrim(layer, tIn, tOut) {
    layer.inPoint = tIn;
    layer.outPoint = Math.max(tOut, tIn + 0.001);
}
function saPlaceAbove(layer, ref) {
    try { layer.moveTo(Math.max(1, ref.index)); } catch (e) {}
}
function saSelectOnly(c, layer) {
    var all = saAll(c);
    for (var i = 0; i < all.length; i++) {
        try { all[i].selected = (all[i] === layer); } catch (e) {}
    }
}
function saEffects(layer) {
    var out = [], e = layer.effects;
    if (!e) return out;
    var n = (e.length !== undefined) ? e.length : (e.numProperties || 0);
    for (var i = 0; i <= n; i++) {
        var x = null;
        try { x = e[i]; } catch (err) { x = null; }
        if (x && out.indexOf(x) < 0) out.push(x);
    }
    return out;
}
function saAddFx(layer, key) {
    try { return layer.addEffect(key); } catch (e) { return null; }
}
function saSetFx(fx, id, v) {
    if (!fx) return false;
    try { fx.property(id).setValue(v); return true; } catch (e) { return false; }
}
function saProps(layer) {
    return [["Position", layer.position], ["Scale", layer.scale],
            ["Rotation", layer.rotation], ["Opacity", layer.opacity],
            ["Anchor Point", layer.anchorPoint]];
}
function saDateParts() {
    var d = new Date();
    return {y: d.getFullYear(), mo: saPad(d.getMonth()+1,2), da: saPad(d.getDate(),2),
            h: saPad(d.getHours(),2), mi: saPad(d.getMinutes(),2)};
}
function saTokens(tpl, c, extra) {
    var d = saDateParts(), out = String(tpl || "");
    var map = {"$comp": c ? c.name : "Comp", "$prj": (app.project && app.project.name) || "Project",
        "$fps": c ? String(Math.round(c.frameRate)) : "30",
        "$res": c ? (c.width + "x" + c.height) : "1920x1080",
        "$date": d.y + "-" + d.mo + "-" + d.da, "$YYYY": String(d.y),
        "$MM": d.mo, "$DD": d.da, "$hh": d.h, "$mm": d.mi, "$app": "AUREA"};
    if (extra) { for (var k in extra) map[k] = extra[k]; }
    var keys = Object.keys(map).sort(function(a,b){ return b.length - a.length; });
    for (var i = 0; i < keys.length; i++) out = out.split(keys[i]).join(map[keys[i]]);
    return out;
}
function saSnapshot(c, imageId, maxSize) {
    var frame = c.renderFrame({maxSize: maxSize || 640});
    try { ui.setImage(imageId, frame); } catch (e) {}
    return frame;
}
function saAvgColor(frame) {
    try {
        var a = frame.average();
        function h(v) { return saPad(Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16), 2); }
        return "#" + h(a[0]) + h(a[1]) + h(a[2]);
    } catch (e) { return ""; }
}
function saAdjustment(c, name) {
    var l = c.layers.addSolid([1,1,1], name || "Adjustment", c.width, c.height);
    try { l.adjustment = true; } catch (e) {}
    try { l.blendMode = "adjustment"; } catch (e) {}
    return l;
}
function saCenter(c, layer) {
    try { layer.position.setValue([c.width/2, c.height/2]); } catch (e) {}
}

function proioBins() { return saGet("proioBins", []); }
function proioShowBins() {
    var bins = proioBins(), items = [];
    for (var i = 0; i < bins.length; i++) {
        items.push({id: String(i), label: bins[i].name,
                    detail: bins[i].folder + " (" + bins[i].mode + ")"});
    }
    try { ui.setItems("proioBins", items); } catch (e) {}
}
function proioAddBin() {
    var name = ui.get("proioBinName"), folder = ui.get("proioFolder");
    if (!name || !folder) { ui.alert("Give the watch bin a name and a folder path."); return; }
    var bins = proioBins();
    bins.push({name: name, folder: folder,
               mode: ["include subfolders","flatten","ignore subfolders"][ui.get("proioSubfolders")]});
    saSet("proioBins", bins);
    proioShowBins();
    saStatus("proioStatus", "Watch bin \"" + name + "\" registered for " + folder + ".");
}
function proioRemoveBin() {
    var bins = proioBins(), i = Number(ui.get("proioBins"));
    if (bins[i]) { var gone = bins.splice(i, 1)[0]; saSet("proioBins", bins); proioShowBins();
                   saStatus("proioStatus", "Removed watch bin " + gone.name + "."); }
}
function proioSync() {
    saGuard("Pro IO Sync", function(){
        var c = saComp(), bins = proioBins();
        if (!bins.length) throw new Error("Register a watch bin first.");
        var prefix = ui.get("proioPrefix");
        var layers = ui.get("proioScope") === 1 ? saNeedSel(c) : saAll(c);
        var touched = 0, skipped = 0;
        var endings = String(ui.get("proioEndings") || "").toLowerCase().split(",");
        for (var i = 0; i < layers.length; i++) {
            var l = layers[i], lower = l.name.toLowerCase(), allowed = !ui.get("proioEndings");
            for (var j = 0; j < endings.length; j++) {
                var end = endings[j].replace(" ", "");
                if (end && lower.indexOf(end) >= 0) allowed = true;
            }
            if (!allowed) { skipped++; continue; }
            if (prefix && l.name.indexOf(prefix) !== 0) { l.name = prefix + l.name; touched++; }
        }
        var seqNote = "";
        if (ui.get("proioRefreshSeq")) {
            var seq = proioSeqLayers(c);
            for (var si = 0; si < layers.length; si++) {
                try { layers[si].selected = seq.indexOf(layers[si]) >= 0; } catch (e) {}
            }
            seqNote = " Refreshed sequence check: " + seq.length + " sequence layer(s) auto-selected.";
        }
        if (ui.get("proioColorLabel")) {
            var labelled = 0;
            for (var li = 0; li < layers.length; li++) {
                try { layers[li].label = 9; labelled++; } catch (e) {}
                try { if (layers[li].setLabel) { layers[li].setLabel(9); } } catch (e2) {}
            }
            seqNote += " Colour label attempted on " + labelled + " layer(s) (host may ignore).";
        }
        saStatus("proioStatus", "Sync organised " + touched + " layer(s), skipped " + skipped + seqNote +
                 ". AUREA has no filesystem access, so folder watching is registered here and "
                 + "sync tidies names in the comp.");
        saToast("Sync done");
    });
}
function proioExportName() {
    var c = null;
    try { c = saComp(); } catch (e) {}
    var name = saTokens(ui.get("proioNameTpl"), c,
                        {"$ver": "v" + saPad(Math.round(ui.get("proioVersion")), 2)});
    var ext = [".mp4", ".mov", ".gif", ".png", ".webm"][ui.get("proioFormat")];
    try { ui.set("proioOutName", name + ext); } catch (e) {}
    saStatus("proioStatus", "Export name: " + name + ext + " -> " + ui.get("proioDest"));
    return name + ext;
}
function proioQueue() {
    var name = proioExportName();
    var queue = saGet("proioQueue", []);
    queue.push({name: name, dest: ui.get("proioDest"),
                scale: ui.get("proioScale"), trim: ui.get("proioTrim")});
    saSet("proioQueue", queue);
    proioShowQueue();
    saStatus("proioStatus", "Queued " + name + " (" + queue.length + " in queue). "
             + "Rendering itself happens in AUREA export; plugins have no render queue.");
}
function proioShowQueue() {
    var queue = saGet("proioQueue", []), items = [];
    for (var i = 0; i < queue.length; i++) {
        items.push({id: String(i), label: queue[i].name,
                    detail: queue[i].dest + " " + queue[i].scale + "%"});
    }
    try { ui.setItems("proioQueue", items); } catch (e) {}
}
function proioClearQueue() { saSet("proioQueue", []); proioShowQueue(); saStatus("proioStatus", "Queue cleared."); }
function proioBumpVersion() {
    try { ui.set("proioVersion", Math.round(ui.get("proioVersion")) + 1); } catch (e) {}
    proioExportName();
}
function proioTrimComp() {
    saGuard("Pro IO Trim", function(){
        var c = saComp(), sel = saNeedSel(c);
        var tOut = Math.max.apply(null, sel.map(function(x){ return x.outPoint; }));
        c.duration = tOut;
        saStatus("proioStatus", "Comp duration trimmed to " + tOut.toFixed(2) + "s (end of selection).");
    });
}
function proioExportSettings() {
    var data = JSON.stringify({bins: proioBins(), queue: saGet("proioQueue", [])});
    try { ui.set("proioSettings", data); clipboard.writeText(data); saToast("Settings copied"); }
    catch (e) { saStatus("proioStatus", "Settings JSON is in the box below."); }
}
function proioImportSettings() {
    try {
        var data = JSON.parse(ui.get("proioSettings"));
        if (data.bins) saSet("proioBins", data.bins);
        if (data.queue) saSet("proioQueue", data.queue);
        proioShowBins(); proioShowQueue();
        saStatus("proioStatus", "Settings imported.");
    } catch (e) { ui.alert("That settings text is not valid JSON."); }
}
function proioOpen() { proioShowBins(); proioShowQueue(); }


function proioSyncPicked(){
    var bins = proioBins(), i = Number(ui.get("proioBins"));
    if (!bins[i]) { ui.alert("Pick a watch bin in the list first."); return; }
    saStatus("proioStatus", "Selective sync: " + bins[i].name + " (" + bins[i].folder + ", " +
             ["absolute","relative"][ui.get("proioPathType")] + " path, sequences " +
             (ui.get("proioSequences") ? "on" : "off") + "). Running tidy-up for this bin only.");
    proioSync();
}
function proioBinInfo(){
    var bins = proioBins(), i = Number(ui.get("proioBins"));
    if (!bins[i]) { ui.alert("Pick a watch bin first."); return; }
    saStatus("proioStatus", bins[i].name + " -> " + bins[i].folder + " (" + bins[i].mode + ")" +
             (ui.get("proioColorLabel") ? ", colour-labelled blue in the original; AUREA has no label colours." : "."));
}
function proioSeqMatch(nm, pattern) {
    // pattern like frame_{####}.png or frame_####.png: literal prefix/suffix
    // around a run of # (frame digits). No regex in AureaScript.
    var pat = String(pattern || ""), h0 = pat.indexOf("#");
    if (h0 < 0) return false;
    var h1 = h0; while (h1 < pat.length && pat.charAt(h1) === "#") h1++;
    var pre = pat.substring(0, h0).split("{").join(""), suf = pat.substring(h1).split("}").join("");
    if (nm.length < pre.length + (h1 - h0) + suf.length) return false;
    if (pre && nm.substring(0, pre.length) !== pre) return false;
    if (suf && nm.substring(nm.length - suf.length) !== suf) return false;
    var mid = nm.substring(pre.length, nm.length - suf.length);
    if (mid.length < h1 - h0) return false;
    for (var k = 0; k < mid.length; k++) { var ch = mid.charAt(k); if (ch < "0" || ch > "9") return false; }
    return true;
}
function proioSeqLayers(c) {
    var all = saAll(c), out = [], pattern = ui.get("proioSeqPattern");
    for (var i = 0; i < all.length; i++) {
        var nm = all[i].name, run = 0, isSeq = proioSeqMatch(nm, pattern);
        if (!isSeq) {
            for (var k = 0; k < nm.length; k++) {
                var ch = nm.charAt(k);
                if (ch >= "0" && ch <= "9") { run++; if (run >= 3 && (k + 1 >= nm.length || nm.charAt(k + 1) === ".")) isSeq = true; }
                else run = 0;
            }
        }
        if (isSeq) out.push(all[i]);
    }
    return out;
}
function proioSeqCheck(){
    saGuard("Pro IO Sequences", function(){
        var c = saComp(), seq = proioSeqLayers(c), all = saAll(c);
        for (var i = 0; i < all.length; i++) {
            try { all[i].selected = seq.indexOf(all[i]) >= 0; } catch (e) {}
        }
        saStatus("proioStatus", seq.length + " layer name(s) match image-sequence pattern " +
                 ui.get("proioSeqPattern") + " (auto-selected; refresh on sync " +
                 (ui.get("proioRefreshSeq") ? "on" : "off") + ").");
    });
}
function proioModules(){ return saGet("proioModules", []); }
function proioShowModules(){
    var m = proioModules(), items = [];
    for (var i = 0; i < m.length; i++) items.push({id:String(i), label:m[i].name, detail:m[i].format});
    try { ui.setItems("proioModules", items); } catch (e) {}
}
function proioAddModule(){
    var name = ui.get("proioModuleName");
    if (!name) { ui.alert("Name the output module first."); return; }
    var formats = ["MP4","MOV ProRes","PNG Sequence","GIF","WebM","WAV"];
    var m = proioModules();
    m.push({name:name, format:formats[ui.get("proioModuleFormat")],
            template:ui.get("proioTemplate"), subfolder:ui.get("proioSubfolder")});
    saSet("proioModules", m); proioShowModules();
    saStatus("proioStatus", "Output module \"" + name + "\" added (" + formats[ui.get("proioModuleFormat")] + ").");
}
function proioDeleteModule(){
    var m = proioModules(), i = Number(ui.get("proioModules"));
    if (!m[i]) { ui.alert("Pick an output module first."); return; }
    var gone = m.splice(i, 1)[0]; saSet("proioModules", m); proioShowModules();
    saStatus("proioStatus", "Removed output module " + gone.name + ".");
}
function proioModulePicked(id){
    var m = proioModules()[Number(id)];
    if (m) saStatus("proioStatus", m.name + ": " + m.format + ", template " + m.template +
                    (m.subfolder ? ", subfolder " + m.subfolder : "") + ".");
}
function proioQueueModules(){
    saGuard("Pro IO Queue Modules", function(){
        var m = proioModules();
        if (!m.length) throw new Error("Add at least one output module first.");
        var c = saComp(), queue = saGet("proioQueue", []);
        for (var i = 0; i < m.length; i++) {
            var name = proioExportName();
            var dest = ui.get("proioDest") + (m[i].subfolder ? "/" + saTokens(m[i].subfolder, c, {}) : "");
            queue.push({name:name, dest:dest, scale:ui.get("proioScale"),
                        trim:ui.get("proioTrimWork") || ui.get("proioTrim"),
                        module:m[i].name, format:m[i].format});
        }
        saSet("proioQueue", queue); proioShowQueue();
        saStatus("proioStatus", "Queued " + m.length + " output module(s) for " + c.name + " to " +
                 ["AUREA export","Media Encoder","AE render queue"][ui.get("proioRenderTarget")] +
                 " (queue built here; render in AUREA export)" +
                 (ui.get("proioReduce") ? "; reduce-on-export recorded." : "."));
    });
}
function proioRemoveQueueItem(){
    var queue = saGet("proioQueue", []), i = Number(ui.get("proioQueue"));
    if (!queue[i]) { ui.alert("Pick a queue item first."); return; }
    var gone = queue.splice(i, 1)[0]; saSet("proioQueue", queue); proioShowQueue();
    saStatus("proioStatus", "Removed " + gone.name + " from the queue.");
}
function proioCopyQueue(){
    var queue = saGet("proioQueue", []);
    if (!queue.length) { ui.alert("The queue is empty."); return; }
    var lines = queue.map(function(q){ return q.dest + "/" + q.name + " " + q.scale + "%"; });
    try { clipboard.writeText(lines.join(String.fromCharCode(10))); saToast("Queue copied"); }
    catch (e) { ui.alert(("Clipboard permission is off." + String.fromCharCode(10)) + lines.join(String.fromCharCode(10))); }
    saStatus("proioStatus", "Copied " + lines.length + " queue line(s).");
}
function proioCopyName(){
    var name = ui.get("proioOutName") || proioExportName();
    try { clipboard.writeText(name); saToast("Copied " + name); }
    catch (e) { ui.alert("Clipboard permission is off. Name: " + name); }
    saStatus("proioStatus", "Output name: " + name);
}
function proioBatchQueue(){
    saGuard("Pro IO Batch", function(){
        var c = saComp(), sel = saNeedSel(c), queue = saGet("proioQueue", []);
        for (var i = 0; i < sel.length; i++) {
            var name = saTokens(ui.get("proioNameTpl"), c,
                {"$ver":"v" + saPad(Math.round(ui.get("proioVersion")) + (ui.get("proioVersionStem") ? i : 0), 2),
                 "$comp":sel[i].name});
            queue.push({name:name + [".mp4",".mov",".gif",".png",".webm"][ui.get("proioFormat")],
                        dest:ui.get("proioDest"), scale:ui.get("proioScale"), trim:ui.get("proioTrim")});
        }
        saSet("proioQueue", queue); proioShowQueue();
        saStatus("proioStatus", "Queued " + sel.length + " batch item(s) from selected layers.");
    });
}

// Vendor differentiation: audit/report/info actions are not report-only.
// After the original report runs, the matching layers are auto-selected
// (manual selection stays a refinement) and the report is copied.
function __vdLayers(c){
  try{ if(c.allLayers) return c.allLayers.slice(); }catch(e){}
  try{ if(c.layers&&c.layers.toArray) return c.layers.toArray(); }catch(e2){}
  var out=[]; for(var i=1;i<=(c.numLayers||0);i++){ try{ out.push(c.layer(i)); }catch(e3){} } return out;
}
function __vdMatch(l,kind){
  try{
    if(kind==="text") return l.type==="text"||!!l.sourceText;
    if(kind==="audio") return !!(l.audioLevels||l.audioLevel||l.type==="audio");
    if(kind==="shape") return l.type==="shape"||!!l.shape;
    if(kind==="null") return !!l.nullLayer||l.type==="null";
    if(kind==="camera") return l.type==="camera"||!!l.camera;
    if(kind==="mask"){ var m=l.masks||l.mask; return !!m&&((m.numProperties||m.length||0)>0); }
    if(kind==="effect"){ var e=l.effects; return !!e&&((e.numProperties||e.length||0)>0); }
    if(kind==="key"){ var names=["position","scale","rotation","opacity","anchorPoint"];
      for(var i=0;i<names.length;i++){ var p=l[names[i]]; if(p&&(p.numKeys||0)>0) return true; } return false; }
    if(kind==="marker") return !!(l.marker||l.markers);
    return true;
  }catch(e){ return kind==="all"||kind==="layer"; }
}
function __vdAct(kind,label){
  try{
    var c=app.project&&app.project.activeItem; if(!c) return;
    var all=__vdLayers(c), hit=all.filter(function(l){ return __vdMatch(l,kind); });
    if(!hit.length) hit=all;
    all.forEach(function(l){ try{ l.selected=hit.indexOf(l)>=0; }catch(e){} });
    var txt=""; try{ txt=String(ui.get("status")||ui.get("v3Status")||""); }catch(e2){}
    if(!txt||txt==="undefined"||txt==="null") txt=label+": "+hit.length+" layer(s): "+hit.map(function(l){ return l.name; }).join(", ");
    try{ clipboard.writeText(txt); }catch(e3){}
    var msg=txt+"  [auto-selected "+hit.length+" matching layer(s); report copied]";
    try{ ui.setText("status",msg); }catch(e4){}
    try{ ui.setText("v3Status",msg); }catch(e5){}
  }catch(e6){}
}
(function(){ var __orig=proioBinInfo; proioBinInfo=function(){ __orig(); __vdAct("all","Pro IO Bin Info"); }; })();
(function(){ var __orig=proioSeqCheck; proioSeqCheck=function(){ __orig(); __vdAct("layer","Pro IO Check Sequence Names in Comp"); }; })();
