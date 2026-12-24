// Newton extension pass: Detail (sharpen/clarity/texture/edges/fringe).
// Gated by its Show Section toggle; zero amounts are the identity.
vec4 aurea_main(vec2 uv) {
    vec4 c = textureLod(t26, uv, 0.0);
    vec2 texel = 1.0 / max(aurea.region.zw, vec2(1.0));
    vec2 o1 = texel * v3SharpenRadius;
    vec4 blurS = (textureLod(t26, uv + vec2(o1.x, 0.0), 0.0)
                + textureLod(t26, uv - vec2(o1.x, 0.0), 0.0)
                + textureLod(t26, uv + vec2(0.0, o1.y), 0.0)
                + textureLod(t26, uv - vec2(0.0, o1.y), 0.0)) * 0.25;
    vec2 o2 = texel * max(v3SharpenRadius * 4.0, 6.0);
    vec4 blurL = (textureLod(t26, uv + vec2(o2.x, 0.0), 0.0)
                + textureLod(t26, uv - vec2(o2.x, 0.0), 0.0)
                + textureLod(t26, uv + vec2(0.0, o2.y), 0.0)
                + textureLod(t26, uv - vec2(0.0, o2.y), 0.0)) * 0.25;
    vec3 detail = c.rgb - blurS.rgb;
    float luma = aurea_luma(max(c.rgb, vec3(0.0)));
    float mid = 1.0 - abs(clamp(luma, 0.0, 1.0) * 2.0 - 1.0);
    c.rgb += detail * (v3Sharpen * 0.01
             + v3Texture * 0.01 * (0.35 + 0.65 * mid));
    c.rgb += (c.rgb - blurL.rgb) * v3Clarity * 0.01 * (0.25 + 0.75 * mid);
    c.a = clamp(c.a + (c.a - blurS.a) * v3Sharpen * 0.005, 0.0, 1.0);
    float edge = clamp(length(detail) * 3.0, 0.0, 1.0);
    c.rgb *= 1.0 - v3EdgeDarken * 0.01 * edge;
    c.rgb = mix(c.rgb, vec3(max(c.a, 0.001)),
                v3EdgeLighten * 0.01 * edge * 0.5);
    if (v3ChromaFringe > 0.01) {
        vec2 dir = (uv - vec2(0.5)) * 2.0;
        vec2 fo = dir * v3ChromaFringe * texel;
        c.r = textureLod(t26, uv + fo, 0.0).r;
        c.b = textureLod(t26, uv - fo, 0.0).b;
    }
    return vec4(max(c.rgb, vec3(0.0)), c.a);
}
