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
vec2 amb_mirror(vec2 uv){ return abs(fract(uv*0.5)*2.0-1.0); }

vec4 amb_fx(vec2 uv, vec2 raw){ vec4 orig=mm_sample(uv);
 float rotZ2=(rotZ+animateRotate*mm_t())*0.0174533;
 vec2 q=(uv-shapeCenter)*mm_aspect();
 q=fx_rot(q,-rotZ2)/(shapeSize*0.01);
 q.x/=max(cos(rotY*0.0174533),0.25);
 q.y/=max(cos(rotX*0.0174533),0.25);
 float sd; float facet=0.5;
 float ang=atan(q.y,q.x); float r=length(q);
 if(shapeMode<0.5){ sd=length(q/vec2(1.0,0.74))-0.44; facet=0.5+0.5*cos(ang-lightAngle*0.0174533); }
 else if(shapeMode<1.5){ sd=max(abs(q.x)*0.866+abs(q.y)*0.5,abs(q.y))-0.42;
   float sector=floor(mod(ang/2.094+0.5,3.0)); facet=0.35+0.3*sector/2.0; }
 else if(shapeMode<2.5){ sd=max(abs(q.x)*0.9+q.y*0.55,-q.y)-0.34;
   facet=q.x<0.0?0.75:0.4; if(q.y>0.18) facet=0.55; }
 else if(shapeMode<3.5){ sd=abs(r-0.33)-0.145;
   facet=0.5+0.5*sin(ang*1.0-lightAngle*0.0174533)*0.7; }
 else if(shapeMode<4.5){ float rr=0.36+0.15*cos(ang*5.0); sd=r-rr; facet=0.45+0.4*abs(sin(ang*5.0)); }
 else if(shapeMode<5.5){ vec2 hq=q*2.35; hq.y=-hq.y+0.12;
   float hv=(sign(hq.x*hq.x+hq.y*hq.y-0.85) * pow(abs(hq.x*hq.x+hq.y*hq.y-0.85), 3.0))-hq.x*hq.x*hq.y*hq.y*hq.y;
   sd=hv*0.16; facet=0.55+0.35*cos(ang-lightAngle*0.0174533); }
 else if(shapeMode<6.5){ sd=min(max(abs(q.x)-0.15,abs(q.y)-0.44),max(abs(q.x)-0.44,abs(q.y)-0.15));
   facet=(abs(q.x)<0.15&&abs(q.y)<0.15)?0.85:(abs(q.x)<abs(q.y)?0.6:0.4); }
 else if(shapeMode<7.5){ sd=abs(max(abs(q.x),abs(q.y))-0.35)-0.095;
   facet=max(abs(q.x),abs(q.y))>0.35?0.7:0.38; }
 else if(shapeMode<8.5){ sd=abs(q.x)+abs(q.y)-0.47;
   facet=0.3+0.55*abs(cos(ang*2.0)); }
 else if(shapeMode<9.5){ float tri=max(abs(q.x-0.07)*0.9+(q.y)*0.55,-q.y)-0.32;
   float side=max(abs(q.x+0.22)-0.09,abs(q.y-0.02)-0.30);
   sd=min(tri,side); facet=q.x<-0.13?0.38:(q.x<0.07?0.78:0.5); }
 else { float rr=0.38+0.14*cos(ang*5.0); sd=r-rr;
   float sector=floor(mod(ang/0.6283,10.0)); facet=0.25+0.65*mod(sector,2.0); }
 float depthShade=clamp(0.45+facet*0.75,0.0,1.35);
 float aa=max(bevelAmt*0.002,0.004);
 float inside=1.0-smoothstep(-aa,aa,sd);
 float bevel=exp(-((abs(sd/max(aa*3.0,0.01)))*(abs(sd/max(aa*3.0,0.01)))));
 vec2 texUv=fx_rot(q,rotZ2)*0.5+0.5+vec2(sin(rotY*0.0174533),sin(rotX*0.0174533))*depthAmt*0.002;
 vec4 tex=mm_sample(amb_mirror(texUv));
 vec3 shapeCol=mix(shapeColor.rgb,tex.rgb,textureMix*0.01);
 float la=lightAngle*0.0174533;
 float diff=0.55+0.45*cos(ang-la);
 shapeCol*=mix(1.0,depthShade*diff,lightAmt*0.01);
 shapeCol+=edgeColor2.rgb*bevel*edgeGlow2*0.012;
 float shadow=1.0-smoothstep(-aa,aa,sd+depthAmt*0.0012);
 vec3 bg=mix(orig.rgb,bgColor.rgb,bgMix*0.01);
 bg*=1.0-shadow*shadowAmt*0.006*(1.0-inside);
 vec3 c=mix(bg,shapeCol,inside);
 float edgeLine=exp(-((abs(sd/max(edgeWidth*0.002,0.004)))*(abs(sd/max(edgeWidth*0.002,0.004)))));
 c=mix(c,edgeColor2.rgb,edgeLine*0.55);
 c=mix(vec3(fx_luma(c)),c,1.0+satAfter*0.01);
 orig.rgb=c; orig.a=max(orig.a,inside);
 return orig; }


float amb_time(){ return loopAnim>0.5 ? fract(mm_t()*0.2)*5.0 : mm_t(); }
vec2 amb_uv(vec2 uv){
 float pulse=1.0+animAmt*0.01*sin(amb_time()*animSpeed*6.28318+phaseDeg*0.0174533);
 vec2 q=(uv-center)*mm_aspect();
 q=fx_rot(q,-rotationAmt)/(max(scaleAmt,1.0)*0.01*max(pulse,0.05));
 return q/mm_aspect()+center-fx_uv(vec2(offsetX,offsetY));
}
vec4 amb_post(vec2 uv, vec4 col){
 vec4 orig=mm_sample(uv);
 col.rgb=mix(col.rgb,col.rgb*tintColor.rgb*1.5,tintAmt2*0.01);
 if(invertResult>0.5) col.rgb=1.0-clamp(col.rgb,0.0,1.0);
 float d=length((uv-center)*mm_aspect());
 float m=1.0-smoothstep(maskRadius*0.01,maskRadius*0.01+max(maskSoft*0.01,0.01),d);
 col.a*=mix(1.0,m,1.0-step(149.0,maskRadius));
 if(featherEdge>0.5){ vec2 px=fx_px(uv); vec2 sz=aurea.region.zw;
   float b=min(min(px.x,sz.x-px.x),min(px.y,sz.y-px.y));
   col.a*=clamp(b/max(featherEdge, 1e-6),0.0,1.0); }
 if(edgeGlowAmt>0.5) col.rgb+=edgeGlowColor.rgb*mm_edge(uv,3.0+qualityAmt*0.05)*edgeGlowAmt*0.01;
 if(scanlineAmt>0.5) col.rgb*=1.0-scanlineAmt*0.008*(0.5+0.5*sin(fx_px(uv).y*3.14159));
 if(noiseAmt>0.5){ float n=fx_hash(floor(fx_px(uv))+vec2(float(seed2),floor(mm_t()*24.0)))-0.5;
   col.rgb+=n*noiseAmt*0.01; }
 col.a*=alphaMul*0.01;
 vec3 blended=fx_blend(orig.rgb,col.rgb,blendMode2);
 col.rgb=mix(col.rgb,blended,step(0.5,blendMode2));
 float k=clamp(amount*0.01,0.0,1.0)*mixOrig*0.01;
 col.rgb=mix(orig.rgb,col.rgb,k); col.a=mix(orig.a,col.a,k);
 return col;
}
vec4 amb_bg(vec2 uv){
 vec3 sky=mix(vec3(0.05,0.10,0.28),vec3(0.45,0.65,0.95),clamp(uv.y,0.0,1.0));
 float sun=exp(-((length((uv-vec2(0.72,0.28))*mm_aspect())*3.2)*(length((uv-vec2(0.72,0.28))*mm_aspect())*3.2)));
 sky+=vec3(1.0,0.75,0.4)*sun*1.4;
 float hills=smoothstep(0.68,0.72,uv.y+0.06*sin(uv.x*14.0));
 sky=mix(sky,vec3(0.08,0.22,0.14),hills);
 float grid=step(0.96,fract(uv.x*12.0))+step(0.96,fract(uv.y*12.0));
 sky+=vec3(0.10)*clamp(grid,0.0,1.0)*(1.0-hills);
 return vec4(sky,1.0);
}
float amb_seg(float digit, vec2 p){
 // seven-segment digit in unit box p (0..1, y down)
 float d=floor(digit+0.5);
 float a=step(0.5,1.0-abs(d-1.0))*0.0;
 float s0=step(0.5,min(min(abs(d-1.0),abs(d-4.0)),abs(d-11.0)));
 float s1=step(0.5,min(min(abs(d-5.0),abs(d-6.0)),abs(d-11.0)));
 float s2=step(0.5,min(abs(d-2.0),abs(d-11.0)));
 float s3=step(0.5,min(min(abs(d-1.0),abs(d-4.0)),min(abs(d-7.0),abs(d-11.0))));
 float s4=step(0.5,min(min(abs(d-1.0),abs(d-3.0)),min(abs(d-4.0),min(abs(d-5.0),min(abs(d-7.0),abs(d-9.0))))));
 float s5=step(0.5,min(min(abs(d-1.0),abs(d-2.0)),min(abs(d-3.0),abs(d-7.0))));
 float s6=step(0.5,min(min(abs(d-0.0),abs(d-1.0)),min(abs(d-7.0),abs(d-11.0))));
 float t=0.16;
 if(d>9.5&&d<10.5) return step(abs(p.y-0.5),t*0.5)*step(0.0,p.x)*step(p.x,1.0);
 float h1=step(p.y,t)*step(t*0.5,p.x)*step(p.x,1.0-t*0.5);
 float h2=step(abs(p.y-0.5),t*0.5)*step(t*0.5,p.x)*step(p.x,1.0-t*0.5);
 float h3=step(1.0-t,p.y)*step(t*0.5,p.x)*step(p.x,1.0-t*0.5);
 float v1=step(p.x,t)*step(t*0.5,p.y)*step(p.y,0.5);
 float v2=step(1.0-t,p.x)*step(t*0.5,p.y)*step(p.y,0.5);
 float v3=step(p.x,t)*step(0.5,p.y)*step(p.y,1.0-t*0.5);
 float v4=step(1.0-t,p.x)*step(0.5,p.y)*step(p.y,1.0-t*0.5);
 float on=max(max(h1*s0,h2*s6),max(h3*s3,max(v1*s5,max(v2*s1,max(v3*s4,v4*s2)))));
 return on*step(0.0,p.x)*step(p.x,1.0)*step(0.0,p.y)*step(p.y,1.0)+a*0.0;
}
vec4 mm_core(vec2 uv){ return amb_post(uv, amb_fx(amb_uv(uv), uv)); }


// vd vendor stage: AM punchy beat knee + hollow box cool edge tone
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
 c*=1.0-rad*0.10; c+=vec3(-0.008,0.014,0.030)*sh*aw;
 return max(c,vec3(0.0));
}
// o2 overall2 stage: AM impulse cross-laplacian + beat knee; op=shape kernel=radial curve=knee temporal=static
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
 vec4 o2_s1=fx_src(uv+fx_uv(o2_dir*o2_r));
 vec4 o2_s2=fx_src(uv+fx_uv(-o2_dir*o2_r));
 vec4 o2_s3=fx_src(uv+fx_uv(o2_tan*o2_r));
 vec4 o2_s4=fx_src(uv+fx_uv(-o2_tan*o2_r));
 vec4 o2_m=(o2_s1+o2_s2+o2_s3+o2_s4)*0.25;
 vec3 o2_detail=(o2_o.rgb-o2_m.rgb)*o2_gate;
 vec3 o2_grad=(o2_s1.rgb-o2_s2.rgb)*0.5*o2_gate;
 vec3 o2_grad2=(o2_s3.rgb-o2_s4.rgb)*0.5*o2_gate;
 vec3 o2_c=col.rgb;
 float o2_l=clamp(fx_luma(max(o2_c,vec3(0.0))),0.0,1.0);
 float o2_sh=(1.0-o2_l)*(1.0-o2_l); float o2_hi=o2_l*o2_l;
 float o2_mid=exp(-((o2_l-0.5)*3.0)*((o2_l-0.5)*3.0));
 float o2_w=clamp(0.5,0.0,1.0);
 float o2_k=0.20;
 float o2_ck=0.16*o2_gate;
 o2_c+=o2_grad*(0.14+0.10*o2_w); o2_c+=vec3(0.03,0.025,0.02)*o2_hi*0.4;
 o2_c=mix(o2_c,o2_c*o2_c*(3.0-2.0*clamp(o2_c,0.0,1.0)),o2_ck);
 // o2b: am-hollow-box name-specific operator
 o2_c+=o2_grad2*0.16; o2_c+=vec3(0.0,0.02,0.05)*clamp(length(o2_detail)*3.0,0.0,1.0)*0.3;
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
   col.rgb+=glowColor.rgb*g.rgb*gl*glowAmount*0.01*mix(0.4,1.0,bc_sim); }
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
vec4 aurea_main(vec2 uv){ return mm_finish(uv, o2_stage(uv, mm_core(uv))); }
