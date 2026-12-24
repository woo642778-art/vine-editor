// Cryptomatte - pass1.frag
// Independent implementation; own maths, no vendor code/presets/assets.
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

vec4 gm_post(vec4 col, vec2 uv, vec4 orig){
  vec4 c = fx_straight(col); vec4 o = fx_straight(orig);
  int taps = extQuality < 0.5 ? 8 : (extQuality > 1.5 ? 24 : 16);
  float tt = aurea.time.x;
  // pixelate / warp blend from original (extension resampling)
  if (extPixelateAmt > 0.01) {
    vec2 cell = max(vec2(extPixelateSize), vec2(1.0)) / max(aurea.region.zw, vec2(1.0));
    vec2 puv = (floor(uv / max(cell, 1e-6)) + 0.5) * cell;
    c = mix(c, fx_straight(fx_src(puv)), clamp(extPixelateAmt/100.0,0.0,1.0));
  }
  if (extWarpAmt > 0.01) {
    vec2 w = vec2(fx_noise(uv*extWarpScale + extSeed), fx_noise(uv*extWarpScale + 31.7 + extSeed)) - 0.5;
    c = mix(c, fx_straight(fx_src(uv + fx_uv(w * extWarpAmt * 2.0))), clamp(extWarpAmt/60.0,0.0,1.0));
  }
  if (extChromaticAmt > 0.01) {
    vec2 d = fx_uv(fx_dir(extChromaticAngle) * extChromaticAmt);
    c.r = mix(c.r, fx_straight(fx_src(uv + d)).r, 0.85);
    c.b = mix(c.b, fx_straight(fx_src(uv - d)).b, 0.85);
  }
  vec4 blurS = fx_blur_src(uv, extDetailRadius, taps);
  if (extDetailAmt > 0.01) c.rgb += (c.rgb - fx_straight(blurS).rgb) * (extDetailAmt/100.0);
  float edge = clamp(abs(fx_luma(o.rgb) - fx_luma(fx_straight(blurS).rgb)) * 4.0, 0.0, 1.0);
  edge = smoothstep(extEdgeThreshold/100.0, extEdgeThreshold/100.0 + 0.35, edge);
  if (extEdgeAmt > 0.01) c.rgb += extEdgeColor.rgb * edge * (extEdgeAmt/100.0);
  if (extTextureAmt > 0.01) {
    float tx = fx_fbm(uv * extTextureScale + extSeed * 0.37, 3);
    c.rgb *= 1.0 + (tx - 0.5) * (extTextureAmt/50.0);
  }
  if (extGlowAmt > 0.01) {
    vec4 g = fx_blur_src(uv, extGlowRadius, taps);
    c.rgb += fx_bright(g, extGlowThreshold/100.0, 0.25).rgb * (extGlowAmt/100.0);
  }
  if (extPosterizeAmt > 0.01) {
    vec3 q = floor(clamp(c.rgb,0.0,1.0) * extPosterizeSteps + 0.5) / max(extPosterizeSteps,1.0);
    c.rgb = mix(c.rgb, q, clamp(extPosterizeAmt/100.0,0.0,1.0));
  }
  if (extDuotoneAmt > 0.01) {
    vec3 duo = mix(extDuotoneShadow.rgb, extDuotoneHigh.rgb, clamp(fx_luma(c.rgb),0.0,1.0));
    c.rgb = mix(c.rgb, duo, clamp(extDuotoneAmt/100.0,0.0,1.0));
  }
  if (extInvertAmt > 0.01) c.rgb = mix(c.rgb, vec3(1.0) - clamp(c.rgb,0.0,1.0), clamp(extInvertAmt/100.0,0.0,1.0));
  // finishing grade
  c.rgb *= finBrightness/100.0;
  c.rgb = (c.rgb - 0.5) * (finContrast/100.0) + 0.5;
  float lum = fx_luma(c.rgb);
  c.rgb = mix(vec3(lum), c.rgb, finSaturation/100.0);
  if (abs(finHue) > 0.001) { vec3 hsv = fx_rgb2hsv(max(c.rgb,vec3(0.0))); hsv.x = fract(hsv.x + finHue/6.2831853); c.rgb = fx_hsv2rgb(hsv); }
  c.rgb = pow(max(c.rgb, vec3(0.0)), vec3(1.0/max(finGamma,0.05)));
  c.rgb += vec3(finTemperature, finTint*0.4, -finTemperature) / 400.0;
  c.rgb = max(c.rgb - finBlackPoint/100.0, vec3(0.0)) / max(1.0 - finBlackPoint/100.0, 0.05);
  float hp = smoothstep(0.65, 1.0, fx_luma(c.rgb)) * finHighlightProtect/100.0;
  c.rgb = mix(c.rgb, min(c.rgb, vec3(1.0)), hp);
  float sp = (1.0 - smoothstep(0.0, 0.35, fx_luma(c.rgb))) * finShadowProtect/100.0;
  c.rgb = mix(c.rgb, max(c.rgb, o.rgb), sp * 0.7);
  if (finSharpAmt > 0.01) {
    vec4 sb = fx_blur_src(uv, finSharpRadius, taps);
    c.rgb += (c.rgb - fx_straight(sb).rgb) * (finSharpAmt/100.0);
  }
  if (finBloomAmt > 0.01) {
    vec4 b = fx_blur_src(uv, finBloomRadius, taps);
    c.rgb += fx_bright(b, finBloomThreshold/100.0, 0.25).rgb * (finBloomAmt/100.0);
  }
  if (finHalationAmt > 0.01) {
    vec4 hb = fx_blur_src(uv, finHalationRadius, taps);
    float hl = smoothstep(0.55, 1.0, fx_luma(fx_straight(hb).rgb));
    c.rgb += finHalationColor.rgb * hl * (finHalationAmt/100.0) * 0.6;
  }
  if (finGrainAmt > 0.01) {
    float gt = finGrainAnimated > 0.5 ? floor(tt*24.0) : 0.0;
    float gr = fx_hash(floor(fx_px(uv)/max(finGrainSize,0.5)) + vec2(extSeed + gt*13.1, gt*7.7)) - 0.5;
    c.rgb += gr * (finGrainAmt/100.0) * 0.35;
  }
  if (finVignetteAmt > 0.01) {
    float vd = length((uv - 0.5) * vec2(1.15, 1.0)) * 1.4142;
    float vg = smoothstep(finVignetteRadius/100.0, finVignetteRadius/100.0 + finVignetteSoftness/50.0, vd);
    c.rgb *= 1.0 - vg * (finVignetteAmt/100.0);
  }
  if (extRadialFalloff > 0.01) {
    float rd = length(uv - extFalloffCenter) * 1.4142;
    float rf = smoothstep(extFalloffRadius/100.0, extFalloffRadius/100.0 + 0.45, rd);
    c = mix(c, o, rf * clamp(extRadialFalloff/100.0,0.0,1.0));
  }
  c.a = clamp(c.a * extAlphaGain/100.0, 0.0, 1.0);
  if (extBorderFade > 0.01) {
    vec2 bp = fx_px(uv); vec2 sz = aurea.region.zw;
    float bd = min(min(bp.x, bp.y), min(sz.x-bp.x, sz.y-bp.y));
    c.a *= clamp(bd / max(extBorderFade, 1e-6), 0.0, 1.0);
  }
  if (extProtectAlpha > 0.5) c.a = o.a;
  c.rgb *= extOutputGain/100.0;
  if (extViewMode > 0.5) {
    if (extViewMode < 1.5) return fx_out(vec4(vec3(c.a), 1.0));
    if (extViewMode < 2.5) return fx_out(vec4(vec3(edge), 1.0));
    return fx_out(vec4(vec3(clamp(fx_luma(c.rgb),0.0,1.0)), 1.0));
  }
  vec3 blended = fx_blend(o.rgb, c.rgb, finMasterBlend);
  c.rgb = mix(c.rgb, blended, step(0.5, finMasterBlend));
  c = mix(o, c, clamp(finMasterMix/100.0, 0.0, 1.0));
  return fx_out(c);
}

float cm_id(vec3 src, float on, vec3 idc, float tol, float soft){
  if (on < 0.5) return 0.0;
  float d = length(src - idc);
  float m = 1.0 - smoothstep(tol/100.0, tol/100.0 + max(soft,1.0)/100.0, d);
  vec3 hs = fx_rgb2hsv(max(src,vec3(0.0)));
  vec3 hi = fx_rgb2hsv(max(idc,vec3(0.0)));
  float hd = abs(hs.x - hi.x); hd = min(hd, 1.0-hd);
  float hm = 1.0 - smoothstep(0.03, 0.03 + tol/220.0, hd);
  m = mix(m, max(m, hm * clamp(hs.y*1.6,0.0,1.0)), hueAssist/100.0);
  return clamp(m, 0.0, 1.0);
}
vec4 vg2_core_main(vec2 uv){
  vec4 orig = fx_src(uv);
  vec3 src = fx_straight(orig).rgb;
  float m1 = cm_id(src, id1On, id1Color.rgb, id1Tolerance, id1Softness);
  float m2 = cm_id(src, id2On, id2Color.rgb, id2Tolerance, id2Softness);
  float m3 = cm_id(src, id3On, id3Color.rgb, id3Tolerance, id3Softness);
  float m4 = cm_id(src, id4On, id4Color.rgb, id4Tolerance, id4Softness);
  float matte = max(max(m1,m2), max(m3,m4));
  float lum = fx_luma(src);
  matte = clamp(matte + (lum-0.5) * lumaAssist/100.0 * matte, 0.0, 1.0);
  if (matteBlur > 0.05 || edgeShrink != 0.0) {
    vec2 d = fx_uv(vec2(max(matteBlur, abs(edgeShrink)) + 0.5));
    float nb = 0.0;
    nb += cm_id(fx_straight(fx_src(uv+vec2(d.x,0.0))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness);
    nb += cm_id(fx_straight(fx_src(uv-vec2(d.x,0.0))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness);
    nb += cm_id(fx_straight(fx_src(uv+vec2(0.0,d.y))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness);
    nb += cm_id(fx_straight(fx_src(uv-vec2(0.0,d.y))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness);
    float nbA = clamp(nb/4.0, 0.0, 1.0);
    matte = mix(matte, nbA, clamp(matteBlur/24.0,0.0,0.65));
    matte = edgeShrink > 0.0 ? mix(matte, min(matte,nbA), clamp(edgeShrink/8.0,0.0,1.0))
                             : mix(matte, max(matte,nbA), clamp(-edgeShrink/8.0,0.0,1.0));
  }
  matte = clamp(pow(clamp(matte,0.0,1.0), 1.0/max(matteGamma,0.05)) * matteGain/100.0, 0.0, 1.0);
  matte *= clamp(coverageAmt/70.0, 0.0, 1.6);
  matte = clamp(matte, 0.0, 1.0);
  if (invertMatte > 0.5) matte = 1.0 - matte;
  vec3 fg = src;
  if (despillAmt > 0.01) {
    float edgeM = smoothstep(0.0,0.5,matte)*(1.0-smoothstep(0.5,1.0,matte));
    fg = mix(fg, vec3(fx_luma(fg)), edgeM * despillAmt/100.0 * 0.7);
  }
  vec3 col = fg; float outA = orig.a;
  if (mode < 0.5) { col = vec3(matte); outA = 1.0; }
  else if (mode < 1.5) {
    col = mix(bgColor.rgb, fg, matte * bgAmt/100.0 + (1.0-bgAmt/100.0)*matte);
    col = mix(fg, col, bgAmt/100.0);
    outA = max(matte * orig.a, bgAmt/100.0);
    if (bgAmt < 1.0) outA = matte * orig.a;
  } else if (mode < 2.5) {
    vec3 q = floor(clamp(src,0.0,1.0)*hashLevels+0.5)/max(hashLevels,1.0);
    float h = fx_hash(q.rg*17.0 + q.b*31.0);
    vec3 hashCol = fx_hsv2rgb(vec3(h, 0.72, 0.92));
    vec3 idCol = m1*id1Color.rgb + m2*id2Color.rgb + m3*id3Color.rgb + m4*id4Color.rgb;
    col = mix(src, hashCol, hashAmt/100.0);
    col = mix(col, idCol, clamp(matte,0.0,1.0)*0.55);
    outA = 1.0;
  } else if (mode < 3.5) {
    vec2 d = fx_uv(vec2(max(outlineWidth,0.5)));
    float nb = cm_id(fx_straight(fx_src(uv+vec2(d.x,0.0))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness);
    nb = max(nb, cm_id(fx_straight(fx_src(uv-vec2(d.x,0.0))).rgb, id1On, id1Color.rgb, id1Tolerance, id1Softness));
    float ol = clamp(abs(matte - nb)*2.0, 0.0, 1.0);
    col = mix(src, outlineColor.rgb, ol);
    outA = max(orig.a, ol);
  } else {
    vec3 tint = m1*vec3(1.0,0.25,0.2) + m2*vec3(0.2,0.55,1.0) + m3*vec3(0.25,1.0,0.45) + m4*vec3(1.0,0.85,0.2);
    col = mix(src, tint, clamp(matte,0.0,1.0) * previewOpacity/100.0);
    outA = 1.0;
  }
  col = mix(src, col, clamp(amount/100.0,0.0,1.0));
  outA = mix(orig.a, outA, clamp(amount/100.0,0.0,1.0));
  return gm_post(fx_out(vec4(col, outA)), uv, orig);
}

// ---- overall2 batch G character stage: Other AE Plugins / matte (independent maths) ----
vec4 vg2_srcS(vec2 vg2_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg2_uv, 0.0)); }
vec4 vg2_signature(vec4 vg2_premul, vec2 vg2_uv) {
  vec4 vg2_col = aurea_unpremultiply(vg2_premul);
  vec4 vg2_src = vg2_srcS(vg2_uv);
  float vg2_lum = aurea_luma(max(vg2_src.rgb, vec3(0.0)));
  vec2 vg2_e = vec2(3.370) / max(aurea.region.zw, vec2(1.0));
  vec4 vg2_bl = 0.25 * (vg2_srcS(vg2_uv + vg2_e) + vg2_srcS(vg2_uv - vg2_e)
             + vg2_srcS(vg2_uv + vec2(vg2_e.x, -vg2_e.y)) + vg2_srcS(vg2_uv + vec2(-vg2_e.x, vg2_e.y)));
  vec2 vg2_grad = vec2(aurea_luma(vg2_srcS(vg2_uv + vec2(vg2_e.x, 0.0)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(vg2_e.x, 0.0)).rgb),
                      aurea_luma(vg2_srcS(vg2_uv + vec2(0.0, vg2_e.y)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(0.0, vg2_e.y)).rgb));
  float vg2_edge = clamp(length(vg2_grad) * 3.0, 0.0, 1.0);
  float vg2_hi = smoothstep(0.62, 1.0, vg2_lum);
  vec3 vg2_tint = vec3(0.995, 1.010, 1.016);
  vec3 vg2_sig = mix(vg2_col.rgb, mix(vec3(vg2_lum), vg2_col.rgb, 0.92), vg2_edge);
  float vg2_sigA = clamp((vg2_col.a - 0.015) / 0.97, 0.0, 1.0);
  float vg2_k = clamp(0.242 * (clamp(amount / 300.0, 0.0, 1.15)), 0.0, 0.42);
  vec3 vg2_out = mix(vg2_col.rgb, max(vg2_sig, vec3(0.0)), vg2_k);
  float vg2_outA = clamp(mix(vg2_col.a, vg2_sigA, vg2_k), 0.0, 1.0);
  return aurea_premultiply(vec4(vg2_out, vg2_outA));
}
vec4 aurea_main(vec2 uv) { return vg2_signature(vg2_core_main(uv), uv); }
