#!/usr/bin/env python3
"""Prototype converter: AUREA plugin folder -> AbsentMotion-style effect JSON.

Modified/new work for the vine-editor prototype (2026-12-27). Reads an
AUREA plugin (plugin.json + pass*.frag GLSL) and emits an AbsentMotion
effect definition (JSON params/presets + SkSL). AbsentMotion's stock
effect JSON has a single "sksl" string and host-provided inputs
(image/blurred/backdrop); our plugins are multi-pass, so the output
keeps a "passes" extension array (target/scale/inputs/sksl per pass)
that a host runtime extension must execute. That gap is intentional
and documented in docs/CONVERSION.md.
"""
import json, re, sys
from pathlib import Path

TYPE_MAP = [  # GLSL -> SkSL, word-boundary replaced in order
    (r"\bvec2\b", "float2"), (r"\bvec3\b", "float3"), (r"\bvec4\b", "float4"),
    (r"\bivec2\b", "int2"), (r"\bivec3\b", "int3"), (r"\bivec4\b", "int4"),
    (r"\bbvec2\b", "bool2"), (r"\bbvec3\b", "bool3"), (r"\bbvec4\b", "bool4"),
    (r"\bmat2\b", "float2x2"), (r"\bmat3\b", "float3x3"), (r"\bmat4\b", "float4x4"),
    (r"\bsampler2D\b", "shader"),
]

PRELUDE = """// Converted from AUREA GLSL by tools/convert.py (prototype).
// Host uniforms follow AbsentMotion conventions: image/size/time plus
// one uniform per parameter. Colours arrive linear premultiplied.
uniform shader image;
uniform float2 size;
uniform float time;
uniform float u_frame;
uniform float u_fps;
uniform float4 u_resolution;
uniform float4 u_region;
uniform float4 u_layer;
const float AUREA_PI = 3.14159265358979;
float aurea_luma(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }
float4 aurea_premultiply(float4 c) { return float4(c.rgb * c.a, c.a); }
float4 aurea_unpremultiply(float4 c) { return float4(c.rgb / max(c.a, 1e-6), c.a); }
float aurea_srgb_to_linear(float c) { c = max(c, 0.0); return c <= 0.04045 ? c / 12.92 : pow((c + 0.055) / 1.055, 2.4); }
float3 aurea_srgb_to_linear(float3 c) { return float3(aurea_srgb_to_linear(c.r), aurea_srgb_to_linear(c.g), aurea_srgb_to_linear(c.b)); }
float aurea_linear_to_srgb(float c) { c = max(c, 0.0); return c <= 0.0031308 ? c * 12.92 : 1.055 * pow(c, 1.0 / 2.4) - 0.055; }
float3 aurea_linear_to_srgb(float3 c) { return float3(aurea_linear_to_srgb(c.r), aurea_linear_to_srgb(c.g), aurea_linear_to_srgb(c.b)); }
float aurea_hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float2 aurea_hash2(float2 p) { return float2(aurea_hash(p), aurea_hash(p + 17.17)); }
float aurea_noise(float2 p) {
    float2 i = floor(p); float2 f = fract(p); float2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(aurea_hash(i), aurea_hash(i + float2(1.0, 0.0)), u.x),
               mix(aurea_hash(i + float2(0.0, 1.0)), aurea_hash(i + float2(1.0, 1.0)), u.x), u.y);
}
float aurea_fbm(float2 p, int oct) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < 8; i++) { if (i >= oct) break; v += a * aurea_noise(p); p *= 2.03; a *= 0.5; }
    return v;
}
float2 aurea_layer_uv(float2 uv) { return uv; }
float2 aurea_uv_from_layer(float2 p) { return p; }
float2 aurea_px_to_uv(float2 px) { return px / max(u_region.zw, float2(1.0)); }
float2 aurea_uv_to_px(float2 uv) { return uv * u_region.zw; }
// 3D/light layer inputs have no host equivalent yet: always invalid,
// so 2D positioning paths run. Host gap, see docs/CONVERSION.md.
bool aurea_layer_valid(float layer) { return false; }
float3 aurea_layer_position(float layer) { return float3(0.0); }
float3 aurea_world_to_comp(float3 p) { return p; }
"""

def convert_shader(src, param_uniforms, pass_inputs, textures):
    """Mechanical GLSL -> SkSL for the constructs our catalog uses."""
    issues = []
    out = src
    # Engine symbols -> host uniforms / helpers.
    out = out.replace("aurea.region", "u_region")
    out = out.replace("aurea.resolution", "u_resolution")
    out = out.replace("aurea.layer", "u_layer")
    out = re.sub(r"aurea\.time\.x", "time", out)
    out = re.sub(r"aurea\.time\.y", "u_frame", out)
    out = re.sub(r"aurea\.time\.z", "u_fps", out)
    out = re.sub(r"aurea\.time\.w", "0.0", out)
    # Source sampler: textureLod(aurea_source, uv, lod) -> image.eval(uv*size)
    # SkSL shader.eval takes pixel coordinates in the shader's local space.
    def split_args(s):
        args, depth, cur = [], 0, ""
        for ch in s:
            if ch == "(":
                depth += 1
            elif ch == ")":
                depth -= 1
            if ch == "," and depth == 0:
                args.append(cur); cur = ""
            else:
                cur += ch
        args.append(cur)
        return [a.strip() for a in args]

    def replace_calls(text, fname, fn):
        out, i = "", 0
        while True:
            j = text.find(fname + "(", i)
            if j < 0:
                return out + text[i:]
            out += text[i:j]
            depth, k = 0, j + len(fname)
            while k < len(text):
                if text[k] == "(":
                    depth += 1
                elif text[k] == ")":
                    depth -= 1
                    if depth == 0:
                        break
                k += 1
            args = split_args(text[j + len(fname) + 1:k])
            out += fn(args)
            i = k + 1

    def sample_fn(args):
        sampler, uv = args[0], args[1]
        name = "image" if sampler == "aurea_source" else sampler
        return f"{name}.eval(({uv}) * size)"
    out = replace_calls(out, "textureLod", sample_fn)
    out = replace_calls(out, "texture", sample_fn)
    if "textureLod" in out or re.search(r"\btexture\(", out):
        issues.append("unconverted texture sampling remains (nested uv expression)")
    for pat, rep in TYPE_MAP:
        out = re.sub(pat, rep, out)
    # Reserved / differing names.
    out = re.sub(r"\bfract\(", "fract(", out)  # SkSL has fract
    decls = []
    for name in pass_inputs:
        decls.append(f"uniform shader {name};")
    for name in textures:
        decls.append(f"uniform shader {name};")
    decls.extend(param_uniforms)
    header = PRELUDE + "\n".join(decls) + "\n"
    entry = "\nhalf4 main(float2 xy) { return half4(aurea_main(xy / size)); }\n"
    return header + out + entry, issues

def param_uniform(p):
    t, pid = p["type"], p["id"]
    if t in ("float", "int", "angle", "bool", "enum"):
        return f"uniform float {pid};"
    if t == "point":
        return f"uniform float2 {pid};"
    if t == "color":
        return f"layout(color) uniform half4 {pid};"
    if t == "layerImage":
        return f"uniform shader {pid};\nuniform bool {pid}_connected;"
    if t == "layer":
        return f"uniform float {pid};"
    return None

def convert_param(p):
    t = p["type"]
    if t in ("layerImage", "layer"):
        return None
    base = {"id": p["id"], "label": p.get("label", p["id"])}
    if t in ("float", "int", "angle"):
        base.update(type="float", default=p.get("default", 0),
                    min=p.get("min", 0), max=p.get("max", 1),
                    step=p.get("step", 0.01 if t == "float" else 1))
        if t == "angle":
            base["unit"] = "deg"
    elif t == "bool":
        base.update(type="switch", default=bool(p.get("default", False)))
    elif t == "enum":
        base.update(type="choice", default=p.get("default", 0),
                    options=p.get("options", []))
    elif t == "color":
        base.update(type="color", default=p.get("default", "#ffffff"))
    elif t == "point":
        base.update(type="point", default=p.get("default", [0.5, 0.5]),
                    min=0, max=1, step=0.01)
    else:
        return None
    vi = p.get("visible_if")
    if isinstance(vi, dict) and "param" in vi:
        eq = vi.get("equals")
        base["when"] = {vi["param"]: [1 if eq is True else 0 if eq is False else eq]}
    return base

def convert(folder):
    folder = Path(folder)
    m = json.loads((folder / "plugin.json").read_text())
    name = m["name"]["en"] if isinstance(m["name"], dict) else m["name"]
    desc = m.get("description", {})
    desc = desc.get("en", "") if isinstance(desc, dict) else desc
    params, uniforms, layer_inputs = [], [], []
    for p in m["params"]:
        if p["type"] in ("layerImage", "layer"):
            layer_inputs.append({"id": p["id"], "label": p.get("label", p["id"]),
                                 "kind": p["type"]})
            u = param_uniform(p)
            if u:
                uniforms.append(u)
            continue
        cp = convert_param(p)
        if cp:
            params.append(cp)
        u = param_uniform(p)
        if u:
            uniforms.append(u)
    textures = list(m.get("textures", {}).keys())
    passes, all_issues = [], []
    for ps in m["passes"]:
        src = (folder / ps["shader"]).read_text()
        inputs = list(ps.get("inputs", {}).keys())
        sksl, issues = convert_shader(src, uniforms, inputs, textures)
        all_issues.extend(f"{ps['shader']}: {i}" for i in issues)
        passes.append({"target": ps.get("target"), "scale": ps.get("scale", 1.0),
                       "inputs": inputs, "sksl": sksl})
    presets = [{"id": pr["id"], "name": pr.get("name", pr["id"]),
                "values": pr.get("set", {})} for pr in m.get("presets", [])]
    effect = {
        "id": m["id"], "name": name, "category": m.get("category", ""),
        "description": desc, "params": params, "presets": presets,
        "passes": passes,
        "x-compat": {"sourceKind": m.get("kind"), "margin": m.get("margin"),
                     "layerInputs": layer_inputs, "textures": m.get("textures", {}),
                     "issues": all_issues},
    }
    return effect

if __name__ == "__main__":
    outdir = Path(sys.argv[1]); outdir.mkdir(parents=True, exist_ok=True)
    for folder in sys.argv[2:]:
        eff = convert(folder)
        slug = eff["id"].split(".")[-1]
        (outdir / f"{slug}.json").write_text(json.dumps(eff, ensure_ascii=False, indent=1))
        print(slug, "params", len(eff["params"]), "presets", len(eff["presets"]),
              "passes", len(eff["passes"]), "issues", eff["x-compat"]["issues"])
