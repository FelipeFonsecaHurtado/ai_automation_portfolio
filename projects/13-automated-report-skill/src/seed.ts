import type { DatabaseSync } from "node:sqlite";
import { addDays, weekdayIndex } from "./dates.ts";

// Datos 100 % inventados de una tienda en línea ficticia: 30 días de llamadas, siempre las mismas
// (generador con semilla fija), para que los ejemplos y los tests sean reproducibles.

export interface SeedOptions {
  start?: string;
  end?: string;
  /** Día con una carga que se cortó a mitad de camino (para enseñar qué hace el reporte con datos incompletos). */
  incompleteDay?: string | null;
  incompleteFromHour?: number;
  /** Día con una hora de espera larga (para que el reporte tenga algo que contar). */
  incidentDay?: string | null;
  seed?: number;
}

export const DEFAULTS = {
  start: "2026-11-19",
  end: "2026-12-18",
  incompleteDay: "2026-12-17",
  incompleteFromHour: 11,
  incidentDay: "2026-12-18",
  seed: 13,
} as const;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Llamadas por día de la semana (0 = domingo) y peso de cada hora de 8:00 a 19:59.
const DAY_VOLUME = [45, 200, 190, 185, 185, 175, 90];
const HOUR_WEIGHTS = [4, 8, 12, 10, 7, 6, 8, 10, 9, 7, 5, 3];
const FIRST_HOUR = 8;

interface Generated {
  startedAt: string;
  queue: string;
  handledBy: string;
  transferred: number;
  outcome: string;
  durationS: number;
  waitS: number;
  hour: number;
}

export function seedDemo(db: DatabaseSync, options: SeedOptions = {}): number {
  const o = { ...DEFAULTS, ...options };
  const rand = mulberry32(o.seed);
  const exp = (mean: number): number => -mean * Math.log(1 - rand());
  const totalWeight = HOUR_WEIGHTS.reduce((a, b) => a + b, 0);
  const pickHour = (): number => {
    let x = rand() * totalWeight;
    for (let i = 0; i < HOUR_WEIGHTS.length; i++) {
      x -= HOUR_WEIGHTS[i] ?? 0;
      if (x < 0) return FIRST_HOUR + i;
    }
    return FIRST_HOUR + HOUR_WEIGHTS.length - 1;
  };

  const insert = db.prepare(
    "INSERT INTO calls (id, started_at, queue, handled_by, transferred, outcome, duration_s, wait_s) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  let id = 0;
  let inserted = 0;
  db.exec("BEGIN");
  for (let date = o.start; date <= o.end; date = addDays(date, 1)) {
    const volume = Math.round((DAY_VOLUME[weekdayIndex(date)] ?? 100) * (0.9 + 0.2 * rand()));
    const day: Generated[] = [];
    for (let n = 0; n < volume; n++) {
      const hour = pickHour();
      const minute = Math.floor(rand() * 60);
      const second = Math.floor(rand() * 60);
      const p2 = (x: number): string => String(x).padStart(2, "0");
      const queue = rand() < 0.45 ? "ventas" : "soporte";
      const handledBy = rand() < 0.78 ? "agente" : "persona";
      const transferred = handledBy === "agente" && rand() < (queue === "soporte" ? 0.24 : 0.13) ? 1 : 0;
      const slow = date === o.incidentDay && hour >= 11 && hour <= 12;
      const waitMean = handledBy === "agente" ? (slow ? 20 : 4) : slow ? 150 : 35;
      const waitS = Math.round(exp(waitMean));
      const abandoned = handledBy === "persona" && rand() < Math.min(0.6, waitS / 600);
      let outcome = "abandonada";
      let durationS = 0;
      if (!abandoned) {
        const r = rand();
        outcome =
          queue === "ventas"
            ? r < 0.38
              ? "venta"
              : r < 0.85
                ? "resuelta"
                : "sin-resolver"
            : r < 0.78
              ? "resuelta"
              : "sin-resolver";
        const mean = transferred ? 330 : handledBy === "agente" ? 150 : 280;
        durationS = Math.max(20, Math.round(exp(mean)));
      }
      day.push({
        startedAt: `${date} ${p2(hour)}:${p2(minute)}:${p2(second)}`,
        queue,
        handledBy,
        transferred,
        outcome,
        durationS,
        waitS,
        hour,
      });
    }
    day.sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
    for (const c of day) {
      id += 1;
      if (date === o.incompleteDay && c.hour >= o.incompleteFromHour) continue; // la carga se cortó
      insert.run(id, c.startedAt, c.queue, c.handledBy, c.transferred, c.outcome, c.durationS, c.waitS);
      inserted += 1;
    }
  }
  db.exec("COMMIT");
  return inserted;
}
