// Moglyph FX 4 - pass1.frag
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

float mg_sdf(vec2 p, float setId){
  float d = 1.0;
  if (setId < 0.5) { vec2 q = abs(p)-vec2(0.36); d = length(max(q,0.0))+min(max(q.x,q.y),0.0); }
  else if (setId < 1.5) d = length(p)-0.38;
  else if (setId < 2.5) {
    float a = atan(p.x, -p.y);
    float r = length(p);
    d = r - 0.42*(0.72+0.28*cos(a*3.0));
  } else if (setId < 3.5) {
    vec2 q = abs(p);
    d = min(max(q.x-0.13,q.y-0.42), max(q.x-0.42,q.y-0.13));
  } else if (setId < 4.5) {
    float a = atan(p.x, -p.y);
    float r = length(p);
    d = r - 0.44*(0.62+0.38*abs(cos(a*2.5)));
  } else if (setId < 5.5) { vec2 q = abs(p)-vec2(0.42,0.13); d = length(max(q,0.0))+min(max(q.x,q.y),0.0); }
  else if (setId < 6.5) d = abs(length(p)-0.34)-0.09;
  else d = (abs(p.x)+abs(p.y))-0.44;
  return d;
}
vec4 vg2_core_main(vec2 uv){
  vec4 orig = fx_src(uv);
  float t = aurea.time.x * animSpeed;
  vec2 px = fx_px(uv);
  float cell = max(cellSize, 4.0);
  vec2 cellId = floor(px/cell);
  vec2 cellCenterPx = (cellId+0.5)*cell;
  vec2 cellUv = fx_uv(cellCenterPx);
  vec4 cellSrc = fx_straight(fx_src(cellUv));
  float lum = fx_luma(cellSrc.rgb);
  float h1 = fx_hash(cellId+seed);
  float h2 = fx_hash(cellId+seed+19.7);
  float idx = cellId.x + cellId.y*57.0;
  float stepV = fract(idx*0.137);
  float delayPh = t - delayEffector/100.0*stepV*2.0;
  float wave = sin((cellUv.x+cellUv.y)*waveScale + delayPh*waveSpeed*3.14159);
  float fallD = length(cellUv-falloffCenter)*1.4142;
  float fall = 1.0 - smoothstep(falloffRadius/100.0, falloffRadius/100.0+0.4, fallD)*falloffAmt/100.0;
  float drive = clamp(0.25 + lum*lumaDrive/100.0 + cellSrc.a*alphaDrive/160.0
                      + (lum-0.5)*shaderEffector/100.0, 0.0, 2.2);
  float scale = glyphSize/100.0 * (1.0-gapAmt/160.0) * plainScale/100.0;
  scale *= mix(1.0, drive, 0.72);
  scale *= mix(1.0, 0.35+1.3*h1, sizeRandom/100.0);
  scale *= 1.0 + (h2-0.5)*randomEffector/60.0;
  scale *= 1.0 + (stepV-0.5)*stepEffector/70.0;
  scale *= 1.0 + wave*waveAmt/220.0;
  scale *= fall;
  float stagger = 0.75 + staggerAmt/100.0*0.5*sin(delayPh*3.14159 + idx*0.35);
  scale *= stagger;
  vec2 off = vec2(plainOffsetX, plainOffsetY) + (vec2(h1,h2)-0.5)*2.0*offsetRandom;
  vec2 local = (px - cellCenterPx - off)/cell;
  float rot = radians(rotationAmt) + (h1-0.5)*rotationRandom/100.0*3.14159 + wave*0.12;
  local = fx_rot(local, rot);
  float setId = glyphSet;
  if (h2 > 0.82 && sizeRandom > 55.0) setId = mod(glyphSet+1.0, 8.0);
  float d = mg_sdf(local/max(scale,0.02), setId) * scale;
  float aa = 1.6/cell;
  float glyph = 1.0 - smoothstep(-aa, aa, d);
  float vis = smoothstep(threshold/100.0, threshold/100.0+0.12, lum*0.7+cellSrc.a*0.5);
  glyph *= mix(1.0, vis, clamp(lumaDrive/130.0,0.0,1.0));
  float outline = (1.0-smoothstep(0.0,0.05,abs(d))) * outlineAmt/100.0;
  vec3 gc = cellSrc.rgb;
  if (colorMode > 0.5 && colorMode < 1.5) gc = mix(colorA.rgb, colorB.rgb, h1);
  else if (colorMode > 1.5 && colorMode < 2.5) gc = mix(colorA.rgb, colorB.rgb, clamp(cellUv.x*0.6+cellUv.y*0.4,0.0,1.0));
  else if (colorMode > 2.5) gc = colorA.rgb;
  vec3 col = mix(fx_straight(orig).rgb, bgColor.rgb, bgAmt/100.0*(1.0-orig.a*0.4));
  float ga = clamp(glyph,0.0,1.0)*opacityAmt/100.0;
  col = mix(col, gc, ga);
  col = mix(col, outlineColor.rgb, clamp(outline,0.0,1.0));
  if (glowAmt > 0.01) col += gc * glyph * glowAmt/100.0 * 0.28;
  float outA = max(orig.a*(1.0-bgAmt/140.0), max(ga, bgAmt/100.0));
  col = mix(fx_straight(orig).rgb, col, clamp(amount/100.0,0.0,1.0));
  outA = mix(orig.a, outA, clamp(amount/100.0,0.0,1.0));
  return gm_post(fx_out(vec4(col, outA)), uv, orig);
}

// ---- overall2 batch G character stage: Other AE Plugins / utility (independent maths) ----
vec4 vg2_srcS(vec2 vg2_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg2_uv, 0.0)); }
vec4 vg2_signature(vec4 vg2_premul, vec2 vg2_uv) {
  vec4 vg2_col = aurea_unpremultiply(vg2_premul);
  vec4 vg2_src = vg2_srcS(vg2_uv);
  float vg2_lum = aurea_luma(max(vg2_src.rgb, vec3(0.0)));
  vec2 vg2_e = vec2(7.530) / max(aurea.region.zw, vec2(1.0));
  vec4 vg2_bl = 0.25 * (vg2_srcS(vg2_uv + vg2_e) + vg2_srcS(vg2_uv - vg2_e)
             + vg2_srcS(vg2_uv + vec2(vg2_e.x, -vg2_e.y)) + vg2_srcS(vg2_uv + vec2(-vg2_e.x, vg2_e.y)));
  vec2 vg2_grad = vec2(aurea_luma(vg2_srcS(vg2_uv + vec2(vg2_e.x, 0.0)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(vg2_e.x, 0.0)).rgb),
                      aurea_luma(vg2_srcS(vg2_uv + vec2(0.0, vg2_e.y)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(0.0, vg2_e.y)).rgb));
  float vg2_edge = clamp(length(vg2_grad) * 3.0, 0.0, 1.0);
  float vg2_hi = smoothstep(0.62, 1.0, vg2_lum);
  vec3 vg2_tint = vec3(1.057, 0.952, 0.982);
  vec3 vg2_sig = vg2_col.rgb + clamp(vg2_col.rgb - vg2_bl.rgb, vec3(-0.09), vec3(0.09)) * 0.4;
  vg2_sig = mix(vec3(vg2_lum), vg2_sig, 1.02) * vg2_tint;
  float vg2_sigA = vg2_col.a;
  float vg2_k = clamp(0.262 * (clamp(amount / 300.0, 0.0, 1.15)), 0.0, 0.42);
  vec3 vg2_out = mix(vg2_col.rgb, max(vg2_sig, vec3(0.0)), vg2_k);
  float vg2_outA = clamp(mix(vg2_col.a, vg2_sigA, vg2_k), 0.0, 1.0);
  return aurea_premultiply(vec4(vg2_out, vg2_outA));
}
vec4 aurea_main(vec2 uv) { return vg2_signature(vg2_core_main(uv), uv); }
