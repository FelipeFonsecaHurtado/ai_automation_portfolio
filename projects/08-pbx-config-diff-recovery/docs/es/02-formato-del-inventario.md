# Formato del inventario

[← Volver al proyecto](../../README.md) · [English](../en/02-inventory-format.md)

Un archivo JSON con objetos agrupados por tipo. Cada objeto necesita un `id` de texto, único dentro de su tipo.

```json
{
  "takenAt": "2026-12-01T09:00:00-05:00",
  "objects": {
    "extensions": [{ "id": "1001", "name": "Ventas 1", "enabled": true }],
    "ring_groups": [{ "id": "grupo-ventas", "members": ["1001", "1002"] }]
  }
}
```

- Los tipos (`extensions`, `trunks`, `crm_lines`…) los defines tú; el programa no los conoce de antemano.
- Los valores pueden ser texto, número, `true`/`false`, `null` o una lista de textos.
- Un campo ausente, `null` o vacío se tratan igual.
- Cualquier campo cuyo nombre contenga `secret`, `pass`, `token` o `key` se trata como secreto. **Mejor no ponerlos en el inventario**; si están, el informe nunca muestra su valor.
- Cómo generar el inventario depende de tu central (exportación, consultas a su API, un script); el programa solo compara dos archivos ya hechos. Los de [`examples/`](../../examples) son **ficticios**.

Si el archivo está mal (JSON inválido, id repetido, un tipo que no es lista, un valor anidado) el programa dice cuál es el problema y termina con código 2.
