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


// ---- BCC+ Multi-Star rebuild pass 3 (full res): composite + finish ----
// Star energy leads; grade/detail/glow tails are neutral at defaults.
// Ghost train (secondary reflections through the frame centre), subtle
// lens-dirt modulation, occlusion by opaque dark foreground, edge fade
// into the margin, premultiplied-correct Add/Screen composite.
float ms3_aspect() { return aurea.region.z / max(aurea.region.w, 1.0); }
vec3 ms3_sat(vec3 c, float a) { float l = fx_luma(c); return max(mix(vec3(l), c, a), vec3(0.0)); }
vec3 ms3_hue(vec3 c, float rad) {
    vec3 h = fx_rgb2hsv(max(c, vec3(0.0)));
    h.x = fract(h.x + rad / 6.2831853);
    return fx_hsv2rgb(h);
}
vec3 ms3_temp(vec3 c, float t) {
    return max(c * vec3(1.0 + 0.32 * t, 1.0 + 0.06 * t, 1.0 - 0.34 * t), vec3(0.0));
}
vec3 ms3_cc(vec3 c) {  // original Color Correct group
    c = ms3_hue(c, ccHue);
    c = ms3_sat(c, 1.0 + ccSaturation / 100.0);
    c *= max(1.0 + ccBrightness / 100.0, 0.0);
    c = (max(c, vec3(0.0)) - 0.18) * (1.0 + ccContrast / 100.0) + 0.18;
    c = pow(max(c, vec3(0.0)), vec3(1.0 / max(ccGamma, 0.05)));
    return ms3_temp(max(c, vec3(0.0)), ccTemperature / 100.0);
}
vec4 ms3_blur_src(vec2 uv, float radiusPx, int taps) {
    if (radiusPx < 0.5) return fx_src(uv);
    vec4 sum = vec4(0.0); float w = 0.0;
    for (int i = 0; i < 32; ++i) {
        if (i >= taps) break;
        float f = (float(i) + 0.5) / float(taps);
        float a = float(i) * 2.39996323;
        float wt = exp(-2.2 * f);
        sum += fx_src(uv + fx_uv(vec2(cos(a), sin(a)) * radiusPx * sqrt(f))) * wt;
        w += wt;
    }
    return sum / max(w, 1e-5);
}
vec3 ms3_glow_src(vec2 uv, float radiusPx, float thr, float soft, int taps) {
    vec3 sum = vec3(0.0); float w = 0.0;
    for (int i = 0; i < 32; ++i) {
        if (i >= taps) break;
        float f = (float(i) + 0.5) / float(taps);
        float a = float(i) * 2.39996323;
        float wt = exp(-2.2 * f);
        vec4 c = fx_straight(fx_src(uv + fx_uv(vec2(cos(a), sin(a)) * radiusPx * sqrt(f))));
        float k = smoothstep(thr, thr + max(soft, 0.01), fx_luma(c.rgb));
        sum += c.rgb * k * c.a * wt; w += wt;
    }
    return sum / max(w, 1e-5);
}
float ms3_edge_mag(vec2 uv, float scalePx) {
    vec2 e = fx_uv(vec2(max(scalePx, 0.25)));
    float l = fx_luma(fx_straight(fx_src(uv - vec2(e.x, 0.0))).rgb);
    float r = fx_luma(fx_straight(fx_src(uv + vec2(e.x, 0.0))).rgb);
    float u = fx_luma(fx_straight(fx_src(uv - vec2(0.0, e.y))).rgb);
    float d = fx_luma(fx_straight(fx_src(uv + vec2(0.0, e.y))).rgb);
    return length(vec2(r - l, d - u));
}
float ms3_ext_matte(vec2 uv, vec4 orig) {
    int m = int(floor(xMatteMode + 0.5));
    float k = 1.0;
    if (m == 0) {  // Shape; default radius 200 covers the frame (neutral)
        vec2 d = (uv - xMatteCenter) * vec2(ms3_aspect(), 1.0);
        float r = length(d) * 2.0;
        float rad = xMatteRadius / 100.0;
        float fe = max(xMatteFeather / 100.0, 0.001);
        k = 1.0 - smoothstep(rad - fe, rad + fe, r);
    } else if (m == 1) {
        float l = fx_luma(orig.rgb);
        float fe = max(xMatteFeather / 200.0, 0.001);
        k = smoothstep(xMatteLumaLo / 100.0 - fe, xMatteLumaLo / 100.0 + fe, l)
          * (1.0 - smoothstep(xMatteLumaHi / 100.0 - fe, xMatteLumaHi / 100.0 + fe, l));
    } else if (m == 2) {
        float d = distance(orig.rgb, xMatteChroma.rgb);
        k = 1.0 - smoothstep(xMatteChromaTol / 100.0,
                             xMatteChromaTol / 100.0 + max(xMatteChromaSoft / 100.0, 0.001), d);
    } else if (m == 3) {
        if (xMatteLayer_connected) {
            vec4 ml = textureLod(xMatteLayer, uv, 0.0);
            k = clamp(fx_luma(ml.rgb), 0.0, 1.0);
        }
    } else {
        k = orig.a;
    }
    if (xMatteInvert > 0.5) k = 1.0 - k;
    return clamp(k, 0.0, 1.0);
}
// Broadcast-clean finish: firm highlight limit + halo clamp, no frame
// grain, no alpha erosion. Premultiplied in/out.
vec4 ms3_finish(vec4 premul) {
    float a = clamp(premul.a, 0.0, 1.0);
    vec3 p = max(premul.rgb, vec3(0.0));
    vec3 c = a > 0.001 ? p / a : p;
    float lum = fx_luma(c);
    c = mix(c, vec3(lum), clamp((lum - 1.5) * 1.8, 0.0, 1.0) * 0.10);  // highlight desat
    vec3 hi = max(c - vec3(1.45), vec3(0.0));
    c = min(c, vec3(1.45)) + hi / (vec3(1.0) + hi * 0.85);                     // firm limit, max ~2.63
    c = min(max(c, vec3(0.0)), vec3(2.8));                              // halo clamp
    return vec4(c * a, a);
}
vec4 aurea_main(vec2 uv) {
    vec4 orig = fx_straight(fx_src(uv));
    if (viewMode > 0.5) return fx_out(vec4(vec3(clamp(textureLod(fxa, uv, 0.0).a, 0.0, 1.0)), 1.0));
    vec4 layer = textureLod(fxb, uv, 0.0);
    vec3 star = max(layer.rgb, vec3(0.0));
    float starA = clamp(layer.a, 0.0, 1.0);
    // Ghost train: secondary reflections of the brightpass through the
    // frame centre, cool-tinted, firmly subordinate to the star.
    vec3 ghost = vec3(0.0);
    for (int i = 1; i <= 3; ++i) {
        float k = float(i) * 0.52;
        vec2 guv = vec2(0.5) + (vec2(0.5) - uv) * k;
        vec3 e = max(textureLod(fxa, guv, 0.0).rgb, vec3(0.0));
        ghost += e * (0.11 / float(i));
    }
    ghost *= mix(vec3(0.82, 0.92, 1.12), glowColor.rgb * 1.4, 0.35);
    star += min(ghost, vec3(0.30));
    // Lens dirt: static specks lit by the star, subtle and stable.
    float dirtN = fx_fbm(uv * vec2(21.0, 13.0) + float(xSeed) * 0.37, 3);
    float dirt = smoothstep(0.84, 0.98, dirtN);
    star *= 1.0 - dirt * 0.10;
    star += vec3(1.0, 0.96, 0.88) * fx_luma(star) * dirt * 0.02;
    // Occlusion: opaque dark foreground partially blocks the star overlay.
    float matteW = clamp(textureLod(fxa, uv, 0.0).a, 0.0, 1.0);
    float occ = clamp(orig.a, 0.0, 1.0) * (1.0 - matteW)
              * (1.0 - smoothstep(0.22, 0.55, fx_luma(orig.rgb)));
    star *= 1.0 - 0.30 * occ;
    // Edge fade into the margin so spokes never hard-clip at the layer box.
    vec2 luv = aurea_layer_uv(uv);
    vec2 outD = max(max(-luv, luv - vec2(1.0)), vec2(0.0)) * aurea.region.zw;
    float fade = 1.0 - smoothstep(430.0, 740.0, length(outD));
    star *= fade; starA *= fade;
    // Tint + brightness, then firm shoulder (defaults clearly show the star).
    star = mix(star, vec3(fx_luma(star)) * glowColor.rgb * 1.55,
               clamp(tintAmt / 100.0, 0.0, 1.0));
    star *= max(brightness / 100.0, 0.0);
    star = star / (vec3(1.0) + max(star - vec3(1.2), vec3(0.0)) * 0.38);
    starA = clamp(max(starA, fx_luma(star) * 1.35), 0.0, 1.0);
    // Premultiplied-correct composite (Add / Screen).
    vec3 premul = orig.rgb * orig.a;
    float alpha = clamp(orig.a + starA * (1.0 - orig.a), 0.0, 1.0);
    if (blend > 0.5) {  // Screen
        vec3 scr = 1.0 - (1.0 - clamp(orig.rgb, 0.0, 1.0)) * (1.0 - clamp(star, 0.0, 1.0));
        premul = mix(premul, scr * alpha, clamp(orig.a + starA, 0.0, 1.0));
        premul = max(premul, orig.rgb * orig.a);
    } else {            // Add
        premul += star;
    }
    vec3 c = alpha > 0.001 ? premul / alpha : premul;
    float a = alpha;
    c = ms3_cc(max(c, vec3(0.0)));
    {   // extension matte (applies regardless of Show; default is neutral)
        float mk = ms3_ext_matte(uv, orig);
        c = mix(orig.rgb, c, mk);
        a = mix(orig.a, a, mk);
    }
    {   // grade tail, neutral at defaults
        c *= exp2(xExposure);
        c = pow(max(c, vec3(0.0)), vec3(1.0 / max(xGamma, 0.05))) * (xGain / 100.0) + xLift / 100.0;
        c = ms3_temp(max(c, vec3(0.0)), xTemp / 100.0);
        c.g *= 1.0 + xTint / 200.0; c.rb *= 1.0 - xTint / 400.0;
        c = (max(c, vec3(0.0)) - 0.18) * (1.0 + xContrast / 100.0) + 0.18;
        c = ms3_sat(max(c, vec3(0.0)), 1.0 + xSaturation / 100.0);
        float s0 = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        c = mix(vec3(fx_luma(c)), c, 1.0 + (xVibrance / 100.0) * (1.0 - clamp(s0, 0.0, 1.0)));
        c = ms3_hue(max(c, vec3(0.0)), xHueShift);
        if (xSoftClip > 0.01) {
            float k = xSoftClip / 100.0;
            c = mix(c, c / (1.0 + max(c - vec3(0.75), vec3(0.0))), k);
        }
        c = max(c, vec3(0.0));
    }
    if (abs(xDetailAmt) > 0.01 || abs(xClarity) > 0.01 || xSharpen > 0.01 || xDenoise > 0.01) {
        vec3 blur = ms3_blur_src(uv, max(xDetailRadius, 0.25) * (1.0 + abs(xClarity) / 60.0), 24).rgb;
        vec3 hp = orig.rgb * orig.a - blur;
        float edge = clamp(ms3_edge_mag(uv, max(xDetailRadius, 0.5)) * 2.0, 0.0, 1.0);
        float protect = 1.0 - edge * (xEdgeProtect / 100.0) * 0.9;   // halo clamp
        c += hp * ((xDetailAmt + xSharpen) / 100.0) * protect;
        c += sign(hp) * sqrt(abs(hp)) * (xClarity / 200.0) * 0.2 * protect;
        c = mix(c, blur, (xDenoise / 100.0) * (1.0 - edge) * 0.85);
        c = max(c, vec3(0.0));
    }
    if (xGlowAmt > 0.01) {
        vec3 glow = ms3_glow_src(uv, xGlowRadius, xGlowThresh / 100.0, xGlowSoft / 100.0, 24)
                  + ms3_glow_src(uv, xGlowRadius * 0.35, xGlowThresh / 100.0, xGlowSoft / 100.0, 16) * 0.7;
        glow = mix(glow, vec3(fx_luma(glow)) * xGlowColor.rgb * 1.8, xGlowTintAmt / 100.0);
        glow += vec3(1.0, 0.32, 0.14) * fx_luma(glow) * (xHalation / 100.0) * 0.6;
        c += glow * (xGlowAmt / 100.0);
        a = clamp(a + fx_luma(glow) * xGlowAmt / 250.0, 0.0, 1.0);
    }
    {   // grain / vignette, neutral at defaults; grain is the only
        // frame-varying term and it is off unless the user asks for it.
        if (xGrainAmt > 0.01) {
            float tG = aurea.time.x * xAnimSpeed + xAnimPhase;
            vec2 gp = fx_px(uv) / max(xGrainSize, 0.25) + float(xSeed) * 13.7
                    + floor(tG * 12.0) * 7.31;
            float g = fx_hash(floor(gp)) - 0.5;
            vec3 gc = vec3(fx_hash(floor(gp) + 7.1), fx_hash(floor(gp) + 13.7),
                           fx_hash(floor(gp) + 29.3)) - 0.5;
            c += mix(vec3(g), gc, xGrainChroma / 100.0) * xGrainAmt / 100.0 * 0.35;
        }
        if (abs(xVigAmt) > 0.01) {
            vec2 p = (uv - 0.5) * vec2(ms3_aspect(), 1.0);
            float d = length(p) * 2.0;
            float v = smoothstep(xVigRadius / 100.0,
                                 xVigRadius / 100.0 + mix(0.05, 1.2, xVigSoft / 100.0), d);
            c *= 1.0 - v * xVigAmt / 100.0 * 0.85;
        }
        c = max(c, vec3(0.0));
    }
    {   // output section
        if (xBlendMode > 0.5) {
            vec3 blended = fx_blend(orig.rgb, c, xBlendMode);
            c = mix(c, blended, clamp(xBlendAmt / 100.0, 0.0, 1.0) * orig.a);
        }
        a = clamp(a * (xAlphaScale / 100.0) * (xOpacity / 100.0), 0.0, 1.0);
    }
    float mo = clamp(mixOriginal / 100.0, 0.0, 1.0);   // 0 = full effect
    c = mix(max(c, vec3(0.0)), orig.rgb, mo);
    a = mix(a, orig.a, mo);
    if (gpuRendering > 2.5) c = fx_lin(floor(fx_srgb(c) * 255.0 + 0.5) / 255.0);
    else if (gpuRendering > 0.5 && gpuRendering < 1.5) c = floor(c * 1024.0 + 0.5) / 1024.0;
    vec4 outC = ms3_finish(fx_out(vec4(max(c, vec3(0.0)), a)));
    if (xCompareMode > 0.5) {
        int cm = int(floor(xCompareMode + 0.5));
        if (cm == 1) {
            vec2 uv2 = vec2(fract(uv.x * 2.0), uv.y);
            outC = uv.x < 0.5 ? fx_src(uv2) : outC;
            if (abs(uv.x - 0.5) < 0.002) outC = vec4(vec3(1.0), 1.0);
        } else {
            outC = uv.x < xComparePos / 100.0 ? fx_src(uv) : outC;
            if (abs(uv.x - xComparePos / 100.0) < 0.002) outC = vec4(vec3(1.0), 1.0);
        }
    }
    return outC;
}
