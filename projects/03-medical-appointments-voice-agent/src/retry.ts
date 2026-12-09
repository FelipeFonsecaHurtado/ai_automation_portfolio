import { ProviderError } from "./types.ts";

export interface RetryOptions {
  /** Intentos en total, incluido el primero. */
  attempts?: number;
  baseDelayMs?: number;
  /** Se puede reemplazar en las pruebas para no esperar de verdad. */
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (error: ProviderError, attempt: number) => void;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Reintenta SOLO cuando el proveedor responde 5xx (falla del proveedor, probablemente pasajera).
 * Un 4xx (403, 404, 409, 422) es un error de la petición: reintentar no lo arregla y esconderlo
 * dejaría al agente sin datos, así que se devuelve de inmediato.
 *
 * Importante: reintentar solo es seguro si la operación es idempotente (ver createAppointment).
 * Ojo con el tiempo total: el agente de voz espera un máximo por herramienta; los reintentos
 * cuentan dentro de ese tiempo.
 */
export async function withRetry<T>(operation: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const { attempts = 3, baseDelayMs = 400, sleep = realSleep, onRetry } = options;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const retryable = error instanceof ProviderError && error.status >= 500 && error.status <= 599;
      if (!retryable || attempt === attempts) throw error;
      onRetry?.(error, attempt);
      await sleep(baseDelayMs * 2 ** (attempt - 1));
    }
  }
  throw lastError;
}
