# General guide: how to build an MCP server for a CRM or phone system

[← Back to the guide](../../README.md) · [Español](../es/00-guia-general.md)

An MCP server is the bridge between Claude and a system your company runs. Claude asks it to "find this customer" or "show me the extensions", the server calls the system's API and returns the answer. These are the steps, in the order that works best. The next three chapters (FreePBX, Bitrix24 and Freshsales) show how they apply to real platforms.

> The examples are based on real production implementations. All names, data and configuration values are fictional.

## To build an MCP server for a CRM or phone system you need to

### 1. Decide what Claude should and should not be able to do

Write three lists before touching code: what it must **read**, what it must **change**, and what it must **never** do (delete, change permissions, touch billing). Start with reads only. Anything added later should be justified by a concrete use case.

### 2. Read the platform's API

Before choosing tools, answer these from the official documentation:

- Is it REST or GraphQL?
- How does it authenticate? (API key, user OAuth, machine-to-machine OAuth.)
- What does the API cover, and what can only be done in the web interface?
- Are there rate or size limits?

What the API doesn't cover is not invented: it is documented as a step-by-step guide for doing it by hand.

### 3. Create credentials with minimum permissions

Create a **dedicated user or application** for the connector with only the permissions (scopes) it needs. Many APIs inherit the permissions of whoever generates the key, so an admin key makes the connector an admin. A dedicated user also makes it clear in the logs what the connector did.

### 4. Pick the SDK and the transport

- **SDK**: the official Python SDK (`pip install mcp`) or the TypeScript one. This guide uses Python.
- **Transport**: for Claude to use it from the web, desktop or phone, the server must be **remote** and speak *Streamable HTTP*. Publish it at an HTTPS address with a path, for example `https://mcp.your-domain.com/mcp`. A URL ending in `/sse` makes Claude use the older SSE transport.
- Claude connects **from Anthropic's servers**, not from your computer, so the server must be reachable from the internet, even if only through an IP allowlist.

### 5. Design the tools

Each tool's description is what the model reads to decide when to use it. Rules that work:

- **Few and curated.** 10 to 20 clearly named tools (`search_contacts`, `get_deal`) work better than 200 endpoints exposed one by one.
- **One generic call** (`crm_request`) as an escape hatch for anything without its own tool, with the same protections as the rest.
- **Short responses.** Cap the number of rows and trim unused fields; a huge response fills the model's context.
- **Errors that make sense.** Return `{"ok": false, "error": "The platform answered 404: contact not found"}` instead of raising an exception. The model can explain it to the person.
- When the API is large and varies between modules (as with GraphQL), an alternative is to expose a few tools that **discover the schema themselves**: list operations, describe one, read, write.

### 6. Separate reading from writing

- Mark each tool with its hint (`readOnlyHint`, `destructiveHint`). Claude uses them to decide when to ask for approval.
- Add a `READ_ONLY` switch to the server. When on, writes are rejected even if the model asks for them.
- In write tools' descriptions, ask for confirmation of what will be saved.
- Actions that change the system in two steps (for example "save" then "apply") are exposed as separate tools.

### 7. Protect the server

Anyone with the URL could use your connector, so the server must ask for identification. Claude supports these options:

| Option | When to use it |
|---|---|
| **OAuth 2.0** (each person signs in with their own account) | When it matters who does what. Recommended for teams. See the Bitrix24 chapter. |
| **Fixed credential in a header** (`Authorization: Bearer ...`) | A small team with a single key. In Claude's documentation this is in beta and available to a limited set of organizations; it also works with other MCP clients that can send headers. |
| **No authentication** | Public data only. |

Common rules:

- **Never accept the key in the URL** (`?token=...`): URLs end up in logs and browser history.
- Both the platform key and the server key go in **environment variables**, never in code.
- Compare keys with a constant-time function (`hmac.compare_digest`).
- If you use OAuth, Claude requires, among other things, that the server answer `401` with a `WWW-Authenticate` header pointing to the metadata, support PKCE with S256, and allow the redirect `https://claude.ai/api/mcp/auth_callback`.
- Claude doesn't support the `client_credentials` flow (a token with no user) for authenticating to your server. Your server can use it toward the platform, as it does with FreePBX.

### 8. Test without touching the real system

Build a **fake API** with made-up data and test against it:

1. Tests of the HTTP client (wrong key, 404, limits, writes blocked).
2. Tests of the server over the real MCP protocol, with client and server in memory.
3. An end-to-end run: start the server, connect with an MCP client and call a tool with a good key and a bad one.

The [template](../../template) in this guide includes all three.

### 9. Deploy

- Package with Docker and run as a non-root user.
- Deploy on a platform with HTTPS (Railway, Fly.io, Render, or a VPS behind a reverse proxy).
- Set keys as the platform's environment variables, not inside the image.
- Expose `/health` without a key and without sensitive information, for monitoring.
- If the target platform (for example a phone system) sits on a private network, restrict its access by IP to the connector's server. Claude's traffic to your server comes from `160.79.104.0/21`, useful if you want to allow only that origin.

### 10. Connect it to Claude

1. In Claude, go to **Customize → Connectors** and choose **Add custom connector**. On Team and Enterprise plans an Owner adds it from the organization settings.
2. Enter the server URL exactly as you published it, including the path (`https://.../mcp`).
3. Choose the authentication you configured.
4. Ask for something simple ("find the contact Alex Demo") and check that Claude calls the right tool.

### 11. Operate

- Log every call (tool, time, result), with **no** keys or personal data in the log.
- Rotate keys regularly, and whenever one shows up in a screenshot, a chat or a commit.
- Review the dedicated user's permissions from time to time.
- Record every change to the tools with a date and a reason.

## References

- [Custom connectors in Claude (remote MCP)](https://claude.com/docs/connectors/custom/remote-mcp)
- [Authentication for connectors](https://claude.com/docs/connectors/building/authentication)
- [MCP Python SDK](https://py.sdk.modelcontextprotocol.io/)
- [MCP specification](https://modelcontextprotocol.io)
