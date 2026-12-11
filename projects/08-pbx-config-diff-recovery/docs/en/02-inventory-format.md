# Inventory format

[← Back to the project](../../README.md) · [Español](../es/02-formato-del-inventario.md)

A JSON file with objects grouped by type. Each object needs a text `id`, unique within its type.

```json
{
  "takenAt": "2026-12-01T09:00:00-05:00",
  "objects": {
    "extensions": [{ "id": "1001", "name": "Sales 1", "enabled": true }],
    "ring_groups": [{ "id": "sales-group", "members": ["1001", "1002"] }]
  }
}
```

- You define the types (`extensions`, `trunks`, `crm_lines`…); the program does not know them in advance.
- Values can be text, number, `true`/`false`, `null` or a list of strings.
- A missing, `null` or empty field are treated the same.
- Any field whose name contains `secret`, `pass`, `token` or `key` is treated as a secret. **Better not to put them in the inventory**; if they are there, the report never shows their value.
- How to produce the inventory depends on your PBX (export, API queries, a script); the program only compares two existing files. The ones in [`examples/`](../../examples) are **fictional**.

If the file is wrong (invalid JSON, repeated id, a type that is not a list, a nested value) the program says what the problem is and exits with code 2.
