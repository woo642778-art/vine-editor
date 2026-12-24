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


// ---- BCC+ Multi-Star rebuild pass 2 (half res): directional spoke gather ----
// Aperture-diffraction spokes: exponential tap spacing (dense at the core,
// sparse at the tips), thin centre line + widening soft cone, per-spoke
// length/brightness variance, spectral fringe along each spoke, multi-scale
// bloom pyramid and a spectral halo ring. Energy is summed with a
// 1/sqrt(taps) gain -- never divided by the weight sum, so a point source
// keeps its strength and dark plates stay dark (no grey veil).
float ms_hash1(float p) { return fx_hash(vec2(p, p * 1.37 + 11.1)); }
float ms_noise1(float t, float seed) {          // smooth, flicker-free
    float i = floor(t); float f = fract(t);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(ms_hash1(i + seed * 17.31), ms_hash1(i + 1.0 + seed * 17.31), u) * 2.0 - 1.0;
}
vec3 ms_disc(vec2 uv, float radiusPx, int taps, float phase) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 12; ++i) {
        if (i >= taps) break;
        float f = (float(i) + 0.5) / float(taps);
        float a = float(i) * 2.39996323 + phase;
        vec2 off = vec2(cos(a), sin(a)) * radiusPx * sqrt(f);
        sum += max(textureLod(fxa, uv + fx_uv(off), 0.0).rgb, vec3(0.0));
    }
    return sum / float(taps);
}
vec4 aurea_main(vec2 uv) {
    int spokesN = int(clamp(float(spokes), 2.0, 12.0));
    // Bounded tap budget: total centre samples stay ~72-108 at half res.
    int taps = spokesN <= 4 ? 20 : (spokesN <= 6 ? 16 : (spokesN <= 8 ? 13 : 10));
    float lenBase = max(starSize, 1.0);
    float fallK = mix(0.85, 3.3, clamp(spokeFalloff / 100.0, 0.0, 1.0));
    float softW = clamp(spokeSoftness / 9.0, 0.10, 0.80);   // soft cone weight
    float tAnim = aurea.time.x * xAnimSpeed + xAnimPhase;
    float pulse = 1.0 + clamp(xPulseAmt / 100.0, 0.0, 1.0) * 0.45
                      * sin(tAnim * max(xPulseSpeed, 0.01) * 6.2831853 + float(xSeed));
    float flick = 1.0 + ms_noise1(tAnim * 2.2, float(xSeed))
                      * clamp(xFlickerAmt / 100.0, 0.0, 1.0) * 0.35;
    vec3 star = vec3(0.0);
    for (int sp = 0; sp < 12; ++sp) {
        if (sp >= spokesN) break;
        float a = starAngle + float(sp) * 6.2831853 / float(spokesN);
        vec2 dir = vec2(cos(a), sin(a));
        vec2 perp = vec2(-dir.y, dir.x);
        float var = (ms_hash1(float(sp) * 7.7 + float(xSeed) * 3.1) - 0.5)
                  * clamp(spokeVariance / 100.0, 0.0, 1.0);
        float len = lenBase * (1.0 + var * 1.5);
        float ampVar = 1.0 + var * 0.55;
        for (int i = 0; i < 18; ++i) {
            if (i >= taps) break;
            float f = (float(i) + 0.5) / float(taps);
            float dist = len * pow(f, 1.55);            // exponential spacing
            float wgt = exp(-dist / max(len, 1.0) * fallK)
                      * 2.05 / sqrt(float(taps)) * ampVar;
            vec2 p = uv + fx_uv(dir * dist);
            vec3 e = max(textureLod(fxa, p, 0.0).rgb, vec3(0.0));
            // Segment sub-sampling where tap spacing grows: integrates
            // the spoke segment so spokes are continuous, not beaded.
            float seg = len * 1.55 * pow(f, 0.55) / float(taps);
            if (seg > 7.0) {
                vec2 so = fx_uv(dir * seg * 0.38);
                e = (e + 0.55 * max(textureLod(fxa, p + so, 0.0).rgb, vec3(0.0))
                       + 0.55 * max(textureLod(fxa, p - so, 0.0).rgb, vec3(0.0))) / 2.1;
            }
            // Soft cone: one alternating perp sample, widening with
            // distance, keeps spokes clean but not aliased-thin.
            if (f < 0.82) {
                float cone = 1.2 + spokeSoftness * 0.55 + dist * 0.028;
                float ps = (i - (i / 2) * 2) == 0 ? 1.0 : -1.0;
                e += max(textureLod(fxa, p + fx_uv(perp * cone * ps), 0.0).rgb,
                         vec3(0.0)) * softW;
                e /= 1.0 + softW * 0.55;
            }
            // Chromatic fringe along the spoke: warm core, cool tips.
            vec3 fringe = mix(vec3(1.07, 1.0, 0.92), vec3(0.90, 0.97, 1.11), f);
            star += e * fringe * wgt;
        }
    }
    // Multi-scale bloom pyramid + HDR core (coreGlow) from the brightpass.
    float bs = clamp(lenBase / 190.0, 0.25, 3.0);
    vec3 coreE = max(textureLod(fxa, uv, 0.0).rgb, vec3(0.0));
    vec3 bloom = coreE * (0.34 + clamp(coreGlow / 100.0, 0.0, 2.0) * 0.62)
               + ms_disc(uv, 11.0 * bs, 8, 0.7) * 0.60
               + ms_disc(uv, 34.0 * bs, 8, 2.1) * 0.95
               + ms_disc(uv, 88.0 * bs, 8, 4.0) * 1.30;
    // Spectral halo ring: ring gather at ~1/3 spoke length, rainbow-tinted
    // by direction, firmly clamped so it reads as optics, not wash.
    vec3 halo = vec3(0.0);
    float ringR = max(lenBase * 0.34, 14.0);
    for (int i = 0; i < 16; ++i) {
        float a = float(i) * 0.39269908 + starAngle * 0.5;
        vec3 e = max(textureLod(fxa, uv + fx_uv(vec2(cos(a), sin(a)) * ringR), 0.0).rgb,
                     vec3(0.0));
        vec3 spec = 0.82 + 0.22 * cos(a * 2.0 + vec3(0.0, 2.09, 4.19));
        halo += e * spec;
    }
    halo = min(halo / 16.0 * 1.15, vec3(0.42));
    // Gather saturation: a point keeps its spoke, an extended bright
    // area cannot sum every tap into a white wash (broadcast-clean).
    star = star / (vec3(1.0) + star * 0.85);
    bloom = bloom / (vec3(1.0) + bloom * 0.65);
    vec3 total = (star + bloom * 0.55 + halo * 0.18) * pulse * flick;
    // Firm broadcast shoulder: HDR core survives, wash cannot accumulate.
    total = total / (vec3(1.0) + max(total - vec3(1.15), vec3(0.0)) * 0.42);
    float alpha = clamp(fx_luma(total) * 1.5, 0.0, 1.0);
    return vec4(max(total, vec3(0.0)), alpha);
}
