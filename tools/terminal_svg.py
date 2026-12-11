#!/usr/bin/env python3
"""Convierte la salida real de un comando en una "captura de terminal" SVG (se ve en el README de GitHub).

Uso:  python3 tools/terminal_svg.py <salida.svg> "<comando mostrado>" < salida.txt
Las capturas se generan con tools/make-screenshots.sh, ejecutando los comandos de verdad.
"""
import os
import sys
from xml.sax.saxutils import escape

MAX_COLS, CW, LH = 104, 8.4, 19
MAX_LINES = int(os.environ.get("MAX_LINES", "30"))  # algunos informes son más largos
COLORS = {"ok": "#7ee787", "bad": "#ff7b72", "warn": "#e3b341", "dim": "#8b949e", "txt": "#c9d1d9", "cmd": "#79c0ff"}


def color(line: str) -> str:
    s = line.strip()
    if s.startswith(("✓", "[ok]")) or " cumple · " in s:
        return "ok"
    if s.startswith(("✗", "[ALTA]", "[HIGH]", "A LLAMAR")):
        return "bad"
    if s.startswith(("[MEDIA]", "[verificar]", "Por verificar")):
        return "warn"
    if s.startswith(("Arreglo", "Cómo arreglarlo", "Encontré", "Omitidas")) or s.startswith(("[próxima]", "[pasada]", "[hoy]")):
        return "dim"
    return "txt"


def main() -> None:
    out, command = sys.argv[1], sys.argv[2]
    lines = sys.stdin.read().rstrip("\n").split("\n")
    shown = lines[:MAX_LINES]
    more = len(lines) - len(shown)
    rows = [("cmd", f"$ {command}")] + [(color(l), l if len(l) <= MAX_COLS else l[: MAX_COLS - 1] + "…") for l in shown]
    if more > 0:
        rows.append(("dim", f"… ({more} líneas más)"))
    width = int(max(len(t) for _, t in rows) * CW + 48)
    width = max(width, 520)
    height = 44 + len(rows) * LH + 18
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="{escape(command)}">',
        f'<rect width="{width}" height="{height}" rx="10" fill="#0d1117"/>',
        '<rect width="100%" height="30" rx="10" fill="#161b22"/><rect y="20" width="100%" height="10" fill="#161b22"/>',
        '<circle cx="18" cy="15" r="5" fill="#ff5f56"/><circle cx="36" cy="15" r="5" fill="#ffbd2e"/><circle cx="54" cy="15" r="5" fill="#27c93f"/>',
        '<g font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,\'DejaVu Sans Mono\',monospace" font-size="13.5" xml:space="preserve">',
    ]
    y = 56
    for kind, text in rows:
        weight = ' font-weight="bold"' if kind == "cmd" else ""
        parts.append(f'<text x="20" y="{y}" fill="{COLORS[kind]}"{weight}>{escape(text)}</text>')
        y += LH
    parts.append("</g></svg>")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(parts) + "\n")


if __name__ == "__main__":
    main()
