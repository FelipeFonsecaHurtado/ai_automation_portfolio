// Prueba rápida desde la terminal.
// Uso: npm run demo -- "tomorrow morning" America/Los_Angeles
//      npm run demo -- "mañana por la tarde" America/Bogota

import { resolveCallbackTime } from "../src/callbackTime.ts";

const [text = "tomorrow morning", timeZone = "America/Los_Angeles"] = process.argv.slice(2);

const result = resolveCallbackTime(text, { timeZone, reference: new Date() });
console.log(JSON.stringify(result, null, 2));
