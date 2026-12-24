// Witness Protection - pass1.frag
// Independent AUREA implementation (Ignite Pro counterpart).
// ---- aurea-plugins shared helpers (prepended to every pass) ----
// Colour: linear RGB, premultiplied alpha in/out; fx_straight/fx_out convert.
vec2 fx_px(vec2 q_uv) { return q_uv * aurea.region.zw; }
vec2 fx_uv(vec2 q_px) { return q_px / max(aurea.region.zw, vec2(1.0)); }
vec4 fx_src(vec2 q_uv) { return textureLod(aurea_source, q_uv, 0.0); }
vec4 fx_straight(vec4 q_c) { return aurea_unpremultiply(q_c); }
vec4 fx_out(vec4 q_c) { return aurea_premultiply(vec4(min(max(q_c.rgb, vec3(0.0)), vec3(16.0)), clamp(q_c.a, 0.0, 1.0))); }
// Alpha-weighted mix of two straight-alpha colours (premultiplied mix,
// unpremultiplied result): no dark/bright halo at alpha edges.
vec4 fx_mix_pm(vec4 q_a, vec4 q_b, float q_t) {
    float q_t2 = clamp(q_t, 0.0, 1.0);
    float q_al = mix(clamp(q_a.a, 0.0, 1.0), clamp(q_b.a, 0.0, 1.0), q_t2);
    vec3 q_pm = mix(max(q_a.rgb, vec3(0.0)) * clamp(q_a.a, 0.0, 1.0),
                    max(q_b.rgb, vec3(0.0)) * clamp(q_b.a, 0.0, 1.0), q_t2);
    return vec4(q_pm / max(q_al, 1e-5), q_al);
}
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
    // Vendor kernel (Ignite): efficient capped taps, centre-dense sampling,
    // squared-triangular falloff for a fast stylized blur.
    if (q_radius_px < 0.5) return fx_src(q_uv);
    int q_n = min(q_taps, 32);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 32; ++q_i) {
        if (q_i >= q_n) break;
        float q_t = (float(q_i) + 0.5) / float(q_n);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * pow(q_t, 0.68);
        float q_w = (1.0 - q_t) * (1.0 - q_t);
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
float ig_t() { return aurea.time.x * (animSpeed * 0.01) + animPhase; }
int ig_taps() { int q = int(floor(qualityCore + 0.5));
    if (q == 0) return 16; if (q == 1) return 28; if (q == 2) return 44; return 60; }
vec4 ig_s(vec2 uv) { return fx_straight(fx_src(uv)); }
vec4 ig_b(vec2 uv, float r) { return fx_straight(fx_blur_src(uv, r, ig_taps())); }
float ig_l(vec3 c) { return fx_luma(max(c, vec3(0.0))); }
vec3 ig_sat(vec3 c, float s) { float l = ig_l(c); return mix(vec3(l), c, s); }
vec3 ig_con(vec3 c, float con, float bri) { return (c - vec3(0.18)) * con + vec3(0.18) + vec3(bri); }
vec3 ig_hue(vec3 c, float deg) { vec3 h = fx_rgb2hsv(max(c, vec3(0.0)));
    h.x = fract(h.x + deg / 360.0); return fx_hsv2rgb(h); }
float ig_hash(vec2 p) { return fx_hash(p + vec2(float(seedCore) * 17.31, float(seedCore) * 9.17)); }
float ig_edge(vec2 uv, float px) { vec2 o = fx_uv(vec2(max(px, 0.5)));
    float x = ig_l(ig_s(uv + vec2(o.x, 0.0)).rgb) - ig_l(ig_s(uv - vec2(o.x, 0.0)).rgb);
    float y = ig_l(ig_s(uv + vec2(0.0, o.y)).rgb) - ig_l(ig_s(uv - vec2(0.0, o.y)).rgb);
    return clamp(length(vec2(x, y)) * 2.4, 0.0, 1.5); }
vec2 ig_grad(vec2 uv, float px) { vec2 o = fx_uv(vec2(max(px, 0.5)));
    float x = ig_l(ig_s(uv + vec2(o.x, 0.0)).rgb) - ig_l(ig_s(uv - vec2(o.x, 0.0)).rgb);
    float y = ig_l(ig_s(uv + vec2(0.0, o.y)).rgb) - ig_l(ig_s(uv - vec2(0.0, o.y)).rgb);
    return vec2(x, y); }
vec4 ig_line(vec2 uv, vec2 offPx) { vec4 sum = vec4(0.0); float wsum = 0.0;
    for (int i = 0; i < 28; ++i) { float t = float(i) / 27.0 - 0.5;
        float w = exp(-4.0 * t * t);
        sum += fx_src(uv + fx_uv(offPx * t * 2.0)) * w; wsum += w; }
    return fx_straight(sum / max(wsum, 1e-5)); }
vec4 ig_zoom(vec2 uv, vec2 ctr, float amt) { vec4 sum = vec4(0.0); float wsum = 0.0;
    for (int i = 0; i < 24; ++i) { float t = float(i) / 23.0;
        float w = 1.0 - 0.55 * t;
        sum += fx_src(mix(uv, ctr, amt * t)) * w; wsum += w; }
    return fx_straight(sum / max(wsum, 1e-5)); }
vec4 ig_spin(vec2 uv, vec2 ctr, float ang) { vec4 sum = vec4(0.0); float wsum = 0.0;
    vec2 asp = vec2(max(aurea.region.z, 1.0) / max(aurea.region.w, 1.0), 1.0);
    for (int i = 0; i < 24; ++i) { float t = float(i) / 23.0 - 0.5;
        vec2 d = (uv - ctr) * asp; d = fx_rot(d, ang * t);
        float w = exp(-3.0 * t * t);
        sum += fx_src(ctr + d / asp) * w; wsum += w; }
    return fx_straight(sum / max(wsum, 1e-5)); }
vec2 ig_asp() { return vec2(max(aurea.region.z, 1.0) / max(aurea.region.w, 1.0), 1.0); }
float ig_post(float v, float lv) { float n = max(lv, 2.0);
    return floor(clamp(v, 0.0, 1.0) * (n - 1.0) + 0.5) / (n - 1.0); }
vec3 ig_post3(vec3 c, float lv) { return vec3(ig_post(c.r, lv), ig_post(c.g, lv), ig_post(c.b, lv)); }
float ig_fbm(vec2 p) { return fx_fbm(p + vec2(float(seedCore) * 3.7), 4); }
vec4 ig_glow(vec2 uv, float radPx, float thr) {
    vec4 b = ig_b(uv, radPx); float k = smoothstep(thr, thr + 0.35, ig_l(b.rgb));
    return vec4(b.rgb * k, b.a * k); }

float ig_skin(vec3 q_c) {
    // Classical skin-chroma score in linear RGB (not a face detector):
    // r>g>b ordering plus g/r and b/r ratio guards against wood/red cloth.
    float q_gr = q_c.g / max(q_c.r, 0.0001);
    float q_br = q_c.b / max(q_c.r, 0.0001);
    float q_s = smoothstep(0.008, 0.06, q_c.r - q_c.g)
              * smoothstep(0.0, 0.04, q_c.g - q_c.b)
              * smoothstep(0.015, 0.10, q_c.r)
              * (1.0 - smoothstep(0.85, 1.05, q_c.r));
    q_s *= smoothstep(0.22, 0.40, q_gr) * (1.0 - smoothstep(0.85, 1.0, q_gr));
    q_s *= smoothstep(0.05, 0.18, q_br) * (1.0 - smoothstep(0.75, 0.95, q_br));
    return q_s;
}
float ig_auto_mask(vec2 q_uv) {
    // Smoothed skin score + saliency (centre/upper prior, local contrast),
    // dilated by offset samples so eyes/mouth holes inside a face fill in.
    vec2 q_o = fx_uv(vec2(10.0));
    vec3 q_avg = fx_straight(fx_src(q_uv)).rgb;
    q_avg += fx_straight(fx_src(q_uv + vec2(q_o.x, 0.0))).rgb;
    q_avg += fx_straight(fx_src(q_uv - vec2(q_o.x, 0.0))).rgb;
    q_avg += fx_straight(fx_src(q_uv + vec2(0.0, q_o.y))).rgb;
    q_avg += fx_straight(fx_src(q_uv - vec2(0.0, q_o.y))).rgb;
    q_avg *= 0.2;
    float q_skin = ig_skin(q_avg);
    vec2 q_d = fx_uv(vec2(16.0));
    q_skin = max(q_skin, ig_skin(fx_straight(fx_src(q_uv + vec2(q_d.x, 0.0))).rgb) * 0.88);
    q_skin = max(q_skin, ig_skin(fx_straight(fx_src(q_uv - vec2(q_d.x, 0.0))).rgb) * 0.88);
    q_skin = max(q_skin, ig_skin(fx_straight(fx_src(q_uv + vec2(0.0, q_d.y))).rgb) * 0.88);
    q_skin = max(q_skin, ig_skin(fx_straight(fx_src(q_uv - vec2(0.0, q_d.y))).rgb) * 0.88);
    float q_asp = aurea.region.z / max(aurea.region.w, 1.0);
    float q_prior = mix(0.78, 1.0, (1.0 - smoothstep(0.2, 1.05, length((q_uv - vec2(0.5, 0.45)) * vec2(q_asp, 1.0)))));
    float q_contrast = clamp(abs(fx_luma(fx_straight(fx_src(q_uv)).rgb)
                                 - fx_luma(q_avg)) * 2.2, 0.0, 1.0);
    float q_score = q_skin * q_prior * (0.82 + 0.18 * q_contrast);
    float q_thr = mix(0.55, 0.16, clamp(autoSensitivity / 100.0, 0.0, 1.0));
    return smoothstep(q_thr - 0.14, q_thr + 0.14, q_score);
}
vec4 ig_core_base(vec2 uv){ vec4 c=ig_s(uv);
 vec2 ctr=center;
 if(trackWobble>0.5) ctr+=fx_uv(vec2(sin(ig_t()*2.1),cos(ig_t()*1.7))*wobbleAmt);
 vec2 d=(uv-ctr)/vec2(max(radiusX*0.01,0.01),max(radiusY*0.01,0.01));
 float dist=length(d);
 float mask=(1.0-smoothstep(1.0-feather*0.01,1.0+feather*0.005,dist))*amount*0.01;
 // Auto detect (default): skin/saliency mask unions with the manual shape.
 if(autoDetect>0.5) mask=max(mask, ig_auto_mask(uv)*clamp(autoDetectAmt*0.01,0.0,1.0)*amount*0.01);
 int md=int(floor(hideMode+0.5)); vec3 hidCol;
 vec2 px=fx_px(uv); vec2 cell=floor(px/max(cellSize,2.0));
 vec2 cuv=(cell+0.5)*cellSize/aurea.region.zw;
 vec3 mos=ig_b(cuv,cellSize*0.4).rgb;
 vec3 blr=ig_b(uv,blurRadius).rgb;
 if(md==0)hidCol=mos; else if(md==1)hidCol=blr;
 else if(md==2)hidCol=silhouetteColor.rgb*(0.7+ig_l(blr)*0.5);
 else hidCol=mix(mos,blr,0.45);
 vec3 outc=mix(ig_sat(c.rgb,saturation*0.01),hidCol,clamp(mask,0.0,1.0));
 return vec4(max(outc,vec3(0.0)),c.a); }

// ---- Batch D deepening: family algorithm stage (own maths) ----
vec3 dp_sat(vec3 c, float s) { float l = fx_luma(max(c, vec3(0.0))); return mix(vec3(l), c, s); }
vec4 dp_blur(vec2 uv, float r) { return fx_straight(fx_blur_src(uv, max(r, 0.5), 24)); }
float dp_edge(vec2 uv, float px) { vec2 o = fx_uv(vec2(max(px, 0.5)));
    float x = fx_luma(fx_straight(fx_src(uv + vec2(o.x, 0.0))).rgb)
            - fx_luma(fx_straight(fx_src(uv - vec2(o.x, 0.0))).rgb);
    float y = fx_luma(fx_straight(fx_src(uv + vec2(0.0, o.y))).rgb)
            - fx_luma(fx_straight(fx_src(uv - vec2(0.0, o.y))).rgb);
    return clamp(length(vec2(x, y)) * 2.4, 0.0, 1.5); }
float dp_dither(vec2 uv) { return fx_hash(floor(fx_px(uv)) + vec2(float(seedCore) * 13.7)) - 0.5; }

vec4 dp_deepen(vec4 base, vec2 uv) {
    vec3 col = max(base.rgb, vec3(0.0));
    vec4 b1 = dp_blur(uv, dpRadius2 * 0.4);
    vec4 b2 = dp_blur(uv, dpRadius2);
    float e = dp_edge(uv, 2.0);
    float keep = clamp(e * dpEdgeKeep * 0.014, 0.0, 0.9);
    vec3 soft = mix(b2.rgb, b1.rgb, 0.55);
    float hi = smoothstep(0.55, 1.0, fx_luma(b2.rgb));
    soft += b2.rgb * hi * (dpBokeh * 0.006);
    col = mix(soft, col, keep);
    col += (col - b1.rgb) * (dpDetail * 0.006) * clamp(e * 1.5, 0.0, 1.0);
    float a = max(base.a, mix(b2.a, base.a, keep));
    return vec4(max(col, vec3(0.0)), clamp(a, 0.0, 1.0));
}

vec4 ig_core(vec2 uv) { return dp_deepen(ig_core_base(uv), uv); }
vec4 ig_finish(vec4 eff, vec2 uv) {
    vec4 src = ig_s(uv);
    vec4 c = eff;
    c = fx_mix_pm(src, c, clamp(effectMix * 0.01, 0.0, 1.0));
    if (protectAlpha > 0.5) c.a = src.a;
    { /* extShowMask is UI visibility only; section values always apply */
        vec2 d = (uv - extMaskCenter) * ig_asp();
        d = fx_rot(d, radians(extMaskAngle));
        int sh = int(floor(extMaskShape + 0.5));
        float dist = length(d);
        if (sh == 1) dist = max(abs(d.x), abs(d.y)) * 1.4142;
        else if (sh == 2) dist = abs(d.x) * 1.4142;
        else if (sh == 3) dist = abs(d.y) * 1.4142;
        float r = (extMaskRadius + extMaskExpand) * 0.01 * 0.7071;
        float fe = max(extMaskFeather * 0.01 * 0.7071, 0.001);
        float m = 1.0 - smoothstep(r - fe, r + fe, dist);
        if (extMaskInvert > 0.5) m = 1.0 - m;
        c = fx_mix_pm(src, c, clamp(m * extMaskOpacity * 0.01, 0.0, 1.0));
    }
    { /* extShowColor is UI visibility only; section values always apply */
        c.rgb = (c.rgb - vec3(extBlackPoint)) / max(extWhitePoint - extBlackPoint, 0.05);
        c.rgb += vec3(extLiftR, extLiftG, extLiftB) * (1.0 - clamp(c.rgb, 0.0, 1.0));
        c.rgb *= vec3(extGainR, extGainG, extGainB);
        c.rgb = pow(max(c.rgb, vec3(0.0)), vec3(1.0 / max(extGammaR, 0.05),
            1.0 / max(extGammaG, 0.05), 1.0 / max(extGammaB, 0.05)));
        float l0 = ig_l(c.rgb);
        float vib = extVibrance * 0.01;
        c.rgb = ig_sat(c.rgb, 1.0 + vib * (1.0 - clamp(abs(l0 - 0.35) * 1.6, 0.0, 1.0)));
        float shw = (1.0 - smoothstep(0.0, 0.45, l0)) * extShadowTintAmt * 0.01;
        float hiw = smoothstep(0.55, 1.0, l0) * extHighTintAmt * 0.01;
        c.rgb = mix(c.rgb, extShadowTint.rgb * (0.25 + l0), clamp(shw, 0.0, 1.0));
        c.rgb = mix(c.rgb, extHighTint.rgb * (0.35 + l0), clamp(hiw, 0.0, 1.0));
        c.rgb = ig_con(c.rgb, extMidContrast, 0.0);
        if (extSoftClip > 0.001) {
            float knee = 1.0 - extSoftClip * 0.6;
            c.rgb = mix(c.rgb, knee + (1.0 - knee) * tanh(max(c.rgb - vec3(knee), vec3(0.0)) / max(1.0 - knee, 0.05)),
                        step(vec3(knee), c.rgb));
        }
        float tp = extTemperature * 0.01;
        c.rgb *= vec3(1.0 + tp * 0.32, 1.0 + tp * 0.05, 1.0 - tp * 0.32);
    }
    { /* extShowDetail is UI visibility only; section values always apply */
        if (extSharpen > 0.5 || abs(extClarity) > 0.5 || abs(extTextureAmt) > 0.5) {
            vec4 b1 = ig_b(uv, extSharpenRadius);
            vec4 b2 = ig_b(uv, extSharpenRadius * 6.0 + 8.0);
            c.rgb += (c.rgb - b1.rgb) * (extSharpen * 0.01 + extTextureAmt * 0.006);
            c.rgb += (c.rgb - b2.rgb) * (extClarity * 0.01);
        }
        float e = (extEdgeDarken > 0.01 || extEdgeLighten > 0.01) ? ig_edge(uv, 2.0) : 0.0;
        c.rgb *= 1.0 - clamp(e, 0.0, 1.0) * extEdgeDarken * 0.008;
        c.rgb += vec3(clamp(e, 0.0, 1.0) * extEdgeLighten * 0.006);
        if (extGlowAmt > 0.5) {
            vec4 g = ig_glow(uv, extGlowRadius, extGlowThr);
            c.rgb += g.rgb * extGlowTint.rgb * (extGlowAmt * 0.01);
            c.a = max(c.a, clamp(g.a * extGlowAmt * 0.01, 0.0, 1.0));
        }
        if (extHalation > 0.5) {
            vec4 g = ig_glow(uv, extGlowRadius * 1.8 + 10.0, extGlowThr * 0.8);
            c.rgb += g.rgb * vec3(1.0, 0.32, 0.14) * (extHalation * 0.008);
        }
        if (extChromaFringe > 0.05) {
            vec2 dir = normalize(uv - vec2(0.5) + vec2(1e-5));
            vec2 o = fx_uv(dir * extChromaFringe);
            c.r = mix(c.r, ig_s(uv + o).r, 0.65);
            c.b = mix(c.b, ig_s(uv - o).b, 0.65);
        }
    }
    { /* extShowAnim is UI visibility only; section values always apply */
        float pulse = sin((ig_t() * extPulseSpeed + extPulsePhase / 360.0) * 6.2831853);
        c.rgb *= 1.0 + pulse * extPulse * 0.004;
        float fl = fx_hash1(floor(ig_t() * extFlickerSpeed) + float(extSeed) * 13.0) - 0.5;
        c.rgb *= 1.0 + fl * extFlicker * 0.012;
        if (extGrainAmt > 0.5) {
            vec2 cell = floor(fx_px(uv) / max(extGrainSize, 0.25));
            float fr = floor(aurea.time.x * 24.0);
            float g1 = fx_hash(cell + vec2(float(extSeed), fr * 13.7)) - 0.5;
            float g2 = fx_hash(cell * 1.37 + vec2(fr * 7.1, float(extSeed))) - 0.5;
            vec3 gr = mix(vec3(g1), vec3(g1, (g1 + g2) * 0.5, g2), extGrainColor * 0.01);
            c.rgb += gr * extGrainAmt * 0.0035 * (0.35 + 0.65 * (1.0 - clamp(ig_l(c.rgb), 0.0, 1.0)));
        }
        if (extVigAmt > 0.5) {
            float d = length((uv - vec2(0.5)) * ig_asp()) * 1.2;
            c.rgb *= 1.0 - smoothstep(extVigRadius, extVigRadius + max(extVigSoft, 0.01), d) * extVigAmt * 0.01;
        }
    }
    { /* extShowAlpha is UI visibility only; section values always apply */
        if (abs(extAlphaChoke) > 0.05) {
            vec2 o = fx_uv(vec2(abs(extAlphaChoke)));
            float amin = min(min(ig_s(uv + vec2(o.x, 0.0)).a, ig_s(uv - vec2(o.x, 0.0)).a),
                             min(ig_s(uv + vec2(0.0, o.y)).a, ig_s(uv - vec2(0.0, o.y)).a));
            float amax = max(max(ig_s(uv + vec2(o.x, 0.0)).a, ig_s(uv - vec2(o.x, 0.0)).a),
                             max(ig_s(uv + vec2(0.0, o.y)).a, ig_s(uv - vec2(0.0, o.y)).a));
            c.a = mix(c.a, extAlphaChoke > 0.0 ? amin : amax, 0.85);
        }
        if (extPremultFix > 0.5) c.rgb = mix(c.rgb, c.rgb / max(c.a, 0.05), extPremultFix * 0.01 * (1.0 - c.a));
        if (extAlphaInvert > 0.5) c.a = 1.0 - c.a;
        c.a = clamp(pow(clamp(c.a, 0.0, 1.0), 1.0 / max(extAlphaGamma, 0.05)) * extAlphaGain, 0.0, 1.0);
        int bm = int(floor(extBlendMode + 0.5));
        if (bm > 0) {
            float mode = float(bm);
            if (bm >= 3) mode = float(bm + 1);
            c.rgb = fx_blend(src.rgb, max(c.rgb, vec3(0.0)), mode);
        }
        c = fx_mix_pm(src, c, clamp(extMix * 0.01, 0.0, 1.0));
        c.a *= clamp(extOpacity * 0.01, 0.0, 1.0);
    }
    return fx_out(vec4(max(c.rgb, vec3(0.0)), clamp(c.a, 0.0, 1.0)));
}
vec4 vb_core_main(vec2 uv) { return ig_finish(ig_core(uv), uv); }

// ---- Vendor signature (Ignite Pro, family: other) ----
// HitFilm character: punchy asymmetric S-curve, efficient 4-tap cross
// edge pop, protected vibrance. Alpha preserved exactly; fully
// transparent pixels untouched. Original maths.
vec4 vb_sig(vec4 vb_eff, vec2 vb_uv) {
    float vb_a = clamp(vb_eff.a, 0.0, 1.0);
    if (vb_a < 0.003 && fx_luma(max(vb_eff.rgb, vec3(0.0))) < 0.003) return vb_eff;
    vec3 vb_c = max(fx_straight(vb_eff).rgb, vec3(0.0));
    float vb_s = 0.55;
    float vb_l = fx_luma(vb_c);
    // Asymmetric toe/shoulder S-curve around a low pivot.
    vec3 vb_d = vb_c - vec3(0.18);
    vb_c = vec3(0.18) + vb_d * (1.0 + vb_s * 0.10)
         + vb_d * abs(vb_d) * vb_s * 0.55;
    vb_c = max(vb_c, vec3(0.0));
    // Protected vibrance: only muted colour is lifted.
    float vb_chroma = max(vb_c.r, max(vb_c.g, vb_c.b)) - min(vb_c.r, min(vb_c.g, vb_c.b));
    vb_c = max(mix(vec3(fx_luma(vb_c)), vb_c,
                   1.0 + vb_s * 0.10 * (1.0 - clamp(vb_chroma * 1.6, 0.0, 1.0))), vec3(0.0));

    // Efficient 4-tap cross edge pop (unsharp against source cross).
    vec2 vb_o = fx_uv(vec2(2.0));
    vec4 vb_xp = fx_src(vb_uv + vec2(vb_o.x, 0.0));
    vec4 vb_xm = fx_src(vb_uv - vec2(vb_o.x, 0.0));
    vec4 vb_yp = fx_src(vb_uv + vec2(0.0, vb_o.y));
    vec4 vb_ym = fx_src(vb_uv - vec2(0.0, vb_o.y));
    float vb_wa = vb_xp.a + vb_xm.a + vb_yp.a + vb_ym.a;
    vec3 vb_cross = vb_wa > 0.001 ? (vb_xp.rgb + vb_xm.rgb + vb_yp.rgb + vb_ym.rgb) / vb_wa : vb_c;
    float vb_edge = clamp(length(vb_c - vb_cross) * 2.0, 0.0, 1.0);
    vb_c = max(vb_c + (vb_c - vb_cross) * vb_s * 0.28 * (0.35 + 0.65 * vb_edge), vec3(0.0));

    return fx_out(vec4(min(vb_c, vec3(4.0)), vb_a));
}
vec4 aurea_main(vec2 uv) { return vb_sig(vb_core_main(uv), uv); }
