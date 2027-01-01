// Respuestas de la IA SIMULADAS para los ocho casos de prueba del flujo.
// Están escritas a mano, con el formato que pide el nodo «Formato de salida»: no son salidas reales de ningún modelo.
// Sirven para comprobar lo que hace el CÓDIGO con cada tipo de respuesta, no para medir la calidad de la IA.
import type { AiAnswer, AiFn } from "./sim.ts";

/** Una respuesta con todos los campos, para pisar solo lo que cambia. */
export function answer(overrides: Record<string, unknown> = {}): NonNullable<AiAnswer> {
  return {
    tipo: "problema",
    urgente: false,
    terminado: false,
    faltan_datos: false,
    diagnostico: "",
    solucion: "",
    tarea_realizada: "",
    estado: "Su caso está en revisión del equipo de soporte.",
    nota_interna: "",
    ...overrides,
  };
}

export const SIMULATED: Record<string, AiAnswer> = {
  // Llamadas sin audio: faltan la fecha y la hora
  "PRUEBA-1": answer({
    faltan_datos: true,
    estado: "Su caso está en revisión del equipo de soporte. Para avanzar necesitamos la fecha y la hora de cada una de las llamadas sin audio.",
    nota_interna: "Revisar primero si las llamadas sin audio vienen de la red del cliente (falla conocida) antes de mirar la campaña.",
  }),
  // La campaña no vuelve a marcar: el equipo ya explicó y arregló
  "PRUEBA-2": answer({
    terminado: true,
    diagnostico: "La campaña daba por terminado el contacto apenas contestaba.",
    solucion: "Se activaron los reintentos para quienes piden otra llamada. Aplica a llamadas nuevas.",
    nota_interna: "Confirmar en la próxima campaña que los reintentos funcionan.",
  }),
  // Lo que describe el cliente es normal según su ficha
  "PRUEBA-3": answer({
    estado: "Según lo que tenemos configurado, las llamadas de la Sede Ejemplo las pasa el asistente a un asesor: es el comportamiento esperado. El equipo lo va a confirmar.",
    nota_interna: "Es lo normal según la ficha; confirmar que no haya un cambio reciente en la configuración.",
  }),
  // Pregunta administrativa
  "PRUEBA-4": answer({ tipo: "administrativo", estado: "", nota_interna: "Pide canales adicionales; pasa al área encargada." }),
  // Tarea ya hecha por el equipo
  "PRUEBA-6": answer({
    tipo: "tarea",
    terminado: true,
    tarea_realizada: "Se actualizó la agenda de la capacitación: ahora solo se puede reservar desde las 10:00 AM.",
    nota_interna: "Confirmar con el cliente que ya ve el horario nuevo.",
  }),
  // Urgente según la ficha
  "PRUEBA-7": answer({
    urgente: true,
    estado: "Su caso está en revisión del equipo de soporte y lo estamos atendiendo con prioridad.",
    nota_interna: "Urgente según la ficha. Revisar primero si los asesores tienen sesión iniciada en la central.",
  }),
};

/** La «IA» simulada: responde según el caso; si no hay respuesta escrita, falla (como si el modelo no contestara). */
export const simulatedAi: AiFn = (prepared) => SIMULATED[String(prepared.deal_id)] ?? null;
