/**
 * Lleva un teléfono a formato E.164 (+15551234567), que es lo que piden las plataformas de voz.
 * Devuelve null si no se puede estar seguro. Cubre Estados Unidos/Canadá (+1) y Colombia (+57);
 * CAMBIAR AQUÍ: agrega los países que atiendas.
 */
export function toE164(raw: string | undefined, defaultCountry: "US" | "CO" = "US"): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const hasPlus = trimmed.startsWith("+") || trimmed.startsWith("00");
  const digits = trimmed.replace(/\D/g, "").replace(/^00/, "");
  if (hasPlus) return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : null;

  if (defaultCountry === "US") {
    if (digits.length === 10) return `+1${digits}`;
    if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  } else {
    if (digits.length === 10 && digits.startsWith("3")) return `+57${digits}`;
    if (digits.length === 12 && digits.startsWith("57")) return `+${digits}`;
  }
  return null;
}
