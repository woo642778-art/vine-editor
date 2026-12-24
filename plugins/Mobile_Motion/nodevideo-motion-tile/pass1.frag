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


vec2 nv_pinWarp(vec2 uv){
 vec2 off=vec2(0.0);
 vec2 pins[4]; vec2 offs[4];
 pins[0]=pin1Pos; pins[1]=pin2Pos; pins[2]=pin3Pos; pins[3]=pin4Pos;
 offs[0]=vec2(pin1X,pin1Y); offs[1]=vec2(pin2X,pin2Y);
 offs[2]=vec2(pin3X,pin3Y); offs[3]=vec2(pin4X,pin4Y);
 float anim=sin(nv_t()*animSpeed*6.28318+phaseAmt*0.0174533);
 for(int i=0;i<4;i++){
   vec2 rel=(uv-pins[i])*nv_aspect();
   float w=exp(-dot(rel,rel)*pinStiffness*0.09);
   off+=offs[i]*w*(1.0+anim*animAmt*0.01*float(i+1)*0.35); }
 return off*pinStrength*0.01;
}
vec4 nv_core(vec2 uv){
 vec4 orig=nv_sample(uv);
 float mode=float(5);
 vec2 rel=(uv-center)*nv_aspect();
 float dist=length(rel);
 float ang=atan(rel.y,rel.x);
 vec2 suv=uv;
 float t=nv_t()*animSpeed;
 if(mode<0.5){ // Displacement Map (procedural + luminance)
   vec2 n=vec2(fx_fbm(uv*displacementScale+vec2(t*0.14,0.0),5),
               fx_fbm(uv*displacementScale+31.0-vec2(0.0,t*0.11),5))-0.5;
   float lumD=fx_luma(nv_blur(uv,6.0,12).rgb)-0.5;
   vec2 d=(n*2.0+vec2(lumD)*lumaDisplace*0.02)*displacementAmt;
   d=fx_rot(d,angleAmt);
   suv=uv+fx_uv(d*amount*0.01);
 } else if(mode<1.5){ // Mirror
   vec2 q=uv;
   if(mirrorMode<0.5) q.x=q.x<0.5?q.x:1.0-q.x;
   else if(mirrorMode<1.5) q.x=q.x>0.5?q.x:1.0-q.x;
   else if(mirrorMode<2.5) q.y=q.y<0.5?q.y:1.0-q.y;
   else if(mirrorMode<3.5) q.y=q.y>0.5?q.y:1.0-q.y;
   else if(mirrorMode<4.5) q=vec2(q.x<0.5?q.x:1.0-q.x,q.y<0.5?q.y:1.0-q.y);
   else { float seg=max(segments,2.0);
     float a=mod(ang,6.28318/seg);
     if(mod(floor(ang/(6.28318/seg)),2.0)>0.5) a=6.28318/seg-a;
     q=center+vec2(cos(a),sin(a))*dist/nv_aspect(); }
   suv=mix(uv,q,clamp(amount*0.01,0.0,1.0));
   suv+=fx_uv(vec2(sin(t*6.28318+phaseAmt*0.0174533)*animAmt*0.4,0.0));
 } else if(mode<2.5){ // Lens Distortion
   float k=distortionAmt*0.01;
   float r2=dist*dist;
   vec2 q=rel*(1.0+k*r2+pinchAmt*0.004*r2*r2);
   q=fx_rot(q,swirlAmt*0.01*exp(-dist*2.2));
   suv=q/nv_aspect()+center;
   suv=mix(uv,suv,clamp(amount*0.01,0.0,1.0));
 } else if(mode<3.5){ // Polar Coordinates
   vec2 polar=vec2(fract(ang/6.28318+0.5+phaseAmt/360.0),dist*1.35);
   vec2 rect=vec2(0.5)+vec2(cos((uv.x-0.5)*6.28318),sin((uv.x-0.5)*6.28318))*uv.y*0.72/nv_aspect();
   vec2 target=polarMode<0.5?polar:rect;
   suv=mix(uv,target,clamp(amount*0.01,0.0,1.0));
   suv+=fx_uv(vec2(t*animAmt*0.6,0.0));
 } else if(mode<4.5){ // Mosaic
   vec2 cells=vec2(gridX,gridY);
   vec2 cellUV=(floor(uv*cells)+0.5)/cells;
   suv=mix(uv,cellUV,clamp(amount*0.01,0.0,1.0));
 } else if(mode<5.5){ // Motion Tile
   vec2 tile=vec2(tileX,tileY)*0.01;
   vec2 q=(uv-center)/max(tile,vec2(0.05))+0.5;
   q+=vec2(t*phaseAmt*0.002,0.0);
   if(tileMode<0.5) q=fract(q);
   else if(tileMode<1.5) q=abs(fract(q*0.5)*2.0-1.0);
   else q=clamp(q,0.0,1.0);
   suv=mix(uv,q,clamp(amount*0.01,0.0,1.0));
 } else if(mode<6.5){ // Fisheye
   float r=max(radiusAmt*0.01,0.05);
   float f=dist/r;
   float mapped=atan(f*distortionAmt*0.05)/max(atan(distortionAmt*0.05),0.05);
   vec2 q=rel*mix(1.0,mapped/max(f,0.001),(1.0-smoothstep(0.7,1.3,f)));
   q=fx_rot(q,swirlAmt*0.004*exp(-dist*1.8));
   suv=mix(uv,q/nv_aspect()+center,clamp(amount*0.01,0.0,1.0));
 } else if(mode<7.5){ // Kaleidoscope
   float seg=max(segments,2.0);
   float a=mod(ang+phaseAmt*0.0174533+t*0.6,6.28318/seg);
   a=abs(a-3.14159/seg);
   float rr=dist*(1.0+pinchAmt*0.002*sin(dist*22.0-t*6.28318));
   vec2 q=vec2(cos(a),sin(a))*rr;
   suv=mix(uv,q/nv_aspect()+center,clamp(amount*0.01,0.0,1.0));
 } else if(mode<8.5){ // Puppet Warp (RBF pins, auto-animated)
   suv=uv-fx_uv(nv_pinWarp(uv)*amount*0.01);
 } else { // Mesh Warp (grid + pins)
   vec2 g=uv*vec2(gridX,gridY)*0.22;
   vec2 warp=vec2(sin(g.y*3.14159+t*6.28318),cos(g.x*3.14159-t*5.0));
   warp*=vec2(warpX,warpY)*0.14;
   warp+=nv_pinWarp(uv)*0.55;
   suv=uv+fx_uv(warp*amount*0.01);
 }
 // shared transform / edge handling
 suv=center+(suv-center)/max(scaleAmt*0.01,0.05);
 suv=center+fx_rot((suv-center)*nv_aspect(),rotationAmt*0.0174533)/nv_aspect();
 if(mirrorEdges>0.5) suv=abs(fract(suv*0.5)*2.0-1.0);
 vec4 col4=nv_sample(suv);
 vec3 col=col4.rgb;
 if(mode>3.5&&mode<4.5){ // mosaic cell styling
   vec2 cells=vec2(gridX,gridY);
   vec2 f=fract(uv*cells);
   float border=smoothstep(0.92,1.0,max(f.x,f.y));
   col=mix(col,borderColor.rgb,border*borderAmt*0.01);
   float lv=max(colorLevels,2.0);
   col=mix(col,floor(clamp(col,0.0,1.0)*(lv-1.0)+0.5)/(lv-1.0),quantizeAmt*0.01);
   col=mix(col,nv_blur(suv,4.0,10).rgb,cellBlur*0.006);
 }
 if(blurAmt>0.5) col=mix(col,nv_blur(suv,blurAmt,14).rgb,0.55);
 if(rgbSplit>0.1){ vec2 d=fx_uv(normalize(rel+vec2(0.001))*rgbSplit*(0.3+dist));
   col.r=mix(col.r,nv_sample(suv+d).r,0.65);
   col.b=mix(col.b,nv_sample(suv-d).b,0.65); }
 float lum=fx_luma(col);
 col=mix(vec3(lum),col,1.0+saturationBoost*0.01);
 col=(col-0.5)*(1.0+contrastBoost*0.01)+0.5;
 float seam=nv_edge(uv,3.0);
 col+=borderColor.rgb*seam*seamGlow*0.004;
 return nv_tail(uv,orig,vec4(col,col4.a));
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
// vd motion stage: smooth precision drift (peak exponent 1.6)
vec2 vd_warp(vec2 uv){
 float t=aurea.time.x;
 float vd_env=1.0;
 float vd_str=clamp(amount*0.01,0.0,1.2);
 vec2 vd_off=vec2(sin(t*1.9),sin(t*1.37+1.2))*1.4;
 float vd_rad=0.003*sin(t*1.1);
 
 return uv+(uv-vec2(0.5))*vd_rad*vd_env*vd_str+fx_uv(vd_off*vd_env*vd_str);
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
vec4 aurea_main(vec2 uv){ return nv_finish(uv, o2_stage(uv, nv_core(vd_warp(uv)))); }
