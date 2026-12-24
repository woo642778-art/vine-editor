// 360° Video Transform - pass1.frag (independent implementation)
// ---- aurea-plugins shared helpers (prepended to every pass) ----
// Colour: linear RGB, premultiplied alpha in/out; fx_straight/fx_out convert.
vec2 fx_px(vec2 q_uv) { return q_uv * aurea.region.zw; }
vec2 fx_uv(vec2 q_px) { return q_px / max(aurea.region.zw, vec2(1.0)); }
vec4 fx_src(vec2 q_uv) { return textureLod(aurea_source, q_uv, 0.0); }
vec4 fx_straight(vec4 q_c) { return aurea_unpremultiply(q_c); }
vec4 fx_out(vec4 q_c) { return aurea_premultiply(vec4(min(max(q_c.rgb, vec3(0.0)), vec3(16.0)), clamp(q_c.a, 0.0, 1.0))); }
// Alpha-weighted mix of two straight-alpha colours (premultiplied mix,
// unpremultiplied result): no dark/bright halo at alpha edges.
vec4 fx_mix_pm(vec4 q_a, vec4 q_b, float q_t) {
    float q_t2 = clamp(q_t, 0.0, 1.0);
    float q_al = mix(clamp(q_a.a, 0.0, 1.0), clamp(q_b.a, 0.0, 1.0), q_t2);
    vec3 q_pm = mix(max(q_a.rgb, vec3(0.0)) * clamp(q_a.a, 0.0, 1.0),
                    max(q_b.rgb, vec3(0.0)) * clamp(q_b.a, 0.0, 1.0), q_t2);
    return vec4(q_pm / max(q_al, 1e-5), q_al);
}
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
    // Vendor kernel (Ignite): efficient capped taps, centre-dense sampling,
    // squared-triangular falloff for a fast stylized blur.
    if (q_radius_px < 0.5) return fx_src(q_uv);
    int q_n = min(q_taps, 32);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 32; ++q_i) {
        if (q_i >= q_n) break;
        float q_t = (float(q_i) + 0.5) / float(q_n);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * pow(q_t, 0.68);
        float q_w = (1.0 - q_t) * (1.0 - q_t);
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


// ---- Batch E: deepened Ignite Pro core helpers ----
float ig_pct(float v){ return clamp(v*0.01,0.0,1.0); }
vec4 ig_s(vec2 uv){ return fx_straight(fx_src(uv)); }
vec2 ig_edge(vec2 uv,float mode){
  int m=int(floor(mode+0.5));
  if(m==1) return clamp(uv,vec2(0.001),vec2(0.999));
  if(m==2) return fract(uv);
  if(m==3){ vec2 w=mod(uv,vec2(2.0)); return mix(w,vec2(2.0)-w,step(vec2(1.0),w)); }
  return uv;
}
// Premultiplied disc blur (alpha-correct), returns straight colour.
vec4 ig_blur(vec2 uv,float r,int taps,float mode){
  if(r<0.5) return ig_s(ig_edge(uv,mode));
  vec4 acc=vec4(0.0); float ws=0.0;
  for(int i=0;i<48;i++){ if(i>=taps) break;
    float t=(float(i)+0.5)/float(taps); float a=float(i)*2.39996323;
    float w=exp(-2.4*t);
    acc+=fx_src(ig_edge(uv+fx_uv(vec2(cos(a),sin(a))*r*sqrt(t)),mode))*w; ws+=w; }
  return fx_straight(acc/max(ws,1e-5));
}
vec4 ig_blur_ellipse(vec2 uv,vec2 rad,float ang,int taps,float mode){
  if(max(rad.x,rad.y)<0.5) return ig_s(ig_edge(uv,mode));
  vec4 acc=vec4(0.0); float ws=0.0;
  for(int i=0;i<48;i++){ if(i>=taps) break;
    float t=(float(i)+0.5)/float(taps); float a=float(i)*2.39996323;
    float w=exp(-2.4*t);
    vec2 off=fx_rot(vec2(cos(a)*rad.x,sin(a)*rad.y)*sqrt(t),ang);
    acc+=fx_src(ig_edge(uv+fx_uv(off),mode))*w; ws+=w; }
  return fx_straight(acc/max(ws,1e-5));
}
float ig_seg(vec2 p,vec2 a,vec2 b){
  vec2 pa=p-a; vec2 ba=b-a;
  float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.0,1.0);
  return length(pa-ba*h);
}
vec4 ig_hist(vec2 uv){
#ifdef AUREA_HISTORY
  vec4 h=textureLod(aurea_history,uv,0.0);
  // First frame / no history reads empty: fall back to current frame so
  // temporal effects never flash black or transparent.
  if(h.a<0.01 && fx_luma(h.rgb)<0.01) return fx_src(uv);
  return h;
#else
  return fx_src(uv);
#endif
}
float ig_audio_band(float f,float t){
  float syn=clamp((0.55+0.45*sin(t*2.3+f*11.0))*(0.65+0.35*sin(t*5.1-f*27.0)),0.0,1.0);
  syn*=1.0-f*0.45;
#ifdef AUREA_AUDIO
  float real=clamp(aurea_audio(clamp(f,0.0,1.0)),0.0,1.5);
  // No audio routed (peak ~0): keep a visible demo signal instead of a
  // dead display; real audio takes over as soon as it is present.
  return mix(real,syn,step(AUREA_AUDIO_PEAK,0.01));
#else
  return syn;
#endif
}
float ig_audio_peak(float t){
#ifdef AUREA_AUDIO
  float syn=pow(abs(0.5+0.5*sin(t*6.2831853*1.7)),3.0);
  return mix(clamp(AUREA_AUDIO_PEAK,0.0,1.5),syn,step(AUREA_AUDIO_PEAK,0.01));
#else
  return pow(abs(0.5+0.5*sin(t*6.2831853*1.7)),3.0);
#endif
}
vec3 ig_sat(vec3 c,float amt){ float l=fx_luma(c); return max(mix(vec3(l),c,amt),vec3(0.0)); }
float ig_edge_mag(vec2 uv,float px){
  vec2 o=fx_uv(vec2(max(px,0.5)));
  float c=fx_luma(ig_s(uv).rgb);
  float x=fx_luma(ig_s(uv+vec2(o.x,0.0)).rgb)-fx_luma(ig_s(uv-vec2(o.x,0.0)).rgb);
  float y=fx_luma(ig_s(uv+vec2(0.0,o.y)).rgb)-fx_luma(ig_s(uv-vec2(0.0,o.y)).rgb);
  float d=abs(fx_luma(ig_s(uv+o).rgb)-fx_luma(ig_s(uv-o).rgb));
  return clamp(length(vec2(x,y))*1.4+d*0.7+abs(c-c),0.0,2.0);
}

// ---- Batch E: 360 core helpers ----
vec3 ig360_dir(vec2 equi){
  float lon=(equi.x-0.5)*6.2831853;
  float lat=(0.5-equi.y)*3.14159265;
  return vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
}
vec2 ig360_equi(vec3 d){
  return vec2(fract(atan(d.x,d.z)/6.2831853+0.5),
              clamp(0.5-asin(clamp(d.y,-1.0,1.0))/3.14159265,0.001,0.999));
}
vec3 ig360_rot(vec3 d,float yaw,float pitch,float roll){
  float cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
  d=vec3(cy*d.x+sy*d.z,d.y,-sy*d.x+cy*d.z);
  d=vec3(d.x,cp*d.y-sp*d.z,sp*d.y+cp*d.z);
  d=vec3(cr*d.x-sr*d.y,sr*d.x+cr*d.y,d.z);
  return d;
}
vec4 ig360_sample(vec2 equi){
  // Seam-wrapped supersampling; density controls tap count/weight.
  equi.x=fract(equi.x);
  equi.y=clamp(equi.y,0.001,0.999);
  vec4 acc=fx_straight(fx_src(equi));
  float dens=clamp(densityAmt/120.0,0.0,1.0);
  if(dens>0.08){
    vec2 o=fx_uv(vec2(1.4));
    vec4 s=fx_straight(fx_src(vec2(fract(equi.x+o.x),equi.y)))
          +fx_straight(fx_src(vec2(fract(equi.x-o.x),equi.y)))
          +fx_straight(fx_src(vec2(equi.x,clamp(equi.y+o.y,0.001,0.999))))
          +fx_straight(fx_src(vec2(equi.x,clamp(equi.y-o.y,0.001,0.999))));
    acc=mix(acc,s*0.25,dens*0.55);
  }
  return acc;
}
vec4 ig360_finish360(vec4 col,vec2 uv,vec2 equi,vec4 srcS){
  float t=aurea.time.x;
  // Seam blend: cross-fade wrapped copy near the join.
  float seamW=(1.0-smoothstep(0.0,mix(0.008,0.09,ig_pct(softness)),
                               min(equi.x,1.0-equi.x)))*ig_pct(seamAmt);
  col=mix(col,ig360_sample(vec2(fract(equi.x+0.5),equi.y)),seamW*0.45);
  // Pole fade to outside colour.
  float pole=smoothstep(0.82,1.0,abs(equi.y-0.5)*2.0)*ig_pct(falloffAmt);
  col.rgb=mix(col.rgb,bgColor.rgb,pole*0.8);
  col.a=mix(col.a,ig_pct(bgOpacity),pole*0.6);
  // Horizon highlight + guide overlay (Extensions toggle shows guides).
  col.rgb+=colorA.rgb*exp(-abs(equi.y-0.5)*36.0)*ig_pct(streakAmt)*0.35;
  float guide=extShow>0.5?1.0:0.0;
  if(guide>0.5){
    vec2 gridP=fx_px(equi)/max(sizePx,4.0);
    vec2 gf=abs(fract(gridP)-0.5);
    float line=smoothstep(0.47,0.5,max(gf.x,gf.y));
    float seamLine=exp(-min(equi.x,1.0-equi.x)*160.0);
    float poleLine=exp(-abs(abs(equi.y-0.5)-0.42)*90.0);
    float sparkle=0.7+0.3*sin(t*3.0)*ig_pct(twinkleAmt);
    col.rgb=mix(col.rgb,colorA.rgb,clamp(line*0.35+seamLine,0.0,1.0)*sparkle);
    col.rgb=mix(col.rgb,colorB.rgb,poleLine*0.8*sparkle);
    col.a=max(col.a,line*0.6);
  } else {
    col.rgb+=vec3(step(0.997,fx_hash(floor(fx_px(uv)/3.0)+seed+floor(t*5.0))))
             *ig_pct(twinkleAmt)*0.35;
  }
  // Highlight glow (bright-pass blur) and anti-banding dither.
  if(glowAmt>0.5){
    vec4 bl=ig_blur(uv,max(glowRadius,1.0),20,1.0);
    col.rgb+=max(bl.rgb-vec3(0.42),vec3(0.0))*ig_pct(glowAmt)*0.9;
  }
  float dith=(fx_hash(floor(fx_px(uv)*max(noiseScale,0.5))+seed)-0.5)
            *ig_pct(turbAmt)*0.05;
  col.rgb+=vec3(dith);
  // Blend / source mix / amount / opacity.
  vec3 blended=fx_blend(srcS.rgb,col.rgb,blendMode);
  col.rgb=mix(col.rgb,blended,step(0.5,blendMode)*0.85);
  col=mix(srcS,col,clamp(ig_pct(sourceMix)*0.35+0.65*clamp(amount*0.01,0.0,1.0),0.0,1.0));
  col.a=clamp(col.a*ig_pct(opacityAmt),0.0,1.0);
  col=fx_finish(col,uv,srcS,seed);
  return fx_out(col);
}
vec2 ig360_frame(vec2 uv){
  return center+fx_rot((uv-center)/max(scaleAmt*0.01,0.01),-angleAmt);
}
float ig360_yaw(float baseDeg){
  float t=aurea.time.x;
  return baseDeg*0.0174533 + t*speedAmt*0.045
       + sin(t*6.2831853/max(lifeSec,0.5))*windAmt*0.004;
}
float ig360_pitch(float baseDeg){
  float t=aurea.time.x;
  return baseDeg*0.0174533
       + cos(t*6.2831853/max(lifeSec,0.5))*gravityAmt*0.004;
}
vec4 aurea_main(vec2 uv){
  vec4 srcS=ig_s(uv);
  vec2 q=ig360_frame(uv);
  int mode=int(floor(modeAmt+0.5));
  float yaw=ig360_yaw(yawAmt), pitch=ig360_pitch(pitchAmt);
  float roll=rollAmt*0.0174533;
  float fov=clamp(fovAmt,20.0,175.0)*0.0174533;
  vec2 equi;
  if(mode==1){
    // Rectilinear viewer.
    vec2 p=(q-vec2(0.5))*2.0;
    float aspect=aurea.region.z/max(aurea.region.w,1.0);
    vec3 d=normalize(vec3(p.x*tan(fov*0.5)*aspect,-p.y*tan(fov*0.5),1.0));
    d=ig360_rot(d,yaw,pitch,roll);
    equi=ig360_equi(d);
  } else if(mode==3 || mode==5){
    // Little planet / mirror planet (stereographic).
    vec2 p=(q-vec2(0.5))*2.0;
    float r=length(p)*mix(1.6,0.55,clamp(fovAmt/180.0,0.0,1.0));
    float a=atan(p.y,p.x)+yaw;
    float lat=mix(1.35,-1.35,clamp(r,0.0,1.6)/1.6);
    if(mode==5) lat=abs(lat)*sign(p.y+0.001);
    vec3 d=vec3(cos(lat)*sin(a),sin(lat+pitch*0.4),cos(lat)*cos(a));
    d=ig360_rot(d,0.0,0.0,roll);
    equi=ig360_equi(d);
  } else if(mode==2){
    // Horizon level: counter-roll in equirect space.
    vec3 d=ig360_dir(q);
    d=ig360_rot(d,yaw,pitch,roll);
    equi=ig360_equi(d);
    equi.y=clamp(0.5+(equi.y-0.5)*mix(1.0,0.82,clamp(fovAmt/180.0,0.0,1.0)),0.001,0.999);
  } else if(mode==4){
    // Revolve: continuous yaw spin (speed/life controls) + tilt.
    vec3 d=ig360_dir(q);
    float spin=aurea.time.x*(0.05+abs(speedAmt)*0.12)*sign(speedAmt+0.001);
    d=ig360_rot(d,yaw+spin,pitch,roll);
    equi=ig360_equi(d);
  } else {
    // Equirect rotate: full spherical rotation, FOV as vertical squeeze.
    vec3 d=ig360_dir(q);
    d=ig360_rot(d,yaw,pitch,roll);
    equi=ig360_equi(d);
    equi.y=clamp(0.5+(equi.y-0.5)*mix(1.25,0.62,clamp(fovAmt/180.0,0.0,1.0)),0.001,0.999);
  }
  // Lens correction: radial remap of the equirect sample.
  vec2 c=equi-vec2(0.5);
  equi=vec2(fract(0.5+c.x*(1.0+lensAmt*0.0012)),
            clamp(0.5+c.y*(1.0+lensAmt*0.0012),0.001,0.999));
  equi.y=0.5+(equi.y-0.5)*(1.0-ig_pct(depthVar)*0.10*abs(equi.y-0.5)*2.0);
  vec4 col=ig360_sample(equi);
  return ig360_finish360(col,uv,equi,srcS);
}
