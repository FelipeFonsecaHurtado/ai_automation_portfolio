export type Lang = "es" | "en";

/** Todos los números de los ejemplos son ficticios: cámbialos por los tuyos. */
export interface Scenario {
  name: string;
  /** Texto libre, solo para mostrar (USD, COP...). El programa no convierte monedas. */
  currency: string;
  /** Tamaño de cada franja de análisis, en minutos. Debe dividir 60 (15, 30, 60...). */
  intervalMinutes: number;
  /** Llamadas entrantes en un día típico. */
  callsPerDay: number;
  /** Hora de apertura (0 a 23) y de cierre (1 a 24). */
  openHour: number;
  closeHour: number;
  /** Peso relativo de cada hora abierta (largo = closeHour − openHour). Si falta, todas pesan igual. */
  hourlyWeights?: number[];
  /** Tiempo medio de operación (TMO), en segundos, separado por partes. */
  aht: { talkSeconds: number; holdSeconds: number; wrapSeconds: number };
  /** Objetivo de nivel de servicio: `target` (0 a 1, sin llegar a 1) de las llamadas contestadas en `seconds`. */
  serviceLevel: { target: number; seconds: number };
  /** Tope de ocupación de las personas en línea (mayor que 0 y hasta 1). */
  maxOccupancy: number;
  /** Parte del tiempo pagado que no está disponible para llamadas: pausas, formación, ausencias (0 a menos de 1). */
  shrinkage: number;
  /** Costo por hora de una persona. Opcional: sin él no se calcula costo. */
  hourlyCost?: number;
  /** Opcional: un agente de voz que contesta primero y transfiere parte de las llamadas. */
  voiceAgent?: {
    /** Parte de las llamadas que contesta primero el agente (0 a 1). */
    share: number;
    /** De las que contesta el agente, cuántas pasan a una persona (0 a 1). */
    transferRate: number;
    /** TMO, en segundos, de una llamada transferida (suele ser mayor: la persona retoma el caso). */
    transferAhtSeconds: number;
  };
}

export interface ScenarioIssue {
  field: string;
  message: string;
}

export interface IntervalPlan {
  /** "08:00", "08:30"... */
  start: string;
  calls: number;
  /** Carga de trabajo: llamadas × TMO / duración de la franja. */
  erlangs: number;
  /** Personas en línea para cumplir el objetivo, sin contar shrinkage. */
  required: number;
  /** Personas a programar, con shrinkage. */
  scheduled: number;
  /** Con `required` personas en línea. */
  serviceLevel: number;
  occupancy: number;
  /** Espera media de todas las llamadas, en segundos. */
  averageWaitSeconds: number;
}

export interface Plan {
  intervals: IntervalPlan[];
  /** Llamadas por día que llegan a una persona. */
  callsToPeople: number;
  /** TMO medio, en segundos, de las llamadas que llegan a una persona. */
  ahtSeconds: number;
  peakRequired: number;
  peakScheduled: number;
  peakAt: string;
  /** Horas de persona programadas en el día (suma de programados × duración de la franja). */
  scheduledHours: number;
  /** Solo si el escenario trae `hourlyCost`. */
  dailyCost?: number;
}

export interface Comparison {
  onlyPeople: Plan;
  withAgent?: Plan;
}
