// Uso: node scripts/make-demo-data.ts [salida.csv]
// Reescribe el archivo de llamadas ficticias de examples/ (siempre sale igual).
import { writeFileSync } from "node:fs";
import { generateDemoCsv } from "../src/demoData.ts";

const out = process.argv[2] ?? "examples/calls-demo.csv";
writeFileSync(out, generateDemoCsv());
console.log(`Escrito ${out}`);
