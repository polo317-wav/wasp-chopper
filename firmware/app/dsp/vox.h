/* SPDX-License-Identifier: MPL-2.0 */
/* WASP: a vocal chopped in 16 slices (its BPM measured by the page: on its own 16ths, stretched to the tempo) (a player's break slot with BANK_VOICE), played on HOME › VOICE as the
 * break is on PERFORM, over it, as its own voice: playing, CHOP runs its slices on the tempo's 16ths (its slices over
 * its bars, as a break's); a white key held takes over from the next 16th, its slice again each slice's length, the
 * sequence back as it is let go; stopped, a key plays its slice at once. GATE how much of each slice sounds. KEYS: the
 * keys alone, on the 16ths; FREE: the keys at once, as one-shots. It reads the slot's IMA ADPCM where it lies (the
 * flash: no RAM copy), each slice from the decoder's state at its start (worked out once, vox_set). Mixed into the
 * break's buffer (its filters and effects after it). Platform-free, as the break's engine; settings from the main
 * loop, read in the render. */
#pragma once
#include <stdint.h>
#include "brk.h"
#define VOX_MAX_BARS 2u                  /* (WASP: a voice two bars at most) */
#define VOX_SLICES 16u                   /* (the page cuts 16, the white keys play 16) */
#define VOX_LOOP_MAX 256u                /* (16 bars of 16ths) */
enum { VOX_CHOP, VOX_KEYS, VOX_FREE, VOX_MODES };
/* main loop: the voice to play (adpcm: its nibbles, first sample in the low one; 0: none), its bars; it stops any
 * playing. Measured (bpm_x100 its own tempo, steps each slice's 16th at it, in order, slice 0 on 0; 0 / 0 none): its
 * slices on their own 16ths, and stretched by grains to the track's tempo, its pitch kept; else its slices evenly over
 * its bars, read at its pitch whatever the tempo */
void vox_set(const uint8_t *adpcm, uint32_t len, uint32_t rate, const uint32_t *slice, uint32_t nslices, uint32_t bars,
             uint32_t bpm_x100, const uint32_t *steps);
/* main loop (25 Dec 2026, DJ Poloch 23: the slice editor): slice k's start moved by d samples, never past its neighbours, its
 * 16th from where it now is, as the page's; its start. vox_sl: slice k's start (past the last: the voice's end), vox_st its
 * 16th (255: none) */
uint32_t vox_move(uint32_t k, int32_t d);
uint32_t vox_sl(uint32_t k);
uint32_t vox_st(uint32_t k);
/* the voice's own tempo (0: not measured) */
float vox_bpm(void);
/* main loop: a white key down (on 1) or up (on 0) on slice k */
void vox_key(int32_t k, int on);
void vox_stop(void);
/* WASP (25 Dec 2026, DJ Poloch 23): the keys recorded into the pattern. main loop: the pattern's lane, 32 16ths, one each
 * 4 bytes from st, in bits 3-7: 0 nothing, 1..16 slice n's key down, VOX_OFF up; read as it plays, so a change is heard at
 * once; 0: none. Each call begins again with no key down. The keys pressed win over the lane; FREE's keys keep to the
 * 16ths while there is a lane or it records */
#define VOX_OFF 17u
#define VOX_LANE 32u
void vox_lane(const uint8_t *st);
/* main loop: REC on or off; what was played, one 16th at a time, to be written (its place, its value): 0 none left */
void vox_rec(int on);
int vox_rec_get(uint32_t *at, uint32_t *v);
/* render: the 16ths since the pattern began, before vox_render */
void vox_pat(uint32_t pos);
/* main loop: level 0..1, pitch in semitones (-12..12), VOX_* mode, gate 0..1 (1: the whole slice) */
void vox_params(float level, float pitch, uint32_t mode, float gate);
/* WASP (22 Dec 2026, DJ Poloch 23: "die gleichen Effekte für die Voicespur ... auf die schwarzen Tasten"): the black
 * keys' pads on HOME › VOICE play on the voice alone, as PERFORM's on the break: main loop, the pads held (PAD_* bits:
 * ROLL 1/8 1/16 1/32, REVERSE, FREEZE, HALF, VINYL (tape stop), GATE, RANDOM, FILTER, DUB) */
void vox_pads(uint32_t mask);
/* main loop: their settings (the break's pads', K1-K4 while one is held), the FILTER pad's throw (-1 low-pass .. 1
 * high-pass, its resonance, its speed), HALF keeping the pitch (1) or dropping it */
void vox_padcfg(const brk_padset_t *p, float flt_target, float flt_res, float flt_speed, int half_keep);
/* WASP (29 Dec 2026): GLITCH on the voice, brk_glitch's word (0 off): each part of the bar its first 1/32 or 1/64 again and
 * again (of the slice the sequence has there), crushed, bent an octave, backwards, or as it is */
void vox_glitch(uint32_t w);
/* WASP (22 Dec 2026, DJ Poloch 23: "ein Extra Tab neben Voice ... Effekte wie Slicer/Delay"): HOME › VOICE FX, always
 * on the voice: SLICER (0 off, 1..6: 1/4 1/8 1/16 1/32 1/8T 1/16T, half of each open), DELAY (its send into the delay,
 * 0..1), FILTER (-1 low-pass .. 1 high-pass, 0 off), CRUSH (0..1: fewer bits, a lower rate) */
void vox_fx(uint32_t slicer, float delay, float filter, float crush);
/* WASP (23 Dec 2026, DJ Poloch 23: "an einem Drehrädchen Filter für Stimmen"): VOICE FX's FILTER, its kind (VF_*) and
 * how much (0 off; SWEEP, BODY and CLEAR -1..1, the others 0..1). SWEEP the FILTER above; the others on the whole
 * voice, after it and before the DELAY:
 * LOW CUT  24 dB an octave under 60 .. 500 Hz: rumble, and the kick's room
 * BODY     a bell at 250 Hz, -12 (mud out) .. 9 dB (warmer)
 * CLEAR    a bell at 3.5 kHz, -12 (softer) .. 9 dB (the words through the break)
 * DE-ESS   over 5.5 kHz turned down while S and T stand out
 * PHONE    a telephone's band, 300 to 3400 Hz at 60 %, narrower on
 * MEGA     a megaphone: a hard middle, driven
 * VOWEL    a mouth: A E I O U, one into the next */
enum { VF_SWEEP, VF_LOWCUT, VF_BODY, VF_CLEAR, VF_DEESS, VF_PHONE, VF_MEGA, VF_VOWEL, VF_N };
void vox_filter(uint32_t kind, float amount);
/* render: adds the voices into x (n samples at BRK_SR), DUB's throws into echo (the delay's send); b the caller's, n
 * samples to work in. The clock:
 * playing, the 16ths since PLAY, how far into the 16th playing at the block's end (0..1), the 16th's length in
 * samples */
void vox_render(float *x, float *echo, float *b, uint32_t n, int playing, uint32_t step, float phase16, float steplen);
/* for the screen: the slice sounding last (-1 none) and where its playhead is in the voice's samples */
int32_t vox_slice(void);
float vox_pos(void);
/* main loop: each of cols columns' lowest and highest sample (>> 8) of the voice set; its length, 0 none */
uint32_t vox_peaks(int8_t *lo, int8_t *hi, uint32_t cols);
