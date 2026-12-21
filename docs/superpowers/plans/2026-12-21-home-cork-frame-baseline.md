# SMG-28 editor sheet baseline

- Commit: `1526740`
- Date: 2026-12-21

Method: desktop Chromium (Playwright), plain viewport resize to each size, no touch or device emulation, localStorage and sessionStorage cleared and the page reloaded before every run so no "Continua / Nuovo progetto" dialog appears. Page served from the repo root by a static Node server at `http://localhost:<port>/index.html`. On the home click `#path-free` ("Crea"), wait for `#screen-free` to be visible, click the format card (`[data-free-tipo="biglietto|striscione|certificato|segnalibro"]`), click `#btn-free-start` ("Inizia!", default white background), wait for `#editor` to be visible, wait 600 ms, then read `document.getElementById('card-canvas').getBoundingClientRect()` width and height twice, 200 ms apart (both reads were identical in every run).

Columns: before = commit `1526740`, after = commit `d9056dd` (same method, same day). Delta = after minus before. Rows marked `*` use a re-measured before value (see the After note).

| Viewport | Format | before w (px) | before h (px) | after (d9056dd) w (px) | after (d9056dd) h (px) | delta w | delta h |
|---|---|---|---|---|---|---|---|
| 1180x740 | Biglietto | 460.50 (re-measured 639.00 *) | 306.99 (re-measured 425.99 *) | 621.00 | 413.99 | -18.00 * | -12.00 * |
| 1180x740 | Striscione | 900.00 | 225.00 | 900.00 | 225.00 | 0.00 | 0.00 |
| 1180x740 | Certificato | 217.07 (re-measured 301.21 *) | 307.00 (re-measured 426.00 *) | 292.73 | 414.00 | -8.48 * | -12.00 * |
| 1180x740 | Segnalibro | 102.33 (re-measured 142.00 *) | 307.00 (re-measured 426.00 *) | 138.00 | 414.00 | -4.00 * | -12.00 * |
| 844x390 | Biglietto | 468.00 | 311.99 | 450.00 | 299.99 | -18.00 | -12.00 |
| 844x390 | Striscione | 750.00 | 187.50 | 738.00 | 184.50 | -12.00 | -3.00 |
| 844x390 | Certificato | 220.61 | 312.00 | 212.12 | 300.00 | -8.49 | -12.00 |
| 844x390 | Segnalibro | 104.00 | 312.00 | 100.00 | 300.00 | -4.00 | -12.00 |
| 667x375 | Biglietto | 445.50 | 296.99 | 427.50 | 284.99 | -18.00 | -12.00 |
| 667x375 | Striscione | 573.00 | 143.25 | 561.00 | 140.25 | -12.00 | -3.00 |
| 667x375 | Certificato | 210.00 | 297.00 | 201.52 | 285.00 | -8.48 | -12.00 |
| 667x375 | Segnalibro | 99.00 | 297.00 | 95.00 | 285.00 | -4.00 | -12.00 |
| 1366x657 | Biglietto | 460.50 | 306.99 | 496.50 | 330.99 | +36.00 | +24.00 |
| 1366x657 | Striscione | 900.00 | 225.00 | 900.00 | 225.00 | 0.00 | 0.00 |
| 1366x657 | Certificato | 217.07 | 307.00 | 234.04 | 331.00 | +16.97 | +24.00 |
| 1366x657 | Segnalibro | 102.33 | 307.00 | 110.33 | 331.00 | +8.00 | +24.00 |

Notes:
- Choosing a format card only selects it; the editor opens after `#btn-free-start` ("Inizia!"). That extra click is part of the method. Default background kept (white).
- The rotate hint (`#rotate-hint`) was not displayed in any run.
- Reloading from inside the editor triggers a `beforeunload` dialog; the runs accepted it. Storage was cleared after each navigation, before the reload.
- The original note said 1180x740 and 1366x657 gave identical sheet sizes. That was wrong for 1180x740: the four 1180x740 "before" values above equal the 1366x657 values, so that run was not at 1180x740. Re-measuring commit `1526740` (git archive, opened from `file://`, same method, viewport confirmed 1180x740 by `innerWidth x innerHeight`) gives Biglietto 639.00x425.99, Striscione 900.00x225.00, Certificato 301.21x426.00, Segnalibro 142.00x426.00. The 844x390 and 1366x657 values were re-checked the same way for Biglietto (468.00x311.99 and 460.50x306.99) and match the table. The `*` deltas use the re-measured values.

## After (d9056dd)

- Commit: `d9056dd`
- Date: 2026-12-21
- Same method as above (plain resize, no touch emulation, storage cleared and reload before every run, same clicks, 600 ms wait, two reads 200 ms apart; both reads identical in every run). One fresh browser context per run.
- Pass criterion: at 1180x740, 844x390 and 667x375 each `#card-canvas` is at most 12px smaller than before in the dimension it is constrained by; at 1366x657 equal or larger.
- Result: 16 of 16 rows pass. Touch sizes lose exactly 12px (2 x 6px frame edge) in the constrained dimension (height for Biglietto, Certificato, Segnalibro; width for Striscione at 844x390 and 667x375). Striscione at 1180x740 stays at the 900px cap. At 1366x657 (desktop frame, border 26px to 14px) every sheet is larger.
