# SMG-28 editor sheet baseline

- Commit: `1526740`
- Date: 2026-12-21

Method: desktop Chromium (Playwright), plain viewport resize to each size, no touch or device emulation, localStorage and sessionStorage cleared and the page reloaded before every run so no "Continua / Nuovo progetto" dialog appears. Page served from the repo root by a static Node server at `http://localhost:<port>/index.html`. On the home click `#path-free` ("Crea"), wait for `#screen-free` to be visible, click the format card (`[data-free-tipo="biglietto|striscione|certificato|segnalibro"]`), click `#btn-free-start` ("Inizia!", default white background), wait for `#editor` to be visible, wait 600 ms, then read `document.getElementById('card-canvas').getBoundingClientRect()` width and height twice, 200 ms apart (both reads were identical in every run).

| Viewport | Format | #card-canvas width (px) | #card-canvas height (px) |
|---|---|---|---|
| 1180x740 | Biglietto | 460.50 | 306.99 |
| 1180x740 | Striscione | 900.00 | 225.00 |
| 1180x740 | Certificato | 217.07 | 307.00 |
| 1180x740 | Segnalibro | 102.33 | 307.00 |
| 844x390 | Biglietto | 468.00 | 311.99 |
| 844x390 | Striscione | 750.00 | 187.50 |
| 844x390 | Certificato | 220.61 | 312.00 |
| 844x390 | Segnalibro | 104.00 | 312.00 |
| 667x375 | Biglietto | 445.50 | 296.99 |
| 667x375 | Striscione | 573.00 | 143.25 |
| 667x375 | Certificato | 210.00 | 297.00 |
| 667x375 | Segnalibro | 99.00 | 297.00 |
| 1366x657 | Biglietto | 460.50 | 306.99 |
| 1366x657 | Striscione | 900.00 | 225.00 |
| 1366x657 | Certificato | 217.07 | 307.00 |
| 1366x657 | Segnalibro | 102.33 | 307.00 |

Notes:
- Choosing a format card only selects it; the editor opens after `#btn-free-start` ("Inizia!"). That extra click is part of the method. Default background kept (white).
- The rotate hint (`#rotate-hint`) was not displayed in any run.
- Reloading from inside the editor triggers a `beforeunload` dialog; the runs accepted it. Storage was cleared after each navigation, before the reload.
- 1180x740 and 1366x657 give identical sheet sizes (desktop sizes are the same at both viewports).
