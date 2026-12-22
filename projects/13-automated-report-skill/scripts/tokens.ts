// Uso: node scripts/tokens.ts <base.db> <AAAA-MM-DD>
// Compara cuánto texto tendrías que pegarle a una IA con las llamadas en bruto frente al reporte ya calculado.
import { openReadOnly } from "../src/db.ts";
import { compareTokens } from "../src/tokens.ts";

const [file, date] = process.argv.slice(2);
if (!file || !date) {
  console.error("Uso: node scripts/tokens.ts <base.db> <AAAA-MM-DD>");
  process.exit(2);
}
const db = openReadOnly(file);
const c = compareTokens(db, date);
db.close();
console.log(`Para que una IA redacte el reporte del ${date}:`);
console.log(`  pegándole las llamadas en bruto (día + 4 días comparables, ${c.rawRows} filas): ~${c.rawTokens} tokens`);
console.log(`  dándole el reporte ya calculado:                                       ~${c.reportTokens} tokens`);
console.log(`  el reporte ocupa unas ${c.ratio} veces menos.`);
console.log("Estimación gruesa (caracteres ÷ 4), no el conteo real de ningún modelo; y sin contar el tiempo de revisar a mano.");
