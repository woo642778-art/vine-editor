// Newton extension pass: Glow + Halation (Ext Detail section) and the
// Finish Bloom radius blur (Extensions section). Zero amounts = identity.
vec4 aurea_main(vec2 uv) {
    vec4 c = textureLod(t27, uv, 0.0);
    vec2 texel = 1.0 / max(aurea.region.zw, vec2(1.0));
    vec3 add = vec3(0.0);
    if ((v3GlowAmt2 > 0.01 || v3Halation > 0.01)) {
        vec2 o = texel * v3GlowRadius2;
        vec2 d = o * 0.7071;
        vec4 blur = (textureLod(t27, uv + vec2(o.x, 0.0), 0.0)
                   + textureLod(t27, uv - vec2(o.x, 0.0), 0.0)
                   + textureLod(t27, uv + vec2(0.0, o.y), 0.0)
                   + textureLod(t27, uv - vec2(0.0, o.y), 0.0)
                   + textureLod(t27, uv + d, 0.0)
                   + textureLod(t27, uv - d, 0.0)
                   + textureLod(t27, uv + vec2(d.x, -d.y), 0.0)
                   + textureLod(t27, uv + vec2(-d.x, d.y), 0.0)) * 0.125;
        float w = smoothstep(v3GlowThr2, v3GlowThr2 + 0.30,
                             aurea_luma(max(blur.rgb, vec3(0.0))));
        vec3 bright = blur.rgb * w;
        add += bright * v3GlowTint.rgb * v3GlowAmt2 * 0.01;
        float wh = smoothstep(v3GlowThr2 * 0.7, v3GlowThr2 * 0.7 + 0.30,
                              aurea_luma(max(blur.rgb, vec3(0.0))));
        add += blur.rgb * wh * vec3(1.0, 0.35, 0.12)
             * v3Halation * 0.01;
    }
    if (bloomAmount > 0.01 && bloomRadius > 0.01) {
        vec2 o = texel * bloomRadius;
        vec4 blur = (textureLod(t27, uv + vec2(o.x, 0.0), 0.0)
                   + textureLod(t27, uv - vec2(o.x, 0.0), 0.0)
                   + textureLod(t27, uv + vec2(0.0, o.y), 0.0)
                   + textureLod(t27, uv - vec2(0.0, o.y), 0.0)) * 0.25;
        add += max(blur.rgb - bloomThreshold * 0.01, vec3(0.0))
             * bloomAmount * 0.008;
    }
    c.rgb += add;
    c.a = clamp(c.a + aurea_luma(max(add, vec3(0.0))) * 0.5, 0.0, 1.0);
    return c;
}
