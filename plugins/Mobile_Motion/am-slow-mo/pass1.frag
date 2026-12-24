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


float mm_t(){ return aurea.time.x; }
float mm_noise1(float x){ return fx_noise(vec2(x,3.7))*2.0-1.0; }
vec4 mm_sample(vec2 uv){ return fx_straight(fx_src(uv)); }
float mm_edge(vec2 uv,float r){ vec4 c=mm_sample(uv); vec4 b=fx_straight(fx_blur_src(uv,r,12));
 return clamp(length(c.rgb-b.rgb)*3.0+abs(c.a-b.a),0.0,1.0); }
vec2 mm_aspect(){ return vec2(aurea.region.z/max(aurea.region.w,1.0),1.0); }


float mm_ramp(float x){
 if(easing<0.5)return x; if(easing<1.5)return x*x;
 if(easing<2.5)return 1.0-(1.0-x)*(1.0-x);
 if(easing<3.5)return x<0.5?2.0*x*x:1.0-((-2.0*x+2.0)*(-2.0*x+2.0))/2.0;
 if(easing<4.5)return x>=1.0?1.0:1.0-pow(2.0,-10.0*x);
 return 0.5-0.5*cos(x*3.14159); }
vec4 mm_core(vec2 uv){
 float t=mm_t();
 float p=progress*0.01;
 if(autoPlay>0.5) p=fract(t/max(duration,0.05));
 float phase=p; float velocity=1.0; float turn=0.0;
 if(1==0){ float r=mm_ramp(p); phase=mix(p,r,rampDepth*0.01);
   velocity=0.25+abs(mm_ramp(min(p+0.02,1.0))-mm_ramp(p))*26.0; }
 if(1==1){ phase=p*speedAmt*0.01; velocity=speedAmt*0.01;
   phase=mix(phase,mm_ramp(p)*0.6,rampDepth*0.004); }
 if(1==2){ phase=1.0-p; velocity=1.0+directionAmt*0.01; turn=pow(max(1.0-p,0.0),6.0); }
 if(1==3){ float hold=holdAmt*0.01;
   phase=p<hold?0.5:mm_ramp(clamp((p-hold)/max(1.0-hold,0.05),0.0,1.0));
   velocity=p<hold?0.0:1.6; turn=exp(-abs(p-hold)*14.0); }
 if(1==4){ phase=fract(p*speedAmt*0.02); velocity=speedAmt*0.01;
   turn=pow(max(1.0-phase,0.0),8.0); }
 if(1==5){ float tri=p<0.5?p*2.0:(1.0-p)*2.0; phase=mm_ramp(tri);
   velocity=abs(cos(p*6.28318))*1.6+0.15; turn=exp(-abs(p-0.5)*10.0)+exp(-abs(p-0.0)*10.0); }
 float beat=exp(-fract(t*beatRate/60.0)*5.0);
 velocity*=1.0+beatAmt*0.01*beat;
 float holdFrame=floor(t*frameHold)/max(frameHold,1.0);
 float stutter=step(1.0-stutterAmt*0.006,fx_hash(vec2(floor(t*frameHold),float(timeSeed))));
 float sc=scaleBase*0.01*(1.0+zoomAmt*0.01*(phase-0.5)*directionAmt*0.014);
 float rot=rotAmt*0.0174533*(phase-0.5)*directionAmt*0.02;
 vec2 sh=vec2(mm_noise1(holdFrame*shakeFreq+float(timeSeed)),mm_noise1(holdFrame*shakeFreq+40.0))
   *shakeAmt*clamp(velocity-0.4,0.0,1.6)*(1.0-stutter*0.7);
 vec2 q=(uv-center)*mm_aspect();
 q=fx_rot(q,-rot)/max(sc,0.05);
 vec2 base=q/mm_aspect()+center-fx_uv(sh);
 if(mirrorEdges>0.5) base=abs(fract(base*0.5)*2.0-1.0);
 vec4 col=mm_sample(base);
 // directional motion blur scaled by velocity
 vec2 bd=fx_dir(blurAngle);
 vec4 acc=col; float wsum=1.0;
 int ns=int(clamp(qualityAmt*0.16,4.0,16.0));
 float blurLen=motionBlur*clamp(velocity,0.0,2.2)*(1==2?-1.0:1.0);
 for(int i=1;i<16;i++){ if(i>=ns)break; float k=float(i)/float(ns)-0.5;
   vec2 buv=base+fx_uv(bd*blurLen*k);
   if(mirrorEdges>0.5) buv=abs(fract(buv*0.5)*2.0-1.0);
   acc+=mm_sample(buv); wsum+=1.0; }
 col=acc/wsum;
 // ghost echoes along motion + history trail
 if(ghostAmt>0.5||trailAmt>0.5){
   vec4 tr=vec4(0.0); float tw=0.0;
   int ts=int(clamp(trailSteps,2.0,20.0));
   for(int i=1;i<20;i++){ if(i>=ts)break; float k=float(i)/float(ts);
     float w=pow(max(1.0-echoFade*0.01,0.0),float(i));
     vec2 guv=base+fx_uv(bd*motionBlur*1.5*k*clamp(velocity,0.0,2.0)*(1==2?1.0:-1.0));
     if(mirrorEdges>0.5) guv=abs(fract(guv*0.5)*2.0-1.0);
     tr+=mm_sample(guv)*w; tw+=w; }
   col.rgb=mix(col.rgb,tr.rgb/max(tw,0.001),clamp(ghostAmt*0.006+trailAmt*0.004,0.0,0.85));
 }
 vec4 hist=fx_straight(textureLod(aurea_history,uv,0.0));
 col.rgb=mix(col.rgb,hist.rgb,historyMix*0.005*hist.a*clamp(1.2-velocity*0.4,0.15,1.0));
 if(rgbSplit>0.3){ vec2 d=fx_uv(bd*rgbSplit*clamp(velocity,0.0,2.0));
   col.r=mm_sample(base+d).r; col.b=mm_sample(base-d).b; }
 if(speedLines>0.5){
   vec2 rel=(uv-center)*mm_aspect();
   float ang=atan(rel.y,rel.x);
   float lines=pow(0.5+0.5*sin(ang*80.0+float(timeSeed)),16.0);
   col.rgb+=vec3(1.0)*lines*smoothstep(0.26,0.72,length(rel))*speedLines*0.006*clamp(velocity-0.5,0.0,1.5);
 }
 float speedW=clamp(velocity-0.6,0.0,1.4);
 float lum=fx_luma(col.rgb);
 col.rgb=mix(vec3(lum),col.rgb,1.0+satPeak*0.01*speedW);
 col.rgb=(col.rgb-0.5)*(1.0+contrastPeak*0.01*speedW)+0.5;
 col.rgb+=glowTint.rgb*((max(lum-0.55,0.0))*(max(lum-0.55,0.0)))*glowAmt*0.01*(0.4+speedW);
 col.rgb=mix(col.rgb,flashColor.rgb,clamp(turn,0.0,1.0)*flashAmt*0.01);
 if(1==3&&velocity<0.05) col.rgb=mix(col.rgb,vec3(lum),0.12);
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 col.rgb*=1.0-smoothstep(0.5,1.0,vd)*vignetteAmt*0.01;
 vec4 orig=mm_sample(uv);
 vec3 blended=fx_blend(orig.rgb,col.rgb,blendMode2);
 col.rgb=mix(orig.rgb,mix(col.rgb,blended,step(0.5,blendMode2)),clamp(amount*0.01,0.0,1.0));
 col.rgb=mix(col.rgb,orig.rgb,sourceMix*0.01);
 col.rgb*=0.999+qualityAmt*0.00002;
 return vec4(col.rgb,max(orig.a,col.a));
}

// vd vendor stage: AM punchy beat knee
vec3 vd_grade(vec3 c,vec2 uv,float vd_a){
 float aw=clamp(vd_a,0.0,1.0);
 float t=aurea.time.x;
 float l=clamp(fx_luma(max(c,vec3(0.0))),0.0,1.0);
 float sh=(1.0-l)*(1.0-l); float hi=l*l;
 float mid=exp(-((l-0.5)*3.0)*((l-0.5)*3.0));
 float rad=clamp(length(uv-vec2(0.5)),0.0,1.0);
 c=mix(c,c*c*(3.0-2.0*clamp(c,0.0,1.0)),0.22*mid+0.10);
 c=mix(vec3(l),c,1.0+0.09*mid);
 c+=vec3(0.045,0.018,-0.010)*hi*aw;
 
 return max(c,vec3(0.0));
}
float vd_step(float x,float sd){ float i=floor(x); float fr=fract(x);
 float a=fx_hash(vec2(i,sd))*2.0-1.0; float b=fx_hash(vec2(i+1.0,sd))*2.0-1.0;
 return mix(a,b,smoothstep(0.74,1.0,fr)); }
// vd motion stage: impulse-decay hit (peak exponent 0.65)
vec2 vd_warp(vec2 uv){
 float t=aurea.time.x;
 float vd_p=progress*0.01;
 if(autoPlay>0.5) vd_p=fract(t/max(duration,0.05));
 float vd_env=pow(max(sin(clamp(vd_p,0.0,1.0)*3.14159),0.0),0.65);
 float vd_str=clamp(amount*0.01,0.0,1.2);
 vec2 vd_off=vec2(vd_step(t*1.7,3.0),vd_step(t*1.7+9.0,5.0))*6.0*exp(-fract(t*1.7)*3.4);
 float vd_rad=0.012*exp(-fract(t*1.7)*3.4);
 
 return uv+(uv-vec2(0.5))*vd_rad*vd_env*vd_str+fx_uv(vd_off*vd_env*vd_str);
}
// o2 overall2 stage: AM impulse cross-laplacian + beat knee; op=temporal kernel=diag curve=knee temporal=impulse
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
 vec4 o2_s1=fx_src(uv+fx_uv(vec2(o2_r,o2_r)*0.7071));
 vec4 o2_s2=fx_src(uv+fx_uv(vec2(-o2_r,-o2_r)*0.7071));
 vec4 o2_s3=fx_src(uv+fx_uv(vec2(o2_r,-o2_r)*0.7071));
 vec4 o2_s4=fx_src(uv+fx_uv(vec2(-o2_r,o2_r)*0.7071));
 vec4 o2_m=(o2_s1+o2_s2+o2_s3+o2_s4)*0.25;
 vec3 o2_detail=(o2_o.rgb-o2_m.rgb)*o2_gate;
 vec3 o2_grad=(o2_s1.rgb-o2_s2.rgb)*0.5*o2_gate;
 vec3 o2_grad2=(o2_s3.rgb-o2_s4.rgb)*0.5*o2_gate;
 vec3 o2_c=col.rgb;
 float o2_l=clamp(fx_luma(max(o2_c,vec3(0.0))),0.0,1.0);
 float o2_sh=(1.0-o2_l)*(1.0-o2_l); float o2_hi=o2_l*o2_l;
 float o2_mid=exp(-((o2_l-0.5)*3.0)*((o2_l-0.5)*3.0));
 float o2_w=clamp(exp(-fract(o2_t*1.7)*3.2),0.0,1.0);
 float o2_k=0.20;
 float o2_ck=0.16*o2_gate;
 o2_c+=o2_detail*(0.04+0.20*o2_w);
 o2_c=mix(o2_c,o2_c*o2_c*(3.0-2.0*clamp(o2_c,0.0,1.0)),o2_ck);
 // o2b: am-slow-mo name-specific operator
 o2_c-=o2_detail*0.10; o2_c+=o2_grad*0.06*sin(o2_t*1.2);
 col.rgb=max(o2_c,vec3(0.0));
 return col;
}
vec4 mm_finish(vec2 uv, vec4 col){
 vec4 orig=fx_straight(fx_src(uv));
 float bc_sim=1.0-clamp(length(col.rgb-orig.rgb)*1.4+abs(col.a-orig.a)*0.8,0.0,1.0);
 float bc_aw=clamp(col.a,0.0,1.0);
 float pulse=1.0+pulseAmount*0.01*sin(aurea.time.x*pulseSpeed*6.28318);
 col.rgb*=pulse;
 // detail / sharpen via unsharp against blurred core sample of source
 vec4 blurS=((abs(detailAmount)+abs(sharpenAmount)+abs(clarityAmt)+abs(diffusionAmt)+abs(edgeAmount)+abs(bloomAmt)+abs(halationAmt))>1.0)?fx_straight(fx_blur_src(uv,detailRadius,8)):orig;
 col.rgb+=(orig.rgb*orig.a-blurS.rgb*blurS.a)*(detailAmount+sharpenAmount)*0.01*bc_aw;
 float edge=clamp(length(orig.rgb*orig.a-blurS.rgb*blurS.a)*3.0,0.0,1.0);
 col.rgb=mix(col.rgb,edgeColor.rgb,edge*edgeAmount*0.01*col.a);
 if(softBlur>0.1){ vec4 b=fx_straight(fx_blur_src(uv,softBlur,8)); col=mix(col,b,0.65*mix(0.35,1.0,bc_sim)); }
 if(glowAmount>0.1){ vec4 g=fx_straight(fx_blur_src(uv,glowRadius,int(clamp(float(qualityTaps),4.0,12.0))));
   float gl=smoothstep(glowThreshold*0.01,1.0,fx_luma(g.rgb));
   col.rgb+=glowColor.rgb*g.rgb*gl*glowAmount*0.01*mix(0.4,1.0,bc_sim); col.a=clamp(col.a+g.a*gl*glowAmount*0.01,0.0,1.0); }
 if(chromaAmount>0.05){ vec2 d=fx_dir(chromaAngle)*chromaAmount;
   col.r=mix(col.r,fx_straight(fx_src(uv+fx_uv(d))).r,0.7*mix(0.3,1.0,bc_sim));
   col.b=mix(col.b,fx_straight(fx_src(uv-fx_uv(d))).b,0.7*mix(0.3,1.0,bc_sim)); }
 // grade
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
 if(grainAmount>0.1){ float fr=floor(aurea.time.x*max(grainSpeed,0.001));
   float g=fx_hash(floor(fx_px(uv)/max(grainSize,0.5))+vec2(float(seedAmt),fr*17.0))-0.5;
   col.rgb+=g*grainAmount*0.01*bc_aw; }
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 float vg=smoothstep(vignetteRadius*0.01,vignetteRadius*0.01+max(vignetteSoftness*0.01,0.01),vd);
 col.rgb*=max(1.0-vg*vignetteAmount*0.01,0.0);
 float lum2=fx_luma(col.rgb);
 col.rgb=mix(col.rgb,col.rgb/(1.0+max(col.rgb-1.0,vec3(0.0))*highlightProtect*0.02),smoothstep(0.6,1.0,lum2));
 col.rgb+=shadowProtect*0.002*exp(-lum2*4.0)*bc_aw;
 col.rgb=(col.rgb-0.5)*(1.0+midContrast*0.01*exp(-(((lum2-0.5)*3.0)*((lum2-0.5)*3.0))))+0.5;
 col.rgb+=(orig.rgb*orig.a-blurS.rgb*blurS.a)*clarityAmt*0.004*bc_aw;
 col.rgb=mix(col.rgb,(col.rgb-0.08)*1.12,dehazeAmt*0.005);
 vec3 hsvS=fx_rgb2hsv(max(col.rgb,vec3(0.0)));
 float skinD=abs(mod(hsvS.x*360.0-28.0+180.0,360.0)-180.0);
 col.rgb=mix(col.rgb,orig.rgb,exp(-skinD*skinD/900.0)*skinToneProtect*0.004*bc_sim);
 col.rgb=clamp((col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
 col.rgb=mix(col.rgb,vec3(0.18,0.16,0.14)+col.rgb*0.8,filmFadeAmt*0.01*bc_aw);
 col.rgb+=vec3(1.0,0.35,0.2)*((clamp(lum2-0.55,0.0,1.0))*(clamp(lum2-0.55,0.0,1.0)))*halationAmt*0.01;
 col.rgb=mix(col.rgb,blurS.rgb,diffusionAmt*0.005*mix(0.3,1.0,bc_sim));
 col.rgb+=blurS.rgb*((clamp(lum2-0.5,0.0,1.0))*(clamp(lum2-0.5,0.0,1.0)))*bloomAmt*0.01; col.a=clamp(col.a+blurS.a*bloomAmt*0.005,0.0,1.0);
 col.rgb=vd_grade(col.rgb,uv,col.a);
 // bc pack signature: AM
 { float bc_l=fx_luma(max(col.rgb,vec3(0.0)));
   col.rgb*=vec3(1.010,1.000,0.990);
   col.rgb=mix(vec3(bc_l),col.rgb,1.050);
   col.rgb=(col.rgb-0.5)*1.040+0.5+0.002;
   float bc_sh=(1.0-clamp(bc_l,0.0,1.0)); bc_sh*=bc_sh;
   float bc_hi=clamp(bc_l,0.0,1.0); bc_hi*=bc_hi;
   col.rgb+=vec3(0.030,0.040,0.080)*bc_sh*0.060*bc_aw+vec3(0.060,0.050,0.030)*bc_hi*0.050; }
 col.a*=opacityAmt*0.01;
 vec3 blended=fx_blend(orig.rgb,col.rgb,masterBlendMode);
 col.rgb=mix(orig.rgb,mix(col.rgb,blended,step(0.5,masterBlendMode)),masterMix*0.01);
 col.a=mix(orig.a,col.a,masterMix*0.01);
 return fx_out(col);
}
vec4 aurea_main(vec2 uv){ return mm_finish(uv, o2_stage(uv, mm_core(vd_warp(uv)))); }
