// Newton joint links for pairs 12-13, 14-15.

// Lean joint link draw, 2 pairs per pass.
vec4 nw_joint(vec4 acc, uint idx, vec2 px, vec2 res) {
    float fi = float(idx);
    bool pvJoints = ntPreviewMode > 3.5 && ntPreviewMode < 4.5;
    if ((jointType < 0.5 && !pvJoints) || fi + 1.0 >= bodyCount)
        return acc;
    vec4 ja = vec4(0.0), jb = vec4(0.0);
    float aA = 0.9, bA = 0.9, aR = bodySize * 0.5, bR = bodySize * 0.5;
#if AUREA_COMPUTE_VALID
    ja = aurea_load_bodies(idx);
    jb = aurea_load_bodies(idx + 1u);
    aA = aurea_load_spin(idx).w;
    bA = aurea_load_spin(idx + 1u).w;
    aR = aurea_load_aux(idx).x * res.y;
    bR = aurea_load_aux(idx + 1u).x * res.y;
#endif
    if (aA < 0.05 || bA < 0.05) return acc;
    vec2 pa = vec2(ja.x / 1.7778 * res.x, ja.y * res.y);
    vec2 pb = vec2(jb.x / 1.7778 * res.x, jb.y * res.y);
    int joint = int(floor(jointType + 0.5));
    if (joint != 6 && (px.x < min(pa.x, pb.x) - 18.0
        || px.x > max(pa.x, pb.x) + 18.0
        || px.y < min(pa.y, pb.y) - 18.0
        || px.y > max(pa.y, pb.y) + 18.0)) return acc;
    vec2 ba = pb - pa;
    float len = max(length(ba), 1.0);
    float hh = clamp(dot(px - pa, ba) / (len * len), 0.0, 1.0);
    float d = length(px - pa - ba * hh);
    float w = (joint == 5 ? 8.4 : joint == 2 ? 2.8 : 3.5)
            * (1.0 + (ntWeldFlex - 15.0) * 0.01);
    if (joint == 2) {  // spring zigzag
        vec2 axis = ba / len;
        float along = dot(px - pa, axis);
        float perp = dot(px - pa, vec2(-axis.y, axis.x));
        d = (along < 0.0 || along > len) ? 1e4
            : abs(perp - sin(along / len * 40.0) * 9.1);
    }
    float line = (1.0 - smoothstep(w * 0.5, w * 0.5 + 1.4, d))
               * min(aA, bA);
    if (joint == 3)  // pivot hub
        line = max(line, 1.0 - smoothstep(5.6, 7.0,
                   length(px - (pa + pb) * 0.5)));
    if (joint == 6) {  // blob metaball bridge
        vec2 da = (px - pa) / max(aR * 1.5, 1.0);
        vec2 db = (px - pb) / max(bR * 1.5, 1.0);
        float f = 1.0 / (1.0 + dot(da, da) * 2.2)
                + 1.0 / (1.0 + dot(db, db) * 2.2);
        float thr = 0.62 - ntBlobVolume * 0.0025;  // 80 = shipped bridge
        line = smoothstep(thr - 0.20, thr, f) * 0.85;
    }
    vec3 jcol = pvJoints ? ntJointColor.rgb : vec3(0.82, 0.85, 0.90);
    acc.rgb = mix(acc.rgb, jcol * line, line);
    acc.a = max(acc.a, line);
    return acc;
}

vec4 aurea_main(vec2 uv) {
    vec2 res = aurea.region.zw;
    vec4 acc = textureLod(t19, uv, 0.0);
    acc = nw_joint(acc, 12u, uv * res, res);
    acc = nw_joint(acc, 14u, uv * res, res);
    return acc;
}
