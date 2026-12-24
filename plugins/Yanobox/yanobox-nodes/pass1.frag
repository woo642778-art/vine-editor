// Yanobox Nodes - pass1.frag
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

vec2 nd_pos(float i, float t){
  float fi = i;
  vec2 h = fx_hash2(vec2(fi*1.37+seed, seed*0.71+fi));
  vec2 p;
  if (distribution < 0.5) p = h;
  else if (distribution < 1.5) {
    float cols = ceil(sqrt(max(nodeCount*1.6, 0.0)));
    float rows = ceil(nodeCount/max(cols, 1e-6));
    p = vec2((mod(fi, max(cols, 1e-6))+0.5)/max(cols, 1e-6), (floor(fi/max(cols, 1e-6))+0.5)/max(rows,1.0));
    p += (h-0.5)*0.06;
  } else if (distribution < 2.5) {
    float a = fi/max(nodeCount,1.0)*6.2831853;
    float r = 0.16 + 0.30*fract(fi*0.618);
    p = vec2(0.5)+vec2(cos(a),sin(a))*r;
  } else if (distribution < 3.5) {
    float a = fi*2.399963;
    float r = 0.44*sqrt(max(fi/max(nodeCount,1.0), 0.0));
    p = vec2(0.5)+vec2(cos(a),sin(a))*r;
  } else if (distribution < 4.5) {
    vec2 c0 = fx_hash2(vec2(floor(fi/6.0)+seed, 3.3));
    p = c0 + (h-0.5)*0.34;
  } else {
    p = h;
  }
  p = center + (p-0.5)*spread/100.0;
  vec2 drift = vec2(sin(t*driftSpeed + fi*1.7), cos(t*driftSpeed*0.83 + fi*2.3));
  p += fx_uv(drift * driftAmt);
  float rot = radians(rotationAmt) + t*rotationSpeed*0.0174533;
  p = center + fx_rot(p-center, rot);
  p = mix(p, center, mouseAttract/100.0*0.35);
  return p;
}
float nd_seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p-a; vec2 ba = b-a;
  float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-6), 0.0, 1.0);
  return length(pa-ba*h);
}
vec4 vg_core_main(vec2 uv){
  vec4 orig = fx_src(uv);
  float t = aurea.time.x;
  vec2 px = fx_px(uv);
  float aspect = aurea.region.z/max(aurea.region.w,1.0);
  vec3 col = mix(fx_straight(orig).rgb, bgColor.rgb, bgAmt/100.0*(1.0-fx_straight(orig).a*sourceMix/100.0));
  col = mix(col, fx_straight(orig).rgb, sourceMix/100.0*fx_straight(orig).a);
  float outA = max(orig.a, bgAmt/100.0);
  float linkGlow = 0.0;
  for (int i = 0; i < 32; i++) {
    if (float(i) >= nodeCount) break;
    vec2 pi = nd_pos(float(i), t);
    float srcL = fx_luma(fx_straight(fx_src(pi)).rgb);
    float depth = 0.45 + 0.55*fx_hash1(float(i)+seed);
    float fade = mix(1.0, depth, depthFade/100.0);
    for (int k = 1; k <= 3; k++) {
      if (float(k) > linksPerNode) break;
      float j = mod(float(i) + float(k)*float(k==1?1:(k==2?5:11)), max(nodeCount,1.0));
      vec2 pj = nd_pos(j, t);
      float dNodes = length((pi-pj)*vec2(aspect,1.0));
      if (dNodes < linkDistance/100.0) {
        float d = nd_seg(px, fx_px(pi), fx_px(pj));
        float w = max(linkWidth,0.2);
        float line = 1.0 - smoothstep(w*0.5, w*0.5+1.2, d);
        float pulse = 0.65 + linkPulse/100.0*0.6*sin(t*pulseSpeed*3.0 - float(i)*0.8);
        float a = line * linkOpacity/100.0 * fade * pulse * (1.0-dNodes/(linkDistance/100.0)*0.55);
        col = mix(col, linkColor.rgb, clamp(a,0.0,1.0));
        linkGlow = max(linkGlow, a);
        outA = max(outA, a);
      }
    }
    if (triangleFill > 0.01 && i + 2 < 32 && float(i+2) < nodeCount) {
      vec2 pa = nd_pos(float(i),t); vec2 pb = nd_pos(float(i+1),t); vec2 pc = nd_pos(float(i+2),t);
      vec2 e0 = pb-pa; vec2 e1 = pc-pb; vec2 e2 = pa-pc;
      float s0 = (uv.x-pa.x)*e0.y-(uv.y-pa.y)*e0.x;
      float s1 = (uv.x-pb.x)*e1.y-(uv.y-pb.y)*e1.x;
      float s2 = (uv.x-pc.x)*e2.y-(uv.y-pc.y)*e2.x;
      float inside = ((s0>0.0&&s1>0.0&&s2>0.0)||(s0<0.0&&s1<0.0&&s2<0.0)) ? 1.0 : 0.0;
      float triA = inside * triangleFill/100.0 * 0.35 * fade;
      col = mix(col, fillColor.rgb, clamp(triA,0.0,1.0));
    }
    float dPx = length(px - fx_px(pi));
    float sz = nodeSize * mix(1.0, 0.4+1.3*fx_hash1(float(i)*2.1+seed), sizeRandom/100.0);
    sz *= 1.0 + pulseAmt/100.0*0.45*sin(t*pulseSpeed*3.14159 + float(i)*1.3);
    sz *= 0.65 + sourceInfluence/100.0*srcL;
    float node = 1.0 - smoothstep(sz*0.5, sz*0.5+1.5, dPx);
    float ring = (1.0-smoothstep(0.0,2.0,abs(dPx-sz*0.85))) * 0.55;
    vec3 nc = mix(nodeColor.rgb, nodeColor2.rgb, fract(float(i)*0.618)*colorMix/100.0 + (distribution>4.5?srcL*0.3:0.0));
    float na = clamp(max(node, ring),0.0,1.0) * nodeOpacity/100.0 * fade;
    col = mix(col, nc, na);
    outA = max(outA, na);
    linkGlow = max(linkGlow, na*0.8);
  }
  if (glowAmt > 0.01) {
    col += mix(linkColor.rgb, nodeColor.rgb, 0.5) * linkGlow * glowAmt/100.0 * clamp(glowRadius/36.0,0.2,2.0) * 0.35;
  }
  if (vignetteAmt > 0.01) {
    float vd = length((uv-0.5)*vec2(1.18,1.0))*1.4142;
    col *= 1.0 - smoothstep(0.5,1.25,vd)*vignetteAmt/100.0;
  }
  col = mix(fx_straight(orig).rgb, col, clamp(amount/100.0,0.0,1.0));
  outA = mix(orig.a, outA, clamp(amount/100.0,0.0,1.0));
  return gm_post(fx_out(vec4(col, outA)), uv, orig);
}

// ---- vendor signature stage (batch G 2026-12-22): Yanobox / plexus ----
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
  vec2 vg_e = vg_px2uv(vec2(40.749 * (0.45 + vg_det * 0.55)));
  vec4 vg_bl = 0.25 * (vg_srcS(vg_uv + vg_e) + vg_srcS(vg_uv - vg_e)
             + vg_srcS(vg_uv + vec2(vg_e.x, -vg_e.y)) + vg_srcS(vg_uv + vec2(-vg_e.x, vg_e.y)));
  vec2 vg_grad = vec2(vg_lumaOf(vg_srcS(vg_uv + vec2(vg_e.x, 0.0)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(vg_e.x, 0.0)).rgb),
                      vg_lumaOf(vg_srcS(vg_uv + vec2(0.0, vg_e.y)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(0.0, vg_e.y)).rgb));
  float vg_edge = clamp(length(vg_grad) * 3.2, 0.0, 1.0);
  float vg_hi = smoothstep(0.510, 1.0, vg_lum);

  // Plexus character: hash-placed points displaced by luma, joined by
  // cell-edge filaments whose visibility follows image brightness.
  vec2 vg_gp = vg_uv * aurea.region.zw / 40.749;
  vec2 vg_cell = floor(vg_gp); vec2 vg_f = fract(vg_gp);
  vec2 vg_pt = 0.5 + (vec2(aurea_hash(vg_cell + 0.435), aurea_hash(vg_cell + 0.435 + 7.3)) - 0.5) * 0.7;
  vg_pt += vg_grad * 0.920 * 0.35;
  float vg_dot = exp(-length(vg_f - vg_pt) * length(vg_f - vg_pt) * 26.0);
  float vg_line = exp(-min(min(vg_f.x, 1.0 - vg_f.x), min(vg_f.y, 1.0 - vg_f.y)) * 14.0);
  float vg_net = (vg_dot * 1.2 + vg_line * 0.45) * smoothstep(0.08, 0.75, vg_lum);
  vec3 vg_sig = vg_col.rgb + vec3(0.920, 0.960, 1.100) * vg_net * 0.920;
  float vg_sigA = clamp(vg_col.a + vg_net * 0.55, 0.0, 1.0);

  float vg_k = clamp(0.80 * (clamp(amount / 100.0, 0.0, 1.15)) * (0.55 + vg_det * 0.45), 0.0, 0.92);
  vec3 vg_out = mix(vg_col.rgb, max(vg_sig, vec3(0.0)), vg_k);
  float vg_outA = clamp(mix(vg_col.a, vg_sigA, vg_k), 0.0, 1.0);
  // overall2 batch G: second family term (plexus)
  float vg_o2sp = pow(clamp(vg_edge, 0.0, 1.0), 3.0);
    vg_out += vg_o2sp * vec3(0.75, 0.90, 1.10) * 0.10 * vg_k; // filament glint
    vg_outA = clamp(vg_outA + vg_o2sp * 0.05 * vg_k, 0.0, 1.0);
  return aurea_premultiply(vec4(max(vg_out, vec3(0.0)), clamp(vg_outA, 0.0, 1.0)));
}
vec4 aurea_main(vec2 uv) { return vg_signature(vg_core_main(uv), uv); }
