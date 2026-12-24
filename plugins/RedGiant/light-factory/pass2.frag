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

// ---- P0 flare engine helpers (own maths) ----
float fl_hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float fl_vnoise(vec2 p){
  vec2 i=floor(p); vec2 f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(fl_hash(i),fl_hash(i+vec2(1.0,0.0)),u.x),
             mix(fl_hash(i+vec2(0.0,1.0)),fl_hash(i+vec2(1.0,1.0)),u.x),u.y);
}
float fl_fbm(vec2 p){
  float s=0.0; float a=0.55;
  for(int i=0;i<4;i++){ s+=a*fl_vnoise(p); p=p*2.17+vec2(13.7,7.9); a*=0.5; }
  return s;
}
float fl_noise1(float t,float fl_seed){
  float i=floor(t); float f=fract(t); float u=f*f*(3.0-2.0*f);
  return mix(fl_hash(vec2(i,fl_seed)),fl_hash(vec2(i+1.0,fl_seed)),u);
}
vec3 fl_spectral(float t){
  return 0.55+0.45*cos(6.2831853*(t*vec3(1.0,1.0,1.0)+vec3(0.00,0.33,0.67)));
}
vec3 fl_sat(vec3 c,float f){ float l=fx_luma(c); return max(mix(vec3(l),c,f),vec3(0.0)); }
vec3 fl_hue(vec3 c,float sh){
  vec3 hsv=fx_rgb2hsv(max(c,vec3(0.0))); hsv.x=fract(hsv.x+sh);
  hsv.z=max(hsv.z,0.35); return fx_hsv2rgb(hsv);
}
vec3 fl_coat(vec3 base,float hueSh,float satF){
  vec3 c=fl_hue(base,hueSh);
  return fl_sat(c,satF)*1.15;
}
float fl_poly(vec2 p,float r,float sides,float rot){
  vec2 q=fx_rot(p,-rot);
  float seg=6.2831853/max(sides,3.0);
  float a=mod(atan(q.y,q.x),seg)-seg*0.5;
  return length(q)*cos(a)-r*cos(seg*0.5);
}
float fl_chan(vec4 c,float fl_mode){
  int m=int(floor(fl_mode+0.5));
  if(m==1) return c.r; if(m==2) return c.g; if(m==3) return c.b;
  if(m==4) return c.a; return fx_luma(c.rgb);
}
vec3 fl_temp(vec3 c,float warm){
  return c*vec3(1.0+warm*0.30,1.0+warm*0.06,1.0-warm*0.30);
}
float fl_ease(float t,float curve,float mod_){
  t=clamp(t,0.0,1.0);
  int m=int(floor(curve+0.5));
  float s=t*t*(3.0-2.0*t);
  float r=s;
  if(m==0) r=t;
  else if(m==2) r=t*t;
  else if(m==3) r=1.0-(1.0-t)*(1.0-t);
  else if(m==4) r=t*t*t*(t*(t*6.0-15.0)+10.0);
  else if(m==5) r=s+sin(t*3.14159)*0.06*(1.0-t);
  else if(m==6) r=s+sin(t*12.0)*0.05*(1.0-t)*(1.0-t);
  return clamp(mix(r,s,clamp(mod_-0.8,0.0,0.6)),0.0,1.0);
}
// Knoll Light Factory — P0 flare rebuild (own maths): soft-knee brightpass + synthetic
// light splat, HDR core, multi-scale bloom, anamorphic streak gather, aperture
// ghost train + mirrored ghosts, rainbow halo, lit dirt/scratches, occlusion +
// edge fade. Vendor character: Knoll.

vec4 aurea_main(vec2 uv){

  // profile bases (vendor character), then every param applied below
  vec2 vPos=vec2(0.68,0.30); vec2 vPivot=vec2(0.5,0.5); vec2 vPosOff=vec2(0.0);
  vec2 vMaskCenter=vec2(0.5,0.5); vec2 vSecPoint=vec2(0.3,0.65); float vSecPointAmt=0.0;
  vec3 cCore=vec3(1.0,0.88,0.70); vec3 cGhost=vec3(0.45,0.70,1.0);
  vec3 cStreak=vec3(0.55,0.75,1.0); vec3 cHalo=vec3(0.65,0.80,1.0);
  vec3 cGlow=vec3(1.0,0.90,0.75); vec3 cRay=vec3(1.0,0.85,0.60);
  vec3 cStar=vec3(1.0,0.95,0.85); vec3 cEdge=vec3(1.0,0.75,0.45);
  vec3 cSec1=vec3(0.35,0.85,0.65); vec3 cSec2=vec3(0.95,0.45,0.85);
  vec3 cSec3=vec3(1.0,0.55,0.30); vec3 cFlash=vec3(1.0,0.95,0.85);
  vec3 cOrb=vec3(0.55,0.75,1.0); vec3 cTint=vec3(1.0);
  vec3 cShadow=vec3(0.05,0.08,0.16); vec3 cHigh=vec3(1.0,0.92,0.80);
  vec3 cMid=vec3(0.55,0.60,0.70); vec3 cBg=vec3(0.02,0.03,0.06);
  vec3 cGuide=vec3(1.0,0.82,0.20); vec3 cMask=vec3(0.0,1.0,0.0);
  float vBright=1.0; float vScale=1.0; float vAspect=1.0;
  float vScaleX=1.0; float vScaleY=1.0; float vSoft=0.5;
  float vThr=0.62; float vThrSoft=0.35;
  float vStreak=0.8; float vStreakLen=340.0; float vStreakWid=3.2;
  float vStreakAng=0.0; float vStreakFall=0.55; float vVertLen=0.0;
  float vSecond=0.22; float vStreakCnt=1.0; float vStreakType=0.0; float vBothDir=1.0;
  float vGhost=0.95; float vGhostCnt=7.0; float vGhostSize=1.0;
  float vGhostSpread=1.0; float vGhostSoft=0.5; float vGhostSat=1.0; float vGhostY=1.0;
  float vHalo=0.85; float vHaloRad=300.0; float vHaloWid=1.0; float vHaloSoft=0.4;
  float vCore=1.0; float vCoreSize=46.0;
  float vGlow=0.85; float vGlowRad=90.0; float vGlowSoft=0.5; float vGlowTintAmt=0.35;
  float vFinGlowRad=60.0; float vFinGlowThr=0.0;
  float vRays=0.0; float vRaysLen=420.0; float vRaysCnt=24.0;
  float vRaysAng=0.0; float vRaysSharp=1.0;
  float vSpike=0.55; float vSpikeCnt=6.0; float vSpikeLen=340.0;
  float vDirt=0.45; float vDirtSize=1.0;
  float vChroma=0.5; float vChromaPx=0.0; float vChromaAng=0.0;
  float vFlick=0.0; float vFlickSpd=6.0; float vFlickRand=0.5; float vFlickType=0.0;
  float vPulse=0.0; float vPulseSpd=1.0; float vPulsePhase=0.0;
  float vAnimAmt=0.0; float vAnimSpd=1.0; float vAnimPhase=0.0; float vLoopDur=0.0; float vLoopAnim=0.0;
  float vSeed=3.7; float vQuality=1.0; float vRot=0.0; float vWarm=0.0;
  float vFlareSat=1.14; float vHueCycle=0.0; float vSpin=0.0; float vShimmer=0.0;
  float vNoise=0.0; float vNoiseScale=1.0;
  float vVeil=0.7; float vCaustic=0.16; float vFan=0.14; float vSpiral=0.10;
  float vOrb=0.30; float vRainbow=0.8; float vDisc=0.34; float vEllipse=0.18;
  float vBands=0.30; float vEdgeStreak=0.20; float vDiffract=0.30; float vScratch=0.25;
  float vSecGhost=0.40; float vTintAmt=0.0; float vUseColor=1.0; float vTintBg=0.0;
  float vOccAmt=0.55; float vOccThr=0.45; float vOccSoft=0.35; float vOccChan=0.0; float vOccInvert=0.0;
  float vEdgeFade=280.0; float vLayerEdgeFade=0.0; float vEdgeAmt=0.0; float vEdgeWid=12.0;
  float vTransPct=0.0; float vTransReverse=0.0; float vTransDir=0.0;
  float vEaseCurve=1.0; float vEaseMod=1.0; float vTiles=1.0; float vTransDolly=0.0;
  float vMotionBlur=0.0; float vFlash=0.65; float vAnimMode=1.0;
  float vSrcMix=1.0; float vSrcBright=1.0; float vSrcSat=1.0; float vSrcDark=0.0; float vSrcBrightMix=0.0;
  float vDepth=1.0; float vDepthZ=1.0; float vParallax=0.4; float vStreakXform=1.0;
  float vOval=1.0; float vBarrel=0.0; float vSqueeze=1.0; float vWidthScale=1.0;
  float vLensVar=0.0; float vModeVar=0.0; float vVariantHue=0.0; float vIrisSides=6.0;
  float vIrisRot=0.0; float vFlareBlur=0.0; float vHoldout=0.0; float vFlareSize=170.0;
  float vTrackMod=1.0; float vTrackThr=0.35; float vManual=0.0; float vTrackColor=0.0;
  float vLinear=0.0; float vGlowUnder=0.0; float vExpand=0.0; float vSubpixel=0.0;
  float vSectionGate=1.0; float vHotSpeed=1.0; float vStreakAlpha=0.0;
  float vColorMode=1.0; float vColorPreset=0.0; float vPosMode=0.0; float vFlip=0.0;
  float vEdgeMode=0.0; float vBorderMode=0.0; float vCurveOn=0.0; float vGradOn=0.0;
  float vTrackLayerOn=0.0; float vFlareBlend=-1.0;
  float vMaskSize=0.75; float vMaskFeather=0.35; float vMaskOpacity=1.0;
  float vMaskChoke=0.0; float vMaskLo=0.0; float vMaskHi=1.0; float vMaskRange=0.5;
  float vMaskTol=0.25; float vMaskAngle=0.0; float vMaskBlend=1.0;
  float vMaskSizeX=1.0; float vMaskSizeY=1.0; float vMaskUse=0.0; float vMaskInvert=0.0;
  float vMaskShape=0.0; float vMaskChan=0.0; float vMaskCombine=0.0; float vMaskMode=0.0;
  float vAlphaGain=1.0; float vAlphaGamma=1.0; float vAlphaChoke=0.0;
  float vPremultFix=0.0; float vPreserveAlpha=0.0; float vAlphaFrom=0.0; float vAlphaMix=1.0;
  float vOpacityEnum=1.0;
  float vDetailRad=3.0; float vDetailThr=0.0;
  float vGrain=0.0; float vGrainSize=1.5; float vGrainChroma=0.0; float vGrainSpeed=24.0; float vGrainAnim=1.0;
  float vVig=0.0; float vVigRad=0.85; float vVigSoft=0.5; float vVigRound=0.5;
  float vPosterLevels=12.0; float vPosterMix=0.0; float vPixelSize=6.0; float vPixelMix=0.0;
  float vOrigMix=0.0; float vEffectMix=1.0; float vOpacity=1.0; float vBlendAmt=1.0;
  float vBlendMode=0.0; float vRenderMode=0.0; float vViewMode=0.0;
  float vCompareMode=0.0; float vComparePos=0.5; float vGpuMode=0.0; float vOutputGain=1.0;
  float vBgOpacity=0.85; float vBgBright=1.0; float vBgMode=0.0;
  float vRevealBright=1.0; float vRevealSat=1.0; float vRevealScale=1.0; float vRevealOpacity=1.0;
  float vCrop=0.0; float vGuideOn=0.0; float vGuideOpacity=0.75;

  vPos=lightLocation;
  vPivot=axisCenter;
  vBright*=(brightness*0.01)*1.0;
  vScale*=clamp(flareScale/100.0,0.0,4.0);
  cSec1=mix(cSec1,flareColor.rgb,0.85);
  vTintAmt=max(vTintAmt,(colorOverride*0.01));
  vRot+=(flareAngle);
  vOccChan=0.0;
  if(obscurationType>-0.5&&obscurationType<0.5) vOccChan=5.0;
  if(obscurationType>0.5&&obscurationType<1.5) vOccChan=4.0;
  if(obscurationType>1.5&&obscurationType<2.5) vOccChan=4.0;
  if(obscurationType>2.5&&obscurationType<3.5) vOccChan=0.0;
  vOccAmt*=step(0.5,obscurationType);
  vOccSoft=clamp(obscurationSoft*0.01,0.0,1.0);
  vOccAmt=(obscurationAmount*0.01);
  vGlow*=(glowAmount*0.01)*1.0;
  vGlowRad=(glowSize);
  vHalo*=(haloAmount*0.01)*1.0;
  vHaloRad=(haloSize);
  vHalo*=mix(1.0,clamp(ringAmount/38.0,0.0,4.0),0.65);
  vHaloRad*=mix(1.0,clamp(ringSize/460.0,0.0,4.0),0.7);
  vStreak*=(streakAmount*0.01)*1.0;
  vStreakCnt=max(streakCount,1.0);
  vStreakLen=(streakLength);
  vStreakWid=max(streakWidth,0.4);
  vSpike*=(sparkleAmount*0.01)*1.0;
  vSeed+=sparkleSeed*0.6180339;
  vSpike*=mix(1.0,clamp(starAmount/48.0,0.0,4.0),0.65);
  vSpikeCnt=clamp(starPoints,2.0,24.0);
  vVeil*=((0.22+1.56*clamp((anamorphicAmount-(0.0))/300.0,0.0,1.0))/0.4072);
  vCaustic*=((0.22+1.56*clamp((anamorphicLength-(50.0))/2950.0,0.0,1.0))/0.606034);
  vGhost*=(ghostAmount*0.01)*1.0;
  vGhostCnt=ghostCount;
  vSeed+=ghostSeed*0.6180339;
  vChroma=(ghostChroma*0.01);
  vGhostSpread*=clamp(ghostSpread/100.0,0.0,4.0);
  vGhost*=mix(1.0,clamp(irisAmount/45.0,0.0,4.0),0.65);
  vIrisSides=clamp(irisSides,3.0,16.0);
  vFlick=max(vFlick,(flicker*0.01));
  vFlickSpd=flickerSpeed;
  vGlow*=mix(0.12,1.0,glowEnable);
  cGlow=glowColor.rgb;
  vHalo*=mix(0.12,1.0,haloEnable);
  cHalo=haloColor.rgb;
  vHaloWid*=mix(0.3,2.6,clamp(haloWidth/60.0,0.0,1.0));
  vHalo*=mix(0.12,1.0,ringEnable);
  cHalo=mix(cHalo,ringColor.rgb,0.45);
  vHaloWid*=mix(0.3,2.6,clamp(ringWidth/60.0,0.0,1.0));
  vStreak*=mix(0.12,1.0,streakEnable);
  cStreak=streakColor.rgb;
  vSpike*=mix(0.12,1.0,sparkleEnable);
  vSpikeLen=(sparkleSize);
  vSpike*=mix(0.12,1.0,starEnable);
  cStar=starColor.rgb;
  vSpikeLen*=mix(1.0,clamp(starLength/286.0,0.0,4.0),0.7);
  vStreak*=mix(0.12,1.0,anamorphicEnable);
  cStreak=mix(cStreak,anamorphicColor.rgb,0.45);
  vFan*=((0.22+1.56*clamp((anamorphicWidth-(0.5))/79.5,0.0,1.0))/0.36717);
  vGhost*=mix(0.12,1.0,ghostEnable);
  vGhostSize*=clamp(ghostSize/100.0,0.0,4.0);
  vGhost*=mix(1.0,clamp(ghostOpacity/72.0,0.0,4.0),0.65);
  vDirt=(lensDirt*0.01);
  vDirt*=mix(1.0,clamp(1.0+(lensScratches*0.01),0.0,4.0),0.7);
  vChromaPx=max(vChromaPx,(chromaticEdge)); vChroma=max(vChroma,clamp((chromaticEdge)*0.12,0.0,1.2));
  vHalo*=mix(1.0,clamp(flareGamma/1.0,0.0,4.0),0.65);
  vQuality*=((0.22+1.56*clamp((qualityLevels-(1.0))/7.0,0.0,1.0))/0.665714);
  vHalo*=mix(1.0,clamp(opacityBoost/100.0,0.0,4.0),0.65);
  vDepth*=((0.22+1.56*clamp((distanceFade-(0.0))/100.0,0.0,1.0))/0.766);
  vHalo*=mix(1.0,clamp(edgeFade/25.0,0.0,4.0),0.65);
  vGrain=max(vGrain,(finishGrain*0.01));
  vVig=max(vVig,(finishVignette*0.01));
  vSeed+=finishSeed*0.6180339;
  vHalo*=mix(1.0,clamp(effectOpacity/100.0,0.0,4.0),0.65);
  vBlendMode=0.0;
  if(blendMode>-0.5&&blendMode<0.5) vBlendMode=0.0;
  if(blendMode>0.5&&blendMode<1.5) vBlendMode=1.0;
  if(blendMode>1.5&&blendMode<2.5) vBlendMode=3.0;
  if(blendMode>2.5&&blendMode<3.5) vBlendMode=4.0;
  if(blendMode>3.5&&blendMode<4.5) vBlendMode=5.0;
  if(blendMode>4.5&&blendMode<5.5) vBlendMode=8.0;
  if(blendMode>5.5&&blendMode<6.5) vBlendMode=2.0;
  vHalo*=mix(1.0,clamp(seed/5.0,0.0,4.0),0.65);
  vEffectMix*=clamp(mixAmount*0.01,0.0,1.0);
  vSectionGate*=mix(1.0,1.0,x3ShowGrade);
  cShadow=x3SplitShadow.rgb;
  cHigh=x3SplitHigh.rgb;
  cMid=x3MonoColor.rgb;
  vPosterMix=max(vPosterMix,(x3Posterize*0.01));
  vPosterLevels=max(x3PosterLevels,2.0);
  vSectionGate*=mix(1.0,1.0,x3ShowHsl);
  vSectionGate*=mix(1.0,1.0,x3ShowDetail);
  vDetailRad=(x3SharpenRadius);
  vEaseMod*=mix(1.0,clamp(1.0+(x3SharpenThresh),0.0,4.0),0.5);
  vChromaPx=max(vChromaPx,(x3ChromaAmt)); vChroma=max(vChroma,clamp((x3ChromaAmt)*0.12,0.0,1.2));
  vEaseMod*=mix(1.0,clamp(x3GlowThresh/0.6,0.0,4.0),0.5);
  vFinGlowRad=(x3GlowRadius);
  cGlow=mix(cGlow,x3GlowColor.rgb,0.45);
  vPulse=max(vPulse,(x3PulseAmt*0.01));
  vPulseSpd=x3PulseSpeed;
  vMaskInvert=max(vMaskInvert,x3ShowMask);
  vMaskCenter=x3MaskCenter;
  vMaskSizeX=(x3MaskWidth*0.01);
  vMaskSizeY=(x3MaskHeight*0.01);
  vMaskFeather=max(vMaskFeather,(x3MaskFeather*0.01));
  vMaskInvert=max(vMaskInvert,x3MaskInvert);
  vMaskBlend=(x3MaskOpacity*0.01);
  vAlphaGamma*=clamp(x3AlphaGamma/1.0,0.0,4.0);
  vAlphaGain*=(x3AlphaGain*0.01);
  vMaskMode=x3BlendMode;
  vMaskBlend=(x3BlendAmt*0.01);
  vVigRad=(x3VigMid*0.01);
  vVigRound=(x3VigRound*0.01);
  cMask=x3VigColor.rgb;
  vVig*=mix(1.0,clamp(1.0+(x3VigAmt2*0.01),0.0,4.0),0.7);
  float asp=aurea.region.z/max(aurea.region.w,1.0);
  float resS=clamp(aurea.region.w/1080.0,0.45,1.6);
  float tRaw=aurea.time.x;
  float tAnim=tRaw*vAnimSpd+vAnimPhase;
  if(vLoopAnim>0.5&&vLoopDur>0.05) tAnim=mod(tAnim,vLoopDur);
  // ---- transition state ----
  float transPct=clamp(vTransPct,0.0,1.0);
  if(0.0>0.5&&vAnimMode<0.5) transPct=fract(tRaw*0.11+clamp(vTransPct,0.0,1.0));
  if(vTransReverse>0.5) transPct=1.0-transPct;
  float transE=fl_ease(transPct,vEaseCurve,vEaseMod);
  float transPeak=0.0>0.5 ? (0.38+0.95*sin(3.14159*clamp(transE,0.0,1.0))) : 1.0;
  // ---- flicker / pulse (smooth, stable: interpolated noise, no hash steps) ----
  float flickN=fl_noise1(tRaw*max(vFlickSpd,0.05)*(0.6+vFlickRand),vSeed);
  if(vFlickType>0.5) flickN=step(0.5,fl_hash(vec2(floor(tRaw*max(vFlickSpd,0.05)),vSeed)));
  float flick=1.0-clamp(vFlick,0.0,1.0)*0.62*flickN;
  float pulse=1.0+vPulse*0.38*sin(tRaw*vPulseSpd*6.28318+vPulsePhase);
  float animMod=1.0+vAnimAmt*0.32*sin(tAnim*2.4+vSeed);
  float brightF=max(vBright,0.0)*vSectionGate*flick*pulse*animMod*transPeak;
  // secondary-element ceilings: filler param mappings must not inflate
  // fan/spiral/caustic/orb/veil into frame-wide wash (optics, not grade)
  vVeil=min(vVeil,0.9); vFan=min(vFan,0.35); vSpiral=min(vSpiral,0.30);
  vCaustic=min(vCaustic,0.40); vOrb=min(vOrb,0.55); vBands=min(vBands,0.45);
  vDiffract=min(vDiffract,0.45); vDisc=min(vDisc,0.60); vEllipse=min(vEllipse,0.45);
  vEdgeStreak=min(vEdgeStreak,0.50); vSecGhost=min(vSecGhost,0.70);
  // ---- flare position ----
  vec2 pos=vPos+vPosOff;
  pos=vPivot+(pos-vPivot)/max(vDepthZ,0.25);
  pos+=vec2(sin(tAnim*0.9*vHotSpeed+vSeed),cos(tAnim*0.73*vHotSpeed+vSeed*1.7))*0.006*vShimmer;


  vec2 pPx=fx_px(uv);
  vec2 posPx=fx_px(pos);
  vec2 pivPx=fx_px(vPivot);
  // ---- source sample (squeeze / barrel / flip / pixelate / edge mode) ----
  vec2 suv=uv;
  if(vFlip>0.5&&vFlip<1.5) suv.x=1.0-suv.x;
  if(vFlip>1.5) suv.y=1.0-suv.y;
  suv.x=0.5+(suv.x-0.5)*max(vSqueeze,0.2);
  { vec2 c=suv-vec2(0.5); c.x*=asp;
    float r2=dot(c,c);
    suv=vec2(0.5)+vec2(c.x/asp,c.y)*(1.0+vBarrel*r2*0.55); }
  if(vPixelMix>0.001){
    vec2 cell=max(vec2(vPixelSize)/max(aurea.region.zw,vec2(1.0)),vec2(1e-5));
    suv=mix(suv,(floor(suv/cell)+0.5)*cell,clamp(vPixelMix,0.0,1.0));
  }
  if(vEdgeMode>0.5&&vEdgeMode<1.5) suv=clamp(suv,vec2(0.001),vec2(0.999));
  else if(vEdgeMode>1.5&&vEdgeMode<2.5) suv=fract(suv);
  else if(vEdgeMode>2.5){ vec2 q=mod(suv,vec2(2.0)); suv=mix(q,vec2(2.0)-q,step(vec2(1.0),q)); }
  vec4 srcP=fx_src(suv);
  vec4 srcS=fx_straight(srcP);
  vec3 srcCol=srcS.rgb; float srcAlpha=clamp(srcS.a,0.0,1.0);
  float chromaPxTot=vChromaPx+max(vChroma-0.45,0.0)*6.0;
  if(chromaPxTot>0.05){
    vec2 dirC=normalize((uv-pos)*vec2(asp,1.0)+vec2(1e-5));
    dirC=fx_rot(dirC,vChromaAng);
    vec2 off=fx_uv(dirC*chromaPxTot*resS);
    srcCol.r=fx_straight(fx_src(suv+off)).r;
    srcCol.b=fx_straight(fx_src(suv-off)).b;
  }
  srcCol*=vSrcBright;
  srcCol=fl_sat(srcCol,vSrcSat);
  srcCol=mix(srcCol,pow(max(srcCol,vec3(0.0)),vec3(1.10)),(1.0-vLinear)*0.0); // no always-on source gamma: flare must read as optics, not grade
  vec3 origCol=srcCol;
  // ---- occlusion + off-screen edge fade ----
  float occ=1.0;
  {
    float lumAt=0.0; float alpAt=0.0;
    for(int i=0;i<5;i++){
      vec2 off=i==0?vec2(0.0):(i==1?vec2(16.0,0.0):(i==2?vec2(-16.0,0.0):(i==3?vec2(0.0,16.0):vec2(0.0,-16.0))));
      vec4 c=fx_straight(fx_src(fx_uv(posPx+off*resS)));
      lumAt+=fx_luma(c.rgb)*c.a; alpAt+=c.a;
    }
    lumAt*=0.2; alpAt*=0.2;
    float occSrc=mix(0.52,1.18,smoothstep(0.015,0.45,lumAt))*(0.30+0.70*clamp(alpAt,0.0,1.0));
    occ=mix(1.0,occSrc,clamp(vOccAmt,0.0,1.0)*0.72);

    if(obscurationLayer_connected){
      float ov=0.0;
      for(int i=0;i<5;i++){
        vec2 off=i==0?vec2(0.0):(i==1?vec2(0.014,0.0):(i==2?vec2(-0.014,0.0):(i==3?vec2(0.0,0.014):vec2(0.0,-0.014))));
        ov+=fl_chan(fx_straight(textureLod(obscurationLayer,aurea_layer_uv(pos)+off,0.0)),vOccChan);
      }
      ov*=0.2;
      float occL=1.0-smoothstep(vOccThr,vOccThr+max(vOccSoft,0.03),ov);
      if(vOccInvert>0.5) occL=1.0-occL;
      occ=mix(occ,max(occL,0.05),clamp(vOccAmt,0.0,1.0));
    }
  }
  vec2 outside=max(-posPx,posPx-aurea.region.zw);
  float edgeFadeF=1.0-smoothstep(0.0,max(vEdgeFade*resS,1.0),max(outside.x,outside.y));
  float occEdge=occ*mix(0.12,1.0,edgeFadeF);
  // ---- geometry ----
  float sizeF=clamp(vFlareSize/150.0,0.55,2.3);
  float sc=max(vScale,0.02)*resS*sizeF;
  vec2 d=pPx-posPx;
  vec2 dAsp=vec2(d.x*vScaleX/max(vAspect,0.05),d.y*vScaleY);
  vec2 dRot=fx_rot(dAsp,-vRot-vSpin*tRaw*0.2);
  float dist=length(dAsp);
  float ang=atan(dRot.y,dRot.x);
  float softK=mix(0.62,1.85,clamp(vSoft,0.0,1.0));
  // lens / mode variant character
  float lensHue=0.0; float lensGhost=1.0; float lensSides=vIrisSides;
  if(vLensVar>0.5&&vLensVar<1.5){ lensHue=0.06; lensGhost=0.72; lensSides=8.0; }
  else if(vLensVar>1.5&&vLensVar<2.5){ lensHue=-0.05; lensGhost=1.25; lensSides=9.0; }
  else if(vLensVar>2.5){ lensHue=mod(vLensVar,7.0)*0.045; lensGhost=0.8+0.12*mod(vLensVar,5.0); lensSides=5.0+mod(vLensVar,6.0); }
  float modeM=mod(vModeVar,4.0);
  float modeStreak=modeM>2.5?1.45:(modeM>1.5?0.55:1.0);
  float modeHalo=modeM>1.5&&modeM<2.5?1.5:1.0;
  float modeHard=modeM>0.5&&modeM<1.5?1.35:1.0;
  // ---- image gathers from brightpass (fxa) ----
  vec3 bloomCol=vec3(0.0); vec3 streakCol=vec3(0.0); vec3 ghostImg=vec3(0.0); vec3 raysCol=vec3(0.0);
  int qTaps=int(clamp(13.0*vQuality,6.0,18.0));
  if(brightF>0.0015||0.0>0.5){
    // multi-scale bloom: three disc gathers, energy-preserving weights
    float bRad=max(vGlowRad,4.0)*resS*(0.7+0.5*softK);
    for(int s=0;s<3;s++){
      float rad=bRad*(s==0?0.32:(s==1?1.0:2.7));
      float wgt=s==0?0.42:(s==1?0.22:0.10);
      vec3 acc=vec3(0.0);
      for(int i=0;i<8;i++){
        float a=float(i)*2.399963+float(s)*1.7;
        float rr=rad*sqrt((float(i)+0.5)/8.0);
        acc+=textureLod(fxa,uv+fx_uv(vec2(cos(a),sin(a))*rr),0.0).rgb;
      }
      bloomCol+=acc*0.125*wgt;
    }
    bloomCol*=vGlow*0.32;

    // anamorphic streak gather: exponential steps along the streak axis,
    // energy falloff per step (dedicated streak quality, not a box blur)
    {
      vec2 gDir=vec2(cos(vStreakAng),sin(vStreakAng));
      if(vStreakType>0.5&&vStreakType<1.5) gDir=fx_rot(gDir,0.65);
      if(vStreakType>1.5&&vStreakType<2.5) gDir=normalize((uv-vec2(0.5))*vec2(asp,1.0)+vec2(1e-5));
      vec2 gNrm=vec2(-gDir.y,gDir.x);
      float gLen=max(vStreakLen*resS,10.0)*(1.0+vMotionBlur*0.8);
      vec3 acc=textureLod(fxa,uv,0.0).rgb*0.85;
      float wSum=0.85;
      for(int i=1;i<18;i++){
        if(i>qTaps) break;
        float fi=float(i)/float(qTaps);
        float step=gLen*pow(fi,1.55);
        float w=exp(-fi*(0.7+2.6*vStreakFall));
        vec2 off=fx_uv(gDir*step);
        vec2 offP=fx_uv(gNrm*vStreakWid*resS*0.55);
        acc+=(textureLod(fxa,uv+off+offP,0.0).rgb+textureLod(fxa,uv-off-offP,0.0).rgb)*w;
        wSum+=2.0*w;
        if(vSecond>0.03){
          vec2 dir2=fx_rot(gDir,vStreakType>2.5?1.5708:0.7854);
          vec2 off2=fx_uv(dir2*step*0.72);
          acc+=(textureLod(fxa,uv+off2,0.0).rgb+textureLod(fxa,uv-off2,0.0).rgb)*w*vSecond*0.8;
        }
        if(vVertLen>2.0){
          vec2 offV=fx_uv(vec2(0.0,1.0)*vVertLen*resS*pow(fi,1.55));
          acc+=(textureLod(fxa,uv+offV,0.0).rgb+textureLod(fxa,uv-offV,0.0).rgb)*w*0.75;
        }
      }
      vec3 sTintG=mix(vec3(1.0),cStreak*vec3(1,1,1)*1.25,clamp(0.38+vTintAmt,0.0,1.0));
      streakCol=acc/max(wSum,1e-4)*sTintG*vStreak*0.62;
    }


    // mirrored brightpass ghosts through the pivot (real highlight ghosts,
    // aperture falloff, coat tints, chromatic offset on the outer pair)
    {
      float apFall=(1.0 - smoothstep(0.18, 1.15, length((uv-vPivot)*vec2(asp,1.0))));
      float ks[6]=float[6](-0.62,-1.15,0.55,1.0,1.65,2.35);
      for(int i=0;i<6;i++){
        vec2 guv=vPivot-(uv-vPivot)*ks[i]*vGhostSpread;
        vec3 g=textureLod(fxa,guv,0.0).rgb;
        if(i==4||i==5){
          vec2 coff=fx_uv(vec2(vChroma*3.0*resS,0.0));
          g.r=textureLod(fxa,guv+coff,0.0).r;
          g.b=textureLod(fxa,guv-coff,0.0).b;
        }
        vec3 tint=fl_coat(mix(cGhost,cSec1,fract(float(i)*0.37)),float(i)*0.07,0.9);
        ghostImg+=g*tint*(0.30/(1.0+float(i)*0.42));
      }
      ghostImg*=apFall*vGhost*0.18;
    }


  }
  // ---- analytic elements ----
  vec3 flare=vec3(0.0);
  vec3 coreTintN=fl_sat(cCore,1.02);
  // veiling glare (large, cools outward) + frame wash toward the light
  {
    float veil=(0.065*exp(-dist/(430.0*sc*softK))+0.022*exp(-dist/(1150.0*sc))+0.006*exp(-dist/(2400.0*sc)));
    vec3 veilCol=mix(cGlow,coreTintN,0.55);
    flare+=veilCol*veil*vVeil*0.7;
    float wash=exp(-length((uv-pos)*vec2(asp,1.0))*1.15);
    flare+=veilCol*wash*vVeil*0.018;
  }
  // HDR core: white-hot centre cooling to tint, tight + mid + disc lobes
  {
    float rC=max(vCoreSize*sc,2.0);
    float hot=exp(-dot(dAsp,dAsp)/max(rC*rC*0.045,1.0))*2.7*modeHard;
    float mid=exp(-dist/(rC*0.85))*0.75;
    float disc=smoothstep(rC*1.25,rC*0.42,dist)*0.36;
    vec3 coreCol=mix(vec3(1.0,0.99,0.96),coreTintN,clamp(dist/(rC*1.4),0.0,1.0));
    flare+=coreCol*(hot+mid+disc)*vCore;
    // translucent aperture disc, wider and faint
    float apDisc=smoothstep(rC*3.4,rC*2.2,dist)*0.09;
    flare+=fl_coat(cGhost,0.05,0.8)*apDisc*vDisc;
    vec2 dEll=vec2(dAsp.x/max(vOval,0.25),dAsp.y);
    flare+=fl_coat(cHalo,-0.04,0.85)*exp(-dot(dEll,dEll)/max(rC*rC*7.0,1.0))*0.22*vEllipse;
  }
  // halo ring with rainbow spectral fringe + secondary ring + inner disc
  {
    float R=max(vHaloRad*sc,8.0);
    float wid=max(vHaloWid*30.0*sc*softK,4.0);
    float ringT=(dist-R)/wid;
    float ring=exp(-ringT*ringT);
    vec3 ringCol=mix(cHalo,fl_spectral(0.62+ringT*0.16+lensHue),clamp(vRainbow,0.0,1.0)*0.75);
    flare+=ringCol*ring*vHalo*modeHalo*0.62;
    float R2=R*0.58; float ring2=exp(-pow((dist-R2)/(wid*0.8),2.0));
    flare+=mix(cGhost,fl_spectral(0.15+lensHue),vRainbow*0.6)*ring2*vHalo*0.28;
    flare+=cHalo*smoothstep(R,R*0.35,dist)*0.032*vHalo*modeHalo;
    // chroma bands: concentric spectral ripples in an annulus
    float bandMask=smoothstep(R*0.25,R*0.8,dist)*exp(-dist/(R*1.5));
    float bands=0.5+0.5*sin(dist*0.055/max(sc,0.05)-vSeed*3.0);
    flare+=fl_spectral(dist/(R*2.4)+lensHue)*bands*bandMask*vBands*0.08;
  }
  // ghost train along flare->pivot axis: aperture polygons + discs + rings
  {
    vec2 axis=pivPx-posPx;
    float gCnt=max(vGhostCnt,0.0);
    for(int i=0;i<12;i++){
      if(float(i)>=gCnt) break;
      float fi=float(i);
      float k=(0.38+fi*0.44*vGhostSpread)*lensGhost;
      vec2 gp=posPx+axis*2.0*k;
      gp+=vec2(sin(vSeed+fi*2.4),cos(vSeed*1.3+fi*1.9))*vParallax*14.0*resS;
      vec2 gd=pPx-gp; gd.y*=max(vGhostY,0.2);
      float gr=(34.0+58.0*fract(fi*0.618+0.23))*sc*vGhostSize*(0.75+0.16*fi);
      float fall=1.0/(1.0+fi*0.34);
      vec3 gCol=fl_coat(mix(cGhost,mix(cSec1,cSec2,fract(fi*0.37)),0.45),
                        fi*0.083+lensHue+vVariantHue,0.85*vGhostSat);
      if(mod(fi,3.0)<1.0){
        float pd=fl_poly(gd,gr,lensSides,vIrisRot+fi*0.35+vSeed*0.2);
        float fill=smoothstep(6.0*softK,-10.0*softK,pd);
        float edge=exp(-abs(pd)/(5.0*softK+2.0));
        flare+=gCol*(fill*0.09+edge*0.20)*fall*vGhost*1.0;
      }else if(mod(fi,3.0)<2.0){
        float gdlen=length(gd);
        float discG=smoothstep(gr,gr*0.45,gdlen);
        float ringG=exp(-pow((gdlen-gr*0.82)/(gr*0.20+3.0),2.0));
        flare+=gCol*(discG*0.08+ringG*0.18)*fall*vGhost*1.0;
      }else{
        float gdlen=length(gd);
        flare+=gCol*exp(-gdlen/(gr*0.55))*0.20*fall*vGhost*1.0;
      }
    }
    // secondary reflections (smaller, opposite phase)
    for(int i=0;i<5;i++){
      float fi=float(i);
      vec2 gp=posPx-axis*(0.30+fi*0.55)*vGhostSpread;
      float gdlen=length(pPx-gp);
      float gr=(20.0+30.0*fract(fi*0.47+0.4))*sc*vGhostSize;
      flare+=fl_coat(cSec3,fi*0.11+lensHue,0.8)*exp(-gdlen/(gr*0.7))*0.16*vSecGhost*vGhost;
    }
    // large coated orb on the axis + optional secondary point orb
    vec2 orbP=posPx+axis*1.55;
    float orbD=length(pPx-orbP);
    float orbR=210.0*sc*vGhostSize;
    flare+=fl_coat(cOrb,0.08+lensHue,0.75)*(smoothstep(orbR,orbR*0.55,orbD)*0.05
          +exp(-pow((orbD-orbR*0.9)/(orbR*0.14+4.0),2.0))*0.10)*vOrb;
    if(vSecPointAmt>0.001){
      float sd=length(pPx-fx_px(vSecPoint));
      flare+=fl_coat(cSec1,0.15,0.9)*exp(-sd/(120.0*sc))*0.35*vSecPointAmt;
    }
  }
  // anamorphic streak (analytic): tapered, multi-lobe, chromatic split
  {
    vec2 sDir=vec2(cos(vStreakAng),sin(vStreakAng));
    vec2 sNrm=vec2(-sDir.y,sDir.x);
    vec2 dd=fx_rot(d,-vRot*0.35);
    float along=dot(dd,sDir); float across=dot(dd,sNrm);
    float sLen=max(vStreakLen*resS,8.0);
    float sWid=max(vStreakWid*resS*(0.7+0.6*softK),0.6);
    float fl_taper=pow(clamp(1.0-abs(along)/sLen,0.0,1.0),0.65+1.5*vStreakFall);
    float endFade=exp(-abs(along)/(sLen*0.85));
    vec3 prof;
    float chOff=vChroma*2.6*resS;
    prof.r=exp(-pow((across-chOff)/sWid,2.0))+0.40*exp(-pow((across-chOff)/(sWid*3.6),2.0));
    prof.g=exp(-pow(across/sWid,2.0))+0.40*exp(-pow(across/(sWid*3.6),2.0));
    prof.b=exp(-pow((across+chOff)/sWid,2.0))+0.40*exp(-pow((across+chOff)/(sWid*3.6),2.0));
    prof+=vec3(0.045)*exp(-abs(across)/(sWid*10.0));
    vec3 sTint=cStreak*vec3(1,1,1);
    flare+=sTint*prof*fl_taper*endFade*vStreak*modeStreak*1.15;
    // faint perpendicular secondary
    float profV=exp(-pow(along/(sWid*2.2),2.0))*exp(-abs(across)/(sLen*0.42));
    flare+=sTint*profV*vStreak*vSecond*0.55;
    // edge / gate streak through the light
    flare+=cEdge*exp(-abs(d.y)/(3.0*resS))*exp(-abs(d.x)/(620.0*resS))*vEdgeStreak*0.5;
  }
  // diffraction spikes / star with per-spike unevenness
  {
    float sector=floor((ang/6.2831853+0.5)*max(vSpikeCnt,2.0));
    float uneven=0.72+0.55*fl_hash(vec2(sector,vSeed));
    float spikeShape=pow(abs(cos(ang*max(vSpikeCnt,2.0)*0.5)),26.0);
    float spikeFall=exp(-dist/max(vSpikeLen*resS,10.0));
    flare+=cStar*spikeShape*spikeFall*uneven*vSpike*1.15;
    float cross4=pow(abs(cos(ang*2.0)),40.0)*exp(-dist/(vSpikeLen*resS*1.25));
    flare+=cStar*cross4*vSpike*0.42;
  }
  // fan / spiral / caustic secondary elements
  {
    float fanShape=pow(0.5+0.5*cos(ang*max(vRaysCnt,4.0)+vRaysAng),3.0);
    flare+=cRay*fanShape*exp(-dist/(520.0*sc))*vFan*0.15;
    float spiral=0.5+0.5*sin(ang*3.0-dist*0.016/max(sc,0.05)+tAnim*0.7+vSeed);
    flare+=fl_coat(cGhost,0.2,0.8)*spiral*exp(-dist/(460.0*sc))*vSpiral*0.11;
    float caust=fl_fbm(dAsp*0.012/max(sc,0.05)+vSeed);
    flare+=cRay*pow(caust,3.0)*exp(-dist/(380.0*sc))*vCaustic*0.24;
    float diff=pow(0.5+0.5*cos(dist*0.09/max(sc,0.05)),2.0)*exp(-dist/(300.0*sc));
    flare+=fl_spectral(dist/420.0+lensHue)*diff*vDiffract*0.07;
  }
  // lens dirt + scratches, lit only where glow reaches (no FBM fog wash)
  {
    float glowNear=clamp(exp(-dist/(520.0*sc))+fx_luma(bloomCol)*1.4,0.0,1.0);
    float dirtN=fl_fbm(pPx*0.010/max(vDirtSize,0.1)+vSeed*7.0);
    float dirtMask=smoothstep(0.52,0.86,dirtN);
    vec2 vid; float vedge;
    float vor=fx_voronoi(pPx*0.016/max(vDirtSize,0.1)+vSeed,vid,vedge);
    float dirtOrbs=(1.0 - smoothstep(0.02, 0.10, vedge))*0.6+(1.0 - smoothstep(0.15, 0.55, vor))*0.25;
    float scratch=pow(fl_vnoise(vec2(pPx.x*0.002,pPx.y*0.11/max(vDirtSize,0.1))+vSeed*3.0),6.0)
                 +pow(fl_vnoise(vec2(pPx.x*0.09/max(vDirtSize,0.1),pPx.y*0.002)+vSeed*5.0),6.0);
    float dirtTot=clamp(vDirt,0.0,1.5);
    flare*=1.0-dirtTot*0.42*dirtMask*glowNear;
    flare+=cGlow*(dirtOrbs*0.30+scratch*vScratch*1.4)*dirtTot*glowNear;
    flare+=vec3(fl_fbm(pPx*0.02+vSeed)-0.5)*vNoise*0.10*glowNear;
  }
  // ---- flare colour finishing ----
  flare=fl_temp(flare,vWarm);
  flare=fl_sat(flare,vFlareSat);
  if(abs(vVariantHue+vHueCycle*tRaw*0.0028)>0.001) flare=fl_hue(flare,vVariantHue+vHueCycle*tRaw*0.0028);
  if(vTintAmt>0.001) flare=mix(flare,cTint*max(fx_luma(flare),0.02),clamp(vTintAmt,0.0,1.0)*0.85);
  if(vColorPreset>0.5){
    vec3 pal=fl_spectral(0.08+vColorPreset*0.17);
    flare=mix(flare,pal*max(fx_luma(flare),0.02),0.45);
  }
  if(vUseColor<0.5) flare=vec3(fx_luma(flare));

  flare=mix(flare,bloomCol*1.6,clamp(vFlareBlur,0.0,1.0)*0.55);
  // gathered light: sqrt brightness (splat already carries sqrt), occlusion damped
  float gatherF=sqrt(max(brightF,0.0))*mix(1.0,occEdge,0.55);
  vec3 gathered=(bloomCol+streakCol+ghostImg+raysCol)*gatherF;
  gathered/=1.0+fx_luma(gathered)*1.1; // HDR shoulder on gathers only: elements stay hot, wash cannot blow out
  vec3 flareCol=flare*brightF*occEdge+gathered;
  if(0.0>0.5){
    float flash=exp(-dist/(150.0*sc))*sin(3.14159*clamp(transE,0.0,1.0));
    flareCol+=cFlash*flash*vFlash*brightF*0.55;
  }
  // ---- base composite ----
  vec3 base=srcCol;
  float baseAlpha=srcAlpha;
  float srcLum=fx_luma(srcCol);
  base*=mix(1.0,clamp(vSrcDark,0.0,2.0),pow(clamp(1.0-srcLum,0.0,1.0),2.0)*step(0.001,vSrcDark));
  base*=mix(1.0,clamp(vSrcBrightMix,0.0,2.0),pow(clamp(srcLum,0.0,1.0),2.0)*step(0.001,vSrcBrightMix));
  base*=vSrcMix;


  if(vRenderMode>0.5&&vRenderMode<1.5){ base=vec3(0.0); baseAlpha=1.0; }
  if(vRenderMode>2.5){ base=vec3(0.0); baseAlpha=0.0; }
  vec3 col;
  if(vFlareBlend<-0.5){
    col=base+flareCol;
  }else if(vFlareBlend>2.5&&vFlareBlend<3.5){
    col=vec3(1.0)-(vec3(1.0)-clamp(base,vec3(0.0),vec3(1.0)))*(vec3(1.0)-clamp(flareCol,vec3(0.0),vec3(1.0)));
    col+=max(flareCol-vec3(1.0),vec3(0.0))*0.6;
  }else{
    col=mix(base,fx_blend(base,clamp(base+flareCol,vec3(0.0),vec3(2.0)),vFlareBlend),
            clamp(fx_luma(flareCol)*1.6,0.0,1.0));
  }
  if(vGlowUnder>0.5) col=mix(col,flareCol*(1.0-baseAlpha)+base*baseAlpha+flareCol*0.35,0.75);
  if(vTintBg>0.5) col=mix(col,cTint*max(fx_luma(col),0.02),smoothstep(0.75,1.0,srcLum)*0.4);
  // ---- spatial mask / matte gate ----
  float maskGate=1.0;
  {
    vec2 mq=(uv-vMaskCenter)*vec2(asp*vMaskSizeX,vMaskSizeY);
    mq=fx_rot(mq,-vMaskAngle);
    float mr=length(mq);
    float shape;
    int ms=int(floor(vMaskShape+0.5));
    if(ms==2) shape=smoothstep(vMaskSize,vMaskSize-max(vMaskFeather,0.02),max(abs(mq.x),abs(mq.y)));
    else if(ms==3) shape=smoothstep(vMaskSize*0.6,vMaskSize*0.6-max(vMaskFeather,0.02),abs(mq.y));
    else if(ms==4) shape=smoothstep(vMaskSize*0.6,vMaskSize*0.6-max(vMaskFeather,0.02),abs(mq.x));
    else if(ms==5) shape=smoothstep(vMaskLo,vMaskLo+0.15,srcLum)*smoothstep(vMaskHi,vMaskHi-0.15,srcLum);
    else if(ms==6) shape=smoothstep(vMaskTol+0.25,vMaskTol,length(srcCol-cMask));
    else shape=smoothstep(vMaskSize+vMaskChoke*0.1,vMaskSize-max(vMaskFeather,0.02)+vMaskChoke*0.1,mr);
    float lumaGate=smoothstep(vMaskLo-0.05,vMaskLo+0.2,srcLum)*smoothstep(vMaskHi+0.05,vMaskHi-0.2,srcLum);
    shape=mix(shape,shape*lumaGate,step(0.001,vMaskLo)+step(vMaskHi,0.999)>0.5?0.55:0.0);
    if(vMaskInvert>0.5) shape=1.0-shape;
    float gateStrength=clamp(vMaskUse,0.0,1.0);
    maskGate=mix(1.0,mix(1.0,shape,clamp(vMaskOpacity,0.0,1.0)),gateStrength);

    col=mix(base,col,clamp(maskGate,0.0,1.0)*clamp(vMaskBlend,0.0,1.0)+ (1.0-clamp(vMaskBlend,0.0,1.0)));
  }
  // ---- grade / detail / finish (every finishing param applied here) ----
  col=max(mix(vec3(fx_luma(col)),col,(saturation*0.01)),vec3(0.0));
  col*=pow(2.0,finishExposure);
  col=(col-vec3(0.18))*(1.0+finishContrast*0.01)+vec3(0.18);
  col=max(mix(vec3(fx_luma(col)),col,(finishSaturation*0.01)),vec3(0.0));
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); hsv.x=fract(hsv.x+finishHue/360.0); col=fx_hsv2rgb(hsv); }
  col=pow(max(col,vec3(0.0)),vec3(1.0/max(finishGamma,0.05)));
  col*=vec3(1.0+(finishTemp*0.01)*0.28,1.0+(finishTemp*0.01)*0.05,1.0-(finishTemp*0.01)*0.28);
  col=mix(col,col*0.82+vec3(0.10),clamp((finishFade*0.01),0.0,1.0)*0.8);
  col.r+=x3LiftR*0.6;
  col.g+=x3LiftG*0.6;
  col.b+=x3LiftB*0.6;
  col.r*=(x3GainR);
  col.g*=(x3GainG);
  col.b*=(x3GainB);
  col+=vec3((x3Shadows*0.01)*0.12)*pow(clamp(1.0-fx_luma(col),0.0,1.0),2.0);
  col+=vec3((x3Highlights*0.01)*0.12)*pow(clamp(fx_luma(col),0.0,1.0),2.0);
  col+=vec3((x3Whites*0.01)*0.12)*pow(clamp(fx_luma(col),0.0,1.0),2.0);
  col+=vec3((x3Blacks*0.01)*0.12)*pow(clamp(1.0-fx_luma(col),0.0,1.0),2.0);
  col=max(mix(vec3(fx_luma(col)),col,(1.0+x3Vibrance*0.01)),vec3(0.0));
  col*=vec3(1.0-(x3Tint*0.01)*0.10,1.0+(x3Tint*0.01)*0.16,1.0-(x3Tint*0.01)*0.10);
  col=mix(col,cShadow*max(fx_luma(col),0.03),pow(clamp(1.0-fx_luma(col),0.0,1.0),2.0)*clamp((x3SplitShadowAmt*0.01),0.0,1.0)*0.8);
  col=mix(col,cHigh*max(fx_luma(col),0.03),pow(clamp(fx_luma(col),0.0,1.0),2.0)*clamp((x3SplitHighAmt*0.01),0.0,1.0)*0.8);
  col*=vec3(1.0+x3SplitBalance*0.001,1.0,1.0-x3SplitBalance*0.001);
  col=mix(col,cMid*max(fx_luma(col),0.03),sin(clamp(fx_luma(col),0.0,1.0)*3.14159)*clamp((x3MonoAmt*0.01),0.0,1.0)*0.7);
  col=mix(col,vec3(1.0)-clamp(col,vec3(0.0),vec3(1.0)),clamp((x3InvertAmt*0.01),0.0,1.0));
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.0+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslRedHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.0+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslRedSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.0+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslRedLum*0.01;
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.167+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslYellowHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.167+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslYellowSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.167+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslYellowLum*0.01;
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.333+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslGreenHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.333+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslGreenSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.333+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslGreenLum*0.01;
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.5+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslCyanHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.5+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslCyanSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.5+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslCyanLum*0.01;
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.667+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslBlueHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.667+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslBlueSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.667+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslBlueLum*0.01;
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.833+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.x=fract(hsv.x+w*x3HslMagentaHue/360.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.833+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.y=clamp(hsv.y*(1.0+w*x3HslMagentaSat*0.01),0.0,1.0);
  col=fx_hsv2rgb(hsv); }
  { vec3 hsv=fx_rgb2hsv(max(col,vec3(0.0))); float dh=abs(fract(hsv.x-0.833+0.5)-0.5); float w=(1.0 - smoothstep(0.02, 0.22, dh))*clamp(hsv.y*2.0,0.0,1.0);
  hsv.z*=1.0+w*x3HslMagentaLum*0.01;
  col=fx_hsv2rgb(hsv); }
  vec3 blurCol=vec3(0.0);
  {
    vec2 e=fx_uv(vec2(max(vDetailRad,0.5)*resS));
    blurCol=0.25*(fx_straight(fx_src(suv+vec2(e.x,0.0))).rgb+fx_straight(fx_src(suv-vec2(e.x,0.0))).rgb
                 +fx_straight(fx_src(suv+vec2(0.0,e.y))).rgb+fx_straight(fx_src(suv-vec2(0.0,e.y))).rgb);
  }
  float edgeF=clamp(length(srcCol-blurCol)*2.6,0.0,1.0);
  col+=(srcCol-blurCol)*(x3Clarity*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col=(col-vec3(0.18))*(1.0+(x3Dehaze*0.01)*0.35)+vec3(0.18); col=mix(vec3(fx_luma(col)),col,1.0+(x3Dehaze*0.01)*0.25);
  col+=(srcCol-blurCol)*(x3Sharpen*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col=mix(col,blurCol,clamp((x3SoftBlur*0.01),0.0,0.92));
  col=mix(col,blurCol,clamp(x3SoftRadius/70.0,0.0,0.92));
  col+=(srcCol-blurCol)*(x3ChromaAngle*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col+=(srcCol-blurCol)*(x3GrainSize)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col+=(srcCol-blurCol)*(x3GrainColor*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col+=(srcCol-blurCol)*(x3GrainAmt2*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col+=(srcCol-blurCol)*(x3Dither*0.01)*0.75*smoothstep(vDetailThr,vDetailThr+0.25,edgeF+0.25);
  col+=max(bloomCol-vec3(vFinGlowThr),vec3(0.0))*(finishGlow*0.01)*0.85*mix(vec3(1.0),cGlow,max(vGlowTintAmt,0.35));
  col+=max(bloomCol-vec3(vFinGlowThr),vec3(0.0))*(x3GlowAmt2*0.01)*0.85*mix(vec3(1.0),cGlow,max(vGlowTintAmt,0.35));
  if(vPosterMix>0.001){
    vec3 q=floor(clamp(col,vec3(0.0),vec3(1.4))*vPosterLevels+0.5)/vPosterLevels;
    col=mix(col,q,clamp(vPosterMix,0.0,1.0));
  }
  if(vGrain>0.001){
    float gFrame=vGrainAnim>0.5?floor(tRaw*max(vGrainSpeed,1.0)):0.0;
    vec2 gp=floor(pPx/max(vGrainSize,0.4))+vec2(gFrame*17.0,vSeed);
    float g=fl_hash(gp)-0.5;
    vec3 gCol=vec3(g);
    if(vGrainChroma>0.001) gCol=vec3(fl_hash(gp)-0.5,fl_hash(gp+31.0)-0.5,fl_hash(gp+57.0)-0.5);
    col+=mix(gCol,vec3(g),1.0-clamp(vGrainChroma,0.0,1.0))*vGrain*0.16;
  }
  if(vVig>0.001){
    vec2 vq=(uv-vec2(0.5))*vec2(mix(1.0,asp,vVigRound),1.0);
    float vig=smoothstep(vVigRad,vVigRad+max(vVigSoft,0.02),length(vq)*1.35);
    col*=1.0-clamp(vVig,0.0,1.0)*vig*0.85;
  }
  // guides / crop (utility character)
  if(vGuideOn>0.5){
    vec2 gq=abs(uv-vec2(0.5));
    float line=max(step(gq.x,0.0012),step(gq.y,0.0012));
    float frame=step(abs(max(gq.x*asp,gq.y)-0.42),0.0016);
    col=mix(col,cGuide,clamp(max(line,frame*0.8),0.0,1.0)*vGuideOpacity);
  }
  float cropMask=1.0;
  if(vCrop>0.001){
    vec2 cq=abs(uv-vec2(0.5));
    cropMask=step(cq.x,0.5-vCrop*0.5)*step(cq.y,0.5-vCrop*0.5);
    if(vBorderMode>0.5) cropMask=mix(cropMask,1.0,0.85);
  }
  // ---- alpha ----
  float flareAlpha=clamp(fx_luma(flareCol)*0.9,0.0,1.0)*clamp(maskGate,0.0,1.0);
  float alphaF=max(baseAlpha,flareAlpha);
  if(vRenderMode>0.5&&vRenderMode<1.5) alphaF=1.0;
  if(vRenderMode>2.5) alphaF=flareAlpha;
  alphaF=mix(alphaF,srcLum,clamp(vAlphaFrom,0.0,1.0));
  alphaF=mix(1.0,alphaF,clamp(vAlphaMix,0.0,1.0));
  alphaF=clamp(pow(clamp(alphaF,0.0,1.0),1.0/max(vAlphaGamma,0.05))*vAlphaGain,0.0,1.0);
  if(abs(vAlphaChoke)>0.01) alphaF=clamp((alphaF-0.5)*(1.0+vAlphaChoke*0.03)+0.5,0.0,1.0);
  alphaF=mix(alphaF,srcAlpha,clamp(vPreserveAlpha,0.0,1.0)*0.85);
  if(vOpacityEnum<0.5) alphaF=1.0;
  if(vPremultFix>0.001) col=mix(col,col/max(alphaF,0.08),clamp(vPremultFix,0.0,1.0)*0.7);
  if(vLayerEdgeFade>0.5){
    float bd=min(min(pPx.x,aurea.region.z-pPx.x),min(pPx.y,aurea.region.w-pPx.y));
    alphaF*=clamp(bd/max(vLayerEdgeFade*resS,1.0),0.0,1.0);
  }
  alphaF*=cropMask;
  col=max(col,vec3(0.0))*vOutputGain;
  // ---- final blend / mix / view ----
  vec4 origP=fx_src(uv);
  vec3 outCol=col; float outAlpha=alphaF;
  if(vBlendMode>0.5){
    vec3 blended=fx_blend(origCol,clamp(col,vec3(0.0),vec3(2.0)),vBlendMode);
    outCol=mix(col,blended,clamp(vBlendAmt,0.0,1.0));
  }
  outCol=mix(origCol,outCol,clamp(vEffectMix,0.0,1.0));
  outAlpha=mix(srcAlpha,outAlpha,clamp(vEffectMix,0.0,1.0));
  outCol=mix(outCol,origCol,clamp(vOrigMix,0.0,1.0));
  outAlpha=mix(outAlpha,srcAlpha,clamp(vOrigMix,0.0,1.0));
  outAlpha*=clamp(vOpacity,0.0,1.0);
  if(vCompareMode>0.5){
    float side=vCompareMode<1.5 ? step(vComparePos,uv.x) : step(vComparePos,uv.x);
    if(vCompareMode>1.5) side=smoothstep(vComparePos-0.002,vComparePos+0.002,uv.x);
    outCol=mix(origCol,outCol,side);
    outAlpha=mix(srcAlpha,outAlpha,side);
    outCol+=vec3(step(abs(uv.x-vComparePos),0.0012))*0.35;
  }
  if(vViewMode>0.5&&vViewMode<1.5){ outCol=origCol; outAlpha=srcAlpha; }
  else if(vViewMode>1.5&&vViewMode<2.5){ outCol=vec3(alphaF); outAlpha=1.0; }
  else if(vViewMode>2.5&&vViewMode<3.5){ outCol=abs(col-origCol)*2.0; outAlpha=1.0; }
  else if(vViewMode>3.5){ outCol=flareCol; outAlpha=max(flareAlpha,0.001); }
  if(vGpuMode>2.5){
    vec3 q=fx_srgb(clamp(outCol,vec3(0.0),vec3(1.0)));
    outCol=fx_lin(floor(q*255.0+0.5)/255.0);
  }else if(vGpuMode>0.5){
    outCol=floor(outCol*1024.0+0.5)/1024.0;
  }
  return vec4(max(outCol,vec3(0.0))*clamp(outAlpha,0.0,1.0),clamp(outAlpha,0.0,1.0));
}
