/**
 * Erlang C: cuántas personas hacen falta para que las llamadas esperen poco.
 * Supone llegadas al azar, tiempos de atención con promedio fijo y que nadie cuelga mientras espera
 * (por eso tiende a pedir algo más de gente de la necesaria).
 */

/** Probabilidad de bloqueo de Erlang B con `n` líneas y `a` erlangs, por recurrencia (estable con cargas grandes). */
export function erlangB(a: number, n: number): number {
  let b = 1;
  for (let k = 1; k <= n; k++) b = (a * b) / (k + a * b);
  return b;
}

/** Probabilidad de que una llamada tenga que esperar (fórmula C de Erlang). 1 si la carga no cabe en `n` personas. */
export function waitProbability(a: number, n: number): number {
  if (a <= 0) return 0;
  if (n <= a) return 1;
  const b = erlangB(a, n);
  return b / (1 - (a / n) * (1 - b));
}

/** Parte de las llamadas contestadas en `targetSeconds` o menos. */
export function serviceLevel(a: number, n: number, ahtSeconds: number, targetSeconds: number): number {
  if (a <= 0) return 1;
  if (n <= a) return 0;
  return 1 - waitProbability(a, n) * Math.exp((-(n - a) * targetSeconds) / ahtSeconds);
}

/** Espera media de todas las llamadas, en segundos. Infinity si la carga no cabe. */
export function averageWait(a: number, n: number, ahtSeconds: number): number {
  if (a <= 0) return 0;
  if (n <= a) return Infinity;
  return (waitProbability(a, n) * ahtSeconds) / (n - a);
}

export const occupancy = (a: number, n: number): number => (n <= 0 ? 0 : a / n);

const MAX_AGENTS = 100_000;

/** Menos personas en línea que cumplen el nivel de servicio y no pasan del tope de ocupación. 0 si no hay carga. */
export function requiredAgents(
  a: number,
  ahtSeconds: number,
  target: { target: number; seconds: number },
  maxOccupancy: number,
): number {
  if (a <= 0) return 0;
  for (let n = Math.max(1, Math.floor(a) + 1); n <= MAX_AGENTS; n++) {
    if (occupancy(a, n) <= maxOccupancy && serviceLevel(a, n, ahtSeconds, target.seconds) >= target.target) return n;
  }
  throw new Error(`la carga de ${a.toFixed(1)} erlangs necesita más de ${MAX_AGENTS} personas: revisa los datos`);
}
