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
    vec4 q_sum = fx_src(q_uv) * 0.85; float q_wsum = 0.85;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * pow(max(q_t, 0.001), 0.36);
        float q_w = exp(-1.25 * q_t); // Resolve: outer-weighted diffusion/halation spread
        vec4 q_s = fx_src(q_uv + fx_uv(vec2(cos(q_a), sin(q_a)) * q_r));
        q_w *= 1.0 + clamp(fx_luma(q_s.rgb), 0.0, 1.5) * 0.55; // highlights bloom further (filmic)
        q_sum += q_s * q_w;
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
    float q_k = smoothstep(q_thresh - max(q_soft, 0.001), q_thresh + max(q_soft * 1.8, 0.001), q_l); // Resolve: soft qualifier-style highlight selection
    return q_c * q_k * q_k;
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

// ---- Resolve FX part A helpers (own maths) ----
vec4 rvS(vec2 q_uv){ return fx_straight(fx_src(q_uv)); }
vec2 rvAsp(){ return vec2(aurea.region.z/max(aurea.region.w,1.0),1.0); }
vec2 rvBorder(vec2 q_uv,float q_mode){ int q_m=int(floor(q_mode+0.5));
  if(q_m==1) return clamp(q_uv,vec2(0.001),vec2(0.999));
  if(q_m==2) return abs(fract(q_uv*0.5)*2.0-1.0);
  if(q_m==3) return fract(q_uv); return q_uv; }
vec4 rvBlur(vec2 q_uv,float q_r){ return fx_straight(fx_blur_src(q_uv,max(q_r,0.0),24)); }
vec3 rvSat(vec3 q_c,float q_s){ float q_l=fx_luma(q_c); return mix(vec3(q_l),q_c,q_s); }
vec3 rvHue(vec3 q_c,float q_a){ vec3 q_h=fx_rgb2hsv(clamp(q_c,0.0,1.0)); q_h.x=fract(q_h.x+q_a/6.2831853);
  return fx_hsv2rgb(q_h)*max(max(q_c.r,q_c.g),q_c.b)/max(q_h.z,1e-4)*q_h.z; }
float rvEdge(vec2 q_uv,float q_r){ vec2 q_o=fx_uv(vec2(max(q_r,0.5)));
  float q_gx=fx_luma(rvS(q_uv+vec2(q_o.x,0.0)).rgb)-fx_luma(rvS(q_uv-vec2(q_o.x,0.0)).rgb);
  float q_gy=fx_luma(rvS(q_uv+vec2(0.0,q_o.y)).rgb)-fx_luma(rvS(q_uv-vec2(0.0,q_o.y)).rgb);
  return clamp(length(vec2(q_gx,q_gy))*2.5,0.0,1.0); }
vec4 rvChan(vec4 q_b,vec4 q_o,float q_mode){ int q_m=int(floor(q_mode+0.5));
  if(q_m==1) return vec4(q_b.r,q_o.g,q_o.b,q_o.a); if(q_m==2) return vec4(q_o.r,q_b.g,q_o.b,q_o.a);
  if(q_m==3) return vec4(q_o.r,q_o.g,q_b.b,q_o.a); if(q_m==4) return vec4(q_o.rgb,q_b.a);
  if(q_m==5){ float q_l=fx_luma(q_b.rgb); return vec4(vec3(q_l),q_o.a); } return q_b; }
// Classical-CV depth stand-in: local detail + saturation + centre/vertical prior.
float rvDepth(vec2 q_uv){ vec4 q_c=rvS(q_uv); vec4 q_b=rvBlur(q_uv,12.0);
  float q_detail=clamp(abs(fx_luma(q_c.rgb)-fx_luma(q_b.rgb))*7.0,0.0,1.0);
  vec3 q_hsv=fx_rgb2hsv(clamp(q_c.rgb,0.0,1.0));
  float q_ctr=1.0-clamp(length((q_uv-0.5)*rvAsp())*1.35,0.0,1.0);
  return clamp(q_detail*0.42+q_hsv.y*0.18+q_ctr*0.28+(1.0-q_uv.y)*0.12,0.0,1.0); }
float rvSkin(vec3 q_c){ vec3 q_h=fx_rgb2hsv(clamp(q_c,0.0,1.0));
  float q_hueD=min(abs(q_h.x-0.07),1.0-abs(q_h.x-0.07));
  return (1.0-smoothstep(0.02,0.09,q_hueD))*smoothstep(0.08,0.25,q_h.y)*(1.0-smoothstep(0.55,0.95,q_h.y))
       * smoothstep(0.12,0.35,q_h.z); }
vec3 rvFalse(float q_l){ q_l=clamp(q_l,0.0,1.0);
  vec3 q_c=mix(vec3(0.02,0.0,0.25),vec3(0.0,0.25,1.0),smoothstep(0.0,0.22,q_l));
  q_c=mix(q_c,vec3(0.0,0.9,0.4),smoothstep(0.22,0.42,q_l));
  q_c=mix(q_c,vec3(1.0,0.85,0.0),smoothstep(0.42,0.62,q_l));
  q_c=mix(q_c,vec3(1.0,0.25,0.0),smoothstep(0.62,0.82,q_l));
  q_c=mix(q_c,vec3(1.0),smoothstep(0.82,1.0,q_l)); return q_c; }
float rvKeyDist(vec3 q_c,vec3 q_k,float q_hueW,float q_satW,float q_lumW){
  vec3 q_hc=fx_rgb2hsv(clamp(q_c,0.0,1.0)); vec3 q_hk=fx_rgb2hsv(clamp(q_k,0.0,1.0));
  float q_hd=min(abs(q_hc.x-q_hk.x),1.0-abs(q_hc.x-q_hk.x))*2.0;
  return sqrt(max(q_hd*q_hd*q_hueW+((q_hc.y-q_hk.y)*(q_hc.y-q_hk.y))*q_satW+((q_hc.z-q_hk.z)*(q_hc.z-q_hk.z))*q_lumW,0.0)); }
vec4 rvMatte(vec4 q_o,float q_keyV,float q_inv,float q_bc,float q_wc,float q_shrinkPx,vec2 q_uv){
  float q_m=smoothstep(q_bc/100.0,max(q_wc/100.0,q_bc/100.0+0.01),q_keyV);
  if(abs(q_shrinkPx)>0.1){ float q_ba=rvBlur(q_uv,abs(q_shrinkPx)).a;
    q_m=mix(q_m,clamp(q_m+(q_shrinkPx>0.0?1.0:-1.0)*(q_ba-q_m)*1.5,0.0,1.0),0.7); }
  if(q_inv>0.5) q_m=1.0-q_m; return vec4(q_o.rgb,q_o.a*q_m); }

vec4 rv_post(vec4 q_col, vec2 q_uv, vec4 q_orig){
  // batchE: extShow is a UI section toggle only; extension values always apply (auto-first)
  vec3 q_c=q_col.rgb; float q_a=q_col.a; float q_lum=fx_luma(q_c);
  float q_protect=1.0-(xHiProtect/100.0)*smoothstep(0.7,1.0,q_lum)
                  -(xShadowProtect/100.0)*(1.0-smoothstep(0.0,0.3,q_lum));
  float q_skin=rvSkin(q_c)*(xSkinProtect/100.0);
  vec4 q_blurS=(abs(xDetail)>0.01)?rvBlur(q_uv,xDetailRadius):q_col;
  q_c+=(q_c-q_blurS.rgb)*(xDetail/100.0)*q_protect;
  if(abs(xClarity)>0.01) q_c+=(q_c-rvBlur(q_uv,24.0).rgb)*(xClarity/200.0)*q_protect;
  if(xSoftBlur>0.01) q_c=mix(q_c,rvBlur(q_uv,xSoftBlur).rgb,clamp(xSoftBlur/60.0,0.0,1.0)*0.85);
  if(abs(xSharpen)>0.01) q_c+=(q_orig.rgb-rvBlur(q_uv,3.0).rgb)*(xSharpen/100.0);
  q_c=mix(q_c,q_c+xEdgeColor.rgb*rvEdge(q_uv,2.0),clamp(xEdge/100.0,0.0,1.0));
  vec3 q_glowC=vec3(0.0); float q_glowL=0.0;
  if(xGlow>0.01||xBloom>0.01||xHalation>0.01||xDiffusion>0.01){ vec4 q_bright=fx_bright(fx_src(q_uv),xGlowThr/100.0,0.25); q_glowC=fx_straight(fx_blur_src(q_uv,xGlowRadius,int(clamp(xQuality,4.0,32.0)))).rgb; q_glowL=fx_luma(q_bright.rgb); }
  q_c+=q_glowC*xGlowColor.rgb*(xGlow/100.0)*q_glowL*2.0; q_a=clamp(q_a+q_glowL*(xGlow+xBloom+xHalation)/300.0,0.0,1.0);
  q_c+=q_glowC*(xBloom/100.0)*0.6;
  q_c+=vec3(1.0,0.35,0.2)*q_glowC*(xHalation/100.0)*0.7;
  q_c=mix(q_c,q_glowC,clamp(xDiffusion/100.0,0.0,1.0)*0.55);
  if(xChroma>0.01){ vec2 q_d=fx_dir(xChromaAngle)*fx_uv(vec2(xChroma));
    vec3 q_sp=vec3(rvS(q_uv+q_d).r,q_c.g,rvS(q_uv-q_d).b); q_c=mix(q_c,q_sp,clamp(xChroma/12.0,0.0,1.0)); }
  q_c*=exp2(xExposure);
  q_c+=(xShadows/100.0)*(1.0-smoothstep(0.0,0.45,q_lum))*0.16;
  q_c+=(xHighlights/100.0)*smoothstep(0.55,1.0,q_lum)*0.16;
  q_c+=(xWhites/100.0)*smoothstep(0.8,1.0,q_lum)*0.12;
  q_c+=(xBlacks/100.0)*(1.0-smoothstep(0.0,0.2,q_lum))*0.12;
  q_c=mix(q_c,vec3(fx_luma(q_c)),xMonoMix/100.0);
  q_c=mix(q_c,vec3(fx_luma(q_c))*vec3(1.12,0.94,0.72),xSepia/100.0);
  q_c=mix(q_c,q_c*0.78+vec3(0.14),xFilmFade/100.0);
  q_c=rvSat(q_c,1.0+xColorBoost/140.0);
  q_c=q_c/(1.0+max(q_c-vec3(1.0-xSoftClip/220.0),vec3(0.0))*(xSoftClip/45.0));
  q_c+=xGlowColor.rgb*rvEdge(q_uv,2.0)*(xEdgeGlow/100.0)*0.7;
  q_c*=1.0+(fx_hash(vec2(floor(aurea.time.x*18.0),5.0))-0.5)*xFlicker/120.0;
  q_c*=1.0+exp(-((fract(q_uv.y-aurea.time.x*0.06)-0.5)*(fract(q_uv.y-aurea.time.x*0.06)-0.5))*36.0)*(xRollBar/100.0)*0.5;
  q_c*=1.0+xBright/100.0; q_c=(q_c-0.5)*(1.0+xContrast/100.0)+0.5;
  q_c+=(q_c-0.5)*(xMidContrast/100.0)*(1.0-smoothstep(0.0,0.5,abs(q_lum-0.5)));
  float q_satF=1.0+(xSat/100.0)*(1.0-q_skin*0.7);
  q_c=rvSat(q_c,q_satF); q_c=rvSat(q_c,1.0+(xVibrance/100.0)*(1.0-clamp(fx_rgb2hsv(clamp(q_c,0.0,1.0)).y,0.0,1.0)));
  if(abs(xHue)>0.001) q_c=mix(q_c,rvHue(q_c,xHue),1.0-q_skin*0.7);
  q_c*=vec3(1.0+xTemp/200.0,1.0+xTint/300.0,1.0-xTemp/200.0);
  q_c=pow(max(q_c,vec3(0.0)),vec3(1.0/max(xGamma,0.05)));
  q_c=q_c*(xGain/100.0)+xLift/100.0;
  q_c=(q_c-xBlackPoint/100.0)/max(xWhitePoint/100.0-xBlackPoint/100.0,0.05);
  q_c=mix(q_c,q_c*1.15+vec3(0.03),clamp(xDehaze/100.0,-1.0,1.0)*0.5+0.0);
  q_c=mix(q_c,vec3(0.5),xFade/200.0);
  float q_shW=(1.0-smoothstep(0.0,0.5,q_lum)), q_hiW=smoothstep(0.5,1.0,q_lum);
  q_c=mix(q_c,xSplitShadow.rgb,q_shW*xSplitShadowAmt/100.0*0.6);
  q_c=mix(q_c,xSplitHigh.rgb,q_hiW*xSplitHighAmt/100.0*0.6);
  q_c=mix(q_c,vec3(1.0)-q_c,xInvert/100.0);
  vec3 q_post=floor(clamp(q_c,0.0,1.0)*xPosterLevels)/max(xPosterLevels-1.0,1.0);
  q_c=mix(q_c,q_post,xPosterize/100.0);
  float q_t=aurea.time.x;
  float q_gr=fx_hash(floor(fx_px(q_uv)/max(xGrainSize,0.5))+xSeed+floor(q_t*xGrainSpeed)*17.0)-0.5;
  q_c+=q_gr*(xGrain/100.0)*0.35;
  q_c+=(fx_hash(fx_px(q_uv)+xSeed)-0.5)*(xDither/100.0)*0.06;
  q_c*=1.0-(xScanline/100.0)*0.5*(0.5+0.5*sin(q_uv.y*aurea.region.w*3.14159));
  float q_vig=(1.0-smoothstep(xVigRadius/100.0-max(xVigSoft/100.0,0.01),xVigRadius/100.0,length((q_uv-0.5)*rvAsp())*1.4));
  q_c*=1.0-(xVig/100.0)*(1.0-q_vig)*0.85;
  q_c*=1.0+(xPulse/100.0)*0.25*sin(q_t*xPulseSpeed*6.2831853);
  q_a=pow(clamp(q_a,0.0,1.0),1.0/max(xAlphaGamma,0.05))*(xAlphaGain/100.0);
  if(abs(xChoke)>0.1){ float q_ba=rvBlur(q_uv,abs(xChoke)).a;
    q_a=clamp(q_a+(xChoke>0.0?-1.0:1.0)*abs(q_a-q_ba)*1.2,0.0,1.0); }
  q_a*=xOpacity/100.0;
  vec3 q_blended=fx_blend(q_orig.rgb,q_c,xBlendMode);
  q_c=mix(q_orig.rgb,q_blended,xMix/100.0);
  // Resolve finish node: filmic shoulder/toe + saturation density before mix-out.
  {
    float vdL=clamp(fx_luma(q_c),0.0,1.5);
    q_c=q_c/(1.0+max(q_c-vec3(0.78),vec3(0.0))*(0.20+xSoftClip*0.004));
    vec3 vdToe=q_c*q_c*(3.0-2.0*clamp(q_c,0.0,1.0));
    q_c=mix(q_c,vdToe,0.08*(1.0-smoothstep(0.0,0.4,vdL)));
    float vdSat=1.0+0.09*(1.0-smoothstep(0.0,0.5,vdL))-0.06*smoothstep(0.65,1.0,vdL);
    q_c=mix(vec3(fx_luma(q_c)),q_c,vdSat);
  }
  return vec4(max(q_c,vec3(0.0)),clamp(q_a,0.0,1.0));
}
vec2 rv_uvx(vec2 q_uv){
  vec2 q_p=q_uv-0.5; q_p=fx_rot(q_p,-xRotate); q_p/=max(xScale/100.0,0.05);
  vec2 q_q=q_p+0.5+fx_uv(vec2(xOffsetX,xOffsetY));
  q_q+=fx_uv((vec2(fx_noise(vec2(aurea.time.x*8.0,3.0)),
                 fx_noise(vec2(aurea.time.x*8.0,9.0)))-0.5)*xWeave*2.0);
  if(xPixelate>0.01){ float q_cells=mix(400.0,24.0,xPixelate/100.0);
    vec2 q_qu=(floor(q_q*q_cells)+0.5)/q_cells; q_q=mix(q_q,q_qu,clamp(xPixelate/60.0,0.0,1.0)); }
  if(xMirrorAmt>0.01){ vec2 q_mq=abs(fract(q_q*0.5)*2.0-1.0); q_q=mix(q_q,q_mq,xMirrorAmt/100.0); }
  return q_q;
}


// ---- Batch B deepening: family core stage (own maths) ----
vec4 dp_src(vec2 uv){ return fx_straight(textureLod(aurea_source,uv,0.0)); }
vec4 dp_blur(vec2 uv,float r,int taps){
  if(r<0.5) return dp_src(uv);
  vec4 s=vec4(0.0); float w=0.0;
  for(int i=0;i<32;i++){ if(i>=taps) break;
    float t=(float(i)+0.5)/float(taps); float ang=float(i)*2.39996323;
    float rad=r*sqrt(t); float wt=exp(-2.0*t);
    s+=textureLod(aurea_source,uv+fx_uv(vec2(cos(ang),sin(ang))*rad),0.0)*wt; w+=wt; }
  return fx_straight(s/max(w,1e-5)); }
float dp_edge(vec2 uv,float r){ vec2 o=fx_uv(vec2(max(r,0.5)));
  float gx=fx_luma(dp_src(uv+vec2(o.x,0.0)).rgb)-fx_luma(dp_src(uv-vec2(o.x,0.0)).rgb);
  float gy=fx_luma(dp_src(uv+vec2(0.0,o.y)).rgb)-fx_luma(dp_src(uv-vec2(0.0,o.y)).rgb);
  return clamp(length(vec2(gx,gy))*2.8,0.0,1.0); }
vec3 dp_sat(vec3 c,float s){ float l=fx_luma(c); return mix(vec3(l),c,s); }
float dp_skin(vec3 c){ vec3 h=fx_rgb2hsv(clamp(c,0.0,1.0));
  float d=min(abs(h.x-0.07),1.0-abs(h.x-0.07));
  return (1.0-smoothstep(0.02,0.10,d))*smoothstep(0.06,0.22,h.y)*(1.0-smoothstep(0.55,0.95,h.y))*smoothstep(0.10,0.32,h.z); }
vec3 dp_softclip(vec3 c,float amt){ float k=mix(4.0,1.15,clamp(amt,0.0,1.0));
  return c/(1.0+pow(max(c-vec3(0.72),vec3(0.0)),vec3(1.6))*k); }

vec4 rv_deep(vec4 col,vec2 uv){
  vec4 o=dp_src(uv);
  vec3 c=col.rgb; float a=col.a;

  // Bradford-style CAT blend + gamut soft-compress toward luma + filmic toe/shoulder
  mat3 cat=mat3(1.02,-0.02,0.0, -0.01,1.01,0.0, 0.0,-0.03,1.05);
  c=mix(c,cat*c,0.35);
  float l0=fx_luma(c); float mx=max(max(c.r,c.g),c.b); float mn=min(min(c.r,c.g),c.b);
  float gamutDist=clamp((mx-mn)*1.4,0.0,1.0)*smoothstep(0.75,1.35,mx);
  c=mix(c,mix(vec3(l0),c,0.72),gamutDist*dpGamutSoft*0.01);
  vec3 toe=c*c*(3.0-2.0*clamp(c,0.0,1.0));
  c=mix(c,mix(toe,c,clamp(l0*1.6,0.0,1.0)),dpToeShoulder*0.006*(1.0-smoothstep(0.45,0.9,l0)));
  c=dp_softclip(c,dpToeShoulder*0.01);
  float dens=dpSatDensity*0.01;
  c=dp_sat(c,1.0+dens*0.35*(1.0-smoothstep(0.0,0.45,l0))-dens*0.22*smoothstep(0.65,1.0,l0));
  c=mix(c,dp_sat(c,0.82),dp_skin(o.rgb)*0.18); // skin saturation guard
 // Resolve node-stage finish: log-ish shoulder + qualifier matte cleanup,
 // scaled by how far the colour sits from neutral (identity on flat mid-grey).
 {
  float vdL=clamp(fx_luma(c),0.0,1.5);
  c=c/(1.0+max(c-vec3(0.80),vec3(0.0))*0.22);
  vec3 vdToe=c*c*(3.0-2.0*clamp(c,0.0,1.0));
  c=mix(c,vdToe,0.10*(1.0-smoothstep(0.0,0.4,vdL)));
  float vdSat=1.0+0.10*(1.0-smoothstep(0.0,0.5,vdL))-0.07*smoothstep(0.65,1.0,vdL);
  c=mix(vec3(fx_luma(c)),c,vdSat); // saturation density
  a=mix(a,smoothstep(0.01,0.99,a),0.35);
 }
  return vec4(max(c,vec3(0.0)),clamp(a,0.0,1.0));
}
vec4 rv_core(vec2 q_uv){
  vec4 q_o=rvS(q_uv);
float q_l=fx_luma(q_o.rgb); float q_bal=0.5+balance/200.0;
  float q_strength=mode>0.5?1.0:0.55;
  vec3 q_c=rvSat(q_o.rgb,saturation/100.0);
  q_c=mix(q_c,shadowColor.rgb*(0.25+q_l),(1.0 - smoothstep(0.0, q_bal, q_l))*shadowAmt/100.0*q_strength);
  q_c=mix(q_c,highlightColor.rgb*(0.35+q_l*0.8),smoothstep(q_bal,1.0,q_l)*highlightAmt/100.0*q_strength);
  return vec4(max(q_c,vec3(0.0)),q_o.a);
}
vec4 d2_main(vec2 q_uv){
  vec4 q_orig=rvS(q_uv);
  vec4 q_col=rv_deep(rv_core(rv_uvx(q_uv)),q_uv);
  q_col=mix(q_orig,q_col,clamp(globalBlend/100.0,0.0,1.0));
  q_col=rv_post(q_col,q_uv,q_orig);
  return fx_out(q_col);
}

// Batch D signature stage: transition family, Resolve Color filmic/qualifier host character.
vec4 d2_sig(vec2 uv, vec4 d2prem){
 vec4 d2col=fx_straight(d2prem); float a=clamp(d2col.a,0.0,1.0);
 vec3 c=max(d2col.rgb,vec3(0.0)); float d2lum=fx_luma(c);
 float d2amt=0.20+0.80*(clamp((shadowAmt-(0.0000))/(100.0000),0.0,1.0)); float d2amt2=0.25+0.75*(clamp((highlightAmt-(0.0000))/(100.0000),0.0,1.0)); float d2amt3=0.25+0.75*(clamp((balance-(-100.0000))/(200.0000),0.0,1.0));
 vec4 d2bl=fx_straight(fx_blur_src(uv,4.80+10.0*d2amt2,12));
 float d2edge=clamp(length(c-d2bl.rgb)*3.0+abs(a-d2bl.a)*2.0,0.0,1.0);
 float d2prog=clamp(d2amt*1.15-0.07,0.0,1.0); float d2coord=mix(uv.x,uv.y,0.150+0.5);
 float d2band=exp(-pow((d2coord-d2prog)*7.02,2.0));
 c=mix(c,d2bl.rgb,d2band*0.35*d2amt2); // motion-softened transition d2edge
 c+=vec3(1.0,0.97,0.92)*d2band*d2edge*0.089*d2amt3; // clean d2edge light, no colour fringing
 vec3 d2preH=c; c=c/(1.0+max(c-vec3(0.72),vec3(0.0))*0.55); // filmic shoulder
 float d2l2=clamp(fx_luma(c),0.0,1.0); c+=vec3(0.014,0.007,-0.009)*(1.0-d2l2)*(1.0-d2l2); // warm shadow split
 c+=vec3(-0.006,0.002,0.010)*d2l2*d2l2; // cool highlight split
 float d2skinH=exp(-pow((fx_rgb2hsv(max(c,vec3(0.0))).x*360.0-28.0)/26.0,2.0)); c=mix(c,d2preH,d2skinH*0.25); // qualifier d2skin protection
 d2col.rgb=max(c,vec3(0.0)); d2col.a=a; return fx_out(d2col);
}
vec4 aurea_main(vec2 uv){ return d2_sig(uv, d2_main(uv)); }
