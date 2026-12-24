// Composite Brush - auto-key redesign (folder-direct edit;
// tools/batches/other_a.py is NOT synced and would revert this).
// Default: automatic subject cutout (GrabCut-style classical CV).
// Painted Selected/Unselected colours: optional refinement, or the
// classic painted-colour key when Auto Key is off.
// ---- aurea-plugins shared helpers (prepended to every pass) ----
// Colour: linear RGB, premultiplied alpha in/out; fx_straight/fx_out convert.
vec2 fx_px(vec2 q_uv) { return q_uv * aurea.region.zw; }
vec2 fx_uv(vec2 q_px) { return q_px / max(aurea.region.zw, vec2(1.0)); }
vec4 fx_src(vec2 q_uv) { return textureLod(aurea_source, q_uv, 0.0); }
vec4 fx_straight(vec4 q_c) { return aurea_unpremultiply(q_c); }
vec4 fx_out(vec4 q_c) { return aurea_premultiply(vec4(max(q_c.rgb, vec3(0.0)), clamp(q_c.a, 0.0, 1.0))); }
float fx_luma(vec3 q_c) { return aurea_luma(max(q_c, vec3(0.0))); }
vec3 fx_srgb(vec3 q_c) { return aurea_linear_to_srgb(max(q_c, vec3(0.0))); }
vec3 fx_lin(vec3 q_c) { return aurea_srgb_to_linear(max(q_c, vec3(0.0))); }
float fx_hash(vec2 q_p) { return aurea_hash(q_p); }
float fx_hash1(float q_p) { return aurea_hash(vec2(q_p, q_p * 1.37 + 11.1)); }
vec2 fx_hash2(vec2 q_p) { return aurea_hash2(q_p); }
float fx_noise(vec2 q_p) { return aurea_noise(q_p); }
float fx_fbm(vec2 q_p, int q_oct) { return aurea_fbm(q_p, q_oct); }
vec2 fx_rot(vec2 q_v, float q_a) { float q_c = cos(q_a); float q_s = sin(q_a); return vec2(q_c * q_v.x - q_s * q_v.y, q_s * q_v.x + q_c * q_v.y); }
// AE direction convention: 0 = up, clockwise, y down.
vec2 fx_dir(float q_a) { return vec2(sin(q_a), -cos(q_a)); }
float fx_inlayer(vec2 q_uv) {
    vec2 q_l = aurea_layer_uv(q_uv);
    return step(0.0, q_l.x) * step(q_l.x, 1.0) * step(0.0, q_l.y) * step(q_l.y, 1.0);
}
vec3 fx_rgb2hsv(vec3 q_c) {
    vec4 q_K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
    vec4 q_p = mix(vec4(q_c.bg, q_K.wz), vec4(q_c.gb, q_K.xy), step(q_c.b, q_c.g));
    vec4 q_q = mix(vec4(q_p.xyw, q_c.r), vec4(q_c.r, q_p.yzx), step(q_p.x, q_c.r));
    float q_d = q_q.x - min(q_q.w, q_q.y);
    return vec3(abs(q_q.z + (q_q.w - q_q.y) / (6.0 * q_d + 1e-6)), q_d / (q_q.x + 1e-6), q_q.x);
}
vec3 fx_hsv2rgb(vec3 q_c) {
    vec3 q_p = abs(fract(q_c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
    return q_c.z * mix(vec3(1.0), clamp(q_p - 1.0, 0.0, 1.0), q_c.y);
}
// Blend modes on straight-alpha linear colours. 0 Normal 1 Add 2 Multiply
// 3 Screen 4 Overlay 5 Soft Light 6 Hard Light 7 Darken 8 Lighten
// 9 Difference 10 Exclusion 11 Subtract
vec3 fx_blend(vec3 q_base, vec3 q_top, float q_mode) {
    int q_m = int(floor(q_mode + 0.5));
    if (q_m == 1) return q_base + q_top;
    if (q_m == 2) return q_base * q_top;
    if (q_m == 3) return q_base + q_top - q_base * q_top;
    if (q_m == 4) return mix(2.0 * q_base * q_top, 1.0 - 2.0 * (1.0 - q_base) * (1.0 - q_top), step(0.5, q_base));
    if (q_m == 5) return mix(q_base - (1.0 - 2.0 * q_top) * q_base * (1.0 - q_base),
                             q_base + (2.0 * q_top - 1.0) * (sqrt(max(q_base, 0.0)) - q_base), step(0.5, q_top));
    if (q_m == 6) return mix(2.0 * q_base * q_top, 1.0 - 2.0 * (1.0 - q_base) * (1.0 - q_top), step(0.5, q_top));
    if (q_m == 7) return min(q_base, q_top);
    if (q_m == 8) return max(q_base, q_top);
    if (q_m == 9) return abs(q_base - q_top);
    if (q_m == 10) return q_base + q_top - 2.0 * q_base * q_top;
    if (q_m == 11) return max(q_base - q_top, 0.0);
    return q_top;
}
vec4 fx_composite(vec4 q_top, vec4 q_bot, float q_mode) {
    vec4 q_t = fx_straight(q_top); vec4 q_b = fx_straight(q_bot);
    vec3 q_mixed = mix(q_t.rgb, fx_blend(q_b.rgb, q_t.rgb, q_mode), q_b.a);
    float q_al = q_t.a + q_b.a * (1.0 - q_t.a);
    return vec4(q_mixed * q_t.a + q_b.rgb * q_b.a * (1.0 - q_t.a), q_al);
}
// Golden-angle disc blur of the source, radius in layer px. q_taps <= 64.
vec4 fx_blur_src(vec2 q_uv, float q_radius_px, int q_taps) {
    if (q_radius_px < 0.5) return fx_src(q_uv);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * sqrt(max(q_t, 0.0));
        float q_w = exp(-2.2 * q_t);
        q_sum += fx_src(q_uv + fx_uv(vec2(cos(q_a), sin(q_a)) * q_r)) * q_w;
        q_wsum += q_w;
    }
    return q_sum / max(q_wsum, 1e-5);
}
// Same disc blur for an arbitrary sampler (previous pass).
vec4 fx_blur_tex(sampler2D q_s, vec2 q_uv, float q_radius_px, int q_taps) {
    if (q_radius_px < 0.5) return textureLod(q_s, q_uv, 0.0);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * sqrt(max(q_t, 0.0));
        float q_w = exp(-2.2 * q_t);
        q_sum += textureLod(q_s, q_uv + fx_uv(vec2(cos(q_a), sin(q_a)) * q_r), 0.0) * q_w;
        q_wsum += q_w;
    }
    return q_sum / max(q_wsum, 1e-5);
}
// Soft thresholded highlights (premultiplied), for glow/flare passes.
vec4 fx_bright(vec4 q_c, float q_thresh, float q_soft) {
    float q_l = fx_luma(q_c.rgb);
    float q_k = smoothstep(q_thresh, q_thresh + max(q_soft, 0.001), q_l);
    return q_c * q_k;
}
float fx_voronoi(vec2 q_p, out vec2 q_id, out float q_edge) {
    vec2 q_i = floor(q_p); vec2 q_f = fract(q_p);
    float q_f1 = 8.0; float q_f2 = 8.0; vec2 q_best = vec2(0.0);
    for (int q_y = -1; q_y <= 1; ++q_y) {
        for (int q_x = -1; q_x <= 1; ++q_x) {
            vec2 q_g = vec2(float(q_x), float(q_y));
            vec2 q_o = fx_hash2(q_i + q_g);
            vec2 q_r = q_g + q_o - q_f;
            float q_d = dot(q_r, q_r);
            if (q_d < q_f1) { q_f2 = q_f1; q_f1 = q_d; q_best = q_i + q_g; }
            else if (q_d < q_f2) { q_f2 = q_d; }
        }
    }
    q_id = q_best;
    q_edge = sqrt(max(q_f2, 0.0)) - sqrt(max(q_f1, 0.0));
    return sqrt(max(q_f1, 0.0));
}
vec3 own_sat(vec3 q_c, float q_amt) {
    return max(mix(vec3(fx_luma(q_c)), q_c, q_amt), vec3(0.0));
}
vec2 own_edge_uv(vec2 q_uv, float q_mode) {
    int q_m = int(floor(q_mode + 0.5));
    if (q_m == 1) return clamp(q_uv, vec2(0.001), vec2(0.999));
    if (q_m == 2) return fract(q_uv);
    if (q_m == 3) {
        vec2 q_w = mod(q_uv, vec2(2.0));
        return mix(q_w, vec2(2.0) - q_w, step(vec2(1.0), q_w));
    }
    return q_uv;
}
int own_taps(float q_q) {
    int q_i = int(floor(q_q + 0.5));
    if (q_i == 0) return 12;
    if (q_i == 1) return 24;
    if (q_i == 2) return 40;
    return 56;
}
// Perceptual Lab-like space (own approximation) for colour distances.
vec3 own_lab(vec3 q_lin) {
    vec3 q_s = fx_srgb(clamp(q_lin, vec3(0.0), vec3(1.5)));
    vec3 q_xyz = vec3(dot(q_s, vec3(0.4124, 0.3576, 0.1805)),
                      dot(q_s, vec3(0.2126, 0.7152, 0.0722)),
                      dot(q_s, vec3(0.0193, 0.1192, 0.9505)));
    q_xyz /= vec3(0.9505, 1.0, 1.089);
    vec3 q_f = mix(7.787 * q_xyz + vec3(0.1379),
                   pow(max(q_xyz, vec3(0.0)), vec3(0.3333)),
                   step(vec3(0.008856), q_xyz));
    return vec3(1.16 * q_f.y - 0.16, 5.0 * (q_f.x - q_f.y), 2.0 * (q_f.y - q_f.z));
}
vec2 own_cbcr(vec3 c){ vec3 s=fx_srgb(max(c,vec3(0.0)));
  float y=dot(s,vec3(0.299,0.587,0.114));
  return vec2((s.b-y)*0.564,(s.r-y)*0.713); }
float own_lab_dist2(vec3 q_a, vec3 q_b) {
    vec3 q_d = own_lab(q_a) - own_lab(q_b);
    q_d.x *= 0.65;
    return dot(q_d, q_d);
}
float own_skin(vec3 q_rgb) {
    vec3 q_hsv = fx_rgb2hsv(clamp(q_rgb, vec3(0.0), vec3(1.0)));
    float q_h = smoothstep(0.015, 0.05, q_hsv.x) * (1.0 - smoothstep(0.09, 0.15, q_hsv.x));
    float q_s = smoothstep(0.10, 0.28, q_hsv.y) * (1.0 - smoothstep(0.65, 0.9, q_hsv.y));
    float q_v = smoothstep(0.12, 0.3, q_hsv.z);
    return q_h * q_s * q_v;
}
float own_soft_knee(float q_x, float q_soft) {
    // 0 below 0, ~q_x above, smooth in between (softplus-like, own form).
    float q_s = max(q_soft, 0.0001);
    return q_s * log(max(1.0 + exp(clamp(q_x / q_s, -30.0, 30.0)), 1e-6));
}

// ---- Auto-key classical CV core (own maths; no AI model runs) ----
// CIE Lab (D65) scaled: L 0..1, a/b roughly +-0.5.
float cb_f(float t) {
    return t > 0.008856 ? pow(max(t, 0.0), 0.3333333) : 7.787 * t + 0.137931;
}
vec3 cb_lab(vec3 lin) {
    vec3 xyz = mat3(0.4124, 0.2126, 0.0193,
                    0.3576, 0.7152, 0.1192,
                    0.1805, 0.0722, 0.9505) * max(lin, vec3(0.0));
    vec3 f = vec3(cb_f(xyz.x / 0.95047), cb_f(xyz.y),
                  cb_f(xyz.z / 1.08883));
    return vec3((116.0 * f.y - 16.0) * 0.01,
                5.0 * (f.x - f.y), 2.0 * (f.y - f.z));
}
float cb_aspect() { return aurea.layer.x / max(aurea.layer.y, 1.0); }
float cb_sigmoid(float x) {
    return 1.0 / (1.0 + exp(-clamp(x, -18.0, 18.0)));
}
// Layer-space position (0..1 across the layer box, margin excluded).
vec2 cb_luv(vec2 uv) { return aurea_layer_uv(uv); }
vec2 cb_from_luv(vec2 luv) { return aurea_uv_from_layer(luv); }
vec3 cb_src_lab(vec2 uv) {
    return cb_lab(fx_straight(fx_src(uv)).rgb);
}
// Skin / face-tone prior: YCbCr skin-locus Gaussian (own fit).
float cb_skin(vec3 lin) {
    vec3 s = fx_srgb(clamp(lin, vec3(0.0), vec3(1.0)));
    float y = dot(s, vec3(0.299, 0.587, 0.114));
    vec2 cbcr = vec2((s.b - y) * 0.564, (s.r - y) * 0.713);
    vec2 dd = cbcr - vec2(-0.075, 0.095);
    vec2 ax = vec2(-0.6, 0.8);
    vec2 qq = vec2(dot(dd, ax), dot(dd, vec2(-ax.y, ax.x)))
            / vec2(0.085, 0.036);
    return clamp(exp(-dot(qq, qq) * 1.2)
                 * smoothstep(0.03, 0.16, y)
                 * (1.0 - smoothstep(0.92, 1.02, y)), 0.0, 1.0);
}
float cb_centre(vec2 uv) {
    vec2 rp = (cb_luv(uv) - vec2(0.5, 0.52)) * vec2(cb_aspect(), 1.0);
    return exp(-dot(rp, rp) * 2.4);
}
// Multi-component Gaussian colour model.  comps[i].xyz = Lab mean,
// comps[i].w = isotropic variance (weighted-Lab space); wts = priors.
float cb_gmm(vec3 lab, mat4 comps, vec4 wts) {
    vec3 axisW = vec3(1.0, 1.6, 1.6);
    float mx = -1e9;
    float terms[4];
    for (int i = 0; i < 4; ++i) {
        vec3 d = (lab - comps[i].xyz) * axisW;
        float variance = max(comps[i].w, 0.0008);
        float t = log(max(wts[i], 1e-5))
                - 0.5 * (dot(d, d) / variance + 3.0 * log(max(variance, 1e-6)));
        terms[i] = t;
        mx = max(mx, t);
    }
    float s = 0.0;
    for (int i = 0; i < 4; ++i) s += exp(terms[i] - mx);
    float t = mx + log(max(s, 1e-6));
    // Uniform outlier component: a colour neither model explains
    // (e.g. skin absent from the seed bins) must not be rejected
    // with astronomical confidence by narrow Gaussians.
    float floorT = -3.8;
    return floorT + log(max(1.0 + exp(clamp(t - floorT, -20.0, 20.0)), 1e-6));
}
// Background model: one trimmed Gaussian per frame side, sampled on a
// two-deep border ring in layer space.  Trimming + skin/alpha
// down-weighting keep a subject touching an edge from poisoning it.
void cb_border_model(out mat4 comps, out vec4 wts) {
    float inset = clamp(autoBorderInset * 0.01, 0.002, 0.20);
    float depth2 = inset * 2.4 + 0.012;
    for (int side = 0; side < 4; ++side) {
        vec4 samples[8];
        float alphas[8];
        vec3 mean = vec3(0.0);
        for (int i = 0; i < 8; ++i) {
            float t = 0.12 + float(i / 2) * 0.26;
            float dep = (i - (i / 2) * 2 == 0) ? inset : depth2;
            vec2 p;
            if (side == 0) p = vec2(t, dep);
            else if (side == 1) p = vec2(t, 1.0 - dep);
            else if (side == 2) p = vec2(dep, t);
            else p = vec2(1.0 - dep, t);
            vec4 s = fx_straight(fx_src(cb_from_luv(p)));
            samples[i] = vec4(cb_lab(s.rgb), cb_skin(s.rgb));
            alphas[i] = s.a;
            mean += samples[i].xyz;
        }
        mean *= 0.125;
        vec3 sum = vec3(0.0); float wsum = 0.0; float variance = 0.0;
        for (int i = 0; i < 8; ++i) {
            vec3 d = (samples[i].xyz - mean) * vec3(1.0, 1.6, 1.6);
            float w = (exp(-dot(d, d) * 18.0) + 0.04)
                    * (1.0 - 0.55 * samples[i].w)
                    * (0.15 + 0.85 * alphas[i]);
            sum += samples[i].xyz * w; wsum += w;
            variance += min(dot(d, d), 0.05) * w;
        }
        comps[side] = vec4(sum / max(wsum, 1e-5),
                           clamp(variance / max(wsum, 1e-5) * 0.7
                                 + 0.004, 0.004, 0.035));
        wts[side] = 0.25;
    }
}
vec3 cb_centre_lab() {
    vec2 c = cb_from_luv(vec2(0.5, 0.5));
    vec3 sum = cb_src_lab(c) * 2.0;
    sum += cb_src_lab(c + fx_uv(vec2(8.0, 0.0)));
    sum += cb_src_lab(c - fx_uv(vec2(8.0, 0.0)));
    sum += cb_src_lab(c + fx_uv(vec2(0.0, 8.0)));
    sum += cb_src_lab(c - fx_uv(vec2(0.0, 8.0)));
    return sum / 6.0;
}
// Foreground model: centre/saliency/skin-weighted grid samples binned
// into dark / mid / bright / skin components (second-moment variance).
void cb_models(out mat4 fg, out vec4 fgW, out mat4 bg, out vec4 bgW) {
    cb_border_model(bg, bgW);
    vec3 bgMean = (bg[0].xyz + bg[1].xyz + bg[2].xyz + bg[3].xyz) * 0.25;
    vec3 binMean[4]; float binSq[4]; float binW[4];
    for (int i = 0; i < 4; ++i) {
        binMean[i] = vec3(0.0); binSq[i] = 0.0; binW[i] = 0.0;
    }
    float centreK = mix(0.8, 4.2, clamp(autoCenterPrior * 0.01, 0.0, 1.0));
    float skinK = 0.4 + autoSkinPrior * 0.02;
    vec3 axisW = vec3(1.0, 1.6, 1.6);
    for (int idx = 0; idx < 45; ++idx) {
        {
            vec2 g; float wMul = 1.0;
            if (idx < 36) {
                g = (vec2(float(idx - (idx / 6) * 6), float(idx / 6))
                     + 0.5) / 6.0;
            } else {
                // Denser mini-grid over the head/shoulders zone so
                // skin/hair colours seed the model even when the
                // coarse grid steps over the head.
                int j = idx - 36;
                g = vec2(0.5, 0.40)
                  + vec2(float(j - (j / 3) * 3) - 1.0,
                         float(j / 3) - 1.0) * vec2(0.09, 0.11);
                wMul = 1.6;
            }
            vec4 s = fx_straight(fx_src(cb_from_luv(g)));
            vec3 lab = cb_lab(s.rgb);
            vec2 rp = (g - vec2(0.5, 0.52)) * vec2(cb_aspect(), 1.0);
            float skin = cb_skin(s.rgb);
            vec3 dBg = (lab - bgMean) * axisW;
            float w = wMul * exp(-dot(rp, rp) * centreK)
                    * (0.25 + skin * skinK)
                    * (0.12 + 0.88 * clamp(length(dBg) * 2.0, 0.0, 1.0))
                    * s.a;
            int bin = skin > 0.4 ? 3
                    : (lab.x < 0.34 ? 0 : (lab.x < 0.62 ? 1 : 2));
            vec3 wl = lab * axisW;
            binMean[bin] += lab * w;
            binSq[bin] += dot(wl, wl) * w;
            binW[bin] += w;
        }
    }
    float totW = 0.0;
    for (int i = 0; i < 4; ++i) totW += binW[i];
    for (int i = 0; i < 4; ++i) {
        if (binW[i] > 0.01) {
            vec3 m = binMean[i] / ((binW[i]) + 1e-6);
            vec3 wm = m * axisW;
            float var = (binSq[i] / ((binW[i]) + 1e-6) - dot(wm, wm)) * 0.50
                      + 0.012;
            fg[i] = vec4(m, clamp(var, 0.012, 0.09));
            fgW[i] = binW[i] / max(totW, 1e-5);
        } else {
            fg[i] = vec4(cb_centre_lab(), 0.03);
            fgW[i] = 0.02;
        }
    }
    // A foreground component whose colour the border model already
    // explains is background leakage into the seed grid, not subject
    // evidence: suppress its prior (centre/skin priors and label
    // propagation still rescue a subject wearing background colours).
    for (int i = 0; i < 4; ++i) {
        float bestD = 1e9;
        for (int j = 0; j < 4; ++j) {
            vec3 d = (fg[i].xyz - bg[j].xyz) * axisW;
            bestD = min(bestD, dot(d, d));
        }
        fgW[i] *= mix(0.12, 1.0, smoothstep(0.002, 0.03, bestD));
    }
    float totF = fgW.x + fgW.y + fgW.z + fgW.w;
    fgW /= max(totF, 1e-5);
}
// Saliency: centre prior + multi-scale centre-surround contrast +
// colour uniqueness vs the frame mean + skin prior.  Returns 0..1.
float cb_saliency(vec2 uv, vec3 lab, vec3 lin) {
    vec3 nearS = vec3(0.0); vec3 farS = vec3(0.0);
    for (int i = 0; i < 8; ++i) {
        float a = float(i) * 0.78539816;
        vec2 dir = vec2(cos(a), sin(a));
        nearS += cb_src_lab(uv + fx_uv(dir * 18.0));
        farS += cb_src_lab(uv + fx_uv(dir * 56.0));
    }
    nearS *= 0.125; farS *= 0.125;
    vec3 axisW = vec3(1.0, 1.6, 1.6);
    float contrast = length((lab - nearS) * axisW) * 1.5
                   + length((nearS - farS) * axisW) * 1.1;
    vec3 gMean = vec3(0.0);
    for (int gy = 0; gy < 4; ++gy) {
        for (int gx = 0; gx < 4; ++gx) {
            vec2 g = (vec2(float(gx), float(gy)) + 0.5) * 0.25;
            gMean += cb_src_lab(cb_from_luv(g));
        }
    }
    gMean *= 0.0625;
    float uniq = length((lab - gMean) * axisW);
    float centre = cb_centre(uv);
    float skin = cb_skin(lin);
    float sal = contrast * 0.85 + uniq * 0.55 + skin * 0.38;
    sal = sal * (0.45 + 0.85 * centre) + centre * 0.16 + skin * 0.10;
    return clamp(sal, 0.0, 1.0);
}
float cb_auto_scale() {
    float tolK = mix(1.8, 0.5, clamp(autoBgTolerance * 0.01, 0.0, 1.0));
    float colK = mix(0.55, 1.45,
                     clamp(autoColorSensitivity * 0.01, 0.0, 1.0));
    float precK = mix(0.75, 1.35, clamp(precisionAmt * 0.01, 0.0, 1.0));
    return tolK * colK * precK;
}
float cb_prior_logit(vec2 uv, vec3 rgb, float sal) {
    float logit = (sal - 0.42) * (0.5 + autoSaliency * 0.016);
    logit += (cb_centre(uv) - 0.45) * autoCenterPrior * 0.034;
    float skin = cb_skin(rgb);
    logit += skin * autoSkinPrior * 0.026;
    vec2 luv = cb_luv(uv);
    float edgeDist = min(min(luv.x, 1.0 - luv.x) * cb_aspect(),
                         min(luv.y, 1.0 - luv.y));
    logit -= (1.0 - smoothstep(0.0, 0.10, edgeDist))
           * (0.4 + autoCenterPrior * 0.01) * (1.0 - 0.7 * skin);
    logit += autoSubjectBias * 0.03;
    return logit;
}
// Classic painted-colour logit: signed Selected/Unselected colour
// distance (Lab + CbCr blend), steepness from Precision / Matte Type
// exactly as the original single-pass key behaved.
float cb_painted_logit(vec3 rgb) {
    vec3 pos[4]; vec3 neg[4]; float pw[4]; float nw[4];
    pos[0] = positive1.rgb; pos[1] = positive2.rgb;
    pos[2] = positive3.rgb; pos[3] = positive4.rgb;
    neg[0] = negative1.rgb; neg[1] = negative2.rgb;
    neg[2] = negative3.rgb; neg[3] = negative4.rgb;
    pw[0] = 1.0; pw[1] = positive2Weight * 0.01;
    pw[2] = positive3Weight * 0.01; pw[3] = positive4Weight * 0.01;
    nw[0] = 1.0; nw[1] = negative2Weight * 0.01;
    nw[2] = negative3Weight * 0.01; nw[3] = negative4Weight * 0.01;
    float dPos = 3.0; float dNeg = 3.0;
    float ck = chromaKeyAmt * 0.01;
    for (int i = 0; i < 4; ++i) {
        if (pw[i] > 0.01) {
            float lab = sqrt(max(own_lab_dist2(rgb, pos[i]), 0.0));
            float chr = length(own_cbcr(rgb) - own_cbcr(pos[i])) * 2.4
                      + abs(fx_luma(rgb) - fx_luma(pos[i])) * 0.35;
            dPos = min(dPos, mix(lab, chr, ck) / max(pw[i], 0.05));
        }
        if (nw[i] > 0.01) {
            float lab = sqrt(max(own_lab_dist2(rgb, neg[i]), 0.0));
            float chr = length(own_cbcr(rgb) - own_cbcr(neg[i])) * 2.4
                      + abs(fx_luma(rgb) - fx_luma(neg[i])) * 0.35;
            dNeg = min(dNeg, mix(lab, chr, ck) / max(nw[i], 0.05));
        }
    }
    int mt = int(floor(matteType + 0.5));
    float soft = 0.13;
    if (mt == 0) soft = 0.035;
    if (mt == 1) soft = 0.09;
    if (mt == 2) soft = 0.20;
    if (mt == 3) soft = 0.34;
    if (mt == 4) soft = 0.13;
    float logit = (dNeg - dPos) * precisionAmt * 0.018 / soft;
    return clamp(logit, -6.0, 6.0);
}
// Painted contribution: full classic key when Auto Key is off, a
// bounded refinement term when it is on (never overrides the model).
float cb_painted_part(vec3 rgb) {
    bool usePainted = usePaintedColors > 0.5 || autoKey < 0.5;
    if (!usePainted) return 0.0;
    float k = paintedStrength * 0.01 * (autoKey > 0.5 ? 0.32 : 1.0);
    return cb_painted_logit(rgb) * k;
}
// GrabCut EM re-fit: one soft-assignment step over a layer grid,
// FG/BG means/variances/priors re-estimated from the current matte
// (seed models kept as pseudo-counts against drift), then this
// pixel's log-likelihood ratio is returned.
float cb_refit_logit(vec2 uv, sampler2D field, mat4 fg0, vec4 fgW0,
                     mat4 bg0, vec4 bgW0) {
    vec3 axisW = vec3(1.0, 1.6, 1.6);
    vec3 fgMean[4]; vec3 bgMean[4];
    float fgVar[4]; float bgVar[4];
    float fgW[4]; float bgW[4];
    for (int i = 0; i < 4; ++i) {
        fgMean[i] = fg0[i].xyz * 2.5; fgVar[i] = fg0[i].w * 2.5;
        fgW[i] = 2.5 * fgW0[i] * 4.0;
        bgMean[i] = bg0[i].xyz * 2.5; bgVar[i] = bg0[i].w * 2.5;
        bgW[i] = 2.5 * bgW0[i] * 4.0;
    }
    for (int gy = 0; gy < 9; ++gy) {
        for (int gx = 0; gx < 9; ++gx) {
            vec2 g = (vec2(float(gx), float(gy)) + 0.5) / 9.0;
            float m = textureLod(field, cb_from_luv(g), 0.0).r;
            vec3 lab = cb_src_lab(cb_from_luv(g));
            float respF[4]; float respB[4];
            float sumF = 0.0; float sumB = 0.0;
            for (int i = 0; i < 4; ++i) {
                vec3 dF = (lab - fg0[i].xyz) * axisW;
                respF[i] = fgW0[i]
                    * exp(-dot(dF, dF) / (2.0 * max(fg0[i].w, 0.001)));
                sumF += respF[i];
                vec3 dB = (lab - bg0[i].xyz) * axisW;
                respB[i] = bgW0[i]
                    * exp(-dot(dB, dB) / (2.0 * max(bg0[i].w, 0.001)));
                sumB += respB[i];
            }
            for (int i = 0; i < 4; ++i) {
                float wf = m * respF[i] / max(sumF, 1e-9);
                float wb = (1.0 - m) * respB[i] / max(sumB, 1e-9);
                vec3 dF = (lab - fg0[i].xyz) * axisW;
                vec3 dB = (lab - bg0[i].xyz) * axisW;
                fgMean[i] += lab * wf; fgVar[i] += dot(dF, dF) * wf;
                fgW[i] += wf;
                bgMean[i] += lab * wb; bgVar[i] += dot(dB, dB) * wb;
                bgW[i] += wb;
            }
        }
    }
    mat4 fg; mat4 bg; vec4 fw; vec4 bw;
    float totF = 0.0; float totB = 0.0;
    for (int i = 0; i < 4; ++i) { totF += fgW[i]; totB += bgW[i]; }
    for (int i = 0; i < 4; ++i) {
        fg[i] = vec4(fgMean[i] / max(fgW[i], 1e-5),
                     clamp(fgVar[i] / max(fgW[i], 1e-5) * 0.55 + 0.004,
                           0.006, 0.09));
        bg[i] = vec4(bgMean[i] / max(bgW[i], 1e-5),
                     clamp(bgVar[i] / max(bgW[i], 1e-5) * 0.55 + 0.004,
                           0.006, 0.09));
        fw[i] = fgW[i] / max(totF, 1e-5);
        bw[i] = bgW[i] / max(totB, 1e-5);
    }
    return cb_gmm(cb_src_lab(uv), fg, fw)
         - cb_gmm(cb_src_lab(uv), bg, bw);
}
// Potts mean-field propagation (graph-cut smoothness, approximated):
// neighbours vote with bilateral colour weights, so labels flood
// along similar-colour regions and stop at real edges.
// Field layout: R matte, G unary logit encoded logit/9.6+0.5,
// B saliency.
vec4 cb_propagate(vec2 uv, sampler2D field, float radiusPx,
                  float lambda) {
    vec4 centre = textureLod(field, uv, 0.0);
    float unary = (centre.g - 0.5) * 9.6;
    vec3 lab0 = cb_src_lab(uv);
    float msg = 0.0; float wsum = 0.0;
    for (int i = 0; i < 12; ++i) {
        float t = (float(i) + 0.5) / 12.0;
        float a = float(i) * 2.39996323;
        vec2 suv = uv + fx_uv(vec2(cos(a), sin(a)) * radiusPx * sqrt(max(t, 0.0)));
        float m = textureLod(field, suv, 0.0).r;
        vec3 d = (cb_src_lab(suv) - lab0) * vec3(1.0, 1.6, 1.6);
        float w = exp(-2.0 * t) * exp(-dot(d, d) / 0.018);
        msg += w * (2.0 * m - 1.0); wsum += w;
    }
    msg /= max(wsum, 1e-5);
    int refine = int(floor(autoEdgeRefine + 0.5));
    float patchK = refine == 2 ? 1.0 : (refine == 1 ? 0.35 : 0.0);
    float uncertain = 1.0 - abs(2.0 * centre.r - 1.0);
    float lam = lambda * mix(1.0, 0.35 + 1.3 * uncertain, patchK);
    float unaryScale = 1.0 - 0.08 * clamp(lambda * 0.4, 0.0, 1.0);
    float logit = unary * unaryScale + lam * msg;
    return vec4(cb_sigmoid(logit), centre.g, centre.b, 1.0);
}
// Guided-filter matte refinement at full res + local FG/BG colours
// (decontamination against the *local* background, not frame corners).
float cb_guided(vec2 uv, sampler2D field, float radiusPx, float eps,
                int taps, out vec3 fgCol, out vec3 bgCol) {
    vec4 orig = fx_straight(fx_src(uv));
    float guide0 = fx_luma(orig.rgb);
    float matte0 = textureLod(field, uv, 0.0).r;
    float sumM = matte0 * 2.0; float sumG = guide0 * 2.0;
    float sumGG = guide0 * guide0 * 2.0;
    float sumGM = guide0 * matte0 * 2.0; float wsum = 2.0;
    vec3 fgSum = orig.rgb * matte0; float fgW = matte0;
    vec3 bgSum = orig.rgb * (1.0 - matte0); float bgW = 1.0 - matte0;
    for (int i = 0; i < 40; ++i) {
        if (i >= taps) break;
        float t = (float(i) + 0.5) / float(taps);
        float a = float(i) * 2.39996323;
        vec2 suv = uv + fx_uv(vec2(cos(a), sin(a)) * radiusPx * sqrt(max(t, 0.0)));
        vec4 s = fx_straight(fx_src(suv));
        float sm = textureLod(field, suv, 0.0).r;
        float dc = length(fx_srgb(s.rgb) - fx_srgb(orig.rgb));
        float w = exp(-2.2 * t) * exp(-dc * dc / 0.016);
        float g = fx_luma(s.rgb);
        sumM += sm * w; sumG += g * w;
        sumGG += g * g * w; sumGM += g * sm * w; wsum += w;
        fgSum += s.rgb * sm * w; fgW += sm * w;
        bgSum += s.rgb * (1.0 - sm) * w; bgW += (1.0 - sm) * w;
    }
    float meanM = sumM / wsum; float meanG = sumG / wsum;
    float varG = max(sumGG / wsum - meanG * meanG, 0.0);
    float covGM = sumGM / wsum - meanG * meanM;
    float slope = covGM / (varG + eps);
    fgCol = fgSum / max(fgW, 1e-5);
    bgCol = bgSum / max(bgW, 1e-5);
    return clamp(meanM + slope * (guide0 - meanG), 0.0, 1.0);
}
// Decontaminate + despill edge pixels against the local background.
// Guarded to matte > 0 so background pixels are never unmixed.
vec3 cb_decontaminate(vec3 rgb, float matte, vec3 bgCol,
                      float decontamK, float despillK) {
    vec3 fg = rgb;
    float edgeK = (1.0 - smoothstep(0.35, 0.97, matte))
                * smoothstep(0.02, 0.18, matte);
    if (decontamK > 0.003 && matte > 0.02) {
        vec3 unmixed = (rgb - bgCol * (1.0 - matte)) / max(matte, 0.08);
        fg = mix(rgb, clamp(unmixed, vec3(0.0), vec3(1.6)),
                 decontamK * edgeK);
    }
    float spillK = edgeK * despillK;
    if (bgCol.g >= bgCol.b && bgCol.g >= bgCol.r)
        fg.g = min(fg.g, mix(fg.g, (fg.r + fg.b) * 0.5, spillK));
    else if (bgCol.b >= bgCol.r)
        fg.b = min(fg.b, mix(fg.b, (fg.r + fg.g) * 0.5, spillK));
    else if (bgCol.r >= bgCol.g)
        fg.r = min(fg.r, mix(fg.r, (fg.g + fg.b) * 0.5, spillK));
    return fg;
}

vec4 own_effect_main(vec2 uv) {
    vec4 src = fx_straight(fx_src(uv));
    float raw = textureLod(fxe, uv, 0.0).r;
    int refine = int(floor(autoEdgeRefine + 0.5));
    int mt = int(floor(matteType + 0.5));
    int taps = refine == 0 ? 14 : (refine == 1 ? 24 : 36);
    float eps = mt == 3 ? 0.0006 : (mt == 0 ? 0.006 : 0.002);
    if (refine == 2) eps *= 0.5;
    if (refine == 0) eps *= 2.5;
    float radius = clamp(2.5 + matteBlur * 2.0, 2.5, 26.0);
    vec3 fgLocal; vec3 bgLocal;
    float guided = cb_guided(uv, fxe, radius, eps, taps,
                             fgLocal, bgLocal);
    float guidedK = refine == 0 ? 0.5 : (refine == 1 ? 0.85 : 0.95);
    if (mt == 0) guidedK *= 0.6;
    float matte = mix(raw, guided, guidedK);
    // Hair / fine detail: local luma detail pushes mid-matte pixels
    // toward the side their texture belongs to.
    float localMean = 0.0;
    for (int i = 0; i < 4; ++i) {
        float a = float(i) * 1.5707963 + 0.78539816;
        localMean += fx_luma(fx_straight(fx_src(
            uv + fx_uv(vec2(cos(a), sin(a)) * 2.5))).rgb);
    }
    localMean *= 0.25;
    float detail = fx_luma(src.rgb) - localMean;
    float edgeBand0 = matte * (1.0 - matte) * 4.0;
    matte = clamp(matte + detail * autoHairDetail * 0.016 * edgeBand0
                        + abs(detail) * autoHairDetail * 0.003
                          * edgeBand0,
                  0.0, 1.0);
    // Matte blur / choke by ring sampling the propagated field.
    float ringR = max(matteBlur, abs(matteChoke));
    if (ringR > 0.5) {
        float acc = matte; float mn = matte; float mx = matte;
        for (int i = 0; i < 8; ++i) {
            float a = float(i) * 0.78539816
                    + fx_hash1(float(seed)) * 0.4;
            float om = textureLod(fxe,
                uv + fx_uv(vec2(cos(a), sin(a)) * ringR), 0.0).r;
            acc += om; mn = min(mn, om); mx = max(mx, om);
        }
        float acc2 = 0.0;
        for (int i = 0; i < 8; ++i) {
            float a2 = float(i) * 0.78539816 + 0.39;
            acc2 += textureLod(fxe,
                uv + fx_uv(vec2(cos(a2), sin(a2)) * ringR * 2.2),
                0.0).r;
        }
        float blurred = mix(acc / 9.0, acc2 / 8.0, 0.35);
        if (matteBlur > 0.5)
            matte = mix(matte, blurred,
                        clamp(matteBlur / 14.0, 0.0, 0.8));
        if (matteChoke > 0.5)
            matte = mix(matte, mn, clamp(matteChoke / 14.0, 0.0, 1.0));
        if (matteChoke < -0.5)
            matte = mix(matte, mx, clamp(-matteChoke / 14.0, 0.0, 1.0));
    }
    float lo = matteLowLevel * 0.01;
    float hi = max(matteHighLevel * 0.01, lo + 0.01);
    matte = clamp((matte - lo) / (((hi - lo)) + 1e-6), 0.0, 1.0);
    if (mt == 0) matte = pow(clamp(matte, 0.0, 1.0), hardMatteGamma);
    if (mt == 3) matte = matte * matte * (3.0 - 2.0 * matte);
    if (optimizeSoften > 0.5)
        matte = matte * matte * (3.0 - 2.0 * matte);
    if (keySoftness > 0.5) {
        float ks = keySoftness * 0.01;
        matte = mix(matte,
                    smoothstep(0.5 - ks * 0.5, 0.5 + ks * 0.5, matte),
                    ks * 0.8);
    }
    // Brush area: selection only counts where the user painted
    // (in Auto Key it acts as a garbage matte).
    float bd = length((uv - brushCenter) * vec2(1.0, 0.85)) * 1.6;
    float br = brushRadius * 0.01;
    float area = 1.0 - smoothstep(br, br + brushFeather * 0.01 + 0.01,
                                  bd);
    matte *= area;
    if (temporalMatte > 0.5) {
        vec4 hist = fx_straight(textureLod(aurea_history, uv, 0.0));
        if (hist.a > 0.01) {
            float similar = exp(-length(hist.rgb - src.rgb) * 6.0);
            float prevApprox = clamp(raw
                + (fx_luma(hist.rgb) - fx_luma(src.rgb)) * 0.5,
                0.0, 1.0);
            matte = mix(matte, prevApprox,
                        temporalMatte * 0.01 * 0.55 * similar);
        }
    }
    if (matteInvert > 0.5) matte = 1.0 - matte;
    matte *= fx_inlayer(uv);
    // Edge colour cleanup against the local background (despill +
    // decontamination on by default; interior untouched).
    vec3 clean = cb_decontaminate(src.rgb, matte, bgLocal,
                                  autoDecontaminate * 0.01,
                                  despillAmount * 0.01);
    vec3 hsv = fx_rgb2hsv(clamp(clean, vec3(0.0), vec3(1.0)));
    vec3 thsv = fx_rgb2hsv(clamp(transferColor.rgb, vec3(0.0),
                                 vec3(1.0)));
    int tm = int(floor(transferMode + 0.5));
    vec3 transferred = clean;
    float alpha = src.a;
    if (tm == 0) {
        transferred = fx_hsv2rgb(vec3(thsv.x,
            clamp(hsv.y * thsv.y * 2.0, 0.0, 1.0),
            clamp(hsv.z * thsv.z * 2.0, 0.0, 1.5)));
    } else if (tm == 1) {
        transferred = fx_hsv2rgb(vec3(thsv.x, hsv.y, hsv.z));
    } else if (tm == 2) {
        transferred = fx_hsv2rgb(vec3(hsv.x, thsv.y, hsv.z));
    } else if (tm == 3) {
        transferred = clean * (fx_luma(transferColor.rgb) * 2.0);
    } else if (tm == 4) {
        transferred = transferColor.rgb;
    } else if (tm == 5) {
        alpha = clamp(src.a + matte * (1.0 - src.a), 0.0, 1.0);
    } else if (tm == 6) {
        alpha = src.a * (1.0 - matte);
    } else if (tm == 7) {
        alpha = src.a * matte;
    } else if (tm == 8 || tm == 9) {
        transferred = src.rgb;
        if (tm == 9) alpha = src.a;
    }
    vec3 result = mix(src.rgb, transferred, matte);
    if (tm == 5 || tm == 7)
        result = mix(src.rgb, clean, smoothstep(0.05, 0.6, matte));
    if (tm == 6) {
        float eb = matte * (1.0 - matte) * 4.0;
        result = mix(src.rgb, clean, eb * 0.5);
    }
    float edgeBand = matte * (1.0 - matte) * 4.0;
    if (spillReplaceAmt > 0.5) {
        result = mix(result,
                     spillReplaceColor.rgb
                         * (0.25 + fx_luma(result) * 1.4),
                     spillReplaceAmt * 0.01 * edgeBand * 0.5);
    }
    if (edgeColorAmount > 0.5) {
        vec3 desat = own_sat(result, 1.0 - edgeColorAmount * 0.004);
        result = mix(result, desat, edgeBand * 0.7);
    }
    int view = int(floor(viewMode + 0.5));
    if (view == 1) { result = vec3(matte); alpha = 1.0; }
    if (view == 2) {
        result = mix(src.rgb, overlayColor.rgb, matte * 0.65);
        alpha = max(src.a, matte * 0.65);
    }
    vec4 outCol = fx_out(vec4(max(result, vec3(0.0)),
                              clamp(alpha, 0.0, 1.0)));
    return mix(fx_src(uv), outCol, clamp(amount * 0.01, 0.0, 1.0));
}

// ---- v3 extension layer (Detail / Colour Ext / Matte / Output) ----
vec4 own_ext_main(vec2 uv) {
    vec2 q_p = uv - vec2(0.5);
    if (showExtOutput > 0.5) {
        q_p = fx_rot(q_p, -extRotation) / max(extScale * 0.01, 0.01);
        int q_flip = int(floor(extFlip + 0.5));
        if (q_flip == 1) q_p.x = -q_p.x;
        else if (q_flip == 2) q_p.y = -q_p.y;
        else if (q_flip == 3) q_p = -q_p;
        q_p += extOffset - vec2(0.5);
    }
    vec2 q_suv = q_p + vec2(0.5);
    if (showExtOutput > 0.5 && extPixelate > 1.01) {
        vec2 q_px = fx_px(q_suv);
        q_suv = fx_uv((floor(q_px / extPixelate) + 0.5) * extPixelate);
    }
    vec4 q_c = fx_straight(own_effect_main(q_suv));
    if (showExtOutput > 0.5 && extCaAmount > 0.01) {
        vec2 q_ca = fx_dir(extCaAngle) * extCaAmount;
        vec4 q_r = fx_straight(own_effect_main(q_suv + fx_uv(q_ca)));
        vec4 q_b = fx_straight(own_effect_main(q_suv - fx_uv(q_ca)));
        q_c = vec4(q_r.r, q_c.g, q_b.b, q_c.a);
    }
    vec4 q_src = fx_straight(fx_src(q_suv));
    if (showExtDetail > 0.5) {
        float q_protect = 1.0 - own_skin(q_src.rgb) * extDetailProtect * 0.01;
        float q_r = max(extSharpenRadius, 0.5);
        vec3 q_blur = (fx_straight(fx_src(q_suv + fx_uv(vec2(q_r, 0.0)))).rgb +
                       fx_straight(fx_src(q_suv - fx_uv(vec2(q_r, 0.0)))).rgb +
                       fx_straight(fx_src(q_suv + fx_uv(vec2(0.0, q_r)))).rgb +
                       fx_straight(fx_src(q_suv - fx_uv(vec2(0.0, q_r)))).rgb) * 0.25;
        vec3 q_hp = q_src.rgb - q_blur;
        float q_gate = smoothstep(extSharpenThresh * 0.002,
                                  extSharpenThresh * 0.002 + 0.05,
                                  length(q_hp));
        q_c.rgb += q_hp * extSharpen * 0.01 * q_gate * q_c.a * q_protect;
        float q_cr = max(extClarityRadius, 1.0);
        vec3 q_cblur = (fx_straight(fx_src(q_suv + fx_uv(vec2(q_cr, 0.0)))).rgb +
                        fx_straight(fx_src(q_suv - fx_uv(vec2(q_cr, 0.0)))).rgb +
                        fx_straight(fx_src(q_suv + fx_uv(vec2(0.0, q_cr)))).rgb +
                        fx_straight(fx_src(q_suv - fx_uv(vec2(0.0, q_cr)))).rgb) * 0.25;
        float q_mid = clamp(1.0 - abs(clamp(fx_luma(q_c.rgb), 0.0, 1.0) - 0.5) * 1.6,
                            0.0, 1.0);
        q_c.rgb += (q_src.rgb - q_cblur) * extClarity * 0.01 * q_mid
                   * q_c.a * q_protect;
        float q_gx = fx_luma(fx_straight(fx_src(q_suv + fx_uv(vec2(2.0, 0.0)))).rgb)
                   - fx_luma(fx_straight(fx_src(q_suv - fx_uv(vec2(2.0, 0.0)))).rgb);
        float q_gy = fx_luma(fx_straight(fx_src(q_suv + fx_uv(vec2(0.0, 2.0)))).rgb)
                   - fx_luma(fx_straight(fx_src(q_suv - fx_uv(vec2(0.0, 2.0)))).rgb);
        float q_edge = clamp(length(vec2(q_gx, q_gy)) * 2.2, 0.0, 1.0);
        float q_eg = smoothstep(extEdgeThresh * 0.01,
                                extEdgeThresh * 0.01 + 0.35, q_edge);
        q_c.rgb += extEdgeColor.rgb * q_eg * extEdgeGlow * 0.01 * q_protect;
        float q_tex = fx_fbm(fx_px(q_suv) / max(extTextureScale, 0.5)
                             + float(seed) * 0.61, 3) - 0.5;
        q_c.rgb += q_hp * q_tex * extTexture * 0.02 * q_c.a * q_protect;
    }
    if (showExtColor > 0.5) {
        float q_lum = fx_luma(q_c.rgb);
        float q_sat = clamp(length(q_c.rgb - vec3(q_lum)) * 2.4, 0.0, 1.0);
        q_c.rgb = vec3(q_lum) + (q_c.rgb - vec3(q_lum))
                  * (1.0 + extVibrance * 0.01 * (1.0 - q_sat));
        float q_lo = extBlackPoint * 0.01;
        float q_hi = max(extWhitePoint * 0.01, q_lo + 0.05);
        q_c.rgb = clamp((q_c.rgb - vec3(q_lo)) / max((q_hi - q_lo), 1e-6), 0.0, 4.0);
        float q_bal = extSplitBalance * 0.005;
        float q_sh = clamp(1.0 - q_lum * 2.0 + q_bal, 0.0, 1.0);
        float q_hl = clamp(q_lum * 2.0 - 1.0 + q_bal, 0.0, 1.0);
        q_c.rgb = mix(q_c.rgb, extShadowTint.rgb * (0.25 + q_lum * 1.4),
                      q_sh * extShadowTintAmt * 0.01);
        q_c.rgb = mix(q_c.rgb, extHighlightTint.rgb * (0.25 + q_lum * 1.1),
                      q_hl * extHighlightTintAmt * 0.01);
        int q_mix = int(floor(extChannelMix + 0.5));
        if (q_mix == 1) q_c.rgb = q_c.bgr;
        else if (q_mix == 2) q_c.rgb = q_c.grb;
        else if (q_mix == 3) q_c.rgb = q_c.rbg;
        else if (q_mix == 4) q_c.rgb = vec3(q_c.r);
        else if (q_mix == 5) q_c.rgb = vec3(q_c.g);
        else if (q_mix == 6) q_c.rgb = vec3(q_c.b);
        q_c.rgb = mix(q_c.rgb, vec3(0.18) + q_c.rgb * 0.72, extFade * 0.01);
        q_c.rgb = pow(max(q_c.rgb, vec3(0.0)), vec3(exp(extDensity * 0.008)));
        q_c.rgb = mix(q_c.rgb,
                      q_c.rgb * q_c.rgb * (3.0 - 2.0 * clamp(q_c.rgb, 0.0, 1.0)),
                      extFilmToe * 0.01 * (1.0 - smoothstep(0.0, 0.5, q_lum)));
        q_c.rgb = mix(q_c.rgb, q_c.rgb / (((q_c.rgb + vec3(0.45))) + 1e-6) * 1.45,
                      extFilmShoulder * 0.01 * smoothstep(0.5, 1.0, q_lum));
    }
    if (showExtMatte > 0.5) {
        float q_a = pow(clamp(q_c.a, 0.0, 1.0),
                        1.0 / max(extAlphaGamma, 0.05)) * extAlphaGain * 0.01;
        float q_rad = abs(extAlphaChoke) + extAlphaFeather;
        if (q_rad > 0.01) {
            vec2 q_o = fx_uv(vec2(q_rad, q_rad));
            float q_nb = (fx_src(q_suv + q_o).a + fx_src(q_suv - q_o).a +
                          fx_src(q_suv + vec2(q_o.x, -q_o.y)).a +
                          fx_src(q_suv + vec2(-q_o.x, q_o.y)).a) * 0.25;
            float q_target = extAlphaChoke > 0.0
                ? min(q_a, q_nb * extAlphaGain * 0.01)
                : max(q_a, q_nb * extAlphaGain * 0.01);
            q_a = mix(q_a, q_target,
                      clamp(0.35 + extAlphaFeather * 0.02, 0.0, 1.0));
        }
        int q_ms = int(floor(extMaskSource + 0.5));
        if (q_ms != 0) {
            float q_m = q_ms == 1 ? q_src.a
                : q_ms == 2 ? clamp(fx_luma(q_src.rgb), 0.0, 1.0)
                : q_ms == 3 ? 1.0 - clamp(fx_luma(q_src.rgb), 0.0, 1.0)
                : q_c.a;
            float q_soft = max(extMaskSoftness * 0.01, 0.001);
            q_m = smoothstep(0.5 - q_soft, 0.5 + q_soft, q_m);
            if (extMaskInvert > 0.5) q_m = 1.0 - q_m;
            q_a *= mix(1.0, q_m, extMaskAmount * 0.01);
        }
        q_c.a = clamp(q_a, 0.0, 1.0);
        q_c.rgb = mix(q_c.rgb, extBgColor.rgb,
                      extBgAmount * 0.01 * (1.0 - q_c.a));
        q_c.a = mix(q_c.a, 1.0, extBgAmount * 0.01);
    }
    if (showExtOutput > 0.5) {
        if (extPosterizeMix > 0.01) {
            float q_lv = max(extPosterizeLevels - 1.0, 1.0);
            vec3 q_post = floor(fx_srgb(max(q_c.rgb, vec3(0.0))) * q_lv + 0.5)
                          / q_lv;
            q_c.rgb = mix(q_c.rgb, fx_lin(q_post), extPosterizeMix * 0.01);
        }
        float q_ign = fract(52.9829189 * fract(dot(fx_px(uv)
                          + float(seed) * 7.3, vec2(0.06711056, 0.00583715))));
        q_c.rgb += vec3((q_ign - 0.5) * extDither * 0.002);
        float q_scan = 0.5 + 0.5 * sin(fx_px(uv).y * 6.2831853
                                       / max(extScanScale, 1.0));
        q_c.rgb *= 1.0 - q_scan * extScanlines * 0.008;
    }
    return fx_out(q_c);
}


float own_master_mode(float q_m) {
    int q_i = int(floor(q_m + 0.5));
    if (q_i == 1) return 1.0;
    if (q_i == 2) return 3.0;
    if (q_i == 3) return 4.0;
    if (q_i == 4) return 5.0;
    if (q_i == 5) return 8.0;
    if (q_i == 6) return 2.0;
    return 0.0;
}
vec4 own_finish(vec4 q_eff, vec2 q_uv) {
    vec4 q_src = fx_src(q_uv);
    vec4 q_base = fx_straight(q_src);
    vec4 q_c = fx_straight(q_eff);
    if (bloomAmount > 0.5) {
        vec4 q_acc = vec4(0.0);
        float q_wsum = 0.0;
        for (int q_i = 0; q_i < 16; ++q_i) {
            float q_t = (float(q_i) + 0.5) / 16.0;
            float q_a = float(q_i) * 2.39996323;
            vec2 q_off = fx_uv(vec2(cos(q_a), sin(q_a)) * bloomRadius * sqrt(max(q_t, 0.0)));
            float q_w = exp(-2.4 * q_t);
            q_acc += fx_bright(fx_src(q_uv + q_off), bloomThreshold * 0.01, 0.35) * q_w;
            q_wsum += q_w;
        }
        q_c.rgb += (q_acc.rgb / max(q_wsum, 1e-5)) * (bloomAmount * 0.01);
    }
    q_c.rgb *= vec3(1.0 + gradeTemperature * 0.003,
                    1.0 - gradeTint * 0.0022,
                    1.0 - gradeTemperature * 0.003);
    q_c.rgb *= gradeBrightness * 0.01;
    q_c.rgb = pow(max(q_c.rgb, vec3(0.0)), vec3(1.0 / max(gradeGamma, 0.05)));
    q_c.rgb = (q_c.rgb - vec3(0.18)) * (gradeContrast * 0.01) + vec3(0.18);
    q_c.rgb = own_sat(max(q_c.rgb, vec3(0.0)), gradeSaturation * 0.01);
    if (abs(gradeHue) > 0.001) {
        vec3 q_hsv = fx_rgb2hsv(max(q_c.rgb, vec3(0.0)));
        q_hsv.x = fract(q_hsv.x + gradeHue / 6.2831853);
        q_c.rgb = fx_hsv2rgb(q_hsv);
    }
    if (vignetteAmount > 0.5) {
        float q_d = length((q_uv - vec2(0.5)) * vec2(1.0, 0.82)) * 1.55;
        q_c.rgb *= 1.0 - smoothstep(vignetteRadius * 0.01, vignetteRadius * 0.01 + 0.65, q_d) * (vignetteAmount * 0.01);
    }
    if (grainAmount > 0.5) {
        float q_frame = floor(aurea.time.x * 24.0);
        vec2 q_cell = floor(fx_px(q_uv) / max(grainSize, 0.3));
        float q_g = fx_hash(q_cell + vec2(seed, q_frame * 13.7)) - 0.5;
        float q_lum = clamp(fx_luma(q_c.rgb), 0.0, 1.0);
        q_c.rgb += q_g * (grainAmount * 0.01) * 0.30 * (0.35 + 0.65 * (1.0 - q_lum));
    }
    float q_mix = clamp(masterMix * 0.01, 0.0, 1.0);
    vec3 q_blended = fx_blend(q_base.rgb, max(q_c.rgb, vec3(0.0)),
                              own_master_mode(masterBlendMode));
    vec3 q_col = mix(q_base.rgb, q_blended, q_mix);
    float q_a = mix(q_src.a, q_c.a, q_mix);
    if (masterBlendMode > 0.5) q_a = max(q_src.a, q_c.a * q_mix);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}
vec4 vg2_core_main(vec2 uv) {
    return own_finish(own_ext_main(uv), uv);
}

// ---- overall2 batch G character stage: Other AE Plugins / utility (independent maths) ----
vec4 vg2_srcS(vec2 vg2_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg2_uv, 0.0)); }
vec4 vg2_signature(vec4 vg2_premul, vec2 vg2_uv) {
  vec4 vg2_col = aurea_unpremultiply(vg2_premul);
  vec4 vg2_src = vg2_srcS(vg2_uv);
  float vg2_lum = aurea_luma(max(vg2_src.rgb, vec3(0.0)));
  vec2 vg2_e = vec2(5.895) / max(aurea.region.zw, vec2(1.0));
  vec4 vg2_bl = 0.25 * (vg2_srcS(vg2_uv + vg2_e) + vg2_srcS(vg2_uv - vg2_e)
             + vg2_srcS(vg2_uv + vec2(vg2_e.x, -vg2_e.y)) + vg2_srcS(vg2_uv + vec2(-vg2_e.x, vg2_e.y)));
  vec2 vg2_grad = vec2(aurea_luma(vg2_srcS(vg2_uv + vec2(vg2_e.x, 0.0)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(vg2_e.x, 0.0)).rgb),
                      aurea_luma(vg2_srcS(vg2_uv + vec2(0.0, vg2_e.y)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(0.0, vg2_e.y)).rgb));
  float vg2_edge = clamp(length(vg2_grad) * 3.0, 0.0, 1.0);
  float vg2_hi = smoothstep(0.62, 1.0, vg2_lum);
  vec3 vg2_tint = vec3(0.943, 1.057, 1.007);
  vec3 vg2_sig = vg2_col.rgb + clamp(vg2_col.rgb - vg2_bl.rgb, vec3(-0.09), vec3(0.09)) * 0.4;
  vg2_sig = mix(vec3(vg2_lum), vg2_sig, 1.02) * vg2_tint;
  float vg2_sigA = vg2_col.a;
  float vg2_k = clamp(0.279 * (clamp(masterMix / 100.0, 0.0, 1.15)), 0.0, 0.42);
  vec3 vg2_out = mix(vg2_col.rgb, max(vg2_sig, vec3(0.0)), vg2_k);
  float vg2_outA = clamp(mix(vg2_col.a, vg2_sigA, vg2_k), 0.0, 1.0);
  return aurea_premultiply(vec4(vg2_out, vg2_outA));
}
vec4 aurea_main(vec2 uv) { return vg2_signature(vg2_core_main(uv), uv); }
