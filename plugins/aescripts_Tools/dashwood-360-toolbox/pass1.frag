// Dashwood 360 Toolbox - pass1.frag (independent implementation)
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

float g3_t(){ return aurea.time.x; }
vec4 g3_blur(vec2 uv,float r){ return fx_straight(fx_blur_src(uv,r,16)); }
float g3_seg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a; vec2 ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.0,1.0); return length(pa-ba*h); }
vec3 g3_pal(float t,vec3 a,vec3 b){ return mix(a,b,clamp(t,0.0,1.0)); }
float g3_audio(){ 
#ifdef AUREA_AUDIO
  return aurea_audio(0.25)*0.6+aurea_audio(0.6)*0.4;
#else
  return 0.35+0.3*sin(aurea.time.x*2.4);
#endif
}

vec4 fx_finish(vec4 col, vec2 uv, vec4 srcS, float seedV){
  float t = aurea.time.x * (animSpeed/100.0) + animPhase;
  if(loopDuration > 0.01) t = mod(t, max(loopDuration, 1e-6));
  float tapsF = quality < 0.5 ? 8.0 : (quality > 1.5 ? 24.0 : 16.0);
  vec4 blurS = fx_straight(fx_blur_src(uv, max(detailRadius, sharpRadius), int(tapsF)));
  vec4 blurL = fx_straight(fx_blur_src(uv, max(bloomRadius, halationRadius)*0.5, int(tapsF)));
  float lum = fx_luma(col.rgb); float lumB = fx_luma(blurS.rgb);
  col.rgb += (col.rgb - blurS.rgb) * (detailAmount/100.0);
  col.rgb += (col.rgb - blurS.rgb) * (sharpAmt/100.0) * 0.7;
  float edge = smoothstep(edgeThreshold/100.0*0.5, edgeThreshold/100.0*0.5+0.08, abs(lum-lumB)*3.0);
  col.rgb = mix(col.rgb, edgeColor.rgb, edge * clamp(edgeAmount/100.0,0.0,1.0));
  vec2 cdir = fx_dir(chromaticAngle) * fx_uv(vec2(chromaticAmt));
  vec3 chrom = vec3(fx_straight(fx_src(uv+cdir)).r, col.g, fx_straight(fx_src(uv-cdir)).b);
  col.rgb = mix(col.rgb, chrom, clamp(chromaticAmt/12.0,0.0,1.0));
  if(pixelateAmt > 0.01){
    vec2 cell = fx_uv(vec2(max(pixelateSize,1.0)));
    vec2 puv = (floor(uv/max(cell,vec2(1e-5)))+0.5)*cell;
    col = mix(col, fx_straight(fx_src(puv)), clamp(pixelateAmt/100.0,0.0,1.0));
  }
  if(posterizeAmt > 0.01 && posterizeSteps > 1.5){
    vec3 post = floor(col.rgb*posterizeSteps+0.5)/max(posterizeSteps, 1e-6);
    col.rgb = mix(col.rgb, post, clamp(posterizeAmt/100.0,0.0,1.0));
  }
  col.rgb = mix(col.rgb, vec3(1.0)-col.rgb, clamp(invertAmt/100.0,0.0,1.0));
  float duoL = fx_luma(col.rgb);
  col.rgb = mix(col.rgb, mix(duotoneShadow.rgb, duotoneHigh.rgb, clamp(duoL,0.0,1.0)), clamp(duotoneAmt/100.0,0.0,1.0));
  // wheels + channel gains + grade
  float shW = pow(clamp(1.0-lum,0.0,1.0),2.0); float hiW = pow(clamp(lum,0.0,1.0),2.0);
  float midW = clamp(1.0-shW-hiW,0.0,1.0);
  col.rgb += wheelShadowColor.rgb*shW*(wheelShadowAmt/100.0)*0.35;
  col.rgb += wheelMidColor.rgb*midW*(wheelMidAmt/100.0)*0.35;
  col.rgb += wheelHighColor.rgb*hiW*(wheelHighAmt/100.0)*0.35;
  col.rgb *= vec3(chanRedGain,chanGreenGain,chanBlueGain)/100.0;
  col.a *= chanAlphaGain/100.0;
  col.rgb = pow(max(col.rgb,vec3(0.0)), vec3(1.0/max(gradeGamma,0.05)));
  col.rgb *= gradeBrightness/100.0;
  col.rgb = (col.rgb-0.18)*(gradeContrast/100.0)+0.18;
  float gl = fx_luma(col.rgb);
  col.rgb = mix(vec3(gl), col.rgb, gradeSaturation/100.0);
  vec3 hsv = fx_rgb2hsv(max(col.rgb,vec3(0.0))); hsv.x = fract(hsv.x + gradeHue/6.2831853);
  hsv.y *= 1.0 - clamp(saturationGuard/100.0,0.0,1.0)*smoothstep(0.7,1.0,hsv.y)*0.6;
  col.rgb = fx_hsv2rgb(hsv);
  col.rgb *= vec3(1.0+gradeTemperature/400.0, 1.0+gradeTint/500.0, 1.0-gradeTemperature/400.0);
  col.rgb = max(col.rgb - vec3(blackPoint/200.0), vec3(0.0));
  // bloom + halation from blurred highlights
  vec3 hi = max(blurL.rgb - vec3(bloomThreshold/100.0), vec3(0.0));
  col.rgb += hi * (bloomAmount/100.0) * 1.6;
  col.rgb += halationColor.rgb * fx_luma(max(blurL.rgb-vec3(0.35),vec3(0.0))) * (halationAmt/100.0) * 0.8;
  // grain / vignette / pulse / falloff / border
  float gFrame = (grainAnimated > 0.5) ? floor(aurea.time.y) : 0.0;
  float gr = fx_hash(floor(fx_px(uv)/max(grainSize,0.5)) + vec2(gFrame*17.0, seedV)) - 0.5;
  col.rgb += gr * (grainAmount/100.0) * 0.35;
  float vd = length((uv-vec2(0.5))*vec2(1.0, aurea.region.w/max(aurea.region.z,1.0)));
  float vig = smoothstep(vignetteRadius/100.0, vignetteRadius/100.0*(1.0-vignetteSoftness/130.0), vd);
  col.rgb *= 1.0 - (1.0-vig)*(vignetteAmount/100.0);
  col.rgb *= 1.0 + sin(t*6.2831853*pulseSpeed)*(pulseAmount/100.0)*0.25;
  float fd = length(uv-falloffCenter);
  float fall = mix(1.0, smoothstep(falloffRadius/100.0, falloffRadius/200.0, fd), clamp(radialFalloff/100.0,0.0,1.0));
  float prot = mix(1.0, 0.25, clamp(highlightProtect/100.0,0.0,1.0)*smoothstep(0.6,1.0,lum));
  prot *= mix(1.0, 0.25, clamp(shadowProtect/100.0,0.0,1.0)*(1.0 - smoothstep(0.0, 0.4, lum)));
  col = mix(srcS, col, clamp(fall*prot,0.0,1.0));
  vec2 buv = min(uv, 1.0-uv);
  float bord = smoothstep(0.0, max(borderFade/200.0,0.0001), min(buv.x,buv.y));
  col.a *= mix(1.0, bord, step(0.01,borderFade));
  col.a *= alphaGain/100.0;
  if(protectAlpha > 0.5) col.a = srcS.a;
  col.rgb *= outputGain/100.0;
  int vm = int(floor(viewMode+0.5));
  if(vm==1) col = vec4(vec3(col.a), 1.0);
  else if(vm==2) col = vec4(vec3(fx_luma(col.rgb)), 1.0);
  else if(vm==3) col = vec4(vec3(edge), 1.0);
  else if(vm==4) col = vec4(abs(col.rgb-srcS.rgb)*2.0, 1.0);
  vec3 blended = fx_blend(srcS.rgb, col.rgb, masterBlendMode);
  col.rgb = mix(srcS.rgb, blended, clamp(masterMix/100.0,0.0,1.0));
  col.a = mix(srcS.a, col.a, clamp(masterMix/100.0,0.0,1.0));
  col.a = clamp(col.a, 0.0, 1.0);
  return col;
}

vec4 vg2_core_main(vec2 uv){
  vec4 srcP = fx_src(uv);
  vec4 srcS = fx_straight(srcP);
  float tt = aurea.time.x * speedAmt;
  vec2 q = center + fx_rot((uv-center)/max(scaleAmt/100.0,0.01), -angleAmt);
  vec4 srcQ = fx_straight(fx_src(q));
  vec4 col = srcQ;

  int md=int(floor(modeAmt+0.5));
  float yaw=yawAmt/57.2958; float pitch=pitchAmt/57.2958; float roll=rollAmt/57.2958;
  vec2 p=(uv-0.5)*vec2(2.0,1.15);
  p=fx_rot(p,roll);
  vec2 equi;
  if(md==1){ // viewer: rectilinear look-around
    float fov=fovAmt/57.2958;
    vec3 dir=normalize(vec3(p.x*tan(fov*0.5), -p.y*tan(fov*0.5)*0.62, 1.0));
    float cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
    dir=vec3(cy*dir.x+sy*dir.z, dir.y, -sy*dir.x+cy*dir.z);
    dir=vec3(dir.x, cp*dir.y-sp*dir.z, sp*dir.y+cp*dir.z);
    equi=vec2(atan(dir.x,dir.z)/6.2831+0.5, acos(clamp(dir.y,-1.0,1.0))/3.14159);
  } else if(md==2){ // horizon level: roll/pitch correction in equirect
    equi=vec2(fract(uv.x+yaw/6.2831+sin(uv.y*3.14159)*roll*0.14),
              clamp(uv.y+pitch/3.14159+cos(uv.x*6.2831)*roll*0.05,0.0,1.0));
  } else if(md==3){ // toolbox: little planet / dual fisheye preview
    float r=length(p); float a=atan(p.y,p.x)+yaw;
    equi=vec2(fract(a/6.2831+0.5), clamp(r*0.85+pitch*0.1,0.0,1.0));
  } else if(md==4){ // revolve: spin + tilt
    equi=vec2(fract(uv.x+yaw/6.2831+tt*0.02*speedAmt),
              clamp(0.5+(uv.y-0.5)*cos(pitch)+sin(uv.x*6.2831+yaw)*roll*0.08,0.0,1.0));
  } else { // transform equirect rotate
    equi=vec2(fract(uv.x+yaw/6.2831), clamp(uv.y+pitch/3.14159,0.0,1.0));
    equi.y=clamp(0.5+(equi.y-0.5)*(fovAmt/120.0),0.0,1.0);
  }
  vec4 base=fx_straight(fx_src(equi));
  float seam=(1.0 - smoothstep(0.0, 0.012, abs(fract(equi.x+0.5)-0.5)-0.485));
  vec4 seamFix=fx_straight(fx_src(vec2(fract(equi.x+0.5),equi.y)));
  base=mix(base,seamFix,seam*clamp(seamAmt/100.0,0.0,1.0)*0.7);
  base.rgb*=1.0+(lensAmt/100.0)*0.08;
  col=base;

  // ---- shared core composite: transform already in q; bg/blend/glow/texture ----
  vec4 bg = vec4(bgColor.rgb, clamp(bgOpacity/100.0,0.0,1.0));
  col.rgb = fx_blend(srcQ.rgb, col.rgb, blendMode);
  col.a = max(col.a, srcQ.a * clamp(sourceMix/100.0,0.0,1.0) * step(0.5,blendMode));
  col = mix(srcQ, col, clamp(sourceMix/100.0,0.0,1.0)*0.35 + 0.65*clamp(amount/100.0,0.0,1.0));
  float rad = length((uv-center)*vec2(1.0,1.35));
  float mask = mix(1.0, (1.0 - smoothstep(0.95-(softness/100.0)*0.8, 0.95, rad)), clamp(falloffAmt/100.0,0.0,1.0)*0.55);
  vec4 glowS = g3_blur(q, max(glowRadius,1.0));
  col.rgb += max(glowS.rgb-vec3(0.32),vec3(0.0)) * (glowAmt/100.0) * 0.9;
  float streak = fx_luma(g3_blur(q+vec2(fx_uv(vec2(60.0,0.0)).x,0.0),18.0).rgb);
  col.rgb += colorA.rgb * streak * (streakAmt/100.0) * 0.18;
  float lifePh = fract(tt/max(lifeSec,0.1));
  vec2 drift = vec2(windAmt,-gravityAmt)/100.0 * lifePh * 0.06;
  float tex = fx_fbm((uv+drift)*noiseScale*3.0 + seed, 4);
  float turbN = fx_fbm(uv*noiseScale*2.0 + vec2(tt*0.05,seed), 4);
  col.rgb += (tex-0.5)*(turbAmt/100.0)*0.14 + (turbN-0.5)*(densityAmt/400.0)*0.20;
  vec2 cellP = fx_px(uv)/max(sizePx,1.0);
  float dots = smoothstep(0.42,0.5,length(fract(cellP)-0.5)) ;
  col.rgb += colorB.rgb * (1.0-dots) * (densityAmt/400.0) * 0.05;
  float tw = step(0.997-(twinkleAmt/100.0)*0.01, fx_hash(floor(fx_px(uv)/3.0)+seed+floor(tt*6.0)));
  col.rgb += vec3(tw)*(twinkleAmt/100.0)*0.7;
  vec2 par = (vec2(fx_luma(srcQ.rgb))-0.5) * (depthVar/100.0) * 0.03;
  col.rgb = mix(col.rgb, fx_straight(fx_src(q+par)).rgb, clamp(depthVar/100.0,0.0,1.0)*0.18);
  col = mix(bg, col, clamp(col.a*mask,0.0,1.0));
  col.a = clamp(max(col.a*mask, bg.a*(1.0-col.a)),0.0,1.0) * clamp(opacityAmt/100.0,0.0,1.0);
  col = mix(srcS, col, clamp(amount/100.0,0.0,1.0));

   // vendor character: warp
 { vec2 vd_w=vec2(fx_fbm(uv*5.0+aurea.time.x*0.05,3),fx_fbm(uv*5.0+31.7-aurea.time.x*0.04,3))-0.5; vec4 vd_s=fx_straight(fx_src(uv+vd_w*0.035*clamp(amount*0.01,0.0,1.0))); col.rgb=mix(col.rgb,vd_s.rgb,0.38*clamp(amount*0.01,0.0,1.0)); }
  col = fx_finish(col, uv, srcS, seed);
  return fx_out(col);
}

// ---- overall2 batch G character stage: Other AE Plugins / utility (independent maths) ----
vec4 vg2_srcS(vec2 vg2_uv) { return aurea_unpremultiply(textureLod(aurea_source, vg2_uv, 0.0)); }
vec4 vg2_signature(vec4 vg2_premul, vec2 vg2_uv) {
  vec4 vg2_col = aurea_unpremultiply(vg2_premul);
  vec4 vg2_src = vg2_srcS(vg2_uv);
  float vg2_lum = aurea_luma(max(vg2_src.rgb, vec3(0.0)));
  vec2 vg2_e = vec2(5.455) / max(aurea.region.zw, vec2(1.0));
  vec4 vg2_bl = 0.25 * (vg2_srcS(vg2_uv + vg2_e) + vg2_srcS(vg2_uv - vg2_e)
             + vg2_srcS(vg2_uv + vec2(vg2_e.x, -vg2_e.y)) + vg2_srcS(vg2_uv + vec2(-vg2_e.x, vg2_e.y)));
  vec2 vg2_grad = vec2(aurea_luma(vg2_srcS(vg2_uv + vec2(vg2_e.x, 0.0)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(vg2_e.x, 0.0)).rgb),
                      aurea_luma(vg2_srcS(vg2_uv + vec2(0.0, vg2_e.y)).rgb) - aurea_luma(vg2_srcS(vg2_uv - vec2(0.0, vg2_e.y)).rgb));
  float vg2_edge = clamp(length(vg2_grad) * 3.0, 0.0, 1.0);
  float vg2_hi = smoothstep(0.62, 1.0, vg2_lum);
  vec3 vg2_tint = vec3(1.051, 0.943, 1.041);
  vec3 vg2_sig = vg2_col.rgb + clamp(vg2_col.rgb - vg2_bl.rgb, vec3(-0.09), vec3(0.09)) * 0.4;
  vg2_sig = mix(vec3(vg2_lum), vg2_sig, 1.02) * vg2_tint;
  float vg2_sigA = vg2_col.a;
  float vg2_k = clamp(0.219 * (clamp(masterMix / 100.0, 0.0, 1.15)), 0.0, 0.42);
  vec3 vg2_out = mix(vg2_col.rgb, max(vg2_sig, vec3(0.0)), vg2_k);
  float vg2_outA = clamp(mix(vg2_col.a, vg2_sigA, vg2_k), 0.0, 1.0);
  return aurea_premultiply(vec4(vg2_out, vg2_outA));
}
vec4 aurea_main(vec2 uv) { return vg2_signature(vg2_core_main(uv), uv); }
