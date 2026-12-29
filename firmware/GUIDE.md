# WASP CHOPPER

by DJ Poloch 23. This guide covers the vocals and the new effects; all other pages are in the [manual](MANUAL.md). Based on
LOAF BREAKER by FLEXOR (see [NOTICE.md](NOTICE.md)). ([Deutsch](ANLEITUNG.md))

## New effects: HOT DRIVE and LOUD DIST

- **Where:** in the FX chain (press FX, PRESETS turns the slot's effect). They come after CLIP, before MAGIC EQ and
  MAGIC MBC; on the kick's FX slots too.
- **HOT DRIVE:** two warm, lopsided stages of saturation one after the other, with a push in the mids and highs before
  them, 1.5 times DRIVE's gain. In the spirit of the Korg Electribe 2's Hot Drive, not a copy.
- **LOUD DIST:** a hard wall: three times the gain, clipped hard, the presence raised after it. The level is held.
- **Knobs:** as DRIVE's: GAIN, TONE, LEVEL, MIX (and MORE: Low Cut). The slot stores the kind (`rsv[0]`), old saves stay
  valid.
- **The website's FX rack:** Distortion → Type "Hot Drive (Electribe style)" and "Loud Distortion".

## Design: WASP (yellow on black)

- **Firmware:** the whole firmware runs in the skin **WASP**: yellow on black, as the VOICE page. It is the default
  (SYSTEM › SETUP, K1 SKIN; the other skins can still be picked). The coloured waveforms (RGB, SERATO …) stay, because they
  tell you something; under SYSTEM › DISPLAY there is GREY, which is now yellow.
- **VOICE page:** the oscilloscope is yellow instead of green.
- **Boot logo:** the FM-1 starts like a PC of 1997 that crashes: a window "LOADING" hangs and drags copies across the screen,
  then junk, and out of it the website's title picture puts itself together, with DJ Poloch 23's graffiti. After 2.4 s it sits
  at the top of the start screen, with the waveform and the text below. The picture: `app/splash_data.h`, made by
  `tools/make_boot_picture.py`; the crash: `splash_step` in `app/ui/screen.c`.

## Flasher

The website contains fm1-base's web installer (MPL-2.0): connect the FM-1 by USB, press **"Load the WASP firmware
(latest)"**, then **Install** (Chrome or Edge, allow MIDI). The button fetches the firmware that GitHub built last (branch
`wasp-firmware`). You can also pick your own .fwsc file; the lower part writes M-VAVE's original firmware back. The .fwsc is
built automatically at every change in `firmware/` (workflow "WASP Firmware", release "WASP CHOPPER").

## The VOICE page on the FM-1

- **Getting there:** press HOME until the tab **VOICE** lights up (right after PERFORM; in BEGINNER mode too).
- **Screen:** at the top the name, length, tempo and mode. Below, an oscilloscope shows the voice with its 16 slices. The
  slice playing lights up, the playhead moves along, and at the bottom you see the slice's number and length.
- **On the beat, stretched to any tempo:** each voice knows its own BPM (the page works it out as you load it). The FM-1
  stretches it live to the track's tempo and keeps the pitch (granular stretch, 40 ms grains). A 150 BPM voice in a 170 BPM
  track runs 13 % faster without sounding higher. If the tempo changes, it follows at once.
- **As chopping on PERFORM:**
  - **PLAY:** the voice runs along, slice 1 on the first beat. Each slice comes on the 16th it lies on in the voice; the
    syllables are pulled to the nearest 16th (quantised).
  - **Hold a white key:** its slice comes on the next 16th and repeats at its own length while you hold. A short tap plays
    it once.
  - **Let go:** the voice goes on where it would be without you.
  - **Stopped:** a key plays its slice at once.
  - The key lights show the voice's slice. The break runs on unchanged.
- **ALGORITHM:** picks among the loaded voices.
- **K1 GATE:** shortens each slice to a part of its length (OFF = all of it), as GATE on PERFORM.
- **K2 PITCH:** −12 to +12 semitones, independent of the tempo.
- **K3 MODE:**
  - CHOP: runs along with PLAY, the keys jump (as above)
  - KEYS: silent, only pressed keys play, on the 16ths
  - FREE: keys play at once, off the grid
- **K4 LEVEL:** the voice's level. All voices are brought to a similar loudness as they load.
- **Effects:** the voice goes through the same filters and effects as the break.
- **GLITCH:** on VOICE, holding the GLT key takes the voice apart instead of the break. K1 to K4 set GRID, AMOUNT, PATTERN
  and LATCH. In the WASP LAYOUT it is on SEL + the last black key; otherwise put it on a key with ARP › BLACK.
- **Saving:** SAVE keeps the settings.
- **Cut slices on the device:** stopped, on VOICE, **hold** a white key and turn: **K1 START**, **K2 END** (5 ms each),
  **K3 FINE** (the start in 0.5 ms steps), **K4 BACK** (as last saved). The slice sounds again at each turn. A slice's end is
  the next one's start. Once you let go, the FM-1 saves the cut into the voice by itself. Don't switch the FM-1 off
  meanwhile. While playing, the knobs stay GATE, PITCH, MODE and LEVEL.
- **Record chops into the pattern:** on VOICE press **REC**, then **PLAY**, and play the white keys. Each slice lands on its
  16th, and so does how long you hold the key. A pattern keeps 2 bars. New playing goes on top of the old; a key held
  replaces what was under it. Small white marks under the waveform show the recording.
- **Each pattern has its own voice:** the pattern brings the voice you recorded with, in SONG and CHAIN too. ALGORITHM gives
  the pattern another one.
- **Clearing:** **hold SEL + REC** on VOICE takes the voice out of the pattern, **hold SEL + SAVE** brings it back.
  SEL + SEQ copies it with the pattern. SAVE keeps everything.
- **Not recorded:** the black keys and the knobs (GATE, PITCH, MODE, LEVEL, VOICE FX). In FREE the keys play on the 16ths
  while recording and in patterns with a voice.

Voices appear only on the VOICE page, not in the list of breaks.

## VOICE FX: effects and filters for the voice

The tab right after VOICE. The effects act on the voice alone and stay on until you turn them back.

- **K1 SLICER:** chops the voice on the beat (1/4 to 1/32, triplets too).
- **K2 DELAY:** sends it into the echo.
- **K3 FILTER:** how strong the filter is. All the way back (or in the middle) it is off.
- **K4 CRUSH:** fewer bits, a lower sample rate.
- **ALGORITHM:** picks the filter. Each is heard as soon as you pick it, then you adjust it with K3. The voice itself is
  changed on the VOICE tab.

| Filter | What it does | K3 |
|---|---|---|
| SWEEP | the classic DJ filter | left low-pass, right high-pass |
| LOW CUT | takes rumble away and makes room for the kick | the limit, 60 to 500 Hz |
| BODY | the voice's belly around 250 Hz | left less mud (to −12 dB), right warmer (to +9 dB) |
| CLEAR | how well the words are heard, around 3.5 kHz | left softer (to −12 dB), right clearer (to +9 dB) |
| DE-ESS | softens sharp S and T sounds over 5.5 kHz, only when they stand out | how much |
| PHONE | a telephone voice, about 300 to 3400 Hz at 60 % | the further, the narrower |
| MEGA | a megaphone: hard mids, distorted | more distortion |
| VOWEL | shapes the voice like a mouth | goes through A, E, I, O, U |

## Loading samples

On the emulator page below the device, in the section "Voice Chop":

1. Pick a sample or drag it onto the area. The page works out the voice's BPM (its first sound is beat 1) and cuts it at the
   syllables, each on its 16th. The picture shows the beat grid (bars bright, beats medium, 16ths dark).
2. **Check the BPM:** listen with a click on every beat. If the click is not on the syllables: ÷2 or ×2, type the number, or
   tap along (from 4 taps). With short samples the detection is often unsure; the page says so.
3. The pads play the pieces as the FM-1 will; under each you see where it lies (bar.beat.16th).
4. Load it into the emulator or send it to the FM-1 by USB (Chrome or Edge; press STOP on the device first).

Room: up to 8 samples of your own in two memory areas (140 and 92 KB), shared with your own breaks. Each voice is 2 bars long
at most; anything past that is cut off.

## Included voices

| Name | Length | BPM | Bars |
|---|---|---|---|
| REGGAE | 2.55 s | 188 | 2 |
| AUTOTUNE | 3.00 s | 160 | 2 |
| DANCING | 2.39 s | 160 | 2 |

They are loaded when the emulator first starts. Under **Your vocals** on the website you can listen to each one, replace it
with a sample of your own or delete it, in the emulator and on the FM-1, and bring the included ones back.

## Checked

- **Timing:** measured in the emulator to the sample: each slice on its own 16th from PLAY, a key held on the next 16th with
  its repeats, the right place after letting go.
- **Stretch:** an artificial vocal (330 Hz pulses at 150 BPM) comes exactly on the 170 BPM 16ths in a 170 BPM track, the
  pitch stays at 329 Hz.
- **BPM detection:** artificial rhythms from 140 to 225 BPM are detected to 0.1 BPM. Real vocals are harder, which is why
  there are the click, ÷2/×2, typing and tapping.
- **At every build:** the engine tests, over 200 scenarios in the simulator and a check that every text fits its box.
- **Not tested:** these points have not been measured on real FM-1 hardware.
