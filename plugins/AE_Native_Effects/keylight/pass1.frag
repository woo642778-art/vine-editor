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
    // Vendor kernel (AE Native): true Gaussian profile in radius
    // (exp(-r^2/2sigma^2) with sigma ~ 0.43R), uniform-area disc sampling,
    // neutral premultiplied averaging. No highlight weighting.
    if (q_radius_px < 0.5) return fx_src(q_uv);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * 1.12 * sqrt(max(q_t, 0.0));
        float q_w = exp(-3.4 * q_t);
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


vec4 emS(vec2 q){ return fx_straight(fx_src(q)); }
float emChan(vec4 q_c,float q_m){ int q_i=int(floor(q_m+0.5));
 if(q_i==1) return q_c.r; if(q_i==2) return q_c.g; if(q_i==3) return q_c.b;
 if(q_i==4) return q_c.a; if(q_i==5) return max(q_c.r,max(q_c.g,q_c.b));
 if(q_i==6) return min(q_c.r,min(q_c.g,q_c.b)); return fx_luma(q_c.rgb); }
vec4 emBlur(vec2 q,float q_r){ return fx_straight(fx_blur_src(q,max(q_r,0.0),32)); }
vec3 emSat(vec3 q_c,float q_a){ float q_l=fx_luma(q_c); return max(mix(vec3(q_l),q_c,q_a),vec3(0.0)); }
vec3 emHSV(vec3 q_c,float q_h,float q_s,float q_v){ vec3 q_x=fx_rgb2hsv(max(q_c,vec3(0.0)));
 q_x.x=fract(q_x.x+q_h/360.0); q_x.y=clamp(q_x.y*q_s,0.0,1.0); q_x.z=max(q_x.z*q_v,0.0); return fx_hsv2rgb(q_x); }
vec3 emTemp(vec3 q_c,float q_t,float q_ti){ return max(q_c*vec3(1.0+q_t*0.003,1.0+q_ti*0.002,1.0-q_t*0.003),vec3(0.0)); }
vec3 emContrast(vec3 q_c,float q_b,float q_k,float q_g){ vec3 q_x=max(q_c*q_b,vec3(0.0));
 q_x=(q_x-0.18)*q_k+0.18; return pow(max(q_x,vec3(0.0)),vec3(1.0/max(q_g,0.05))); }
float emEdge(vec2 q,float q_r){ vec2 q_e=fx_uv(vec2(max(q_r,0.5)));
 float q_dx=fx_luma(emS(q+vec2(q_e.x,0.0)).rgb)-fx_luma(emS(q-vec2(q_e.x,0.0)).rgb);
 float q_dy=fx_luma(emS(q+vec2(0.0,q_e.y)).rgb)-fx_luma(emS(q-vec2(0.0,q_e.y)).rgb);
 return clamp(length(vec2(q_dx,q_dy))*2.5+abs(fx_luma(emS(q).rgb)-fx_luma(emBlur(q,q_r*2.0).rgb))*2.0,0.0,1.0); }
vec4 emDirBlur(vec2 q,vec2 q_dir,float q_len){ if(q_len<0.5) return emS(q);
 vec4 q_s=vec4(0.0); float q_w=0.0;
 for(int q_i=0;q_i<25;q_i++){ float q_t=float(q_i)/24.0-0.5; float q_ww=exp(-4.0*q_t*q_t);
  q_s+=emS(q+fx_uv(q_dir*q_len*q_t))*q_ww; q_w+=q_ww; } return q_s/max(q_w,1e-5); }
vec4 emRadial(vec2 q,vec2 q_c,float q_amt,float q_spin){ vec4 q_s=vec4(0.0); float q_w=0.0;
 for(int q_i=0;q_i<25;q_i++){ float q_t=float(q_i)/24.0; vec2 q_p=mix(q,q_c,q_amt*q_t);
  q_p=q_c+fx_rot(q_p-q_c,q_spin*q_t); float q_ww=1.0-q_t*0.6; q_s+=emS(q_p)*q_ww; q_w+=q_ww; }
 return q_s/max(q_w,1e-5); }
float emFbm(vec2 q_p,float q_det){ return fx_fbm(q_p,int(clamp(q_det,1.0,6.0))); }
vec3 emCurve3(vec3 q_c,float q_sh,float q_hi,float q_mid){ vec3 q_x=clamp(q_c,0.0,2.0);
 q_x+=q_sh*0.01*pow(clamp(1.0-q_x,0.0,1.0),vec3(2.0));
 q_x+=q_hi*0.005*pow(clamp(q_x,0.0,1.0),vec3(2.0));
 q_x*=1.0+q_mid*0.004*sin(clamp(fx_luma(q_x),0.0,1.0)*3.14159); return max(q_x,vec3(0.0)); }
float emMatteVal(vec4 q_c,float q_m){ vec4 q_s=fx_straight(q_c); int q_i=int(floor(q_m+0.5));
 if(q_i==1) return q_s.r; if(q_i==2) return q_s.g; if(q_i==3) return q_s.b;
 if(q_i==4) return q_s.a; return fx_luma(q_s.rgb); }

vec4 em_post(vec4 q_fx, vec2 q_uv, vec4 q_src){
 vec3 q_c=max(q_fx.rgb,vec3(0.0)); float q_a=clamp(q_fx.a,0.0,1.0);
 float q_amt=clamp(emAmount/100.0,0.0,2.0);
 q_amt*=1.0+emAnimAmt/100.0*0.5*sin(aurea.time.x*emAnimSpeed*6.2831853+emAnimPhase*0.0174533);
 if(emUseMask>0.5){ vec2 q_d=(q_uv-emCenter)*vec2(aurea.region.z/max(aurea.region.w,1.0),1.0);
  float q_r=emRadius/100.0; float q_dist=length(q_d)*1.4142;
  int q_sh=int(floor(emMaskShape+0.5));
  if(q_sh==1) q_dist=length(q_d*vec2(0.65,1.3))*1.4142;
  if(q_sh==2) q_dist=max(abs(q_d.x),abs(q_d.y))*2.0;
  if(q_sh==3) q_dist=abs(q_uv.y-emCenter.y)*2.0;
  if(q_sh==4) q_dist=abs(q_uv.x-emCenter.x)*2.0;
  float q_m=1.0-smoothstep(q_r*(1.0-emFeather/200.0),q_r*(1.0+emFeather/200.0)+0.001,q_dist);
  if(emMaskInvert>0.5) q_m=1.0-q_m; q_amt*=q_m; }
 float q_l0=fx_luma(q_src.rgb);
 q_amt*=1.0-emProtectShadow/100.0*pow(clamp(1.0-q_l0,0.0,1.0),2.0);
 q_amt*=1.0-emProtectHigh/100.0*pow(clamp(q_l0,0.0,1.0),2.0);
 q_c=mix(q_c,vec3(1.0)-clamp(q_c,0.0,1.0),emInvertAmt/100.0);
 int q_ch=int(floor(emChannel+0.5));
 if(q_ch>=1&&q_ch<=3){ vec3 q_o=q_src.rgb;
  if(q_ch==1) q_o.r=q_c.r; if(q_ch==2) q_o.g=q_c.g; if(q_ch==3) q_o.b=q_c.b; q_c=q_o; }
 if(q_ch==4){ float q_dl=fx_luma(q_c)-q_l0; q_c=max(q_src.rgb+vec3(q_dl),vec3(0.0)); }
 if(q_ch==5) q_c=q_src.rgb;
 float q_ak=q_ch==5?1.0:q_amt;
 q_c=mix(q_src.rgb,q_c,clamp(q_amt,0.0,1.0));
 if(q_amt>1.0) q_c=max(q_c+(q_c-q_src.rgb)*(q_amt-1.0),vec3(0.0));
 q_a=mix(q_src.a,q_a,clamp(q_ak,0.0,1.0));
 if(emSatPreserve>0.01){ float q_s0=max(q_src.rgb.r,max(q_src.rgb.g,q_src.rgb.b))-min(q_src.rgb.r,min(q_src.rgb.g,q_src.rgb.b));
  float q_s1=max(q_c.r,max(q_c.g,q_c.b))-min(q_c.r,min(q_c.g,q_c.b));
  q_c=emSat(q_c,mix(1.0,clamp(q_s0/max(q_s1,1e-4),0.0,3.0),emSatPreserve/100.0)); }
 if(emLumaPreserve>0.01){ q_c*=mix(1.0,clamp(q_l0/max(fx_luma(q_c),1e-4),0.0,3.0),emLumaPreserve/100.0); }
 q_c=clamp((q_c-finBlackPoint)/max(finWhitePoint-finBlackPoint,0.05),0.0,2.0);
 q_c=q_c*vec3(finGainR,finGainG,finGainB)+vec3(finLiftR,finLiftG,finLiftB);
 q_c=pow(max(q_c,vec3(0.0)),vec3(1.0/max(finGammaR,0.05),1.0/max(finGammaG,0.05),1.0/max(finGammaB,0.05)));
 float q_mx=max(q_c.r,max(q_c.g,q_c.b)); float q_mn=min(q_c.r,min(q_c.g,q_c.b));
 q_c=emSat(q_c,1.0+finVibrance/100.0*(1.0-clamp(q_mx-q_mn,0.0,1.0)));
 float q_ll=fx_luma(q_c);
 q_c=mix(q_c,finShadowTint.rgb,finShadowAmt/100.0*pow(clamp(1.0-q_ll,0.0,1.0),2.0));
 q_c=mix(q_c,finHighTint.rgb,finHighAmt/100.0*pow(clamp(q_ll,0.0,1.0),2.0));
 q_c=max((q_c-0.18)*finMidContrast+0.18,vec3(0.0));
 if(finSoftClip>0.01) q_c=mix(q_c,q_c/(1.0+max(q_c-vec3(0.7),vec3(0.0))),finSoftClip/100.0);
 if(finSharpen>0.01||abs(finClarity)>0.01||abs(finTexture)>0.01){
  vec3 q_bl=emBlur(q_uv,finSharpenRadius).rgb; vec3 q_bl2=emBlur(q_uv,finSharpenRadius*4.0).rgb;
  q_c=max(q_c+(q_c-q_bl)*finSharpen/100.0+(q_c-q_bl2)*finClarity/200.0+(q_bl-q_bl2)*finTexture/100.0,vec3(0.0)); }
 float q_edge=(finEdgeDarken>0.01||finEdgeLighten>0.01)?emEdge(q_uv,2.0):0.0;
 q_c*=1.0-finEdgeDarken/100.0*q_edge*0.7; q_c+=finEdgeLighten/100.0*q_edge*0.35;
 if(finGlowAmt>0.01){ vec4 q_g=emBlur(q_uv,finGlowRadius);
  float q_k=smoothstep(finGlowThr,finGlowThr+0.25,fx_luma(q_g.rgb));
  q_c+=q_g.rgb*finGlowTint.rgb*q_k*finGlowAmt/100.0; }
 if(finHalation>0.01){ vec4 q_h=emBlur(q_uv,finGlowRadius*0.6);
  q_c+=vec3(q_h.r*0.9,q_h.g*0.35,q_h.b*0.15)*finHalation/100.0*smoothstep(0.45,0.9,fx_luma(q_h.rgb)); }
 if(finChromaFringe>0.01){ vec2 q_o=fx_uv(vec2(finChromaFringe,0.0));
  q_c.r=mix(q_c.r,emS(q_uv+q_o).r,0.5); q_c.b=mix(q_c.b,emS(q_uv-q_o).b,0.5); }
 if(finGrainAmt>0.01){ vec2 q_gp=floor(fx_px(q_uv)/max(finGrainSize,0.1)); float q_t=floor(aurea.time.y);
  float q_g=fx_hash(q_gp+q_t*0.37+float(finSeed)*13.7+float(emSeed))-0.5;
  vec3 q_gc=vec3(fx_hash(q_gp+91.7+q_t*0.37),fx_hash(q_gp+47.3+q_t*0.37),fx_hash(q_gp+23.9+q_t*0.37))-0.5;
  q_c=max(q_c+mix(vec3(q_g),q_gc,finGrainColor/100.0)*finGrainAmt/100.0*0.35,vec3(0.0)); }
 if(finFlicker>0.01){ float q_f=fx_hash(vec2(floor(aurea.time.x*finFlickerSpeed),float(finSeed)));
  q_c*=1.0+(q_f-0.5)*2.0*finFlicker/100.0; }
 if(finPulse>0.01) q_c*=1.0+sin(aurea.time.x*finPulseSpeed*6.2831853+finPulsePhase*0.0174533)*finPulse/200.0;
 if(finVigAmt>0.01){ vec2 q_d=(q_uv-0.5)*vec2(aurea.region.z/max(aurea.region.w,1.0),1.0);
  float q_v=(1.0 - smoothstep(finVigRadius-max(finVigSoft,0.01), finVigRadius, length(q_d)*1.4142));
  q_c*=mix(1.0,q_v,finVigAmt/100.0); }
 q_a=pow(clamp(q_a*finAlphaGain,0.0,1.0),1.0/max(finAlphaGamma,0.05));
 if(abs(finAlphaChoke)>0.01){ vec2 q_e=fx_uv(vec2(abs(finAlphaChoke)));
  float q_na=0.25*(fx_src(q_uv+vec2(q_e.x,0.0)).a+fx_src(q_uv-vec2(q_e.x,0.0)).a+fx_src(q_uv+vec2(0.0,q_e.y)).a+fx_src(q_uv-vec2(0.0,q_e.y)).a);
  float q_tg=finAlphaChoke>0.0?min(q_a,q_na):max(q_a,q_na);
  q_a=clamp(mix(q_a,q_tg,clamp(abs(finAlphaChoke)/32.0,0.0,1.0)),0.0,1.0); }
 if(finPremultFix>0.01) q_c=mix(q_c,q_c*max(q_a,0.001),finPremultFix/100.0);
 if(emEdgeSoft>0.01){ vec2 q_luv=aurea_layer_uv(q_uv); vec2 q_ep=fx_uv(vec2(emEdgeSoft));
  q_a*=smoothstep(0.0,q_ep.x,q_luv.x)*smoothstep(1.0,1.0-q_ep.x,q_luv.x)*smoothstep(0.0,q_ep.y,q_luv.y)*smoothstep(1.0,1.0-q_ep.y,q_luv.y); }
 float q_mixk=finMix/100.0;
 if(finMatteLayer_connected){ float q_mv=emMatteVal(textureLod(finMatteLayer,q_uv,0.0),finMatteUse);
  if(finMatteInvert>0.5) q_mv=1.0-q_mv;
  if(finMatteFeather>0.01||abs(finMatteChoke)>0.01){
   vec2 q_e=fx_uv(vec2(max(max(finMatteFeather,abs(finMatteChoke))*0.25,0.5)));
   float q_avg=0.25*(emMatteVal(textureLod(finMatteLayer,q_uv+vec2(q_e.x,0.0),0.0),finMatteUse)
    +emMatteVal(textureLod(finMatteLayer,q_uv-vec2(q_e.x,0.0),0.0),finMatteUse)
    +emMatteVal(textureLod(finMatteLayer,q_uv+vec2(0.0,q_e.y),0.0),finMatteUse)
    +emMatteVal(textureLod(finMatteLayer,q_uv-vec2(0.0,q_e.y),0.0),finMatteUse));
   q_mv=clamp(mix(q_mv,q_avg,clamp(finMatteFeather/100.0,0.0,1.0))+finMatteChoke/100.0,0.0,1.0); }
  int q_cm=int(floor(finCombine+0.5));
  float q_gate=q_cm==0?clamp(q_mv*1.5,0.0,1.0):q_cm==1?q_mv*q_mv:q_cm==2?q_mv:abs(q_mv-0.5)*2.0;
  q_mixk*=clamp(q_gate,0.0,1.0)*clamp(finMatteOpacity,0.0,1.0); }
 vec3 q_blended=fx_blend(max(q_src.rgb,vec3(0.0)),max(q_c,vec3(0.0)),finBlendMode);
 vec3 q_rgb=mix(max(q_src.rgb,vec3(0.0)),q_blended,clamp(q_mixk,0.0,1.0));
 float q_out_a=mix(q_src.a,q_a,clamp(q_mixk,0.0,1.0))*finOpacity/100.0;
 int q_vm=int(floor(finViewMode+0.5));
 if(q_vm==1) return fx_out(q_src);
 if(q_vm==2) return fx_out(vec4(vec3(q_out_a),1.0));
 if(q_vm==3) return fx_out(vec4(abs(q_rgb-q_src.rgb)*3.0,1.0));
 return fx_out(vec4(q_rgb,q_out_a));
}


// ---- CbCr chroma keyer core ----
// Keylight-style matte from chroma, not RGB distance: the pixel's CbCr
// chroma is projected onto the screen colour's chroma direction.
//  - proj  = how much screen-hue chroma the pixel carries (luma-free,
//            so shading on the screen barely changes the matte)
//  - perp  = chroma off the screen hue (other colours), penalised by
//            Screen Balance
//  - partial luma normalisation (sqrt) evens out bright/dark screen
//    areas without blowing up dark foreground chroma noise.
// alpha = 1 - screenAmount, then clip black/white. Semi-transparent
// edges (hair, motion blur) land at intermediate alpha naturally
// because their chroma is a mix of foreground and screen chroma.
// Calibrated offline on synthetic screen/skin/hair/edge colours.
vec3 kl_ycbcr(vec3 srgb) {
    return vec3(dot(srgb, vec3(0.299, 0.587, 0.114)),
                dot(srgb, vec3(-0.168736, -0.331264, 0.5)) + 0.5,
                dot(srgb, vec3(0.5, -0.418688, -0.081312)) + 0.5);
}
vec3 kl_rgb_from_ycbcr(vec3 ycc) {
    float cb = ycc.y - 0.5; float cr = ycc.z - 0.5;
    return vec3(ycc.x + 1.402 * cr,
                ycc.x - 0.344136 * cb - 0.714136 * cr,
                ycc.x + 1.772 * cb);
}
// Screen-amount k (0 = foreground, 1 = pure screen) + raw proj for despill.
float kl_screen_amount(vec3 linRgb, vec3 scLin, out float projOut) {
    vec3 ycc = kl_ycbcr(fx_srgb(linRgb));
    vec3 scc = kl_ycbcr(fx_srgb(scLin));
    vec2 svec = scc.yz - vec2(0.5);
    float slen = max(length(svec), 0.03);
    vec2 dir = svec / slen;
    vec2 p = ycc.yz - vec2(0.5);
    float proj = dot(p, dir);
    float perp = abs(dot(p, vec2(-dir.y, dir.x)));
    projOut = proj;
    float balanceK = (100.0 - klScreenBalance) / 50.0 * 0.55;
    float lumaNorm = sqrt(max((scc.x + 0.14) / (ycc.x + 0.14), 0.0));
    float k = (proj - perp * balanceK) * lumaNorm / slen;
    k *= (klScreenGain / 100.0) / (0.5 + keyTolerance / 56.0);
    return k;
}
float kl_alpha_raw(vec3 linRgb, vec3 scLin) {
    float proj; float k = kl_screen_amount(linRgb, scLin, proj);
    float a = 1.0 - pow(clamp(k, 0.0, 1.0), 0.9);
    // Key Softness widens the alpha transition around mid-grey.
    float slope = max(1.0 - keySoftness * 0.006, 0.35);
    a = clamp((a - 0.5) / slope + 0.5, 0.0, 1.0);
    return a;
}

// ---- Auto key (one-click defaults) ----
// Border dominant-chroma screen estimate: 16 perimeter samples weighted
// by chroma distance from neutral in CbCr plus green/blue dominance.
// With no such screen the manual colour is kept, so manual picking is
// an optional refinement, never a required first step.
vec3 ak_border_screen(vec3 q_manual, out float q_conf) {
    vec3 q_sum = vec3(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 16; ++q_i) {
        float q_t = 0.08 + 0.28 * float(q_i - (q_i / 4) * 4);
        vec2 q_p = q_i < 4 ? vec2(q_t, 0.035)
                 : q_i < 8 ? vec2(q_t, 0.965)
                 : q_i < 12 ? vec2(0.035, q_t) : vec2(0.965, q_t);
        vec4 q_s = fx_straight(fx_src(aurea_uv_from_layer(q_p)));
        vec3 q_ycc = kl_ycbcr(fx_srgb(q_s.rgb));
        float q_chroma = length(q_ycc.yz - vec2(0.5));
        float q_ex = max(q_s.g - max(q_s.r, q_s.b),
                         q_s.b - max(q_s.r, q_s.g));
        float q_w = smoothstep(0.04, 0.20, q_chroma)
                  * smoothstep(0.01, 0.12, q_ex)
                  * clamp(q_s.a, 0.0, 1.0);
        q_sum += q_s.rgb * q_w; q_wsum += q_w;
    }
    q_conf = clamp(q_wsum / 7.0, 0.0, 1.0);
    if (q_wsum < 0.35) return q_manual;
    return mix(q_manual, q_sum / q_wsum, q_conf);
}

// Auto clip black/white from a 4x4 grid of CbCr matte values: clip
// points from the low/high cluster means, blended 30% toward the manual
// clip settings so those controls still refine the result.
void ak_auto_levels(vec3 q_screen, float q_manLo, float q_manHi,
                    out float q_lo, out float q_hi) {
    float q_lowSum = 0.0; float q_lowN = 0.0;
    float q_highSum = 0.0; float q_highN = 0.0;
    for (int q_y = 0; q_y < 4; ++q_y)
    for (int q_x = 0; q_x < 4; ++q_x) {
        vec2 q_p = (vec2(float(q_x), float(q_y)) + 0.5) * 0.25;
        vec3 q_c = fx_straight(fx_src(aurea_uv_from_layer(q_p))).rgb;
        float q_m = kl_alpha_raw(q_c, q_screen);
        if (q_m < 0.4) { q_lowSum += q_m; q_lowN += 1.0; }
        else if (q_m > 0.6) { q_highSum += q_m; q_highN += 1.0; }
    }
    float q_aLo = q_lowN > 1.5
        ? clamp(q_lowSum / q_lowN + 0.05, 0.02, 0.24) : q_manLo;
    float q_aHi = q_highN > 1.5
        ? clamp(q_highSum / q_highN - 0.05, 0.76, 0.98) : q_manHi;
    q_lo = clamp(mix(q_aLo, q_manLo, 0.3), 0.0, 0.45);
    q_hi = clamp(mix(q_aHi, q_manHi, 0.3), q_lo + 0.25, 1.0);
}

// Matte at a uv, from the (optionally pre-blurred) source colour.
float kl_matte_at(vec2 q_uv, vec3 q_sc, vec3 q_centerRgb, bool q_isCenter) {
    vec3 q_rgb = q_isCenter ? q_centerRgb : emS(q_uv).rgb;
    return kl_alpha_raw(q_rgb, q_sc);
}

vec4 aurea_main(vec2 uv){
 vec4 src=emS(uv);
 vec3 rgb=src.rgb; float alpha=src.a;
 vec4 fx=src;
 // Screen colour (auto-estimated from the border by default).
 vec3 sc=klScreenColor.rgb;
 if(autoScreenColor>0.5){ float akConf=0.0; sc=ak_border_screen(sc,akConf); }
 if(klLockAnalysed>0.5) sc=mix(sc,keyColor.rgb,0.5);
 // Pre-blur only the colour the matte is estimated from (chroma noise
 // suppression); the output RGB stays sharp.
 vec3 workRgb=klScreenPreBlur>0.01
   ? mix(rgb,emBlur(uv,klScreenPreBlur).rgb,0.65) : rgb;
 float matte=kl_matte_at(uv,sc,workRgb,true);
 // Screen Softness / Feather / Choke / Edge Blur operate on the MATTE
 // itself: one 8-neighbour ring of matte samples gives the blurred
 // matte (softness+feather), the eroded matte (choke>0, ring min) and
 // the dilated matte (choke<0, ring max).
 float softR=max(klScreenSoftness,max(keyFeather,keyEdgeBlur));
 float chokeR=abs(keyChoke)*0.12;
 float ringR=max(softR,chokeR);
 if(ringR>0.05){
   vec2 o=fx_uv(vec2(ringR));
   vec2 od=fx_uv(vec2(ringR*0.7071));
   float m0=matte;
   float m1=kl_matte_at(uv+vec2(o.x,0.0),sc,rgb,false);
   float m2=kl_matte_at(uv-vec2(o.x,0.0),sc,rgb,false);
   float m3=kl_matte_at(uv+vec2(0.0,o.y),sc,rgb,false);
   float m4=kl_matte_at(uv-vec2(0.0,o.y),sc,rgb,false);
   float m5=kl_matte_at(uv+od,sc,rgb,false);
   float m6=kl_matte_at(uv-od,sc,rgb,false);
   float m7=kl_matte_at(uv+vec2(od.x,-od.y),sc,rgb,false);
   float m8=kl_matte_at(uv+vec2(-od.x,od.y),sc,rgb,false);
   float blurM=(m0*4.0+(m1+m2+m3+m4)*2.0+(m5+m6+m7+m8))/16.0;
   float minM=min(m0,min(min(m1,m2),min(min(m3,m4),min(min(m5,m6),min(m7,m8)))));
   float maxM=max(m0,max(max(m1,m2),max(max(m3,m4),max(max(m5,m6),max(m7,m8)))));
   float softAmt=clamp(softR/10.0,0.0,0.85);
   matte=mix(matte,blurM,softAmt);
   if(keyChoke>0.01) matte=mix(matte,minM,clamp(keyChoke/50.0,0.0,1.0)*0.9);
   if(keyChoke<-0.01) matte=mix(matte,maxM,clamp(-keyChoke/50.0,0.0,1.0)*0.9);
 }
 float intermediateMatte=matte;
 // Clip black/white (auto or manual), alpha bias, inside/outside mask.
 float akLo=klClipBlack/100.0; float akHi=klClipWhite/100.0;
 if(autoClip>0.5) ak_auto_levels(sc,akLo,akHi,akLo,akHi);
 matte=clamp((matte-akLo)/max(akHi-akLo,0.05),0.0,1.0);
 matte=clamp(matte+(klAlphaBias-50.0)/220.0,0.0,1.0);
 float insideM=smoothstep(0.6,0.95,matte);
 float outsideM=(1.0 - smoothstep(0.05, 0.4, matte));
 matte=mix(matte,1.0,klInsideMask/100.0*insideM);
 matte=mix(matte,0.0,klOutsideMask/100.0*outsideM);
 // Extension matte shaping (gamma/contrast/second clip).
 matte=clamp((matte-keyCleanBlack/100.0)
       /max(keyCleanWhite/100.0-keyCleanBlack/100.0,0.01),0.0,1.0);
 matte=pow(clamp(matte,0.0,1.0),1.0/max(keyMatteGamma,0.05));
 matte=clamp((matte-0.5)*keyMatteContrast/100.0+0.5,0.0,1.0);

 // ---- Despill: remove the screen-hue chroma component ----
 // Work in YCbCr: subtract the screen-direction chroma projection
 // (scaled by bias), preserving luma, so despilled edges keep their
 // brightness and only lose the screen tint. Applies most where spill
 // actually is: pixels carrying screen chroma, weighted toward the
 // semi-transparent edge band.
 float proj; float kAmt=kl_screen_amount(rgb,sc,proj);
 float spillGate=clamp(kAmt*2.2,0.0,1.0)
   *(0.5+0.5*(1.0-abs(matte*2.0-1.0)));
 vec3 ycc=kl_ycbcr(fx_srgb(rgb));
 vec3 scc=kl_ycbcr(fx_srgb(sc));
 vec2 svec=scc.yz-vec2(0.5);
 vec2 sdir=svec/max(length(svec),0.03);
 float despillAmt=clamp(klDespillBias/100.0,0.0,1.0)
   *clamp(keySpill/100.0,0.0,1.0)*1.4;
 vec2 chroma=ycc.yz-vec2(0.5);
 chroma-=sdir*max(proj,0.0)*clamp(despillAmt*spillGate,0.0,1.0);
 vec3 despilledSrgb=kl_rgb_from_ycbcr(vec3(ycc.x,chroma+vec2(0.5)));
 vec3 despilled=fx_lin(max(despilledSrgb,vec3(0.0)));
 // Dominant-channel limiter as a second stage (classic green/blue
 // spill clamp), bias-weighted so skin tones are not flattened.
 float dom=max(sc.r,max(sc.g,sc.b));
 float lim=clamp(despillAmt*spillGate,0.0,1.0);
 if(sc.g>dom-0.01&&sc.g>sc.r+0.02&&sc.g>sc.b+0.02)
   despilled.g=mix(despilled.g,min(despilled.g,max(despilled.r,despilled.b)*1.05),lim);
 else if(sc.b>dom-0.01&&sc.b>sc.r+0.02&&sc.b>sc.g+0.02)
   despilled.b=mix(despilled.b,min(despilled.b,max(despilled.r,despilled.g)*1.05),lim);
 else if(sc.r>dom-0.01&&sc.r>sc.g+0.02&&sc.r>sc.b+0.02)
   despilled.r=mix(despilled.r,min(despilled.r,max(despilled.g,despilled.b)*1.05),lim);
 // Spill-colour replacement / desaturation (extension controls), gated
 // by the same spill map so clean foreground is untouched.
 vec3 spillTint=mix(despilled,
   keySpillColor.rgb*(0.4+fx_luma(despilled)),keyDespillSat/100.0);
 despilled=mix(despilled,spillTint,spillGate*keySpill/100.0*0.5);

 fx.rgb=max(despilled,vec3(0.0));
 fx.a=matte*alpha;
 // ---- Views (all Keylight view modes implemented) ----
 int kv2=int(floor(klView+0.5));
 if(kv2==1) fx=vec4(vec3(matte),1.0);                       // Screen Matte
 else if(kv2==2) fx=vec4(vec3(matte>0.95?1.0:matte<0.05?0.0:0.6),1.0); // Status
 else if(kv2==3) fx=vec4(rgb,1.0);                          // Source
 else if(kv2==4) fx=vec4(vec3(alpha),1.0);                  // Source Alpha
 else if(kv2==5) fx=vec4(sc,1.0);                           // Screen Colour
 else if(kv2==6) fx=vec4(fx.rgb*matte,1.0);                 // Matte premultiplied
 else if(kv2==7) fx=vec4(vec3(matte*alpha),1.0);             // Combined Matte
 else if(kv2==8) fx=vec4(vec3(insideM),1.0);                 // Inside Mask
 else if(kv2==9) fx=vec4(vec3(outsideM),1.0);                // Outside Mask
 else if(kv2==10) fx=vec4(fx.rgb,intermediateMatte*alpha);  // Intermediate
 int kv=int(floor(keyView+0.5));
 if(kv==1) fx=vec4(vec3(matte),1.0);
 else if(kv==2) fx=vec4(vec3(emEdge(uv,2.0)),1.0);
 else if(kv==3) fx=vec4(vec3(spillGate),1.0);
 return em_post(fx,uv,src);
}
