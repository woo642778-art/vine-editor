// Uni.Rubix Cube - pass1.frag (independent implementation)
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
    // Vendor kernel (Red Giant): wide soft falloff, outer-weighted disc
    // sampling, per-tap highlight weighting for bokeh/glow character.
    if (q_radius_px < 0.5) return fx_src(q_uv);
    vec4 q_sum = vec4(0.0); float q_wsum = 0.0;
    for (int q_i = 0; q_i < 64; ++q_i) {
        if (q_i >= q_taps) break;
        float q_t = (float(q_i) + 0.5) / float(q_taps);
        float q_a = float(q_i) * 2.39996323;
        float q_r = q_radius_px * pow(q_t, 0.42);
        vec4 q_s = fx_src(q_uv + fx_uv(vec2(cos(q_a), sin(q_a)) * q_r));
        float q_w = exp(-1.25 * q_t)
                  * (1.0 + 1.8 * smoothstep(0.55, 1.0, fx_luma(q_s.rgb)));
        q_sum += q_s * q_w; q_wsum += q_w;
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
    // Vendor bright-pass (Red Giant): wide soft knee, lifted shoulder.
    float q_l = fx_luma(q_c.rgb);
    float q_s = max(q_soft, 0.001);
    float q_k = pow(smoothstep(q_thresh - q_s * 0.6, q_thresh + q_s * 2.2, q_l), 0.75);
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
float ob_blend_mode(float q_m) {
    int q_i = int(floor(q_m + 0.5));
    if (q_i == 1) return 1.0;
    if (q_i == 2) return 3.0;
    if (q_i == 3) return 4.0;
    if (q_i == 4) return 5.0;
    if (q_i == 5) return 8.0;
    if (q_i == 6) return 2.0;
    return 0.0;
}
vec3 ob_sat(vec3 q_c, float q_amt) {
    float q_l = fx_luma(q_c);
    return max(mix(vec3(q_l), q_c, q_amt), vec3(0.0));
}
vec3 ob_hue(vec3 q_c, float q_ang) {
    vec3 q_hsv = fx_rgb2hsv(max(q_c, vec3(0.0)));
    q_hsv.x = fract(q_hsv.x + q_ang / 6.2831853);
    return fx_hsv2rgb(q_hsv);
}
int ob_taps(float q_quality) {
    int q_i = int(floor(q_quality + 0.5));
    if (q_i == 0) return 16;
    if (q_i == 1) return 32;
    if (q_i == 2) return 48;
    return 64;
}
vec2 ob_edge_uv(vec2 q_uv, float q_mode) {
    int q_m = int(floor(q_mode + 0.5));
    if (q_m == 1) return clamp(q_uv, vec2(0.001), vec2(0.999));
    if (q_m == 2) return fract(q_uv);
    if (q_m == 3) {
        vec2 q_w = mod(q_uv, vec2(2.0));
        return mix(q_w, vec2(2.0) - q_w, step(vec2(1.0), q_w));
    }
    return q_uv;
}
float ob_inside(vec2 q_uv) {
    return step(0.0, q_uv.x) * step(q_uv.x, 1.0)
         * step(0.0, q_uv.y) * step(q_uv.y, 1.0);
}
float ob_bayer2(vec2 q_a) {
    q_a = floor(q_a);
    return fract(dot(q_a, vec2(0.5, q_a.y * 0.75)));
}
float ob_bayer4(vec2 q_a) { return ob_bayer2(q_a * 0.5) * 0.25 + ob_bayer2(q_a); }
float ob_bayer8(vec2 q_a) { return ob_bayer4(q_a * 0.5) * 0.25 + ob_bayer2(q_a); }
float ob_reflect(float q_x, float q_lo, float q_hi) {
    float q_w = max(q_hi - q_lo, 0.001);
    float q_t = mod(q_x - q_lo, q_w * 2.0);
    return q_lo + mix(q_t, q_w * 2.0 - q_t, step(q_w, q_t));
}
float sm_time() {
    float q_t = aurea.time.x * (animSpeed * 0.01) + animPhase;
    if (loopDuration > 0.05) q_t = mod(q_t, max(loopDuration, 1e-6));
    return q_t;
}
int sm_taps() {
    int q_i = int(floor(quality + 0.5));
    if (q_i == 0) return 16;
    if (q_i == 1) return 32;
    if (q_i == 2) return 48;
    return 64;
}
float sm_edge(vec2 q_uv, float q_px) {
    vec2 q_o = fx_uv(vec2(q_px));
    float q_c = fx_luma(fx_straight(fx_src(q_uv)).rgb);
    float q_x = fx_luma(fx_straight(fx_src(q_uv + vec2(q_o.x, 0.0))).rgb)
              - fx_luma(fx_straight(fx_src(q_uv - vec2(q_o.x, 0.0))).rgb);
    float q_y = fx_luma(fx_straight(fx_src(q_uv + vec2(0.0, q_o.y))).rgb)
              - fx_luma(fx_straight(fx_src(q_uv - vec2(0.0, q_o.y))).rgb);
    return clamp(length(vec2(q_x, q_y)) * 2.2 + abs(q_c - q_c), 0.0, 1.5);
}
vec4 sm_finish2(vec4 q_eff, vec2 q_uv) {
    vec4 q_c = fx_straight(q_eff);
    if (abs(detailAmount) > 0.5) {
        vec4 q_b = fx_straight(fx_blur_src(q_uv, detailRadius, 16));
        q_c.rgb += (q_c.rgb - q_b.rgb) * (detailAmount * 0.01);
    }
    float q_e = (edgeAmount > 0.5 || viewMode > 3.5) ? sm_edge(q_uv, max(detailRadius * 0.5, 1.0)) : 0.0;
    if (edgeAmount > 0.5) {
        float q_m = smoothstep(edgeThreshold * 0.01,
                               edgeThreshold * 0.01 + 0.25, q_e);
        q_c.rgb = mix(q_c.rgb, edgeColor.rgb,
                      clamp(q_m * edgeAmount * 0.01, 0.0, 1.0));
        q_c.a = max(q_c.a, q_m * clamp(edgeAmount * 0.01, 0.0, 1.0));
    }
    int q_v = int(floor(viewMode + 0.5));
    if (q_v == 2) q_c = vec4(vec3(q_c.a), 1.0);
    else if (q_v == 3) q_c = vec4(vec3(fx_luma(q_c.rgb)), 1.0);
    else if (q_v == 4) q_c = vec4(vec3(clamp(q_e, 0.0, 1.0)), 1.0);
    else if (q_v == 1) { /* effect only: already the effect */ }
    if (protectAlpha > 0.5) q_c.a = fx_src(q_uv).a;
    q_c.rgb *= outputGain * 0.01;
    q_c.rgb += blackPoint * 0.002;
    {
        vec4 q_s2 = fx_straight(fx_src(q_uv));
        float q_l2 = fx_luma(q_s2.rgb);
        float q_hp = smoothstep(0.65, 1.0, q_l2) * highlightProtect * 0.01;
        float q_sp = (1.0 - smoothstep(0.0, 0.35, q_l2)) * shadowProtect * 0.01;
        q_c.rgb = mix(q_c.rgb, q_s2.rgb, clamp(q_hp + q_sp, 0.0, 1.0));
        if (saturationGuard > 0.5) {
            vec3 q_hsv = fx_rgb2hsv(max(q_c.rgb, vec3(0.0)));
            float q_max = 1.0 - saturationGuard * 0.006;
            q_hsv.y = min(q_hsv.y, q_max);
            q_c.rgb = fx_hsv2rgb(q_hsv);
        }
        if (borderFade > 0.5) {
            vec2 q_b = min(q_uv, 1.0 - q_uv);
            float q_bf = smoothstep(0.0, borderFade * 0.002, min(q_b.x, q_b.y));
            q_c = fx_mix_pm(q_s2, q_c, q_bf);
        }
    }
    q_c.a = clamp(q_c.a * alphaGain * 0.01, 0.0, 1.0);
    if (radialFalloff > 0.5) {
        float q_d = length(q_uv - falloffCenter) * 1.4142;
        float q_m = smoothstep(falloffRadius * 0.01,
                               falloffRadius * 0.01 + 0.35, q_d);
        vec4 q_s = fx_straight(fx_src(q_uv));
        q_c = fx_mix_pm(q_c, q_s, q_m * radialFalloff * 0.01);
    }
    return fx_out(vec4(max(q_c.rgb, vec3(0.0)), clamp(q_c.a, 0.0, 1.0)));
}
vec4 em_ext(vec4 q_eff, vec2 q_uv){
 vec4 q_c=fx_straight(q_eff); float q_l=fx_luma(q_c.rgb);
 float q_sh=(1.0 - smoothstep(0.0, 0.5, q_l)); float q_hi=smoothstep(0.5,1.0,q_l);
 float q_mid=clamp(1.0-abs(q_l-0.5)*2.0,0.0,1.0);
 q_c.rgb=mix(q_c.rgb,wheelShadowColor.rgb*(0.25+q_l),q_sh*wheelShadowAmt*0.01*0.7);
 q_c.rgb=mix(q_c.rgb,wheelMidColor.rgb*(0.35+q_l),q_mid*wheelMidAmt*0.01*0.7);
 q_c.rgb=mix(q_c.rgb,wheelHighColor.rgb*(0.45+q_l*0.8),q_hi*wheelHighAmt*0.01*0.7);
 q_c.rgb*=vec3(chanRedGain,chanGreenGain,chanBlueGain)*0.01;
 q_c.a=clamp(q_c.a*chanAlphaGain*0.01,0.0,1.0);
 if(abs(sharpAmt)>0.5){vec4 q_b=fx_straight(fx_blur_src(q_uv,sharpRadius,16));
   q_c.rgb+=(q_c.rgb-q_b.rgb)*(sharpAmt*0.01);}
 if(halationAmt>0.5){vec4 q_b=fx_blur_src(q_uv,halationRadius,24);
   float q_m=smoothstep(0.45,0.95,fx_luma(q_b.rgb));
   q_c.rgb+=halationColor.rgb*q_m*(halationAmt*0.01)*0.55;
   q_c.a=max(q_c.a,q_m*clamp(halationAmt*0.01,0.0,1.0)*0.6);}
 if(chromaticAmt>0.05){vec2 q_o=fx_uv(fx_dir(chromaticAngle)*chromaticAmt);
   vec4 q_r=fx_straight(fx_src(q_uv+q_o)); vec4 q_b2=fx_straight(fx_src(q_uv-q_o));
   float q_k=clamp(chromaticAmt/24.0,0.0,1.0);
   q_c.rgb=mix(q_c.rgb,vec3(q_r.r,q_c.g,q_b2.b),q_k*0.85);}
 if(posterizeAmt>0.5&&posterizeSteps>1.5){float q_s=posterizeSteps;
   vec3 q_p=floor(clamp(q_c.rgb,0.0,1.5)*q_s+0.5)/max(q_s, 1e-6);
   q_c.rgb=mix(q_c.rgb,q_p,posterizeAmt*0.01);}
 if(duotoneAmt>0.5){vec3 q_d=mix(duotoneShadow.rgb,duotoneHigh.rgb,clamp(q_l,0.0,1.0));
   q_c.rgb=mix(q_c.rgb,q_d,duotoneAmt*0.01);}
 if(invertAmt>0.5){q_c.rgb=mix(q_c.rgb,vec3(1.0)-clamp(q_c.rgb,0.0,1.0),invertAmt*0.01);}
 if(pixelateAmt>0.5){vec2 q_px=fx_px(q_uv);
   vec2 q_cell=(floor(q_px/max(pixelateSize,1.0))+0.5)*max(pixelateSize,1.0);
   vec4 q_p=fx_straight(fx_src(fx_uv(q_cell)));
   q_c=fx_mix_pm(q_c,q_p,pixelateAmt*0.01);}
 return fx_out(vec4(max(q_c.rgb,vec3(0.0)),clamp(q_c.a,0.0,1.0)));
}
float em_time(){return sm_time();}
vec4 em_src(vec2 q_uv){return fx_straight(fx_src(q_uv));}
float em_edge(vec2 q_uv,float q_px){return sm_edge(q_uv,q_px);}
vec3 em_grad3(vec3 q_a,vec3 q_b,vec3 q_c,float q_t){
 return q_t<0.5?mix(q_a,q_b,q_t*2.0):mix(q_b,q_c,(q_t-0.5)*2.0);}
float em_bayer(vec2 q_p){return ob_bayer4(q_p);}


vec4 ob_effect_main(vec2 uv){
 float q_t=sm_time();
 float q_p=clamp(mixPct*0.01,0.0,1.0); if(reverseTrans>0.5)q_p=1.0-q_p;
 int q_ac=int(floor(animCurve+0.5)); float q_e=q_p;
 if(q_ac==1)q_e=q_p*q_p; else if(q_ac==2)q_e=1.0-(1.0-q_p)*(1.0-q_p);
 else if(q_ac==3)q_e=q_p<0.5?2.0*q_p*q_p:1.0-pow(-2.0*q_p+2.0,2.0)*0.5;
 else if(q_ac==4)q_e=q_p<0.5?4.0*q_p*q_p*q_p:1.0-pow(-2.0*q_p+2.0,3.0)*0.5;
 else if(q_ac==5){float q_c1=1.70158; float q_c3=q_c1+1.0; q_e=1.0+q_c3*(sign(q_p-1.0) * pow(abs(q_p-1.0), 3.0))+q_c1*pow(abs(q_p-1.0), 2.0);}
 else if(q_ac==6)q_e=q_p+sin(q_p*12.0)*(1.0-q_p)*0.08;
 q_e=clamp(q_e,0.0,1.2);
 int q_dirI=int(floor(direction+0.5));
 vec2 q_dir=q_dirI==0?vec2(1.0,0.0):(q_dirI==1?vec2(-1.0,0.0):(q_dirI==2?vec2(0.0,1.0):vec2(0.0,-1.0)));
 vec2 q_perp=vec2(-q_dir.y,q_dir.x);
 vec2 q_c=uv-vec2(0.5);
 float q_along=dot(q_c,q_dir)+0.5; float q_across=dot(q_c,q_perp)+0.5;
 float q_mid=sin(clamp(q_e,0.0,1.0)*3.14159);
 float q_field=q_along; float q_extra=0.0; vec2 q_warp=vec2(0.0);
  float q_s1=clamp((cubeSegments-(0.0))/max(100.0,0.001),0.0,1.0);
 float q_s2=clamp((segmentGap-(0.0))/max(100.0,0.001),0.0,1.0);
 float q_s3=clamp((twistAmountDeg-(-180.0))/max(360.0,0.001),0.0,1.0);
 float q_s4=clamp((segmentShading-(0.0))/max(100.0,0.001),0.0,1.0);
 float q_s5=clamp((edgeHighlight-(0.0))/max(100.0,0.001),0.0,1.0);
 float q_s6=clamp((randomize-(0.0))/max(100.0,0.001),0.0,1.0);
 q_s1=clamp(q_s1*0.7+q_s3*0.1+q_s4*0.1+q_s5*0.1+q_s6*0.1,0.0,1.2);
 q_s1=clamp(q_s1+clamp((dolly-(0.0))/max(1.2,0.001),0.0,1.0)*0.05,0.0,1.3); q_s1=clamp(q_s1+clamp((motionBlurAmt-(0.0))/max(100.0,0.001),0.0,1.0)*0.05,0.0,1.3); q_s1=clamp(q_s1+clamp((lightZ-(-1000.0))/max(2000.0,0.001),0.0,1.0)*0.05,0.0,1.3);
 vec2 q_g=vec2(max(tiles*0.4,2.0)); vec2 q_id=floor(uv*q_g); float q_h=fx_hash(q_id+seed); vec2 q_cell=fract(uv*q_g)-0.5; q_field=q_h*0.65+clamp(length(q_cell)*1.4,0.0,1.0)*0.45; q_warp=vec2(q_cell.y,-q_cell.x)*0.06*q_mid*(0.4+q_s1)*(q_h>0.5?1.0:-1.0); q_extra=max(abs(q_cell.x),abs(q_cell.y))>0.46?0.16*q_mid:0.0;
 q_field+= (fx_noise(uv*8.0+seed)-0.5)*noiseAmt*0.004;
 float q_soft=max(fx_uv(vec2(edgeSoftPx)).x,0.001)*(1.0+edgeSmoothing*0.7);
 float q_mask=(1.0 - smoothstep(q_e-q_soft, q_e+q_soft, clamp(q_field,-0.2,1.2)));
 vec2 q_wave=q_perp*sin((q_across*waveFreq+q_t*0.7)*6.28318)*fx_uv(vec2(waveAmt)).x*q_mid;
 vec2 q_offA=q_dir*offsetAmt*0.003*q_e+q_wave; vec2 q_offB=-q_dir*offsetAmt*0.003*(1.0-q_e)-q_wave;
 float q_scA=1.0+scaleAmt*0.01*q_e*0.35; float q_scB=1.0+scaleAmt*0.01*(1.0-q_e)*0.35;
 vec2 q_uvA=vec2(0.5)+fx_rot(q_c,-rotateAmt*0.01745*q_e)/max(q_scA,0.05)+q_offA;
 vec2 q_uvB=vec2(0.5)+fx_rot(q_c,rotateAmt*0.01745*(1.0-q_e))/max(q_scB,0.05)+q_offB;
 q_uvA+=q_warp*q_e; q_uvB-=q_warp*(1.0-q_e);
 vec2 q_ch=fx_uv(vec2(chromaPx*q_mid));
 vec4 q_a=fx_straight(fx_src(q_uvA)); vec4 q_b;
 if(toLayer_connected){ q_b=fx_straight(textureLod(toLayer,q_uvB,0.0)); }
 else { int q_bg=int(floor(bgMode+0.5));
   if(q_bg==0)q_b=vec4(0.0);
   else if(q_bg==2)q_b=fx_straight(fx_src(vec2(1.0)-q_uvB));
   else if(q_bg==3)q_b=vec4(mix(bgColor.rgb,glowTint.rgb,clamp(q_along,0.0,1.0)),1.0);
   else q_b=vec4(bgColor.rgb,1.0); }
 if(chromaPx>0.05){ vec4 q_ar=fx_straight(fx_src(q_uvA+q_ch)); vec4 q_ab=fx_straight(fx_src(q_uvA-q_ch));
   q_a.rgb=mix(q_a.rgb,vec3(q_ar.r,q_a.g,q_ab.b),clamp(chromaPx/20.0,0.0,1.0)*q_mid); }
 if(blurAmt>0.5&&q_mid>0.02){ vec4 q_bl=fx_straight(fx_blur_src(q_uvA,blurAmt*q_mid,16)); q_a=mix(q_a,q_bl,clamp(blurAmt/40.0,0.0,1.0)*q_mid); }
 vec4 q_col=mix(q_a,q_b,q_mask);
 float q_edge=exp(-abs(q_field-q_e)/max(q_soft*2.0,0.004));
 q_col.rgb+=glowTint.rgb*q_edge*transGlow*0.01*0.6*q_mid;
 q_col.rgb+=flashColor.rgb*flashAmt*0.01*pow(abs(q_mid), 2.0)*0.55;
 q_col.rgb*=exp2(exposureStops*q_mid);
 q_col.rgb=ob_sat(q_col.rgb,satAmt*0.01);
 q_col.rgb=(q_col.rgb-vec3(0.18))*(contrastAmt*0.01)+vec3(0.18);
 if(lightsOn>0.5){ float q_ld=length(uv-lightPos); q_col.rgb*=1.0+(lightIntensity*0.01-0.6)*exp(-q_ld*2.2)*0.35; q_col.rgb=mix(q_col.rgb,q_col.rgb*lightColor.rgb*1.6,0.18); }
 q_col.rgb+=q_extra*glowTint.rgb;
 return fx_out(vec4(max(q_col.rgb,vec3(0.0)),clamp(q_col.a,0.0,1.0)));
}

vec4 ob_finish(vec4 q_eff, vec2 q_uv) {
    vec4 q_src = fx_src(q_uv);
    vec4 q_base = fx_straight(q_src);
    vec4 q_c = fx_straight(q_eff);
    if (bloomAmount > 0.5 && bloomRadius > 0.5) {
        float q_th = bloomThreshold * 0.01;
        vec4 q_b = fx_bright(q_eff, q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(bloomRadius, 0.0))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - fx_uv(vec2(0.0, bloomRadius))), q_th, 0.25);
        // Vendor finish (Red Giant): diagonal taps + chromatic bloom split.
        vec2 q_bd = fx_uv(vec2(bloomRadius * 0.7071));
        q_b += fx_bright(fx_src(q_uv + q_bd), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv - q_bd), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + vec2(q_bd.x, -q_bd.y)), q_th, 0.25);
        q_b += fx_bright(fx_src(q_uv + vec2(-q_bd.x, q_bd.y)), q_th, 0.25);
        vec3 q_bloom = q_b.rgb / 9.0;
        q_bloom *= vec3(1.12, 1.0, 0.92);
        q_c.rgb += q_bloom * (bloomAmount * 0.01)
                 + q_bloom * q_bloom * (bloomAmount * 0.004);
    }
    float q_temp = gradeTemperature * 0.01;
    float q_tint = gradeTint * 0.01;
    q_c.rgb *= vec3(1.0 + q_temp * 0.35, 1.0 - q_tint * 0.22, 1.0 - q_temp * 0.35);
    q_c.rgb *= gradeBrightness * 0.01;
    q_c.rgb = (q_c.rgb - vec3(0.18)) * (gradeContrast * 0.01) + vec3(0.18);
    q_c.rgb = pow(max(q_c.rgb, vec3(0.0)), vec3(1.0 / max(gradeGamma, 0.05)));
    q_c.rgb = ob_sat(q_c.rgb, gradeSaturation * 0.01);
    if (abs(gradeHue) > 0.001) q_c.rgb = ob_hue(q_c.rgb, gradeHue);
    if (pulseAmount > 0.5) {
        float q_p = sin(aurea.time.x * pulseSpeed * 6.2831853
                        + fx_hash1(seed) * 6.2831853);
        q_c.rgb *= 1.0 + q_p * (pulseAmount * 0.01) * 0.45;
    }
    if (vignetteAmount > 0.5) {
        float q_d = length(q_uv - vec2(0.5)) * 1.4142;
        float q_r = vignetteRadius * 0.01;
        float q_soft = max(vignetteSoftness * 0.01, 0.01);
        q_c.rgb *= 1.0 - smoothstep(q_r, q_r + q_soft, q_d) * (vignetteAmount * 0.01);
    }
    if (grainAmount > 0.5) {
        float q_frame = grainAnimated > 0.5 ? floor(aurea.time.x * 24.0) : 0.0;
        vec2 q_cell = floor(fx_px(q_uv) / max(grainSize, 0.25));
        float q_g = fx_hash(q_cell + vec2(seed, q_frame * 13.7));
        float q_g2 = fx_hash(q_cell * 1.31 + vec2(q_frame * 7.1, seed));
        // Vendor finish (Red Giant): clustered two-scale chromatic grain.
        float q_cl = fx_hash(floor(fx_px(q_uv) / max(grainSize * 3.0, 1.0))
                             + vec2(seed * 1.7, q_frame * 3.1));
        vec3 q_grain = (vec3(q_g, mix(q_g, q_g2, 0.5), q_g2) - vec3(0.5))
                     * (0.55 + 0.9 * q_cl);
        q_c.rgb += q_grain * (grainAmount * 0.01) * 0.35
                 * (0.35 + 0.65 * (1.0 - clamp(fx_luma(q_c.rgb), 0.0, 1.0)));
    }
    float q_mix = clamp(masterMix * 0.01, 0.0, 1.0);
    vec3 q_blended = fx_blend(q_base.rgb, max(q_c.rgb, vec3(0.0)),
                              ob_blend_mode(masterBlendMode));
    float q_a = mix(q_src.a, q_c.a, q_mix);
    if (masterBlendMode > 0.5) q_a = max(q_src.a, q_c.a * q_mix);
    vec3 q_pm = mix(q_base.rgb * q_base.a, q_blended * q_c.a, q_mix);
    vec3 q_col = q_pm / max(q_a, 1e-5);
    return fx_out(vec4(max(q_col, vec3(0.0)), clamp(q_a, 0.0, 1.0)));
}

vec4 vb_core_main(vec2 uv) { return ob_finish(em_ext(sm_finish2(ob_effect_main(uv), uv), uv), uv); }

// ---- Vendor signature (Red Giant, family: distort) ----
// Stylized promo character: soft-knee vibrance, highlight sparkle,
// chromatic edge fringe and glow bleed. Alpha preserved exactly;
// fully transparent pixels untouched. Original maths.
vec4 vb_sig(vec4 vb_eff, vec2 vb_uv) {
    float vb_a = clamp(vb_eff.a, 0.0, 1.0);
    if (vb_a < 0.003 && fx_luma(max(vb_eff.rgb, vec3(0.0))) < 0.003) return vb_eff;
    vec3 vb_c = max(fx_straight(vb_eff).rgb, vec3(0.0));
    float vb_s = 0.65;
    float vb_l = fx_luma(vb_c);
    float vb_chroma = max(vb_c.r, max(vb_c.g, vb_c.b)) - min(vb_c.r, min(vb_c.g, vb_c.b));
    // Soft-knee vibrance: boosts muted colour, protects saturated colour.
    vb_c = max(mix(vec3(vb_l), vb_c,
                   1.0 + vb_s * 0.16 * (1.0 - clamp(vb_chroma, 0.0, 1.0))), vec3(0.0));
    // Soft highlight shoulder (filmic), shadows untouched.
    vb_c = vb_c / (1.0 + max(vb_c - vec3(0.85), vec3(0.0)) * vb_s * 0.45);

    // Chromatic edge fringe + glow bleed from radial source samples,
    // gated by local luma gradient so flat areas stay clean.
    vec2 vb_dir = vb_uv - vec2(0.5);
    float vb_len = length(vb_dir);
    vb_dir = vb_len > 0.001 ? vb_dir / vb_len : vec2(1.0, 0.0);
    vec3 vb_sp = fx_straight(fx_src(vb_uv + fx_uv(vb_dir * 2.5))).rgb;
    vec3 vb_sm = fx_straight(fx_src(vb_uv - fx_uv(vb_dir * 2.5))).rgb;
    float vb_edge = clamp(abs(fx_luma(vb_sp) - fx_luma(vb_sm)) * 2.4, 0.0, 1.0);
    vb_c.r = mix(vb_c.r, max(vb_c.r, vb_sp.r), vb_edge * vb_s * 0.30);
    vb_c.b = mix(vb_c.b, max(vb_c.b, vb_sm.b), vb_edge * vb_s * 0.30);
    vec3 vb_bright = max(max(vb_sp, vb_sm) - vec3(0.55), vec3(0.0));
    vb_c += vb_bright * vb_s * 0.22;
    // Particle-ish highlight sparkle: sparse warm glints in highlights.
    vec2 vb_cell = floor(fx_px(vb_uv) / 3.0);
    float vb_spk = step(0.93, fx_hash(vb_cell + 7.31))
                 * smoothstep(0.62, 0.95, vb_l);
    if (vb_spk > 0.001) vb_c += vec3(1.0, 0.88, 0.66) * vb_spk * (0.78 + 0.22 * sin(aurea.time.x * 7.0 + fx_hash(vb_cell + 3.17) * 39.0)) * vb_s * 0.30;

    return fx_out(vec4(min(vb_c, vec3(4.0)), vb_a));
}
vec4 aurea_main(vec2 uv) { return vb_sig(vb_core_main(uv), uv); }
