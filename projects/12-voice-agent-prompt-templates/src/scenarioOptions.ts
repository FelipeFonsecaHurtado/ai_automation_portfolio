import { DEFAULT_OPTIONS } from "../../09-voice-agent-scenario-tests/src/rules.ts";
import type { Options } from "../../09-voice-agent-scenario-tests/src/types.ts";

/**
 * Las herramientas de las plantillas se llaman distinto en español y en inglés
 * (`agendar_visita` / `book_visit`). El proyecto 09 reconoce por nombre cuáles escriben;
 * aquí se amplía esa lista para que cubra los nombres de las cinco plantillas.
 * Las herramientas que solo consultan (`consultar_info`, `lookup_order`, `buscar_horarios`, `find_slots`) no entran.
 */
export const WRITE_TOOLS = /agendar|reprogramar|cancelar|crear|registrar|confirmar|create|book|cancel|reschedule|schedule|register|confirm/i;

export const SCENARIO_OPTIONS: Options = { ...DEFAULT_OPTIONS, writeTool: WRITE_TOOLS };
