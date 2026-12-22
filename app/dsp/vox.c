/* SPDX-License-Identifier: MPL-2.0 */
/* FREETEKNO VOX: the voice player (vox.h) */
#include "vox.h"
#include "brk.h"

static const int16_t VSTEP[89] = {7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60,
    66, 73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408, 449, 494, 544, 598,
    658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066, 2272, 2499, 2749, 3024, 3327, 3660, 4026,
    4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350,
    22385, 24623, 27086, 29794, 32767};
static const int8_t VADJ[8] = {-1, -1, -1, -1, 2, 4, 6, 8};

static const uint8_t *vd;                /* the voice: its ADPCM, length, rate, slices, bars, each slice's decoder state */
static uint32_t v_len, v_rate, v_ns, v_bars = 2u;
static uint32_t v_sl[VOX_SLICES + 1];
static int16_t v_pred[VOX_SLICES];
static uint8_t v_idx[VOX_SLICES];
/* a measured voice (its BPM, each slice's 16th at it): 0 none, the slices then shared evenly over its bars */
static float v_bpm;
static int8_t v_at[VOX_LOOP_MAX];        /* the slice starting on each 16th of its loop, -1 none */
static uint8_t v_p16[VOX_SLICES];        /* each slice's 16ths (to the next one's) */
static volatile uint32_t v_gen;          /* (bumped by vox_set: the render drops voices of an older one) */

/* The stretch: a voice at another tempo than its own keeps its pitch by grains. A scout reads the slice at the tempo's
 * speed (its own BPM to the track's), decoding as it goes; every VG_HOP samples a grain begins where the scout is (its
 * decoder's state copied: ADPCM reads forwards only, so a grain can only begin where a decoder stands) and reads on at
 * the pitch's speed for VG_LEN samples under a Hann window; two at a time, half a grain apart, sum to 1. The slice's
 * first grain begins at its window's top, so its attack is heard whole. */
#define VG_LEN 1764u                     /* a grain: 40 ms */
#define VG_HOP (VG_LEN / 2u)
#define VG_COS 0.9999936564536084f       /* (the window's step: 2 pi / VG_LEN, turned each sample) */
#define VG_SIN 0.003561888900953216f
typedef struct {
    uint32_t at, left;                   /* the next sample to decode; the samples it has left */
    int32_t pred, idx;
    float s0, s1, fr, c, s;              /* two samples, between them; the window's cos and sin (w = (1 - c) / 2) */
    uint8_t on;
} vg_t;
typedef struct {
    uint32_t gen, end;                   /* where the slice stops */
    int32_t k;
    int32_t left;                        /* the GATE: samples before it closes, -1 open */
    float g, gt, gd;                     /* the gain, its target and step */
    uint8_t on, gran;                    /* stretched by grains (else h[0] alone reads it, at the pitch's speed) */
    vg_t h[2];
    uint32_t sat, hc;                    /* the scout: its next sample, the samples since the last grain began */
    int32_t spred, sidx, slast;
    float spos;                          /* where the slice is at the tempo (in its samples) */
} vv_t;
static vv_t vv[2];
static uint32_t vv_last;                 /* the voice begun last */
static volatile int32_t q_key = -1, q_up = -1;   /* a press waiting for the render (slice), its count; a release */
static volatile uint32_t q_n, q_up_n;
static uint32_t r_n, r_up_n;
static volatile float p_lvl = 0.8f, p_ratio = 1.0f, p_gate = 1.0f;
static volatile uint32_t p_mode;
static volatile int32_t s_slice = -1;
static volatile float s_pos;
static float r_rs = 1.0f, r_rp = 1.0f;   /* the render's: the scout's and the grains' speeds (the voice's samples a sample) */
/* the render's own: the key held (-1 none), waiting for the next 16th (pend), the 16ths since it began; the clock */
static int32_t r_key = -1, r_pend = -1;
static uint32_t r_kst, r_step = 0xFFFFFFFFu, r_seq = 0xFFFFFFFFu;
static int r_play;

static int32_t vdec(int32_t *pred, int32_t *idx, uint32_t i)   /* sample i's nibble, the decoder moved on */
{
    uint32_t code = vd[i >> 1] >> ((i & 1u) * 4u) & 15u;
    int32_t st = VSTEP[*idx], diff = st >> 3;
    if (code & 4u)
        diff += st;
    if (code & 2u)
        diff += st >> 1;
    if (code & 1u)
        diff += st >> 2;
    *pred += code & 8u ? -diff : diff;
    *pred = *pred < -32768 ? -32768 : *pred > 32767 ? 32767 : *pred;
    *idx += VADJ[code & 7u];
    *idx = *idx < 0 ? 0 : *idx > 88 ? 88 : *idx;
    return *pred;
}

void vox_set(const uint8_t *adpcm, uint32_t len, uint32_t rate, const uint32_t *slice, uint32_t nslices, uint32_t bars,
             uint32_t bpm_x100, const uint32_t *steps)
{
    uint32_t k, i, loop;
    int32_t pred = 0, idx = 0;
    vd = 0;
    v_gen++;
    if (!adpcm || !len || !rate || !nslices || nslices > VOX_SLICES)
        return;
    for (k = 0; k <= nslices; k++)
        v_sl[k] = slice[k] > len ? len : slice[k];
    v_sl[nslices] = len;
    vd = adpcm;                          /* (vdec reads it: the states first, then the voice handed over) */
    for (k = 0, i = 0; k < nslices; k++) {   /* each slice's decoder state where it begins */
        while (i < v_sl[k])
            (void)vdec(&pred, &idx, i++);
        v_pred[k] = (int16_t)pred;
        v_idx[k] = (uint8_t)idx;
    }
    vd = 0;
    v_len = len;
    v_rate = rate;
    v_ns = nslices;
    v_bars = bars >= 1u && bars <= 16u ? bars : 2u;   /* (a long voice: up to 16 bars) */
    loop = v_bars * 16u;
    v_bpm = 0.0f;
    for (i = 0; i < VOX_LOOP_MAX; i++)
        v_at[i] = -1;
    if (bpm_x100 >= 4000u && bpm_x100 <= 40000u && steps && nslices <= 16u) {   /* measured: each slice on its 16th */
        uint32_t total = (uint32_t)((float)len * (float)bpm_x100 / (1500.0f * (float)rate) + 0.5f);
        for (k = 0; k < nslices; k++) {
            uint32_t st = steps[k], nx = k + 1u < nslices ? steps[k + 1u] : (total > st ? total : st + 1u);
            if (k && st <= steps[k - 1u])
                break;                   /* (not in order: as a voice of old) */
            if (st < loop && v_at[st] < 0)
                v_at[st] = (int8_t)k;
            v_p16[k] = (uint8_t)(nx > st ? (nx - st > 255u ? 255u : nx - st) : 1u);
        }
        if (k == nslices)
            v_bpm = (float)bpm_x100 * 0.01f;
        else
            for (i = 0; i < VOX_LOOP_MAX; i++)
                v_at[i] = -1;
    }
    vd = adpcm;
    v_gen++;
}
float vox_bpm(void) { return v_bpm; }

void vox_key(int32_t k, int on)
{
    if (on) {
        q_key = k;
        q_n++;
    } else {
        q_up = k;
        q_up_n++;
    }
}
void vox_stop(void) { v_gen++; }
void vox_params(float level, float pitch, uint32_t mode, float gate)
{
    float r = 1.0f, p = pitch < -24.0f ? -24.0f : pitch > 24.0f ? 24.0f : pitch;
    while (p >= 1.0f) { r *= 1.059463094f; p -= 1.0f; }
    while (p <= -1.0f) { r *= 0.943874313f; p += 1.0f; }
    p_lvl = level < 0.0f ? 0.0f : level > 1.0f ? 1.0f : level;
    p_ratio = r;
    p_mode = mode < VOX_MODES ? mode : 0u;
    p_gate = gate < 0.05f ? 0.05f : gate > 1.0f ? 1.0f : gate;
}
int32_t vox_slice(void) { return s_slice; }
#ifdef __EMSCRIPTEN__                    /* (the emulator's tests: each slice's start, in samples since boot) */
static uint32_t t_clk, t_off, t_n, t_at[64];
static int32_t t_k[64];
static uint32_t t_st[64], t_cur;
__attribute__((used, visibility("default"))) uint32_t web_vox_trig_step(uint32_t i) { return t_st[i & 63u]; }
__attribute__((used, visibility("default"))) uint32_t web_vox_trig_n(void) { return t_n; }
__attribute__((used, visibility("default"))) uint32_t web_vox_trig_at(uint32_t i) { return t_at[i & 63u]; }
__attribute__((used, visibility("default"))) int32_t web_vox_trig_k(uint32_t i) { return t_k[i & 63u]; }
__attribute__((used, visibility("default"))) float web_vox_gran(void) { return vv[vv_last].on && vv[vv_last].gran ? r_rs / r_rp : 0.0f; }
#define T_TRIG(k) (t_at[t_n & 63u] = t_clk + t_off, t_st[t_n & 63u] = t_cur, t_k[t_n++ & 63u] = (k))
#define T_OFF(o) (t_off = (o), t_cur = step)
#define T_CLK(n) (t_clk += (n), t_off = 0u)
#else
#define T_TRIG(k) ((void)0)
#define T_OFF(o) ((void)0)
#define T_CLK(n) ((void)0)
#endif
float vox_pos(void) { return s_pos; }

static void v_fade(vv_t *v, uint32_t over)
{
    v->gt = 0.0f;
    v->gd = (v->g > 0.0f ? v->g : 1.0f) / (float)over;
}
/* a head reading from the decoder's state given: its sample before (s0), where between it and the next (fr) */
static void g_begin(vv_t *v, vg_t *h, uint32_t at, int32_t pred, int32_t idx, int32_t s0, float fr, int top, uint32_t left)
{
    h->at = at;
    h->pred = pred;
    h->idx = idx;
    h->s0 = (float)s0 * (1.0f / 32768.0f);
    h->s1 = h->at < v->end ? (float)vdec(&h->pred, &h->idx, h->at++) * (1.0f / 32768.0f) : 0.0f;
    h->fr = fr < 0.0f ? 0.0f : fr >= 1.0f ? 0.999f : fr;
    h->c = top ? -1.0f : 1.0f;
    h->s = 0.0f;
    h->left = left;
    h->on = 1u;
}
/* slice k in the other voice, the last one faded out; for len samples at most (the GATE; -1 open) */
static void v_trig(int32_t k, int32_t len)
{
    vv_t *o = &vv[vv_last], *v = &vv[vv_last ^ 1u];
    float q;
    if (k < 0 || (uint32_t)k >= v_ns)
        return;
    if (o->on)
        v_fade(o, 96u);
    vv_last ^= 1u;
    v->gen = v_gen;
    v->k = k;
    v->end = v_sl[k + 1];
    q = r_rp > 0.0f ? r_rs / r_rp : 1.0f;
    v->gran = (uint8_t)(v_bpm > 0.0f && (q > 1.002f || q < 0.998f));   /* (the same speed: read straight, no grains) */
    /* the first grain at its window's top for half a grain (the plain head: no window, its whole) */
    g_begin(v, &v->h[0], v_sl[k], v_pred[k], v_idx[k], 0, 0.0f, 1, v->gran ? VG_HOP : 0xFFFFFFFFu);
    if (v->gran) {
        g_begin(v, &v->h[1], v_sl[k], v_pred[k], v_idx[k], 0, 0.0f, 0, VG_LEN);
        v->sat = v_sl[k];
        v->spred = v_pred[k];
        v->sidx = v_idx[k];
        v->slast = 0;
        v->spos = (float)v_sl[k];
        v->hc = 0u;
    } else
        v->h[1].on = 0u;
    v->g = 0.0f;
    v->gt = 1.0f;
    v->gd = 1.0f / 32.0f;                /* (in over 32 samples: a cut never clicks) */
    v->left = len;
    v->on = 1u;
    s_slice = k;
    T_TRIG(k);
}
/* the 16ths a slice takes in the loop: a measured voice's own, else its bars' 16ths shared among the slices */
static uint32_t v_per(int32_t k)
{
    uint32_t p;
    if (v_bpm > 0.0f && k >= 0 && (uint32_t)k < v_ns)
        return v_p16[k];
    p = v_bars * 16u / (v_ns ? v_ns : 16u);
    return p ? p : 1u;
}
static float h_read(vv_t *v, vg_t *h, float speed)   /* a head's sample, then moved on by speed */
{
    float y = h->s0 + (h->s1 - h->s0) * h->fr;
    h->fr += speed;
    while (h->fr >= 1.0f) {
        h->fr -= 1.0f;
        h->s0 = h->s1;
        h->s1 = h->at < v->end ? (float)vdec(&h->pred, &h->idx, h->at++) * (1.0f / 32768.0f) : 0.0f;
    }
    return y;
}
static void v_run(vv_t *v, float *x, uint32_t n, float rp, float rs, float lvl)
{
    uint32_t i, j;
    if (!v->on)
        return;
    if (v->gen != v_gen) {               /* (another voice set, or stopped) */
        v->on = 0u;
        return;
    }
    for (i = 0; i < n; i++) {
        float y;
        if (v->g != v->gt) {
            v->g += v->g < v->gt ? v->gd : -v->gd;
            if ((v->gt > 0.0f && v->g > v->gt) || (v->gt <= 0.0f && v->g < 0.0f))
                v->g = v->gt;
        }
        if (!v->gran) {
            vg_t *h = &v->h[0];
            y = h_read(v, h, rp);
            if (h->at >= v->end && h->fr + rp >= 1.0f && v->gt > 0.0f)
                v_fade(v, 32u);
            if (v->end - h->at < 64u && v->gt > 0.0f)   /* (out over its last 64) */
                v_fade(v, 64u);
        } else {
            y = 0.0f;
            for (j = 0; j < 2u; j++) {
                vg_t *h = &v->h[j];
                float c;
                if (!h->on)
                    continue;
                y += h_read(v, h, rp) * (0.5f - 0.5f * h->c);
                c = h->c;
                h->c = c * VG_COS - h->s * VG_SIN;
                h->s = h->s * VG_COS + c * VG_SIN;
                if (--h->left == 0u)
                    h->on = 0u;
            }
            v->spos += rs;               /* the scout to where the slice is at the tempo */
            while (v->sat < v->end && (float)v->sat < v->spos)
                v->slast = vdec(&v->spred, &v->sidx, v->sat++);
            if (++v->hc >= VG_HOP) {     /* a grain from there */
                vg_t *h = v->h[0].on ? &v->h[1] : &v->h[0];
                v->hc = 0u;
                if (v->sat < v->end)
                    g_begin(v, h, v->sat, v->spred, v->sidx, v->slast, v->spos - (float)v->sat + 1.0f, 0, VG_LEN);
            }
            if (v->gt > 0.0f && ((float)v->end - v->spos) < 64.0f * rs)   /* (out over its last 64 at the tempo) */
                v_fade(v, 64u);
        }
        x[i] += y * v->g * lvl;
        if (v->left > 0 && --v->left == 0 && v->gt > 0.0f)   /* (the GATE closes: out over 5 ms) */
            v_fade(v, 220u);
        if (v->g <= 0.0f && v->gt <= 0.0f) {
            v->on = 0u;
            return;
        }
    }
}
static void v_mix(float *x, uint32_t n)
{
    float lvl = p_lvl * p_lvl;
    v_run(&vv[0], x, n, r_rp, r_rs, lvl);
    v_run(&vv[1], x, n, r_rp, r_rs, lvl);
}
/* a 16th begins: the key held (from its first 16th, again each slice's length), else CHOP's sequence */
static void v_step(uint32_t step, float steplen)
{
    uint32_t loop = v_bars * 16u;
    int32_t gl;
    if (r_pend >= 0) {                   /* (a key pressed: in now) */
        r_key = r_pend;
        r_pend = -1;
        r_kst = step;
        gl = p_gate >= 0.999f ? -1 : (int32_t)(p_gate * (float)v_per(r_key) * steplen);
        v_trig(r_key, gl);
        r_seq = 0xFFFFFFFFu;
        return;
    }
    if (r_key >= 0) {
        if ((step - r_kst) % v_per(r_key) == 0u) {
            gl = p_gate >= 0.999f ? -1 : (int32_t)(p_gate * (float)v_per(r_key) * steplen);
            v_trig(r_key, gl);
        }
        return;
    }
    if (p_mode != VOX_CHOP)
        return;
    if (v_bpm > 0.0f) {                  /* (measured: the slice whose own 16th this is) */
        int32_t k = v_at[step % loop];
        if (k >= 0)
            v_trig(k, p_gate >= 0.999f ? -1 : (int32_t)(p_gate * (float)v_per(k) * steplen));
        return;
    }
    {                                    /* (the slice whose 16ths these are: in as it starts) */
        uint32_t per = v_per(-1), pos = step % loop, k = pos / per;
        gl = p_gate >= 0.999f ? -1 : (int32_t)(p_gate * (float)per * steplen);
        if (pos % per == 0u && k < v_ns && k != r_seq) {
            v_trig((int32_t)k, gl);
            r_seq = k;
        } else if (pos % per)
            r_seq = 0xFFFFFFFFu;
    }
}

void vox_render(float *x, uint32_t n, int playing, uint32_t step, float phase16, float steplen)
{
    uint32_t j, off = 0u;
    int sync = playing && p_mode != VOX_FREE;
    static uint32_t r_raw = 0xFFFFFFFFu, r_wrap;
    if (playing) {                       /* (the engine counts PLAY's 16ths in 16 bits: on past 65535, ~1 h 30) */
        if (r_raw != 0xFFFFFFFFu && r_raw >= 65000u && step < 500u)
            r_wrap += 65536u;
        r_raw = step;
        step += r_wrap;
    } else {
        r_raw = 0xFFFFFFFFu;
        r_wrap = 0u;
    }
    if (!vd) {
        s_slice = -1;
        return;
    }
    {                                    /* the speeds: the pitch's; the tempo's (the track's BPM to the voice's own) */
        float base = (float)v_rate / (float)BRK_SR;
        r_rp = base * p_ratio;
        r_rs = v_bpm > 0.0f && steplen > 1.0f ? base * ((float)BRK_SR * 15.0f / steplen) / v_bpm : r_rp;
        if (r_rs > 4.0f * base)          /* (a voice 4 times off its tempo: no further) */
            r_rs = 4.0f * base;
        if (r_rs < 0.25f * base)
            r_rs = 0.25f * base;
    }
    if (r_n != q_n) {                    /* a press: on the next 16th (playing), else at once */
        r_n = q_n;
        if (q_key >= 0 && (uint32_t)q_key < v_ns) {
            if (sync)
                r_pend = q_key;
            else {
                r_key = q_key;
                r_kst = step;
                v_trig(q_key, -1);
            }
        }
    }
    if (r_up_n != q_up_n) {              /* a release: the sequence back (KEYS: the voice out) */
        r_up_n = q_up_n;
        if (q_up == r_pend)
            r_pend = -1;
        if (q_up == r_key) {
            r_key = -1;
            if (sync && p_mode == VOX_KEYS)
                for (j = 0; j < 2u; j++)
                    if (vv[j].on)
                        v_fade(&vv[j], 220u);
        }
    }
    if (!playing && r_play) {            /* (stopped: the sequence's voice out, as the break's) */
        for (j = 0; j < 2u; j++)
            if (vv[j].on && p_mode == VOX_CHOP && r_key < 0)
                v_fade(&vv[j], 220u);
        r_seq = 0xFFFFFFFFu;
    }
    r_play = playing;
    if (sync && step != r_step) {        /* a 16th began in this block: where (from how far into it the block ends) */
        float back = phase16 * steplen;
        off = back >= (float)n ? 0u : n - (uint32_t)back;
        if (off >= n)
            off = n - 1u;
        v_mix(x, off);
        T_OFF(off);
        v_step(step, steplen);
        v_mix(x + off, n - off);
    } else
        v_mix(x, n);
    r_step = sync ? step : 0xFFFFFFFFu;
    T_CLK(n);
    {
        vv_t *v = &vv[vv_last];
        if (v->on) {
            s_slice = v->k;
            s_pos = v->gran ? v->spos : (float)v->h[0].at;
        } else if (!vv[vv_last ^ 1u].on)
            s_slice = -1;
    }
}

uint32_t vox_peaks(int8_t *lo, int8_t *hi, uint32_t cols)
{
    uint32_t c, i = 0;
    int32_t pred = 0, idx = 0;
    if (!vd || !v_len || !cols)
        return 0u;
    for (c = 0; c < cols; c++) {
        uint32_t e = (uint32_t)((uint64_t)v_len * (c + 1u) / cols);
        int32_t a = 0, b = 0;
        for (; i < e; i++) {
            int32_t v = vdec(&pred, &idx, i);
            a = v < a ? v : a;
            b = v > b ? v : b;
        }
        lo[c] = (int8_t)(a >> 8);
        hi[c] = (int8_t)(b >> 8);
    }
    return v_len;
}
