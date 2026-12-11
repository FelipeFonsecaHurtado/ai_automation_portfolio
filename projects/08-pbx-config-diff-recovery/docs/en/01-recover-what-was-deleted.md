# Recovering what was deleted before applying changes

[← Back to the project](../../README.md) · [Español](../es/01-recuperar-lo-borrado.md)

Typical situation: something is deleted on the PBX (a CRM integration line, a route, a group) **before the configuration is applied**, and nobody knows exactly what was lost or how to go back. This is the method; the project's program does steps 2 and 3.

## The method

1. **Do not apply the configuration yet.** On FreePBX the deletion is already saved even if you have not applied; what "Apply Config" does is regenerate the Asterisk files. Applying blindly only makes whatever is missing permanent.
2. **Compare against the last inventory.** An inventory is a snapshot of the PBX (extensions, trunks, routes, groups, integration lines) taken *before* the changes. Comparing it with the current one tells you what was removed, added and changed, without relying on anyone's memory.
3. **Separate what is known from what is deduced.** What was in the inventory is restored as it was. What was not (for example because it lives in a module's own table, not in the config files) can only be *deduced* by looking at sibling objects, and that **is not the original data**: it must be marked and verified.
4. **Restore and apply.** Recreate the object with the plan's values and only then apply the configuration.
5. **Test for real.** Place a test call through that path and check the call log (CDR) and the CRM: the call must be recorded and leave through the expected route. Without that test the recreated object is still a hypothesis.

## How the program decides what to deduce

For each field missing from the deleted object it looks at its siblings (the other objects of the same type still on the PBX):

| Situation | Result |
|---|---|
| The previous inventory had the value | **Restore** as it was |
| It was missing, and **all** siblings (at least 2) share the same value | **Deduced**: proposed, marked "verify" |
| It was missing and the siblings **disagree** | **Ask**: no guessing |
| It was missing and there are fewer than 2 siblings | **Ask**: a single one is not evidence |
| The field is a secret (`secret`, `password`, `token`, `key`…) | **Generate a new one**: never copied or deduced |

The underlying rule is the same one used to repair miscopied identifiers: when in doubt, do not invent. A deduced prefix that looks reasonable but is wrong sends calls down the wrong route and nobody notices until a customer complains.

## The alerts

- **High:** something was removed (the program exits with code 1).
- **Medium:** a field that decides where a call goes changed (`destination`, `prefix`, `trunk`, `outbound_route`, `did`, `enabled`, `members`).
- **Low:** added objects and changes in other fields.

The order of a list (for example a group's members) does not count as a change. Secrets are detected by field name: you are told they changed, **without showing the value**.

## So next time is easy

- Take the inventory **before** each batch of changes, not after. It costs a minute and turns a scare into a routine.
- Include the fields from modules' own tables (integrations, dialers) in the inventory, not only those in the config files: those are exactly the ones that cannot be recovered elsewhere.
- Keep inventories off the PBX and without secrets (the program does not need them to compare anything important).
