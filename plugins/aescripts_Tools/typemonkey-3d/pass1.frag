// TypeMonkey 3D - pass1.frag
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

float em_time() {
    float q_t = aurea.time.x * (animSpeed * 0.01) + animPhase;
    if (loopDuration > 0.05) q_t = mod(q_t, max(loopDuration, 1e-6));
    return q_t;
}
vec4 em_src(vec2 q_uv) { return fx_straight(fx_src(q_uv)); }
float em_edge(vec2 q_uv, float q_px) {
    vec2 q_o = fx_uv(vec2(max(q_px, 0.5)));
    float q_x = fx_src(q_uv + vec2(q_o.x, 0.0)).a - fx_src(q_uv - vec2(q_o.x, 0.0)).a;
    float q_y = fx_src(q_uv + vec2(0.0, q_o.y)).a - fx_src(q_uv - vec2(0.0, q_o.y)).a;
    float q_lx = fx_luma(em_src(q_uv + vec2(q_o.x, 0.0)).rgb)
               - fx_luma(em_src(q_uv - vec2(q_o.x, 0.0)).rgb);
    return clamp(length(vec2(q_x, q_y)) * 1.6 + abs(q_lx) * 1.2, 0.0, 1.5);
}
vec3 em_sat(vec3 q_c, float q_amt) {
    float q_l = fx_luma(q_c);
    return max(mix(vec3(q_l), q_c, q_amt), vec3(0.0));
}
vec3 em_hue(vec3 q_c, float q_ang) {
    vec3 q_hsv = fx_rgb2hsv(max(q_c, vec3(0.0)));
    q_hsv.x = fract(q_hsv.x + q_ang / 6.2831853);
    return fx_hsv2rgb(q_hsv);
}
int em_taps() {
    int q_i = int(floor(quality + 0.5));
    if (q_i == 0) return 12;
    if (q_i == 1) return 20;
    if (q_i == 2) return 32;
    return 48;
}

vec4 core_main(vec2 uv){
 vec4 src=em_src(uv); float t=em_time();
 float sway=sin(t*swaySpeed*0.04)*swayAmt*0.01;
 float pop=popAmt>0.5?clamp(t/max(popTime,0.05),0.0,1.0):1.0;
 float popE=1.0-pow(max(1.0-pop, 0.0), 3.0);
 vec2 dir=fx_dir(depthAngle+sway*0.6);
 float depth=depthPx*(0.35+0.65*popE)*(mode>0.5&&mode<1.5?1.8:1.0);
 vec4 col=vec4(bgColor.rgb,bgOpacity*0.01);
 // shadow
 vec2 shUv=uv-fx_uv(vec2(shadowOffsetPx*0.7,shadowOffsetPx));
 float shA=fx_blur_src(shUv,max(shadowBlurPx,1.0),16).a*shadowAmt*0.01;
 col.rgb=mix(col.rgb,vec3(0.0),clamp(shA,0.0,1.0)*0.75); col.a=max(col.a,shA*0.8);
 // extruded sides: march alpha backwards along depth
 float sideA=0.0; float sideT=1.0;
 int steps=int(clamp(float(depthSteps),2.0,48.0));
 for(int i=0;i<48;i++){ if(i>=steps) break;
   float k=float(i)/float(steps-1);
   float a=fx_src(uv-fx_uv(dir*depth*k)).a;
   if(a>0.03&&sideA<0.5){sideA=a;sideT=k;} }
 float light=0.55+0.45*cos(depthAngle-lightAngle);
 vec3 side=mix(sideColor.rgb,sideEndColor.rgb,sideT);
 side*=mix(1.0,light,sideShade*0.01);
 if(mode>2.5) side*=0.75+0.25*step(0.5,fract(sideT*depthSteps*0.5));
 col.rgb=mix(col.rgb,side,clamp(sideA,0.0,1.0)); col.a=max(col.a,sideA);
 // outline: dilated alpha minus face
 float dil=fx_blur_src(uv,max(outlinePx,0.5),16).a;
 float outA=clamp(dil*1.6-src.a,0.0,1.0)*step(0.1,outlinePx);
 col.rgb=mix(col.rgb,outlineColor.rgb,outA); col.a=max(col.a,outA);
 // face
 float g=clamp(dot(uv-vec2(0.5),fx_dir(gradientAngle))+0.5,0.0,1.0);
 vec3 face=mix(src.rgb,faceColor.rgb,faceMix*0.01);
 face=mix(face,gradientColor.rgb,g*gradientAmt*0.01);
 float tex=fx_fbm(fx_px(uv)/max(textureScale,2.0)+vec2(float(seed)),3);
 face*=1.0+(tex-0.5)*textureAmt*0.006;
 if(mode>1.5&&mode<2.5) face*=1.12;
 col.rgb=mix(col.rgb,face,src.a); col.a=max(col.a,src.a);
 // bevel highlight on lit edge
 float bev=clamp(em_edge(uv,max(bevelPx,0.5))*bevelAmt*0.01,0.0,1.0)*src.a;
 col.rgb=mix(col.rgb,bevelColor.rgb,bev*0.7);
 col.a*=opacity*0.01;
 return mix(src,col,clamp(amount*0.01,0.0,1.0));
}

vec4 em_finish(vec4 q_eff, vec2 q_uv) {
    vec4 q_srcP = fx_src(q_uv);
    vec4 q_base = fx_straight(q_srcP);
    vec4 q_c = fx_straight(q_eff);
    if (abs(detailAmount) > 0.5) {
        vec4 q_b = fx_straight(fx_blur_src(q_uv, detailRadius, em_taps()));
        q_c.rgb += (q_c.rgb - q_b.rgb) * (detailAmount * 0.01);
    }
    float q_e = em_edge(q_uv, max(detailRadius * 0.5, 1.0));
    if (edgeAmount > 0.5) {
        float q_m = smoothstep(edgeThreshold * 0.01, edgeThreshold * 0.01 + 0.3, q_e);
        q_c.rgb = mix(q_c.rgb, edgeColor.rgb, clamp(q_m * edgeAmount * 0.01, 0.0, 1.0));
        q_c.a = max(q_c.a, q_m * clamp(edgeAmount * 0.01, 0.0, 1.0));
    }
    float q_l = fx_luma(q_c.rgb);
    q_c.rgb = mix(q_c.rgb, wheelShadowColor.rgb * (0.25 + q_l),
                  (1.0 - smoothstep(0.0, 0.5, q_l)) * wheelShadowAmt * 0.007);
    q_c.rgb = mix(q_c.rgb, wheelMidColor.rgb * (0.35 + q_l),
                  clamp(1.0 - abs(q_l - 0.5) * 2.0, 0.0, 1.0) * wheelMidAmt * 0.007);
    q_c.rgb = mix(q_c.rgb, wheelHighColor.rgb * (0.45 + q_l * 0.8),
                  smoothstep(0.5, 1.0, q_l) * wheelHighAmt * 0.007);
    q_c.rgb *= vec3(chanRedGain, chanGreenGain, chanBlueGain) * 0.01;
    q_c.a = clamp(q_c.a * chanAlphaGain * 0.01, 0.0, 1.0);
    if (abs(sharpAmt) > 0.5) {
        vec4 q_b = fx_straight(fx_blur_src(q_uv, sharpRadius, 16));
        q_c.rgb += (q_c.rgb - q_b.rgb) * (sharpAmt * 0.01);
    }
    if (halationAmt > 0.5) {
        vec4 q_b = fx_blur_src(q_uv, halationRadius, 20);
        float q_m = smoothstep(0.4, 0.95, fx_luma(q_b.rgb));
        q_c.rgb += halationColor.rgb * q_m * halationAmt * 0.0055;
        q_c.a = max(q_c.a, q_m * clamp(halationAmt * 0.01, 0.0, 1.0) * 0.6);
    }
    if (chromaticAmt > 0.05) {
        vec2 q_o = fx_uv(fx_dir(chromaticAngle) * chromaticAmt);
        vec4 q_r = em_src(q_uv + q_o);
        vec4 q_b2 = em_src(q_uv - q_o);
        q_c.rgb = mix(q_c.rgb, vec3(q_r.r, q_c.g, q_b2.b),
                      clamp(chromaticAmt / 24.0, 0.0, 1.0) * 0.85);
    }
    if (posterizeAmt > 0.5 && posterizeSteps > 1.5) {
        vec3 q_p = floor(clamp(q_c.rgb, 0.0, 1.5) * posterizeSteps + 0.5) / max(posterizeSteps, 1e-6);
        q_c.rgb = mix(q_c.rgb, q_p, posterizeAmt * 0.01);
    }
    if (duotoneAmt > 0.5) {
        vec3 q_d = mix(duotoneShadow.rgb, duotoneHigh.rgb, clamp(q_l, 0.0, 1.0));
        q_c.rgb = mix(q_c.rgb, q_d, duotoneAmt * 0.01);
    }
    if (invertAmt > 0.5)
        q_c.rgb = mix(q_c.rgb, vec3(1.0) - clamp(q_c.rgb, 0.0, 1.0), invertAmt * 0.01);
    if (pixelateAmt > 0.5) {
        vec2 q_px = fx_px(q_uv);
        vec2 q_cell = (floor(q_px / max(pixelateSize, 1.0)) + 0.5) * max(pixelateSize, 1.0);
        q_c = mix(q_c, em_src(fx_uv(q_cell)), pixelateAmt * 0.01);
    }
    float q_temp = gradeTemperature * 0.01;
    float q_tint = gradeTint * 0.01;
    q_c.rgb *= vec3(1.0 + q_temp * 0.35, 1.0 - q_tint * 0.22, 1.0 - q_temp * 0.35);
    q_c.rgb *= gradeBrightness * 0.01;
    q_c.rgb = (q_c.rgb - vec3(0.18)) * (gradeContrast * 0.01) + vec3(0.18);
    q_c.rgb = pow(max(q_c.rgb, vec3(0.0)), vec3(1.0 / max(gradeGamma, 0.05)));
    q_c.rgb = em_sat(q_c.rgb, gradeSaturation * 0.01);
    if (abs(gradeHue) > 0.001) q_c.rgb = em_hue(q_c.rgb, gradeHue);
    if (bloomAmount > 0.5 && bloomRadius > 0.5) {
        float q_th = bloomThreshold * 0.01;
        vec4 q_b = fx_bright(q_eff, q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        q_c.rgb += (q_b.rgb / 5.0) * (bloomAmount * 0.01);
    }
    if (pulseAmount > 0.5) {
        float q_p = sin(aurea.time.x * pulseSpeed * 6.2831853
                        + fx_hash1(float(seed)) * 6.2831853);
        q_c.rgb *= 1.0 + q_p * pulseAmount * 0.0045;
    }
    if (vignetteAmount > 0.5) {
        float q_d = length(q_uv - vec2(0.5)) * 1.4142;
        q_c.rgb *= 1.0 - smoothstep(vignetteRadius * 0.01,
            vignetteRadius * 0.01 + max(vignetteSoftness * 0.01, 0.01), q_d)
            * vignetteAmount * 0.01;
    }
    if (grainAmount > 0.5) {
        float q_frame = grainAnimated > 0.5 ? floor(aurea.time.x * 24.0) : 0.0;
        vec2 q_cell = floor(fx_px(q_uv) / max(grainSize, 0.25));
        float q_g = fx_hash(q_cell + vec2(float(seed), q_frame * 13.7));
        q_c.rgb += vec3(q_g - 0.5) * grainAmount * 0.0035
                 * (0.35 + 0.65 * (1.0 - clamp(fx_luma(q_c.rgb), 0.0, 1.0)));
    }
    float q_l2 = fx_luma(q_base.rgb);
    float q_prot = smoothstep(0.65, 1.0, q_l2) * highlightProtect * 0.01
                 + (1.0 - smoothstep(0.0, 0.35, q_l2)) * shadowProtect * 0.01;
    q_c.rgb = mix(q_c.rgb, q_base.rgb, clamp(q_prot, 0.0, 1.0));
    if (saturationGuard > 0.5) {
        vec3 q_hsv = fx_rgb2hsv(max(q_c.rgb, vec3(0.0)));
        q_hsv.y = min(q_hsv.y, 1.0 - saturationGuard * 0.006);
        q_c.rgb = fx_hsv2rgb(q_hsv);
    }
    if (borderFade > 0.5) {
        vec2 q_b = min(q_uv, 1.0 - q_uv);
        float q_bf = smoothstep(0.0, borderFade * 0.002, min(q_b.x, q_b.y));
        q_c = mix(q_base, q_c, q_bf);
    }
    if (radialFalloff > 0.5) {
        float q_d = length(q_uv - falloffCenter) * 1.4142;
        float q_m = smoothstep(falloffRadius * 0.01, falloffRadius * 0.01 + 0.35, q_d);
        q_c = mix(q_c, q_base, q_m * radialFalloff * 0.01);
    }
    q_c.rgb *= outputGain * 0.01;
    q_c.rgb += blackPoint * 0.002;
    q_c.a = clamp(q_c.a * alphaGain * 0.01, 0.0, 1.0);
    int q_v = int(floor(viewMode + 0.5));
    if (q_v == 2) q_c = vec4(vec3(q_c.a), 1.0);
    else if (q_v == 3) q_c = vec4(vec3(fx_luma(q_c.rgb)), 1.0);
    else if (q_v == 4) q_c = vec4(vec3(clamp(q_e, 0.0, 1.0)), 1.0);
    if (protectAlpha > 0.5) q_c.a = q_srcP.a;
    float q_mix = clamp(masterMix * 0.01, 0.0, 1.0);
    int q_bm = int(floor(masterBlendMode + 0.5));
    float q_mode = q_bm == 1 ? 1.0 : q_bm == 2 ? 3.0 : q_bm == 3 ? 4.0
                 : q_bm == 4 ? 5.0 : q_bm == 5 ? 8.0 : q_bm == 6 ? 2.0 : 0.0;
    vec3 q_blended = fx_blend(q_base.rgb, max(q_c.rgb, vec3(0.0)), q_mode);
    vec3 q_col = mix(q_base.rgb, q_blended, q_mix);
    float q_a = mix(q_srcP.a, q_c.a, q_mix);
    if (masterBlendMode > 0.5) q_a = max(q_srcP.a, q_c.a * q_mix);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}
vec4 vg_core_main(vec2 uv) { return em_finish(core_main(uv), uv); }

// ---- vendor signature stage (batch G 2026-12-22): Ebberts+Zucker / matte ----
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
  vec2 vg_e = vg_px2uv(vec2(3.055 * (0.45 + vg_det * 0.55)));
  vec4 vg_bl = 0.25 * (vg_srcS(vg_uv + vg_e) + vg_srcS(vg_uv - vg_e)
             + vg_srcS(vg_uv + vec2(vg_e.x, -vg_e.y)) + vg_srcS(vg_uv + vec2(-vg_e.x, vg_e.y)));
  vec2 vg_grad = vec2(vg_lumaOf(vg_srcS(vg_uv + vec2(vg_e.x, 0.0)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(vg_e.x, 0.0)).rgb),
                      vg_lumaOf(vg_srcS(vg_uv + vec2(0.0, vg_e.y)).rgb) - vg_lumaOf(vg_srcS(vg_uv - vec2(0.0, vg_e.y)).rgb));
  float vg_edge = clamp(length(vg_grad) * 3.2, 0.0, 1.0);
  float vg_hi = smoothstep(0.539, 1.0, vg_lum);

  // Matte character: alpha choke/feather curve on the blurred matte,
  // edge colour decontamination and dominant-channel spill suppression.
  float vg_aMix = mix(vg_col.a, vg_bl.a, 0.55);
  float vg_w = 0.10 + 0.504 * 0.22;
  float vg_sigA = smoothstep(0.5 - vg_w, 0.5 + vg_w, vg_aMix);
  vg_sigA = mix(vg_col.a, vg_sigA, 0.72);
  vec3 vg_sig = mix(vg_bl.rgb, vg_col.rgb, clamp(vg_sigA, 0.0, 1.0));
  float vg_dom = max(vg_sig.g - max(vg_sig.r, vg_sig.b), 0.0);
  vg_sig.g -= vg_dom * 0.010 * (1.0 - vg_sigA) * 0.8;
  vg_sig = mix(vg_sig, vg_col.rgb, vg_sigA * 0.55);

  float vg_k = clamp(0.80 * (clamp(amount / 100.0, 0.0, 1.15)) * (0.55 + vg_det * 0.45), 0.0, 0.92);
  vec3 vg_out = mix(vg_col.rgb, max(vg_sig, vec3(0.0)), vg_k);
  float vg_outA = clamp(mix(vg_col.a, vg_sigA, vg_k), 0.0, 1.0);
  // overall2 batch G: second family term (matte)
  vg_outA = clamp((vg_outA - 0.02 * vg_k) / max(1.0 - 0.04 * vg_k, 0.5), 0.0, 1.0); // gentle choke
    vg_out = mix(vg_out, vg_sat(vg_out, 0.96), vg_edge * 0.4); // spill calm
  return aurea_premultiply(vec4(max(vg_out, vec3(0.0)), clamp(vg_outA, 0.0, 1.0)));
}
vec4 aurea_main(vec2 uv) { return vg_signature(vg_core_main(uv), uv); }
