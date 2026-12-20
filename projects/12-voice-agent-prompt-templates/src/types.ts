export type Lang = "es" | "en";

export interface Section {
  id: string;
  title: Record<Lang, string>;
  /** Por qué es indispensable, en cada idioma. */
  why: Record<Lang, string>;
  /** Coincide con el título de la sección (en minúsculas y sin tildes), en cualquiera de los dos idiomas. */
  match: RegExp;
}

export interface StructureResult {
  /** Secciones de la guía que no están. */
  missing: Section[];
  /** Secciones que están, pero antes de otra que debería ir primero. */
  outOfOrder: Section[];
  /** Cuántas secciones de la guía hay (de 13). */
  found: number;
}

export interface LintIssue {
  kind: "marcador-sin-reemplazar" | "variable-sin-declarar" | "dato-real" | "marcador-mal-formado" | "pocas-marcas";
  message: string;
}
