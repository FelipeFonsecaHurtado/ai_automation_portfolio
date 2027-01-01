// Roturas a propósito del código del flujo. `npm run mutate` aplica cada una y comprueba que las pruebas fallan:
// si una se escapara, habría una regla del flujo que ninguna prueba vigila.
export interface Mutation {
  label: string;
  node: string;
  /** Texto exacto del código del nodo que se cambia (debe aparecer). */
  from: string;
  to: string;
}

export const MUTATIONS: Mutation[] = [
  { label: "quitar el filtro de temas prohibidos", node: "Armar borrador", from: "if (prohibido.test([r.diagnostico, r.solucion, r.tarea_realizada, r.estado].join(' ')) && r.tipo !== 'administrativo') {", to: "if (false) {" },
  { label: "actuar aunque el caso ya no esté en Nuevo", node: "Armar borrador", from: "if (origen.etapa === 'C1:NEW') {", to: "if (true) {" },
  { label: "creerle a la IA que terminó sin un correo del equipo", node: "Armar borrador", from: "} else if (c.equipo_respondio && r.terminado && r.tipo === 'problema'", to: "} else if (r.terminado && r.tipo === 'problema'" },
  { label: "enviar aunque el modo sea borrador", node: "Armar borrador", from: "const activo = !c.prueba && cfg.modo === 'enviar' && permitido;", to: "const activo = !c.prueba && permitido;" },
  { label: "ignorar solo_enviar_a", node: "Armar borrador", from: "const permitido = !soloA || soloA === String(origen.correo || '').trim().toLowerCase();", to: "const permitido = true;" },
  { label: "enviar sin correo ni contacto", node: "Armar borrador", from: "enviar: activo && plan.responder && !!origen.correo && !!origen.contacto_id,", to: "enviar: activo && plan.responder," },
  { label: "enviar también los casos de prueba", node: "Armar borrador", from: "const activo = !c.prueba && ", to: "const activo = " },
  { label: "no avisar del caso urgente", node: "Armar borrador", from: "if (r.urgente) avisos.unshift('Caso urgente para ' + tecnico + '.');", to: "" },
  { label: "aceptar avisos sin la clave", node: "Leer aviso", from: "if (!cfg.token_aviso || clave !== cfg.token_aviso) return [];", to: "" },
  { label: "aceptar un número de caso que no es número", node: "Leer aviso", from: "if (!/^[0-9]+$/.test(id)) return [];", to: "" },
  { label: "no ocultar los correos a la IA", node: "Preparar caso", from: String.raw`.replace(/[^\s@]+@[^\s@]+/g, '[correo]')`, to: "" },
  { label: "no ocultar las contraseñas", node: "Preparar caso", from: "const ocultar = t => t.replace(", to: "const ocultar = t => t; const _sin_usar = t => t.replace(" },
  { label: "mezclar clientes si el correo está repetido", node: "Preparar caso", from: "else if (clientes.length > 1) motivo = 'El correo está en más de un cliente.';", to: "" },
  { label: "contar como respuesta del equipo cualquier correo saliente", node: "Preparar caso", from: String.raw`/^\s*re:/i.test(m.asunto || '')`, to: "true" },
  { label: "responder de nuevo si ya hay un borrador de la IA", node: "Caso", from: "if (comentarios.some(", to: "if (false && comentarios.some(" },
  { label: "responder de nuevo si ya salió el correo", node: "Caso", from: "if (lista.some(", to: "if (false && lista.some(" },
  { label: "dar por enviado un correo que Bitrix24 no confirmó", node: "Registrar resultado", from: "const enviado = c.enviar && !!$input.first().json.result;", to: "const enviado = c.enviar;" },
  { label: "mover de etapa aunque el envío falló", node: "Registrar resultado", from: "const etapa = fallo ? '' : c.etapa_destino;", to: "const etapa = c.etapa_destino;" },
];
