// Newton ground + water backdrop (own pass for instruction budget).
vec4 aurea_main(vec2 uv) {
    float t = mod(aurea.time.x, max(loopDuration, 0.5));
    vec2 res = aurea.region.zw;
    vec2 px = uv * res;
    float ground = groundLevel * 0.01 * res.y;
    vec4 acc = vec4(0.0);
    if (containerMode < 2.5) {
        float g = smoothstep(ground - 1.0, ground + 1.0, px.y);
        float fade = exp(-(px.y - ground) / max(res.y * 0.16, 1.0));
        acc = vec4(vec3(0.024, 0.028, 0.044) * g * fade, g * 0.85 * fade);
        float edge = exp(-abs(px.y - ground) * 0.35);
        acc.rgb += vec3(edge * 0.10);
        acc.a = max(acc.a, edge * 0.5);
    }
    float waterAmt = max(buoyancyAmount,
                         ntWaterSurface > 0.5 ? 55.0 : 0.0);
    if (waterAmt > 0.5) {
        float lvl = ntWaterSurface > 0.5 ? ntWaterSurface : buoyancyLevel;
        float water = lvl * 0.01 * res.y
                    + sin(px.x * 0.02 + t * 2.4) * 3.0;
        float w = smoothstep(water - 1.5, water + 1.5, px.y);
        float dens = clamp(0.6 + 0.4 * ntWaterDensity, 0.2, 1.6);
        acc.rgb = mix(acc.rgb, vec3(0.012, 0.16, 0.38) * 0.55,
                      w * 0.55 * dens);
        acc.a = max(acc.a, w * 0.55 * dens);
        acc.rgb += vec3(0.7, 0.9, 1.0)
                 * exp(-abs(px.y - water) * 0.22) * 0.35;
    }
    if (ntWallLeft > 0.5) {
        float e = exp(-abs(px.x - ntWallLeft * 0.005 * res.x) * 0.30);
        acc.rgb += vec3(0.55, 0.65, 0.85) * e * 0.35;
        acc.a = max(acc.a, e * 0.6);
    }
    if (ntWallRight > 0.5) {
        float e = exp(-abs(px.x - (1.0 - ntWallRight * 0.005) * res.x)
                      * 0.30);
        acc.rgb += vec3(0.55, 0.65, 0.85) * e * 0.35;
        acc.a = max(acc.a, e * 0.6);
    }
    if (ntGravityCapture > 0.5 && ntGravityInherit_connected) {
        vec4 g = textureLod(ntGravityInherit, uv, 0.0);
        acc.rgb += g.rgb * ntGravityCapture * 0.002;
        acc.a = max(acc.a, g.a * ntGravityCapture * 0.003);
    }
    return acc;
}
