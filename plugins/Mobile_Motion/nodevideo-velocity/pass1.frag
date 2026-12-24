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
    q_edge = sqrt(q_f2) - sqrt(q_f1);
    return sqrt(q_f1);
}


float nv_t(){ return aurea.time.x; }
vec4 nv_sample(vec2 uv){ return fx_straight(fx_src(uv)); }
vec4 nv_blur(vec2 uv,float r,int taps){ return fx_straight(fx_blur_src(uv,r,taps)); }
vec2 nv_aspect(){ return vec2(aurea.region.z/max(aurea.region.w,1.0),1.0); }
float nv_edge(vec2 uv,float r){ vec4 c=nv_sample(uv); vec4 b=nv_blur(uv,r,12);
 return clamp(length(c.rgb-b.rgb)*3.0+abs(c.a-b.a),0.0,1.0); }
vec2 nv_grad(vec2 uv,float r){ vec2 e=fx_uv(vec2(r));
 float gx=fx_luma(nv_sample(uv+vec2(e.x,0.0)).rgb)-fx_luma(nv_sample(uv-vec2(e.x,0.0)).rgb);
 float gy=fx_luma(nv_sample(uv+vec2(0.0,e.y)).rgb)-fx_luma(nv_sample(uv-vec2(0.0,e.y)).rgb);
 return vec2(gx,gy); }
float nv_skin(vec3 c){ vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float d=abs(mod(hsv.x*360.0-28.0+180.0,360.0)-180.0);
 return exp(-d*d/1100.0)*smoothstep(0.10,0.38,hsv.y)*smoothstep(0.12,0.42,hsv.z)
   *(1.0 - smoothstep(0.72, 0.98, hsv.z)); }
vec3 nv_hueshift(vec3 col,float deg,float ctr,float wid){
 vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0)));
 float d=abs(mod(hsv.x*360.0-ctr+180.0,360.0)-180.0);
 float w=exp(-d*d/(wid*wid))*clamp(hsv.y*2.0,0.0,1.0);
 hsv.x=fract(hsv.x+deg*w/360.0); return fx_hsv2rgb(hsv); }
vec4 nv_tail(vec2 uv,vec4 orig,vec4 col){
 col.rgb=(col.rgb-0.5)*(1.0+finishContrast*0.01)+0.5;
 float lum=fx_luma(col.rgb);
 col.rgb=mix(vec3(lum),col.rgb,1.0+finishSat*0.01);
 if(finishGlow>0.1){ vec4 g=nv_blur(uv,28.0,16);
   col.rgb+=finishGlowColor.rgb*g.rgb*((clamp(fx_luma(g.rgb)-0.5,0.0,1.0))*(clamp(fx_luma(g.rgb)-0.5,0.0,1.0)))*finishGlow*0.02; }
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 col.rgb*=1.0-smoothstep(0.45,0.95,vd)*finishVig*0.01;
 col.rgb=mix(col.rgb,orig.rgb,sourceMix*0.01);
 col.rgb*=0.999+qualityAmt*0.00002+float(fxSeed)*0.000001;
 return col;
}


vec2 nv_flowEst(vec2 uv){
 vec4 cur=nv_blur(uv,smoothingAmt*0.35,12);
 vec2 best=vec2(0.0); float bestErr=1e5;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
   vec2 off=vec2(float(x),float(y))*searchRadius*0.42;
   vec4 prev=fx_straight(textureLod(aurea_history,uv+fx_uv(off),0.0));
   float err=length(cur.rgb-prev.rgb)+abs(cur.a-prev.a)*0.6+length(off)*0.0006;
   if(err<bestErr){bestErr=err;best=off;} }
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 off=best+vec2(float(x),float(y))*searchRadius*0.14;
   vec4 prev=fx_straight(textureLod(aurea_history,uv+fx_uv(off),0.0));
   float err=length(cur.rgb-prev.rgb)+abs(cur.a-prev.a)*0.6;
   if(err<bestErr){bestErr=err;best=off;} }
 return best*flowStrength*0.01;
}
vec4 nv_core(vec2 uv){
 vec4 orig=nv_sample(uv);
 vec4 hist=fx_straight(textureLod(aurea_history,uv,0.0));
 float mode=float(1);
 vec2 flow=nv_flowEst(uv);
 float flowMag=length(flow);
 vec3 col=orig.rgb;
 float rampPhase=0.5+0.5*sin(nv_t()*rampRate*6.28318+phaseAmt*0.0174533);
 float rampCurveVal=pow(rampPhase,max(rampCurve,0.1));
 if(mode<0.5){ // Speed Ramp: streak/ghost intensity ramps in/out
   float energy=mix(0.15,1.0,rampCurveVal)*rampAmt*0.01;
   vec4 acc=orig; float wsum=1.0;
   int ns=int(clamp(qualityAmt*0.22,6.0,24.0));
   for(int i=1;i<24;i++){ if(i>=ns)break;
     float k=float(i)/max(float(ns-1),1.0)-0.5;
     acc+=nv_sample(uv+fx_uv(flow*k*shutterAmt*0.02*energy*3.0)); wsum+=1.0; }
   col=mix(orig.rgb,acc.rgb/wsum,clamp(energy,0.0,1.0));
   col=mix(col,hist.rgb,trailAmt*0.01*energy*0.7);
   col*=1.0+flashAmt*0.004*pow(rampCurveVal,6.0);
 } else if(mode<1.5){ // Velocity: constant high-energy streaks
   vec4 acc=orig; float wsum=1.0;
   int ns=int(clamp(qualityAmt*0.26,8.0,28.0));
   vec2 vel=flow+fx_dir(biasAngle)*biasAmt*0.6;
   for(int i=1;i<28;i++){ if(i>=ns)break;
     float k=float(i)/max(float(ns-1),1.0);
     float w=1.0-k*0.6;
     acc+=nv_sample(uv+fx_uv(vel*k*shutterAmt*0.03*speedAmt*0.01))*w; wsum+=w; }
   col=acc.rgb/wsum;
   col=mix(col,hist.rgb,trailAmt*0.008);
   float zoomPulse=1.0+zoomPulseAmt*0.01*sin(nv_t()*rampRate*6.28318);
   col=mix(col,nv_sample(0.5+(uv-0.5)/zoomPulse).rgb,0.35);
 } else if(mode<2.5){ // Slow Motion: warped frame blend
   vec4 warped=fx_straight(textureLod(aurea_history,uv+fx_uv(flow*0.5),0.0));
   vec4 warped2=fx_straight(textureLod(aurea_history,uv+fx_uv(flow*0.25),0.0));
   col=mix(orig.rgb,warped.rgb,blendAmt*0.01*0.62);
   col=mix(col,warped2.rgb,blendAmt*0.01*0.3);
   vec4 acc=vec4(col,orig.a); float wsum=1.0;
   int gn=int(clamp(ghostCount,1.0,12.0));
   for(int i=1;i<12;i++){ if(i>gn)break;
     float k=float(i)/float(gn);
     acc+=fx_straight(textureLod(aurea_history,uv+fx_uv(flow*k),0.0))*(1.0-k)*trailAmt*0.01;
     wsum+=(1.0-k)*trailAmt*0.01; }
   col=acc.rgb/wsum;
 } else if(mode<3.5){ // Reverse: echo trail against motion + ping-pong flash
   vec4 acc=orig; float wsum=1.0;
   int gn=int(clamp(ghostCount,1.0,12.0));
   for(int i=1;i<12;i++){ if(i>gn)break;
     float k=float(i)/float(gn);
     float w=(1.0-k)*trailAmt*0.014;
     acc+=fx_straight(textureLod(aurea_history,uv-fx_uv(flow*k*reverseAmt*0.02),0.0))*w;
     wsum+=w; }
   col=acc.rgb/wsum;
   float ping=pow(abs(sin(nv_t()*3.14159/max(loopLength,0.2))),8.0);
   col=mix(col,hist.rgb,ping*blendAmt*0.006);
   col*=1.0+flashAmt*0.005*ping;
 } else { // Stabilizer: counter-shift by estimated global motion
   vec2 g1=nv_flowEst(vec2(0.3,0.3));
   vec2 g2=nv_flowEst(vec2(0.7,0.3));
   vec2 g3=nv_flowEst(vec2(0.3,0.7));
   vec2 g4=nv_flowEst(vec2(0.7,0.7));
   vec2 globalFlow=(g1+g2+g3+g4)*0.25;
   vec2 jitter=globalFlow-vec2(panX,panY);
   float rotFix=(g2.y-g1.y+g4.y-g3.y)*0.0006*rotationFix;
   vec2 rel=(uv-0.5)*nv_aspect();
   rel=fx_rot(rel,-rotFix)/max(cropZoom*0.01,0.5);
   vec2 suv=rel/nv_aspect()+0.5+fx_uv(jitter*stabilizeAmt*0.01);
   suv=abs(fract(suv*0.5)*2.0-1.0);
   col=nv_sample(suv).rgb;
   col=mix(col,hist.rgb,blendAmt*0.003);
   col+=(orig.rgb-nv_blur(uv,5.0,10).rgb)*sharpenAmt2*0.006;
 }
 float edge=nv_edge(uv,4.0);
 col=mix(col,orig.rgb,edge*edgeProtect*0.006);
 if(rgbSplit>0.1){ vec2 d=fx_uv(normalize(flow+vec2(0.001))*rgbSplit*clamp(flowMag/40.0,0.0,1.0));
   col.r=mix(col.r,nv_sample(uv+d).r,0.55);
   col.b=mix(col.b,nv_sample(uv-d).b,0.55); }
 float lum=fx_luma(col);
 col=mix(vec3(lum),col,1.0+saturationBoost*0.01);
 col=(col-0.5)*(1.0+contrastBoost*0.01)+0.5;
 col=mix(orig.rgb,col,clamp(amount*0.01,0.0,1.0));
 return nv_tail(uv,orig,vec4(col,orig.a));
}

// vd vendor stage: NodeVideo clean soft-shoulder precision
vec3 vd_grade(vec3 c,vec2 uv,float vd_a){
 float aw=clamp(vd_a,0.0,1.0);
 float t=aurea.time.x;
 float l=clamp(fx_luma(max(c,vec3(0.0))),0.0,1.0);
 float sh=(1.0-l)*(1.0-l); float hi=l*l;
 float mid=exp(-((l-0.5)*3.0)*((l-0.5)*3.0));
 float rad=clamp(length(uv-vec2(0.5)),0.0,1.0);
 c=c/(1.0+max(c-vec3(0.85),vec3(0.0))*0.38);
 c=mix(vec3(l),c,1.025);
 c+=vec3(-0.004,0.002,0.008)*sh*aw;
 
 return max(c,vec3(0.0));
}
float vd_step(float x,float sd){ float i=floor(x); float fr=fract(x);
 float a=fx_hash(vec2(i,sd))*2.0-1.0; float b=fx_hash(vec2(i+1.0,sd))*2.0-1.0;
 return mix(a,b,smoothstep(0.74,1.0,fr)); }
// vd motion stage: smooth precision drift + velocity radial stretch (peak exponent 1.6)
vec2 vd_warp(vec2 uv){
 float t=aurea.time.x;
 float vd_env=1.0;
 float vd_str=clamp(amount*0.01,0.0,1.2);
 vec2 vd_off=vec2(sin(t*1.9),sin(t*1.37+1.2))*1.4;
 float vd_rad=0.003*sin(t*1.1);
 vd_rad=vd_rad*1.6+0.014*sin(t*2.8); vd_off*=0.75;
 return uv+(uv-vec2(0.5))*vd_rad*vd_env*vd_str+fx_uv(vd_off*vd_env*vd_str);
}
// o2 overall2 stage: NodeVideo diagonal smooth shoulder; op=velocity kernel=horiz curve=shoulder temporal=smooth
// Premultiplied-alpha-safe local operator (4 taps): detail/gradient from source
// premult samples so transparent neighbourhoods cannot bleed straight-alpha rgb.
vec4 o2_stage(vec2 uv, vec4 col){
 float o2_gate=clamp(amount*0.01,0.0,1.2)*clamp(col.a,0.0,1.0);
 if(o2_gate<0.001) return col;
 float o2_t=aurea.time.x;
 vec2 o2_rel=(uv-vec2(0.5))*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0);
 float o2_rad=clamp(length(o2_rel)*1.4142,0.0,1.0);
 vec2 o2_dir=o2_rel/max(length(o2_rel),0.001);
 vec2 o2_tan=vec2(-o2_dir.y,o2_dir.x);
 float o2_r=2.6;
 vec4 o2_o=fx_src(uv);
 vec4 o2_s1=fx_src(uv+fx_uv(vec2(o2_r,0.0)));
 vec4 o2_s2=fx_src(uv+fx_uv(vec2(-o2_r,0.0)));
 vec4 o2_s3=fx_src(uv+fx_uv(vec2(o2_r*2.0,0.0)));
 vec4 o2_s4=fx_src(uv+fx_uv(vec2(-o2_r*2.0,0.0)));
 vec4 o2_m=(o2_s1+o2_s2+o2_s3+o2_s4)*0.25;
 vec3 o2_detail=(o2_o.rgb-o2_m.rgb)*o2_gate;
 vec3 o2_grad=(o2_s1.rgb-o2_s2.rgb)*0.5*o2_gate;
 vec3 o2_grad2=(o2_s3.rgb-o2_s4.rgb)*0.5*o2_gate;
 vec3 o2_c=col.rgb;
 float o2_l=clamp(fx_luma(max(o2_c,vec3(0.0))),0.0,1.0);
 float o2_sh=(1.0-o2_l)*(1.0-o2_l); float o2_hi=o2_l*o2_l;
 float o2_mid=exp(-((o2_l-0.5)*3.0)*((o2_l-0.5)*3.0));
 float o2_w=clamp(0.5+0.5*cos(o2_t*2.4),0.0,1.0);
 float o2_k=0.12;
 float o2_ck=0.14*o2_gate;
 o2_c+=o2_grad*(0.16+0.30*o2_w); o2_c-=o2_detail*0.06*o2_w;
 o2_c=mix(o2_c,o2_c/(1.0+max(o2_c-0.72,vec3(0.0))*0.85),o2_ck);
 col.rgb=max(o2_c,vec3(0.0));
 return col;
}
vec4 nv_finish(vec2 uv, vec4 col){
 vec4 orig=fx_straight(fx_src(uv));
 float bc_sim=1.0-clamp(length(col.rgb-orig.rgb)*1.4+abs(col.a-orig.a)*0.8,0.0,1.0);
 float bc_aw=clamp(col.a,0.0,1.0);
 float pulse=1.0+pulseAmount*0.01*sin(aurea.time.x*pulseSpeed*6.28318);
 col.rgb*=pulse;
 vec4 blurS=((abs(detailAmount)+abs(sharpenAmount)+abs(clarityAmt)+abs(diffusionAmt)+abs(edgeAmount)+abs(bloomAmt)+abs(halationAmt))>1.0)?fx_straight(fx_blur_src(uv,detailRadius,8)):orig;
 col.rgb+=(orig.rgb*orig.a-blurS.rgb*blurS.a)*(detailAmount+sharpenAmount)*0.01*bc_aw;
 float edge=clamp(length(orig.rgb*orig.a-blurS.rgb*blurS.a)*3.0,0.0,1.0);
 col.rgb=mix(col.rgb,edgeColor.rgb,edge*edgeAmount*0.01*col.a);
 if(softBlur>0.1){ vec4 b=fx_straight(fx_blur_src(uv,softBlur,8)); col=mix(col,b,0.65*mix(0.35,1.0,bc_sim)); }
 if(glowAmount>0.1){ vec4 g=fx_straight(fx_blur_src(uv,glowRadius,int(clamp(float(qualityTaps),4.0,12.0))));
   float gl=smoothstep(glowThreshold*0.01,1.0,fx_luma(g.rgb));
   col.rgb+=glowColor.rgb*g.rgb*gl*glowAmount*0.01*mix(0.4,1.0,bc_sim); }
 if(chromaAmount>0.05){ vec2 d=fx_dir(chromaAngle)*chromaAmount;
   col.r=mix(col.r,fx_straight(fx_src(uv+fx_uv(d))).r,0.7*mix(0.3,1.0,bc_sim));
   col.b=mix(col.b,fx_straight(fx_src(uv-fx_uv(d))).b,0.7*mix(0.3,1.0,bc_sim)); }
 col.rgb*=gainAmt*0.01; col.rgb+=liftAmt*0.01*bc_aw;
 col.rgb=pow(max(col.rgb,vec3(0.0)),vec3(1.0/max(gammaAmt,0.05)));
 col.rgb+=brightness*0.01*bc_aw;
 col.rgb=(col.rgb-0.5)*(1.0+contrast*0.01)+0.5;
 float lum=fx_luma(col.rgb);
 float sat=max(1.0+saturation*0.01+vibrance*0.01*(1.0-abs(clamp(lum,0.0,1.0)-0.5)*2.0),0.0);
 col.rgb=mix(vec3(lum),col.rgb,sat);
 vec3 hsv=fx_rgb2hsv(max(col.rgb,vec3(0.0))); hsv.x=fract(hsv.x+hueShift/6.28318);
 col.rgb=fx_hsv2rgb(hsv);
 col.rgb*=vec3(1.0+temperature*0.003,1.0+tintAmt*0.002,1.0-temperature*0.003);
 col.rgb=mix(col.rgb,vec3(lum),fadeAmt*0.005)+fadeAmt*0.002*bc_aw;
 col.rgb=mix(col.rgb,1.0-clamp(col.rgb,0.0,1.0),invertAmt*0.01);
 if(posterizeAmt>0.1){ float lv=max(float(posterizeLevels),2.0);
   col.rgb=mix(col.rgb,floor(clamp(col.rgb,0.0,1.0)*(lv-1.0)+0.5)/(lv-1.0),posterizeAmt*0.01); }
 if(grainAmount>0.1){ float gt=aurea.time.x*max(grainSpeed,0.001); float fr=floor(gt);
   float g=mix(fx_hash(floor(fx_px(uv)/max(grainSize,0.5))+vec2(float(seedAmt),fr*17.0)),fx_hash(floor(fx_px(uv)/max(grainSize,0.5))+vec2(float(seedAmt),(fr+1.0)*17.0)),smoothstep(0.65,1.0,fract(gt)))-0.5;
   col.rgb+=g*grainAmount*0.01*bc_aw; }
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 float vg=smoothstep(vignetteRadius*0.01,vignetteRadius*0.01+max(vignetteSoftness*0.01,0.01),vd);
 col.rgb*=max(1.0-vg*vignetteAmount*0.01,0.0);
 float lum2=fx_luma(col.rgb);
 col.rgb=mix(col.rgb,col.rgb/(1.0+max(col.rgb-1.0,vec3(0.0))*highlightProtect*0.02),smoothstep(0.6,1.0,lum2));
 col.rgb+=shadowProtect*0.002*exp(-lum2*4.0)*bc_aw;
 col.rgb=(col.rgb-0.5)*(1.0+midContrast*0.01*exp(-((lum2-0.5)*3.0)*((lum2-0.5)*3.0)))+0.5;
 col.rgb+=(orig.rgb*orig.a-blurS.rgb*blurS.a)*clarityAmt*0.004*bc_aw;
 col.rgb=mix(col.rgb,(col.rgb-0.08)*1.12,dehazeAmt*0.005);
 vec3 hsvS=fx_rgb2hsv(max(col.rgb,vec3(0.0)));
 float skinD=abs(mod(hsvS.x*360.0-28.0+180.0,360.0)-180.0);
 col.rgb=mix(col.rgb,orig.rgb,exp(-skinD*skinD/900.0)*skinToneProtect*0.004*bc_sim);
 col.rgb=clamp((col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
 col.rgb=mix(col.rgb,vec3(0.18,0.16,0.14)+col.rgb*0.8,filmFadeAmt*0.01*bc_aw);
 col.rgb+=vec3(1.0,0.35,0.2)*((clamp(lum2-0.55,0.0,1.0))*(clamp(lum2-0.55,0.0,1.0)))*halationAmt*0.01;
 col.rgb=mix(col.rgb,blurS.rgb,diffusionAmt*0.005*mix(0.3,1.0,bc_sim));
 col.rgb+=blurS.rgb*((clamp(lum2-0.5,0.0,1.0))*(clamp(lum2-0.5,0.0,1.0)))*bloomAmt*0.01;
 col.a=max(col.a,blurS.a*bc_sim*clamp((glowAmount+bloomAmt+halationAmt)*0.008,0.0,0.85));
 col.rgb=vd_grade(col.rgb,uv,col.a);
 // bc pack signature: NodeVideo
 { float bc_l=fx_luma(max(col.rgb,vec3(0.0)));
   col.rgb*=vec3(0.980,0.995,1.020);
   col.rgb=mix(vec3(bc_l),col.rgb,1.030);
   col.rgb=(col.rgb-0.5)*1.030+0.5+0.002;
   float bc_sh=(1.0-clamp(bc_l,0.0,1.0)); bc_sh*=bc_sh;
   float bc_hi=clamp(bc_l,0.0,1.0); bc_hi*=bc_hi;
   col.rgb+=vec3(0.020,0.050,0.090)*bc_sh*0.070*bc_aw+vec3(0.050,0.060,0.080)*bc_hi*0.050; }
 col.a*=opacityAmt*0.01;
 vec3 blended=fx_blend(orig.rgb,col.rgb,masterBlendMode);
 col.rgb=mix(orig.rgb,mix(col.rgb,blended,step(0.5,masterBlendMode)),masterMix*0.01);
 col.a=mix(orig.a,col.a,masterMix*0.01);
 return fx_out(col);
}
vec4 aurea_main(vec2 uv){ return nv_finish(uv, o2_stage(uv, nv_core(vd_warp(uv)))); }
