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


// ---- premiere_b helpers (own maths) ----
vec4 pb_src(vec2 q_uv){ return fx_straight(fx_src(q_uv)); }
vec2 pb_mirror(vec2 q_uv){ return abs(fract(q_uv*0.5)*2.0-1.0); }
vec4 pb_wrap(vec2 q_uv){ return pb_src(vec2(fract(q_uv.x), pb_mirror(q_uv).y)); }
float pb_ease(float q_x,float q_m){
  q_x=clamp(q_x,0.0,1.0);
  if(q_m<0.5) return q_x;
  if(q_m<1.5) return q_x*q_x;
  if(q_m<2.5) return 1.0-(1.0-q_x)*(1.0-q_x);
  if(q_m<3.5) return q_x<0.5?2.0*q_x*q_x:1.0-pow(abs(-2.0*q_x+2.0), 2.0)*0.5;
  if(q_m<4.5){ float q_d=2.75; float q_y=q_x;
    if(q_y<1.0/q_d) return 7.5625*q_y*q_y;
    if(q_y<2.0/q_d){ q_y-=1.5/q_d; return 7.5625*q_y*q_y+0.75; }
    if(q_y<2.5/q_d){ q_y-=2.25/q_d; return 7.5625*q_y*q_y+0.9375; }
    q_y-=2.625/q_d; return 7.5625*q_y*q_y+0.984375; }
  if(q_x<=0.0||q_x>=1.0) return q_x;
  return pow(2.0,-10.0*q_x)*sin((q_x*10.0-0.75)*2.0943951)+1.0;
}
vec3 pb_grade(vec3 q_c,float q_con,float q_sat,float q_hue){
  // Lumetri-style: contrast about 0.5 with legal knee, vibrance-like saturation
  q_c=(q_c-0.5)*(1.0+q_con*0.01)+0.5;
  vec3 q_over=max(q_c-vec3(0.93),vec3(0.0));
  q_c=q_c-q_over+0.07*(1.0-exp(-q_over/0.07));
  float q_l=fx_luma(q_c);
  float q_chroma=max(max(q_c.r,q_c.g),q_c.b)-min(min(q_c.r,q_c.g),q_c.b);
  q_c=mix(vec3(q_l),q_c,1.0+q_sat*0.01*(1.0-clamp(q_chroma,0.0,0.8)));
  vec3 q_h=fx_rgb2hsv(max(q_c,vec3(0.0))); q_h.x=fract(q_h.x+q_hue/6.2831853);
  return fx_hsv2rgb(q_h);
}
float pb_edge(vec2 q_uv,float q_r){
  vec4 q_b=fx_straight(fx_blur_src(q_uv,max(q_r,1.0),16));
  return clamp(length(pb_src(q_uv).rgb-q_b.rgb)*3.0,0.0,1.0);
}
float pb_seg(vec2 q_p,vec2 q_a,vec2 q_b,float q_w){
  vec2 q_pa=q_p-q_a; vec2 q_ba=q_b-q_a;
  float q_h=clamp(dot(q_pa,q_ba)/max(dot(q_ba,q_ba),1e-5),0.0,1.0);
  return 1.0-smoothstep(q_w*0.45,q_w+0.0001,length(q_pa-q_ba*q_h));
}
float pb_digit(vec2 q_p,float q_d){
  // seven-segment style digit in unit cell, own construction
  float q_s=0.0; float q_w=0.10;
  bool q_a = !(q_d>0.5&&q_d<1.5)&&!(q_d>3.5&&q_d<4.5);
  bool q_b = !(q_d>4.5&&q_d<6.5);
  bool q_c = !(q_d>1.5&&q_d<2.5);
  bool q_dd= !(q_d>0.5&&q_d<1.5)&&!(q_d>3.5&&q_d<4.5)&&!(q_d>6.5&&q_d<7.5);
  bool q_e = (q_d<0.5)||(q_d>1.5&&q_d<2.5)||(q_d>5.5&&q_d<6.5)||(q_d>7.5);
  bool q_f = !(q_d>0.5&&q_d<3.5)&&!(q_d>6.5&&q_d<7.5);
  bool q_g = !(q_d<0.5)&&!(q_d>0.5&&q_d<1.5)&&!(q_d>6.5&&q_d<7.5);
  if(q_a) q_s=max(q_s,pb_seg(q_p,vec2(0.15,0.06),vec2(0.85,0.06),q_w));
  if(q_b) q_s=max(q_s,pb_seg(q_p,vec2(0.88,0.10),vec2(0.88,0.46),q_w));
  if(q_c) q_s=max(q_s,pb_seg(q_p,vec2(0.88,0.54),vec2(0.88,0.90),q_w));
  if(q_dd)q_s=max(q_s,pb_seg(q_p,vec2(0.15,0.94),vec2(0.85,0.94),q_w));
  if(q_e) q_s=max(q_s,pb_seg(q_p,vec2(0.12,0.54),vec2(0.12,0.90),q_w));
  if(q_f) q_s=max(q_s,pb_seg(q_p,vec2(0.12,0.10),vec2(0.12,0.46),q_w));
  if(q_g) q_s=max(q_s,pb_seg(q_p,vec2(0.15,0.50),vec2(0.85,0.50),q_w));
  return q_s;
}
float pb_timecode(vec2 q_uv,vec2 q_pos,float q_size,float q_frames,float q_fps,float q_mode){
  vec2 q_aspect=vec2(aurea.region.z/max(aurea.region.w,1.0),1.0);
  vec2 q_p=(q_uv-q_pos)*q_aspect/max(q_size*0.01,0.01);
  // layout: HH:MM:SS:FF as 11 cells
  float q_total=max(q_frames,0.0);
  float q_ff=mod(q_total,max(q_fps,1.0));
  float q_ss=mod(floor(q_total/max(q_fps,1.0)),60.0);
  float q_mm=mod(floor(q_total/(max(q_fps,1.0)*60.0)),60.0);
  float q_hh=mod(floor(q_total/(max(q_fps,1.0)*3600.0)),24.0);
  if(q_mode>0.5&&q_mode<1.5){ q_hh=floor(q_total/1000000.0); q_mm=mod(floor(q_total/10000.0),100.0);
    q_ss=mod(floor(q_total/100.0),100.0); q_ff=mod(q_total,100.0); }
  float q_vals[8];
  q_vals[0]=floor(q_hh/10.0); q_vals[1]=mod(q_hh,10.0);
  q_vals[2]=floor(q_mm/10.0); q_vals[3]=mod(q_mm,10.0);
  q_vals[4]=floor(q_ss/10.0); q_vals[5]=mod(q_ss,10.0);
  q_vals[6]=floor(q_ff/10.0); q_vals[7]=mod(q_ff,10.0);
  float q_cell=q_p.x*1.55+5.5;
  float q_idx=floor(q_cell);
  if(q_idx<0.0||q_idx>10.0||q_p.y<-0.62||q_p.y>0.62) return 0.0;
  vec2 q_lp=vec2(fract(q_cell),q_p.y+0.5);
  float q_colon = (q_idx>1.5&&q_idx<2.5)||(q_idx>4.5&&q_idx<5.5)||(q_idx>7.5&&q_idx<8.5)?1.0:0.0;
  if(q_colon>0.5){
    float q_d1=length(q_lp-vec2(0.5,0.32)); float q_d2=length(q_lp-vec2(0.5,0.68));
    return (1.0 - smoothstep(0.05, 0.11, min(q_d1,q_d2)));
  }
  float q_di=q_idx; if(q_idx>2.5)q_di-=1.0; if(q_idx>5.5)q_di-=1.0; if(q_idx>8.5)q_di-=1.0;
  float q_digit=0.0;
  for(int q_i=0;q_i<8;q_i++){ if(abs(q_di-float(q_i))<0.5) q_digit=q_vals[q_i]; }
  return pb_digit(vec2(q_lp.x*0.92+0.04,q_lp.y),q_digit);
}
float pb_textbars(vec2 q_uv,vec2 q_pos,float q_size,float q_seed,float q_lines){
  vec2 q_aspect=vec2(aurea.region.z/max(aurea.region.w,1.0),1.0);
  vec2 q_p=(q_uv-q_pos)*q_aspect/max(q_size*0.01,0.01);
  float q_line=floor(q_p.y*1.4+q_lines*0.5);
  if(q_line<0.0||q_line>=q_lines||abs(q_p.x)>3.4) return 0.0;
  float q_len=2.2+2.4*fx_hash(vec2(q_seed,q_line*7.0));
  if(abs(q_p.x)>q_len*0.5) return 0.0;
  vec2 q_cell=vec2((q_p.x+q_len*0.5)*2.6, fract(q_p.y*1.4+q_lines*0.5));
  float q_g=fx_hash(vec2(floor(q_cell.x)+q_seed*3.0,q_line*13.0));
  if(q_g<0.16) return 0.0; // word gaps
  vec2 q_lp=vec2(fract(q_cell.x),q_cell.y);
  float q_bar=step(0.14,q_lp.x)*step(q_lp.x,0.82)*step(0.18,q_lp.y)*step(q_lp.y,0.82);
  float q_cut=step(0.45,q_lp.y)*step(q_lp.y,0.58)*step(q_g,0.55);
  float q_stem=step(0.14,q_lp.x)*step(q_lp.x,0.34);
  return clamp(q_bar*(0.35+0.65*step(0.5,q_g))-q_cut+q_stem*step(0.55,q_g),0.0,1.0);
}
vec4 pb_finish(vec2 q_uv,vec4 q_col){
  vec4 q_orig=pb_src(q_uv);
  float q_pulse=1.0+pulseAmount*0.01*sin(aurea.time.x*pulseSpeed*6.2831853);
  q_col.rgb*=q_pulse;
  vec4 q_blurS=q_col;
  if(abs(detailAmount)+abs(sharpenAmount)+abs(edgeAmount)+abs(clarityAmt)+abs(diffusionAmt)+abs(bloomAmt)>0.1)
    q_blurS=fx_straight(fx_blur_src(q_uv,detailRadius,12));
  q_col.rgb+=(q_orig.rgb-q_blurS.rgb)*(detailAmount+sharpenAmount)*0.01;
  float q_edge=clamp(length(q_orig.rgb-q_blurS.rgb)*3.0,0.0,1.0);
  q_col.rgb=mix(q_col.rgb,edgeColor.rgb,q_edge*edgeAmount*0.01*q_col.a);
  if(softBlur>0.1){ vec4 q_b=fx_straight(fx_blur_src(q_uv,softBlur,16)); q_col=mix(q_col,q_b,0.65); }
  if(glowAmount>0.1){ vec4 q_g=fx_straight(fx_blur_src(q_uv,glowRadius,int(clamp(float(qualityTaps),4.0,32.0))));
    float q_gl=smoothstep(glowThreshold*0.01,1.0,fx_luma(q_g.rgb));
    q_col.rgb+=glowColor.rgb*q_g.rgb*q_gl*glowAmount*0.01;
    q_col.a=max(q_col.a,clamp(q_gl*glowAmount*0.01,0.0,1.0)); }
  if(chromaAmount>0.05||rgbSplitAmt>0.05){ vec2 q_d=fx_dir(chromaAngle)*(chromaAmount+rgbSplitAmt);
    q_col.r=mix(q_col.r,pb_src(q_uv+fx_uv(q_d)).r,0.7);
    q_col.b=mix(q_col.b,pb_src(q_uv-fx_uv(q_d)).b,0.7); }
  q_col.rgb*=gainAmt*0.01; q_col.rgb+=liftAmt*0.01;
  q_col.rgb=pow(max(q_col.rgb,vec3(0.0)),vec3(1.0/max(gammaAmt,0.05)));
  q_col.rgb+=brightness*0.01;
  q_col.rgb=(q_col.rgb-0.5)*(1.0+extContrast*0.01)+0.5;
  float q_lum=fx_luma(q_col.rgb);
  float q_sat=1.0+extSaturation*0.01+extVibrance*0.01*(1.0-abs(clamp(q_lum,0.0,1.0)-0.5)*2.0);
  q_col.rgb=mix(vec3(q_lum),q_col.rgb,q_sat);
  vec3 q_hsv=fx_rgb2hsv(max(q_col.rgb,vec3(0.0))); q_hsv.x=fract(q_hsv.x+hueShift/6.2831853);
  q_col.rgb=fx_hsv2rgb(q_hsv);
  q_col.rgb*=vec3(1.0+extTemperature*0.003,1.0+tintAmt*0.002,1.0-extTemperature*0.003);
  q_col.rgb=mix(q_col.rgb,vec3(q_lum),fadeAmt*0.005)+fadeAmt*0.002;
  q_col.rgb=mix(q_col.rgb,1.0-q_col.rgb,invertAmt*0.01);
  if(posterizeAmt>0.1){ float q_lv=max(float(posterizeLevels),2.0);
    q_col.rgb=mix(q_col.rgb,floor(clamp(q_col.rgb,0.0,1.0)*(q_lv-1.0)+0.5)/(q_lv-1.0),posterizeAmt*0.01); }
  if(grainAmount>0.1){ float q_fr=floor(aurea.time.x*max(grainSpeed,0.001));
    float q_g=fx_hash(floor(fx_px(q_uv)/max(grainSize,0.5))+vec2(float(seedAmt),q_fr*17.0))-0.5;
    q_col.rgb+=q_g*grainAmount*0.0075; } // fine mono dither
  float q_vd=length((q_uv-0.5)*vec2(1.4,1.0));
  float q_vg=smoothstep(vignetteRadius*0.01,vignetteRadius*0.01+max(vignetteSoftness*0.01,0.01),q_vd);
  q_col.rgb*=1.0-q_vg*vignetteAmount*0.01;
  float q_lum2=fx_luma(q_col.rgb);
  q_col.rgb=mix(q_col.rgb,q_col.rgb/(1.0+max(q_col.rgb-1.0,vec3(0.0))*highlightProtect*0.02),smoothstep(0.6,1.0,q_lum2));
  q_col.rgb+=shadowProtect*0.002*exp(-q_lum2*4.0);
  q_col.rgb=(q_col.rgb-0.5)*(1.0+midContrast*0.01*exp(-((q_lum2-0.5)*3.0)*((q_lum2-0.5)*3.0)))+0.5;
  q_col.rgb+=(q_orig.rgb-q_blurS.rgb)*clarityAmt*0.004;
  q_col.rgb=mix(q_col.rgb,(q_col.rgb-0.08)*1.12,dehazeAmt*0.005);
  vec3 q_hsvS=fx_rgb2hsv(max(q_col.rgb,vec3(0.0)));
  float q_skinD=abs(mod(q_hsvS.x*360.0-28.0+180.0,360.0)-180.0);
  q_col.rgb=mix(q_col.rgb,q_orig.rgb,exp(-q_skinD*q_skinD/900.0)*skinProtect*0.004);
  q_col.rgb=clamp((q_col.rgb-blackPointAmt*0.01)/max(whitePointAmt*0.01-blackPointAmt*0.01,0.05),0.0,4.0);
  q_col.rgb=mix(q_col.rgb,vec3(0.18,0.16,0.14)+q_col.rgb*0.8,filmFadeAmt*0.01);
  q_col.rgb+=vec3(1.0,0.35,0.2)*pow(clamp(q_lum2-0.55,0.0,1.0),2.0)*halationAmt*0.0035; // restrained near-neutral halation (Premiere)
  q_col.rgb=mix(q_col.rgb,q_blurS.rgb,diffusionAmt*0.005);
  q_col.rgb+=q_blurS.rgb*pow(clamp(q_lum2-0.5,0.0,1.0),2.0)*bloomAmt*0.01;
  float q_splitW=clamp(0.5+splitBalance*0.005,0.0,1.0);
  q_col.rgb=mix(q_col.rgb,q_col.rgb*shadowTintColor.rgb*1.7,pow(1.0-clamp(q_lum2,0.0,1.0),2.0)*shadowTintAmt*0.01*q_splitW*2.0);
  q_col.rgb=mix(q_col.rgb,q_col.rgb*highTintColor.rgb*1.4,pow(clamp(q_lum2,0.0,1.0),2.0)*highTintAmt*0.01*(1.0-q_splitW)*2.0);
  float q_bord=min(min(q_uv.x,1.0-q_uv.x)*aurea.region.z/max(aurea.region.w,1.0),min(q_uv.y,1.0-q_uv.y));
  float q_bm=(1.0 - smoothstep(extBorderWidth*0.005, extBorderWidth*0.01, q_bord))*borderAmt*0.01;
  q_col.rgb=mix(q_col.rgb,extBorderColor.rgb,q_bm); q_col.a=max(q_col.a,q_bm);
  if(scanlineAmt>0.1){ float q_sl=0.5+0.5*sin(q_uv.y*scanlineFreq*6.2831853);
    q_col.rgb*=1.0-scanlineAmt*0.006*q_sl; }
  q_col.a*=opacityAmt*0.01;
  vec3 q_blended=fx_blend(q_orig.rgb,q_col.rgb,masterBlendMode);
  q_col.rgb=mix(q_orig.rgb,mix(q_col.rgb,q_blended,step(0.5,masterBlendMode)),masterMix*0.01);
  q_col.a=mix(q_orig.a,q_col.a,masterMix*0.01);
  // Premiere broadcast finish: legal ceiling + clean edge AA before output.
  {
    vec3 vdOver=max(q_col.rgb-vec3(0.95),vec3(0.0));
    q_col.rgb=q_col.rgb-vdOver+0.05*(1.0-exp(-vdOver/0.05));
    q_col.rgb=max(q_col.rgb,vec3(0.0));
    float vdEdge=clamp(length(q_orig.rgb-q_blurS.rgb)*3.0,0.0,1.0);
    q_col.rgb=mix(q_col.rgb,mix(q_col.rgb,vec3(fx_luma(q_col.rgb)),0.4),vdEdge*0.18);
  }
  return fx_out(q_col);
}

#define PB_VAR 4

vec4 pb_core2(vec2 uv){
  vec4 q_orig=pb_src(uv);
  vec3 q_c=q_orig.rgb*pow(2.0,exposure);
  vec3 q_out=q_c; float q_lum=fx_luma(q_c);
  if(PB_VAR==0){ // Cineon Converter
    vec3 q_log=clamp(log2(max(q_c,vec3(0.001)))*0.18+0.55,0.0,1.2);
    vec3 q_lin=exp2((q_c-0.55)/0.18)*0.08;
    q_out=mode<0.5?q_lin:(mode<1.5?q_log:(mode<2.5?mix(q_c,q_log,0.6):1.0-q_log));
    q_out=pow(max(q_out,vec3(0.0)),vec3(1.0/max(gammaC,0.05)));
    q_out=q_out/(1.0+max(q_out-0.8,vec3(0.0))*highlightRoll*0.05);
    q_out+=shadowRoll*0.002*exp(-q_lum*4.0);
  } else if(PB_VAR==1){ // Color Profile Converter
    vec3 q_srgb=fx_srgb(q_c); vec3 q_lin=fx_lin(q_c);
    q_out=mode<0.5?q_lin:(mode<1.5?q_srgb:(mode<2.5?pow(max(q_c, 0.0), vec3(0.85)):pow(max(q_c, 0.0), vec3(1.18))));
    if(channelMode>0.5&&channelMode<1.5) q_out*=vec3(1.02,1.0,0.98);
    if(channelMode>1.5&&channelMode<2.5) q_out=vec3(q_out.r*0.92+q_out.g*0.08,q_out.g,q_out.b*1.06);
    if(channelMode>2.5) q_out=pb_grade(q_out,8.0,saturationC,hueC);
    q_out=pow(max(q_out,vec3(0.0)),vec3(1.0/max(gammaC,0.05)));
  } else if(PB_VAR==2){ // Grow Bounds (approx: expand sampling field)
    vec2 q_uv=center+(uv-center)/(1.0+radius*0.004*amt*0.01);
    vec4 q_s=pb_src(q_uv);
    float q_inside=step(0.0,q_uv.x)*step(q_uv.x,1.0)*step(0.0,q_uv.y)*step(q_uv.y,1.0);
    q_out=mix(col1.rgb*(0.3+q_lum),q_s.rgb,max(q_inside,q_s.a));
    vec4 q_col=vec4(mix(q_orig.rgb,q_out,clamp(amt*0.01,0.0,1.0)),max(q_orig.a,q_s.a));
    q_col.rgb=pb_grade(q_col.rgb,detail*0.2,saturationC,hueC);
    q_col.rgb=mix(q_orig.rgb,q_col.rgb,mixAmt*0.01);
    return q_col;
  } else if(PB_VAR==3){ // HDR Color Converter
    vec3 q_pq=pow(clamp(q_c*0.6,0.0,1.0),vec3(0.42));
    vec3 q_hlg=sqrt(clamp(q_c,0.0,1.5))*0.8;
    q_out=mode<0.5?q_pq:(mode<1.5?q_hlg:(mode<2.5?q_c/(((1.0+q_c*0.55)) + 1e-6):pow(max(q_c, 0.0), vec3(1.35))));
    q_out=q_out/(1.0+max(q_out-threshold*0.01,vec3(0.0))*highlightRoll*0.06);
    q_out+=shadowRoll*0.0015*exp(-q_lum*5.0);
  } else if(PB_VAR==4){ // SDR Conform
    vec3 q_tone=q_c/(1.0+max(q_c-0.55,vec3(0.0))*(1.0+highlightRoll*0.04));
    q_out=mix(q_c,q_tone,clamp(amt*0.01,0.0,1.0));
    q_out=pb_grade(q_out,detail*0.25,saturationC,hueC);
    q_out+=shadowRoll*0.001*exp(-q_lum*4.0);
  } else if(PB_VAR==5){ // Apply Color LUT (approx: split-tone LUT stand-in)
    vec3 q_lut=mix(col1.rgb*1.6,q_c,clamp(q_lum*1.6,0.0,1.0));
    q_lut=mix(q_lut,col2.rgb*(0.45+q_lum),pow(clamp(q_lum,0.0,1.0),2.5)*0.65);
    q_lut=pb_grade(q_lut,detail*0.35,saturationC,hueC);
    q_out=mix(q_c,q_lut,clamp(amt*0.01,0.0,1.0));
    if(mode>1.5) q_out=mix(q_out,1.0-q_out,(mode-1.5)*0.3);
  } else { // Automatic Color Management (approx)
    vec3 q_norm=clamp((q_c-blackPt*0.01)/max(whitePt*0.01-blackPt*0.01,0.05),0.0,1.4);
    q_out=pow(q_norm,vec3(1.0/max(gammaC,0.05)));
    q_out=q_out/(1.0+max(q_out-threshold*0.01,vec3(0.0))*highlightRoll*0.04);
    q_out=pb_grade(q_out,detail*0.2,saturationC,hueC);
    q_out=mix(q_out,q_out*col2.rgb*1.25,pow(clamp(q_lum,0.0,1.0),2.0)*0.25);
    q_out=mix(q_out,q_out*col1.rgb*1.7,pow(1.0-clamp(q_lum,0.0,1.0),2.0)*0.25);
  }
  // gray-world white balance estimate from a coarse grid (auto mode strength)
  vec3 q_mean=vec3(0.0);
  for(int q_i=0;q_i<9;q_i++){
    vec2 q_q=vec2(0.2+0.3*float(q_i%3),0.2+0.3*float(q_i/3));
    q_mean+=pb_src(q_q).rgb;
  }
  q_mean/=9.0;
  vec3 q_wb=clamp(vec3(fx_luma(q_mean))/max(q_mean,vec3(0.02)),vec3(0.7),vec3(1.45));
  if(PB_VAR==6) q_out*=mix(vec3(1.0),q_wb,clamp(mode<0.5?0.65:0.3,0.0,1.0)*amt*0.01);
  float q_vig=0.92+0.08*exp(-length(uv-center)*2.0);
  q_out=mix(q_c,q_out,q_vig);
  q_out=clamp((q_out-blackPt*0.004)/max(1.0-blackPt*0.004-(1.0-whitePt*0.01)*0.3,0.1),0.0,2.0);
  if(invertB>0.5) q_out=1.0-q_out;
  vec4 q_blur=fx_straight(fx_blur_src(uv,max(radius*0.12,0.5),12));
  q_out+=(q_orig.rgb-q_blur.rgb)*detail*0.0015;
  vec4 q_col=vec4(mix(q_orig.rgb,q_out,clamp(amt*0.01,0.0,1.0)),q_orig.a);
  q_col.rgb=mix(q_orig.rgb,q_col.rgb,mixAmt*0.01);
  return q_col;
}

vec4 d2_main(vec2 uv){
  vec2 q_asp=vec2(aurea.region.z/max(aurea.region.w,1.0),1.0);
  vec2 q_tuv=fx_rot((uv-0.5)*q_asp,extRotate)/(max(extScale,1.0)*0.01);
  q_tuv=q_tuv/q_asp+0.5-vec2(extOffsetX,extOffsetY)*0.01;
  return pb_finish(q_tuv, pb_core2(q_tuv));
}

// Batch D signature stage: color family, Premiere Lumetri legal-clean host character.
vec4 d2_sig(vec2 uv, vec4 d2prem){
 vec4 d2col=fx_straight(d2prem); float a=clamp(d2col.a,0.0,1.0);
 vec3 c=max(d2col.rgb,vec3(0.0)); float d2lum=fx_luma(c);
 float d2amt=0.20+0.80*(clamp((mixAmt-(0.0000))/(100.0000),0.0,1.0)); float d2amt2=0.25+0.75*(clamp((highlightRoll-(0.0000))/(100.0000),0.0,1.0)); float d2amt3=0.25+0.75*(clamp((shadowRoll-(0.0000))/(100.0000),0.0,1.0));
 vec3 d2pre=c; float d2piv=0.18; c=d2piv+(c-d2piv)*(1.0+0.090*(d2amt-0.55));
 float d2satF=1.0+0.125*(d2amt2-0.5)*(1.0-clamp(abs(d2lum-0.45)*1.6,0.0,1.0)); c=mix(vec3(d2lum),c,d2satF);
 c=mix(c,d2pre,exp(-pow((fx_rgb2hsv(max(c,vec3(0.0))).x*360.0-28.0)/26.0,2.0))*0.366*d2amt3); // d2skin-hue protection
 float d2chroma=max(max(c.r,c.g),c.b)-min(min(c.r,c.g),c.b);
 c=mix(c,vec3(fx_luma(c)),clamp((d2chroma-0.85)*0.6,0.0,0.35)); // Lumetri d2chroma limit
 vec3 d2over=max(c-vec3(0.94),vec3(0.0)); c=c-d2over+0.06*(1.0-exp(-d2over/0.06)); // broadcast-legal ceiling
 c=max(c,vec3(0.0))+min(c,vec3(0.0))*0.12; // legal black floor
 d2col.rgb=max(c,vec3(0.0)); d2col.a=a; return fx_out(d2col);
}
vec4 aurea_main(vec2 uv){ return d2_sig(uv, d2_main(uv)); }
