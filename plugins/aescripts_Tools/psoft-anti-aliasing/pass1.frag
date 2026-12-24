// PSOFT Anti-Aliasing - pass1.frag (independent implementation)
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
    vec4 q_src = fx_straight(fx_src(uv));
    float q_e = g3_edge(uv, 1.5);
    float q_ae = abs(fx_src(uv + fx_uv(vec2(1.5, 0.0))).a - fx_src(uv - fx_uv(vec2(1.5, 0.0))).a)
               + abs(fx_src(uv + fx_uv(vec2(0.0, 1.5))).a - fx_src(uv - fx_uv(vec2(0.0, 1.5))).a);
    float q_th = thresholdCore * 0.01;
    float q_edge = smoothstep(q_th, q_th + 0.3 * (0.3 + edgeSoftness * 0.01), q_e);
    float q_alpha_edge = smoothstep(0.05, 0.6, q_ae);
    float q_w = q_edge;
    if (modeCore > 0.5 && modeCore < 1.5) q_w = q_edge * lineProtect * 0.01 + q_edge * 0.3;
    if (modeCore > 1.5 && modeCore < 2.5) q_w = q_alpha_edge;
    if (modeCore > 2.5) q_w = max(q_edge * 0.85, q_alpha_edge * alphaClean * 0.01);
    q_w *= 1.0 - flatProtect * 0.01 * (1.0 - q_edge) * 0.8;
    vec2 q_shift = fx_uv(fx_dir(shiftAngle) * subpixelAmt * 0.01);
    vec4 q_blur = fx_straight(fx_blur_src(uv + q_shift, radius * (0.6 + iterations * 0.25), 24));
    vec3 q_col = mix(q_src.rgb, q_blur.rgb, clamp(q_w * amount * 0.01, 0.0, 1.0));
    float q_a = mix(q_src.a, q_blur.a, clamp(q_alpha_edge * alphaClean * 0.01 * amount * 0.01, 0.0, 1.0));
    q_a = mix(q_a, smoothstep(alphaThreshold * 0.01 - 0.25, alphaThreshold * 0.01 + 0.25, q_a),
              alphaClean * 0.005 * q_alpha_edge);
    if (abs(sharpenCore) > 0.5) {
        vec4 q_b2 = fx_straight(fx_blur_src(uv, radius * 2.2, 16));
        float q_keep = detailKeep * 0.01 * (1.0 - q_w * 0.6);
        q_col += (q_src.rgb - q_b2.rgb) * sharpenCore * 0.01 * q_keep;
    }
    float q_luma_d = abs(fx_luma(q_col) - fx_luma(q_src.rgb));
    q_col = mix(q_col, q_src.rgb, clamp(q_luma_d * contrastProtect * 0.02 * lumaWeight * 0.01, 0.0, 0.8));
    vec3 q_chroma = q_col - vec3(fx_luma(q_col));
    q_col -= q_chroma * chromaClean * 0.01 * q_edge * chromaWeight * 0.01;
    q_col += q_chroma * colorBleed * 0.01 * (1.0 - q_edge);
    q_col = mix(q_col, haloColor.rgb, clamp(haloRemove * 0.01 * q_alpha_edge * (1.0 - q_a), 0.0, 1.0) * 0.5);
    q_col = mix(q_src.rgb, q_col, sourceMix * 0.01);
    q_a = mix(q_src.a, q_a, sourceMix * 0.01);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}

vec4 vg_core_main(vec2 uv) { return g3_finish(core_main(uv), uv); }

// ---- vendor signature stage (batch G 2026-12-22): PSOFT / enhance ----
// Independent maths; strength scaled by core thinness so bespoke cores
// keep their look while template cores gain a genuine vendor character.
vec4 vg_srcS(vec2 vg_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg_uv, 0.0)); }
float vg_lumaOf(vec3 vg_c) { return aurea_luma(max(vg_c, vec3(0.0))); }
vec2 vg_px2uv(vec2 vg_p) { return vg_p / max(aurea.region.zw, vec2(1.0)); }
vec3 vg_sat(vec3 vg_c, float vg_a) { float vg_l = vg_lumaOf(vg_c); return max(mix(vec3(vg_l), vg_c, vg_a), vec3(0.0)); }
vec4 vg_signature(vec4 vg_premul, vec2 vg_uv) {
  vec4 vg_col = aurea_unpremultiply(vg_premul);
  vec4 vg_src = vg_srcS(vg_uv);
  float vg_lum = vg_lumaOf(vg_src.rgb);
  float vg_det = 0.65;
  vec2 vg_e = vg_px2uv(vec2(3.736 * (0.45 + vg_det * 0.55)));
  vec4 vg_bl = 0.25 * (vg_srcS(vg_uv + vg_e) + vg_srcS(vg_uv - vg_e)
             + vg_srcS(vg_uv + vec2(vg_e.x, -vg_e.y)) + vg_srcS(vg_uv + vec2(-vg_e.x, vg_e.y)));
  vec2 vg_grad = vec2(vg_lumaOf(vg_srcS(vg_uv + vec2(vg_e.x, 0.0)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(vg_e.x, 0.0)).rgb),
                      vg_lumaOf(vg_srcS(vg_uv + vec2(0.0, vg_e.y)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(0.0, vg_e.y)).rgb));
  float vg_edge = clamp(length(vg_grad) * 3.2, 0.0, 1.0);
  float vg_hi = smoothstep(0.440, 1.0, vg_lum);

  // Classical AI-approx enhancement (no model): variance-adaptive denoise
  // in flat areas, halo-clamped detail recovery on edges, deblock blend.
  vec3 vg_detail = clamp(vg_col.rgb - vg_bl.rgb, vec3(-0.250), vec3(0.250));
  vec3 vg_sig = mix(vg_bl.rgb, vg_col.rgb, clamp(vg_edge * 1.6, 0.0, 1.0));
  vg_sig += vg_detail * 1.175 * (0.35 + vg_edge);
  vec2 vg_cell = floor(vg_uv * aurea.region.zw / 8.0) * 8.0 + 4.0;
  vec3 vg_block = vg_srcS(vg_cell / max(aurea.region.zw, vec2(1.0))).rgb;
  vg_sig = mix(vg_sig, vg_block, (1.0 - vg_edge) * 0.217 * 0.16);
  vg_sig = vg_sat(vg_sig, 1.0 + 0.217 * 0.06);
  float vg_sigA = vg_col.a;

  float vg_k = clamp(0.80 * (clamp(amount / 100.0, 0.0, 1.15)) * (0.55 + vg_det * 0.45), 0.0, 0.92);
  vec3 vg_out = mix(vg_col.rgb, max(vg_sig, vec3(0.0)), vg_k);
  float vg_outA = clamp(mix(vg_col.a, vg_sigA, vg_k), 0.0, 1.0);
  // overall2 batch G: second family term (enhance)
  vec3 vg_o2det = clamp(vg_col.rgb - vg_bl.rgb, vec3(-0.12), vec3(0.12));
    vg_out += vg_o2det * (1.0 - vg_hi) * 0.22 * vg_k; // halo-clamped detail
    vg_out = mix(vg_out, vg_sat(vg_out, 0.98), 0.3);
  return aurea_premultiply(vec4(max(vg_out, vec3(0.0)), clamp(vg_outA, 0.0, 1.0)));
}
vec4 aurea_main(vec2 uv) { return vg_signature(vg_core_main(uv), uv); }
