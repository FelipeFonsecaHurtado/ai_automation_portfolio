// Las dos tablas de datos de ejemplo que el flujo lee en n8n (se importan como CSV).
import { readFileSync } from "node:fs";

export interface EmailRow {
  correo: string;
  cliente: string;
  confirmado: boolean;
  persona: string;
}

export interface FichaRow {
  cliente: string;
  ficha: string;
}

export interface Tables {
  correos: EmailRow[];
  fichas: FichaRow[];
}

const DATA = new URL("../data/", import.meta.url);

/** CSV básico: comillas dobles, comillas escapadas ("") y saltos de línea dentro de comillas. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/\r\n?/g, "\n");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function records(file: string, columns: string[]): Record<string, string>[] {
  const [header, ...body] = parseCsv(readFileSync(new URL(file, DATA), "utf8"));
  if (!header || header.join("|") !== columns.join("|")) {
    throw new Error(`${file}: las columnas deben ser ${columns.join(", ")}`);
  }
  return body.map((cells) => Object.fromEntries(columns.map((c, i) => [c, cells[i] ?? ""])));
}

function toBool(value: string, where: string): boolean {
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${where}: «confirmado» debe ser true o false, no «${value}»`);
}

export function loadTables(): Tables {
  return {
    correos: records("correos-por-cliente.csv", ["correo", "cliente", "confirmado", "persona"]).map((r) => ({
      correo: r.correo!,
      cliente: r.cliente!,
      confirmado: toBool(r.confirmado!, r.correo!),
      persona: r.persona!,
    })),
    fichas: records("fichas-de-clientes.csv", ["cliente", "ficha"]).map((r) => ({ cliente: r.cliente!, ficha: r.ficha! })),
  };
}
