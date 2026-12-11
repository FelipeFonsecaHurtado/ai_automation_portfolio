# Recuperar lo que se borró antes de aplicar cambios

[← Volver al proyecto](../../README.md) · [English](../en/01-recover-what-was-deleted.md)

Situación típica: se borra algo en la central (una línea de la integración con el CRM, una ruta, un grupo) **antes de aplicar la configuración**, y nadie sabe exactamente qué se perdió ni cómo volver atrás. Este es el método, y el programa del proyecto hace los pasos 2 y 3.

## El método

1. **No apliques la configuración todavía.** En FreePBX el borrado ya quedó guardado aunque no se aplique; lo que "Apply Config" hace es regenerar los archivos de Asterisk. Aplicar a ciegas solo vuelve definitivo lo que falte.
2. **Compara contra el último inventario.** Un inventario es una foto de la central (extensiones, troncales, rutas, grupos, líneas de integración) tomada *antes* de los cambios. Compararla con la foto actual dice qué se borró, qué se agregó y qué cambió, sin depender de la memoria de nadie.
3. **Separa lo conocido de lo deducido.** Lo que estaba en el inventario se restaura igual. Lo que no estaba (por ejemplo, porque vive en la tabla propia de un módulo y no en los archivos de configuración) solo se puede *deducir* mirando objetos hermanos, y eso **no es el dato original**: hay que marcarlo y verificarlo.
4. **Restaura y aplica.** Recrea el objeto con los valores del plan y entonces sí aplica la configuración.
5. **Prueba de verdad.** Haz una llamada de prueba por ese camino y mira el registro de llamadas (CDR) y el CRM: que la llamada se registre y salga por la ruta esperada. Sin esa prueba, el objeto recreado sigue siendo una hipótesis.

## Cómo decide el programa qué deducir

Para cada campo que falta en el objeto borrado mira a sus hermanos (los otros objetos del mismo tipo que siguen en la central):

| Situación | Resultado |
|---|---|
| El inventario anterior sí tenía el valor | **Restaurar** tal cual |
| Faltaba, y **todas** las hermanas (mínimo 2) tienen el mismo valor | **Deducido**: se propone, con la marca «verificar» |
| Faltaba y las hermanas **no coinciden** | **Preguntar**: no se adivina |
| Faltaba y hay menos de 2 hermanas | **Preguntar**: una sola no es evidencia |
| El campo es un secreto (`secret`, `password`, `token`, `key`…) | **Generar uno nuevo**: nunca se copia ni se deduce |

La regla de fondo es la misma que se usa para corregir identificadores mal copiados: ante la duda, no inventar. Un prefijo deducido que parece razonable pero es incorrecto manda llamadas por la ruta equivocada y nadie se entera hasta que un cliente reclama.

## Los avisos

- **Alta:** algo se borró (el programa termina con código 1).
- **Media:** cambió un campo que decide a dónde va una llamada (`destination`, `prefix`, `trunk`, `outbound_route`, `did`, `enabled`, `members`).
- **Baja:** objetos agregados y cambios en otros campos.

El orden de una lista (por ejemplo, los miembros de un grupo) no cuenta como cambio. Los secretos se detectan por el nombre del campo: se avisa que cambiaron, **sin mostrar el valor**.

## Para que la próxima vez sea fácil

- Toma el inventario **antes** de cada tanda de cambios, no después. Cuesta un minuto y es lo que convierte un susto en un trámite.
- Incluye en el inventario los campos de las tablas propias de los módulos (integraciones, marcadores), no solo los de los archivos de configuración: justo esos son los que no se pueden recuperar de otro lado.
- Guarda los inventarios fuera de la central, sin secretos (el programa no los necesita para comparar nada importante).
