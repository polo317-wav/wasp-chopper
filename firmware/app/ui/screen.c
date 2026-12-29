/* SPDX-License-Identifier: MPL-2.0 */
/* CHOPPAH: the start screen, the header, the break's waveform and the slice blocks. (Part of app.c's unity:
 * included there in order.) */

#define INTRO_STEP 55u                   /* ms between two blocks dropping in */
#define INTRO_HOLD 900u                  /* ms the finished screen stays before the slicer opens */

/* the mark: sixteen bars like a break's hits, two of them chopped out of line */
/* the break in the header: its name, a split's two ("AMEN10 + FOCUZ": the first word of each, 0.9.71) */
static const char *hdr_brk_name(void)
{
    static char t[24];
    const char *n;
    uint32_t k = 0u, j;
#if LB_NOBRK                             /* (KICKER: the kick playing in the break's place) */
    (void)n;
    (void)j;
    memcpy(t, "KICK ", 5u);
    k = 1u + set.kslot % KICK_MEMS;
    if (k >= 10u) {
        t[5] = (char)('0' + k / 10u);
        t[6] = (char)('0' + k % 10u);
        t[7] = 0;
    } else {
        t[5] = (char)('0' + k);
        t[6] = 0;
    }
    return t;
#endif
    if (!split_on())
        return break_name(set.brk);
    for (n = break_name(set.brk), j = 0; n[j] && n[j] != ' ' && k < 8u; j++)
        t[k++] = n[j];
    t[k++] = '+';
    for (n = break_name(split_b_of(set.brk)), j = 0; n[j] && n[j] != ' ' && k < 19u; j++)
        t[k++] = n[j];
    t[k] = 0;
    return t;
}
#include "pp_wave.h"                     /* (UPSTREAM: PRESS PLAY's picture, tools/make_pp_wave.py) */

/* the platform's own screens' faces (APP_SYS_TEXT, device/sys_text.c): the body FONT_XS, a heading FONT_B, the big
 * one FONT_B doubled (the device's: the simulator draws none of them) */
#ifndef PLAT_HOST
static int32_t app_sys_h(int face)
{
    return face == SYS_BIG ? 2 * (int32_t)FONT_B.h : face == SYS_B ? FONT_B.h : FONT_XS.h;
}
static int32_t app_sys_w(int face, const char *s)
{
    return face == SYS_BIG ? text2_w(&FONT_B, s) : text_w(face == SYS_B ? &FONT_B : &FONT_XS, s);
}
static void app_sys_text(int32_t x, int32_t y, int face, const char *s, uint16_t c)
{
    if (face == SYS_BIG)
        cv_text2(x, y, &FONT_B, s, c);
    else
        cv_text(x, y, face == SYS_B ? &FONT_B : &FONT_XS, s, c);
}
#endif

/* the version, as the screens show it: "V0.7" (a release), "DEV" (any other build) */
static void version_text(char *t)
{
    t[0] = 0;                            /* (UPSTREAM: the number alone, no "V") */
    text_cat(t, CH_VERSION);
}


/* fm1-base's first screen at power-on, while the breaks are decoded (APP_SPLASH) */
static uint32_t splash_t;                /* when it was drawn (0: gone) */
#if CH_LOGO
/* WASP CHOPPER (29 Dec 2026, DJ Poloch 23): the start-up is a computer of 1997 that crashes. A program's window LOADING
 * hangs and is pulled over the screen, leaving its copies; junk; then the website's title full screen (splash_data.h), its
 * rows aside, stuck, in wrong colours, tiles of it misplaced, until it holds. A step late on a busy FM-1 only looks more
 * broken: each picks up where the clock is */
#define PC_GREY RGB(192, 192, 192)
#define PC_WHITE RGB(255, 255, 255)
#define PC_DARK RGB(64, 64, 64)
#define PC_YEL RGB(251, 210, 0)
#define PC_TASK 204                      /* (the credits' row, the task bar under it) */
#define WIN_W 234
#define WIN_H 200
#define WIN_CX 14                        /* (what of the picture the window shows: its columns, its rows from here) */
#define WIN_R0 36
#define START_R0 36                      /* the start screen: the picture's rows from here, START_ROWS of them, then a line */
#define START_ROWS 164
#define BOOT_CREDITS "DJ POLOCH 23 - BASED ON LOAF BREAKER"
typedef struct {
    ac_t a;
    int32_t y;                           /* the row next */
    uint16_t pr[AC_CTX];
    uint8_t rw[2][SPLASH_W];
} pic_t;                                 /* (the picture being decoded, from its first row on: 3 KB of stack) */
static const uint8_t *pic_row(pic_t *p)
{
    uint8_t *cur = p->rw[p->y & 1], *up = p->rw[(p->y & 1) ^ 1];
    uint32_t left = 0u;
    int32_t x;
    for (x = 0; x < SPLASH_W; x++)
        cur[x] = (uint8_t)(left = ac_grey(&p->a, p->pr, left, p->y ? up[x] : 0u));
    p->y++;
    return cur;
}
static void pic_open(pic_t *p, int32_t row)
{
    ac_open(&p->a, p->pr, SPLASH_AC, sizeof SPLASH_AC);
    p->y = 0;
    while (p->y < row)
        (void)pic_row(p);
}
static void pic_runs(const uint8_t *px, int32_t w, int32_t x0, int32_t y, uint32_t bad)   /* a row, as runs of one colour;
                                          * bad: 0 its own colours, 1..3 a broken palette's */
{
    int32_t x, x1;
    for (x = 0; x < w; x = x1) {
        uint32_t c = SPLASH_PAL[px[x]], r = c >> 11, g = c >> 5 & 63u, b = c & 31u;
        for (x1 = x + 1; x1 < w && px[x1] == px[x]; x1++)
            ;
        if (bad)
            c = bad == 1u ? b << 11 | g << 5 | r : bad == 2u ? g >> 1 << 11 | r << 6 | b : ~c & 0xFFFFu;
        if (c)
            cv_rect(x0 + x, y, x1 - x, 1, (uint16_t)c);
    }
}
static void boot_junk(uint32_t n)        /* n tiles of the canvas in the wrong place, or other memory's bits */
{
    while (n--) {
        uint32_t d = sfx_rand(), e = sfx_rand(), w = 8u * (1u + (d & 3u)), r, k;
        uint32_t x = (d >> 2 & 255u) % (cv_w - w + 1u) & ~7u, y = (d >> 10 & 7u) % (cv_h / 8u) * 8u;
        uint32_t x2 = (d >> 13 & 255u) % (cv_w - w + 1u) & ~7u, y2 = (d >> 21 & 7u) % (cv_h / 8u) * 8u;
        for (r = 0; r < 8u; r++)
            if (d >> 30)
                memmove(cv_px + (y + r) * cv_w + x, cv_px + (y2 + r) * cv_w + x2, w * 2u);
            else
                for (k = 0; k < w; k++)
                    if (e >> ((r >> 1) * 8u + (k >> 1 & 7u)) & 1u)
                        cv_px[(y + r) * cv_w + x + k] = swap16((d >> 28 & 3u) == 0u ? PC_YEL : (d >> 28 & 3u) == 1u ? PC_WHITE
                                                               : (d >> 28 & 3u) == 2u ? RGB(0, 200, 90) : RGB(214, 0, 170));
    }
}
static void pic_draw(int32_t r0, int32_t r1, int32_t roll, uint32_t bug)   /* its rows r0 .. r1 - 1 from the screen's top, roll
                                          * rows down (60 a step, round); bug: 0 as it is .. 16 falling apart */
{
    pic_t p;
    uint8_t hold[SPLASH_W];
    uint32_t bad = 0u, stuck = 0u;
    int32_t r, y, sh, g = 0;
    pic_open(&p, r0);
    sfx_splash_d = bug ? (uint8_t)(1u + bug / 4u) : 255u;   /* (its red off as it breaks; else clean of the screen effects) */
    for (r = r0; r < r1; r += sh) {
        sh = r1 - r < 60 ? r1 - r : 60;
        cv_begin(240, (uint32_t)sh, C_BLACK);
        for (y = 0; y < sh; y++) {
            const uint8_t *px = pic_row(&p);
            if (bug && !((r + y) & 7)) { /* eight rows at a time: aside, in wrong colours, the row above them stuck */
                uint32_t d = sfx_rand();
                g = (d & 31u) < bug ? ((int32_t)(d >> 5 & 15u) - 8) * 8 : 0;
                bad = (d >> 9 & 63u) < bug ? 1u + (d >> 15 & 3u) % 3u : 0u;
                if ((d >> 17 & 63u) >= bug + (stuck ? 24u : 0u))
                    stuck = 0u;
                else if (!stuck) {
                    memcpy(hold, px, sizeof hold);
                    stuck = 1u;
                }
            }
            if (stuck)
                px = hold;
            pic_runs(px, 240, g, y, bad);
            if (g)                       /* (round, on the other side) */
                pic_runs(px, 240, g > 0 ? g - 240 : g + 240, y, bad);
        }
        if (bug)
            boot_junk(bug * 3u / 4u);
        cv_blit(0, (uint32_t)(r - r0 + roll) % 240u);
    }
    sfx_splash_d = 0u;
}
static void pc_box(int32_t x, int32_t y, int32_t w, int32_t h, uint16_t c, int up)   /* a raised box, or a sunk one */
{
    cv_rect(x, y, w, h, up ? PC_DARK : PC_WHITE);
    cv_rect(x, y, w - 1, h - 1, up ? PC_WHITE : PC_DARK);
    cv_rect(x + 1, y + 1, w - 2, h - 2, c);
}
static void win_draw(int32_t x0, int32_t y0)   /* the window at (x0, y0), cut at the screen's side and the credits */
{
    pic_t p;
    int32_t w = 240 - x0 < WIN_W ? 240 - x0 : WIN_W, h = PC_TASK - y0 < WIN_H ? PC_TASK - y0 : WIN_H, top, sh, k, r;
    char t[32];
    pic_open(&p, WIN_R0);
    t[0] = 0;
    text_cat(t, "LOADING ");
    text_cat(t, CH_VERSION);
    text_cat(t, " ...");
    sfx_splash_d = 255u;
    for (top = 0; top < h; top += sh) {
        sh = h - top < 60 ? h - top : 60;
        cv_begin((uint32_t)w, (uint32_t)sh, PC_GREY);
        cv_oy = -top;
        pc_box(0, 0, WIN_W, WIN_H, PC_GREY, 1);
        cv_rect(4, 4, WIN_W - 8, 20, PC_YEL);
        cv_rect(8, 7, 14, 14, C_BLACK);  /* (its icon: a wave) */
        for (k = 0; k < 5; k++)
            cv_rect(10 + k * 2, 14 - (k * 3 + 2) % 5, 1, 2 * ((k * 3 + 2) % 5) + 1, PC_YEL);
        cv_text(28, 4 + (20 - (int32_t)FONT_XS.h) / 2, &FONT_XS, "WASP CHOPPER", C_BLACK);
        for (k = 0; k < 3; k++)
            pc_box(182 + k * 15, 7, 14, 14, PC_GREY, 1);
        cv_rect(186, 16, 6, 2, C_BLACK);
        cv_rect(200, 10, 8, 7, C_BLACK);
        cv_rect(201, 12, 6, 4, PC_GREY);
        for (k = 0; k < 7; k++) {
            cv_rect(215 + k, 10 + k, 2, 1, C_BLACK);
            cv_rect(221 - k, 10 + k, 2, 1, C_BLACK);
        }
        pc_box(7, 28, WIN_W - 14, 120, C_BLACK, 0);
        for (r = top > 29 ? top : 29; r < 147 && r < top + sh; r++)
            pic_runs(pic_row(&p) + WIN_CX, WIN_W - 16, 8, r, 0u);
        cv_text(8, 153, &FONT_XS, t, C_BLACK);
        pc_box(7, 172, WIN_W - 14, 22, PC_WHITE, 0);
        for (k = 0; k < 13; k++)         /* (as far as it gets) */
            cv_rect(10 + k * 10, 175, 8, 16, PC_YEL);
        cv_blit((uint32_t)x0, (uint32_t)(y0 + top));
    }
    sfx_splash_d = 0u;
}
static void desk_draw(void)              /* under it: the honeycomb, the credits, the task bar */
{
    int32_t top, y, k;
    sfx_splash_d = 255u;
    for (top = 0; top < 240; top += 60) {
        cv_begin(240, 60, RGB(28, 22, 0));
        for (y = 0; y < 60; y++) {       /* (each row: how far its cells' sides stand from the first ones') */
            int32_t q = (top + y + 10) % 84, x = q < 28 ? 0 : q < 42 ? (q - 28) * 12 / 7 : q < 70 ? 24 : 24 - (q - 70) * 12 / 7;
            for (k = 0; k <= 240; k += 48) {
                cv_rect(k - x, y, 2, 1, RGB(66, 52, 0));
                cv_rect(k + x, y, 2, 1, RGB(66, 52, 0));
            }
        }
        cv_oy = -top;
        cv_rect(0, PC_TASK, 240, 13, C_BLACK);
        cv_text(236 - text_w(&FONT_T, BOOT_CREDITS), PC_TASK + 1, &FONT_T, BOOT_CREDITS, C_GRAY);
        cv_rect(0, 217, 240, 23, PC_GREY);
        cv_rect(0, 217, 240, 1, PC_WHITE);
        pc_box(3, 219, 52, 19, PC_YEL, 1);
        cv_text(3 + (52 - text_w(&FONT_XS, "MENU")) / 2, 219 + (19 - (int32_t)FONT_XS.h) / 2, &FONT_XS, "MENU", C_BLACK);
        k = text_w(&FONT_XS, CH_VERSION) + 12;
        pc_box(237 - k, 219, k, 19, PC_GREY, 0);
        cv_text(243 - k, 219 + (19 - (int32_t)FONT_XS.h) / 2, &FONT_XS, CH_VERSION, C_BLACK);
        cv_blit(0, (uint32_t)top);
    }
    sfx_splash_d = 0u;
}
static void boot_foot(int32_t y)         /* the version and the credits, a line of the canvas */
{
    cv_text(4, y, &FONT_T, CH_VERSION, C_DIM);
    cv_text(236 - text_w(&FONT_T, BOOT_CREDITS), y, &FONT_T, BOOT_CREDITS, C_DIM);
}
#endif
#if WASP_BOOT && !(defined(PLAT_HOST) && !defined(PLAT_WEB))
#define SPLASH_MS 2400u
#else
#define SPLASH_MS 1500u                  /* (the simulator: as ever, the scenarios' waits hold) */
#endif
static void splash_step(uint32_t age)    /* the crash, a step (main.c, every 40 ms of the splash) */
{
#if CH_LOGO
    static uint8_t at;                   /* what stands: 1..10 the window and its copies, 200 and up the picture, whole */
    uint32_t k = age < 520u ? age / 52u : age < 1600u ? 200u : 201u, n;
    if (age < 520u) {                    /* pulled away, it hangs: a copy at each place */
#ifdef PLAT_HOST                         /* (the simulator, the browser: no app_splash at power-on, so here) */
        if (!at) {
            at = 1u;
            app_splash();
        }
#endif
        if (k && k + 1u != at)
            win_draw(3 + (int32_t)k * 11, 3 + (int32_t)k * 15);
        at = (uint8_t)(k + 1u);
    } else if (age < 700u) {             /* junk over it all */
        for (n = 0; n < 7u; n++) {
            uint32_t d = sfx_rand(), w = 32u + (d & 3u) * 24u;
            cv_begin(w, 8, d >> 30 ? C_BLACK : PC_YEL);
            boot_junk(5);
            cv_blit((d >> 2 & 255u) % (241u - w) & ~7u, (d >> 10 & 31u) % 30u * 8u);
        }
    } else if (age < 1160u)              /* the picture, worst first */
        pic_draw(0, SPLASH_H, 0, 16u - (age - 700u) / 34u);
    else if (age < 1260u)                /* slipping through */
        pic_draw(0, SPLASH_H, age < 1210u ? 120 : 60, 0u);
    else if (age >= 1600u && age < 1740u)   /* and once more */
        pic_draw(0, SPLASH_H, 0, 6u);
    else if (at != k) {
        at = (uint8_t)k;
        pic_draw(0, SPLASH_H, 0, 0u);
        cv_begin(240, 240 - SPLASH_H, C_BLACK);
        boot_foot(1);
        cv_blit(0, SPLASH_H);
    }
#else
    (void)age;
#endif
}
void app_splash(void)
{
#if CH_LOGO
    desk_draw();
    win_draw(3, 3);
    splash_t = plat_ms() | 1u;
#else
    lcd_fill(0, 0, 240, 240, C_BLACK);
    txt_logo(84);
    {
        char t[24];
        version_text(t);
        cv_begin(240, 20, C_BLACK);
        cv_text((240 - text_w(&FONT_T, t)) / 2, 2, &FONT_T, t, C_GRAY);
        cv_blit(0, 210);
    }
#endif
}

#if WASP_BOOT
#define INTRO_WB 14                      /* (the wave's two bands' rows, where they start: under the picture) */
#define INTRO_WY ((uint32_t)START_ROWS + 3u)
_Static_assert(SPLASH_W == 240 && START_ROWS + 3 + 2 * INTRO_WB <= 198, "the picture, the wave and the words, one screen");
#else
#error "pp_wave.h's heights are for the graffiti's wave: tools/make_pp_wave.py"
#endif
static void intro_draw(uint32_t now)
{
    uint32_t shown = (now - ui.intro_t0) / INTRO_STEP + 1u;
    if (shown > 16u)
        shown = 16u;
    if (!ui.intro_drawn)                 /* UPSTREAM: the splash's picture away first (this screen draws in bands) */
        lcd_fill(0, 0, 240, 240, C_BLACK);
    if (shown != ui.intro_drawn) {       /* UPSTREAM: a bar of APACHE with the kick on 1 and 9 through SUB DRIVE,
                                          * as the CDJ view draws it (pp_wave.h: the lows red, the mids green, the highs
                                          * blue), across the screen, nearly as tall as it goes, coming in a step at a
                                          * time, clean of the screen effects */
        uint32_t x, band;
        ui.intro_drawn = (uint8_t)shown;
        for (band = 0; band < 2u; band++) {   /* (y 38..110, two bands of 36 about y 74; WASP: y 136..188, two of 26) */
            cv_begin(240, INTRO_WB, C_BLACK);
            for (x = 0; x < shown * 15u && x < 240u; x++) {
                const uint8_t *v = PP_WAVE[x];
                int32_t h = v[2];
                if (h)
                    cv_rect((int32_t)x, INTRO_WB - (int32_t)band * INTRO_WB - h, 1, 2 * h + 1, (uint16_t)(v[0] << 8 | v[1]));
            }
            sfx_splash_d = 255u;         /* (no screen effect on it: its colours clean) */
            cv_blit(0, INTRO_WY + band * (uint32_t)INTRO_WB);
            sfx_splash_d = 0u;
        }
    }
    if (ui.redraw & RG_HEAD) {
        const brk_break_t *b = brk_get_break();
#if WASP_BOOT                            /* WASP CHOPPER: the start-up picture's graffiti and CHOPPER at the top, a line,
                                          * the wave under it, its words */
        (void)b;
        pic_draw(START_R0, START_R0 + START_ROWS, 0, 0u);
        cv_begin(240, 2, PC_WHITE);
        cv_rect(0, 0, 240, 1, RGB(128, 128, 128));
        cv_blit(0, START_ROWS);
        cv_begin(240, 42, C_BLACK);
        cv_text((240 - text_w(&FONT_XS, "SUPER DUPER HARDCORE CHOPPER")) / 2, 0, &FONT_XS, "SUPER DUPER HARDCORE CHOPPER",
                C_GRAY);
        cv_text((240 - text_w(&FONT_T, "PRESS PLAY")) / 2, 15, &FONT_T, "PRESS PLAY", C_AMB);
        boot_foot(29);
        cv_blit(0, 198);
#endif
        ui.redraw = 0u;
    }
}

/* RESET ALL's screen: plain words, in four strips of 60 rows (a brain and an ice pick, LOBOTOMIZED, until 4 Dec 2026:
 * UPSTREAM, "quelque chose de plus simple, comme du texte") */
static void draw_lobotomy(void)
{
    uint32_t band;
    for (band = 0; band < 4u; band++) {
        int32_t top = (int32_t)band * 60;
        cv_begin(240, 60, C_BLACK);
        cv_oy = -top;
        cv_text2((240 - text2_w(&FONT_B, "RESET ALL")) / 2, 96, &FONT_B, "RESET ALL", C_HI);
        cv_text((240 - text_w(&FONT_XS, "ALL SETTINGS CLEARED")) / 2, 132, &FONT_XS, "ALL SETTINGS CLEARED", C_GRAY);
        cv_oy = 0;
        cv_blit(0, (uint32_t)top);
    }
}

/* the start screen's lights: a comet runs through the buttons as the break drops in (OCT- and OCT+, the top row left
 * to right, the bottom row back), a tail of mid-lit buttons behind it and the ones it passed glowing; then all flash
 * as the mark completes, and PLAY blinks green with PRESS PLAY. Returns 0 once the start screen is over */
/* the buttons' comet's way round: OCT- and OCT+, the top row left to right, the bottom row back (the demo's too) */
static const uint8_t PATH[NB] = {B_OCTDN, B_OCTUP, B_FX, B_SEL, B_ENV, B_LFO, B_EDIT, B_GLO,
                                 B_REC, B_PLAY, B_SEQ, B_ARP, B_SAVE, B_HOME};
static int intro_leds(uint32_t now)
{
    uint32_t t = now - ui.intro_t0, run = 16u * INTRO_STEP, b = 0u, mid = 0u, dim = 0u, i;
    if (!ui.intro)
        return 0;
    if (t < run) {                       /* the comet */
        uint32_t head = t * (NB + 2u) / run;   /* (+2: its tail runs out too) */
        for (i = 0; i < NB; i++)
            if (i == head)
                b |= 1u << PATH[i];
            else if (i + 2u >= head && i < head)
                mid |= 1u << PATH[i];
            else if (i < head)
                dim |= 1u << PATH[i];
    } else if (t < run + 160u)           /* the mark complete: all flash */
        b = ((1u << NB) - 1u) | LED_PLAY_GREEN;
    else {                               /* PRESS PLAY: PLAY blinks green, the rest glow */
        dim = ((1u << NB) - 1u) & ~(1u << B_PLAY);
        if ((t - run - 160u) % 500u < 250u)
            b = LED_PLAY_GREEN;
    }
    plat_lights(b, 0u, dim, 0u, 1);
    plat_lights_mid(mid, 0u);
    return 1;
}

static void intro_end(void)
{
    ui.intro = 0u;
    lcd_fill(0, 0, 240, 240, C_BLACK);
    ui.redraw = RG_ALL;
}

/* the header's level meter: what leaves, left and right, -48..0 dBFS in 18 steps of 2.7 dB; amber from -8 dB, the
 * top white near full scale */
static void draw_meter(void)
{
    float lv[2];
    uint32_t c;
    int32_t h;
    lv[0] = meter_l;
    lv[1] = meter_r;
    cv_begin(8, 20, C_BLACK);
    for (c = 0; c < 2u; c++) {
        for (h = 0; h < 18; h++)         /* the steps it is above: -48 dB + 2.67 dB each (2^(dB / 6.02)) */
            if (lv[c] < brk_exp2f(((float)h * (48.0f / 18.0f) - 48.0f) * (1.0f / 6.0206f)))
                break;
        cv_rect((int32_t)c * 4, 1, 3, 18, C_BLOCK);
        if (h)
            cv_rect((int32_t)c * 4, 19 - h, 3, h, h >= 18 ? C_WHITE : h >= 15 ? C_AMB : C_HI);
    }
    cv_blit(ui.meter_x, 4);
}

/* the header: the break and the tempo, a play / stop mark; or a message for a moment */
/* the battery (CHOPPAH 1.0's, plat_battery): three bars from the foot, red at one or none, a USB host powering the
 * FM-1 shows a bolt instead. 9 wide, rows 4..20 (the header's canvas); -1 (not read yet): nothing */
#define BATT_W 9                         /* the body's width (the nub 3 wide on top of it) */
#define BATT_LOW RGB(255, 104, 72)       /* one bar or none: red */
static void draw_batt(int32_t x, int b)
{
    uint16_t c = b >= 0 && b <= 1 ? BATT_LOW : C_DIM;
    int32_t i;
    if (b < 0)
        return;
    cv_rect(x + 3, 4, 3, 2, c);           /* the nub */
    cv_rect(x, 6, BATT_W, 14, c);         /* the body's frame */
    cv_rect(x + 1, 7, BATT_W - 2, 12, C_BLACK);
    if (b == 4) {                        /* a USB host powers the FM-1: a bolt */
        cv_line(x + 5, 7, x + 2, 12, C_HI);
        cv_line(x + 2, 12, x + 6, 12, C_HI);
        cv_line(x + 6, 12, x + 3, 18, C_HI);
        return;
    }
    for (i = 0; i < b && i < 3; i++)      /* the bars from the foot up */
        cv_rect(x + 2, 15 - i * 4, BATT_W - 4, 3, b <= 1 ? BATT_LOW : C_HI);
}

static void draw_head(const brk_status_t *st, const brk_break_t *b, uint32_t now)
{
    char t[24];
    cv_begin(240, 28, C_BLACK);
    ui.meter_x = 0;
    if (now < ui.msg_until) {            /* (15 Dec 2026: never under the battery, x 220: FONT_B,
                                          * else FONT_XS, else on two lines as the TUTORIAL's) */
        if (text_w(&FONT_B, ui.msg[0]) + 8 + text_w(&FONT_B, ui.msg[1]) <= 212) {
            int32_t x = cv_text(8, 6, &FONT_B, ui.msg[0], C_WHITE);
            cv_text(x + 8, 6, &FONT_B, ui.msg[1], C_HI);
        } else if (text_w(&FONT_XS, ui.msg[0]) + 6 + text_w(&FONT_XS, ui.msg[1]) <= 212) {
            int32_t x = cv_text(8, 7, &FONT_XS, ui.msg[0], C_WHITE);
            cv_text(x + 6, 7, &FONT_XS, ui.msg[1], C_HI);
        } else {
            text_in(6, 1, 214, 12, ui.msg[0], C_WHITE, 0, 1);
            text_in(6, 13, 214, 12, ui.msg[1], C_HI, 0, 1);
        }
    } else if (tut_on()) {               /* UPSTREAM: the TUTORIAL: its step, what to do */
        char a[40], w[40];
        tut_head(a, w);
        cv_text(8, 2, &FONT_T, a, C_AMB);
        cv_text(8, 14, &FONT_T, w, tut_ok ? C_HI : C_WHITE);   /* (done: "OK!  NEXT IN 4 S") */
    } else {
        if (st->playing) {               /* a play triangle, or a stop square */
            int32_t r;
            for (r = 0; r < 6; r++)
                cv_rect(8 + r, 8 + r, 1, 13 - 2 * r, C_HI);
        } else
            cv_rect(8, 9, 10, 10, C_DIM);
        {                                /* the break, the pattern (> one queued), REC */
            int32_t x = cv_text(24, 6, &FONT_B, LB_NOBRK ? hdr_brk_name() : !b ? "NO BREAK" : brk_pick >= 0 ? break_name((uint32_t)brk_pick) :
                                hdr_brk_name(), brk_pick >= 0 ? C_GRAY : brk_next >= 0 ? C_AMB : C_WHITE);   /* (amber:
                                          * still to come; grey: browsed, 9 Dec 2026) */
            t[0] = 0;
            if (ch_run >= 0 || ch_pend >= 0) {   /* (8 Dec 2026: the chain playing, or picked: "C1 P3", "C2>") */
                chain_name(t, 0, (uint32_t)(ch_pend >= 0 ? ch_pend : ch_run));
                text_cat(t, ch_pend >= 0 ? ">" : " ");
            }
            if (ch_pend < 0) {
                uint32_t n = text_n(t);
                t[n] = 'P';
                int_text((int32_t)pat_cur() + 1, t + n + 1);
                if (pat_next >= 0)
                    text_cat(t, ">");
            }
            x = cv_text(x + 6, 10, &FONT_T, t, pat_next >= 0 || ch_pend >= 0 ? C_AMB : C_GRAY);
            if (!NOVICE && !LB_NOBRK) {           /* (7 Dec 2026: BRK SEQ's pattern behind it, BPn or the preset's
                                          * name, dim while off or empty, amber with > when one is asked; cut to the
                                          * room left of the tempo) */
                char nm[24], tp[12];
                int32_t room;
                tenths_text(set.tempo_x10, tp);
                room = 218 - text_w(&FONT_B, tp) - text_w(&FONT_T, "BPM") - 12 - 3 - (x + 5);   /* (to the level meter,
                                          * 3 px clear of it) */
                uint32_t n;
                nm[0] = 0;
                if (bch_run >= 0 || bch_pend >= 0) {   /* (8 Dec 2026: the BRK CHAIN: "B1 BP3") */
                    chain_name(nm, 1, (uint32_t)(bch_pend >= 0 ? bch_pend : bch_run));
                    text_cat(nm, " ");
                }
                pl_name(pl_next < PL_WHEEL ? pl_next : set2.pl_cur, nm + text_n(nm));
                if (pl_next < PL_WHEEL)
                    text_cat(nm, ">");
                for (n = 0u; nm[n]; n++)
                    ;
                while (n > 2u && text_w(&FONT_T, nm) > room)
                    nm[--n] = 0;
                if (n && text_w(&FONT_T, nm) <= room)
                    x = cv_text(x + 5, 10, &FONT_T, nm, pl_next < PL_WHEEL ? C_AMB : poly_heard() ? C_GRAY : C_DIM);
            }
            if (!LB_CUSTOM && ui.trk_on) {   /* UPSTREAM: a track playing: "T1" */
                t[0] = 'T';
                int_text((int32_t)set.trk + 1, t + 1);
                x = cv_text(x + 5, 10, &FONT_T, t, C_HI);
            }
            if (ui.rec)
                cv_text(x + 5, 10, &FONT_T, "REC", C_AMB);
        }
        tenths_text(set.tempo_x10, t);
        cv_text(222 - text_w(&FONT_B, t), 6, &FONT_B, t,   /* (UPSTREAM: 10 left, the battery's room; TEST: white
                                          * on each beat) */
                st->playing && st->bar16 >= 0 && !(st->bar16 & 3) ? C_WHITE : C_HI);
        ui.meter_x = (int16_t)(218 - text_w(&FONT_B, t) - text_w(&FONT_T, "BPM") - 12);   /* left of BPM */
        cv_text(218 - text_w(&FONT_B, t) - text_w(&FONT_T, ext_active() ? "EXT" : "BPM"), 10, &FONT_T,
                ext_active() ? "EXT" : "BPM", ext_active() ? C_AMB : C_GRAY);
    }
    draw_batt(229, plat_battery());      /* UPSTREAM: the battery (CHOPPAH 1.0's), always at the right end */
    cv_rect(0, 27, 240, 1, now - ui.kick_t < 90u ? C_HI : C_LINE);   /* (TEST: lit on each kick) */
    if (st->playing && st->bar16 >= 0)   /* (TEST: the bar's beats, four ticks under the header, the one now lit) */
        cv_rect(2 + (st->bar16 >> 2) * 60, 26, 56, 1, C_GRAY);
    cv_blit(0, 0);
}

/* the whole break: its waveform, the slice markers, the slice sounding lit, the playhead (44 rows, under the tab
 * bar) */
static void chain_bands(void);
/* WASP: HOME › VOICE in design C, the scope: black, a dark green grid, the voice's trace in acid green, its
 * 16 slices between dashed lines with their numbers, the one sounding lit, the playhead white. The strip above: its
 * name, length, rate, mode */
#define VX_ACID RGB(255, 214, 0)
#define VX_GRID RGB(58, 48, 8)
#define VX_DIM RGB(222, 190, 80)
#define VX_LIT RGB(52, 43, 6)
static int8_t vx_lo[240], vx_hi[240];
static int32_t vx_key = -2;              /* (the voice whose columns those are: vox_i, its pointer's length) */
static uint32_t vx_len;
static void vx_cols(void)
{
    if (vx_key != vox_i || !vx_len) {
        vx_len = vox_peaks(vx_lo, vx_hi, 240u);
        vx_key = vox_i;
    }
}
static uint32_t vx_slen(const char *s) { uint32_t n = 0u; while (s[n]) n++; return n; }   /* (the device has no strlen) */

static void draw_voice_head(void)
{
    const uint8_t *bk;
    const bank_slot_t *sl = vox_i >= 0 ? vox_slot((uint32_t)vox_i, &bk) : 0;
    char t[40] = "", nm[13];
    uint32_t n = vox_count();
    cv_begin(240, 44, C_BLACK);
    if (ui.hvox == 2u) {                 /* (VOICE FX: its FILTER's kind, ALGORITHM; what it does) */
        text_in(4, 2, 70, 18, "FILTER /", VX_ACID, 1, 1);
        text_in(80, 2, 112, 18, VFT_NAME[vfx_kind()], C_WHITE, 1, 1);
        int_text((int32_t)vfx_kind() + 1, t);
        text_cat(t, "/");
        int_text(VF_N, t + vx_slen(t));
        text_in(192, 2, 44, 18, t, VX_DIM, 0, 0);
        text_in(4, 22, 232, 16, VFT_TEXT[vfx_kind()], VX_DIM, 0, 1);
        cv_rect(0, 42, 240, 1, VX_GRID);
        cv_blit(0, 44u);
        return;
    }
    text_in(4, 2, 70, 18, "VOICE /", VX_ACID, 1, 1);
    if (sl) {
        memcpy(nm, sl->name, 12u);
        nm[12] = 0;
        text_in(72, 2, 120, 18, nm, C_WHITE, 1, 1);
        int_text((int32_t)vox_i + 1, t);
        text_cat(t, "/");
        int_text((int32_t)n, t + vx_slen(t));
        text_in(192, 2, 44, 18, t, VX_DIM, 0, 0);
        t[0] = 0;
        int_text((int32_t)(sl->len * 100u / sl->rate / 100u), t);
        text_cat(t, ".");
        {
            uint32_t cs = sl->len * 100u / sl->rate % 100u;
            char c2[3] = {(char)('0' + cs / 10u), (char)('0' + cs % 10u), 0};
            text_cat(t, c2);
        }
        text_cat(t, " S  ");
        if (vox_bpm() > 0.0f) {          /* (measured: its own tempo, which it is stretched from) */
            uint32_t b10 = (uint32_t)(vox_bpm() * 10.0f + 0.5f);
            char c1[3] = {'.', (char)('0' + b10 % 10u), 0};
            int_text((int32_t)(b10 / 10u), t + vx_slen(t));
            text_cat(t, c1);
            text_cat(t, " BPM  ");
        } else {
            int_text((int32_t)(sl->rate / 1000u), t + vx_slen(t));
            text_cat(t, " KHZ  ");
        }
        int_text((int32_t)sl->nslices, t + vx_slen(t));
        text_cat(t, " SLICES  ");
        text_cat(t, VOX_MODE[set2.vox_mode % VOX_MODES]);
        text_in(4, 22, 232, 16, t, VX_DIM, 0, 1);
    } else {
        text_in(72, 2, 164, 18, "NO VOICE YET", C_WHITE, 1, 1);
        text_in(4, 22, 232, 16, "LOAD ONE: VOICE CHOP, THE EMULATOR PAGE", VX_DIM, 0, 1);
    }
    cv_rect(0, 42, 240, 1, VX_GRID);
    cv_blit(0, 44u);
}
static void draw_voice_rows(const brk_status_t *st, uint32_t keys)   /* (its 104 rows, drawn twice: the canvas holds 60) */
{
    const uint8_t *bk;
    const bank_slot_t *sl = vox_i >= 0 ? vox_slot((uint32_t)vox_i, &bk) : 0;
    int32_t y0 = 14, h = 72, mid = y0 + h / 2, k, x, cur = vox_slice();
    uint32_t n = sl ? sl->len : 0u, ns = sl ? sl->nslices : 0u;
    char t[24];                          /* (32 bits do for a place in it * 240: a voice fits a zone, under 2^19 samples; 64-bit
                                          * multiplies beside loads may corrupt a register, base/bsp/docs/CPU.md) */
    for (k = 1; k < 4; k++)              /* the grid */
        cv_rect(0, y0 + h * k / 4, 240, 1, VX_GRID);
    for (k = 1; k < 8; k++)
        cv_rect(240 * k / 8, y0, 1, h, VX_GRID);
    if (!sl || !n || !ns) {
        text_in(0, y0 + h / 2 - 9, 240, 18, "WHITE KEYS: A VOICE'S 16 SLICES", VX_DIM, 0, 0);
        return;
    }
    vx_cols();
    if (cur >= 0 && (uint32_t)cur < ns) {   /* the slice sounding, lit */
        int32_t a = (int32_t)(vox_sl((uint32_t)cur) * 240u / n), b = (int32_t)(vox_sl((uint32_t)cur + 1u) * 240u / n);
        cv_rect(a, y0, b - a > 1 ? b - a : 1, h, VX_LIT);
    }
    for (x = 0; x < 240; x++) {          /* the trace, coloured by its level as an XDJ's (WASP, 22 Dec 2026, DJ Poloch
                                          * 23): quiet a deep orange, most of it yellow, the loudest near white */
        int32_t hi = vx_hi[x] * (h / 2 - 2) / 128, lo = vx_lo[x] * (h / 2 - 2) / 128;
        int32_t a = vx_hi[x] > -vx_lo[x] ? vx_hi[x] : -vx_lo[x], g, bl;   /* (0..128) */
        if (a < 48) {                    /* orange (255, 110, 0) up to yellow (255, 214, 0) */
            g = 110 + a * 104 / 48;
            bl = 0;
        } else if (a < 96) {
            g = 214;
            bl = 0;
        } else {                         /* yellow up to a pale yellow (255, 246, 190) */
            g = 214 + (a - 96) * 32 / 32;
            bl = (a - 96) * 190 / 32;
        }
        g = g > 246 ? 246 : g;
        bl = bl > 190 ? 190 : bl;
        cv_rect(x, mid - hi, 1, hi - lo + 1, (uint16_t)RGB(255, g, bl));
    }
    for (k = 0; k < (int32_t)ns && k < 16; k++) {   /* the slices: dashed lines, numbers, keys held */
        int32_t a = (int32_t)(vox_sl((uint32_t)k) * 240u / n), b = (int32_t)(vox_sl((uint32_t)k + 1u) * 240u / n), yy;
        uint16_t lc = k == cur ? C_WHITE : C_GRAY;
        if (k)
            for (yy = y0 - 2; yy < y0 + h; yy += 4)
                cv_rect(a, yy, 1, 2, lc);
        if (keys >> WK[k] & 1u)
            cv_rect(a + 1, 0, b - a - 1 > 1 ? b - a - 1 : 1, 2, C_WHITE);
        if (b - a >= 9) {
            int_text(k + 1, t);
            text_in(a, 2, b - a, 11, t, k == cur ? C_WHITE : VX_DIM, 0, 0);
        }
    }
    if (cur >= 0) {                      /* the playhead */
        int32_t px = (int32_t)(vox_pos() * 240.0f / (float)n);
        if (px >= 0 && px < 240)
            cv_rect(px, y0, 1, h, C_WHITE);
    }
    cv_rect(0, y0 + h + 1, 240, 1, VX_GRID);
    if (PAT_VOX(set.pattern))            /* (the keys in the pattern: a mark on each one's 16th of 32) */
        for (k = 0; k < (int32_t)PAT_STEPS; k++) {
            uint32_t v = (uint32_t)pat_now()->st[k][2] >> 3;
            if (v && v != VOX_OFF)
                cv_rect(k * 15 / 2, y0 + h, 6, 3, C_WHITE);
        }
    if (cur >= 0 && (uint32_t)cur < ns) {
        uint32_t ms = (vox_sl((uint32_t)cur + 1u) - vox_sl((uint32_t)cur)) * 1000u / sl->rate;
        t[0] = 0;
        text_cat(t, "SLICE ");
        int_text(cur + 1, t + vx_slen(t));
        text_cat(t, "  ");
        int_text((int32_t)ms, t + vx_slen(t));
        text_cat(t, " MS");
        text_in(4, y0 + h + 3, 150, 14, t, VX_ACID, 0, 1);
    } else
        text_in(4, y0 + h + 3, 150, 14, st->playing ? "KEYS 1-16: THE SLICES" : "HOLD A KEY: K1-K4 CUT", VX_DIM, 0, 1);
    text_in(150, y0 + h + 3, 86, 14, ui.hvox == 2u ? "ALGO: FILTER" : "ALGO: VOICE", VX_DIM, 0, 0);
}
static void draw_voice(const brk_status_t *st, uint32_t keys)
{
    uint32_t row;
    for (row = 0; row < 2u; row++) {
        cv_begin(240, 52, C_BLACK);
        cv_oy = -(int32_t)row * 52;
        draw_voice_rows(st, keys);
        cv_oy = 0;
        cv_blit(0, 88u + row * 52u);
    }
}

static void draw_wave(const brk_status_t *st, const brk_break_t *b)
{
    if (ui.page == PG_HOME && ui.hvox) {
        (void)st;
        (void)b;
        draw_voice_head();               /* (WASP: HOME › VOICE's strip) */
        return;
    }
    uint32_t i;
    int32_t H = TALL_PAGE ? 20 : 44, M = H / 2;   /* (1 Dec 2026: 20 rows there, the grid under it) */
    if (ui.page == PG_HOME && ui.hkick && kkv_view())
        return;                          /* (19 Dec 2026: KICKS's TOP and SCROLL views draw the strip themselves,
                                          * cdj.c draw_kkscroll) */
    cv_begin(240, (uint32_t)H, C_BLACK);
#if LB_NOBRK                             /* (KICKER: no break: the strip is what leaves the mix, the kicks and drums,
                                          * the last bar scrolling in from the right as HOME's CDJ view, a column a 15th
                                          * of a 16th; the beats ticked, the bar's first lit) */
    (void)b;
    (void)i;
    {
        uint32_t w = scope_w, x;
        int32_t s16 = st->bar16 >= 0 ? st->bar16 : 0, k;
        float spx = 15.0f, ph = st->playing ? st->phase : 0.0f;
        for (x = 0; x < 240u; x++) {
            uint32_t back = 239u - x, m;
            const uint8_t *v;
            int32_t h;
            if (back >= w || back >= SCOPE_N)
                continue;
            v = scope[(w - 1u - back) % SCOPE_N];
            h = (int32_t)((uint32_t)v[3] * (uint32_t)(M - 1) / 255u);
            m = v[0] > v[1] ? v[0] : v[1];
            if (v[2] > m)
                m = v[2];
            if (!m || !h)
                continue;
            if (strip_style() == SS_GREY)
                cv_rect((int32_t)x, M - h, 1, 2 * h + 1, C_GRAY);
            else
                wave_col((int32_t)x, M, h, v[0], v[1], v[2], 110u + (uint32_t)v[3] * 145u / 255u, ws_style(), 0);
        }
        for (k = 0; k < 5; k++) {        /* the beats back from now */
            int32_t at = s16 - s16 % 4 - 4 * k, xb = 239 - (int32_t)((float)(s16 % 4 + 4 * k) * spx + ph * spx);
            if (xb < 0)
                break;
            cv_rect(xb, 0, 1, 4, ((at % 16) + 16) % 16 ? C_GRAY : C_HI);
            cv_rect(xb, H - 4, 1, 4, ((at % 16) + 16) % 16 ? C_GRAY : C_HI);
        }
        cv_rect(238, 0, 2, H, C_WHITE);  /* the playhead, at the edge */
    }
    cv_blit(0, 44);
    return;
#endif
    if (b && b->len) {
        int32_t lit_a = -1, lit_z = -1;
        if (st->slice >= 0) {
            lit_a = (int32_t)(b->slice[st->slice] * 240u / b->len);
            lit_z = (int32_t)(b->slice[st->slice + 1] * 240u / b->len);
            cv_rect(lit_a, 1, lit_z - lit_a, H - 2, C_BLOCK);
            if (set.gate && set.gate < 100u && st->key < 0)   /* gated: only the part that sounds lit */
                lit_z = lit_a + ((lit_z - lit_a) * (int32_t)set.gate + 99) / 100;
        }
        if (strip_style() == SS_GREY)    /* (GREY: as it always was, the peaks) */
            for (i = 0; i < 240u; i++) {
                int32_t h = wave_px[i] * 5 * H / 264;
                cv_rect((int32_t)i, M - h, 1, 2 * h + 1, (int32_t)i >= lit_a && (int32_t)i < lit_z ? C_HI : C_DIM);
            }
        else {                           /* (0.9.70, UPSTREAM: in colour, by its level as heard; the beats behind, the
                                          * bar's first brighter; out of the slice sounding a little darker) */
            uint32_t nb = (b->bars ? b->bars : 2u) * 4u, k;
            for (k = 1u; k < nb; k++)
                cv_rect((int32_t)(k * 240u / nb), H / 7, 1, H - H / 7, k % 4u ? C_LINE : C_DIM);
            for (i = 0; i < 240u; i++)
                wave_col((int32_t)i, M, H == 44 ? wave_b[i][0] : wave_b[i][0] * H / 44, wave_b[i][1], wave_b[i][2], wave_b[i][3],
                         (int32_t)i >= lit_a && (int32_t)i < lit_z ? 255u : 185u, SS_WS[strip_style()], 0);
        }
        for (i = 1; i < b->nslices; i++)
            cv_rect((int32_t)(b->slice[i] * 240u / b->len), 0, 1, H / 9, C_GRAY);
        if (st->slice >= 0)
            cv_rect((int32_t)((uint32_t)st->pos * 240u / b->len), 0, 1, H, C_WHITE);
    }
    if (HOME_PG(ui.page))
        chain_bands();
    cv_blit(0, 44);
}
static void chain_bands(void)
{
    {                                    /* (15 Dec 2026, as the bar's beats under the header): the chain playing,
                                          * a band a place over the wave's top, the one playing lit, the places a drop
                                          * lands on (its first and its half) brighter, the one a drop goes to blinking */
        uint8_t rows[8];
        int32_t at;
        uint32_t n = chain_rows(rows, &at), i;
        if (!ui.trk_on)
            for (i = 0; i < n; i++) {
                int32_t x = 2 + (int32_t)(i * 240u / n);
                uint16_t c = ch_drow == (int8_t)(rows[i] + (chain_brk() ? 8u : 0u)) && (int32_t)i != at ? (plat_ms() >> 8 & 1u ? C_WHITE : C_GRAY)
                           : (int32_t)i == at ? C_HI : chain_landing(i, n) ? C_GRAY : C_DIM;
                cv_rect(x, 0, (int32_t)(240u / n) - 4, 2, c);
            }
    }
}

/* (18 Dec 2026, a TEST, issue #10) HOME › KICKS: the sixteen white keys as tiles where the slices are, each its rhythm
 * in sixteen dots (the triplets twelve, three a row), the 16th playing white; the key held (LATCH: latched) framed white; 16 a kick by hand; K2 OFF:
 * dimmed, the keys the slices. hk_tile one tile, 28 x 50 at x of the canvas (19 Dec 2026: SCROLL's key playing too) */
LC_NOINLINE static void hk_tile(uint32_t k, int32_t x, uint32_t keys, int32_t now)   /* (noinline: the checker names it) */
{
    uint32_t j;
    char t[4];
    int32_t held = kk_lat && k < 15u ? (int32_t)k == kr_lat : (int32_t)((keys >> WK[k]) & 1u);   /* (LATCH: the latched) */
    uint32_t co = 0u;                    /* (CHAIN: its place in the chain, 1..4, 0 out of it) */
    int on;
    if (kk_mode == 4u) {                 /* (18 Dec 2026, CHAIN: its keys framed, the one playing lit, blinking) */
        for (j = 0; j < kk_cn; j++)
            if (kk_chn[j] == (int8_t)k)
                co = j + 1u;
        held = co != 0u;
        on = co && kick_rcn && co - 1u == kick_rci % kick_rcn && (plat_ms() / 250u & 1u);
    } else
        on = kk_mode && held;
    uint16_t ground = on ? C_BLOCK_HI : C_BLOCK;
    cv_rect(x, 0, 28, 50, held ? C_WHITE : ground);
    if (held)
        cv_rect(x + 2, 2, 24, 46, ground);
    if (k == 15u) {                      /* (a kick by hand: its shape) */
        for (j = 0; j < 22u; j++) {
            int32_t h = (int32_t)(30u - j * 30u / 24u);
            cv_rect(x + 3 + (int32_t)j, 18 - h / 2, 1, h, !kk_mode ? C_LINE : on ? C_BLACK : C_HI);
        }
    } else                               /* (18 Dec 2026: the bank played, SEQ › KICK KEYS) */
        kr_dots(x + 3, 4, 7, k, on, on ? now : -1, kk_mode ? C_HI : C_GRAY);
    int_text((int32_t)k + 1, t);
    text_in(x + 2, 31, co ? 13 : 24, 16, t, on ? C_BLACK : kk_mode ? C_AMB : C_LINE, 0, 1);
    if (co) {                            /* (its place in the chain, boxed at the right) */
        char c2[2] = {(char)('0' + co), 0};
        cv_rect(x + 14, 33, 10, 13, on ? C_BLACK : C_WHITE);
        text_in(x + 14, 33, 10, 13, c2, on ? C_WHITE : C_BLACK, 0, 0);
    }
}
static int32_t kk_now(const brk_status_t *st) { return st->playing && st->bar64 >= 0 ? st->bar64 & 15 : -1; }
LC_NOINLINE static void draw_kkeys(const brk_status_t *st, uint32_t keys)   /* (noinline: the checker names it) */
{
    uint32_t row, k;
    for (row = 0; row < 2u; row++) {
        cv_begin(240, 52, C_BLACK);
        for (k = row * 8u; k < row * 8u + 8u; k++)
            hk_tile(k, 1 + (int32_t)(k % 8u) * 30, keys, kk_now(st));
        cv_blit(0, 88u + row * 52u);
    }
}
static void draw_blocks(const brk_status_t *st, uint32_t keys)
{
    uint32_t row, k, c;
    char t[4];
    for (row = 0; row < 2u; row++) {
        cv_begin(240, 52, C_BLACK);
        for (k = row * 8u; k < row * 8u + 8u; k++) {
            int32_t x = 1 + (int32_t)(k % 8u) * 30, held = (keys >> WK[k]) & 1u;
            int on = ui.rec && !st->playing ? k == rec_step % 16u   /* UPSTREAM: REC stopped, the step the
                                          * next key writes (its half: REC STEP's popup) */
                                            : st->slice == (int32_t)k, have = k < blk_n;
            uint16_t ground = on ? C_BLOCK_HI : C_BLOCK, ink = on ? C_BLACK : have ? C_GRAY : C_LINE;
            cv_rect(x, 0, 28, 50, held ? C_WHITE : ground);
            if (held)
                cv_rect(x + 2, 2, 24, 46, ground);
            if (have) {
                /* (15 Dec 2026): each column in the strip's colours (SYSTEM › DISPLAY's PRESETS; GREY as before), from
                 * wave_b's columns of the slice's span, as ROLL VIEW's COLOR */
                const brk_break_t *bw = brk_get_break();
                uint32_t ss = strip_style(), wa = 0u, wz = 1u;
                int col = ss != SS_GREY && bw && bw->len && k < BRK_MAX_SLICES;
                if (col) {
                    wa = bw->slice[k] * 240u / bw->len;
                    wz = bw->slice[k + 1u] * 240u / bw->len;
                    if (wz <= wa)
                        wz = wa + 1u;
                }
                for (c = 0; c < BLK_W - 4u; c++) {   /* the slice's shape, 22 columns of its 26, lower: the role's letter above */
                    int32_t h = blk_px[k][c * BLK_W / (BLK_W - 4u)] * 9 / 10;
                    uint32_t w = wa + (wz - wa) * c / (BLK_W - 4u);
                    if (w > 239u)
                        w = 239u;
                    if (col && h > 0 && (wave_b[w][1] | wave_b[w][2] | wave_b[w][3]))
                        wave_col(x + 3 + (int32_t)c, 24, h / 2, wave_b[w][1], wave_b[w][2], wave_b[w][3], on ? 255u : 215u,
                                 SS_WS[ss], 0);
                    else
                        cv_rect(x + 3 + (int32_t)c, 24 - h / 2, 1, h + 1, ink);
                }
            }
            if (have) {                  /* (29 Nov 2026, UPSTREAM, as CHOPPAH's: the slice's role heard, K S H P, top
                                          * left: brk_auto_roles, the Slice Map CHAOS uses) */
                const brk_break_t *bb = brk_get_break();
                uint32_t r = bb && k < BRK_MAX_SLICES ? bb->roles[k] : 0u;
                const char *rl = r & 1u << BRK_ROLE_KICK ? "K" : r & 1u << BRK_ROLE_SNARE ? "S" :
                                 r & 1u << BRK_ROLE_HAT ? "H" : r & 1u << BRK_ROLE_PERC ? "P" : "";
                if (rl[0])               /* (white, as at first, the shape lower so they never meet: UPSTREAM "pas fan
                                          * des couleurs") */
                    cv_text(x + 3, 0, &FONT_XS, rl, on ? C_BLACK : C_WHITE);   /* (15 Dec 2026: a pixel up, clear of
                                          * the shape) */
            }
            int_text((int32_t)k + 1, t);
            cv_text(x + 3, 35, &FONT_T, t, on ? C_BLACK : have ? C_AMB : C_LINE);
            if (have && key_custom((int)k))  /* a loop of its own: a dot */
                cv_rect(x + 21, 39, 4, 4, on ? C_BLACK : C_HI);
            if (have && (set.slx[k].type || set.slx[k].level < 100u))   /* an effect of its own: its tag (15 Dec
                                          * 2026: a saved type past BRK_SLX none, as the engine and keys.c read it) */
                cv_text(x + 13, 35, &FONT_XS, set.slx[k].type ? SLX_TAG[set.slx[k].type < BRK_SLX ? set.slx[k].type : 0u] : "LV",
                        on ? C_BLACK : C_HI);
        }
        cv_blit(0, 88u + row * 52u);
    }
}
