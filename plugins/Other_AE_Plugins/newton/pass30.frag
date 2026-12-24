// Newton extension pass: Color grade (Ext Color section), Grade Hue
// (Extensions section) and Anim flicker/hue-cycle/strobe. Each group
// applies only while its section is shown; defaults are the identity.
vec3 nw_hue(vec3 c, float a) {
    vec3 k = vec3(0.5773503);
    float cs = cos(a);
    return c * cs + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cs);
}
vec4 aurea_main(vec2 uv) {
    vec4 c = textureLod(t28, uv, 0.0);
    vec3 rgb = c.rgb / max(c.a, 0.0001);
    { /* Show Section is UI visibility only; values always apply */
        rgb = (rgb - v3BlackPoint)
            / max(v3WhitePoint - v3BlackPoint, 0.05);
        rgb = rgb * vec3(v3GainR, v3GainG, v3GainB)
            + vec3(v3LiftR, v3LiftG, v3LiftB)
            * (1.0 - clamp(rgb, vec3(0.0), vec3(1.0)));
        rgb = pow(max(rgb, vec3(0.0)),
                  vec3(1.0) / max(vec3(v3GammaR, v3GammaG, v3GammaB),
                                  vec3(0.05)));
        float luma = aurea_luma(max(rgb, vec3(0.0)));
        float sat = max(rgb.r, max(rgb.g, rgb.b))
                  - min(rgb.r, min(rgb.g, rgb.b));
        rgb = mix(vec3(luma), rgb,
                  1.0 + v3Vibrance * 0.01 * (1.0 - clamp(sat, 0.0, 1.0)));
        float shW = (1.0 - clamp(luma, 0.0, 1.0));
        rgb = mix(rgb, v3ShadowTint.rgb * (0.25 + luma * 1.6),
                  shW * shW * v3ShadowTintAmt * 0.005);
        float hiW = clamp(luma, 0.0, 1.0);
        rgb = mix(rgb, v3HighTint.rgb * (0.35 + luma),
                  hiW * hiW * v3HighTintAmt * 0.005);
        if (v3SoftClip > 0.001) {
            float knee = 1.0 - v3SoftClip * 0.5;
            vec3 excess = max(rgb - knee, vec3(0.0));
            rgb -= excess * excess / max((excess + v3SoftClip), 1e-6) * 0.5;
        }
    }
    if (abs(gradeHue) > 0.0001)
        rgb = nw_hue(rgb, gradeHue);
    { /* Show Section is UI visibility only; values always apply */
        float t = aurea.time.x;
        if (abs(v3HueCycle) > 0.01)
            rgb = nw_hue(rgb, v3HueCycle * 0.0174533 * t);
        if (v3Flicker > 0.01) {
            float n = aurea_hash(vec2(floor(t * v3FlickerSpeed),
                                      v3AnimSeed * 0.913));
            rgb *= 1.0 + (n - 0.5) * 2.0 * v3Flicker * 0.01;
        }
        if (v3Strobe > 0.01) {
            float gate = fract(t * v3StrobeRate) < 0.5
                       ? 1.0 : 1.0 - v3Strobe * 0.01;
            rgb *= gate;
            c.a *= mix(1.0, gate, 0.5);
        }
    }
    return vec4(max(rgb, vec3(0.0)) * c.a, c.a);
}
