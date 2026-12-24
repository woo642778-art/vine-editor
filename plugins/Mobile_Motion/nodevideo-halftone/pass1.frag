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
   *(1.0-smoothstep(0.72,0.98,hsv.z)); }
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


vec4 nv_core(vec2 uv){
 vec4 orig=nv_sample(uv);
 float mode=float(5);
 vec3 col=orig.rgb;
 float fr=floor(nv_t()*speedAmt);
 if(mode<0.5){ // Noise (animated, coloured)
   vec2 cell=floor(fx_px(uv)/max(sizeAmt,0.5));
   vec3 n=vec3(fx_hash(cell+vec2(float(fxSeed),fr*13.0)),
               fx_hash(cell+vec2(31.0+float(fxSeed),fr*17.0)),
               fx_hash(cell+vec2(57.0+float(fxSeed),fr*19.0)))-0.5;
   float mono=fx_hash(cell+vec2(91.0,fr*23.0))-0.5;
   vec3 noiseCol=mix(n,vec3(mono),monoAmt*0.01);
   float lumMask=mix(1.0,1.0-abs(fx_luma(col)-0.5)*2.0,lumaMaskAmt*0.01);
   col+=noiseCol*intensity*0.01*lumMask*(0.4+colorAmt*0.01);
   col=mix(col,noiseColor.rgb*(0.5+mono),overlayAmt*0.004);
 } else if(mode<1.5){ // Grain (film)
   vec2 cell=floor(fx_px(uv)/max(sizeAmt,0.5));
   float g=fx_hash(cell+vec2(float(fxSeed),fr*29.0))-0.5;
   float g2=fx_noise(fx_px(uv)/max(sizeAmt*3.0,1.0)+fr*7.0)-0.5;
   float lum=fx_luma(col);
   float mask=mix(1.0,exp(-(((lum-0.45)*2.4)*((lum-0.45)*2.4))),lumaMaskAmt*0.01);
   col+=vec3(g*0.8+g2*0.45)*intensity*0.01*mask;
   col=mix(col,col*noiseColor.rgb*1.8,colorAmt*0.004);
   col=mix(col,vec3(lum),monoAmt*0.003);
   float scratch=pow(fx_hash(vec2(floor(fx_px(uv).x/2.0),fr)),24.0);
   col+=vec3(scratch)*scratchAmt*0.01;
   float dust=pow(fx_hash(floor(fx_px(uv)/9.0)+fr*3.0),18.0);
   col-=vec3(dust)*dustAmt*0.01;
 } else if(mode<2.5){ // Glitch
   float sliceId=floor(uv.y*sliceCount);
   float rnd=fx_hash(vec2(sliceId,fr*0.37+float(fxSeed)));
   float actv=step(1.0-glitchAmt*0.01,rnd);
   float off=(fx_hash(vec2(sliceId+9.0,fr))-0.5)*2.0*shiftAmt*actv;
   vec2 block=floor(uv*vec2(blockSize,blockSize*0.6));
   float blockRnd=fx_hash(block+fr*0.53);
   vec2 blockOff=vec2(step(0.86,blockRnd)-0.5,step(0.92,blockRnd)-0.5)*shiftAmt*0.8;
   vec2 suv=uv+fx_uv(vec2(off,0.0)+blockOff);
   suv=abs(fract(suv*0.5)*2.0-1.0);
   col=nv_sample(suv).rgb;
   vec2 d=fx_uv(vec2(rgbSplitAmt*(0.4+actv),0.0));
   col.r=nv_sample(suv+d).r; col.b=nv_sample(suv-d).b;
   float scan=0.5+0.5*sin(fx_px(uv).y*2.2);
   col*=1.0-scan*scanlineAmt*0.006;
   float hueJump=actv*(rnd-0.5)*hueJumpAmt;
   vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0)));
   hsv.x=fract(hsv.x+hueJump/360.0);
   col=fx_hsv2rgb(hsv);
   col=mix(col,noiseColor.rgb,actv*overlayAmt*0.004);
   float tear=(1.0-smoothstep(0.0,0.004,abs(fract(uv.y*sliceCount)-0.5)/sliceCount));
   col+=vec3(tear)*scratchAmt*0.004;
 } else if(mode<3.5){ // RGB Split
   vec2 dir=fx_dir(splitAngle);
   float wobble=1.0+sin(nv_t()*speedAmt*0.52)*animAmt*0.01;
   vec2 d=fx_uv(dir*rgbSplitAmt*wobble);
   vec2 d2=fx_uv(fx_rot(dir,1.5708)*rgbSplitAmt*0.35*verticalAmt*0.01);
   col.r=nv_sample(uv+d+d2).r;
   col.g=mix(orig.g,nv_blur(uv,sizeAmt,12).g,0.3);
   col.b=nv_sample(uv-d-d2).b;
   float edge=nv_edge(uv,4.0);
   col=mix(orig.rgb,col,mix(1.0,edge*1.6,edgeMaskAmt*0.01));
   col+=noiseColor.rgb*edge*overlayAmt*0.004;
 } else if(mode<4.5){ // Chromatic Aberration (radial)
   vec2 rel=(uv-center)*nv_aspect();
   float dist=length(rel);
   float amt=chromaticAmt*pow(max(dist,0.0),radialPower)*(1.0+sin(nv_t()*speedAmt*0.52)*animAmt*0.006);
   vec2 d=fx_uv(normalize(rel+vec2(0.001))*amt);
   col.r=nv_sample(uv+d).r;
   col.g=orig.g;
   col.b=nv_sample(uv-d).b;
   vec2 tang=fx_uv(vec2(-rel.y,rel.x)*amt*0.35*tangentialAmt*0.01);
   col.r=mix(col.r,nv_sample(uv+d+tang).r,0.5);
   col.b=mix(col.b,nv_sample(uv-d-tang).b,0.5);
   float edge=nv_edge(uv,4.0);
   col=mix(orig.rgb,col,mix(1.0,clamp(dist*1.8,0.0,1.0),edgeMaskAmt*0.01));
   col+=noiseColor.rgb*edge*overlayAmt*0.003;
 } else { // Halftone
   vec2 hp=fx_rot(fx_px(uv),dotAngle)/max(dotSize,2.0);
   vec2 cell=floor(hp); vec2 f=fract(hp)-0.5;
   vec2 cellUV=fx_rot((cell+0.5)*dotSize,-dotAngle);
   vec4 cellC=nv_sample(fx_uv(cellUV));
   float lum=fx_luma(cellC.rgb);
   float radius=sqrt(clamp(1.0-lum,0.0,1.0))*0.52*intensity*0.014;
   float dotMask=(1.0-smoothstep(radius-max(softness2*0.01,0.01),radius,length(f)));
   vec3 ink=mix(inkColor.rgb,cellC.rgb*0.85,colorAmt*0.01);
   col=mix(paperColor.rgb,ink,dotMask);
   // CMYK-ish second screen
   vec2 hp2=fx_rot(fx_px(uv),dotAngle+0.26)/max(dotSize*1.12,2.0);
   float dot2=(1.0-smoothstep(radius*0.8-0.06,radius*0.8,length(fract(hp2)-0.5)));
   col=mix(col,noiseColor.rgb,dot2*cmykAmt*0.006);
   col=mix(orig.rgb,col,overlayAmt*0.01);
   col=mix(col,vec3(fx_luma(col)),monoAmt*0.004);
 }
 float lum2=fx_luma(col);
 col=mix(vec3(lum2),col,1.0+saturationBoost*0.01);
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
// o2 overall2 stage: NodeVideo diagonal smooth shoulder; op=pack kernel=diag curve=shoulder temporal=static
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
 float o2_w=clamp(0.5,0.0,1.0);
 float o2_k=0.12;
 float o2_ck=0.14*o2_gate;
 o2_c+=o2_detail*o2_k;
 o2_c=mix(o2_c,o2_c/(1.0+max(o2_c-0.72,vec3(0.0))*0.85),o2_ck);
 // o2b: nodevideo-halftone name-specific operator
 { float o2_dot=sin(uv.x*aurea.region.z*0.55)*sin(uv.y*aurea.region.w*0.55); o2_c=mix(o2_c,vec3(step(o2_dot*0.5,o2_l-0.5)),0.16); }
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
 col.rgb+=blurS.rgb*((clamp(lum2-0.5,0.0,1.0))*(clamp(lum2-0.5,0.0,1.0)))*bloomAmt*0.01;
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
vec4 aurea_main(vec2 uv){ return nv_finish(uv, o2_stage(uv, nv_core(uv))); }
