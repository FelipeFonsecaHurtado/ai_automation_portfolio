import type { Lang } from "./types.ts";

const LABEL: Record<Lang, string> = { es: "✏️ CAMBIA AQUÍ", en: "✏️ CHANGE HERE" };
export const markerLabel = (lang: Lang): string => LABEL[lang];

const HEADER: Record<Lang, { template: string; example: string }> = {
  es: {
    template:
      "<!-- PLANTILLA para copiar y pegar. 1) Reemplaza cada línea «✏️ CAMBIA AQUÍ» y cada [CAMBIA AQUÍ: …] por lo tuyo y borra la marca. 2) Borra este comentario. Lo que no está marcado es la guía indispensable: déjalo como está. Los datos de ejemplo son ficticios. -->",
    example:
      "<!-- EJEMPLO ya lleno (negocio inventado): así debe quedar el prompt después de reemplazar las marcas de la plantilla. Borra este comentario al copiarlo. Todo es ficticio. -->",
  },
  en: {
    template:
      "<!-- TEMPLATE to copy and paste. 1) Replace every “✏️ CHANGE HERE” line and every [CHANGE HERE: …] with your own and delete the mark. 2) Delete this comment. Whatever is not marked is the indispensable guide: leave it as it is. Example data is fictional. -->",
    example:
      "<!-- FILLED-IN EXAMPLE (made-up business): this is how the prompt should look after replacing the template's marks. Delete this comment when you copy it. Everything is fictional. -->",
  },
};

export interface Rendered {
  template: string;
  example: string;
  /** Cuántos bloques editables y cuántas marcas en línea tiene la fuente. */
  blocks: number;
  inlines: number;
}

const INCLUDE = /<!--INCLUDE\s+([a-z0-9-]+)((?:\s+[a-z0-9_]+="[^"]*")*)\s*-->\n?/g;
const BLOCK = /<!--EDIT\s+([^:\n]+?):\s*([^\n]*?)\s*-->\n([\s\S]*?)<!--\/EDIT-->\n?/g;
const INLINE = /\[\[EDIT:\s*([^|\]]+?)\s*\|\s*([^\]]*?)\s*\]\]/g;

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split("\n").length;
}

/**
 * Una sola fuente en Markdown da las dos versiones:
 *   <!--INCLUDE nombre clave="valor"-->        mete un trozo compartido (cada %clave% del trozo se reemplaza por su valor)
 *   <!--EDIT título: instrucción--> … <!--/EDIT-->   bloque editable (plantilla: una línea de aviso; ejemplo: el contenido)
 *   [[EDIT: qué va aquí | valor de ejemplo]]    dato editable en una línea
 * Así la plantilla y el ejemplo nunca se desalinean.
 */
export function render(source: string, lang: Lang, shared: (name: string) => string): Rendered {
  let text = source;
  for (let pass = 0; pass < 3 && /<!--INCLUDE/.test(text); pass++) {
    text = text.replace(INCLUDE, (_m, name: string, attrs: string) => {
      let body = shared(name);
      const given = new Set<string>();
      for (const a of attrs.matchAll(/([a-z0-9_]+)="([^"]*)"/g)) {
        given.add(a[1] as string);
        body = body.split(`%${a[1]}%`).join(a[2] as string);
      }
      const left = /%([a-z0-9_]+)%/.exec(body);
      if (left) throw new Error(`INCLUDE ${name}: falta el valor de «${left[1]}»`);
      return body.endsWith("\n") ? body : body + "\n";
    });
  }
  if (/<!--INCLUDE/.test(text)) throw new Error("INCLUDE mal escrito o con más de 3 niveles");

  let blocks = 0;
  let inlines = 0;
  const label = LABEL[lang];

  const asTemplate = text
    .replace(BLOCK, (_m, title: string, instruction: string) => {
      blocks++;
      return `> ${label} — ${title.trim()}: ${instruction.trim()}\n`;
    })
    .replace(INLINE, (_m, what: string) => {
      inlines++;
      return `[${lang === "es" ? "CAMBIA AQUÍ" : "CHANGE HERE"}: ${what.trim()}]`;
    });
  const asExample = text.replace(BLOCK, (_m, _t: string, _i: string, body: string) => body).replace(INLINE, (_m, _w: string, value: string) => value.trim());

  for (const [name, out] of [["plantilla", asTemplate], ["ejemplo", asExample]] as const) {
    const stray = /<!--\/?EDIT|\[\[EDIT/.exec(out);
    if (stray) throw new Error(`marca EDIT sin cerrar o mal escrita (línea ${lineOf(out, stray.index)} de la ${name})`);
  }
  return {
    template: `${HEADER[lang].template}\n\n${asTemplate.trimEnd()}\n`,
    example: `${HEADER[lang].example}\n\n${asExample.trimEnd()}\n`,
    blocks,
    inlines,
  };
}
