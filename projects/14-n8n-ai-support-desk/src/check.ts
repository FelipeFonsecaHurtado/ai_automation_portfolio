// Revisión de consistencia del flujo. Es lo que hay que correr después de adaptarlo:
// si cambias el nombre de un nodo, un correo o el asunto, estas reglas avisan qué quedó desalineado.
import { allStrings, codeOf, getNode, referencedNodes, type Workflow } from "./workflow.ts";
import type { Tables } from "./tables.ts";

export interface Problem {
  rule: string;
  message: string;
}

export const RULES: { id: string; title: string }[] = [
  { id: "nombres", title: "Cada nodo tiene un nombre único" },
  { id: "conexiones", title: "Todas las conexiones apuntan a nodos que existen" },
  { id: "referencias", title: "Cada $('Nodo') del código y de las expresiones apunta a un nodo que existe" },
  { id: "asunto", title: "El asunto «… Caso #» es igual en «Caso» y en «Armar borrador»" },
  { id: "configuracion", title: "Las claves de configuración que se leen existen en «Configuración»" },
  { id: "esquema", title: "Los campos de la IA que lee el código están en su formato de salida" },
  { id: "modo", title: "Viene en modo borrador y sin claves ni credenciales reales" },
  { id: "ejemplos", title: "Correos y teléfonos son de ejemplo (.example y 555)" },
  { id: "tablas", title: "Cada cliente de la tabla de correos tiene su ficha con las 5 secciones" },
  { id: "espera", title: "El nombre del nodo de espera dice los minutos que trae la configuración" },
];

export const FICHA_SECTIONS = ["SERVICIO:", "NORMAL:", "DATOS NECESARIOS:", "FALLAS CONOCIDAS:", "URGENTE:"];

const SECRET_PATTERNS = [/\bBearer\s+[A-Za-z0-9._-]{16,}/, /\bsk-[A-Za-z0-9_-]{16,}/, /\bghp_[A-Za-z0-9]{20,}/, /\bAKIA[0-9A-Z]{16}\b/, /[?&](api[_-]?key|token|secret)=[^&\s"]{6,}/i];

export function checkWorkflow(wf: Workflow, tables?: Tables): Problem[] {
  const problems: Problem[] = [];
  const add = (rule: string, message: string) => problems.push({ rule, message });
  const names = wf.nodes.map((n) => n.name);
  const known = new Set(names);

  // 1. nombres únicos
  for (const name of new Set(names.filter((n, i) => names.indexOf(n) !== i))) add("nombres", `Hay más de un nodo llamado «${name}».`);

  // 2. conexiones
  for (const [from, byType] of Object.entries(wf.connections)) {
    if (!known.has(from)) add("conexiones", `Una conexión sale de «${from}», que no existe.`);
    for (const groups of Object.values(byType)) {
      for (const group of groups) for (const link of group) if (!known.has(link.node)) add("conexiones", `«${from}» se conecta con «${link.node}», que no existe.`);
    }
  }

  // 3. referencias $('Nodo')
  for (const node of wf.nodes) {
    for (const ref of new Set(allStrings(node.parameters).flatMap(referencedNodes))) {
      if (!known.has(ref)) add("referencias", `«${node.name}» llama a $('${ref}'), pero ese nodo no existe.`);
    }
  }

  // 4. asunto del correo igual en los dos nodos que lo usan
  const subjects = ["Caso", "Armar borrador"].map((n) => (known.has(n) ? /'([^']*Caso #)'/.exec(codeOf(wf, n))?.[1] : undefined));
  if (subjects.some((s) => !s)) add("asunto", "No encontré el asunto «… Caso #» en «Caso» o en «Armar borrador».");
  else if (subjects[0] !== subjects[1]) add("asunto", `El asunto difiere: «${subjects[0]}» en «Caso» y «${subjects[1]}» en «Armar borrador». La IA volvería a responder casos ya atendidos.`);

  // 5. claves de configuración
  const cfgNode = known.has("Configuración") ? getNode(wf, "Configuración") : undefined;
  const cfg: Record<string, unknown> = {};
  for (const a of (cfgNode?.parameters.assignments?.assignments ?? []) as { name: string; value: unknown }[]) cfg[a.name] = a.value;
  const used = new Set<string>();
  for (const node of wf.nodes) {
    for (const text of allStrings(node.parameters)) {
      for (const m of text.matchAll(/\bcfg\.([a-z_]+)/g)) used.add(m[1]!);
      for (const m of text.matchAll(/\$\('Configuración'\)\.first\(\)\.json\.([a-z_]+)/g)) used.add(m[1]!);
    }
  }
  for (const key of used) if (!(key in cfg)) add("configuracion", `Se lee «${key}» de la configuración, pero «Configuración» no lo define.`);

  // 6. campos que lee el código vs. formato de salida de la IA
  if (known.has("Armar borrador") && known.has("Formato de salida")) {
    const schema = JSON.parse(String(getNode(wf, "Formato de salida").parameters.inputSchema)) as { properties: Record<string, unknown>; required?: string[] };
    const read = new Set([...codeOf(wf, "Armar borrador").matchAll(/\br\.([a-z_]+)/g)].map((m) => m[1]!));
    for (const field of read) {
      if (!(field in schema.properties)) add("esquema", `«Armar borrador» lee r.${field}, pero el formato de salida de la IA no lo define.`);
      else if (!schema.required?.includes(field)) add("esquema", `El campo «${field}» no es obligatorio en el formato de salida: la IA podría omitirlo.`);
    }
  }

  // 7. modo borrador y sin datos reales
  if (cfg.modo !== "borrador") add("modo", `«modo» vale «${String(cfg.modo)}»: el demo debe venir en «borrador».`);
  if (cfg.token_aviso !== "CAMBIA_ESTA_CLAVE") add("modo", "«token_aviso» no es el marcador CAMBIA_ESTA_CLAVE: ¿hay una clave real?");
  if (!/tu-empresa\.example\/rest\/1\/TU_CLAVE_DE_BITRIX\/?$/.test(String(cfg.bitrix_url ?? ""))) add("modo", "«bitrix_url» no es el marcador de ejemplo: ¿hay una dirección o clave real?");
  if (String(cfg.solo_enviar_a ?? "") !== "") add("modo", "«solo_enviar_a» trae un correo: no debe quedar ninguno en el demo.");
  for (const node of wf.nodes) if (node.credentials) add("modo", `«${node.name}» trae credenciales guardadas: deben elegirse en cada n8n, no viajar en el archivo.`);
  const raw = JSON.stringify(wf);
  for (const re of SECRET_PATTERNS) if (re.test(raw)) add("modo", `El flujo contiene algo que parece una clave (${re.source.slice(0, 24)}…).`);

  // 8. correos y teléfonos de ejemplo
  const texts = [raw, ...(tables ? [JSON.stringify(tables)] : [])];
  const emails = new Set(texts.flatMap((t) => [...t.matchAll(/[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})/g)].map((m) => m[0])));
  for (const email of emails) if (!/\.example$/i.test(email)) add("ejemplos", `El correo «${email}» no termina en .example.`);
  if (known.has("Casos de prueba")) {
    const phones = [...codeOf(wf, "Casos de prueba").matchAll(/[+]?[0-9(][0-9 \t().-]{5,}[0-9]/g)].map((m) => m[0]);
    for (const p of phones) if (p.replace(/\D/g, "").length >= 7 && !p.replace(/\D/g, "").includes("5550")) add("ejemplos", `El teléfono «${p}» no es ficticio (use el rango 555-01xx).`);
  }

  // 9. tablas
  if (tables) {
    const fichas = new Map(tables.fichas.map((f) => [f.cliente, f.ficha]));
    for (const client of new Set(tables.correos.map((c) => c.cliente))) {
      const ficha = fichas.get(client);
      if (!ficha) add("tablas", `El cliente «${client}» está en la tabla de correos pero no tiene ficha.`);
      else for (const section of FICHA_SECTIONS) if (!ficha.split("\n").some((l) => l.startsWith(section))) add("tablas", `La ficha de «${client}» no tiene la sección «${section}».`);
    }
  }

  // 10. espera
  const wait = wf.nodes.find((n) => n.type === "n8n-nodes-base.wait");
  const inName = wait ? /(\d+)\s*minutos/.exec(wait.name)?.[1] : undefined;
  if (wait && inName && Number(inName) !== Number(cfg.minutos_espera)) add("espera", `El nodo se llama «${wait.name}» pero la configuración espera ${String(cfg.minutos_espera)} minutos.`);

  return problems;
}
