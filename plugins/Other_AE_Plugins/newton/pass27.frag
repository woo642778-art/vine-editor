// Newton extension pass: Transform + Anim wiggle. Applies only while its
// section is shown (visible_if gate); defaults are the identity transform.
vec2 nw_rot(vec2 p, float a) {
    float c = cos(a), s = sin(a);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
vec4 aurea_main(vec2 uv) {
    vec2 res = aurea.region.zw;
    float aspect = res.x / max(res.y, 1.0);
    vec2 p = uv - vec2(0.5);
    p.x *= aspect;
    float wigRot = 0.0;
    float wigScale = 1.0;
    { /* Show Section is UI visibility only; values always apply */
        float ph = aurea.time.x * v3WiggleSpeed * 6.2831853
                 + v3AnimSeed * 1.37;
        p -= vec2(sin(ph), cos(ph * 1.31)) * v3WigglePos
           / max(res.y, 1.0);
        wigRot = v3WiggleRot * sin(ph * 0.83);
        wigScale = 1.0 + v3WiggleScale * 0.01 * sin(ph * 1.13);
    }
    { /* Show Section is UI visibility only; values always apply */
        p -= (v3Offset - vec2(0.5)) * vec2(aspect, 1.0);
        p = nw_rot(p, -(v3Rotation + wigRot));
        p /= max(vec2(v3Scale, v3ScaleY) * 0.01 * wigScale, 1e-6);
        int flip = int(floor(v3Flip + 0.5));
        if (flip == 1 || flip == 3) p.x = -p.x;
        if (flip == 2 || flip == 3) p.y = -p.y;
        float r = length(p);
        if (abs(v3Swirl) > 0.0001) {
            float sr = max(v3SwirlRadius * 0.01, 0.02);
            p = nw_rot(p, -v3Swirl * exp(-r * r / (2.0 * sr * sr)));
            r = length(p);
        }
        p *= 1.0 + v3Lens * 0.01 * (r * r * 1.6 - 0.4);
        if (v3Kaleido > 1.5) {
            float seg = 6.2831853 / max(v3Kaleido, 1e-6);
            float ang = atan(p.y, p.x) + v3KaleidoAngle;
            ang = abs(mod(ang, (seg) + 1e-6) - seg * 0.5) - v3KaleidoAngle;
            p = vec2(cos(ang), sin(ang)) * length(p);
        }
        if (v3Polar > 0.01) {
            vec2 pol = vec2((atan(p.y, p.x) / 6.2831853) * aspect,
                            length(p) * 1.4 - 0.5);
            p = mix(p, pol, v3Polar * 0.01);
        }
    }
    p.x /= aspect;
    vec2 suv = p + vec2(0.5);
    { /* Show Section is UI visibility only; values always apply */
        int tile = int(floor(v3Tile + 0.5));
        if (tile == 1) suv = fract(suv);
        else if (tile == 2) suv = 1.0 - abs(1.0 - mod(suv, 2.0));
        else if (tile == 3) suv = clamp(suv, vec2(0.001), vec2(0.999));
    }
    return textureLod(t25, suv, 0.0);
}
