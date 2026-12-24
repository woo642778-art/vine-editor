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

float rv_t(){ return aurea.time.x; }
vec4 rv_s(vec2 uv){ return fx_straight(fx_src(uv)); }
vec4 rv_blur(vec2 uv,float r,int taps){ return fx_straight(fx_blur_src(uv,r,taps)); }
float rv_edge(vec2 uv,float r){ vec4 c=rv_s(uv); vec4 b=rv_blur(uv,r,12);
 return clamp(length(c.rgb-b.rgb)*3.0+abs(c.a-b.a),0.0,1.0); }
vec2 rv_asp(){ return vec2(aurea.region.z/max(aurea.region.w,1.0),1.0); }
vec2 rv_mirror(vec2 uv){ return abs(fract(uv*0.5)*2.0-1.0); }
float rv_skin(vec3 rgb){ vec3 h=fx_rgb2hsv(max(rgb,vec3(0.0)));
 float d=abs(mod(h.x*360.0-28.0+180.0,360.0)-180.0);
 return exp(-d*d/1400.0)*smoothstep(0.05,0.25,h.y)*(1.0-smoothstep(0.75,1.0,h.y))*smoothstep(0.08,0.3,h.z); }
vec3 rv_grade(vec3 c,float expo,float con,float sat,float temp,float tint){
 c*=exp2(expo); c=(c-0.5)*(1.0+con*0.01)+0.5;
 float l=fx_luma(c); c=mix(vec3(l),c,1.0+sat*0.01);
 c*=vec3(1.0+temp*0.003,1.0+tint*0.002,1.0-temp*0.003); return c; }
float rv_hashT(vec2 p,float seed,float rate){
 float fr=floor(rv_t()*max(rate,0.001));
 return fx_hash(p+vec2(seed*13.7,fr*17.31)); }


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

  // Matte clip, edge decontamination from interior colour, spill guard, alpha AA
  float clip=dpMatteClip*0.0022;
  a=clamp((a-clip)/max(1.0-2.0*clip,0.05),0.0,1.0);
  vec4 inner=dp_blur(uv,7.0,16);
  float edgeBand=clamp(dp_edge(uv,2.0)*1.4,0.0,1.0)*smoothstep(0.02,0.35,a)*(1.0-smoothstep(0.65,0.98,a));
  c=mix(c,inner.rgb,edgeBand*dpEdgeDecontam*0.01*0.8);
  float excess=max(c.g-max(c.r,c.b),0.0);
  c.g-=excess*dpSpillGuard*0.01*edgeBand;
  c+=vec3(excess*0.35*dpSpillGuard*0.01*edgeBand); // luma restore after despill
  float aBlur=dp_blur(uv,2.5,12).a;
  a=mix(a,aBlur,0.45*smoothstep(0.05,0.5,abs(a-aBlur))); // gradient AA on matte edge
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
vec4 rv_core(vec2 uv){
 vec4 c=rv_s(uv);
 vec4 bl=rv_blur(uv,max(keyBlur,0.5),14);
 vec3 src=mix(c.rgb,bl.rgb,keyDenoise*0.005);
 vec3 hsv=fx_rgb2hsv(max(src,vec3(0.0)));
 float hd=abs(mod(hsv.x*360.0-hueCenter+180.0,360.0)-180.0);
 float hk=1.0-smoothstep(hueWidth*0.5,hueWidth*0.5+max(hueSoft,0.1),hd);
 float sk=1.0-smoothstep(satWidth*0.005,satWidth*0.005+max(satSoft*0.01,0.01),abs(hsv.y-satCenter*0.01));
 float lk=1.0-smoothstep(lumWidth*0.005,lumWidth*0.005+max(lumSoft*0.01,0.01),abs(hsv.z-lumCenter*0.01));
 float key=clamp(hk*sk*lk*keyGain*0.01,0.0,1.0);
 if(invertKey>0.5) key=1.0-key;
 // power window
 vec2 d=fx_rot((uv-windowCenter)*rv_asp(),windowRot*0.0174533);
 float win;
 if(windowShape<0.5){ float e=length(d/vec2(max(windowWidth,1.0),max(windowHeight,1.0))*100.0);
   win=1.0-smoothstep(1.0-windowSoft*0.01,1.0,e); }
 else if(windowShape<1.5){ vec2 b=abs(d)/vec2(windowWidth,windowHeight)*100.0;
   win=1.0-smoothstep(1.0-windowSoft*0.01,1.0,max(b.x,b.y)); }
 else if(windowShape<2.5){ win=(1.0 - smoothstep(windowCenter.y-windowHeight*0.005, windowCenter.y+windowHeight*0.005+0.0001, uv.y)); }
 else { float ang=atan(d.y,d.x); float poly=0.8+0.2*cos(ang*6.0);
   win=1.0-smoothstep(poly-windowSoft*0.01,poly,length(d)*100.0/max(windowWidth,1.0)); }
 if(invertWindow>0.5) win=1.0-win;
 float mask=clamp(key*win,0.0,1.0);
 mask=mix(mask,smoothstep(0.25,0.75,mask),maskFeatherQ*0.005);
 // depth approx: sharpness + luma + vertical position
 float edge=rv_edge(uv,3.0);
 float depth=clamp(0.35+edge*0.5+(1.0-uv.y)*0.25+fx_luma(c.rgb)*0.15,0.0,1.0);
 float depthMask=smoothstep(0.3,0.85,depth)*depthAmt*0.01;
 mask=clamp(mask+depthMask*win*0.5,0.0,1.0);
 vec3 inside=rv_grade(c.rgb,corrExposure,corrContrast,corrSat,corrTemp,0.0);
 vec3 hsv2=fx_rgb2hsv(max(inside,vec3(0.0))); hsv2.x=fract(hsv2.x+corrHue/6.28318);
 inside=fx_hsv2rgb(hsv2);
 inside=mix(inside,corrTint.rgb*(0.4+fx_luma(inside)),corrTintAmt*0.006);
 // relight: point light over depth-ish normals from blur gradient
 vec2 ld=(uv-lightPos)*rv_asp(); float ldist=length(ld);
 float fall=exp(-ldist*ldist/max(lightRadius*0.01,0.05)*2.2);
 vec3 grad=vec3(fx_luma(rv_s(uv+fx_uv(vec2(3.0,0.0))).rgb)-fx_luma(rv_s(uv-fx_uv(vec2(3.0,0.0))).rgb),
                fx_luma(rv_s(uv+fx_uv(vec2(0.0,3.0))).rgb)-fx_luma(rv_s(uv-fx_uv(vec2(0.0,3.0))).rgb),0.6);
 vec3 nrm=normalize(grad+vec3(0.0,0.0,0.001));
 vec3 ldir=normalize(vec3(-ld,0.55)+vec3(1e-6));
 float diff=max(dot(nrm,ldir),0.0);
 inside+=lightColor.rgb*diff*fall*relightAmt*0.006*depth;
 vec3 outc=mix(c.rgb*(1.0-outsideDim*0.006),inside,mask);
 outc=mix(c.rgb,outc,clamp(strength*0.01,0.0,1.0));
 outc+=(rv_hashT(floor(fx_px(uv)),float(qualSeed),0.001)-0.5)*0.0015;
 if(showKey>0.5) outc=mix(vec3(mask),keyColor.rgb,mask*0.35);
 return vec4(outc,c.a);
}
vec4 rv_extra(vec2 uv, vec4 col){
 vec4 orig=rv_s(uv); vec4 bl=rv_blur(uv,9.0,14);
 float d_windowAmt=clamp((windowAmt-(0.0))/(100.0),0.0,1.0)-(0.8500);
 col.rgb=mix(orig.rgb,col.rgb,clamp(1.0+d_windowAmt*0.8,0.15,1.6));
 float d_windowSizeAmt=clamp((windowSizeAmt-(0.0))/(100.0),0.0,1.0)-(0.5500);
 { float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0)); col.rgb*=1.0-d_windowSizeAmt*0.35*smoothstep(0.35,1.0,vd); col.rgb=mix(col.rgb,bl.rgb,clamp(d_windowSizeAmt*0.3,0.0,0.5)); }
 float d_windowSoftAmt=clamp((windowSoftAmt-(0.0))/(100.0),0.0,1.0)-(0.3500);
 col.rgb=mix(col.rgb,bl.rgb,clamp(d_windowSoftAmt*0.55,0.0,0.75)); col.rgb+=(orig.rgb-bl.rgb)*clamp(-d_windowSoftAmt,0.0,1.0)*0.35;
 float d_windowInsideAmt=clamp((windowInsideAmt-(0.0))/(100.0),0.0,1.0)-(0.6000);
 col.rgb=mix(orig.rgb,col.rgb,clamp(1.0+d_windowInsideAmt*0.8,0.15,1.6));
 float d_windowOutsideAmt=clamp((windowOutsideAmt-(0.0))/(100.0),0.0,1.0)-(0.3000);
 col.rgb=mix(orig.rgb,col.rgb,clamp(1.0+d_windowOutsideAmt*0.8,0.15,1.6));
 float d_windowFeatherAmt=clamp((windowFeatherAmt-(0.0))/(100.0),0.0,1.0)-(0.3500);
 col.rgb=mix(col.rgb,bl.rgb,clamp(d_windowFeatherAmt*0.55,0.0,0.75)); col.rgb+=(orig.rgb-bl.rgb)*clamp(-d_windowFeatherAmt,0.0,1.0)*0.35;
 return col; }

vec4 rv_finish(vec2 uv,vec4 col){
 vec4 orig=rv_s(uv);
 float pulse=1.0+pulseAmount*0.01*sin(aurea.time.x*pulseSpeed*6.28318);
 col.rgb*=pulse;
 bool needBlur=(abs(detailAmount)+abs(sharpenAmount)+abs(clarityAmt)+abs(diffusionAmt)+abs(bloomAmt)+abs(edgeAmount))>0.1;
 vec4 blurS=needBlur?rv_blur(uv,detailRadius,12):orig;
 col.rgb+=(orig.rgb-blurS.rgb)*(detailAmount+sharpenAmount)*0.01;
 float edge=clamp(length(orig.rgb-blurS.rgb)*3.0,0.0,1.0);
 col.rgb=mix(col.rgb,edgeColor.rgb,edge*edgeAmount*0.01*col.a);
 if(softBlur>0.1){ vec4 b=rv_blur(uv,softBlur,16); col=mix(col,b,0.65); }
 if(glowAmount>0.1){ vec4 g=rv_blur(uv,extGlowRadius*1.35,int(clamp(float(qualityTaps),4.0,32.0)));
   float gl=smoothstep(glowThreshold*0.006,1.0,fx_luma(g.rgb));
   col.rgb+=mix(glowColor.rgb,vec3(1.0,0.45,0.24),0.45)*g.rgb*gl*glowAmount*0.011;
   col.a=max(col.a,clamp(gl*glowAmount*0.010,0.0,1.0)); }
 if(chromaAmount>0.05){ vec2 d=fx_dir(chromaAngle)*chromaAmount;
   col.r=mix(col.r,rv_s(uv+fx_uv(d)).r,0.7);
   col.b=mix(col.b,rv_s(uv-fx_uv(d)).b,0.7); }
 col.rgb*=gainAmt*0.01; col.rgb+=liftAmt*0.01;
 col.rgb=pow(max(col.rgb,vec3(0.0)),vec3(1.0/max(gammaAmt,0.05)));
 col.rgb+=brightness*0.01;
 col.rgb=(col.rgb-0.5)*(1.0+extContrast*0.01)+0.5;
 float lum=fx_luma(col.rgb);
 float densF=1.0+0.32*(1.0-smoothstep(0.0,0.5,clamp(lum,0.0,1.0)))-0.22*smoothstep(0.6,1.0,clamp(lum,0.0,1.0)); float sat=1.0+extSaturation*0.01*densF+extVibrance*0.01*(1.0-abs(clamp(lum,0.0,1.0)-0.5)*2.0);
 col.rgb=mix(vec3(lum),col.rgb,sat);
 col.rgb=fx_hsv2rgb(vec3(fract(fx_rgb2hsv(max(col.rgb,vec3(0.0))).x+hueShift/6.28318),fx_rgb2hsv(max(col.rgb,vec3(0.0))).y,fx_rgb2hsv(max(col.rgb,vec3(0.0))).z));
 col.rgb=col.rgb*vec3(1.0+extTemperature*0.0045+tintAmt*0.0012,1.0-tintAmt*0.0022,1.0-extTemperature*0.005+tintAmt*0.0016);
 col.rgb=mix(col.rgb,vec3(lum),fadeAmt*0.005)+fadeAmt*0.002;
 col.rgb=mix(col.rgb,1.0-col.rgb,invertAmt*0.01);
 if(posterizeAmt>0.1){ float lv=max(float(posterizeLevels),2.0);
   col.rgb=mix(col.rgb,floor(clamp(col.rgb,0.0,1.0)*(lv-1.0)+0.5)/(lv-1.0),posterizeAmt*0.01); }
 float lum2=fx_luma(col.rgb);
 if(grainAmount>0.1){ float fr=floor(aurea.time.x*max(grainSpeed,0.001));
   vec2 cell=floor(fx_px(uv)/max(grainSize*1.5,0.6));
   vec3 g=vec3(fx_hash(cell+vec2(float(seedAmt),fr*17.0)),
               fx_hash(cell+vec2(float(seedAmt)+31.0,fr*19.0)),
               fx_hash(cell+vec2(float(seedAmt)+57.0,fr*23.0)))-0.5;
   col.rgb+=g*grainAmount*0.009*(0.35+0.85*(1.0-clamp(lum2,0.0,1.0))); } // clumped chroma grain
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 float vg=smoothstep(vignetteRadius*0.01,vignetteRadius*0.01+max(vignetteSoftness*0.01,0.01),vd);
 col.rgb*=1.0-vg*vignetteAmount*0.01;
 col.rgb=col.rgb/(1.0+max(col.rgb-vec3(0.74),vec3(0.0))*highlightProtect*0.020); // filmic shoulder
 col.rgb+=shadowProtect*0.002*exp(-lum2*4.0);
 col.rgb=(col.rgb-0.5)*(1.0+midContrast*0.01*exp(-((lum2-0.5)*3.0)*((lum2-0.5)*3.0)))+0.5;
 col.rgb+=(orig.rgb-blurS.rgb)*clarityAmt*0.0045*exp(-((clamp(lum2,0.0,1.0)-0.45)*2.6)*((clamp(lum2,0.0,1.0)-0.45)*2.6));
 col.rgb=mix(col.rgb,(col.rgb-vec3(0.09,0.085,0.075))*1.13,dehazeAmt*0.005);
 col.rgb=mix(col.rgb,orig.rgb,rv_skin(col.rgb)*skinToneProtect*0.005);
 col.rgb=clamp((col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
 col.rgb=mix(col.rgb,vec3(0.18,0.16,0.14)+col.rgb*0.8,filmFadeAmt*0.01);
 if(halationAmt>0.1||bloomAmt>0.1||diffusionAmt>0.1){
   vec4 wide=rv_blur(uv,max(extGlowRadius*1.5,20.0),16);
   float hl=smoothstep(0.42,1.0,fx_luma(wide.rgb));
   col.rgb+=wide.rgb*vec3(1.0,0.34,0.16)*hl*halationAmt*0.012; // spatial red halation from bright areas
   col.a=max(col.a,clamp(hl*halationAmt*0.008,0.0,1.0));
   col.rgb=mix(col.rgb,wide.rgb,diffusionAmt*0.005*smoothstep(0.25,0.9,lum2));
   col.rgb+=wide.rgb*hl*bloomAmt*0.009; }

 col.a*=opacityAmt*0.01;
 vec3 blended=fx_blend(orig.rgb,col.rgb,masterBlendMode);
 col.rgb=mix(orig.rgb,mix(col.rgb,blended,step(0.5,masterBlendMode)),masterMix*0.01);
 col.a=mix(orig.a,col.a,masterMix*0.01);
 return fx_out(col);
}

vec4 d2_main(vec2 uv){ return rv_finish(uv, rv_extra(uv, rv_deep(rv_core(uv),uv))); }

// Batch D signature stage: key family, Resolve Color filmic/qualifier host character.
vec4 d2_sig(vec2 uv, vec4 d2prem){
 vec4 d2col=fx_straight(d2prem); float a=clamp(d2col.a,0.0,1.0);
 vec3 c=max(d2col.rgb,vec3(0.0)); float d2lum=fx_luma(c);
 float d2amt=0.20+0.80*(clamp((strength-(0.0000))/(200.0000),0.0,1.0)); float d2amt2=0.25+0.75*(clamp((satCenter-(0.0000))/(100.0000),0.0,1.0)); float d2amt3=0.25+0.75*(clamp((satWidth-(1.0000))/(99.0000),0.0,1.0));
 vec4 d2bl=fx_straight(fx_blur_src(uv,7.20+10.0*d2amt2,12));
 float d2edge=clamp(length(c-d2bl.rgb)*3.0+abs(a-d2bl.a)*2.0,0.0,1.0);
 float d2dom=max(max(c.r,c.g),c.b); float d2spill=clamp((d2dom-d2lum)*1.680,0.0,1.0);
 c=mix(c,vec3(d2lum)+ (c-vec3(d2lum))*0.55,d2spill*0.45*d2amt); // despill toward neutral
 c=mix(c,d2bl.rgb,clamp((1.0-a)*d2edge*0.8,0.0,0.65)*d2amt2); // d2edge colour decontamination
 a=clamp(mix(a,smoothstep(0.08,0.92,a),0.339*d2amt3),0.0,1.0); // matte d2edge contrast
 vec3 d2preH=c; c=c/(1.0+max(c-vec3(0.72),vec3(0.0))*0.55); // filmic shoulder
 float d2l2=clamp(fx_luma(c),0.0,1.0); c+=vec3(0.014,0.007,-0.009)*(1.0-d2l2)*(1.0-d2l2); // warm shadow split
 c+=vec3(-0.006,0.002,0.010)*d2l2*d2l2; // cool highlight split
 float d2skinH=exp(-pow((fx_rgb2hsv(max(c,vec3(0.0))).x*360.0-28.0)/26.0,2.0)); c=mix(c,d2preH,d2skinH*0.25); // qualifier d2skin protection
 d2col.rgb=max(c,vec3(0.0)); d2col.a=a; return fx_out(d2col);
}
vec4 aurea_main(vec2 uv){ return d2_sig(uv, d2_main(uv)); }
