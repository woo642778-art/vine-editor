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
    vec4 q_sum = fx_src(q_uv) * 1.6; float q_wsum = 1.6;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * sqrt(max(q_t, 0.0));
        float q_w = exp(-3.4 * q_t); // Premiere: clean Gaussian AA, tight neutral falloff
        vec4 q_s = fx_src(q_uv + fx_uv(vec2(cos(q_a), sin(q_a)) * q_r));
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
    float q_k = smoothstep(q_thresh, q_thresh + max(q_soft * 0.45, 0.001), q_l); // Premiere: firm broadcast threshold knee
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


float pr_t(){ return aurea.time.x; }
vec4 pr_s(vec2 uv){ return fx_straight(fx_src(uv)); }
vec4 pr_blur(vec2 uv,float r){ return fx_straight(fx_blur_src(uv,r,16)); }
vec4 pr_blurT(vec2 uv,float r,int taps){ return fx_straight(fx_blur_src(uv,r,taps)); }
vec2 pr_asp(){ return vec2(aurea.region.z/max(aurea.region.w,1.0),1.0); }
vec2 pr_mirror(vec2 uv){ return abs(fract(uv*0.5)*2.0-1.0); }
vec2 pr_wrap(vec2 uv){ return fract(uv); }
float pr_chan(vec4 c,float md){
 if(md<0.5) return fx_luma(c.rgb);
 if(md<1.5) return c.r; if(md<2.5) return c.g; if(md<3.5) return c.b;
 if(md<4.5) return c.a;
 vec3 hsv=fx_rgb2hsv(max(c.rgb,vec3(0.0)));
 if(md<5.5) return fx_luma(c.rgb);
 if(md<6.5) return hsv.x; return hsv.y; }
vec3 pr_levels(vec3 c,vec3 inB,vec3 inW,vec3 gam,vec3 outB,vec3 outW){
 vec3 x=clamp((c-inB)/max(inW-inB,vec3(0.02)),0.0,4.0);
 x=pow(max(x,vec3(0.0)),1.0/max(gam,vec3(0.05)));
 vec3 y=outB+x*(outW-outB);
 vec3 over=max(y-1.0,vec3(0.0)); // broadcast-legal ceiling: soft-clip only above 1.0
 return y-over+0.07*(1.0-exp(-over/0.07)); }
vec3 pr_sat(vec3 c,float a2){ float l=fx_luma(c); return mix(vec3(l),c,a2); } // Rec.709 luma axis, neutral-clean
vec3 pr_hueshift(vec3 c,float deg){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0))); hsv.x=fract(hsv.x+deg/360.0);
 return fx_hsv2rgb(hsv); } // Lumetri-style HSV hue rotation
vec3 pr_hueband(vec3 c,float deg,float ctr,float wid){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float d=abs(mod(hsv.x*360.0-ctr+180.0,360.0)-180.0);
 float w=exp(-d*d/max(wid*wid*0.55,1.0))*clamp(hsv.y*2.0,0.0,1.0); // narrow HSL-secondary falloff
 hsv.x=fract(hsv.x+deg*w/360.0); return fx_hsv2rgb(hsv); }
float pr_huedist(float h1,float h2){ return abs(mod(h1-h2+180.0,360.0)-180.0); }
vec3 pr_curve(vec3 c,float sh,float mid,float hi,float amt){
 vec3 x=clamp(c,0.0,1.5);
 vec3 y=x+amt*(sh*exp(-x*5.0)*0.22+mid*exp(-((x-0.5)*3.2)*((x-0.5)*3.2))*0.18
              +hi*pow(clamp(x,0.0,1.0),vec3(4.0))*0.22); // tight Lumetri curve zones
 return mix(c,y,clamp(abs(amt),0.0,1.0)); }
vec4 pr_dirblur(vec2 uv,vec2 dirPx,float lenPx,int taps){
 vec4 sum=vec4(0.0); float wsum=0.0;
 for(int i=0;i<32;i++){ if(i>=taps) break;
  float t=(float(i)/max(float(taps-1),1.0)-0.5)*lenPx;
  float w=max(1.0-abs(t)/max(lenPx,1.0)*1.7,0.0); // trapezoid shutter AA, clean transition edges
  sum+=fx_src(uv+fx_uv(dirPx*t))*w; wsum+=w; }
 return fx_straight(sum/max(wsum,1e-5)); }
float pr_edge(vec2 uv,float r){
 vec4 c=pr_s(uv); vec4 b=pr_blur(uv,r);
 return clamp(length(c.rgb-b.rgb)*3.0+abs(c.a-b.a)*2.0,0.0,1.0); }
vec3 pr_temp(vec3 c,float tmp,float tnt){
 return c*vec3(1.0+tmp*0.004+tnt*0.001,1.0-tnt*0.0028,1.0-tmp*0.004+tnt*0.001); } // temp + green/magenta tint axes
float pr_noise(vec2 p){ return fx_noise(p); }
float pr_fbm(vec2 p){ return fx_fbm(p,4); }
vec3 pr_wheel(vec3 c,vec3 tintCol,float amt,float zone){
 float l=clamp(fx_luma(c),0.0,1.0);
 float w=zone<0.5?pow(1.0-l,3.0):(zone<1.5?exp(-((l-0.5)*3.4)*((l-0.5)*3.4)):pow(l,3.0)); // narrow wheel zones
 vec3 chroma=tintCol-vec3(fx_luma(tintCol));
 return c+chroma*amt*w*1.5+c*chroma*amt*w*0.7;
}
vec4 pr_over(vec4 top,vec4 bot){ return fx_composite(aurea_premultiply(top),aurea_premultiply(bot),0.0); }


vec3 sp_scurve(vec3 c,float amt,float pivot){
 vec3 x=clamp(c,0.0,1.5);
 vec3 y=x+amt*(x-pivot)*(1.0-abs(x-pivot)*1.6)*0.55;
 return mix(c,y,clamp(abs(amt),0.0,1.0)); }
vec3 sp_stock(vec3 c,float stock,float amt){
 vec3 r=c;
 if(stock<0.5){ r=c*vec3(1.06,1.0,0.9); r=sp_scurve(r,0.5,0.45); }
 else if(stock<1.5){ r=c*vec3(0.96,1.02,1.08); r=mix(r,vec3(fx_luma(r)),0.12); }
 else if(stock<2.5){ r=c*vec3(1.1,0.98,0.82); r=sp_scurve(r,0.7,0.5); }
 else if(stock<3.5){ r=mix(c,vec3(fx_luma(c))*vec3(1.05,1.0,0.92),0.55); }
 else if(stock<4.5){ r=c*vec3(0.92,1.04,1.02); r=sp_scurve(r,0.35,0.55); }
 else if(stock<5.5){ r=c*vec3(1.12,1.02,0.88); r=mix(r,vec3(fx_luma(r)),0.2); }
 else if(stock<6.5){ r=c*vec3(0.9,0.98,1.14); r=sp_scurve(r,0.6,0.4); }
 else { r=mix(c,vec3(fx_luma(c)),0.85)*vec3(1.03,1.0,0.96); }
 return mix(c,r,clamp(amt,0.0,1.0)); }
float sp_grain(vec2 uv,float sz,float spd,float sd){
 float fr=floor(pr_t()*max(spd,0.001));
 vec2 cell=floor(fx_px(uv)/max(sz,0.4));
 return fx_hash(cell+vec2(sd*3.7,fr*19.0))-0.5; }
vec3 sp_grain3(vec2 uv,float sz,float spd,float sd,float chroma){
 float fr=floor(pr_t()*max(spd,0.001));
 vec2 cell=floor(fx_px(uv)/max(sz,0.4));
 vec3 g=vec3(fx_hash(cell+sd),fx_hash(cell+sd+31.0),fx_hash(cell+sd+57.0))-0.5;
 return mix(vec3(g.g),g,clamp(chroma,0.0,1.0)); }
vec4 sp_denoise(vec2 uv,float rad,float strg,float det){
 vec4 src=pr_s(uv); vec4 blur=pr_blur(uv,rad);
 float edge=clamp(length(src.rgb-blur.rgb)*4.0,0.0,1.0);
 float w=strg*(1.0-edge*(0.35+0.65*det));
 vec4 mid=pr_blur(uv,rad*0.45);
 return mix(src,mix(mid,blur,0.55),clamp(w,0.0,1.0)); }
vec3 sp_sharpen(vec2 uv,vec4 col,float amt,float rad){
 vec4 blur=pr_blur(uv,rad);
 return col.rgb+(col.rgb-blur.rgb)*amt; }
float sp_skin(vec3 c){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float hd=pr_huedist(hsv.x*360.0,24.0);
 return exp(-hd*hd/700.0)*smoothstep(0.06,0.3,hsv.y)*(1.0-smoothstep(0.75,1.0,hsv.y))
        *smoothstep(0.04,0.25,hsv.z); }
float sp_keymask(vec3 c,vec3 keyCol,float tol,float soft){
 float d=length((c-keyCol)*vec3(0.7,1.3,0.7));
 return smoothstep(tol,tol+max(soft,0.01),d); }
vec3 sp_despill(vec3 c,vec3 keyCol,float amt){
 float spill=max(c.g-max(c.r,c.b),0.0)*step(0.5,keyCol.g);
 float spillB=max(c.b-max(c.r,c.g),0.0)*step(0.5,keyCol.b);
 vec3 r=c; r.g-=spill*amt; r.b-=spillB*amt;
 r.r+=spill*amt*0.35; return r; }
vec2 sp_grad(vec2 uv,float r){
 float l=fx_luma(pr_s(uv).rgb);
 float lx=fx_luma(pr_s(uv+fx_uv(vec2(r,0.0))).rgb)-fx_luma(pr_s(uv-fx_uv(vec2(r,0.0))).rgb);
 float ly=fx_luma(pr_s(uv+fx_uv(vec2(0.0,r))).rgb)-fx_luma(pr_s(uv-fx_uv(vec2(0.0,r))).rgb);
 return vec2(lx,ly)*(0.5+l); }
vec3 sp_glow(vec2 uv,vec3 c,float thresh,float rad,float amt,vec3 tint){
 vec4 g=pr_blur(uv,rad);
 float w=smoothstep(thresh,1.0,fx_luma(g.rgb));
 return c+g.rgb*tint*w*amt; }
vec3 sp_rays(vec2 uv,vec2 ctr,float thresh,float amt,vec3 tint,float decay){
 vec3 acc=vec3(0.0); vec2 d=(uv-ctr);
 for(int i=0;i<16;i++){ float t=float(i)/15.0;
   vec4 s=pr_s(uv-d*t*0.85);
   float w=smoothstep(thresh,1.0,fx_luma(s.rgb))*pow(max(1.0-t,0.0),decay);
   acc+=s.rgb*w; }
 return acc/16.0*tint*amt; }
vec3 sp_vign(vec3 c,vec2 uv,float amt,float radius,float soft,vec3 tint){
 float d=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 float w=smoothstep(radius,radius+max(soft,0.01),d);
 return mix(c,c*tint,w*amt); }
vec3 sp_split(vec3 c,vec3 sh,vec3 hi,float amt){
 float l=clamp(fx_luma(c),0.0,1.0);
 vec3 r=mix(c,c*sh*1.8,((1.0-l)*(1.0-l))*amt);
 return mix(r,r*hi*1.5,((l)*(l))*amt); }
float sp_flicker(float amt,float spd,float sd){
 float fr=floor(pr_t()*max(spd,0.001));
 return 1.0+(fx_hash(vec2(fr,sd))-0.5)*amt; }
vec3 sp_halftone(vec2 uv,vec3 c,float scl,float ang,float amt){
 vec2 p=fx_rot(fx_px(uv),ang)/max(scl,2.0);
 vec2 cell=fract(p)-0.5;
 float l=clamp(fx_luma(c),0.0,1.0);
 float dot1=(1.0-smoothstep(0.42,0.5,length(cell)+(l-0.5)*0.7));
 return mix(c,mix(vec3(0.05),c*1.25,dot1),amt); }
vec2 sp_kaleido(vec2 uv,float segments,float rot){
 vec2 p=(uv-0.5)*pr_asp(); float r=length(p);
 float a=atan(p.y,p.x)+rot;
 float seg=6.28318/max(segments,1.0);
 a=abs(mod(a,seg)-seg*0.5);
 return vec2(cos(a),sin(a))*r/pr_asp()+0.5; }
vec3 sp_temp(vec3 c,float temp,float tint){ return pr_temp(c,temp,tint); }
float sp_lumkey(vec3 c,float lo,float hi,float soft){
 float l=fx_luma(c);
 return smoothstep(lo-soft,lo+soft+0.0001,l)*(1.0-smoothstep(hi-soft,hi+soft+0.0001,l)); }


vec4 pr_grade(vec2 uv,vec4 col){
 // Premiere / Lumetri signature: pivot exposure, narrow wheel zones, vibrance
 // that protects saturated colours, broadcast-legal soft ceiling, clean grain.
 vec3 c=col.rgb;
 c=vec3(0.18)+(c-vec3(0.18))*pow(2.0,gExposure); c*=gGain*0.01;
 float lum0=clamp(fx_luma(c),0.0,1.0);
 c+=gLift*0.01*(1.0-lum0)*(1.0-lum0); // lift = shadows only
 c=pow(max(c,vec3(0.0)),vec3(1.0/max(gGamma,0.05)));
 c=(c-0.5)*(1.0+gContrast*0.01)+0.5;
 float lum=fx_luma(c);
 vec3 hsv0=fx_rgb2hsv(max(c,vec3(0.0)));
 float sd=pr_huedist(hsv0.x*360.0,28.0);
 float skinW=exp(-sd*sd/650.0)*gSkinProtect*0.01;
 float chroma=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
 float sat=1.0+gSaturation*0.01+gVibrance*0.01*(1.0-clamp(chroma*1.6,0.0,1.0));
 sat=mix(sat,1.0+(sat-1.0)*0.3,skinW);
 c=mix(vec3(lum),c,sat);
 c=pr_hueshift(c,degrees(gHue));
 c=pr_temp(c,gTemp,gTint);
 float l2=clamp(fx_luma(c),0.0,1.0);
 c=mix(c,c*gShadowTint.rgb*1.7,pow(1.0-l2,3.0)*gShadowAmt*0.01);
 c=mix(c,c*gHighTint.rgb*1.45,pow(l2,3.0)*gHighAmt*0.01);
 c=mix(c,vec3(0.16)+c*0.82,gFade*0.01); // neutral fade
 float knee=0.92-gHighlightRoll*0.0012;
 vec3 over=max(c-vec3(knee),vec3(0.0));
 c=c-over+(1.0-knee)*(1.0-exp(-over/max(1.0-knee,0.02))); // legal highlight knee
 c=max(c,vec3(0.0))+min(c,vec3(0.0))*0.15; // legal black floor
 if(abs(gClarity)+abs(gDehaze)>0.1){ vec4 blurC=pr_blur(uv,gClarityRadius);
   float edgeM=clamp(length(col.rgb-blurC.rgb)*4.0,0.0,1.0);
   c+=(col.rgb-blurC.rgb)*(gClarity*0.005*edgeM+gDehaze*0.003); }
 if(gGlow>0.5){ vec4 g=pr_blur(uv,gGlowRadius);
   float gl=smoothstep(0.55,1.0,fx_luma(g.rgb));
   c+=g.rgb*gl*gGlow*0.007; col.a=max(col.a,gl*gGlow*0.004); }
 if(gGrain>0.5){ float fr=floor(pr_t()*24.0);
   float g=fx_hash(floor(fx_px(uv)/1.25)+fr*13.0+float(gSeed))-0.5;
   c+=g*gGrain*0.0038; } // fine monochrome broadcast dither, uniform
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 c*=1.0-smoothstep(0.42,0.95,vd)*gVignette*0.01;
 col.rgb=c; return col;
}


vec4 pr_finish(vec2 uv,vec4 col){
 vec4 orig=pr_s(uv);
 float pulse=1.0+pulseAmount*0.01*sin(aurea.time.x*pulseSpeed*6.28318);
 col.rgb*=pulse;
 bool needBlur=(abs(detailAmount)+abs(sharpenAmount)+abs(clarityAmt)+abs(diffusionAmt)+abs(bloomAmt)+abs(edgeAmount))>0.1;
 vec4 blurS=needBlur?pr_blurT(uv,detailRadius,12):orig;
 col.rgb+=(orig.rgb-blurS.rgb)*(detailAmount+sharpenAmount)*0.01;
 float edge=clamp(length(orig.rgb-blurS.rgb)*3.0,0.0,1.0);
 col.rgb=mix(col.rgb,edgeColor.rgb,edge*edgeAmount*0.01*col.a);
 if(softBlur>0.1){ vec4 b=pr_blur(uv,softBlur); col=mix(col,b,0.65); }
 if(glowAmount>0.1){ vec4 g=pr_blurT(uv,extGlowRadius,int(clamp(float(qualityTaps),4.0,32.0)));
   float gl=smoothstep(max(glowThreshold*0.01,0.45),1.0,fx_luma(g.rgb));
   col.rgb+=glowColor.rgb*g.rgb*gl*glowAmount*0.01;
   col.a=max(col.a,clamp(gl*glowAmount*0.008,0.0,1.0)); }
 if(chromaAmount>0.05){ vec2 d=fx_dir(chromaAngle)*chromaAmount;
   col.r=mix(col.r,pr_s(uv+fx_uv(d)).r,0.7);
   col.b=mix(col.b,pr_s(uv-fx_uv(d)).b,0.7); }
 col.rgb*=gainAmt*0.01; col.rgb+=liftAmt*0.01;
 col.rgb=pow(max(col.rgb,vec3(0.0)),vec3(1.0/max(gammaAmt,0.05)));
 col.rgb+=brightness*0.01;
 col.rgb=(col.rgb-0.5)*(1.0+extContrast*0.01)+0.5;
 float lum=fx_luma(col.rgb);
 float sat=1.0+extSaturation*0.01+extVibrance*0.01*(1.0-clamp(max(max(col.rgb.r,col.rgb.g),col.rgb.b)-min(min(col.rgb.r,col.rgb.g),col.rgb.b),0.0,1.0));
 col.rgb=mix(vec3(lum),col.rgb,sat);
 col.rgb=pr_hueshift(col.rgb,degrees(hueShift));
 col.rgb=pr_temp(col.rgb,extTemperature,tintAmt);
 col.rgb=mix(col.rgb,vec3(lum),fadeAmt*0.005)+fadeAmt*0.002;
 col.rgb=mix(col.rgb,1.0-col.rgb,invertAmt*0.01);
 if(posterizeAmt>0.1){ float lv=max(float(posterizeLevels),2.0);
   col.rgb=mix(col.rgb,floor(clamp(col.rgb,0.0,1.0)*(lv-1.0)+0.5)/(lv-1.0),posterizeAmt*0.01); }
 float lum2=fx_luma(col.rgb);
 if(grainAmount>0.1){ float fr=floor(aurea.time.x*max(grainSpeed,0.001));
   float g=fx_hash(floor(fx_px(uv)/max(grainSize*0.8,0.5))+vec2(float(seedAmt),fr*17.0))-0.5;
   col.rgb+=g*grainAmount*0.0075; } // fine mono dither
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 float vg=smoothstep(vignetteRadius*0.01,vignetteRadius*0.01+max(vignetteSoftness*0.01,0.01),vd);
 col.rgb*=1.0-vg*vignetteAmount*0.01;
 vec3 over1=max(col.rgb-vec3(0.94-highlightProtect*0.001),vec3(0.0));
 col.rgb=col.rgb-over1+0.06*(1.0-exp(-over1/0.06)); // broadcast-legal highlight ceiling
 col.rgb+=shadowProtect*0.002*exp(-lum2*4.0);
 col.rgb=(col.rgb-0.5)*(1.0+midContrast*0.01*exp(-((lum2-0.5)*3.0)*((lum2-0.5)*3.0)))+0.5;
 col.rgb+=(orig.rgb-blurS.rgb)*clarityAmt*0.004*clamp(length(orig.rgb-blurS.rgb)*4.0,0.0,1.0);
 col.rgb=mix(col.rgb,(col.rgb-0.08)*1.12,dehazeAmt*0.005);
 col.rgb=mix(col.rgb,orig.rgb,exp(-(pr_huedist(fx_rgb2hsv(max(col.rgb,vec3(0.0))).x*360.0,28.0)*pr_huedist(fx_rgb2hsv(max(col.rgb,vec3(0.0))).x*360.0,28.0))/650.0)*skinToneProtect*0.004);
 col.rgb=clamp((col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
 col.rgb=mix(col.rgb,vec3(0.16)+col.rgb*0.82,filmFadeAmt*0.01);
 col.rgb+=vec3(1.0,0.55,0.38)*pow(clamp(lum2-0.62,0.0,1.0),2.0)*halationAmt*0.0035; // restrained, near-neutral
 col.rgb=mix(col.rgb,blurS.rgb,diffusionAmt*0.0035);
 col.rgb+=blurS.rgb*smoothstep(0.6,1.0,lum2)*bloomAmt*0.007;

 col.a*=opacityAmt*0.01;
 vec3 blended=fx_blend(orig.rgb,col.rgb,masterBlendMode);
 col.rgb=mix(orig.rgb,mix(col.rgb,blended,step(0.5,masterBlendMode)),masterMix*0.01);
 col.a=mix(orig.a,col.a,masterMix*0.01);
 return fx_out(col);
}

vec4 pr_core(vec2 uv){
vec4 src=pr_s(uv); vec4 col=src;
 float l=clamp(fx_luma(src.rgb),0.0,1.0);
 vec3 c=mix(src.rgb,src.rgb*shadowTint.rgb*1.9,((1.0-l)*(1.0-l))*shadowAmt*0.01);
 c=mix(c,c*midtoneTint.rgb*1.7,exp(-(((l-0.5)*3.0)*((l-0.5)*3.0)))*midtoneAmt*0.008);
 c=mix(c,c*highlightTint.rgb*1.5,((l)*(l))*highlightAmt*0.01);
 float lc=fx_luma(c);
 c=mix(vec3(lc),c,saturation*0.01);
 col.rgb=mix(src.rgb,c,amount*0.01*(1.0-mixAmt*0.01));
 return col;
}

// Batch C core deepening (color): second algorithmic stage driven by this
// effect's own core controls, between the core and the grade/finish stack.
vec4 bc_deepen(vec2 bc_uv, vec4 bc_col) {
 float bc_norm = clamp((amount - (0)) / 150, 0.0, 1.0);
 float bc_k = clamp(smoothstep(0.0, 0.12, bc_norm) * (0.35 + 0.75 * bc_norm), 0.0, 1.25);
 if(bc_k<0.002) return bc_col; // perf: idle deepening stage costs no blur
 vec4 bc_blur = pr_blur(bc_uv, 7.0);
 float bc_lum = fx_luma(bc_col.rgb);
 float bc_edge = clamp(length(bc_col.rgb - bc_blur.rgb) * 3.0 + abs(bc_col.a - bc_blur.a) * 2.0, 0.0, 1.0);
 vec3 bc_tint = normalize(shadowTint.rgb + vec3(0.35)) * 1.15;
 float bc_seed = 3.7;

 float bc_sh = (1.0 - clamp(bc_lum, 0.0, 1.0)); bc_sh *= bc_sh;
 float bc_hi = clamp(bc_lum, 0.0, 1.0); bc_hi *= bc_hi;
 bc_col.rgb = mix(bc_col.rgb, bc_col.rgb * vec3(0.92, 0.98, 1.10) + vec3(0.0, 0.01, 0.03), bc_sh * 0.55 * bc_k);
 bc_col.rgb = mix(bc_col.rgb, bc_col.rgb * bc_tint * 1.18, bc_hi * 0.45 * bc_k);
 float bc_sat = 1.0 + (0.38 * bc_k) * (1.0 - abs(clamp(bc_lum, 0.0, 1.0) - 0.5) * 2.0);
 bc_col.rgb = mix(vec3(fx_luma(bc_col.rgb)), bc_col.rgb, bc_sat);
 bc_col.rgb = bc_col.rgb / (1.0 + max(bc_col.rgb - 0.92, vec3(0.0)) * 1.4 * bc_k);
 // Premiere finishing: clean transition AA -- fringe desaturation + edge-only
 // blend toward the local average, alpha left intact (neutral-clean).
 {
  float vdEdge=clamp(bc_edge,0.0,1.0)*clamp(bc_k,0.0,1.0);
  vec3 vdClean=mix(bc_col.rgb,vec3(fx_luma(bc_col.rgb)),vdEdge*0.35);
  bc_col.rgb=mix(bc_col.rgb,mix(vdClean,bc_blur.rgb,0.45),vdEdge*0.30);
  vec3 vdOver=max(bc_col.rgb-vec3(1.0),vec3(0.0));
  bc_col.rgb=bc_col.rgb-vdOver+0.07*(1.0-exp(-vdOver/0.07)); // legal ceiling
 }
 return bc_col;
}
vec4 d2_main(vec2 uv){ return pr_finish(uv, bc_deepen(uv, pr_grade(uv, pr_core(uv)))); }

// Batch D signature stage: color family, Premiere Lumetri legal-clean host character.
vec4 d2_sig(vec2 uv, vec4 d2prem){
 vec4 d2col=fx_straight(d2prem); float a=clamp(d2col.a,0.0,1.0);
 vec3 c=max(d2col.rgb,vec3(0.0)); float d2lum=fx_luma(c);
 float d2amt=0.20+0.80*(clamp((mixAmt-(0.0000))/(100.0000),0.0,1.0)); float d2amt2=0.25+0.75*(clamp((amount-(0.0000))/(150.0000),0.0,1.0)); float d2amt3=0.25+0.75*(clamp((shadowAmt-(0.0000))/(100.0000),0.0,1.0));
 vec3 d2pre=c; float d2piv=0.18; c=d2piv+(c-d2piv)*(1.0+0.082*(d2amt-0.55));
 float d2satF=1.0+0.147*(d2amt2-0.5)*(1.0-clamp(abs(d2lum-0.45)*1.6,0.0,1.0)); c=mix(vec3(d2lum),c,d2satF);
 c=mix(c,d2pre,exp(-pow((fx_rgb2hsv(max(c,vec3(0.0))).x*360.0-28.0)/26.0,2.0))*0.300*d2amt3); // d2skin-hue protection
 float d2chroma=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
 c=mix(c,vec3(fx_luma(c)),clamp((d2chroma-0.85)*0.6,0.0,0.35)); // Lumetri d2chroma limit
 vec3 d2over=max(c-vec3(0.94),vec3(0.0)); c=c-d2over+0.06*(1.0-exp(-d2over/0.06)); // broadcast-legal ceiling
 c=max(c,vec3(0.0))+min(c,vec3(0.0))*0.12; // legal black floor
 d2col.rgb=max(c,vec3(0.0)); d2col.a=a; return fx_out(d2col);
}
vec4 aurea_main(vec2 uv){ return d2_sig(uv, d2_main(uv)); }
