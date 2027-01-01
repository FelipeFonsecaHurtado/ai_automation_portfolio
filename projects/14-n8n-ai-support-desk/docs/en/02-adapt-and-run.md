# 2 · Import it, adapt it and switch it on

[← Back to the project](../../README.md) · [Español](../es/02-adaptar-y-ejecutar.md)

## To run it in n8n

1. **Import** `workflow/soporte-ia-demo.json` (workflow menu → *Import from file*). It ships switched off.
2. **Create the two data tables** with the sample data in the `data/` folder:
   - "Soporte - correos por cliente": columns `correo` (text), `cliente` (text), `confirmado` (true/false) and `persona` (text). Data in `correos-por-cliente.csv`.
   - "Soporte - fichas de clientes": columns `cliente` (text) and `ficha` (text), one row per customer. Data in `fichas-de-clientes.csv`.

   If your n8n version can import a CSV into a table, use that; otherwise create the columns and paste the rows.
3. **Pick each table** in the "Leer correos autorizados" and "Leer fichas" nodes (they ship with the placeholders `ID_TABLA_CORREOS` and `ID_TABLA_FICHAS`).
4. **Pick an Anthropic credential** in the "Claude" node and check the model it ships with: change it to one you have available.
5. **Run "Probar sin Bitrix".** It runs the eight test cases in draft mode: it neither reads nor writes any CRM.

## Each customer's profile

The profile (the `ficha` column) is what lets the AI decide what is normal, what data to ask for and what is urgent. It has five sections, one per line, and the AI's system message names them (`NORMAL`, `URGENTE`…), so **do not rename the headings**:

```text
SERVICIO: which service the customer has.
NORMAL: what looks like a failure but is expected behavior.
DATOS NECESARIOS: what to ask the customer for in order to investigate.
FALLAS CONOCIDAS: hints for the team, not the cause of the case.
URGENTE: when a case cannot wait.
```

## What to change for your case

| What | Where |
|---|---|
| Your Bitrix24 address and the rule's key | "Configuración" node: `bitrix_url`, `token_aviso` |
| Minutes to wait for non-urgent cases | "Configuración": `minutos_espera` (and the name of the "Esperar 10 minutos" node) |
| Email sender | "Configuración": `remitente` |
| Your CRM's stages and pipeline | `C1:NEW`, `C1:SOLUCIONADO`, `C1:INFO_REQUERIDA` in "Armar borrador" and "Registrar resultado"; `CATEGORY_ID: 1` in "Consultar el pipeline" |
| People who get notified | `[USER=1]` and `[USER=2]` in "Armar borrador"; `RESPONSIBLE_ID` in "Enviar correo al cliente" |
| Who you are and how you write | The system message of the "Redactar con IA" node (tone, country, what not to say) |
| Customers, emails and profiles | The two tables and the "Casos de prueba" node |

The flow's text and code are in Colombian Spanish. If you use another language, translate the messages inside the code too, not only the system message.

## After changing anything: `npm run check`

Renaming a node, an email or the subject without touching the rest breaks the flow in silent ways. `npm run check` verifies that everything is still aligned:

- every node has a unique name, and every connection and every `$('Node')` points to a node that exists;
- the email subject is the same in "Caso" (which looks for it so it does not answer twice) and in "Armar borrador" (which writes it);
- the configuration keys that are read exist, and the fields the code reads are in the AI's output format;
- the demo ships in draft mode, with no keys or credentials, with `.example` emails and fictional phone numbers;
- every customer has its profile with the five sections.

The rules themselves are tested: `npm test` deliberately breaks the flow in 19 ways (renaming a node, changing the subject on one side only, leaving a real key…) and checks that each is detected.

## From draft to send, without surprises

1. **Weeks in draft.** Keep `modo = borrador` and read the comments the AI leaves on real cases. Measure how many you would have sent as they were.
2. **A single recipient.** Put a test email in `solo_enviar_a` and switch `modo` to `enviar`: only that email's cases are sent; the rest stay as drafts.
3. **Watch the first send** in Bitrix24: the email goes out from the right sender, the case changes stage, and the comment says "Enviada al cliente por correo".
4. **Open it up** by emptying `solo_enviar_a`.

## To ask another AI to adapt it

This text can be copied together with the JSON file:

```text
Adapt this n8n flow for my portfolio. Use the file soporte-ia-demo.json and the documentation.
- You may invent company names, people, emails and cases. Mark them as sample data.
- Do not invent results, metrics, customers or testimonials. The project does not have them yet.
- Use emails ending in .example and fictional phone numbers.
- If you change an email or a customer name, change it also in the two tables and in the "Casos de prueba" node.
- If you rename a node, rename it also in connections and in any code that calls it with $('Node name').
- The text "Soporte Demo - Caso #" is in the "Caso" and "Armar borrador" nodes: it must be identical in both.
- Keep modo = borrador. Do not add real keys.
- When done, run npm run check and npm test.
```
