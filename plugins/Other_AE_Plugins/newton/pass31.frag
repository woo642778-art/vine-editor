// Newton extension pass: Masking (matte layer + background layer).
// Gated by its Show Section toggle; no connected layers = identity.
float nw_matte_val(vec2 uv) {
    vec4 m = textureLod(v3Matte, uv, 0.0);
    int use = int(floor(v3MatteUse + 0.5));
    if (use == 1) return m.a;
    if (use == 2) return m.r;
    if (use == 3) return m.g;
    if (use == 4) return m.b;
    return aurea_luma(max(m.rgb, vec3(0.0)));
}
vec4 aurea_main(vec2 uv) {
    vec4 c = textureLod(t29, uv, 0.0);
    vec2 texel = 1.0 / max(aurea.region.zw, vec2(1.0));
    if (v3Matte_connected) {
        float v = nw_matte_val(uv);
        if (abs(v3MatteChoke) > 0.5) {
            vec2 o = texel * abs(v3MatteChoke);
            float a = nw_matte_val(uv + vec2(o.x, 0.0));
            float b = nw_matte_val(uv - vec2(o.x, 0.0));
            float d = nw_matte_val(uv + vec2(0.0, o.y));
            float e = nw_matte_val(uv - vec2(0.0, o.y));
            v = v3MatteChoke > 0.0 ? min(v, min(min(a, b), min(d, e)))
                                   : max(v, max(max(a, b), max(d, e)));
        }
        if (v3MatteFeather > 0.5) {
            vec2 o = texel * v3MatteFeather;
            float avg = (nw_matte_val(uv + vec2(o.x, 0.0))
                       + nw_matte_val(uv - vec2(o.x, 0.0))
                       + nw_matte_val(uv + vec2(0.0, o.y))
                       + nw_matte_val(uv - vec2(0.0, o.y))) * 0.25;
            v = mix(v, avg, 0.75);
        }
        if (v3MatteInvert > 0.5) v = 1.0 - v;
        v = mix(1.0, clamp(v, 0.0, 1.0), v3MatteOpacity * 0.01);
        int comb = int(floor(v3CombineMasks + 0.5));
        float aNew = comb == 1 ? min(c.a, v)
                   : comb == 2 ? c.a * (1.0 - v)
                   : comb == 3 ? abs(c.a - v) : c.a * v;
        c.rgb *= clamp(aNew / max(c.a, 0.0001), 0.0, 2.0);
        c.a = clamp(aNew, 0.0, 1.0);
    }
    if (v3Background_connected) {
        vec4 bg = textureLod(v3Background, uv, 0.0);
        if (v3BgBlur > 0.5) {
            vec2 o = texel * v3BgBlur;
            bg = (bg + textureLod(v3Background, uv + vec2(o.x, 0.0), 0.0)
                     + textureLod(v3Background, uv - vec2(o.x, 0.0), 0.0)
                     + textureLod(v3Background, uv + vec2(0.0, o.y), 0.0)
                     + textureLod(v3Background, uv - vec2(0.0, o.y), 0.0))
               * 0.2;
        }
        bg.rgb *= v3BgBrightness * 0.01;
        float bgA = clamp(bg.a * v3BgOpacity * 0.01, 0.0, 1.0);
        vec3 bgPremult = bg.rgb / max(bg.a, 0.0001) * bgA;
        int blend = int(floor(v3BgBlend + 0.5));
        if (blend == 1) {           // Over Result
            c = vec4(bgPremult + c.rgb * (1.0 - bgA),
                     bgA + c.a * (1.0 - bgA));
        } else if (blend == 2) {    // Screen
            c.rgb = c.rgb + bgPremult - c.rgb * bgPremult;
            c.a = max(c.a, bgA);
        } else if (blend == 3) {    // Add
            c.rgb += bgPremult;
            c.a = max(c.a, bgA);
        } else {                    // Under Result
            c = vec4(c.rgb + bgPremult * (1.0 - c.a),
                     c.a + bgA * (1.0 - c.a));
        }
    }
    return vec4(max(c.rgb, vec3(0.0)), clamp(c.a, 0.0, 1.0));
}
