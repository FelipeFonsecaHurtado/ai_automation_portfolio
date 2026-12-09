# Example 3: MCP server for the Freshsales CRM (Freshworks CRM)

[← Back to the guide](../../README.md) · [General guide](00-general-guide.md) · [Español](../es/03-freshsales.md)

**Platform:** Freshsales (Freshworks CRM) · **API:** REST with an API key · **Authentication toward Claude:** fixed key in a header

> Example based on a real production implementation. All names, domains and data are fictional.

## The problem

Letting Claude look up and update a sales CRM (find contacts, view deals, leave notes, create tasks and appointments) without third-party intermediaries, with tools you choose and a read-only mode.

It is the simplest of the three examples: one REST API, one key and no per-person session. That is why this guide's [template](../../template) has the same shape.

## To build an MCP server for Freshsales you need

### 1. The API key and your account address

In Freshsales, open **Profile settings → API settings**. Two things appear there:

- The user's **API key**.
- The **bundle alias**, which forms the API's base address: `https://YOUR_ALIAS.myfreshworks.com/crm/sales/api`.

The key **inherits the permissions of the user who generates it**. That is why a **dedicated user for Claude** with a limited role is better than an administrator's key.

### 2. How the API authenticates

Freshsales doesn't use `Bearer` or basic authentication. The key goes in the `Authorization` header in this exact form:

```http
Authorization: Token token=YOUR_API_KEY
```

A quick test from the terminal, before writing any code:

```bash
curl -H "Authorization: Token token=CHANGE_HERE_YOUR_API_KEY" \
     -H "Content-Type: application/json" \
     "https://CHANGE_HERE_YOUR_ALIAS.myfreshworks.com/crm/sales/api/leads/1"
```

- `401` means the header is missing or wrong. Also check that the *alias* belongs to the account that issued the key: a valid key against the wrong alias fails the same way.
- `404` means a route or an ID that doesn't exist.

The API is unversioned, so there is no version header to send.

### 3. Choose the tools

A small curated set, where each tool does one thing:

| Group | Tools |
|---|---|
| Search | search across the CRM |
| Contacts and accounts | view, create, update |
| Deals and leads | view, create, update |
| Activity | add a note, create a task, create an appointment |
| Generic | a call to any API endpoint |

### 4. Read-only mode

A `READ_ONLY` variable makes the server reject any write. In read-only mode the generic tool only accepts `GET`. Always start this way and switch to writing once you've tested.

Tools that write ask for permission in Claude, and their description says to confirm the text with the person before saving it.

### 5. Build and test

Start from the [template](../../template): it already includes the client, the tools, read-only mode and a fake API with the same authentication style (`Token token=...`).

- Swap the client's routes for Freshsales' routes.
- Test against a **fake API** that imitates the authentication and the errors (wrong key, read-only, 4xx and 5xx errors) before using the real account.
- Then test against the real account with **a read query**.

### 6. Protect the server

The server identifies itself to Claude with its own key (`MCP_SERVER_TOKEN`), different from the Freshsales one. Neither travels in the URL. If each person needs to identify themselves, use the OAuth design from the Bitrix24 chapter.

### 7. Deploy and connect

Docker on a platform with HTTPS, environment variables for the two keys and the alias, and connect from **Customize → Connectors → Add custom connector** with the URL `https://.../mcp`.

## Common errors

| Symptom | Likely cause | Fix |
|---|---|---|
| `401` although the key is correct | `Bearer` was sent instead of `Token token=` | Use the exact header format |
| `401` with the right key and format | The alias doesn't belong to that account | Copy the key and the alias from the same *API settings* screen |
| Claude sees more data than expected | The key belongs to a user with a broad role | Create a dedicated user with a limited role |
| A write "works" but isn't saved | The server is on `READ_ONLY=true` and the error wasn't shown | Always return the error to the model and tell the person |

## References

- [Freshsales: API documentation](https://developer.freshsales.io/api/)
