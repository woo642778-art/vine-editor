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


// ---- BCC+ Multi-Star Dissolve rebuild pass 2 (full res) ----
// The same optical star burst drives the transition midpoint: directional
// spoke gather from the brightpass (thin core + soft cone, per-axis length
// variance, spectral fringe), multi-scale bloom, HDR core, anamorphic
// streak, ghost train, spectral halo ring, subtle dirt, occlusion and
// edge fade. Star elements lead at the midpoint; both ends are clean
// (envelope is exactly zero at t=0 and t=1). Reveal layer mixes in
// premultiplied space; grade tails are neutral at defaults.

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

float ds_hash1(float p) { return fx_hash(vec2(p, p * 1.37 + 11.1)); }
vec2 ds_edge_uv(vec2 uv) {
    int m = int(floor(edgeMode + 0.5));
    if (m == 1) return clamp(uv, vec2(0.001), vec2(0.999));
    if (m == 2) return fract(uv);
    if (m == 3) { vec2 w = mod(uv, vec2(2.0));
                  return mix(w, vec2(2.0) - w, step(vec2(1.0), w)); }
    return uv;
}
vec2 ds_warp_uv(vec2 uv) {
    vec2 d = uv - cCenter;
    float asp = aurea.region.z / max(aurea.region.w, 1.0);
    d.x *= asp;
    float r = length(d);
    d *= 1.0 + cDistort * 0.01 * (r * r - 0.25);
    d.x /= max(cAspect * 0.01, 0.05);
    d /= vec2(max(cScale * cScaleX * 0.0001, 0.01),
              max(cScale * cScaleY * 0.0001, 0.01));
    d.x /= asp;
    vec2 uv2 = cCenter + d;
    if (cNoiseAmt > 0.01) {
        float tt = aurea.time.x * cSpeed * xAnimSpeed + cPhase / 360.0 + float(cSeed) * 0.137;
        vec2 n = vec2(fx_fbm(uv * cNoiseScale + vec2(tt, float(cSeed)), 3),
                      fx_fbm(uv * cNoiseScale + vec2(31.7 - tt, float(cSeed) + 9.0), 3)) - 0.5;
        uv2 += n * cNoiseAmt * 0.004;
    }
    return uv2;
}
vec4 ds_a(vec2 uv) { return fx_straight(fx_src(ds_edge_uv(ds_warp_uv(uv)))); }
vec4 ds_b(vec2 uv) {
    vec2 w = ds_edge_uv(ds_warp_uv(uv));
    if (revealLayer_connected) return fx_straight(textureLod(revealLayer, w, 0.0));
    // No reveal layer yet: a clearly different stand-in so Percent Done
    // still previews the transition (mirrored, hue-turned source).
    vec4 c = fx_straight(fx_src(ds_edge_uv(vec2(1.0 - w.x, w.y))));
    vec3 h = fx_rgb2hsv(max(c.rgb, vec3(0.0)));
    h.x = fract(h.x + 0.10); h.y = clamp(h.y * 0.72, 0.0, 1.0);
    c.rgb = mix(fx_hsv2rgb(h), cColor2.rgb * (0.35 + fx_luma(c.rgb)), 0.15);
    return c;
}
vec3 ds_sat(vec3 c, float a) { float l = fx_luma(c); return max(mix(vec3(l), c, a), vec3(0.0)); }
vec3 ds_hue(vec3 c, float deg) {
    vec3 h = fx_rgb2hsv(max(c, vec3(0.0)));
    h.x = fract(h.x + deg / 360.0);
    return fx_hsv2rgb(h);
}
vec3 ds_disc(vec2 uv, float radiusPx, int taps, float phase) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 10; ++i) {
        if (i >= taps) break;
        float f = (float(i) + 0.5) / float(taps);
        float a = float(i) * 2.39996323 + phase;
        sum += max(textureLod(fxa, uv + fx_uv(vec2(cos(a), sin(a)) * radiusPx * sqrt(f)), 0.0).rgb,
                   vec3(0.0));
    }
    return sum / float(taps);
}
vec4 ds_finish(vec4 premul) {  // broadcast-clean: firm limit, halo clamp
    float a = clamp(premul.a, 0.0, 1.0);
    vec3 p = max(premul.rgb, vec3(0.0));
    vec3 c = a > 0.001 ? p / a : p;
    float lum = fx_luma(c);
    c = mix(c, vec3(lum), clamp((lum - 1.5) * 1.8, 0.0, 1.0) * 0.10);
    vec3 hi = max(c - vec3(1.45), vec3(0.0));
    c = min(c, vec3(1.45)) + hi / (vec3(1.0) + hi * 0.85);
    c = min(max(c, vec3(0.0)), vec3(2.8));
    return vec4(c * a, a);
}
vec4 aurea_main(vec2 uv) {
    float t = ds_t();
    float env = ds_env(t);
    vec4 A = ds_a(uv);
    vec4 B = ds_b(uv);
    float m = smoothstep(0.12, 0.88, t);
    m = mix(t, m, clamp(crossfade * 0.01, 0.0, 1.0));
    // Premultiplied A/B mix: reveal handling stays correct at any alpha.
    vec4 baseP = mix(vec4(A.rgb * A.a, A.a), vec4(B.rgb * B.a, B.a), clamp(m, 0.0, 1.0));
    vec3 base = baseP.a > 0.001 ? baseP.rgb / baseP.a : baseP.rgb;
    float baseA = clamp(baseP.a, 0.0, 1.0);

    // ---- optical star burst (envelope-driven, midpoint-led) ----
    vec2 center = cCenter + fx_dir(cAngle) * (t - 0.5) * cAmt2 * 0.0012;
    vec2 dPx = fx_px(uv) - fx_px(center);
    float rPx = length(dPx);
    float lenBase = max(cRadius * clamp(cScale * 0.01, 0.1, 4.0), 8.0);
    int axes;
    if (cMode < 0.5) axes = 1;                        // Anamorphic
    else if (cMode < 1.5) axes = 2;                   // Round
    else if (cMode < 2.5) axes = 3;                   // Spiked
    else axes = int(clamp(float(cCount) * 0.5, 2.0, 8.0));  // Multi-Star
    int q = int(floor(xQuality + 0.5));
    int taps = q == 0 ? 10 : (q == 1 ? 15 : (q == 2 ? 20 : 26));
    if (q == 0) axes = min(axes, 4);                  // perf guard
    float fallK = mix(2.7, 1.05, clamp(cSoft * 0.01, 0.0, 1.0))
                * (1.0 + clamp(cFalloff * 0.01, 0.0, 1.0));
    float perpW = mix(0.58, 0.12, clamp((cSharp + 50.0) / 150.0, 0.0, 1.0));
    float fringeAmt = clamp(cChroma / 6.0, 0.0, 1.5);
    float shimmer = sin(aurea.time.x * max(eSpeed, 0.0) * 1.7 + float(cSeed)) * 0.012 * env;
    float rot = cAngle + cPhase * 0.0174533 + (t - 0.5) * 0.22 + shimmer;
    vec3 spokesE = vec3(0.0);
    if (env > 0.001) {
        for (int ax = 0; ax < 8; ++ax) {
            if (ax >= axes) break;
            float a = rot + float(ax) * 3.14159265 / float(max(axes, 1));
            vec2 dir = vec2(cos(a) * clamp(cScaleX * 0.01, 0.2, 3.0),
                            sin(a) * clamp(cScaleY * 0.01, 0.2, 3.0));
            dir /= max(length(dir), 1e-4);
            vec2 perp = vec2(-dir.y, dir.x);
            float var = (ds_hash1(float(ax) * 9.3 + float(cSeed) * 2.7) - 0.5);
            float len = lenBase * (1.0 + var * 0.30);
            float ampVar = 1.0 + var * 0.35;
            for (int side = 0; side < 2; ++side) {
                float sgn = side == 0 ? 1.0 : -1.0;
                for (int i = 0; i < 26; ++i) {
                    if (i >= taps) break;
                    float f = (float(i) + 0.5) / float(taps);
                    float dist = len * pow(f, 1.55);
                    float wgt = exp(-dist / max(len, 1.0) * fallK)
                              * 1.5 / sqrt(float(taps)) * ampVar;
                    vec2 p = uv + fx_uv(dir * sgn * dist);
                    vec3 e = max(textureLod(fxa, p, 0.0).rgb, vec3(0.0));
                    float seg = len * 1.55 * pow(f, 0.55) / float(taps);
                    if (seg > 7.0) {
                        vec2 so = fx_uv(dir * sgn * seg * 0.38);
                        e = (e + 0.55 * max(textureLod(fxa, p + so, 0.0).rgb, vec3(0.0))
                               + 0.55 * max(textureLod(fxa, p - so, 0.0).rgb, vec3(0.0))) / 2.1;
                    }
                    if (f < 0.82) {
                        float cone = 1.2 + cSoft * 0.06 + dist * 0.026;
                        float ps = (i - (i / 2) * 2) == 0 ? 1.0 : -1.0;
                        e += max(textureLod(fxa, p + fx_uv(perp * cone * ps), 0.0).rgb,
                                 vec3(0.0)) * perpW;
                        e /= 1.0 + perpW * 0.55;
                    }
                    vec3 fringe = mix(vec3(1.0),
                        mix(vec3(1.08, 1.0, 0.90), vec3(0.88, 0.96, 1.13), f),
                        clamp(fringeAmt, 0.0, 1.0));
                    float rings = 1.0 + 0.07 * sin(dist * max(cFreq, 0.1) * 0.02
                                  - aurea.time.x * cSpeed * 2.0) * env;
                    spokesE += e * fringe * wgt * rings;
                }
            }
        }
    }
    // Multi-scale bloom (cGlowAmt/Radius couple here, not a post wash).
    float glowK = clamp(cGlowAmt * 0.01, 0.0, 3.0);
    float gr = max(cGlowRadius, 1.0);
    vec3 bloom = ds_disc(uv, gr * 0.35, 8, 0.9) * 0.55
               + ds_disc(uv, gr * 1.15, 8, 2.6) * 0.85
               + ds_disc(uv, gr * 2.6, 8, 4.4) * 1.15;
    bloom *= 0.30 + glowK * 0.55;
    // HDR core: tight + shoulder, white-hot centre cooling to Flare Color.
    float sig = 5.0 + cRadius * 0.032;
    float core = exp(-rPx * rPx / (2.0 * sig * sig)) * 1.05
               + exp(-rPx * rPx / 18.0) * 0.85;
    vec3 coreE = mix(cColor.rgb * 1.5, vec3(1.35), clamp(core * 0.55, 0.0, 1.0)) * core;
    // Anamorphic streak along the direction control (Style >= Streak).
    vec3 streakE = vec3(0.0);
    if (cMode2 > 0.5) {
        vec2 sDir = fx_dir(cAngle);
        float u = dot(dPx, sDir); float v = dot(dPx, vec2(-sDir.y, sDir.x));
        float streak = exp(-abs(v) / (2.6 + cSoft * 0.07))
                     * exp(-abs(u) / max(lenBase * 0.55, 10.0));
        streakE = mix(cColor.rgb, cColor2.rgb, 0.35) * streak * 0.42;
    }
    // Ghost train toward/through the frame centre (Style >= Ghosts).
    vec3 ghostE = vec3(0.0);
    if (cMode2 > 1.5) {
        vec2 refl = vec2(1.0) - uv;
        ghostE += max(textureLod(fxa, refl, 0.0).rgb, vec3(0.0)) * 0.10;
        float gAmp = clamp(float(eCount) / 16.0, 0.35, 1.6);
        for (int i = 1; i <= 4; ++i) {
            vec2 g = center + (vec2(0.5) - center) * float(i) * 0.55;
            float grr = length(fx_px(uv) - fx_px(g));
            float ringRad = (16.0 + 15.0 * float(i)) * clamp(cScale * 0.01, 0.3, 2.5);
            float ring = exp(-pow(abs(grr - ringRad) / (7.0 + eSoft * 0.12), 2.0));
            ghostE += cColor2.rgb * ring * (0.085 / float(i)) * gAmp;
        }
    }
    // Spectral halo ring + transition rim (Edge Amount/Width).
    float haloR = max(eRadius, 1.0);
    float haloRing = exp(-pow(abs(rPx - haloR) / (9.0 + eSoft * 0.30), 2.0));
    float dots = pow(max(0.5 + 0.5 * sin(atan(dPx.y, dPx.x) * float(max(eCount, 1))
                     + aurea.time.x * eSpeed * 1.3), 0.0), 6.0);
    vec3 haloE = eColor.rgb * haloRing * (0.55 + 0.45 * dots)
               * clamp(eAmt * 0.01, 0.0, 2.0) * 0.20;
    float rim = exp(-pow(abs(rPx - lenBase * 0.62) / (6.0 + cEdgeWidth * 1.6), 2.0));
    vec3 rimE = cColor2.rgb * rim * clamp(cEdgeAmt * 0.01, 0.0, 2.0) * 0.12;

    spokesE = spokesE / (vec3(1.0) + spokesE * 0.85);   // gather saturation
    spokesE = mix(spokesE, vec3(fx_luma(spokesE)) * cColor.rgb * 1.7, 0.42);
    bloom = bloom / (vec3(1.0) + bloom * 0.65);
    float spikeK = 0.40 + clamp(cAmt2 * 0.01, 0.0, 2.0) * 0.80;
    vec3 starWarm = spokesE * spikeK + bloom * 0.50 + coreE + streakE;
    starWarm = mix(starWarm, vec3(fx_luma(starWarm)) * cColor.rgb * 1.65, 0.40);
    vec3 star = starWarm + ghostE + haloE + rimE;
    star *= clamp(cAmt * 0.01, 0.0, 3.0) * clamp(cGain * 0.01, 0.0, 3.0) * env;
    // Lens dirt + occlusion + edge fade, all subordinate and stable.
    float dirt = smoothstep(0.78, 0.97, fx_fbm(uv * vec2(19.0, 12.0) + float(cSeed) * 0.41, 3));
    star *= 1.0 - dirt * 0.10;
    star += vec3(1.0, 0.97, 0.90) * fx_luma(star) * dirt * 0.05;
    float occ = baseA * (1.0 - smoothstep(0.22, 0.55, fx_luma(base)))
              * (1.0 - clamp(textureLod(fxa, uv, 0.0).a, 0.0, 1.0));
    star *= 1.0 - 0.26 * occ * env;
    vec2 luv = aurea_layer_uv(uv);
    vec2 outD = max(max(-luv, luv - vec2(1.0)), vec2(0.0)) * aurea.region.zw;
    star *= 1.0 - smoothstep(470.0, 740.0, length(outD));
    // Firm broadcast shoulder on the star only.
    star = star / (vec3(1.0) + max(star - vec3(1.15), vec3(0.0)) * 0.40);
    if (eInvert > 0.5) {  // inverted halo: dark ring instead of bright
        base *= 1.0 - haloRing * clamp(eAmt * 0.01, 0.0, 2.0) * 0.22 * env;
    }
    int em = int(floor(eMode + 0.5));
    vec3 premul = base * baseA;
    if (em == 2) premul = premul + star - premul * clamp(star, 0.0, 1.0);       // Screen
    else if (em == 3) premul = mix(premul, fx_blend(base, clamp(star, 0.0, 1.0), 4.0) * baseA,
                                   clamp(fx_luma(star), 0.0, 0.7));              // Overlay
    else if (em == 0) premul = mix(premul, star, clamp(fx_luma(star) * 0.8, 0.0, 0.75)); // Normal
    else premul += star;                                                          // Add
    float starA = clamp(fx_luma(star) * 1.4, 0.0, 1.0);
    float alpha = clamp(baseA + starA * (1.0 - baseA), 0.0, 1.0);
    vec3 c = alpha > 0.001 ? premul / alpha : premul;

    // ---- coupled post (envelope-gated; ends stay clean) ----
    if (cBlurAmt > 0.5 && env > 0.01) {
        vec2 e = fx_uv(vec2(cBlurAmt * env * 0.5));
        vec3 bl = (ds_a(uv + vec2(e.x, 0.0)).rgb + ds_a(uv - vec2(e.x, 0.0)).rgb
                 + ds_b(uv + vec2(0.0, e.y)).rgb + ds_b(uv - vec2(0.0, e.y)).rgb) * 0.25;
        c = mix(c, bl, clamp(cBlurAmt * 0.004, 0.0, 0.7) * env);
    }
    if (cChroma > 0.05 && env > 0.01) {  // radial CA, midpoint only
        vec2 dirCA = rPx > 1.0 ? dPx / rPx : vec2(1.0, 0.0);
        vec2 off = fx_uv(dirCA * cChroma * env * 0.45);
        // CA shifts the base image; the star energy rides along so the
        // red/blue channels of the burst are not replaced by dark base.
        c.r = mix(c.r, mix(ds_a(uv + off), ds_b(uv + off), t).r + star.r, 0.55);
        c.b = mix(c.b, mix(ds_a(uv - off), ds_b(uv - off), t).b + star.b, 0.55);
    }
    c *= (1.0 + cBright * 0.0035 * env);
    c += vec3(1.0) * pow(env, 4.0) * cBright * 0.0007;
    c = ds_sat(max(c, vec3(0.0)), 1.0 + cSat * 0.01 * env);
    c = (max(c, vec3(0.0)) - 0.18) * (1.0 + cContrast * 0.01 * env) + 0.18;
    if (abs(cDetail) > 0.01 && env > 0.01) {
        vec2 e = fx_uv(vec2(2.0));
        vec3 hp = base - (ds_a(uv + vec2(e.x, 0.0)).rgb + ds_a(uv - vec2(e.x, 0.0)).rgb
                        + ds_a(uv + vec2(0.0, e.y)).rgb + ds_a(uv - vec2(0.0, e.y)).rgb) * 0.25;
        c += hp * cDetail * 0.005 * env;
    }
    if (cFalloff > 0.01) {
        float f = smoothstep(lenBase * 0.8, lenBase * 0.8 + 420.0, rPx);
        c = mix(c, A.rgb, f * cFalloff * 0.01 * env);
        alpha = mix(alpha, A.a, f * cFalloff * 0.01 * env);
    }
    {   // grade finish, neutral at defaults
        c = pow(max(c, vec3(0.0)), vec3(1.0 / max(xGamma, 0.05)));
        c = c * vec3(xGainR, xGainG, xGainB) + vec3(xLift);
        c *= vec3(1.0 + xTemp * 0.0016 + xTint * 0.0008, 1.0 - xTint * 0.0012,
                  1.0 - xTemp * 0.0016 + xTint * 0.0008);
        c = (max(c, vec3(0.0)) - 0.18) * (1.0 + xContrast * 0.01) + 0.18;
        c = ds_sat(max(c, vec3(0.0)), 1.0 + xSaturation * 0.01);
        float s0 = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
        c = mix(vec3(fx_luma(c)), c, 1.0 + xVibrance * 0.01 * (1.0 - clamp(s0, 0.0, 1.0)));
        if (abs(xHueShift) > 0.01) c = ds_hue(max(c, vec3(0.0)), xHueShift);
    }
    if (xGlowAmt > 0.01) {  // finish glow, off at defaults
        vec3 g = ds_disc(uv, max(xGlowRadius, 1.0), 8, 1.3);
        float k = smoothstep(xGlowThresh * 0.01, xGlowThresh * 0.01 + 0.4, fx_luma(g));
        c += g * k * xGlowColor.rgb * xGlowAmt * 0.005;
    }
    if (abs(xDetailAmt) > 0.01) {
        vec2 e = fx_uv(vec2(max(xDetailRadius, 0.25)));
        vec3 hp = A.rgb - (ds_a(uv + vec2(e.x, 0.0)).rgb + ds_a(uv - vec2(e.x, 0.0)).rgb
                         + ds_a(uv + vec2(0.0, e.y)).rgb + ds_a(uv - vec2(0.0, e.y)).rgb) * 0.25;
        c += hp * xDetailAmt * 0.005;
    }
    float matte = 1.0;
    {   // extension matte (Off at defaults)
        int mm = int(floor(xMatteMode + 0.5));
        if (mm == 1) {
            float asp = aurea.region.z / max(aurea.region.w, 1.0);
            float r = length((uv - xMatteCenter) * vec2(asp, 1.0)) * 2.0;
            matte = 1.0 - smoothstep(xMatteRadius * 0.01 - xMatteFeather * 0.01,
                                     xMatteRadius * 0.01 + xMatteFeather * 0.01, r);
        } else if (mm == 2) {
            float l = fx_luma(A.rgb);
            float fe = max(xMatteFeather * 0.005, 0.001);
            matte = smoothstep(xMatteLumaLo * 0.01 - fe, xMatteLumaLo * 0.01 + fe, l)
                  * (1.0 - smoothstep(xMatteLumaHi * 0.01 - fe, xMatteLumaHi * 0.01 + fe, l));
        } else if (mm == 3 && xMatteLayer_connected) {
            vec4 ml = fx_straight(textureLod(xMatteLayer, uv, 0.0));
            matte = clamp(ml.a * fx_luma(ml.rgb), 0.0, 1.0);
        }
        if (xMatteInvert > 0.5 && mm != 0) matte = 1.0 - matte;
        c = mix(A.rgb, c, matte);
        alpha = mix(A.a, alpha, matte);
    }
    c *= 1.0 + xPulseAmt * 0.005
             * sin(aurea.time.x * xAnimSpeed * xPulseSpeed * 6.2831853 + float(xSeed));
    {   // output section
        if (xViewMatte > 0.5) return fx_out(vec4(vec3(matte), 1.0));
        c = mix(c, fx_blend(A.rgb, max(c, vec3(0.0)), xBlendMode),
                clamp(xBlendAmt * 0.01, 0.0, 1.0));
        c = mix(max(c, vec3(0.0)), A.rgb, clamp(xMixOriginal * 0.01, 0.0, 1.0));
        alpha = clamp(alpha * xAlphaScale * 0.01 * xOpacity * 0.01, 0.0, 1.0);
        int cm = int(floor(xCompareMode + 0.5));
        if (cm == 1) {
            if (uv.x < 0.5) { vec4 sbs = ds_a(vec2(fract(uv.x * 2.0), uv.y)); c = sbs.rgb; alpha = sbs.a; }
            if (abs(uv.x - 0.5) < 0.002) { c = vec3(1.0); alpha = 1.0; }
        } else if (cm == 2) {
            float s = smoothstep(xComparePos * 0.01 - 0.002, xComparePos * 0.01 + 0.002, uv.x);
            c = mix(A.rgb, c, s); alpha = mix(A.a, alpha, s);
        }
    }
    return ds_finish(fx_out(vec4(max(c, vec3(0.0)), clamp(alpha, 0.0, 1.0))));
}
