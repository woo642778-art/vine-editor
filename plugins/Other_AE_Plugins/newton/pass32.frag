// Newton extension pass: Alpha shaping + blend/mix with source.
// Gated by its Show Section toggle; defaults are the identity.
vec4 vg_core_main(vec2 uv) {
    vec4 c = textureLod(t30, uv, 0.0);
    vec2 texel = 1.0 / max(aurea.region.zw, vec2(1.0));
    float a = c.a;
    if (abs(v3AlphaChoke) > 0.5) {
        vec2 o = texel * abs(v3AlphaChoke);
        float a1 = textureLod(t30, uv + vec2(o.x, 0.0), 0.0).a;
        float a2 = textureLod(t30, uv - vec2(o.x, 0.0), 0.0).a;
        float a3 = textureLod(t30, uv + vec2(0.0, o.y), 0.0).a;
        float a4 = textureLod(t30, uv - vec2(0.0, o.y), 0.0).a;
        a = v3AlphaChoke > 0.0 ? min(a, min(min(a1, a2), min(a3, a4)))
                               : max(a, max(max(a1, a2), max(a3, a4)));
    }
    a = clamp(a * v3AlphaGain, 0.0, 1.0);
    a = pow(max(a, 0.0), 1.0 / max(v3AlphaGamma, 0.05));
    if (v3AlphaThreshold > 0.01) {
        float thr = v3AlphaThreshold * 0.01;
        float soft = max(v3AlphaSoftness * 0.01, 0.001);
        a = smoothstep(thr - soft, thr + soft, a);
    }
    a *= v3Opacity2 * 0.01;
    vec3 rgb = c.rgb / max(c.a, 0.0001);
    // Premult Fix compensates edge darkening from premultiplication.
    rgb *= 1.0 + v3PremultFix * 0.01 * (1.0 - a);
    vec4 src = textureLod(aurea_source, uv, 0.0);
    vec3 srcRgb = src.rgb / max(src.a, 0.0001);
    int mode = int(floor(v3BlendMode2 + 0.5));
    vec3 blended = rgb;
    if (mode == 1) blended = srcRgb + rgb;
    else if (mode == 2) blended = srcRgb * rgb;
    else if (mode == 3) blended = srcRgb + rgb - srcRgb * rgb;
    else if (mode == 4)
        blended = mix(2.0 * srcRgb * rgb,
                      1.0 - 2.0 * (1.0 - srcRgb) * (1.0 - rgb),
                      step(0.5, srcRgb));
    else if (mode == 5)
        blended = srcRgb * rgb * 2.0
                + srcRgb * srcRgb * (1.0 - 2.0 * rgb);
    else if (mode == 6)
        blended = mix(2.0 * srcRgb * rgb,
                      1.0 - 2.0 * (1.0 - srcRgb) * (1.0 - rgb),
                      step(0.5, rgb));
    else if (mode == 7) blended = min(srcRgb, rgb);
    else if (mode == 8) blended = max(srcRgb, rgb);
    else if (mode == 9) blended = abs(srcRgb - rgb);
    float mixAmt = clamp(v3Mix2 * 0.01, 0.0, 1.0);
    vec3 outRgb = mix(srcRgb, blended, mixAmt);
    float outA = mode == 0 ? mix(src.a, a, mixAmt)
                           : max(src.a, a * mixAmt);
    outA = clamp(outA, 0.0, 1.0);
    return vec4(max(outRgb, vec3(0.0)) * outA, outA);
}

// ---- vendor signature stage (batch G 2026-12-22): Motion Boutique / shape3d ----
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
  vec2 vg_e = vg_px2uv(vec2(3.632 * (0.45 + vg_det * 0.55)));
  vec4 vg_bl = 0.25 * (vg_srcS(vg_uv + vg_e) + vg_srcS(vg_uv - vg_e)
             + vg_srcS(vg_uv + vec2(vg_e.x, -vg_e.y)) + vg_srcS(vg_uv + vec2(-vg_e.x, vg_e.y)));
  vec2 vg_grad = vec2(vg_lumaOf(vg_srcS(vg_uv + vec2(vg_e.x, 0.0)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(vg_e.x, 0.0)).rgb),
                      vg_lumaOf(vg_srcS(vg_uv + vec2(0.0, vg_e.y)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(0.0, vg_e.y)).rgb));
  float vg_edge = clamp(length(vg_grad) * 3.2, 0.0, 1.0);
  float vg_hi = smoothstep(0.433, 1.0, vg_lum);

  // 3D/shape character: luma-gradient normal relighting with specular and
  // rim, so flat artwork gains modelled form without a mesh.
  vec3 vg_n = normalize(vec3(-vg_grad * 0.807 * 2.4, 1.0));
  vec3 vg_ld = normalize(vec3(cos(0.899 * 6.2831853), sin(0.899 * 6.2831853), 0.85));
  float vg_diff = clamp(dot(vg_n, vg_ld), 0.0, 1.0);
  float vg_spec = pow(clamp(dot(reflect(-vg_ld, vg_n), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 24.0 + 0.807 * 40.0);
  float vg_rim = pow(clamp(1.0 - vg_n.z, 0.0, 1.0), 2.0) * vg_edge;
  vec3 vg_sig = vg_col.rgb * (0.80 + 0.42 * vg_diff) + vg_spec * vec3(1.000, 1.000, 1.000) * 0.35 + vg_rim * vec3(1.000, 1.000, 1.000) * 0.30;
  float vg_sigA = vg_col.a;

  float vg_k = clamp(0.30 * (clamp(masterMix / 100.0, 0.0, 1.15)) * (0.55 + vg_det * 0.45), 0.0, 0.92);
  vec3 vg_out = mix(vg_col.rgb, max(vg_sig, vec3(0.0)), vg_k);
  float vg_outA = clamp(mix(vg_col.a, vg_sigA, vg_k), 0.0, 1.0);
  // overall2 batch G: second family term (shape3d)
  vg_out += vg_edge * vg_hi * vec3(0.85, 0.92, 1.05) * 0.08 * vg_k; // rim settle
    vg_out *= 0.97 + 0.06 * clamp(vg_lum, 0.0, 1.0);
  return aurea_premultiply(vec4(max(vg_out, vec3(0.0)), clamp(vg_outA, 0.0, 1.0)));
}
vec4 aurea_main(vec2 uv) { return vg_signature(vg_core_main(uv), uv); }
