/* Small helpers the scripts under tools/ share, so that each is written once
   (#234). What the app and the server also need lives in src/js/core/ and is
   imported from there: `esc` and `pct` from src/js/core/html.js. */

import { pct } from "../src/js/core/html.js";

/** Wait `ms` milliseconds. */
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** A share (0.123) as the owner reads it in a terminal: "12,3%", one decimal,
    a decimal comma. */
export const pctIs = (share) => `${String(pct(share, 1, 1)).replace(".", ",")}%`;
