// CandleCharts AE - pass1.frag (independent implementation)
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


float g3_time() {
    float q_t = aurea.time.x * (animSpeed * 0.01) + animPhase;
    if (loopDuration > 0.05) q_t = mod(q_t, max(loopDuration, 1e-6));
    return q_t;
}
float g3_edge(vec2 q_uv, float q_px) {
    vec2 q_o = fx_uv(vec2(max(q_px, 0.5)));
    float q_x = fx_luma(fx_straight(fx_src(q_uv + vec2(q_o.x, 0.0))).rgb)
              - fx_luma(fx_straight(fx_src(q_uv - vec2(q_o.x, 0.0))).rgb);
    float q_y = fx_luma(fx_straight(fx_src(q_uv + vec2(0.0, q_o.y))).rgb)
              - fx_luma(fx_straight(fx_src(q_uv - vec2(0.0, q_o.y))).rgb);
    return clamp(length(vec2(q_x, q_y)) * 2.4, 0.0, 1.5);
}
vec4 g3_finish(vec4 q_eff, vec2 q_uv) {
    vec4 q_src = fx_straight(fx_src(q_uv));
    vec4 q_c = fx_straight(q_eff);
    float q_show = extShow > 0.5 ? 1.0 : 0.0;
    if (abs(detailAmount) > 0.5) {
        vec4 q_b = fx_straight(fx_blur_src(q_uv, detailRadius, 16));
        q_c.rgb += (q_c.rgb - q_b.rgb) * (detailAmount * 0.01);
    }
    float q_e = g3_edge(q_uv, max(detailRadius * 0.5, 1.0));
    if (edgeAmount > 0.5) {
        float q_m = smoothstep(edgeThreshold * 0.01, edgeThreshold * 0.01 + 0.25, q_e);
        q_c.rgb = mix(q_c.rgb, edgeColor.rgb, clamp(q_m * edgeAmount * 0.01, 0.0, 1.0));
        q_c.a = max(q_c.a, q_m * clamp(edgeAmount * 0.01, 0.0, 1.0));
    }
    float q_l = fx_luma(q_c.rgb);
    float q_sh = (1.0 - smoothstep(0.0, 0.5, q_l));
    float q_hi = smoothstep(0.5, 1.0, q_l);
    float q_mid = clamp(1.0 - abs(q_l - 0.5) * 2.0, 0.0, 1.0);
    q_c.rgb = mix(q_c.rgb, wheelShadowColor.rgb * (0.25 + q_l), q_sh * wheelShadowAmt * 0.007);
    q_c.rgb = mix(q_c.rgb, wheelMidColor.rgb * (0.35 + q_l), q_mid * wheelMidAmt * 0.007);
    q_c.rgb = mix(q_c.rgb, wheelHighColor.rgb * (0.45 + q_l * 0.8), q_hi * wheelHighAmt * 0.007);
    q_c.rgb *= vec3(chanRedGain, chanGreenGain, chanBlueGain) * 0.01;
    q_c.a = clamp(q_c.a * chanAlphaGain * 0.01, 0.0, 1.0);
    if (abs(sharpAmt) > 0.5) {
        vec4 q_b = fx_straight(fx_blur_src(q_uv, sharpRadius, 16));
        q_c.rgb += (q_c.rgb - q_b.rgb) * (sharpAmt * 0.01);
    }
    if (halationAmt > 0.5) {
        vec4 q_b = fx_blur_src(q_uv, halationRadius, 24);
        float q_m = smoothstep(0.45, 0.95, fx_luma(q_b.rgb));
        q_c.rgb += halationColor.rgb * q_m * halationAmt * 0.0055;
        q_c.a = max(q_c.a, q_m * clamp(halationAmt * 0.01, 0.0, 1.0) * 0.6);
    }
    if (chromaticAmt > 0.05) {
        vec2 q_o = fx_uv(fx_dir(chromaticAngle) * chromaticAmt);
        vec4 q_r = fx_straight(fx_src(q_uv + q_o));
        vec4 q_b2 = fx_straight(fx_src(q_uv - q_o));
        float q_k = clamp(chromaticAmt / 24.0, 0.0, 1.0);
        q_c.rgb = mix(q_c.rgb, vec3(q_r.r, q_c.g, q_b2.b), q_k * 0.85);
    }
    if (posterizeAmt > 0.5 && posterizeSteps > 1.5) {
        vec3 q_p = floor(clamp(q_c.rgb, 0.0, 1.5) * posterizeSteps + 0.5) / posterizeSteps;
        q_c.rgb = mix(q_c.rgb, q_p, posterizeAmt * 0.01);
    }
    if (duotoneAmt > 0.5) {
        vec3 q_d = mix(duotoneShadow.rgb, duotoneHigh.rgb, clamp(q_l, 0.0, 1.0));
        q_c.rgb = mix(q_c.rgb, q_d, duotoneAmt * 0.01);
    }
    if (invertAmt > 0.5) q_c.rgb = mix(q_c.rgb, vec3(1.0) - clamp(q_c.rgb, 0.0, 1.0), invertAmt * 0.01);
    if (pixelateAmt > 0.5) {
        vec2 q_px = fx_px(q_uv);
        vec2 q_cell = (floor(q_px / max(pixelateSize, 1.0)) + 0.5) * max(pixelateSize, 1.0);
        vec4 q_p = fx_straight(fx_src(fx_uv(q_cell)));
        q_c = mix(q_c, q_p, pixelateAmt * 0.01);
    }
    if (bloomAmount > 0.5 && bloomRadius > 0.5) {
        float q_th = bloomThreshold * 0.01;
        vec4 q_b = fx_bright(q_eff, q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        q_c.rgb += (q_b.rgb / 5.0) * (bloomAmount * 0.01);
    }
    q_c.rgb *= vec3(1.0 + gradeTemperature * 0.0035, 1.0 - gradeTint * 0.0022, 1.0 - gradeTemperature * 0.0035);
    q_c.rgb *= gradeBrightness * 0.01;
    q_c.rgb = (q_c.rgb - vec3(0.18)) * (gradeContrast * 0.01) + vec3(0.18);
    q_c.rgb = pow(max(q_c.rgb, vec3(0.0)), vec3(1.0 / max(gradeGamma, 0.05)));
    {
        vec3 q_hsv = fx_rgb2hsv(max(q_c.rgb, vec3(0.0)));
        q_hsv.y = clamp(q_hsv.y * gradeSaturation * 0.01, 0.0, 1.0);
        if (saturationGuard > 0.5) q_hsv.y = min(q_hsv.y, 1.0 - saturationGuard * 0.006);
        q_hsv.x = fract(q_hsv.x + gradeHue / 6.2831853);
        q_c.rgb = fx_hsv2rgb(q_hsv);
    }
    if (pulseAmount > 0.5) {
        float q_p = sin(aurea.time.x * pulseSpeed * 6.2831853 + q_show);
        q_c.rgb *= 1.0 + q_p * pulseAmount * 0.0045;
    }
    if (vignetteAmount > 0.5) {
        float q_d = length(q_uv - vec2(0.5)) * 1.4142;
        float q_r = vignetteRadius * 0.01;
        q_c.rgb *= 1.0 - smoothstep(q_r, q_r + max(vignetteSoftness * 0.01, 0.01), q_d) * vignetteAmount * 0.01;
    }
    if (grainAmount > 0.5) {
        float q_frame = grainAnimated > 0.5 ? floor(aurea.time.x * 24.0) : 0.0;
        vec2 q_cell = floor(fx_px(q_uv) / max(grainSize, 0.25));
        float q_g = fx_hash(q_cell + vec2(q_frame * 13.7, q_show));
        float q_g2 = fx_hash(q_cell * 1.31 + vec2(q_frame * 7.1, 3.0));
        q_c.rgb += (vec3(q_g, mix(q_g, q_g2, 0.5), q_g2) - vec3(0.5)) * grainAmount * 0.0035
                 * (0.35 + 0.65 * (1.0 - clamp(fx_luma(q_c.rgb), 0.0, 1.0)));
    }
    {
        float q_ls = fx_luma(q_src.rgb);
        float q_hp = smoothstep(0.65, 1.0, q_ls) * highlightProtect * 0.01;
        float q_sp = (1.0 - smoothstep(0.0, 0.35, q_ls)) * shadowProtect * 0.01;
        q_c.rgb = mix(q_c.rgb, q_src.rgb, clamp(q_hp + q_sp, 0.0, 1.0));
        if (borderFade > 0.5) {
            vec2 q_b = min(q_uv, 1.0 - q_uv);
            float q_bf = smoothstep(0.0, borderFade * 0.002, min(q_b.x, q_b.y));
            q_c = mix(q_src, q_c, q_bf);
        }
    }
    q_c.rgb *= outputGain * 0.01;
    q_c.rgb += blackPoint * 0.002;
    q_c.a = clamp(q_c.a * alphaGain * 0.01, 0.0, 1.0);
    if (radialFalloff > 0.5) {
        float q_d = length(q_uv - falloffCenter) * 1.4142;
        float q_m = smoothstep(falloffRadius * 0.01, falloffRadius * 0.01 + 0.35, q_d);
        q_c = mix(q_c, q_src, q_m * radialFalloff * 0.01);
    }
    int q_v = int(floor(viewMode + 0.5));
    if (q_v == 2) q_c = vec4(vec3(q_c.a), 1.0);
    else if (q_v == 3) q_c = vec4(vec3(fx_luma(q_c.rgb)), 1.0);
    else if (q_v == 4) q_c = vec4(vec3(clamp(q_e, 0.0, 1.0)), 1.0);
    if (protectAlpha > 0.5) q_c.a = fx_src(q_uv).a;
    float q_q = quality;
    q_c.rgb *= 1.0 + q_q * 0.0;
    float q_mix = clamp(masterMix * 0.01, 0.0, 1.0);
    int q_bm = int(floor(masterBlendMode + 0.5));
    float q_mode = q_bm == 1 ? 1.0 : q_bm == 2 ? 2.0 : q_bm == 3 ? 3.0 : q_bm == 4 ? 4.0 : q_bm == 5 ? 5.0 : q_bm == 6 ? 9.0 : 0.0;
    vec3 q_blended = fx_blend(q_src.rgb, max(q_c.rgb, vec3(0.0)), q_mode);
    vec3 q_col = mix(q_src.rgb, q_blended, q_mix);
    float q_a = mix(fx_src(q_uv).a, q_c.a, q_mix);
    if (masterBlendMode > 0.5) q_a = max(fx_src(q_uv).a, q_c.a * q_mix);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}


vec4 core_main(vec2 uv) {
    float q_t = g3_time() * scrollSpeed;
    vec4 q_src = fx_straight(fx_src(uv));
    float q_top = chartTop * 0.01, q_bot = chartBottom * 0.01;
    float q_span = max(q_bot - q_top, 0.05);
    float q_n = max(candleCount, 1.0);
    float q_x = uv.x * q_n + q_t;
    float q_i = floor(q_x);
    float q_f = fract(q_x);
    float q_h1 = fx_hash(vec2(q_i, seed));
    float q_h2 = fx_hash(vec2(q_i + 31.0, seed));
    float q_h3 = fx_hash(vec2(q_i + 57.0, seed));
    float q_walk = 0.5 + sin(q_i * 0.35 + seed) * 0.16 + (q_h1 - 0.5) * volatility * 0.006
                 + trendAmount * 0.0012 * (q_i - q_n * 0.5);
    float q_open = clamp(q_walk, 0.05, 0.95);
    float q_close = clamp(q_walk + (q_h2 - 0.46) * volatility * 0.007, 0.03, 0.97);
    float q_hi = max(q_open, q_close) + q_h3 * volatility * 0.0022;
    float q_lo = min(q_open, q_close) - (1.0 - q_h3) * volatility * 0.0022;
    float q_y = 1.0 - (uv.y - q_top) / q_span;
    q_y = 0.5 + (q_y - 0.5) * priceScale * 0.01;
    float q_up = step(q_open, q_close);
    vec3 q_ccol = mix(downColor.rgb, upColor.rgb, q_up);
    float q_bw = bodyWidth * 0.005;
    float q_body = step(abs(q_f - 0.5), q_bw) * step(min(q_open,q_close), q_y) * step(q_y, max(q_open,q_close));
    float q_ww = wickWidth / max(aurea.region.zw.x / q_n, 1.0) * 0.5;
    float q_wick = step(abs(q_f - 0.5), max(q_ww, 0.01)) * step(q_lo, q_y) * step(q_y, q_hi);
    float q_grid = gridAmount * 0.01 * max(step(0.985, fract(uv.x * q_n * 0.25)),
                                            step(0.97, fract((uv.y - q_top) / q_span * 6.0)));
    q_grid *= step(q_top, uv.y) * step(uv.y, q_bot);
    float q_vol = volumeAmount * 0.01 * step(abs(q_f - 0.5), q_bw)
                * step(uv.y, 0.98) * step(0.98 - (0.06 + q_h2 * 0.14), uv.y);
    float q_ma_y = 0.5 + sin(uv.x * 9.0 + seed + q_t * 0.3) * 0.14 + trendAmount * 0.001 * (uv.x - 0.5) * 8.0;
    float q_ma = maAmount * 0.01 * (1.0 - smoothstep(0.0, 0.012, abs(q_y - q_ma_y)));
    float q_last = lastPriceAmt * 0.01 * (1.0 - smoothstep(0.0, 0.006, abs(q_y - q_close))) * step(0.82, uv.x);
    vec3 q_col = mix(q_src.rgb * sourceMix * 0.01, bgColor.rgb, bgOpacity * 0.01);
    q_col = mix(q_col, gridColor.rgb, clamp(q_grid, 0.0, 1.0));
    q_col = mix(q_col, volumeColor.rgb, clamp(q_vol * 0.75, 0.0, 1.0));
    q_col += q_ccol * glowAmt * 0.01 * (1.0 - smoothstep(0.0, 0.06, abs(q_y - q_close))) * 0.6;
    q_col = mix(q_col, q_ccol, clamp(max(q_body, q_wick), 0.0, 1.0));
    q_col = mix(q_col, maColor.rgb, clamp(q_ma, 0.0, 1.0));
    q_col = mix(q_col, q_ccol * 1.4, clamp(q_last, 0.0, 1.0));
    float q_a = max(q_src.a * sourceMix * 0.01, bgOpacity * 0.01);
    q_col = mix(q_src.rgb, q_col, chartAmount * 0.01);
    q_a = mix(q_src.a, max(q_a, chartAmount * 0.01), chartAmount * 0.01);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}

vec4 vg2_core_main(vec2 uv) { return g3_finish(core_main(uv), uv); }

// ---- overall2 batch G character stage: Other AE Plugins / utility (independent maths) ----
vec4 vg2_srcS(vec2 vg2_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg2_uv, 0.0)); }
vec4 vg2_signature(vec4 vg2_premul, vec2 vg2_uv) {
  vec4 vg2_col = aurea_unpremultiply(vg2_premul);
  vec4 vg2_src = vg2_srcS(vg2_uv);
  float vg2_lum = aurea_luma(max(vg2_src.rgb, vec3(0.0)));
  vec2 vg2_e = vec2(4.290) / max(aurea.region.zw, vec2(1.0));
  vec4 vg2_bl = 0.25 * (vg2_srcS(vg2_uv + vg2_e) + vg2_srcS(vg2_uv - vg2_e)
             + vg2_srcS(vg2_uv + vec2(vg2_e.x, -vg2_e.y)) + vg2_srcS(vg2_uv + vec2(-vg2_e.x, vg2_e.y)));
  vec2 vg2_grad = vec2(aurea_luma(vg2_srcS(vg2_uv + vec2(vg2_e.x, 0.0)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(vg2_e.x, 0.0)).rgb),
                      aurea_luma(vg2_srcS(vg2_uv + vec2(0.0, vg2_e.y)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(0.0, vg2_e.y)).rgb));
  float vg2_edge = clamp(length(vg2_grad) * 3.0, 0.0, 1.0);
  float vg2_hi = smoothstep(0.62, 1.0, vg2_lum);
  vec3 vg2_tint = vec3(0.971, 1.023, 0.962);
  vec3 vg2_sig = vg2_col.rgb + clamp(vg2_col.rgb - vg2_bl.rgb, vec3(-0.09), vec3(0.09)) * 0.4;
  vg2_sig = mix(vec3(vg2_lum), vg2_sig, 1.02) * vg2_tint;
  float vg2_sigA = vg2_col.a;
  float vg2_k = clamp(0.250 * (clamp(masterMix / 100.0, 0.0, 1.15)), 0.0, 0.42);
  vec3 vg2_out = mix(vg2_col.rgb, max(vg2_sig, vec3(0.0)), vg2_k);
  float vg2_outA = clamp(mix(vg2_col.a, vg2_sigA, vg2_k), 0.0, 1.0);
  return aurea_premultiply(vec4(vg2_out, vg2_outA));
}
vec4 aurea_main(vec2 uv) { return vg2_signature(vg2_core_main(uv), uv); }
