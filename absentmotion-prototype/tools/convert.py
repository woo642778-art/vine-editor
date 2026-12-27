#!/usr/bin/env python3
"""Full-catalog converter: AUREA plugin folders -> AbsentMotion-style JSON.

Modified/new work for the vine-editor prototype (2026-12-27), milestone 2.
Reads AUREA plugins (plugin.json + pass*.frag GLSL) and emits AbsentMotion
effect definitions (JSON params/presets + SkSL). AbsentMotion's stock
effect JSON has a single "sksl" string and host-provided inputs
(image/blurred/backdrop); our plugins are multi-pass, so the output
keeps a "passes" extension array (target/scale/inputs/sksl per pass)
that a host runtime extension must execute. That gap is intentional
and documented in docs/CONVERSION.md.

Usage:
  convert.py OUTDIR FOLDER [FOLDER...]     convert named plugin folders
  convert.py --catalog OUTDIR [--root DIR] convert the whole catalog,
                                           write index.json + failures

panel/audio kinds are classified, not converted (no shader to convert;
they need a panel API adapter / audio DSP graph, see DESIGN.md).
"""
import argparse, ast, json, re, sys
from pathlib import Path

# ---------------------------------------------------------------- types
TYPE_MAP = [  # GLSL -> SkSL, word-boundary replaced in order
    (r"\bvec2\b", "float2"), (r"\bvec3\b", "float3"), (r"\bvec4\b", "float4"),
    (r"\bivec2\b", "int2"), (r"\bivec3\b", "int3"), (r"\bivec4\b", "int4"),
    (r"\bbvec2\b", "bool2"), (r"\bbvec3\b", "bool3"), (r"\bbvec4\b", "bool4"),
    (r"\buvec2\b", "int2"), (r"\buvec3\b", "int3"), (r"\buvec4\b", "int4"),
    (r"\bdvec2\b", "float2"), (r"\bdvec3\b", "float3"), (r"\bdvec4\b", "float4"),
    (r"\bmat2\b", "float2x2"), (r"\bmat3\b", "float3x3"), (r"\bmat4\b", "float4x4"),
    (r"\bmat2x2\b", "float2x2"), (r"\bmat3x3\b", "float3x3"),
    (r"\bmat4x4\b", "float4x4"), (r"\bmat2x3\b", "float2x3"),
    (r"\bmat3x2\b", "float3x2"), (r"\bmat2x4\b", "float2x4"),
    (r"\bmat4x2\b", "float4x2"), (r"\bmat3x4\b", "float3x4"),
    (r"\bmat4x3\b", "float4x3"),
    (r"\bsampler2D\b", "shader"),
    (r"\buint\b", "int"), (r"\bdouble\b", "float"),
]

# Identifiers that cannot be SkSL uniform names (SkSL reserved words,
# host uniforms, prelude symbols). The param id is preserved in JSON;
# only the uniform name changes (recorded as "uniformName").
RESERVED = {
    "image", "size", "time", "main", "output", "input", "filter", "sample",
    "distance", "smooth", "texture", "color", "half", "float", "int",
    "bool", "void", "struct", "uniform", "const", "in", "out", "inout",
    "layout", "precision", "true", "false", "switch", "case", "default",
    "discard", "return", "if", "else", "for", "while", "do", "break",
    "continue", "matrix", "vector", "array", "buffer", "shared",
    "u_frame", "u_fps", "u_resolution", "u_region", "u_layer",
    "u_fragcoord", "aurea_source", "aurea_history",
    "float2", "float3", "float4", "int2", "int3", "int4", "bool2",
    "bool3", "bool4", "half2", "half3", "half4", "float2x2", "float3x3",
    "float4x4", "shader", "colorFilter", "blendMode", "vec2", "vec3",
    "vec4", "ivec2", "ivec3", "ivec4", "mat2", "mat3", "mat4",
}

PRELUDE = """// Converted from AUREA GLSL by tools/convert.py.
// Host uniforms follow AbsentMotion conventions: image/size/time plus
// one uniform per parameter. Colours arrive linear premultiplied.
// Semantics mirror the documented AUREA header (tools/render_qa.py).
uniform shader image;
uniform float2 size;
uniform float time;
uniform float u_frame;
uniform float u_fps;
uniform float4 u_resolution;
uniform float4 u_region;
uniform float4 u_layer;
float4 u_fragcoord;
const float AUREA_PI = 3.14159265358979;
float aurea_luma(float3 c) { return dot(c, float3(0.2126, 0.7152, 0.0722)); }
float4 aurea_premultiply(float4 c) { return float4(c.rgb * c.a, c.a); }
float4 aurea_unpremultiply(float4 c) { return float4(c.rgb / max(c.a, 1e-5), c.a); }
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
float2 aurea_px_to_uv(float2 p) { return p / max(u_region.zw, float2(1.0)); }
float2 aurea_uv_to_px(float2 p) { return p * u_region.zw; }
float2 aurea_layer_uv(float2 p) { return (p * u_region.zw + u_region.xy) / max(u_layer.xy, float2(1.0)); }
float2 aurea_uv_from_layer(float2 p) { return (p * u_layer.xy - u_region.xy) / max(u_region.zw, float2(1.0)); }
float aurea_tanh(float x) { float e = exp(-2.0 * abs(x)); float t = (1.0 - e) / (1.0 + e); return x < 0.0 ? -t : t; }
float2 aurea_tanh(float2 x) { return float2(aurea_tanh(x.x), aurea_tanh(x.y)); }
float3 aurea_tanh(float3 x) { return float3(aurea_tanh(x.x), aurea_tanh(x.y), aurea_tanh(x.z)); }
float4 aurea_tanh(float4 x) { return float4(aurea_tanh(x.x), aurea_tanh(x.y), aurea_tanh(x.z), aurea_tanh(x.w)); }
float aurea_round(float x) { return floor(x + 0.5); }
float2 aurea_round(float2 x) { return floor(x + 0.5); }
float3 aurea_round(float3 x) { return floor(x + 0.5); }
float4 aurea_round(float4 x) { return floor(x + 0.5); }
float2x2 aurea_transpose(float2x2 m) { return float2x2(m[0][0], m[1][0], m[0][1], m[1][1]); }
float3x3 aurea_transpose(float3x3 m) { return float3x3(m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]); }
float4x4 aurea_transpose(float4x4 m) { return float4x4(m[0][0], m[1][0], m[2][0], m[3][0], m[0][1], m[1][1], m[2][1], m[3][1], m[0][2], m[1][2], m[2][2], m[3][2], m[0][3], m[1][3], m[2][3], m[3][3]); }
// SkSL has no integer bit operators; arithmetic equivalents on the
// two's-complement bit pattern (hash/packing code depends on these).
int aurea_bit_lo(int a) { int hi = a / 65536; if (a < 0 && a - hi * 65536 != 0) { hi -= 1; } return a - hi * 65536; }
int aurea_bit_hi(int a) { int hi = a / 65536; if (a < 0 && a - hi * 65536 != 0) { hi -= 1; } return hi < 0 ? hi + 65536 : hi; }
int aurea_bit_join(int hi, int lo) { return hi >= 32768 ? (hi - 65536) * 65536 + lo : hi * 65536 + lo; }
int aurea_bit_op16(int a, int b, int op) {
    int r = 0; int bit = 1;
    for (int i = 0; i < 16; i++) {
        int ba = (a / bit) - (a / (bit * 2)) * 2;
        int bb = (b / bit) - (b / (bit * 2)) * 2;
        int br = op == 0 ? ba * bb : (op == 1 ? (ba > bb ? ba : bb) : (ba + bb - ba * bb * 2));
        r += br * bit; bit *= 2;
    }
    return r;
}
int aurea_bit_and(int a, int b) { return aurea_bit_join(aurea_bit_op16(aurea_bit_hi(a), aurea_bit_hi(b), 0), aurea_bit_op16(aurea_bit_lo(a), aurea_bit_lo(b), 0)); }
int aurea_bit_or(int a, int b) { return aurea_bit_join(aurea_bit_op16(aurea_bit_hi(a), aurea_bit_hi(b), 1), aurea_bit_op16(aurea_bit_lo(a), aurea_bit_lo(b), 1)); }
int aurea_bit_xor(int a, int b) { return aurea_bit_join(aurea_bit_op16(aurea_bit_hi(a), aurea_bit_hi(b), 2), aurea_bit_op16(aurea_bit_lo(a), aurea_bit_lo(b), 2)); }
int aurea_bit_not(int a) { return -a - 1; }
int aurea_shl(int a, int n) { int r = a; for (int i = 0; i < 31; i++) { if (i >= n) { break; } r *= 2; } return r; }
int aurea_imax(int a, int b) { return a > b ? a : b; }
int aurea_imin(int a, int b) { return a < b ? a : b; }
int aurea_iclamp(int a, int lo, int hi) { return a < lo ? lo : (a > hi ? hi : a); }
int aurea_iabs(int a) { return a < 0 ? -a : a; }
int aurea_isign(int a) { return a > 0 ? 1 : (a < 0 ? -1 : 0); }
int aurea_imod(int a, int b) { return a - (a / b) * b; }
int2 aurea_iclamp2(int2 a, int2 lo, int2 hi) { return int2(aurea_iclamp(a.x, lo.x, hi.x), aurea_iclamp(a.y, lo.y, hi.y)); }
int3 aurea_iclamp3(int3 a, int3 lo, int3 hi) { return int3(aurea_iclamp(a.x, lo.x, hi.x), aurea_iclamp(a.y, lo.y, hi.y), aurea_iclamp(a.z, lo.z, hi.z)); }
int4 aurea_iclamp4(int4 a, int4 lo, int4 hi) { return int4(aurea_iclamp(a.x, lo.x, hi.x), aurea_iclamp(a.y, lo.y, hi.y), aurea_iclamp(a.z, lo.z, hi.z), aurea_iclamp(a.w, lo.w, hi.w)); }
int2 aurea_imax2(int2 a, int2 b) { return int2(aurea_imax(a.x, b.x), aurea_imax(a.y, b.y)); }
int2 aurea_imin2(int2 a, int2 b) { return int2(aurea_imin(a.x, b.x), aurea_imin(a.y, b.y)); }
int3 aurea_imax3(int3 a, int3 b) { return int3(aurea_imax(a.x, b.x), aurea_imax(a.y, b.y), aurea_imax(a.z, b.z)); }
int3 aurea_imin3(int3 a, int3 b) { return int3(aurea_imin(a.x, b.x), aurea_imin(a.y, b.y), aurea_imin(a.z, b.z)); }
int4 aurea_imax4(int4 a, int4 b) { return int4(aurea_imax(a.x, b.x), aurea_imax(a.y, b.y), aurea_imax(a.z, b.z), aurea_imax(a.w, b.w)); }
int4 aurea_imin4(int4 a, int4 b) { return int4(aurea_imin(a.x, b.x), aurea_imin(a.y, b.y), aurea_imin(a.z, b.z), aurea_imin(a.w, b.w)); }
int aurea_shr(int a, int n) {
    // Logical shift (uint semantics; hash code is the main user).
    int hi = aurea_bit_hi(a); int lo = aurea_bit_lo(a);
    for (int i = 0; i < 31; i++) {
        if (i >= n) { break; }
        lo = lo / 2 + (hi - (hi / 2) * 2) * 32768; hi = hi / 2;
    }
    return aurea_bit_join(hi, lo);
}
int2 aurea_bit_and(int2 a, int2 b) { return int2(aurea_bit_and(a.x, b.x), aurea_bit_and(a.y, b.y)); }
int3 aurea_bit_and(int3 a, int3 b) { return int3(aurea_bit_and(a.x, b.x), aurea_bit_and(a.y, b.y), aurea_bit_and(a.z, b.z)); }
int4 aurea_bit_and(int4 a, int4 b) { return int4(aurea_bit_and(a.x, b.x), aurea_bit_and(a.y, b.y), aurea_bit_and(a.z, b.z), aurea_bit_and(a.w, b.w)); }
int2 aurea_bit_or(int2 a, int2 b) { return int2(aurea_bit_or(a.x, b.x), aurea_bit_or(a.y, b.y)); }
int3 aurea_bit_or(int3 a, int3 b) { return int3(aurea_bit_or(a.x, b.x), aurea_bit_or(a.y, b.y), aurea_bit_or(a.z, b.z)); }
int4 aurea_bit_or(int4 a, int4 b) { return int4(aurea_bit_or(a.x, b.x), aurea_bit_or(a.y, b.y), aurea_bit_or(a.z, b.z), aurea_bit_or(a.w, b.w)); }
int2 aurea_bit_xor(int2 a, int2 b) { return int2(aurea_bit_xor(a.x, b.x), aurea_bit_xor(a.y, b.y)); }
int3 aurea_bit_xor(int3 a, int3 b) { return int3(aurea_bit_xor(a.x, b.x), aurea_bit_xor(a.y, b.y), aurea_bit_xor(a.z, b.z)); }
int4 aurea_bit_xor(int4 a, int4 b) { return int4(aurea_bit_xor(a.x, b.x), aurea_bit_xor(a.y, b.y), aurea_bit_xor(a.z, b.z), aurea_bit_xor(a.w, b.w)); }
int2 aurea_bit_not(int2 a) { return int2(aurea_bit_not(a.x), aurea_bit_not(a.y)); }
int3 aurea_bit_not(int3 a) { return int3(aurea_bit_not(a.x), aurea_bit_not(a.y), aurea_bit_not(a.z)); }
int4 aurea_bit_not(int4 a) { return int4(aurea_bit_not(a.x), aurea_bit_not(a.y), aurea_bit_not(a.z), aurea_bit_not(a.w)); }
int2 aurea_shl(int2 a, int n) { return int2(aurea_shl(a.x, n), aurea_shl(a.y, n)); }
int3 aurea_shl(int3 a, int n) { return int3(aurea_shl(a.x, n), aurea_shl(a.y, n), aurea_shl(a.z, n)); }
int4 aurea_shl(int4 a, int n) { return int4(aurea_shl(a.x, n), aurea_shl(a.y, n), aurea_shl(a.z, n), aurea_shl(a.w, n)); }
int2 aurea_shr(int2 a, int n) { return int2(aurea_shr(a.x, n), aurea_shr(a.y, n)); }
int3 aurea_shr(int3 a, int n) { return int3(aurea_shr(a.x, n), aurea_shr(a.y, n), aurea_shr(a.z, n)); }
int4 aurea_shr(int4 a, int n) { return int4(aurea_shr(a.x, n), aurea_shr(a.y, n), aurea_shr(a.z, n), aurea_shr(a.w, n)); }
"""

STUB_3D = """
// 3D/light layer inputs have no host equivalent yet: always invalid,
// so 2D positioning paths run. Host gap, see docs/CONVERSION.md.
bool aurea_layer_valid(int i) { return false; }
float3 aurea_layer_position(int i) { return float3(0.0); }
float3 aurea_layer_axis(int i, int a) { return float3(0.0, 0.0, 1.0); }
float3 aurea_camera_position() { return float3(0.0, 0.0, 1000.0); }
float2 aurea_comp_px(float2 p) { return p * u_region.zw + u_region.xy; }
float3 aurea_world_to_comp(float3 p) { return float3(p.xy, 1.0); }
float3 aurea_world_to_view(float3 p) { return p; }
float3 aurea_world_pos(float2 p) { return float3(0.0); }
float3 aurea_normal(float2 p) { return float3(0.0, 0.0, 1.0); }
float4x4 aurea_layer_matrix(int i) { return float4x4(1.0); }
int aurea_layer_kind(int i) { return 0; }
float aurea_layer_fov(int i) { return 0.8; }
float3 aurea_camera_right() { return float3(1.0, 0.0, 0.0); }
float3 aurea_camera_down() { return float3(0.0, 1.0, 0.0); }
float3 aurea_camera_forward() { return float3(0.0, 0.0, -1.0); }
void aurea_ray(float2 p, out float3 ro, out float3 rd) { ro = float3(0.0, 0.0, 1000.0); rd = float3(0.0, 0.0, -1.0); }
"""

# ---------------------------------------------------------------- helpers
def strip_comments(src):
    src = re.sub(r"/\*.*?\*/", " ", src, flags=re.S)
    return re.sub(r"//[^\n]*", "", src)

def split_args(s):
    args, depth, cur = [], 0, ""
    for ch in s:
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        if ch == "," and depth == 0:
            args.append(cur); cur = ""
        else:
            cur += ch
    args.append(cur)
    return [a.strip() for a in args]

def find_call(text, fname, start=0):
    """Yield (start, end_exclusive, args_str) for fname(...) calls."""
    i = start
    while True:
        m = re.search(r"(?<![\w.])" + re.escape(fname) + r"\s*\(", text[i:])
        if not m:
            return
        j = i + m.start()
        k = i + m.end() - 1  # at '('
        depth = 0
        while k < len(text):
            if text[k] == "(":
                depth += 1
            elif text[k] == ")":
                depth -= 1
                if depth == 0:
                    break
            k += 1
        yield j, k + 1, text[i + m.end():k]
        i = k + 1

def replace_calls(text, fname, fn, takes_pos=False):
    out, last = [], 0
    for j, end, argstr in find_call(text, fname):
        out.append(text[last:j])
        args = split_args(argstr)
        out.append(fn(args, j) if takes_pos else fn(args))
        last = end
    out.append(text[last:])
    return "".join(out)

# ------------------------------------------------------------ preprocessor
def eval_pp_expr(expr, defines):
    expr = re.sub(r"defined\s*\(\s*(\w+)\s*\)",
                  lambda m: "1" if m.group(1) in defines else "0", expr)
    expr = re.sub(r"defined\s+(\w+)",
                  lambda m: "1" if m.group(1) in defines else "0", expr)
    def sub_id(m):
        v = defines.get(m.group(0))
        if isinstance(v, tuple):  # function macro in #if: treat as 0
            return "0"
        return str(v) if v is not None else "0"
    expr = re.sub(r"\b[A-Za-z_]\w*\b", sub_id, expr)
    expr = expr.replace("&&", " and ").replace("||", " or ")
    expr = re.sub(r"!(?!=)", " not ", expr)
    expr = re.sub(r"(\d+)u\b", r"\1", expr)
    try:
        tree = ast.parse(expr, mode="eval")
        for node in ast.walk(tree):
            if not isinstance(node, (ast.Expression, ast.BoolOp, ast.BinOp,
                                     ast.UnaryOp, ast.Compare, ast.Constant,
                                     ast.And, ast.Or, ast.Not, ast.Add, ast.Sub,
                                     ast.Mult, ast.Div, ast.Mod, ast.Eq, ast.NotEq,
                                     ast.Lt, ast.LtE, ast.Gt, ast.GtE, ast.USub,
                                     ast.Load)):
                return False
        return bool(eval(compile(tree, "<pp>", "eval"), {"__builtins__": {}}))
    except Exception:
        return False

_MACRO_PAT_CACHE = {}

def expand_macros(text, defines, depth=0):
    if depth > 24 or not defines:
        return text
    changed = False
    # function-like macros first
    for name, val in list(defines.items()):
        if not isinstance(val, tuple):
            continue
        params, body = val
        def repl(args, params=params, body=body):
            out = body
            for p, a in zip(params, args):
                out = re.sub(r"(?<![\w.])" + re.escape(p) + r"(?![\w])",
                             "(" + a + ")", out)
            return "(" + out + ")"
        new = replace_calls(text, name, repl)
        if new != text:
            changed, text = True, new
    obj = {n: v for n, v in defines.items() if not isinstance(v, tuple)}
    if obj:
        key = tuple(sorted(obj.items()))
        pat = _MACRO_PAT_CACHE.get(key)
        if pat is None:
            pat = re.compile(r"(?<![\w.])(" +
                             "|".join(re.escape(n) for n in
                                      sorted(obj, key=len, reverse=True)) +
                             r")(?![\w])")
            if len(_MACRO_PAT_CACHE) > 64:
                _MACRO_PAT_CACHE.clear()
            _MACRO_PAT_CACHE[key] = pat
        new = pat.sub(lambda m: "(" + str(obj[m.group(1)]) + ")", text)
        if new != text:
            changed, text = True, new
    return expand_macros(text, defines, depth + 1) if changed else text

def preprocess(src, host_defines):
    """SkSL has no preprocessor: expand macros, evaluate conditionals."""
    defines = dict(host_defines)
    out_lines = []
    stack = []  # (parent_active, branch_taken, active)
    active = True
    src = re.sub(r"\\\n", " ", src)  # line continuations (macro bodies)
    for line in src.split("\n"):
        m = re.match(r"\s*#\s*(\w+)\s*(.*)$", line)
        if m:
            directive, rest = m.group(1), m.group(2).strip()
            if directive in ("if", "ifdef", "ifndef"):
                cond = (eval_pp_expr(rest, defines) if directive == "if"
                        else (rest.split()[0] in defines if rest else False))
                if directive == "ifndef":
                    cond = not cond
                stack.append([active, cond, active and cond])
                active = stack[-1][2]
            elif directive == "elif" and stack:
                top = stack[-1]
                cond = eval_pp_expr(rest, defines) if not top[1] else False
                top[2] = top[0] and cond
                top[1] = top[1] or cond
                active = top[2]
            elif directive == "else" and stack:
                top = stack[-1]
                top[2] = top[0] and not top[1]
                top[1] = True
                active = top[2]
            elif directive == "endif" and stack:
                stack.pop()
                active = stack[-1][2] if stack else True
            elif not active:
                pass
            elif directive == "define":
                fm = re.match(r"(\w+)\(([^)]*)\)\s*(.*)$", rest)
                if fm:
                    params = [p.strip() for p in fm.group(2).split(",") if p.strip()]
                    defines[fm.group(1)] = (params, fm.group(3))
                else:
                    om = re.match(r"(\w+)\s*(.*)$", rest)
                    if om:
                        defines[om.group(1)] = om.group(2) if om.group(2) else "1"
            elif directive == "undef":
                defines.pop(rest.split()[0] if rest else "", None)
            # version/extension/pragma/error: dropped
            continue
        if active:
            # Expand with the defines in effect at this line: a macro
            # must not rewrite text above its #define.
            out_lines.append(expand_macros(line, defines))
    return "\n".join(out_lines)

# ------------------------------------------------------- binary operators
def _operand_left(text, end):
    """Start index of the primary expression ending at end (exclusive)."""
    i = end
    while i > 0 and text[i - 1] in " \t\n":
        i -= 1
    while i > 0:
        c = text[i - 1]
        if c in ")]":
            open_c = "(" if c == ")" else "["
            depth = 0
            j = i - 1
            while j >= 0:
                if text[j] == c:
                    depth += 1
                elif text[j] == open_c:
                    depth -= 1
                    if depth == 0:
                        break
                j -= 1
            i = j
            # include callee / array name before the bracket
            while i > 0 and (text[i - 1].isalnum() or text[i - 1] in "_."):
                i -= 1
        elif c.isalnum() or c in "_.": 
            while i > 0 and (text[i - 1].isalnum() or text[i - 1] in "_."):
                i -= 1
        else:
            break
        # postfix chain continues only across .member / [..] / (..)
        j = i
        while j > 0 and text[j - 1] in " \t":
            j -= 1
        if j > 0 and text[j - 1] == ".":
            i = j - 1
            continue
        break
    return i

def _operand_right(text, start):
    """End index (exclusive) of the primary expression at start."""
    i = start
    while i < len(text) and text[i] in " \t\n":
        i += 1
    if i < len(text) and text[i] in "+-~!":
        i += 1
        while i < len(text) and text[i] in " \t":
            i += 1
    while i < len(text):
        c = text[i]
        if c in "([":
            close_c = ")" if c == "(" else "]"
            depth = 0
            while i < len(text):
                if text[i] == c:
                    depth += 1
                elif text[i] == close_c:
                    depth -= 1
                    if depth == 0:
                        i += 1
                        break
                i += 1
        elif c.isalnum() or c == "_":
            while i < len(text) and (text[i].isalnum() or text[i] == "_"):
                i += 1
        else:
            break
        # postfix: .member, [index], (call)
        j = i
        while j < len(text) and text[j] in " \t":
            j += 1
        if j < len(text) and text[j] == ".":
            i = j + 1
            continue
        if j < len(text) and text[j] in "([":
            i = j
            continue
        break
    return i

def replace_binary_op(text, op, helper):
    """Replace `a op b` with helper(a, b) for primary operands.
    Iterates so chained operators (a ^ b ^ c) fully convert."""
    for _ in range(24):
        new = _replace_binary_op_once(text, op, helper)
        if new == text:
            return text
        text = new
    return text

def _replace_binary_op_once(text, op, helper):
    out, last, i = [], 0, 0
    while True:
        j = text.find(op, i)
        if j < 0:
            break
        # skip compound/logical forms
        before = text[j - 1] if j > 0 else ""
        after = text[j + len(op)] if j + len(op) < len(text) else ""
        if before in "&|<>=" or after in "&|=":
            i = j + len(op)
            continue
        ls = _operand_left(text, j)
        re_ = _operand_right(text, j + len(op))
        if ls >= j or re_ <= j + len(op) or ls < last:
            i = j + len(op)
            continue
        left = text[ls:j].strip()
        right = text[j + len(op):re_].strip()
        if not left or not right:
            i = j + len(op)
            continue
        out.append(text[last:ls])
        out.append(f"{helper}({left}, {right})")
        last = re_
        i = re_
    out.append(text[last:])
    return "".join(out)

# ------------------------------------------------- shader-param functions
# SkSL forbids parameters of type 'shader', but the catalog's shared
# helpers take sampler2D arguments everywhere (fx_blur_tex(q_s, ...)).
# Specialize: clone each such function per concrete sampler passed at
# its call sites, drop the sampler parameter, and bind the sampler
# name directly in the clone body.
FUNC_RE = re.compile(
    r"(?m)^([ \t]*)((?:const\s+)?[A-Za-z_]\w*(?:\s*\[\s*\d+\s*\])?)\s+"
    r"([A-Za-z_]\w*)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*\{")

def parse_functions(text):
    """Top-level function definitions: name -> list of dicts with spans."""
    funcs = {}
    for m in FUNC_RE.finditer(text):
        # brace-match the body
        k = m.end() - 1
        depth = 0
        while k < len(text):
            if text[k] == "{":
                depth += 1
            elif text[k] == "}":
                depth -= 1
                if depth == 0:
                    break
            k += 1
        params = []
        argstr = m.group(4).strip()
        if argstr and argstr != "void":
            for decl in split_args(argstr):
                pm = re.match(r"(?:(in|out|inout)\s+)?([A-Za-z_]\w*)\s+"
                              r"([A-Za-z_]\w*)\s*(\[\s*\d*\s*\])?$", decl)
                if pm:
                    params.append({"qual": pm.group(1) or "in",
                                   "type": pm.group(2), "name": pm.group(3),
                                   "array": bool(pm.group(4)), "decl": decl})
                else:
                    params.append({"qual": "in", "type": "?", "name": "?",
                                   "array": False, "decl": decl})
        funcs.setdefault(m.group(3), []).append({
            "ret": m.group(2), "name": m.group(3), "params": params,
            "start": m.start(), "body_start": m.end(), "end": k + 1,
            "body": text[m.end():k]})
    return funcs

def specialize_shader_params(text, issues, known_samplers=()):
    known_samplers = set(known_samplers)
    for _round in range(12):
        funcs = parse_functions(text)
        targets = {name: defs for name, defs in funcs.items()
                   if any(p["type"] == "sampler2D"
                          for d in defs for p in d["params"])}
        if not targets:
            return text
        shader_param_names = {p["name"] for defs in targets.values()
                              for d in defs for p in d["params"]
                              if p["type"] == "sampler2D"}
        # Collect call sites outside the definitions themselves.
        def_spans = [(d["start"], d["end"]) for defs in funcs.values()
                      for d in defs]
        def in_def(pos, own=None):
            return any(s <= pos < e for s, e in def_spans)
        clones = {}   # (name, sampler tuple) -> clone name
        replacements = []  # (start, end, new_text)
        skipped_names = set()
        for name, defs in targets.items():
            for j, end, argstr in find_call(text, name):
                if in_def(j):
                    # call inside some function body: still a real call
                    # unless it is the definition header itself
                    if any(d["start"] <= j < d["body_start"] for d in defs):
                        continue
                args = split_args(argstr) if argstr.strip() else []
                # pick overload by arg count
                cand = [d for d in defs if len(d["params"]) == len(args)]
                if len(cand) != 1:
                    issues.append(f"shader-param-overload: {name} "
                                  f"{len(args)} args, {len(cand)} candidates")
                    continue
                d = cand[0]
                sampler_args = []
                ok = True
                for p, a in zip(d["params"], args):
                    if p["type"] == "sampler2D":
                        if re.fullmatch(r"[A-Za-z_]\w*", a.strip()):
                            sampler_args.append(a.strip())
                        else:
                            ok = False
                if not ok:
                    issues.append(f"shader-param-expr: {name} called with "
                                  "non-identifier sampler")
                    continue
                if any(a in shader_param_names and a not in known_samplers
                       for a in sampler_args):
                    # Nested: the enclosing function must be specialized
                    # first, substituting a concrete sampler here.
                    skipped_names.add(name)
                    continue
                key = (name, tuple(sampler_args), len(args))
                if key not in clones:
                    suffix = "__" + "_".join(sampler_args)
                    clones[key] = (name + suffix, d, sampler_args)
                kept = [a for p, a in zip(d["params"], args)
                        if p["type"] != "sampler2D"]
                replacements.append(
                    (j, end, f"{clones[key][0]}({', '.join(kept)})"))
        if not replacements:
            # No resolvable calls: definitions with no call sites at
            # all are dead helpers (shared block) and can be dropped;
            # definitions with unresolvable calls stay and are reported.
            called = set()
            target_spans = [(d["start"], d["end"])
                            for defs in targets.values() for d in defs]
            for name, defs in targets.items():
                for j, end, argstr in find_call(text, name):
                    if any(d["start"] <= j < d["body_start"] for d in defs):
                        continue
                    if any(s <= j < e for s, e in target_spans):
                        continue  # only called from another target
                    called.add(name)
            dead = [n for n in targets if n not in called]
            if dead:
                spans = [(d["start"], d["end"]) for n in dead
                         for d in targets[n]]
                for s, e in sorted(spans, reverse=True):
                    text = text[:s] + text[e:]
                if len(dead) == len(targets):
                    return text
                continue
            issues.append("shader-param-unresolved: " +
                          ", ".join(sorted(targets)))
            return text
        # Apply call replacements back-to-front.
        for j, end, new in sorted(replacements, reverse=True):
            text = text[:j] + new + text[end:]
        # Remove original definitions; insert clones where the first
        # original definition was (SkSL needs declaration before use,
        # and clone bodies only call helpers declared before them).
        funcs = parse_functions(text)
        cloned_names = {key[0] for key in clones}
        spans = []
        for name in targets:
            if name not in cloned_names or name in skipped_names:
                continue  # nested calls remain: keep for the next round
            for d in funcs.get(name, []):
                spans.append((d["start"], d["end"]))
        clone_starts = [d["start"] for name in cloned_names
                        for d in funcs.get(name, [])]
        insert_at = min([s for s, _e in spans] + clone_starts) \
            if spans or clone_starts else len(text)
        for s, e in sorted(spans, reverse=True):
            text = text[:s] + text[e:]
        insert_at -= sum(e - s for s, e in spans if s < insert_at)
        clone_src = []
        for (name, samplers, _n), (clone_name, d0, sampler_args) in \
                clones.items():
            # Fresh body: call replacements inside the definition
            # (nested shader-param calls) must be reflected.
            fresh = [x for x in funcs.get(name, [])
                     if len(x["params"]) == len(d0["params"])]
            d = fresh[0] if fresh else d0
            body = d["body"]
            kept_params = []
            si = 0
            for p in d["params"]:
                if p["type"] == "sampler2D":
                    body = re.sub(r"(?<![\w.])" + re.escape(p["name"]) +
                                  r"(?![\w])", sampler_args[si], body)
                    si += 1
                else:
                    kept_params.append(p["decl"])
            if re.search(rf"\b{re.escape(clone_name)}\s*\([^)]*\)\s*{{",
                         text):
                continue  # clone already emitted in an earlier round
            clone_src.append(f"{d['ret']} {clone_name}"
                             f"({', '.join(kept_params)}) {{{body}}}\n")
        text = text[:insert_at] + "".join(clone_src) + text[insert_at:]
    issues.append("shader-param-rounds-exceeded")
    return text

# ------------------------------------------------------------ shader pass
def convert_shader(src, manifest, pass_index, param_uniforms, pass_inputs,
                   textures, renames):
    issues = []
    uses = manifest.get("uses") or []
    host_defines = {
        "AUREA_PLUGIN": "1",
        "AUREA_PASS_INDEX": str(pass_index),
        "AUREA_PASS_COUNT": str(len(manifest.get("passes") or [])),
        "AUREA_COLOR_SRGB": "1" if manifest.get("colorSpace") == "srgb" else "0",
        "AUREA_COMPUTE_VALID": "0",
    }
    if "history" in uses:
        host_defines["AUREA_HISTORY"] = "1"
    if "audio" in uses:
        host_defines["AUREA_AUDIO"] = "1"
    if manifest.get("sceneDepth"):
        host_defines["AUREA_DEPTH_VALID"] = "true"
    for pid, uname in renames.items():
        host_defines[pid] = uname
    for p in manifest.get("params") or []:
        if p["type"] == "layerImage":
            host_defines[p["id"] + "_connected"] = \
                f"({p['id']}_connected_f > 0.5)"
    out = preprocess(strip_comments(src), host_defines)

    # Engine symbols -> host uniforms / helpers.
    out = out.replace("aurea.region", "u_region")
    out = out.replace("aurea.resolution", "u_resolution")
    out = out.replace("aurea.layer", "u_layer")
    out = re.sub(r"aurea\.time\.x", "time", out)
    out = re.sub(r"aurea\.time\.y", "u_frame", out)
    out = re.sub(r"aurea\.time\.z", "u_fps", out)
    out = re.sub(r"aurea\.time\.w", "0.0", out)
    out = re.sub(r"\bgl_FragCoord\b", "u_fragcoord", out)
    out = re.sub(r"\btranspose\s*\(", "aurea_transpose(", out)
    out = re.sub(r"(?<![\w.])tanh\s*\(", "aurea_tanh(", out)
    out = re.sub(r"(?<![\w.])round\s*\(", "aurea_round(", out)
    # Source sampler is the host 'image' input, including when passed
    # as a function argument.
    out = re.sub(r"(?<![\w.])aurea_source(?![\w])", "image", out)
    known = {"image", "aurea_history"} | set(pass_inputs) | set(textures) | \
        {p["id"] for p in manifest.get("params") or []
         if p["type"] == "layerImage"}
    out = specialize_shader_params(out, issues, known)
    # Derivatives have no SkSL equivalent in RuntimeEffect.
    if re.search(r"\b(dFdx|dFdy|fwidth)\s*\(", out):
        issues.append("derivative-approx: dFdx/dFdy/fwidth replaced")
        out = replace_calls(out, "dFdx", lambda a: "0.0")
        out = replace_calls(out, "dFdy", lambda a: "0.0")
        out = replace_calls(out, "fwidth", lambda a: "0.001")
    out = replace_calls(out, "isnan", lambda a: f"({a[0]} != {a[0]})")
    out = replace_calls(out, "isinf",
                        lambda a: f"(abs({a[0]}) > 3.4028235e38)")

    known_samplers = {"aurea_source": "image"}
    for name in pass_inputs:
        known_samplers[name] = name
    for name in textures:
        known_samplers[name] = name
    for p in manifest.get("params") or []:
        if p["type"] == "layerImage":
            known_samplers[p["id"]] = p["id"]
    if "history" in uses:
        known_samplers["aurea_history"] = "aurea_history"

    def sample_fn(args):
        sampler, uv = args[0].strip(), args[1]
        name = known_samplers.get(sampler, sampler)
        return f"{name}.eval(({uv}) * size)"
    out = replace_calls(out, "textureLod", sample_fn)
    out = replace_calls(out, "texture", sample_fn)

    def texel_fn(args):
        sampler = args[0].strip()
        name = known_samplers.get(sampler, sampler)
        return f"{name}.eval(float2({args[1]}) + float2(0.5))"
    if re.search(r"\btexelFetch\s*\(", out):
        out = replace_calls(out, "texelFetch", texel_fn)

    def texsize_fn(args):
        sampler = args[0].strip()
        if sampler in known_samplers and sampler != "aurea_source":
            return f"int2({known_samplers[sampler]}_size)"
        if sampler == "aurea_source":
            return "int2(u_layer.xy)"
        issues.append("textureSize-approx: sampler param size unknown, "
                      "pass size used")
        return "int2(size)"
    if re.search(r"\btextureSize\s*\(", out):
        out = replace_calls(out, "textureSize", texsize_fn)
    if re.search(r"\btexture\w*\s*\(", out):
        issues.append("unconverted texture sampling remains")

    # Integer bit operators (compound first, then simple binary shapes).
    out = re.sub(r"(\b\w+)\s*\^=\s*([^;]+);",
                 r"\1 = aurea_bit_xor(\1, \2);", out)
    out = re.sub(r"(\b\w+)\s*&=(?!=)\s*([^;]+);",
                 r"\1 = aurea_bit_and(\1, \2);", out)
    out = re.sub(r"(\b\w+)\s*\|=(?!=)\s*([^;]+);",
                 r"\1 = aurea_bit_or(\1, \2);", out)
    out = re.sub(r"(\b\w+)\s*<<=\s*([^;]+);",
                 r"\1 = aurea_shl(\1, \2);", out)
    out = re.sub(r"(\b\w+)\s*>>=\s*([^;]+);",
                 r"\1 = aurea_shr(\1, \2);", out)
    out = replace_binary_op(out, ">>", "aurea_shr")
    out = replace_binary_op(out, "<<", "aurea_shl")
    out = replace_binary_op(out, "&", "aurea_bit_and")
    out = replace_binary_op(out, "^", "aurea_bit_xor")
    out = replace_binary_op(out, "|", "aurea_bit_or")
    out = re.sub(r"~([\w.]+)", r"aurea_bit_not(\1)", out)
    if re.search(r"<<|>>|(?<![&])&(?![&=])|(?<![|])\|(?![|=])|\^", out):
        issues.append("bitop-remaining: complex bit expression not converted")

    # Array constructors in declarations: float a[3] = float[3](x,y,z);
    # (possibly multi-line; SkSL forbids array initializers)
    global_inits = []
    decl_re = re.compile(
        r"(?m)^([ \t]*)(?:const\s+)?(float|int|vec2|vec3|vec4|ivec2|ivec3|"
        r"ivec4)\s+(\w+)\s*\[\s*(\w+)\s*\]\s*=\s*(?:float|int|vec2|vec3|"
        r"vec4|ivec2|ivec3|ivec4)\s*\[\s*\w*\s*\]\s*\(")
    while True:
        m = decl_re.search(out)
        if not m:
            break
        indent, typ, name, size = m.groups()
        k = m.end() - 1
        depth = 0
        while k < len(out):
            if out[k] == "(":
                depth += 1
            elif out[k] == ")":
                depth -= 1
                if depth == 0:
                    break
            k += 1
        args = split_args(out[m.end():k])
        end = k + 1
        while end < len(out) and out[end] in " \t":
            end += 1
        if end < len(out) and out[end] == ";":
            end += 1
        lines = [f"{indent}{typ} {name}[{size}];"]
        brace_depth = out[:m.start()].count("{") - out[:m.start()].count("}")
        for i, a in enumerate(args):
            if brace_depth == 0:
                global_inits.append(f"{name}[{i}] = {a};")
            else:
                lines.append(f"{indent}{name}[{i}] = {a};")
        out = out[:m.start()] + "\n".join(lines) + out[end:]
    # Remaining standalone array constructors cannot be expressed.
    if re.search(r"\b(?:float|int|vec2|vec3|vec4)\s*\[\s*\w*\s*\]\s*\(", out):
        issues.append("array-constructor-remaining")

    # Integer % and int max/min/clamp have no SkSL form. Plugin
    # parameters are float uniforms even when typed int/enum, so they
    # do not count as int expressions.
    out = re.sub(r"(\b\w+)\s*%=\s*([^;]+);", r"\1 = aurea_imod(\1, \2);", out)
    out = replace_binary_op(out, "%", "aurea_imod")
    def int_lit(s):
        return re.fullmatch(r"-?\d+", s.strip()) is not None
    def float_lit(s):
        return re.search(r"\d+\.\d*|\.\d+|\de[+-]?\d+", s) is not None
    int_vars = set(re.findall(r"\bint\s+(\w+)\s*(?=[=;,)])", out))
    int_vars |= set(re.findall(r"\bfor\s*\(\s*int\s+(\w+)", out))
    param_ids = {p["id"] for p in manifest.get("params") or []}
    int_vars -= param_ids
    # Same name as a float function parameter: not reliably int.
    float_params = set()
    for defs in parse_functions(out).values():
        for d in defs:
            for p in d["params"]:
                if p["type"] in ("float", "vec2", "vec3", "vec4"):
                    float_params.add(p["name"])
    int_vars_all = set(int_vars)
    int_vars -= float_params
    ivec_vars = {}
    for m in re.finditer(r"\bivec([234])\s+(\w+)\s*(?=[=;,)])", out):
        ivec_vars[m.group(2)] = m.group(1)
    # Scope-approximate types: nearest preceding declaration wins.
    decl_types = []
    for m in re.finditer(
            r"\b(int|float|vec2|vec3|vec4|ivec2|ivec3|ivec4|bool)\s+(\w+)"
            r"\s*(?=[=;,)\[])",
            out):
        decl_types.append((m.start(), m.group(2), m.group(1)))
    for defs in parse_functions(out).values():
        for d in defs:
            for p in d["params"]:
                decl_types.append((d["start"], p["name"], p["type"]))
    decl_types.sort()
    def type_at(name, pos):
        found = None
        for dpos, dname, dtype in decl_types:
            if dpos >= pos:
                break
            if dname == name:
                found = dtype
        return found
    int_funcs = {name for name, defs in parse_functions(out).items()
                 if any(d["ret"] == "int" for d in defs)}
    def is_int_expr(s, pos=0):
        s = s.strip()
        if re.match(r"int\s*\(", s):
            return True
        if float_lit(s):
            return False
        def swizzle(m):
            return m.group(1) if type_at(m.group(1), pos) in \
                ("ivec2", "ivec3", "ivec4") else m.group(0)
        s_nodot = re.sub(r"\b(\w+)\.[xyzw]\b", swizzle, s)
        if "." in re.sub(r"\d+\.\d*", "", s_nodot):
            return False
        s = s_nodot
        # strip calls to int-returning functions (their args may be float)
        for fn in int_funcs:
            s = replace_calls(s, fn, lambda a: "0")
        idents = re.findall(r"[A-Za-z_]\w*", s)
        return all(type_at(i, pos) == "int" or
                   type_at(i, pos) in ("ivec2", "ivec3", "ivec4") or
                   i in ("int", "aurea_imax", "aurea_imin",
                         "aurea_iclamp", "aurea_iabs", "aurea_imod")
                   for i in idents)
    for fname, helper in (("max", "aurea_imax"), ("min", "aurea_imin")):
        def mm(args, pos=0, helper=helper, fname=fname):
            if len(args) == 2 and is_int_expr(args[0], pos) and \
                    is_int_expr(args[1], pos):
                return f"{helper}({args[0]}, {args[1]})"
            if len(args) == 2 and is_int_expr(args[0], pos) and \
                    re.fullmatch(r"-?\d+\.0+", args[1].strip()):
                return f"{helper}({args[0]}, {int(float(args[1]))})"
            if len(args) == 2 and is_int_expr(args[1], pos) and \
                    re.fullmatch(r"-?\d+\.0+", args[0].strip()):
                return f"{helper}({int(float(args[0]))}, {args[1]})"
            if len(args) == 2:
                args = [a + ".0" if int_lit(a) else a for a in args]
            return f"{fname}({', '.join(args)})"
        out = replace_calls(out, fname, mm, takes_pos=True)
    def clamp_fn(args, pos=0):
        if len(args) == 3:
            for dim in ("2", "3", "4"):
                if re.match(rf"\s*(?:ivec{dim}|int{dim})\s*\(", args[0]) or \
                        type_at(args[0].strip(), pos) == f"ivec{dim}" or \
                        any(re.match(rf"\s*(?:ivec{dim}|int{dim})\s*\(", a)
                            for a in args[1:]):
                    conv = [a if re.match(rf"\s*(?:ivec{dim}|int{dim})\s*\(",
                                           a) else f"int{dim}({a})"
                            for a in args]
                    return f"aurea_iclamp{dim}({', '.join(conv)})"
        if len(args) == 3 and is_int_expr(args[0], pos) and \
                all(re.fullmatch(r"-?\d+(\.0+)?", a.strip())
                    for a in args[1:]):
            return (f"aurea_iclamp({args[0]}, {int(float(args[1]))}, "
                    f"{int(float(args[2]))})")
        if len(args) == 3:
            args = [args[0]] + [a + ".0" if int_lit(a) else a
                                for a in args[1:]]
        return f"clamp({', '.join(args)})"
    out = replace_calls(out, "clamp", clamp_fn, takes_pos=True)
    # int variable compared with a float parameter / float literal
    if int_vars_all and param_ids:
        iv = "|".join(re.escape(v) for v in sorted(int_vars_all, key=len,
                                                    reverse=True))
        pv = "|".join(re.escape(v) for v in sorted(param_ids, key=len,
                                                    reverse=True))
        out = re.sub(rf"(?<![\w.])({iv})(?![\w])\s*(>=|<=|>|<|==|!=)\s*"
                     rf"({pv})(?![\w])", r"float(\1) \2 \3", out)
        out = re.sub(rf"(?<![\w.])({pv})(?![\w])\s*(>=|<=|>|<|==|!=)\s*"
                     rf"({iv})(?![\w])", r"\1 \2 float(\3)", out)
    for fname, helper in (("max", "aurea_imax"), ("min", "aurea_imin")):
        def mm2(args, pos=0, helper=helper, fname=fname):
            if len(args) == 2:
                for dim in ("2", "3", "4"):
                    if all(re.match(rf"\s*(?:ivec{dim}|int{dim})\s*\(", a)
                           for a in args):
                        return f"{helper}{dim}({args[0]}, {args[1]})"
                if is_int_expr(args[0], pos) and is_int_expr(args[1], pos):
                    return f"{helper}({args[0]}, {args[1]})"
            return f"{fname}({', '.join(args)})"
        out = replace_calls(out, fname, mm2, takes_pos=True)
    for fname, helper in (("abs", "aurea_iabs"), ("sign", "aurea_isign")):
        def aa(args, pos=0, helper=helper, fname=fname):
            if len(args) == 1 and is_int_expr(args[0], pos):
                return f"{helper}({args[0]})"
            return f"{fname}({', '.join(args)})"
        out = replace_calls(out, fname, aa, takes_pos=True)

    # SkSL loops: constant initializer, condition is index < bound.
    def fix_loops(text):
        out_parts, last = [], 0
        for m in re.finditer(r"\bfor\s*\(", text):
            if m.start() < last:
                continue
            k = m.end() - 1
            depth = 0
            while k < len(text):
                if text[k] == "(":
                    depth += 1
                elif text[k] == ")":
                    depth -= 1
                    if depth == 0:
                        break
                k += 1
            header = text[m.end():k]
            parts = header.split(";")
            if len(parts) != 3:
                continue
            init_m = re.match(r"\s*int\s+(\w+)\s*=\s*(.+?)\s*$", parts[0])
            if not init_m:
                continue
            var, init = init_m.groups()
            cond = parts[1].strip()
            cond_m = re.match(re.escape(var) + r"\s*(<=?)\s*(.+)$", cond)
            if not cond_m:
                continue
            op, bound = cond_m.groups()
            extra = None
            # split top-level && / ||
            depth2 = 0
            for i in range(len(bound) - 1):
                if bound[i] in "([{":
                    depth2 += 1
                elif bound[i] in ")]}":
                    depth2 -= 1
                elif depth2 == 0 and bound[i:i + 2] in ("&&", "||"):
                    extra = (bound[i:i + 2], bound[i + 2:].strip())
                    bound = bound[:i].strip()
                    break
            guards = []
            new_init = init
            if not re.fullmatch(r"-?\d+", init):
                # Start below any plausible init; guard skips to init.
                new_init = "-4096"
                guards.append(f"if ({var} < ({init})) continue;")
            const_idents = set(re.findall(
                r"\bconst\s+int\s+(\w+)\s*=", text))
            if not re.fullmatch(r"-?\d+", bound) and \
                    bound not in const_idents:
                guards.append(f"if (!({var} {op} ({bound}))) break;")
                bound = "8192"
            if extra:
                if extra[0] == "&&":
                    guards.append(f"if (!({extra[1]})) break;")
                else:
                    guards.append(f"if ({var} {op} ({bound}) && "
                                  f"!({extra[1]})) break;")
                    bound = "8192"
            if not guards:
                continue
            # body: brace block or single statement
            b = k + 1
            while b < len(text) and text[b] in " \t\n":
                b += 1
            new_header = (f"for (int {var} = {new_init}; {var} {op} "
                          f"({bound}); {parts[2].strip()})")
            if b < len(text) and text[b] == "{":
                out_parts.append(text[last:m.start()])
                out_parts.append(new_header + " { " + " ".join(guards))
                last = b + 1
            else:
                semi = text.find(";", b)
                if semi < 0:
                    continue
                stmt = text[b:semi + 1]
                out_parts.append(text[last:m.start()])
                out_parts.append(new_header + " { " + " ".join(guards) +
                                 " " + stmt + " }")
                last = semi + 1
        out_parts.append(text[last:])
        return "".join(out_parts)
    out = fix_loops(out)

    def hex_lit(m):
        v = int(m.group(1), 16)
        return str(v - 4294967296 if v >= 2147483648 else v)
    out = re.sub(r"\b0x([0-9a-fA-F]+)u?\b", hex_lit, out)
    out = re.sub(r"(\d+)u\b", r"\1", out)
    for pat, rep in TYPE_MAP:
        out = re.sub(pat, rep, out)

    # SkSL index expressions must be constant (loop indices are
    # unrolled and allowed). Rewrite other dynamic indexing of
    # known-size arrays/vectors/matrices as a select chain.
    const_ints = {m.group(1): int(m.group(2)) for m in re.finditer(
        r"\bconst\s+int\s+(\w+)\s*=\s*(\d+)\s*;", out)}
    decls_by_name = {}
    for m in re.finditer(
            r"\b(float2|float3|float4|float2x2|float3x3|float4x4|float|int)"
            r"\s+(\w+)\s*(?:\[\s*(\w+)\s*\])?\s*(?=[=;,)])", out):
        typ, name, arr = m.groups()
        if arr:
            n = int(arr) if arr.isdigit() else const_ints.get(arr)
        elif typ in ("float2", "float2x2"):
            n = 2
        elif typ in ("float3", "float3x3"):
            n = 3
        elif typ in ("float4", "float4x4"):
            n = 4
        else:
            n = None
        if n:
            decls_by_name.setdefault(name, []).append(
                (m.start(), n, bool(arr)))
    def size_at(name, pos):
        cand = [d for d in decls_by_name.get(name, []) if d[0] < pos]
        if not cand:
            return None
        arrays = [d for d in cand if d[2]]
        return (arrays[-1] if arrays else cand[-1])[1]
    loop_vars = set(re.findall(r"\bfor\s*\(\s*int\s+(\w+)", out))
    def select_chain(name, expr, lo, hi):
        # balanced tree: linear chains exceed SkSL parse depth at 32
        if hi - lo == 1:
            return f"{name}[{lo}]"
        mid = (lo + hi) // 2
        return (f"(({expr}) < {mid} ? {select_chain(name, expr, lo, mid)}"
                f" : {select_chain(name, expr, mid, hi)})")
    def dyn_index(text):
        out_parts, last, changed = [], 0, False
        for m in re.finditer(r"(?<![\w.])(\w+)\s*\[", text):
            name = m.group(1)
            n = size_at(name, m.start())
            if not n or n > 1024:
                continue
            k = m.end() - 1
            depth = 0
            while k < len(text):
                if text[k] == "[":
                    depth += 1
                elif text[k] == "]":
                    depth -= 1
                    if depth == 0:
                        break
                k += 1
            expr = text[m.end():k].strip()
            if re.fullmatch(r"\d+", expr):
                continue
            # array declaration itself: "float T[N];"
            if re.search(r"\b(?:float2|float3|float4|float|int|bool|half4)"
                         r"\s+$", text[max(0, m.start() - 24):m.start()]):
                continue
            # assignment target: handled by dyn_assign
            tail = text[k + 1:k + 24].lstrip()
            if re.match(r"(\.\w+\s*)?(=(?!=)|\+=|-=|\*=|/=|\+\+|--)", tail):
                continue
            if m.start() < last:
                continue
            chain = select_chain(name, expr, 0, n)
            out_parts.append(text[last:m.start()])
            out_parts.append(chain)
            last = k + 1
            changed = True
        out_parts.append(text[last:])
        return "".join(out_parts), changed
    # Dynamic-index assignment: arr[expr] op= value; -> if-chain.
    def dyn_assign(text):
        changed = False
        while True:
            found = None
            for m in re.finditer(r"(?<![\w.])(\w+)\s*\[", text):
                name = m.group(1)
                n = size_at(name, m.start())
                if not n or n > 1024:
                    continue
                if re.search(r"\b(?:float2|float3|float4|float|int|bool|"
                             r"half4)\s+$",
                             text[max(0, m.start() - 24):m.start()]):
                    continue
                k = m.end() - 1
                depth = 0
                while k < len(text):
                    if text[k] == "[":
                        depth += 1
                    elif text[k] == "]":
                        depth -= 1
                        if depth == 0:
                            break
                    k += 1
                expr = text[m.end():k].strip()
                if re.fullmatch(r"\d+", expr):
                    continue
                tail = text[k + 1:]
                am = re.match(r"\s*(\.\w+)?\s*(\+\+|--|\+=|-=|\*=|/=|=(?!=))",
                              tail)
                if not am:
                    continue
                swizzle, op = am.group(1) or "", am.group(2)
                rest = tail[am.end():]
                if op in ("++", "--"):
                    semi = rest.find(";")
                    if semi < 0:
                        continue
                    stmt_end = k + 1 + am.end() + semi + 1
                    value = None
                else:
                    depth, semi = 0, -1
                    for i, ch in enumerate(rest):
                        if ch in "([{":
                            depth += 1
                        elif ch in ")]}":
                            depth -= 1
                        elif ch == ";" and depth == 0:
                            semi = i
                            break
                    if semi < 0:
                        continue
                    stmt_end = k + 1 + am.end() + semi + 1
                    value = rest[:semi].strip()
                found = (m.start(), stmt_end, name, expr, op, value, n,
                         swizzle)
                break
            if not found:
                return text, changed
            start, stmt_end, name, expr, op, value, n, swizzle = found
            def assign_tree(lo, hi):
                if hi - lo == 1:
                    if op in ("++", "--"):
                        return f"{name}[{lo}]{swizzle}{op};"
                    return f"{name}[{lo}]{swizzle} {op} {value};"
                mid = (lo + hi) // 2
                return (f"if (({expr}) < {mid}) {{ {assign_tree(lo, mid)} }} "
                        f"else {{ {assign_tree(mid, hi)} }}")
            text = text[:start] + assign_tree(0, n) + text[stmt_end:]
            changed = True
    out, assign_changed = dyn_assign(out)
    dyn_changed = False
    for _ in range(6):
        out, changed = dyn_index(out)
        dyn_changed = dyn_changed or changed
        if not changed:
            break
    if dyn_changed or assign_changed:
        issues.append("dynamic-index-select: rewritten as select chain")

    # GLSL allows vec = scalar; SkSL does not.
    out = re.sub(r"\b(float2|float3|float4)(\s+\w+\s*=\s*)"
                 r"(-?\d+\.\d*|-?\.\d+|-?\d+e[+-]?\d+)\s*;",
                 r"\1\2\1(\3);", out)

    decls = []
    for name in pass_inputs:
        decls.append(f"uniform shader {name};")
        decls.append(f"uniform float2 {name}_size;")
    for name in textures:
        decls.append(f"uniform shader {name};")
        decls.append(f"uniform float2 {name}_size;")
    if "history" in uses:
        decls.append("uniform shader aurea_history;")
        decls.append("uniform float2 aurea_history_size;")
    decls.extend(param_uniforms)
    extra = ""
    if "audio" in uses:
        extra += ("\nuniform shader aurea_audio_spectrum;\n"
                  "float aurea_audio(float x) { return 0.0; }\n"
                  "const float AUREA_AUDIO_PEAK = 0.0;\n")
        issues.append("audio-spectrum-stub: host uniform needed")
    if manifest.get("sceneDepth"):
        extra += "\nfloat aurea_depth(float2 p) { return 0.5; }\n"
        issues.append("scene-depth-stub: host depth input needed")
    if manifest.get("kind") == "shader3d":
        extra += STUB_3D
        issues.append("shader3d-stub: 3D/light layer host inputs needed")
    if manifest.get("compute"):
        extra += ("\nfloat4 aurea_load_bodies(int i) { return float4(0.0); }\n"
                  "float4 aurea_load_spin(int i) { return float4(0.0); }\n"
                  "float4 aurea_load_aux(int i) { return float4(0.0); }\n")
        issues.append("compute-stub: Metal/Skia compute pass needed, "
                      "fragment fallback path compiled")
    header = PRELUDE + "\n".join(decls) + "\n" + extra
    entry = ("\nhalf4 main(float2 xy) { u_fragcoord = float4(xy, 0.0, 1.0); "
             + " ".join(global_inits) +
             " return half4(aurea_main(xy / size)); }\n")
    return header + out + entry, issues

# ------------------------------------------------------------ manifest
def uniform_name(pid):
    return "p_" + pid if pid in RESERVED else pid

def param_uniform(p):
    t, pid = p["type"], uniform_name(p["id"])
    if t in ("float", "int", "angle", "bool", "enum"):
        # AUREA declares all of these as float; shader code uses int/
        # enum params in float arithmetic everywhere.
        return f"uniform float {pid};"
    if t == "point":
        return f"uniform float2 {pid};"
    if t == "color":
        return f"layout(color) uniform half4 {pid};"
    if t == "layerImage":
        # bool may not be uniform in SkSL: float + converter define.
        return (f"uniform shader {pid};\nuniform float2 {pid}_size;\n"
                f"uniform float {pid}_connected_f;")
    if t == "layer":
        return f"uniform int {pid};"
    if t == "curve":
        return f"float {pid}(float t) {{ return t; }}"
    if t == "gradient":
        return f"half4 {pid}(float t) {{ return half4(t); }}"
    return None

def convert_param(p):
    t = p["type"]
    base = {"id": p["id"], "label": p.get("label", p["id"])}
    if uniform_name(p["id"]) != p["id"]:
        base["uniformName"] = uniform_name(p["id"])
    if t in ("float", "int", "angle"):
        base.update(type="float", default=p.get("default", 0),
                    min=p.get("min", 0), max=p.get("max", 1),
                    step=p.get("step", 0.01 if t == "float" else 1))
        if t == "angle":
            base["unit"] = "deg"
        elif p.get("unit"):
            base["unit"] = p["unit"]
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
    elif t in ("layerImage", "layer", "curve", "gradient"):
        # No AbsentMotion stock param kind: kept in order, host extension.
        base.update(type=t)
        if "default" in p:
            base["default"] = p["default"]
        if p.get("accept"):
            base["accept"] = p["accept"]
    else:
        base.update(type=t)
        if "default" in p:
            base["default"] = p["default"]
    vi = p.get("visible_if")
    if isinstance(vi, dict) and "param" in vi:
        eq = vi.get("equals")
        base["when"] = {vi["param"]: [1 if eq is True else 0 if eq is False
                                       else eq]}
    return base

def convert(folder):
    folder = Path(folder)
    m = json.loads((folder / "plugin.json").read_text())
    name = m["name"]["en"] if isinstance(m["name"], dict) else m["name"]
    desc = m.get("description", {})
    desc = desc.get("en", "") if isinstance(desc, dict) else desc
    params, uniforms, layer_inputs, renames = [], [], [], {}
    for p in m.get("params") or []:
        if uniform_name(p["id"]) != p["id"]:
            renames[p["id"]] = uniform_name(p["id"])
        params.append(convert_param(p))
        if p["type"] in ("layerImage", "layer"):
            layer_inputs.append({"id": p["id"],
                                 "label": p.get("label", p["id"]),
                                 "kind": p["type"]})
        u = param_uniform(p)
        if u:
            uniforms.append(u)
    textures = list((m.get("textures") or {}).keys())
    passes, all_issues = [], []
    for idx, ps in enumerate(m.get("passes") or []):
        src = (folder / ps["shader"]).read_text()
        inputs = dict(ps.get("inputs") or {})
        sksl, issues = convert_shader(src, m, idx, uniforms,
                                      list(inputs.keys()), textures, renames)
        all_issues.extend(f"{ps['shader']}: {i}" for i in issues)
        passes.append({"target": ps.get("target"),
                       "scale": ps.get("scale", 1.0),
                       "inputs": inputs, "shader": ps["shader"],
                       "sksl": sksl})
    presets = [{"id": pr["id"], "name": pr.get("name", pr["id"]),
                "values": pr.get("set", {})} for pr in m.get("presets") or []]
    effect = {
        "id": m["id"], "name": name, "category": m.get("category", ""),
        "description": desc, "params": params, "presets": presets,
        "passes": passes,
        "x-compat": {
            "sourceKind": m.get("kind"), "version": m.get("version"),
            "author": m.get("author"), "margin": m.get("margin"),
            "uses": m.get("uses") or [],
            "layerInputs": layer_inputs,
            "textures": m.get("textures") or {},
            "sceneDepth": m.get("sceneDepth"),
            "compute": bool(m.get("compute")),
            "buffers": m.get("buffers") or [],
            "issues": sorted(set(all_issues)),
        },
    }
    return effect

def verify_preserved(manifest, effect):
    """Param/preset order, ids, defaults must survive conversion."""
    problems = []
    src_params = manifest.get("params") or []
    if [p["id"] for p in src_params] != [p["id"] for p in effect["params"]]:
        problems.append("param id order changed")
    for sp, ep in zip(src_params, effect["params"]):
        if "default" in sp and ep.get("default") != sp["default"] and \
                not (sp["type"] == "bool" and
                     bool(sp["default"]) == ep.get("default")):
            problems.append(f"default changed: {sp['id']}")
        if sp["type"] == "enum" and ep.get("options") != sp.get("options"):
            problems.append(f"enum options changed: {sp['id']}")
    src_presets = manifest.get("presets") or []
    if [p["id"] for p in src_presets] != [p["id"] for p in effect["presets"]]:
        problems.append("preset id order changed")
    for sp, ep in zip(src_presets, effect["presets"]):
        if ep["values"] != (sp.get("set") or {}):
            problems.append(f"preset values changed: {sp['id']}")
    return problems

def discover(root):
    root = Path(root)
    folders = []
    for base in ("plugins", "claude-src"):
        for p in sorted((root / base).rglob("plugin.json")):
            if any(part.startswith("_excluded") for part in p.parts):
                continue
            folders.append(p.parent)
    return folders

def convert_catalog(root, outdir):
    outdir = Path(outdir)
    outdir.mkdir(parents=True, exist_ok=True)
    index, failures = [], []
    for folder in discover(root):
        rel = str(folder.relative_to(Path(root)))
        try:
            manifest = json.loads((folder / "plugin.json").read_text())
        except Exception as e:
            failures.append({"folder": rel, "stage": "manifest",
                             "error": str(e)[:300]})
            continue
        kind = manifest.get("kind")
        entry = {"id": manifest.get("id"), "name":
                 manifest["name"]["en"] if isinstance(manifest.get("name"), dict)
                 else manifest.get("name"),
                 "kind": kind, "folder": rel}
        if kind not in ("shader", "shader3d"):
            entry["status"] = "not-converted"
            entry["reason"] = ("panel: needs panel API adapter"
                               if kind == "panel" else
                               "audio: needs audio DSP graph")
            index.append(entry)
            continue
        try:
            effect = convert(folder)
            problems = verify_preserved(manifest, effect)
            if problems:
                raise ValueError("; ".join(problems))
            slug = effect["id"].replace("/", "_")
            (outdir / f"{slug}.json").write_text(
                json.dumps(effect, ensure_ascii=False))
            entry.update(status="converted", file=f"{slug}.json",
                         params=len(effect["params"]),
                         presets=len(effect["presets"]),
                         passes=len(effect["passes"]),
                         issues=effect["x-compat"]["issues"])
        except Exception as e:
            entry.update(status="failed", error=str(e)[:500])
            failures.append(entry)
        index.append(entry)
    (outdir / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=1))
    (outdir / "failures.json").write_text(
        json.dumps(failures, ensure_ascii=False, indent=1))
    return index, failures

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--catalog", action="store_true")
    ap.add_argument("--root", default=str(Path.home() / "workspace/aurea-plugins"))
    ap.add_argument("outdir")
    ap.add_argument("folders", nargs="*")
    args = ap.parse_args()
    if args.catalog:
        index, failures = convert_catalog(args.root, args.outdir)
        from collections import Counter
        print(Counter(e["status"] for e in index))
        print(Counter((e["kind"], e["status"]) for e in index))
        for f in failures[:20]:
            print("FAIL", f)
    else:
        outdir = Path(args.outdir)
        outdir.mkdir(parents=True, exist_ok=True)
        for folder in args.folders:
            eff = convert(folder)
            slug = eff["id"].split(".")[-1]
            (outdir / f"{slug}.json").write_text(
                json.dumps(eff, ensure_ascii=False, indent=1))
            print(slug, "params", len(eff["params"]), "presets",
                  len(eff["presets"]), "passes", len(eff["passes"]),
                  "issues", eff["x-compat"]["issues"])
