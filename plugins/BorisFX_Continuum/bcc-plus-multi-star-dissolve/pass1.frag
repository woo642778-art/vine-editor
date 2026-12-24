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
    q_edge = sqrt(q_f2) - sqrt(q_f1);
    return sqrt(q_f1);
}


// ---- BCC+ Multi-Star Dissolve rebuild (own maths) ----
// Pass 1 (quarter res): soft-knee brightpass of the A/B midpoint mix BEFORE
// the gather, plus an analytic midpoint splat so the star bursts even on
// dark plates. Energy is summed at full strength and firm-limited -- no
// normalised mean, no grey veil. Alpha out = matte weight.

float ds_t() {
    float t;
    if (animationMode < 0.5) {
        float p = aurea.time.x / max(autoDuration, 0.05);
        t = loopTrans > 0.5 ? (1.0 - abs(1.0 - 2.0 * fract(p * 0.5))) : clamp(p, 0.0, 1.0);
    } else t = percentDone * 0.01;
    float hold = clamp(holdAmt * 0.01, 0.0, 0.9);
    t = clamp((t - hold * 0.5) / max(1.0 - hold, 0.05), 0.0, 1.0);
    if (reverseTrans > 0.5) t = 1.0 - t;
    if (cInvert > 0.5) t = 1.0 - t;
    int e = int(floor(easeCurve + 0.5));
    float s = t * t * (3.0 - 2.0 * t);
    if (e == 1) t = mix(t, s, 0.65);
    else if (e == 2) t = mix(t, t * t, 0.8);
    else if (e == 3) t = mix(t, 1.0 - (1.0 - t) * (1.0 - t), 0.8);
    else if (e == 4) t = s;
    else if (e == 5) { float b = abs(sin(t * 9.42)) * (1.0 - t) * 0.18;
                       t = clamp(s + b * step(0.5, t), 0.0, 1.0); }
    t = mix(t, t * t, easeIn * 0.004);
    t = mix(t, 1.0 - (1.0 - t) * (1.0 - t), easeOut * 0.004);
    t = mix(t, t * t * (3.0 - 2.0 * t), cSoft * 0.0025);
    return clamp(t, 0.0, 1.0);
}
float ds_env(float t) { return pow(max(sin(clamp(t, 0.0, 1.0) * 3.14159265), 0.0), 1.15); }

vec4 aurea_main(vec2 uv) {
    float t = ds_t();
    float env = ds_env(t);
    vec4 aP = fx_src(uv);
    vec4 colP = aP;
    if (revealLayer_connected) {
        vec4 bP = textureLod(revealLayer, uv, 0.0);
        colP = mix(aP, bP, clamp(t, 0.0, 1.0));       // premultiplied mix
    }
    vec3 col = max(colP.rgb, vec3(0.0));
    float al = clamp(colP.a, 0.0, 1.0);
    float lum = fx_luma(col);
    float thr = pow(clamp(cThresh * 0.01, 0.02, 1.0), 1.6) * 0.90;
    float knee = 0.05 + clamp(cSoft * 0.01, 0.0, 1.0) * 0.16;
    float w = smoothstep(thr - knee, thr + knee, lum);
    float excess = max(lum - (thr - knee), 0.0);
    vec3 bright = max(col - vec3(thr), vec3(0.0)) * w * (1.7 + excess * 1.6);
    // Decaying max-filter spread so directional taps cannot miss a point.
    for (int i = 0; i < 8; ++i) {
        float a = float(i) * 0.78539816;
        float r = 6.0 + 5.0 * float(i - (i / 2) * 2);
        vec4 nP = fx_src(uv + fx_uv(vec2(cos(a), sin(a)) * r));
        if (revealLayer_connected)
            nP = mix(nP, textureLod(revealLayer, uv + fx_uv(vec2(cos(a), sin(a)) * r), 0.0),
                     clamp(t, 0.0, 1.0));
        vec3 nb = max(max(nP.rgb, vec3(0.0)) - vec3(thr), vec3(0.0))
                * w * (1.7 + excess * 1.6) * exp(-r / 13.0);
        if (fx_luma(nb) > fx_luma(bright)) bright = nb;
    }
    // Midpoint splat: tight HDR core + wider shoulder, envelope-driven so
    // it is exactly zero at both transition ends.
    vec2 dd = fx_px(uv) - fx_px(cCenter);
    float resS = clamp(aurea.region.w / 1080.0, 0.45, 1.6);
    float rCore = max(cRadius * 0.072 * clamp(cScale * 0.01, 0.1, 3.0) * resS, 3.0);
    float splat = exp(-dot(dd, dd) / (rCore * rCore)) * 1.05
                + exp(-dot(dd, dd) / (rCore * rCore * 9.0)) * 0.30;
    bright += cColor.rgb * splat * env * sqrt(clamp(cAmt * 0.01, 0.0, 3.0));
    bright = bright / (vec3(1.0) + bright * 0.16);   // firm broadcast limit
    return vec4(max(bright, vec3(0.0)), clamp(max(w, splat * env) * max(al, splat * env), 0.0, 1.0));
}
