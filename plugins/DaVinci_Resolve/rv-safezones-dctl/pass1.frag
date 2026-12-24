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
 vec3 lg=log2(1.0+x*6.0)/2.807355; // log-ish working space
 lg=pow(max(lg,vec3(0.0)),1.0/max(gam,vec3(0.05)));
 vec3 y=(exp2(lg*2.807355)-1.0)/6.0;
 return outB+y*(outW-outB); }
vec3 pr_sat(vec3 c,float a2){ float l=fx_luma(c);
 float dens=1.0+0.30*(1.0-smoothstep(0.0,0.5,l))-0.20*smoothstep(0.6,1.0,l); // saturation density: rich shadows, calm highlights
 return mix(vec3(l),c,1.0+(a2-1.0)*dens); }
vec3 pr_hueshift(vec3 c,float deg){
 float l=fx_luma(c); vec3 ch=c-vec3(l);
 float a=radians(deg); float ca=cos(a); float sa=sin(a);
 // opponent-space chroma rotation (Color page style), luma preserved
 vec3 rot=vec3(ch.r*ca-ch.g*sa*0.72, ch.g*ca+ch.r*sa*0.55-ch.b*sa*0.35, ch.b*ca+ch.g*sa*0.62);
 return vec3(l)+rot; }
vec3 pr_hueband(vec3 c,float deg,float ctr,float wid){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float d=abs(mod(hsv.x*360.0-ctr+180.0,360.0)-180.0);
 float w=(1.0-smoothstep(max(wid*0.45,1.0),max(wid*1.35,2.0),d)); // qualifier plateau + soft edge
 w*=smoothstep(0.04,0.30,hsv.y)*(1.0-smoothstep(0.85,1.0,hsv.y)*0.5);
 hsv.x=fract(hsv.x+deg*w/360.0); return fx_hsv2rgb(hsv); }
float pr_huedist(float h1,float h2){ return abs(mod(h1-h2+180.0,360.0)-180.0); }
vec3 pr_curve(vec3 c,float sh,float mid,float hi,float amt){
 vec3 x=clamp(c,0.0,1.5);
 vec3 y=x+amt*(sh*exp(-x*2.6)*0.30+mid*exp(-((x-0.42)*2.4)*((x-0.42)*2.4))*0.22
              +hi*pow(clamp(x,0.0,1.0),vec3(2.2))*0.30); // broad filmic toe/mid/shoulder zones
 y=y/(1.0+max(y-0.85,vec3(0.0))*0.35*clamp(abs(amt),0.0,1.0)); // shoulder rolloff
 return mix(c,y,clamp(abs(amt),0.0,1.0)); }
vec4 pr_dirblur(vec2 uv,vec2 dirPx,float lenPx,int taps){
 vec4 sum=vec4(0.0); float wsum=0.0;
 for(int i=0;i<32;i++){ if(i>=taps) break;
  float t=(float(i)/max(float(taps-1),1.0)-0.5)*lenPx;
  float w=exp(-abs(t)/max(lenPx,1.0)*2.6); // exponential shutter decay, filmic motion streak
  vec4 s=fx_src(uv+fx_uv(dirPx*t));
  w*=1.0+clamp(fx_luma(s.rgb),0.0,1.2)*0.4;
  sum+=s*w; wsum+=w; }
 return fx_straight(sum/max(wsum,1e-5)); }
float pr_edge(vec2 uv,float r){
 vec4 c=pr_s(uv); vec4 b=pr_blur(uv,r);
 return clamp(length(c.rgb-b.rgb)*3.0+abs(c.a-b.a)*2.0,0.0,1.0); }
vec3 pr_temp(vec3 c,float tmp,float tnt){
 // Bradford-ish chromatic adaptation: temp moves blue/yellow, tint green/magenta, shadows move less
 float l=clamp(fx_luma(c),0.0,1.0); float w=0.45+0.55*l;
 return c*vec3(1.0+(tmp*0.0045+tnt*0.0012)*w,1.0-tnt*0.0022*w,1.0+(-tmp*0.005+tnt*0.0016)*w); }
float pr_noise(vec2 p){ return fx_noise(p); }
float pr_fbm(vec2 p){ return fx_fbm(p,4); }
vec3 pr_wheel(vec3 c,vec3 tintCol,float amt,float zone){
 float l=clamp(fx_luma(c),0.0,1.0);
 float w=zone<0.5?pow(1.0-l,1.6):(zone<1.5?exp(-((l-0.45)*2.2)*((l-0.45)*2.2)):pow(l,1.7)); // broad lift/gamma/gain overlap
 vec3 chroma=tintCol-vec3(fx_luma(tintCol));
 return c+chroma*amt*w*1.7+c*chroma*amt*w*0.9;
}
vec4 pr_over(vec4 top,vec4 bot){ return fx_composite(aurea_premultiply(top),aurea_premultiply(bot),0.0); }


vec3 rv_curve(vec3 c,float con,float toe,float sh,float piv){
 vec3 x=(c-piv)*(1.0+con)+piv;
 x+=toe*0.22*exp(-max(x,vec3(0.0))*3.5);
 x=x/(1.0+max(x-0.72,vec3(0.0))*sh);
 return x; }
vec3 rv_split(vec3 c,vec3 shT,float shA,vec3 hiT,float hiA){
 float l=clamp(fx_luma(c),0.0,1.0);
 c=mix(c,c*shT*1.8,pow(1.0-l,2.0)*shA);
 c=mix(c,c*hiT*1.5,pow(l,2.0)*hiA);
 return c; }
vec3 rv_grain(vec2 uv,vec3 c,float amt,float sz,float sd,float spd,
              float shW,float hiW,float colAmt){
 float fr=floor(aurea.time.x*max(spd,0.0));
 vec2 cell=floor(fx_px(uv)/max(sz,0.5));
 float n=fx_hash(cell+vec2(sd,fr*17.0))-0.5;
 vec2 n2=fx_hash2(cell+vec2(sd*1.7,fr*29.0))-0.5;
 float l=clamp(fx_luma(c),0.0,1.0);
 float w=mix(shW,hiW,l)*(1.0-abs(l-0.5)*0.7);
 vec3 g=vec3(n)+vec3(n2.x,0.0,n2.y)*colAmt;
 return c+g*amt*w; }
vec3 rv_halo(vec2 uv,float rad,float thresh){
 vec4 b=pr_blurT(uv,rad,12);
 float k=smoothstep(thresh,1.0,fx_luma(b.rgb));
 return b.rgb*k; }
float rv_skinw(vec3 c){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float d=pr_huedist(hsv.x*360.0,28.0);
 return exp(-d*d/1100.0)*clamp(hsv.y*2.2,0.0,1.0)*clamp(hsv.z*1.6,0.0,1.0); }
float rv_huew(vec3 c,float center,float width){
 vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0)));
 float d=pr_huedist(hsv.x*360.0,center);
 return exp(-d*d/max(width*width,1.0))*clamp(hsv.y*2.0,0.0,1.0); }
float rv_keymask(vec3 c,vec3 key,float tol,float soft){
 float d=length(c-key);
 return 1.0-smoothstep(tol,tol+max(soft,0.001),d); }
vec3 rv_despill(vec3 c,vec3 key,float amt){
 float g=max(c.g-(c.r+c.b)*0.5,0.0);
 float b=max(c.b-(c.r+c.g)*0.5,0.0);
 vec3 spill=vec3(0.0,g*step(0.5,key.g),b*step(0.5,key.b));
 return c-spill*amt; }
vec3 rv_falsecolor(float l){
 vec3 c=mix(vec3(0.25,0.0,0.45),vec3(0.0,0.25,0.95),smoothstep(0.0,0.22,l));
 c=mix(c,vec3(0.0,0.8,0.35),smoothstep(0.22,0.42,l));
 c=mix(c,vec3(0.55,0.55,0.55),smoothstep(0.42,0.58,l));
 c=mix(c,vec3(0.98,0.8,0.15),smoothstep(0.58,0.78,l));
 c=mix(c,vec3(0.95,0.2,0.1),smoothstep(0.78,0.95,l));
 c=mix(c,vec3(1.0),smoothstep(0.95,1.0,l));
 return c; }
vec3 rv_density(vec3 c,vec3 dens,float master){
 return c*exp(-dens*master); }
vec3 rv_wheels(vec3 c,vec3 shT,float shA,vec3 midT,float midA,vec3 hiT,float hiA){
 float l=clamp(fx_luma(c),0.0,1.0);
 c=mix(c,c*shT*1.9+(shT-0.5)*0.10*shA,pow(1.0-l,2.0)*shA);
 c=mix(c,c*midT*1.7,exp(-((l-0.5)*3.0)*((l-0.5)*3.0))*midA);
 c=mix(c,c*hiT*1.5,pow(l,2.0)*hiA);
 return c; }


vec4 pr_grade(vec2 uv,vec4 col){
 // Resolve / Color page signature: log-ish working space, lift/gamma/gain
 // around a log pivot, saturation density, filmic toe/shoulder, halation
 // spectrum glow and clumped chroma grain. Identity at neutral defaults.
 vec3 c=max(col.rgb,vec3(0.0));
 vec3 lg=log2(1.0+c*6.0)/2.807355;
 lg+=gExposure*0.055; // exposure = log offset
 lg=vec3(0.42)+(lg-vec3(0.42))*gGain*0.01; // gain = slope about log pivot
 lg+=gLift*0.01*(1.0-clamp(lg,0.0,1.0)); // lift = shadow offset
 lg=pow(max(lg,vec3(0.0)),vec3(1.0/max(gGamma,0.05)));
 lg=lg+gContrast*0.01*(lg-vec3(0.42))*(1.0-abs(lg-vec3(0.42))*1.15); // filmic S in log space
 c=(exp2(lg*2.807355)-1.0)/6.0;
 float lum=fx_luma(c);
 vec3 hsv0=fx_rgb2hsv(max(c,vec3(0.0)));
 float sd=pr_huedist(hsv0.x*360.0,28.0);
 float skinW=exp(-sd*sd/1400.0)*smoothstep(0.05,0.3,hsv0.y)*gSkinProtect*0.01;
 float dens=1.0+0.35*(1.0-smoothstep(0.0,0.5,clamp(lum,0.0,1.0)))-0.25*smoothstep(0.6,1.0,clamp(lum,0.0,1.0));
 float sat=1.0+(gSaturation*0.01)*dens+gVibrance*0.01*(1.0-clamp(hsv0.y,0.0,1.0));
 sat=mix(sat,1.0+(sat-1.0)*0.4,skinW);
 c=mix(vec3(lum),c,sat);
 c=pr_hueshift(c,degrees(gHue));
 c=pr_temp(c,gTemp,gTint);
 float l2=clamp(fx_luma(c),0.0,1.0);
 c=mix(c,c*gShadowTint.rgb*1.8,pow(1.0-l2,1.7)*gShadowAmt*0.01);
 c=mix(c,c*gHighTint.rgb*1.5,pow(l2,1.8)*gHighAmt*0.01);
 c=mix(c,vec3(0.18,0.16,0.14)+c*0.8,gFade*0.01); // warm print fade
 c=c/(1.0+max(c-vec3(0.72),vec3(0.0))*gHighlightRoll*0.022); // filmic shoulder from 0.72
 vec3 toe=c*c*(3.0-2.0*clamp(c,0.0,1.0));
 c=mix(c,toe,gHighlightRoll*0.0012*(1.0-smoothstep(0.0,0.45,l2))); // gentle toe
 if(abs(gClarity)+abs(gDehaze)>0.1){ vec4 blurC=pr_blur(uv,gClarityRadius*1.25);
   float midM=exp(-((l2-0.45)*2.6)*((l2-0.45)*2.6));
   c+=(col.rgb-blurC.rgb)*(gClarity*0.005*midM+gDehaze*0.0035); }
 if(gGlow>0.5){ vec4 g=pr_blur(uv,gGlowRadius*1.4);
   float gl=smoothstep(0.35,1.0,fx_luma(g.rgb));
   c+=g.rgb*vec3(1.0,0.42,0.22)*gl*gGlow*0.008; col.a=max(col.a,gl*gGlow*0.006); } // halation spectrum
 if(gGrain>0.5){ float fr=floor(pr_t()*24.0);
   vec2 cell=floor(fx_px(uv)/2.3);
   vec3 g=vec3(fx_hash(cell+fr*13.0+float(gSeed)),
               fx_hash(cell+fr*17.0+float(gSeed)+31.0),
               fx_hash(cell+fr*23.0+float(gSeed)+57.0))-0.5;
   float fine=fx_hash(floor(fx_px(uv)/1.1)+fr*7.0+float(gSeed))-0.5;
   c+=(g*0.75+vec3(fine)*0.45)*gGrain*0.005*(0.35+0.85*(1.0-l2)); } // clumped chroma grain, shadow-weighted
 float vd=length((uv-0.5)*vec2(clamp(aurea.region.z/max(aurea.region.w,1.0),0.55,2.4),1.0));
 c*=1.0-pow(smoothstep(0.35,0.98,vd),1.6)*gVignette*0.01;
 col.rgb=max(c,vec3(0.0)); return col;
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
 if(glowAmount>0.1){ vec4 g=pr_blurT(uv,extGlowRadius*1.35,int(clamp(float(qualityTaps),4.0,32.0)));
   float gl=smoothstep(glowThreshold*0.006,1.0,fx_luma(g.rgb));
   col.rgb+=mix(glowColor.rgb,vec3(1.0,0.45,0.24),0.45)*g.rgb*gl*glowAmount*0.011;
   col.a=max(col.a,clamp(gl*glowAmount*0.010,0.0,1.0)); }
 if(chromaAmount>0.05){ vec2 d=fx_dir(chromaAngle)*chromaAmount;
   col.r=mix(col.r,pr_s(uv+fx_uv(d)).r,0.7);
   col.b=mix(col.b,pr_s(uv-fx_uv(d)).b,0.7); }
 col.rgb*=gainAmt*0.01; col.rgb+=liftAmt*0.01;
 col.rgb=pow(max(col.rgb,vec3(0.0)),vec3(1.0/max(gammaAmt,0.05)));
 col.rgb+=brightness*0.01;
 col.rgb=(col.rgb-0.5)*(1.0+extContrast*0.01)+0.5;
 float lum=fx_luma(col.rgb);
 float densF=1.0+0.32*(1.0-smoothstep(0.0,0.5,clamp(lum,0.0,1.0)))-0.22*smoothstep(0.6,1.0,clamp(lum,0.0,1.0)); float sat=1.0+extSaturation*0.01*densF+extVibrance*0.01*(1.0-abs(clamp(lum,0.0,1.0)-0.5)*2.0);
 col.rgb=mix(vec3(lum),col.rgb,sat);
 col.rgb=pr_hueshift(col.rgb,degrees(hueShift));
 col.rgb=pr_temp(col.rgb,extTemperature,tintAmt);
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
 col.rgb=mix(col.rgb,orig.rgb,exp(-(pr_huedist(fx_rgb2hsv(max(col.rgb,vec3(0.0))).x*360.0,28.0)*pr_huedist(fx_rgb2hsv(max(col.rgb,vec3(0.0))).x*360.0,28.0))/1400.0)*smoothstep(0.05,0.3,fx_rgb2hsv(max(col.rgb,vec3(0.0))).y)*skinToneProtect*0.005);
 col.rgb=clamp((col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
 col.rgb=mix(col.rgb,vec3(0.18,0.16,0.14)+col.rgb*0.8,filmFadeAmt*0.01);
 if(halationAmt>0.1||bloomAmt>0.1||diffusionAmt>0.1){
   vec4 wide=pr_blur(uv,max(extGlowRadius*1.5,20.0));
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

vec4 rv_core(vec2 uv){
vec4 src=pr_s(uv); vec4 col=src;
 vec2 px=fx_px(uv); vec2 res=aurea.region.zw;
 float lw=max(lineWidth,0.5);
 float guide=0.0;
 vec2 aMargin=res*(1.0-actionSafe*0.01)*0.5;
 vec2 tMargin=res*(1.0-titleSafe*0.01)*0.5;
 guide=max(guide,step(abs(px.x-aMargin.x),lw)+step(abs(px.x-(res.x-aMargin.x)),lw));
 guide=max(guide,step(abs(px.y-aMargin.y),lw)+step(abs(px.y-(res.y-aMargin.y)),lw));
 guide=max(guide,step(abs(px.x-tMargin.x),lw)+step(abs(px.x-(res.x-tMargin.x)),lw));
 guide=max(guide,step(abs(px.y-tMargin.y),lw)+step(abs(px.y-(res.y-tMargin.y)),lw));
 if(showCenter>0.5){
   guide=max(guide,step(abs(px.x-res.x*0.5),lw)*step(abs(px.y-res.y*0.5),res.y*0.08));
   guide=max(guide,step(abs(px.y-res.y*0.5),lw)*step(abs(px.x-res.x*0.5),res.x*0.08)); }
 if(showThirds>0.5){
   guide=max(guide,step(abs(uv.x-0.333),lw/res.x)+step(abs(uv.x-0.667),lw/res.x));
   guide=max(guide,step(abs(uv.y-0.333),lw/res.y)+step(abs(uv.y-0.667),lw/res.y)); }
 float aspect=aspectMode<0.5?0.0:(aspectMode<1.5?2.39:(aspectMode<2.5?2.35:
   (aspectMode<3.5?1.85:(aspectMode<4.5?1.333:(aspectMode<5.5?0.5625:1.0)))));
 float outside=0.0;
 if(aspect>0.01){
   float frameAspect=res.x/max(res.y,1.0);
   if(aspect>frameAspect){
     float h=frameAspect/max(aspect, 1e-6);
     outside=step(uv.y,(1.0-h)*0.5)+step((1.0+h)*0.5,uv.y);
     guide=max(guide,step(abs(uv.y-(1.0-h)*0.5),lw/res.y));
     guide=max(guide,step(abs(uv.y-(1.0+h)*0.5),lw/res.y));
   } else {
     float w=aspect/frameAspect;
     outside=step(uv.x,(1.0-w)*0.5)+step((1.0+w)*0.5,uv.x);
     guide=max(guide,step(abs(uv.x-(1.0-w)*0.5),lw/res.x));
     guide=max(guide,step(abs(uv.x-(1.0+w)*0.5),lw/res.x)); } }
 vec3 c=src.rgb*(1.0-clamp(outside,0.0,1.0)*dimOutside*0.01);
 c=mix(c,guideColor.rgb,clamp(guide,0.0,1.0)*guideOpacity*0.01);
 col.rgb=mix(src.rgb,c,1.0-blendAmt*0.01);
 col.a=max(src.a,clamp(guide,0.0,1.0)*guideOpacity*0.01);
 return col;
}

// Batch C core deepening (scope): second algorithmic stage driven by this
// effect's own core controls, between the core and the grade/finish stack.
vec4 bc_deepen(vec2 bc_uv, vec4 bc_col) {
 float bc_norm = clamp((guideOpacity - (0)) / 100, 0.0, 1.0);
 float bc_k = clamp(smoothstep(0.0, 0.12, bc_norm) * (0.35 + 0.75 * bc_norm) + aspectMode * 0.06, 0.0, 1.25);
 if(bc_k<0.002) return bc_col; // perf: idle deepening stage costs no blur
 vec4 bc_blur = pr_blur(bc_uv, 7.0);
 float bc_lum = fx_luma(bc_col.rgb);
 float bc_edge = clamp(length(bc_col.rgb - bc_blur.rgb) * 3.0 + abs(bc_col.a - bc_blur.a) * 2.0, 0.0, 1.0);
 vec3 bc_tint = normalize(guideColor.rgb + vec3(0.35)) * 1.15;
 float bc_seed = 3.7;

 float bc_band = min(min(abs(bc_lum - 0.18), abs(bc_lum - 0.5)), min(abs(bc_lum - 0.75), abs(bc_lum - 0.95)));
 float bc_line = 1.0 - smoothstep(0.0, 0.012, bc_band);
 vec3 bc_heat = mix(vec3(0.05, 0.1, 0.9), vec3(0.1, 0.9, 0.3), clamp(bc_lum * 1.6, 0.0, 1.0));
 bc_heat = mix(bc_heat, vec3(1.0, 0.25, 0.05), smoothstep(0.72, 0.98, bc_lum));
 bc_col.rgb = mix(bc_col.rgb, bc_heat, 0.28 * bc_k);
 bc_col.rgb = mix(bc_col.rgb, vec3(1.0), bc_line * 0.65 * bc_k);
 // Resolve finishing: qualifier/matte refinement -- soft alpha cleanup,
 // despill toward luma at the matte edge, faint warm halation from highlights.
 {
  float vdK=clamp(bc_k,0.0,1.0);
  float vdEdge=clamp(bc_edge,0.0,1.0);
  bc_col.a=mix(bc_col.a,smoothstep(0.015,0.985,bc_col.a),0.55*vdK); // clean semi-transparent haze, keep AA
  float vdSpill=clamp(max(max(bc_col.r,bc_col.g),bc_col.b)-fx_luma(bc_col.rgb),0.0,1.0);
  bc_col.rgb=mix(bc_col.rgb,vec3(fx_luma(bc_col.rgb)),vdSpill*vdEdge*0.38*vdK);
  float vdHl=smoothstep(0.5,1.0,fx_luma(bc_blur.rgb));
  bc_col.rgb+=bc_blur.rgb*vec3(1.0,0.36,0.18)*vdHl*0.05*vdK;
  bc_col.rgb=bc_col.rgb/(1.0+max(bc_col.rgb-vec3(0.82),vec3(0.0))*0.18*vdK); // filmic shoulder
 }
 return bc_col;
}
vec4 d2_main(vec2 uv){ return pr_finish(uv, bc_deepen(uv, pr_grade(uv, rv_core(uv)))); }

// Batch D signature stage: enhance family, Resolve Color filmic/qualifier host character.
vec4 d2_sig(vec2 uv, vec4 d2prem){
 vec4 d2col=fx_straight(d2prem); float a=clamp(d2col.a,0.0,1.0);
 vec3 c=max(d2col.rgb,vec3(0.0)); float d2lum=fx_luma(c);
 float d2amt=0.20+0.80*(clamp((guideOpacity-(0.0000))/(100.0000),0.0,1.0)); float d2amt2=0.25+0.75*(clamp((actionSafe-(50.0000))/(50.0000),0.0,1.0)); float d2amt3=0.25+0.75*(clamp((titleSafe-(40.0000))/(60.0000),0.0,1.0));
 c=c+(c-vec3(d2lum))*0.098*d2amt; c*=1.0+0.045*(d2amt2-0.5);
 vec3 d2preH=c; c=c/(1.0+max(c-vec3(0.72),vec3(0.0))*0.55); // filmic shoulder
 float d2l2=clamp(fx_luma(c),0.0,1.0); c+=vec3(0.014,0.007,-0.009)*(1.0-d2l2)*(1.0-d2l2); // warm shadow split
 c+=vec3(-0.006,0.002,0.010)*d2l2*d2l2; // cool highlight split
 float d2skinH=exp(-pow((fx_rgb2hsv(max(c,vec3(0.0))).x*360.0-28.0)/26.0,2.0)); c=mix(c,d2preH,d2skinH*0.25); // qualifier d2skin protection
 d2col.rgb=max(c,vec3(0.0)); d2col.a=a; return fx_out(d2col);
}
vec4 aurea_main(vec2 uv){ return d2_sig(uv, d2_main(uv)); }
