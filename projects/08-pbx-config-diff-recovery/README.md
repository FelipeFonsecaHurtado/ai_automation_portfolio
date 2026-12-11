# 08 · Comparar la configuración de una central y recuperar lo borrado

[← Volver al portafolio](../../README.md)

[![CI](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/FelipeFonsecaHurtado/ai_automation_portfolio/actions/workflows/ci.yml) ![licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)

> Prototipo basado en implementaciones reales en producción. Los nombres, datos y configuraciones son ficticios: los inventarios de ejemplo están inventados y no corresponden a ninguna central real.

**En una línea:** compara dos fotos de una central telefónica, dice qué se borró, agregó o cambió y arma un plan para recuperar lo borrado, separando lo que se sabe de lo que solo se deduce.

Cuando algo se borra por error antes de aplicar la configuración, lo difícil no es recrearlo: es saber **qué** había y qué valores tenía. Este proyecto convierte esa situación en un procedimiento: un inventario tomado antes de los cambios, una comparación automática y un plan donde cada valor dice de dónde sale (restaurado, deducido de objetos hermanos, o «preguntar»). Lo deducido nunca se presenta como el dato original, y los secretos nunca se muestran ni se copian.

*English summary: compares two snapshots of a phone system, reports what was removed, added or changed, and builds a recovery plan for what was deleted, separating known values from values merely deduced from sibling objects (only when all siblings agree; otherwise it asks). Secrets are never shown or copied. Zero dependencies, 13 tests, docs in Spanish and English, fictional data only.*

## Cómo funciona

```mermaid
flowchart LR
    A[Inventario antes<br/>JSON] --> C[diffSnapshots]
    B[Inventario después<br/>JSON] --> C
    C --> D[Borrado / cambió / agregado<br/>con gravedad]
    C --> E[planRecovery]
    E --> F{¿Estaba en el<br/>inventario?}
    F -- sí --> G[Restaurar igual]
    F -- no, hermanas coinciden --> H[Deducido: verificar]
    F -- no, no coinciden --> I[Preguntar]
    F -- secreto --> J[Generar uno nuevo]
```

## Qué incluye

- **`docs/`**: [método para recuperar lo borrado](docs/es/01-recuperar-lo-borrado.md) (qué hacer y qué no, la regla de deducción) y [formato del inventario](docs/es/02-formato-del-inventario.md).
- **`src/snapshot.ts`**: lee y valida un inventario, con el motivo exacto si está mal.
- **`src/diff.ts`**: `diffSnapshots` con gravedad (borrado alta, cambio de enrutamiento media, resto baja); el orden de las listas no cuenta; los secretos se detectan por nombre.
- **`src/recovery.ts`**: `planRecovery`, que decide qué restaurar, qué deducir y qué preguntar.
- **`src/report.ts`**: informe en español o inglés.
- **`scripts/diff.ts`**: línea de comandos; código 1 si algo se borró, 2 si un archivo está mal.
- **`examples/`**: dos inventarios ficticios con una línea de integración borrada, un cambio de ruta, un miembro nuevo en un grupo y un secreto rotado.
- **13 tests**.

## Cómo se ve

![`npm run demo`: qué cambió entre los dos inventarios y el plan para recuperar la línea borrada](docs/img/demo.svg)

*`npm run demo`: la línea borrada se restaura con lo conocido, se deducen dos campos de sus hermanas y el tercero se pregunta porque las hermanas no coinciden.*

## Probarlo

```bash
npm install
npm test                  # 13 tests
npm run demo              # compara los inventarios de ejemplo
npm run demo:en           # el mismo informe en inglés
node scripts/diff.ts antes.json despues.json     # tus inventarios
```

Requiere Node 22.18 o superior.

## Qué no hace

- No se conecta a la central ni aplica cambios: compara archivos y propone. Recrear el objeto y aplicar la configuración lo haces tú.
- Un valor deducido no es el valor original. El plan lo marca «verificar» y el método exige una llamada de prueba antes de darlo por bueno.

## Documentación

| Español | English |
|---|---|
| [Recuperar lo que se borró](docs/es/01-recuperar-lo-borrado.md) | [Recovering what was deleted](docs/en/01-recover-what-was-deleted.md) |
| [Formato del inventario](docs/es/02-formato-del-inventario.md) | [Inventory format](docs/en/02-inventory-format.md) |
