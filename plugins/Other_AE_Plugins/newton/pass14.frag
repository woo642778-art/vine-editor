// Newton bodies from GPU sim state (slim: compute 2048 instr cap).
vec4 nw_body(vec4 acc, uint idx, vec2 px, vec2 res, float t, float ground) {
    float fi = float(idx);
    if (fi >= bodyCount) return acc;
    vec4 sim = vec4(spawnPoint.x * 1.7778 + (fi / max(bodyCount - 1.0, 1.0) - 0.5) * spawnWidth / 1080.0, spawnPoint.y + sin(t * 1.3 + fi) * 0.03, 0.0, 0.0);
    vec4 spin = vec4(0.0, 0.0, 0.0, 0.9);
    vec4 aux = vec4(bodySize * 0.5 / 1080.0, 0.0, bodyShape < 0.5 ? floor(fract(fi * 4.0) * 2.99) : bodyShape - 1.0, 0.5);
#if AUREA_COMPUTE_VALID
    sim = aurea_load_bodies(idx); spin = aurea_load_spin(idx); aux = aurea_load_aux(idx);
#endif
    if (spin.w < 0.01) return acc;
    vec2 pos = vec2(sim.x / 1.7778 * res.x, sim.y * res.y);
    if (ntGravityCapture > 0.5 && ntGravityInherit_connected)
        pos.y += (aurea_luma(textureLod(ntGravityInherit, pos / res, 0.0).rgb) - 0.5) * ntGravityCapture * 0.6;
    float rad = max(aux.x * res.y, 1.0);
    if (shadowAmount > 0.5 && containerMode < 2.5) {
        float h = clamp((ground - pos.y) / res.y, 0.0, 1.0);
        vec2 sd = (px - vec2(pos.x + 26.0 * h, ground + rad * 0.16)) / vec2(rad * (1.05 + h * 0.8), rad * 0.30 + 14.0);
        float d2 = dot(sd, sd);
        if (d2 < 9.0 + quality * 16.0) {
            float sh = (1.0 / (1.0 + d2 * 1.6)) * (1.0 - h * 0.75) * spin.w * shadowAmount * 0.01;
            acc.rgb *= 1.0 - sh * 0.85; acc.a = max(acc.a, sh);
        }
    }
    vec2 delta = px - pos;
    float blurA = 1.0;
    if (ntMotionBlurBodies > 0.5) {
        vec2 velPx = sim.zw * res.y; float spd = length(velPx);
        if (spd > 1.0) {
            vec2 dir = velPx / max(spd, 1e-6);
            float stretch = 1.0 + min(spd * 0.0016, 1.2);
            float par = dot(delta, dir);
            delta = dir * (par / stretch) + (delta - dir * par);
            blurA = 1.0 / max(sqrt(max(stretch, 0.0)), 1e-6);
        }
    }
    if (dot(delta, delta) > rad * rad * 2.1) return acc;
    float cs = cos(spin.x), sn = sin(spin.x);
    vec2 local = vec2(cs * delta.x + sn * delta.y, -sn * delta.x + cs * delta.y);
    local /= vec2(1.0 + spin.z * 0.55, max(1.0 - spin.z, 0.35));
    int shape = int(floor(aux.z + 0.5));
    if (ntConvexHull > 0.5) shape = 2;
    float sdf;
    if (shape == 1) {
        float cr = rad * 0.22 * clamp(2.0 / max(ntMeshPrecision, 0.5), 0.35, 2.5);
        vec2 d = abs(local) - vec2(rad * (aux.y == 1.0 ? 1.55 : 0.92), rad * 0.78) + cr;
        sdf = length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - cr;
    } else if (shape == 2) {
        float seg = 6.2831853 / (4.0 + ntMeshPrecision);
        float a = mod(atan(local.y, local.x), seg) - seg * 0.5;
        sdf = cos(a) * length(local) - rad * (ntConvexHull > 0.5 ? 0.96 : 0.88);
    } else sdf = length(local) - rad;
    float aa = 1.0 - smoothstep(-1.2, 1.2, sdf);
    if (aa < 0.003) return acc;
    float hue = fract(fi * 0.618034 + seed * 0.1731);
    vec3 col = 0.55 + 0.45 * cos(6.2831853 * (hue + vec3(0.0, 0.33, 0.67)));
    col = col * col * 1.2 + 0.05;
    float pal = floor(colorPalette + 0.5);
    col = mix(col, mix(vec3(0.85,0.18,0.05), vec3(0.16,0.03,0.36), hue), step(0.5,pal)*step(pal,1.5));
    col = mix(col, mix(vec3(0.01,0.52,0.70), vec3(0.01,0.05,0.45), hue), step(1.5,pal)*step(pal,2.5));
    col = mix(col, vec3(mix(0.02,0.82,hue)), step(2.5,pal)*step(pal,3.5));
    col *= 1.0 + 0.4 * step(3.5,pal) * step(pal,4.5);
    col = mix(col, mix(colorA.rgb, colorB.rgb, hue), step(4.5,pal));
    if (aux.y == 5.0) col = mix(col, vec3(0.10), smoothstep(2.2, 3.4, t - fi * spawnStagger));
    vec2 ln = local / rad;
    if (bodyShape > 2.5 && bodyShape < 3.5) {
        vec2 suv = vec2(fract(fi*0.37+seed*0.11), fract(fi*0.53+0.21)) * 0.55 + (ln*0.5+0.5)*0.42;
        col = mix(col, aurea_unpremultiply(textureLod(aurea_source, clamp(suv,vec2(0.01),vec2(0.99)),0.0)).rgb, 0.92);
    }
    float gloss = glossAmount * 0.01;
    col *= mix(1.0, clamp(0.72 - ln.y * 0.38, 0.35, 1.25), gloss);
    float spec = max(0.0, 1.0 - length(ln - vec2(-0.34,-0.42)) * 1.9);
    col += vec3(spec * spec * gloss * 0.55);
    if (outlineWidth > 0.1) col = mix(col, vec3(0.006,0.008,0.012), smoothstep(-outlineWidth-1.0,-outlineWidth+1.0,sdf));
    float pv = floor(ntPreviewMode + 0.5);
    if (pv > 0.5) {
        float wire = 1.0 - smoothstep(0.8, 2.0, abs(sdf));
        float mesh = step(pv,1.5) * (1.0 - smoothstep(0.40,0.5,max(abs(fract(local.x/14.0)-0.5),abs(fract(local.y/14.0)-0.5)))) * step(sdf,0.0);
        float ink = max(wire * step(pv,2.5), mesh * 0.75);
        float ax = step(2.5,pv)*step(pv,3.5)*step(sdf,0.0);
        col = mix(col * (0.30 + 0.35*step(3.5,pv)), ntBodyColor.rgb, clamp(ink + 0.35*step(3.5,pv),0.0,1.0));
        col = mix(col, vec3(0.90,0.15,0.10), ax * (1.0 - smoothstep(1.0,2.2,abs(local.y))));
        col = mix(col, vec3(0.10,0.85,0.25), ax * (1.0 - smoothstep(1.0,2.2,abs(local.x))));
        aa = clamp(max(aa * (0.20 + 0.55*step(3.5,pv)), ink), 0.0, 1.0);
    }
    float a = aa * spin.w * blurA;
    return vec4(col * a + acc.rgb * (1.0 - a), a + acc.a * (1.0 - a));
}

vec4 aurea_main(vec2 uv) {
    vec2 res = aurea.region.zw;
    vec2 px = uv * res;
    float t = mod(aurea.time.x, max(loopDuration, 0.5));
    float ground = groundLevel * 0.01 * res.y;
    vec4 acc = textureLod(t12, uv, 0.0);
    acc = nw_body(acc, 24u, px, res, t, ground);
    acc = nw_body(acc, 25u, px, res, t, ground);
    return acc;
}
