// Cada nodo con código propio, ejecutado fuera de n8n con entradas armadas a mano.
import { test } from "node:test";
import assert from "node:assert/strict";
import { answer } from "../src/scenarios.ts";
import type { Tables } from "../src/tables.ts";
import type { Json } from "../src/workflow.ts";
import { draft, ENVIAR, newSim, prepare, preparedCase, tables } from "./helpers.ts";

// ---- Leer aviso ------------------------------------------------------------------------------

const TOKEN = "CAMBIA_ESTA_CLAVE";
function leerAviso(aviso: Json, cfg: Json = {}): Json[] {
  const sim = newSim();
  sim.setOutput("Aviso de Bitrix", [aviso]);
  sim.setOutput("Configuración", [sim.config(cfg)]);
  return sim.runCode("Leer aviso").map((i) => i.json);
}

test("Leer aviso: acepta el número del caso y la clave en la dirección del aviso", () => {
  const out = leerAviso({ query: { caso: " 123 ", clave: TOKEN }, body: {} });
  assert.deepEqual(out, [{ deal_id: "123", base: "https://tu-empresa.example/rest/1/TU_CLAVE_DE_BITRIX/" }]);
});

test("Leer aviso: la regla de Bitrix manda el caso como document_id (lista, objeto o campo plano)", () => {
  const auth = { application_token: TOKEN };
  assert.equal(leerAviso({ query: {}, body: { document_id: ["crm", "CCrmDocumentDeal", "DEAL_456"], auth } })[0]?.deal_id, "456");
  assert.equal(leerAviso({ query: {}, body: { document_id: { "0": "crm", "2": "DEAL_789" }, auth } })[0]?.deal_id, "789");
  assert.equal(leerAviso({ query: {}, body: { "document_id[2]": "DEAL_55", "auth[application_token]": TOKEN } })[0]?.deal_id, "55");
  assert.equal(leerAviso({ query: {}, body: { "data[FIELDS][ID]": "77", "auth[application_token]": TOKEN } })[0]?.deal_id, "77");
  assert.equal(leerAviso({ query: {}, body: { data: { FIELDS: { ID: "88" } }, auth } })[0]?.deal_id, "88");
});

test("Leer aviso: sin la clave correcta no se atiende ningún aviso", () => {
  assert.deepEqual(leerAviso({ query: { caso: "123" }, body: {} }), []);
  assert.deepEqual(leerAviso({ query: { caso: "123", clave: "otra" }, body: {} }), []);
  // si la configuración quedó sin clave, tampoco se acepta nada (ni siquiera un aviso sin clave)
  assert.deepEqual(leerAviso({ query: { caso: "123", clave: "" }, body: {} }, { token_aviso: "" }), []);
});

test("Leer aviso: un número de caso que no es número se descarta", () => {
  assert.deepEqual(leerAviso({ query: { caso: "abc", clave: TOKEN }, body: {} }), []);
  assert.deepEqual(leerAviso({ query: { clave: TOKEN }, body: { document_id: ["crm", "CCrmDocumentDeal", "DEAL_12a"] } }), []);
  assert.deepEqual(leerAviso({ query: { caso: "1; DROP", clave: TOKEN }, body: {} }), []);
});

test("Leer aviso: la dirección de Bitrix siempre termina en una sola barra", () => {
  const out = leerAviso({ query: { caso: "1", clave: TOKEN }, body: {} }, { bitrix_url: "https://otra.example/rest/2/K///" });
  assert.equal(out[0]?.base, "https://otra.example/rest/2/K/");
});

test("límite conocido: la clave de ejemplo sin cambiar SÍ se acepta, por eso hay que cambiarla", () => {
  assert.equal(leerAviso({ query: { caso: "9", clave: "CAMBIA_ESTA_CLAVE" }, body: {} }).length, 1);
});

// ---- Caso ------------------------------------------------------------------------------------

const BITRIX = {
  a_caso: [{ ID: "12", TITLE: "Llamadas sin audio", COMMENTS: "Texto del cliente", CONTACT_ID: "5", CATEGORY_ID: "1", STAGE_ID: "C1:NEW" }],
  b_contacto: { EMAIL: [{ VALUE: "soporte@cliente-a.example" }] },
  c_correos: [{ SUBJECT: "Re: Caso asignado", DIRECTION: "2", DESCRIPTION: "Listo" }],
  d_comentarios: [{ ID: "1", COMMENT: "Un comentario cualquiera" }],
};
function leerCaso(result: Json): Json[] {
  return newSim().runCode("Caso", [{ result: { result } }]).map((i) => i.json);
}

test("Caso: arma el caso con su contacto, su etapa y los correos", () => {
  assert.deepEqual(leerCaso(BITRIX), [
    {
      prueba: false,
      deal_id: "12",
      etapa: "C1:NEW",
      contacto_id: "5",
      titulo: "Llamadas sin audio",
      texto: "Texto del cliente",
      correo: "soporte@cliente-a.example",
      correos: [{ asunto: "Re: Caso asignado", direccion: "2", texto: "Listo" }],
    },
  ]);
});

test("Caso: si la IA ya dejó un borrador o una respuesta, no hace nada más", () => {
  for (const marca of ["[B]Borrador de soporte (IA)[/B]\nNo se ha enviado", "[B]Respuesta de soporte (IA)[/B]"]) {
    assert.deepEqual(leerCaso({ ...BITRIX, d_comentarios: [{ ID: "1", COMMENT: marca }] }), []);
  }
});

test("Caso: si ya salió un correo con el asunto de la IA para ese caso, no responde otra vez", () => {
  assert.deepEqual(leerCaso({ ...BITRIX, c_correos: [{ SUBJECT: " Soporte Demo - Caso #12 ", DIRECTION: "2", DESCRIPTION: "x" }] }), []);
  // el asunto de otro caso no cuenta
  assert.equal(leerCaso({ ...BITRIX, c_correos: [{ SUBJECT: "Soporte Demo - Caso #13", DIRECTION: "2", DESCRIPTION: "x" }] }).length, 1);
});

test("Caso: sin caso, o con listas vacías, no revienta", () => {
  assert.deepEqual(leerCaso({ ...BITRIX, a_caso: [] }), []);
  const vacio = leerCaso({ a_caso: BITRIX.a_caso, b_contacto: {}, c_correos: {}, d_comentarios: {} })[0];
  assert.equal(vacio?.correo, "");
  assert.deepEqual(vacio?.correos, []);
});

// ---- Preparar caso ---------------------------------------------------------------------------

const CASO = (o: Json): Json => ({ prueba: true, deal_id: "PRUEBA-X", titulo: "T", texto: "Hola", correo: "soporte@cliente-a.example", correos: [], ...o });

test("Preparar caso: identifica al cliente por el correo, sin importar mayúsculas ni espacios", () => {
  const [c] = prepare([CASO({ correo: "  SOPORTE@Cliente-A.example " })]);
  assert.equal(c?.cliente, "Cliente A");
  assert.equal(c?.motivo, "");
  assert.match(String(c?.ficha), /^SERVICIO: campañas/);
});

test("Preparar caso: cada razón por la que el caso pasa a una persona, sin usar la IA", () => {
  const motivo = (o: Json, t?: Tables, real = false) => prepare([CASO(o)], t, real)[0]?.motivo;
  assert.equal(motivo({ correo: "" }), "El caso no tiene un correo de contacto.");
  assert.equal(motivo({ correo: "nadie@desconocido.example" }), "El correo no está en la lista de clientes.");
  const doble: Tables = { ...tables, correos: [...tables.correos, { correo: "soporte@cliente-a.example", cliente: "Cliente B", confirmado: true, persona: "X" }] };
  assert.equal(motivo({}, doble), "El correo está en más de un cliente.");
  const sinFicha: Tables = { ...tables, fichas: tables.fichas.filter((f) => f.cliente !== "Cliente A") };
  assert.equal(motivo({}, sinFicha), "El cliente no tiene ficha.");
  const sinConfirmar = { correo: "sin-confirmar@cliente-a.example" };
  assert.equal(motivo({ ...sinConfirmar, prueba: false }, undefined, true), "El correo está en la lista, pero falta confirmarlo.");
});

test("Preparar caso: un correo sin confirmar solo se acepta en la prueba manual, y solo si el caso no pide revisarlo", () => {
  const sinConfirmar = { correo: "sin-confirmar@cliente-a.example" };
  assert.equal(prepare([CASO({ ...sinConfirmar, prueba: true })])[0]?.motivo, "");
  assert.notEqual(prepare([CASO({ ...sinConfirmar, prueba: true, exigir_confirmado: true })])[0]?.motivo, "");
});

test("Preparar caso: una contraseña visible se oculta en todo, y el caso lo avisa", () => {
  const [c] = prepare([CASO({ texto: "Mi usuario: demo contraseña: Ejemplo123 y password=Otra456" })]);
  assert.equal(c?.tenia_clave, true);
  for (const campo of ["solicitud", "solicitud_ia"]) {
    assert.doesNotMatch(String(c?.[campo]), /Ejemplo123|Otra456/, campo);
    assert.match(String(c?.[campo]), /\[oculto\]/, campo);
  }
  assert.equal(prepare([CASO({ texto: "Todo bien" })])[0]?.tenia_clave, false);
});

test("Preparar caso: a la IA solo le llegan marcas en lugar de teléfonos, correos y enlaces; la persona sí ve el original", () => {
  const texto = "Llamen al +1 (202) 555-0101 o a 12025550103, escriban a alguien@otro.example o vean https://panel.example/x?id=1";
  const [c] = prepare([CASO({ texto })]);
  assert.equal(String(c?.solicitud_ia), "Llamen al [número] o a [número], escriban a [correo] o vean [enlace]");
  assert.equal(c?.solicitud, texto);
});

test("Preparar caso: las fechas y los números cortos se conservan para que la IA entienda el caso", () => {
  const [c] = prepare([CASO({ texto: "El 2027-01-01 a las 10:30 fallaron 12345 veces la campaña 88" })]);
  assert.equal(c?.solicitud_ia, "El 2027-01-01 a las 10:30 fallaron 12345 veces la campaña 88");
});

test("Preparar caso: limpia el HTML y el formato de Bitrix antes de usar el texto", () => {
  const [c] = prepare([CASO({ texto: "Hola<br>mundo [b]negrita[/b] &amp; [url=http://x.example]enlace[/url]&nbsp;fin" })]);
  assert.equal(c?.solicitud, "Hola\nmundo negrita & enlace fin");
});

test("Preparar caso: solo cuenta como respuesta del equipo un correo saliente que empieza con «Re:»", () => {
  const correos = [
    { asunto: "Re: Caso asignado", direccion: "2", texto: "Diagnóstico listo" },
    { asunto: "Caso asignado", direccion: "2", texto: "Aviso automático" },
    { asunto: "Re: Caso asignado", direccion: "1", texto: "Sigue fallando" },
  ];
  const [c] = prepare([CASO({ correos })]);
  assert.equal(c?.equipo_respondio, true);
  assert.equal(c?.equipo_ia, "Diagnóstico listo");
  assert.equal(c?.cliente_ia, "Sigue fallando");
  assert.equal(prepare([CASO({ correos: correos.slice(1, 2) })])[0]?.equipo_respondio, false);
});

test("Preparar caso: en el camino real usa el caso de Bitrix, no los de prueba", () => {
  const [c] = prepare([CASO({ prueba: false, deal_id: "12" })], tables, true);
  assert.equal(c?.prueba, false);
  assert.equal(c?.deal_id, "12");
});

// ---- Armar borrador --------------------------------------------------------------------------

test("Armar borrador: un problema que el equipo ya resolvió sale con diagnóstico y solución, y pasa a Solucionado", () => {
  const out = draft({ ...ENVIAR, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa X.", solucion: "Arreglo Y." }) });
  assert.equal(out.resultado, "problema");
  assert.match(out.comentario, /Diagnóstico:\nCausa X\.\n\nSolución:\nArreglo Y\.\n\nPor favor recuerde calificar nuestro soporte\./);
  assert.deepEqual(out.plan, { responder: true, etapa: "C1:SOLUCIONADO" });
  assert.equal(out.enviar, true);
  assert.equal(out.etapa_destino, "C1:SOLUCIONADO");
});

test("Armar borrador: una tarea ya hecha sale como «Tarea realizada» y pasa a Solucionado", () => {
  const out = draft({ ...ENVIAR, c: { equipo_respondio: true }, out: answer({ tipo: "tarea", terminado: true, tarea_realizada: "Se cambió el horario." }) });
  assert.equal(out.resultado, "tarea");
  assert.match(out.comentario, /Tarea realizada:\nSe cambió el horario\./);
  assert.equal(out.etapa_destino, "C1:SOLUCIONADO");
});

test("Armar borrador: la IA dice «terminado» pero ningún correo del equipo lo respalda: no se da por resuelto", () => {
  const out = draft({ ...ENVIAR, c: { equipo_respondio: false }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });
  assert.equal(out.resultado, "estado");
  assert.doesNotMatch(out.comentario, /Causa\.|Arreglo\./);
  assert.deepEqual(out.plan, { responder: true, etapa: "" });
});

test("Armar borrador: terminado sin diagnóstico o sin solución tampoco cuenta como resuelto", () => {
  const out = draft({ c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "" }) });
  assert.equal(out.resultado, "estado");
});

test("Armar borrador: lo administrativo recibe una frase fija, nunca el texto de la IA", () => {
  const out = draft({ c: {}, out: answer({ tipo: "administrativo", estado: "El plan cuesta 50 dólares" }) });
  assert.equal(out.resultado, "administrativo");
  assert.match(out.comentario, /Su solicitud será atendida por el área encargada\./);
  assert.match(out.comentario, /\[USER=2\]Responsable administrativo\[\/USER\]/);
  assert.doesNotMatch(out.comentario, /cuesta|dólares/);
});

test("Armar borrador: bloquea lo que la IA escriba sobre precios, pagos, contratos o contraseñas", () => {
  for (const frase of ["El precio es bajo", "Tiene un costo adicional", "Le cuesta poco", "la tarifa vigente", "su factura", "la licencia", "el contrato", "una cotización", "con descuento", "El pago llegó", "los pagos", "Su contraseña es", "password nueva", "Son $ 50", "Son $50"]) {
    const out = draft({ ...ENVIAR, out: answer({ estado: frase }) });
    assert.equal(out.resultado, "bloqueado", frase);
    assert.equal(out.enviar, false, frase);
    assert.deepEqual(out.plan, { responder: false, etapa: "" }, frase);
    assert.match(out.comentario, /se bloqueó/, frase);
  }
});

test("Armar borrador: el filtro busca palabras, así que tiene falsos positivos y se le escapan frases distintas (límite conocido)", () => {
  // falso positivo: «aprecio» contiene «precio»
  assert.equal(draft({ out: answer({ estado: "Aprecio mucho su paciencia." }) }).resultado, "bloqueado");
  // se escapa: «pagar» no es «pago»
  assert.equal(draft({ out: answer({ estado: "Puede pagar en línea." }) }).resultado, "estado");
});

test("Armar borrador: si la IA falla o responde sin formato, lo debe responder una persona", () => {
  for (const out of [null, {}, { estado: "sin tipo" }]) {
    const res = draft({ ...ENVIAR, out });
    assert.equal(res.resultado, "persona");
    assert.equal(res.enviar, false);
    assert.match(res.comentario, /La IA no pudo redactar la respuesta/);
    assert.deepEqual(res.plan, { responder: false, etapa: "" });
  }
});

test("Armar borrador: un caso urgente se responde sin mover de etapa y avisa al responsable técnico", () => {
  const out = draft({ ...ENVIAR, out: answer({ urgente: true, faltan_datos: true }) });
  assert.equal(out.urgente, true);
  assert.match(out.comentario, /Caso urgente para \[USER=1\]Responsable técnico\[\/USER\]\./);
  assert.deepEqual(out.plan, { responder: true, etapa: "" });
});

test("Armar borrador: si faltan datos y no es urgente, pasa a «Información requerida»", () => {
  const out = draft({ ...ENVIAR, out: answer({ faltan_datos: true }) });
  assert.deepEqual(out.plan, { responder: true, etapa: "C1:INFO_REQUERIDA" });
  assert.equal(out.etapa_destino, "C1:INFO_REQUERIDA");
});

test("Armar borrador: si el equipo ya respondió pero no terminó, no se escribe nada al cliente", () => {
  const out = draft({ ...ENVIAR, c: { equipo_respondio: true }, out: answer({ faltan_datos: true }) });
  assert.equal(out.resultado, "estado");
  assert.deepEqual(out.plan, { responder: false, etapa: "" });
  assert.equal(out.enviar, false);
});

test("Armar borrador: si alguien ya movió el caso de la etapa Nuevo, la IA no envía ni mueve nada", () => {
  const out = draft({ ...ENVIAR, origen: { ...ENVIAR.origen, etapa: "C1:SOLUCIONADO" }, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });
  assert.deepEqual(out.plan, { responder: false, etapa: "" });
  assert.equal(out.enviar, false);
  assert.equal(out.etapa_destino, "");
});

test("Armar borrador: en modo borrador nunca envía ni mueve, aunque el plan diga que sí", () => {
  for (const cfg of [undefined, { modo: "borrador", solo_enviar_a: "" }, { modo: "ENVIAR ", solo_enviar_a: "" }]) {
    const out = draft({ origen: ENVIAR.origen, cfg, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });
    assert.equal(out.enviar, false);
    assert.equal(out.etapa_destino, "");
    assert.deepEqual(out.plan, { responder: true, etapa: "C1:SOLUCIONADO" }); // lo que haría en modo enviar
    assert.match(out.comentario, /Borrador de soporte \(IA\)\[\/B\]\nNo se ha enviado al cliente\./);
  }
});

test("Armar borrador: «solo_enviar_a» deja el resto de los correos como borrador", () => {
  const base = { origen: ENVIAR.origen, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) };
  assert.equal(draft({ ...base, cfg: { modo: "enviar", solo_enviar_a: "otro@cliente-b.example" } }).enviar, false);
  assert.equal(draft({ ...base, cfg: { modo: "enviar", solo_enviar_a: " SOPORTE@cliente-a.example " } }).enviar, true);
});

test("Armar borrador: para enviar hacen falta el correo y el contacto del caso", () => {
  const base = { cfg: ENVIAR.cfg, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) };
  assert.equal(draft({ ...base, origen: { etapa: "C1:NEW", correo: "", contacto_id: "7" } }).enviar, false);
  assert.equal(draft({ ...base, origen: { etapa: "C1:NEW", correo: "soporte@cliente-a.example", contacto_id: "" } }).enviar, false);
});

test("Armar borrador: un caso de prueba nunca se envía, ni siquiera en modo enviar", () => {
  const out = draft({ ...ENVIAR, c: { prueba: true, equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });
  assert.equal(out.enviar, false);
  assert.equal(out.etapa_destino, "");
});

test("Armar borrador: la nota interna se muestra al equipo, salvo que hable de temas prohibidos", () => {
  assert.match(draft({ out: answer({ nota_interna: "Revisar la central primero." }) }).comentario, /Para el equipo: Revisar la central primero\./);
  const oculta = draft({ out: answer({ nota_interna: "Cobrar el pago pendiente." }) }).comentario;
  assert.doesNotMatch(oculta, /Para el equipo|pago/);
});

test("Armar borrador: avisa si el caso trae una contraseña visible", () => {
  assert.match(draft({ c: { tenia_clave: true } }).comentario, /El caso trae una contraseña visible\./);
});

test("Armar borrador: el correo sale como HTML seguro (el texto del cliente no inyecta etiquetas)", () => {
  const out = draft({ ...ENVIAR, c: { solicitud: "<b>hola</b> & chao\nlínea 2" } });
  assert.equal(out.correo.asunto, "Soporte Demo - Caso #123");
  assert.match(out.correo.html, /^Solicitud:<br>"&lt;b&gt;hola&lt;\/b&gt; &amp; chao<br>línea 2"<br><br>/);
  assert.doesNotMatch(out.correo.html, /<b>/);
});

// ---- Pasar a una persona y Registrar resultado ----------------------------------------------

test("Pasar a una persona: deja el motivo en el caso y no usa datos de ningún cliente", () => {
  const sim = newSim();
  const out = sim.runCode("Pasar a una persona", [{ prueba: false, deal_id: "9", motivo: "El correo no está en la lista de clientes.", tenia_clave: true }])[0]!.json;
  assert.equal(out.resultado, "persona");
  assert.equal(out.enviar, false);
  assert.equal(out.etapa_destino, "");
  assert.deepEqual(out.plan, { responder: false, etapa: "" });
  assert.match(out.comentario, /El correo no está en la lista de clientes\.\nLa IA no usó datos de ningún cliente\.\nEl caso trae una contraseña visible\./);
});

function registrar(caso: Json, entrada: Json): Json {
  const sim = newSim();
  sim.setOutput("¿Es un caso real?", [caso]);
  return sim.runCode("Registrar resultado", [entrada])[0]!.json;
}
const resuelto = () => draft({ ...ENVIAR, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });

test("Registrar resultado: si Bitrix confirma el correo, el comentario dice que se envió y el caso cambia de etapa", () => {
  const out = registrar(resuelto(), { result: 4321 });
  assert.equal(out.mover, true);
  assert.equal(out.etapa, "C1:SOLUCIONADO");
  assert.match(out.comentario, /^\[B\]Respuesta de soporte \(IA\)\[\/B\]\nEnviada al cliente por correo\./);
  assert.match(out.comentario, /Etapa nueva: Solucionado\.$/);
});

test("Registrar resultado: si Bitrix no confirma el correo, no se mueve el caso y se pide revisarlo", () => {
  for (const entrada of [{ error: { message: "timeout" } }, {}, { result: 0 }]) {
    const out = registrar(resuelto(), entrada);
    assert.equal(out.mover, false);
    assert.equal(out.etapa, "");
    assert.match(out.comentario, /No se pudo confirmar el envío del correo\. Una persona debe revisar si salió antes de responder\./);
    assert.doesNotMatch(out.comentario, /Etapa nueva/);
  }
});

test("Registrar resultado: en modo borrador el comentario queda como borrador y no mueve nada", () => {
  const out = registrar(draft({ origen: ENVIAR.origen, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) }), {});
  assert.equal(out.mover, false);
  assert.match(out.comentario, /^\[B\]Borrador de soporte \(IA\)\[\/B\]\nNo se ha enviado al cliente\./);
});

test("límite conocido: sin contacto no se envía, pero la etapa destino sigue en el plan; no ocurre porque «Preparar caso» ya descarta los casos sin correo", () => {
  const sinContacto = draft({ cfg: ENVIAR.cfg, origen: { etapa: "C1:NEW", correo: "soporte@cliente-a.example", contacto_id: "" }, c: { equipo_respondio: true }, out: answer({ terminado: true, diagnostico: "Causa.", solucion: "Arreglo." }) });
  assert.equal(sinContacto.enviar, false);
  assert.equal(sinContacto.etapa_destino, "C1:SOLUCIONADO");
  assert.equal(registrar(sinContacto, sinContacto).mover, true);
  // la protección está antes: un caso sin correo de contacto nunca llega a la IA
  assert.equal(prepare([CASO({ correo: "", prueba: false })], tables, true)[0]?.motivo, "El caso no tiene un correo de contacto.");
});

test("una respuesta de la IA con los nueve campos vacíos por defecto sigue siendo válida (ayudante de pruebas)", () => {
  assert.equal(Object.keys(answer()).length, 9);
  assert.equal(preparedCase().cliente, "Cliente A");
});
