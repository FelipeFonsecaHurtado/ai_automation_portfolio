# Example 2: MCP server for the Bitrix24 CRM, with per-user sign-in

[← Back to the guide](../../README.md) · [General guide](00-general-guide.md) · [Español](../es/02-bitrix24.md)

**Platform:** Bitrix24 (CRM, telephony and open channels) · **API:** REST with OAuth 2.0 · **Authentication toward Claude:** OAuth, one session per person

> Example based on a real production implementation. All names, domains and data are fictional.

## The problem

Looking up and updating the CRM (contacts, deals, calls, chats) meant logging in to Bitrix24 by hand. The quick fix is a shared key, but then anyone with access to the connector has full access and the logs don't say who did what. This design makes **each person sign in with their own Bitrix24 account**, and the assistant can only see and do what that user can.

## Two ways to connect to Bitrix24

| | Inbound webhook | Local application with OAuth 2.0 |
|---|---|---|
| What it is | A secret URL carrying one fixed user's permissions | An application that obtains tokens on behalf of each person |
| Advantage | Set up in minutes, no login code | Everyone acts with their own permissions |
| Limit | Every call is made as that user. Also, some methods require an application context and answer `WRONG_AUTH_TYPE` when called through a webhook | More work: you implement the authorization flow |
| Use it for | A one-person prototype | Teams |

For a personal prototype a webhook is enough. This guide follows the team route.

## To build an MCP server for Bitrix24 with per-user sign-in you need

### 1. A local application in your portal

Create a **local application** in your Bitrix24 portal with the minimum permissions (scopes), for example `crm`, `telephony`, `imopenlines` and `user`. Note the `client_id` and `client_secret`, and register the MCP server's address as the redirect.

### 2. Understand Bitrix24's tokens

According to the official documentation:

- Bitrix24 issues an `access_token` and a `refresh_token`.
- The `access_token` lives **one hour**.
- To renew it, use the `refresh_token` against the `oauth.bitrix.info` authorization server. Each renewal returns **a new pair**, and you must **store the new `refresh_token` in place of the old one**.
- API calls are made with the `access_token` in the `auth` parameter and the base address (`client_endpoint`) that Bitrix24 returned.

### 3. The MCP server as an OAuth bridge

The server sits between two OAuth conversations:

```
Claude  ──OAuth 2.1──▶  MCP server  ──OAuth 2.0──▶  Bitrix24
(each person)           (issues its own tokens)      (per-user tokens)
```

Toward Claude, the server must meet what Claude requires of an OAuth server:

- Answer **`401`** to requests without a session, with a `WWW-Authenticate` header pointing to the protected resource **metadata**. Claude ignores that header on a `200`.
- Publish the **authorization server metadata**, support **dynamic client registration** (DCR) and **PKCE with S256**.
- Accept the redirect address `https://claude.ai/api/mcp/auth_callback`.
- Answer the token endpoint in under 10 seconds, accept `application/x-www-form-urlencoded`, and return `invalid_grant` when a refresh token is no longer valid.

Toward Bitrix24, the server stores each person's session (their Bitrix24 token pair) and renews it when needed.

### 4. Validate the person on every request

On every request the token is validated against Bitrix24 (for example by asking for the current user's profile with the `profile` method) and rejected if it doesn't belong to an allowed person.

### 5. Email domain filter

Design decision: an `ALLOWED_EMAIL_DOMAINS` variable defines which email domains may use the connector. If the Bitrix24 user's email isn't from an allowed domain, the server rejects it even though they could sign in to the portal. That covers external guests and test accounts.

It comes with its unit test: allowed domain, different domain, empty email and uppercase.

### 6. Store sessions encrypted

Tokens are credentials. Store them **encrypted at rest**, on a persistent volume (so they survive a restart), with the encryption key in an environment variable. Use a different key to sign the tokens the server issues (JWT) and another one to encrypt.

### 7. Tools

A curated set, reads first:

| Group | Examples |
|---|---|
| Contacts | search by phone or email, view, create, update |
| Deals | search, view, create, move between stages |
| Timeline | view history, add a comment |
| Telephony | list calls, summary, log an external call |
| Open channels | list active chats, view messages, reply, transfer, close |
| Generic | a free-form call to any REST method |

Deal stages are identifiers (`NEW`, `WON`, `C3:PREPARATION`), so a tool is added that lists the pipelines with their names, so the model doesn't guess. Tools that write, send messages or transfer chats ask for approval and are described as such.

### 8. Tests

- An automated test of the full flow: client registration, sign-in, token renewal and a call to **every** tool.
- Creating and deactivating a test user in the portal, to check that the domain filter and revocation work.

### 9. Deployment and connection

- Docker, HTTPS and a volume for the sessions.
- In Claude: **Customize → Connectors → Add custom connector**, with the server URL. Authentication is detected automatically.
- Other MCP clients (for example ChatGPT) connect to the same URL with their own flow; you may need to register their redirect address on the server.

## Common errors

| Symptom | Likely cause | Fix |
|---|---|---|
| `expired_token` (401) | The `access_token` expired (it lasts one hour) | Renew with the `refresh_token` and store the new pair |
| `WRONG_AUTH_TYPE` (403) | The method needs an application context and was called through a webhook | Use the application's OAuth token |
| "Couldn't reach the MCP server" in Claude | Metadata is missing or the `401` doesn't point to it | Check the `WWW-Authenticate` header and the `/.well-known/` paths |
| Redirect error when connecting from another client | That client's redirect address isn't allowed | Register it on the authorization server |
| A secret appears in a screenshot | Leak | **Regenerate** the `client_secret` and the JWT keys: deleting the screenshot is not enough |

## References

- [Bitrix24: complete OAuth 2.0 protocol](https://apidocs.bitrix24.com/settings/oauth/index.html)
- [Bitrix24: automatic token renewal](https://apidocs.bitrix24.com/settings/oauth/auto-renewal.html)
- [Bitrix24: authorization in REST (webhooks and OAuth)](https://apidocs.bitrix24.com/settings/how-to-call-rest-api/authorization.html)
- [Claude: authentication for connectors](https://claude.com/docs/connectors/building/authentication)
