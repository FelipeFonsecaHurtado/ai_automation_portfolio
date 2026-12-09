# Example 1: MCP server for a FreePBX phone system

[← Back to the guide](../../README.md) · [General guide](00-general-guide.md) · [Español](../es/01-freepbx.md)

**Platform:** FreePBX (Asterisk-based phone system) · **API:** GraphQL with machine-to-machine OAuth 2.0 · **Authentication toward Claude:** fixed key in a header

> Example based on a real production implementation. All names, addresses and data are fictional.

## The problem

Configuring extensions, inbound routes and ring groups in the web interface is slow when there are many systems or many changes. With a connector, a person asks Claude "create extension 2045 for Ana and add it to the sales group", and Claude looks things up, proposes the change, asks for confirmation and applies it.

## To build an MCP server for FreePBX you need

### 1. The API module on the PBX

FreePBX's API ships in the **API** module. Install or update it from the PBX console:

```bash
fwconsole ma install api
```

FreePBX's GraphQL API doesn't cover every module: FreePBX's own documentation says coverage has been expanded gradually. Check first which modules matter to you.

### 2. A machine-to-machine API application

In the web interface, under **Connectivity → API**, create an **application** of type *Machine-to-Machine* (client credentials). It is the type meant for automated processes with no person in front of it.

- Copy the **Client ID** and **Client Secret** right away. The secret is only shown when the application is created; if you lose it, you regenerate it and the old one stops working.
- Grant only the **scopes** you need. GraphQL uses the `gql` scope. To narrow it further, the module's *Scope Visualizer* shows what each scope allows.

### 3. Get a token

The MCP server requests a token from your PBX's token address (`.../admin/api/api/token`; the application's panel shows the exact addresses) using the `client_credentials` flow:

```bash
curl -X POST "https://your-pbx.example.com/admin/api/api/token" \
  -d "grant_type=client_credentials" \
  -d "client_id=CHANGE_HERE_CLIENT_ID" \
  -d "client_secret=CHANGE_HERE_CLIENT_SECRET" \
  -d "scope=gql"
```

The response includes an `access_token` with an expiry. The server keeps it in memory and renews it before it expires, rather than asking for a new one on every call.

### 4. A GraphQL client with introspection

Queries go to `.../admin/api/api/gql` with `Authorization: Bearer <token>`. Because the schema is large and varies with the installed modules, writing one tool per operation doesn't pay off. The design that worked best:

| Tool | What it does |
|---|---|
| `pbx_list_operations` | Lists available queries and mutations (filterable by keyword: "extension", "ringgroup", "firewall") |
| `pbx_describe_operation` | Shows an operation's arguments before it is used |
| `pbx_read` | Runs a query and trims the response (the server builds the fields itself) |
| `pbx_write` | Runs a mutation |
| `pbx_apply_config` | Applies the pending configuration |

Operations are discovered with standard GraphQL introspection, for example:

```graphql
{ __schema { queryType { fields { name description } } } }
```

That way the connector keeps working when modules are added or the PBX is updated, with no rewrite.

### 5. Confirmation before every change

In FreePBX many changes **don't take effect until the configuration is applied** (*Apply Config*). That allows a safe three-step flow:

1. Claude explains exactly what it is going to change.
2. The person confirms; only then is `pbx_write` called.
3. At the end, Claude asks whether to apply the configuration and only then calls `pbx_apply_config`.

Extra rules: never delete anything without explicit confirmation, and never show extension or trunk passwords unless the person asks for them.

### 6. A guide for what the API doesn't cover

When something isn't in the API (for example certain kinds of trunks, queues or outbound routes), the server doesn't invent a mutation. It returns a **step-by-step guide** with the exact values to copy into the web interface. A request template standardizes what information is asked for each kind of project.

### 7. No access to the PBX's operating system

Design decision: the connector **doesn't use SSH** or run commands on the PBX. It only talks to the API, with the application's permissions. If something needs the console, it is handed to the person as an instruction.

### 8. A valid HTTPS certificate

If the PBX uses a certificate Python doesn't recognize, the right fix is to install the certificate chain (or add your CA to the connector), **not to disable TLS verification**. Disabling it is fine for a quick test, but it lets anyone sit in the middle of the connection: fix it before real use.

### 9. Network and deployment

- Deploy the connector with Docker on a platform with HTTPS.
- On the PBX firewall, allow the API port **only from the connector's IP**.
- Keep the `Client ID`, `Client Secret` and the MCP server key as environment variables.

## Common errors

| Symptom | Likely cause | Fix |
|---|---|---|
| `invalid_client` when requesting the token | Credentials copied wrongly or regenerated | Regenerate the credentials and update the environment variables |
| The token works but the query fails on permissions | The scope doesn't include that module | Check the application's scopes in the *Scope Visualizer* |
| The mutation answers fine but the PBX doesn't change | Configuration wasn't applied | Call `pbx_apply_config` after confirming with the person |
| An operation you expected doesn't appear | The module has no GraphQL support | Hand over the manual guide instead of forcing it |

## References

- [FreePBX: GraphQL support in version 15](https://www.freepbx.org/graphql-support-in-freepbx-15/)
- [FreePBX: API authentication (OAuth 2.0)](https://sangomakb.atlassian.net/wiki/spaces/FP/pages/10519110)
- [FreePBX: GraphQL provisioning tutorial](https://sangomakb.atlassian.net/wiki/spaces/FCD/pages/10354832/FreePBX+GraphQL+Provisioning+Tutorial)
