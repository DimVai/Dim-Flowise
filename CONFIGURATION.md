# Configuration

This is the configuration reference for the community fork. Set server variables in the process environment or in `packages/server/.env`. The [server example](packages/server/.env.example) provides a starting point. Restart the relevant process after changing configuration.

Keep actual passwords, tokens, and keys out of Git. The examples below contain placeholders; replace them before starting the application.

## Chatflow node visibility

`SHOW_DEPRECATING_NODES` defaults to `false`. Set it to exactly `true` to show nodes marked `DEPRECATING` in the chatflow Add Nodes menu. Restart the server and refresh the browser after changing it; no UI rebuild is needed.

By default, these choices and categories containing only these choices remain mounted but are hidden with the shared `display-none` CSS class. Existing flows, saved nodes, and node execution are unchanged. Agentflow menus are unchanged. If the UI cannot load the setting, the choices remain hidden.

## Model catalog

Each server or queue-worker process initializes a shared catalog from the bundled `packages/components/models.json`, then loads the saved `model-catalog.json` if valid. The saved file is located in the resolved `DATABASE_PATH` (defaulting to `FLOWISE_DATA_PATH`, then `~/.flowise`); place this directory on persistent storage to retain the catalog across restarts and deployments. An explicit `MODEL_LIST_CONFIG_JSON` local file or HTTP(S) URL takes priority over the saved catalog. If that source cannot be loaded, the saved catalog remains active, or the bundled catalog if no valid saved file exists. The catalog is not fetched from upstream Flowise.

After base initialization, one request to `https://models.dev/api.json` refreshes only `chatOpenAI`, `chatAnthropic`, and `chatGoogleGenerativeAI`. The server waits for both base sources and this refresh (including fallback on failure) before it starts listening. The Models.dev and configured HTTP(S) requests each have a 10-second timeout. `DISABLE_DYNAMIC_MODELS=true` or `TRUE` disables the Models.dev startup request while still loading the base sources. The default is enabled.

Accepted lists completely replace the three dynamic lists in memory. A missing, invalid, or empty filtered provider list retains that provider's existing list; a failed request retains all existing lists. When at least one provider has an accepted list, the merged catalog is written to the saved JSON using a temporary file and rename. A read or write failure does not prevent startup; a write failure leaves the updated catalog in memory. Other integrations, embeddings, legacy LLM lists, regions, and group metadata are preserved. There is no polling or change to saved flows. Restart to reload the saved base or refresh the catalog; no manual refresh UI is provided.

Filtering is sequential: invalid IDs, deprecated entries, date-stamped IDs, narrowly matched image/embedding/video/audio/realtime/computer-use/Daybreak IDs, and models explicitly lacking text output are excluded. Missing modality metadata does not exclude a model. Input image/audio support is allowed. Preview, experimental, Codex, deep-research, and customtools names are allowed if they pass the other filters; catalog inclusion does not guarantee client or provider compatibility.

Models are ordered by release date, newest first, with missing or invalid dates last. Month-only dates use the first day of the month; ties preserve source order. Missing display names use the ID. Valid non-negative numeric prices are converted from per million tokens to per token and rounded to at most eight decimal places before entering the catalog and its saved JSON. Values remain numbers, so JSON may use scientific notation (for example, `5e-8`); very small prices may round to zero. Missing or invalid prices become `0`, matching the existing Flowise cost consumers. Cost estimates retain the existing behavior and may be partial when source pricing is incomplete. A saved model absent from the refreshed list remains unchanged in the flow, but its catalog cost may no longer be available.

For new basic OpenAI, Anthropic, and Google Gemini chat model nodes, the default is the first catalog model whose ID contains `luna`, `haiku`, or `flash`, respectively. Models.dev chat lists are ordered by release date, newest first. If no ID matches, each provider uses its manually configured fallback in `defaultChatModel.ts`. With `DISABLE_DYNAMIC_MODELS=true`, these nodes use their original Flowise defaults. Existing saved model selections are unchanged.

Catalog messages use the existing Flowise server/worker logger and its timestamp/level format, with the `[model-catalog]` prefix. Successful provider counts are combined into one `INFO` line; providers retaining their fallback lists are combined into one `WARN` line. The 10-second timeout limits request waiting; it does not delay the start of the refresh.

## ChatOpenAI

The standard `ChatOpenAI` node sends generation requests to the Responses API. If you configure a custom Base URL, it must support the `/responses` endpoint. The editor hides Stop Sequence, Frequency Penalty, and Presence Penalty because these settings have no effect on Responses requests.

Enable **Reasoning** to send a selected **Reasoning Effort**, **Reasoning Summary**, or both. The settings also work with custom model IDs. Leave **Temperature** or **Top Probability** blank to omit that parameter. A numeric zero is sent as zero.

## OpenRouter

The **OpenRouter** chat node uses the LangChain OpenRouter adapter and sends requests to `/chat/completions`. Enter a model ID from the [OpenRouter catalog](https://openrouter.ai/models). A custom **Base Path** must serve Chat Completions. If an existing flow relied on automatic selection of `/responses`, select a model that supports Chat Completions.

**Max Completion Tokens** sets `max_completion_tokens`. Blank numeric fields are omitted and explicit zeroes are forwarded for model parameters. Use settings supported by the selected model. Refresh the node in an existing flow to see the updated fields, then save.

## Thinking settings

The standard **Google Gemini** node uses LangChain ChatGoogle with the Gemini Developer API. Set **Thinking Level** or **Thinking Budget** according to the selected model. The node forwards each supplied setting as entered, including a zero budget. Leave optional sampling and thinking fields blank to omit them. A custom model name overrides the catalog selection. Existing flows use the same node and credential.

The standard **Anthropic Claude** node offers **Thinking Effort** for every listed model, independently of **Thinking Mode**. Choose **Provider Default** to omit the thinking mode, **Adaptive** to ask Claude to manage thinking, **Enabled with Budget** to set a token budget, or **Disabled** to turn thinking off. Saved adaptive and extended-thinking switches still apply until you choose a mode. Leave effort blank to use the provider's default effort.

The standard OpenAI and Claude nodes forward the sampling values saved in the flow. Choose parameters supported by your model. If an existing flow receives an unsupported-parameter error, clear the affected field, including any previously saved temperature default. Models.dev filters the model list only.

## Authentication

| Variable               | Required | Default | Meaning                                                                                                             |
| ---------------------- | -------- | ------- | ------------------------------------------------------------------------------------------------------------------- |
| `FLOWISE_USERNAME`     | Yes      | None    | Username for the single owner account.                                                                              |
| `FLOWISE_PASSWORD`     | Yes      | None    | Password for that account.                                                                                          |
| `FLOWISE_SECRET`       | Yes      | None    | Token-signing secret and default credential encryption key; at least 32 characters. Use a randomly generated value. |
| `FLOWISE_JWT_DURATION` | No       | `24h`   | Lifetime of newly issued tokens and their cookies. Examples: `30m`, `24h`, `3d`.                                    |
| `SECURE_COOKIES`       | No       | `false` | Set to `true` when the browser accesses the application over HTTPS. Leave unset or `false` for local HTTP.          |

Minimal local configuration:

```dotenv
PORT=3000
FLOWISE_USERNAME=owner
FLOWISE_PASSWORD="replace-with-your-own-password"
FLOWISE_SECRET="replace-with-a-random-secret-of-at-least-32-characters"
FLOWISE_JWT_DURATION=24h
```

For example, generate a secret locally with Node.js:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

The application refuses to start if a required value is missing or blank, the signing secret is shorter than 32 characters, or the configured duration is invalid, non-positive, or shorter than one second. Use `FLOWISE_JWT_DURATION` with ASCII Latin characters. Earlier misspellings are no longer supported; update existing environment settings to this name.

Login creates a signed token in the `flowise_auth` cookie, with `HttpOnly`, `SameSite=Lax`, and the configured lifetime. Logout clears the browser cookie. There is no commercial identity service, account registration, password-reset email, or refresh-token flow. Login is limited to 10 requests per IP in a 15-minute window.

Changing `FLOWISE_SECRET` invalidates previously signed tokens. When it also supplies the credential encryption key, changing it prevents existing credentials from being decrypted unless their previous key is retained in `FLOWISE_SECRETKEY_OVERWRITE`. Changing only the password does not revoke existing tokens. Changing the duration affects newly issued tokens. See [Persistence](#persistence) before rotating secrets.

### Authentication and encryption are separate

`FLOWISE_SECRET` signs login tokens and supplies the stored-credential encryption key by default. A non-empty `FLOWISE_SECRETKEY_OVERWRITE` overrides only the encryption key. `SECRETKEY_PATH` no longer selects the active encryption key; see [Persistence](#persistence).

### API keys and permissions

External management clients authenticate with `Authorization: Bearer <api-key>`. Each request loads the current key and checks the permission required by its endpoint. Invalid or revoked keys return `401`; a valid key without the required permission returns `403`. The authenticated owner keeps full access through the browser's `x-request-from: internal` requests with a valid signed session cookie. That header alone does not grant access, and an owner cookie does not elevate an ordinary API-key request.

Manage permissions in the API Keys dialog. The catalog includes the available community features and excludes workspace administration and removed features. No enterprise users, roles, or RBAC service are involved.

| Operation                                                                                                    | Permission behavior                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create, read, update or delete managed objects                                                               | Requires the corresponding category/action. Create-only keys cannot update existing objects through PUT. Specialized document-store and template actions retain their named permissions.            |
| Shared chatflow/agentflow endpoints                                                                          | Check the actual stored flow type, and check the destination type when it changes. Lists are restricted to the readable types before pagination. Agentflows includes both AGENTFLOW and MULTIAGENT. |
| Chat messages, statistics, leads and feedback listing                                                        | Requires view permission for the associated flow category. Message deletion and bulk upsert-history deletion require delete permission for each affected flow category.                             |
| Document-store upsert/refresh                                                                                | Requires `documentStores:upsert-config`, including before upload parsing.                                                                                                                           |
| External vector upsert                                                                                       | Requires update permission for the flow category, plus the existing check of the key assigned to the flow.                                                                                          |
| OAuth credential authorize/refresh                                                                           | Requires `credentials:update`; refresh is no longer anonymous. The OAuth callback remains a separate public route.                                                                                  |
| API-key administration                                                                                       | Requires `apikeys:view/create/update/delete` as applicable. Delegated keys cannot grant permissions they lack, or update/delete a key with permissions outside their own set.                       |
| Internal prediction/upsert, direct realtime tool execution, settings, NVIDIA NIM and workspace import/export | Requires an owner session. API clients use the external prediction/upsert interfaces.                                                                                                               |
| Component metadata and prompt catalog helpers                                                                | Requires at least one supported API-key permission.                                                                                                                                                 |

Permissions apply across the single workspace within their resource category; they do not create per-object ownership or isolate tool/custom-code execution.

**Existing keys:** There is no automatic grant or database migration. Existing selected permissions now take effect; integrations that depended on the previous bypass may receive `403`. Edit those keys through the owner UI and grant only the necessary permissions. Unknown/removed permissions do not grant access and cannot be assigned when saving a key. An empty permission list is valid and grants no management access. Permission changes and deletion take effect on the next request without a restart. To replace a secret, create a new key, update integrations and any assigned flows, then delete the old key; there is no new in-place rotation endpoint.

**Flow execution is separate:** Prediction and webhook execution retain their flow-specific key/signature checks. A key with no management permissions can still execute a flow it protects, including that flow's tools and side effects. This is separate from permission to edit the flow definition. The legacy `GET /chatflows/apikey/:apikey` listing now validates the key and requires view permissions; linking a key to a flow alone does not grant access to its definition.

Public chatbot endpoints keep their separate access rules. Public feedback/lead submission remains available; their management GET endpoints require authentication and flow-view permission. Public exceptions match methods and complete route patterns. `DENYLIST_URLS` still removes configured exceptions from the public list.

## Proxy trust

| Variable                 | Default                         | Meaning                                                                                                                  |
| ------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `TRUST_PROXY`            | `false` locally; `1` on Railway | Express proxy trust configuration, used when resolving client IPs and forwarded request information.                     |
| `RAILWAY_ENVIRONMENT_ID` | Provided by Railway             | Its presence selects the one-hop default when `TRUST_PROXY` is unset. Do not invent this value in a local configuration. |

Supported overrides are `false`, a non-negative proxy hop count, or trusted Express proxy names, IPs, or subnets. Examples include `loopback`, `linklocal`, `uniquelocal`, and `10.0.0.0/8`.

`TRUST_PROXY=true` is rejected because unrestricted trust lets clients manipulate the forwarded-IP chain used by login rate limiting. Select a hop count or address range that matches the actual deployment. This setting does not automatically enable secure cookies; use `SECURE_COOKIES=true` for HTTPS.

## General server variables

The following reference preserves the general configuration options previously documented in `CONTRIBUTING.md`. A blank default means no value is specified in this table; it does not make the setting required for every deployment. Provider-specific variables apply only when that provider is selected.

| Variable                             | Description                                                                                                                                                                                                                                           | Type                                                  | Default                       |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------- |
| PORT                                 | The HTTP port Flowise runs on                                                                                                                                                                                                                         | Number                                                | 3000                          |
| CORS_ALLOW_CREDENTIALS               | Enables CORS `Access-Control-Allow-Credentials` when `true`                                                                                                                                                                                           | Boolean                                               | false                         |
| CORS_ORIGINS                         | The allowed origins for all cross-origin HTTP calls                                                                                                                                                                                                   | String                                                |                               |
| MCP_CORS_ORIGINS                     | The allowed origins for MCP endpoint cross-origin calls. If unset, only non-browser (no Origin header) requests are allowed. Set to `*` to allow all origins.                                                                                         | String                                                |                               |
| IFRAME_ORIGINS                       | The allowed origins for iframe src embedding                                                                                                                                                                                                          | String                                                |                               |
| FLOWISE_FILE_SIZE_LIMIT              | Upload File Size Limit                                                                                                                                                                                                                                | String                                                | 50mb                          |
| CUSTOM_MCP_TOOLS_MAX_BYTES           | Maximum byte size of the JSON tools payload stored per Custom MCP Server row (after stringify). Rejects oversized payloads returned by remote MCP servers. Set to `0` to disable the check.                                                           | Number                                                | 524288 (512 KB)               |
| CUSTOM_MCP_AUTHORIZE_TIMEOUT_MS      | Maximum time in milliseconds to wait for the MCP server handshake during authorize. Bounds the request so a slow/tarpit upstream cannot tie up the HTTP worker indefinitely. Minimum 1000.                                                            | Number                                                | 15000                         |
| DEBUG                                | Print logs from components                                                                                                                                                                                                                            | Boolean                                               |                               |
| LOG_PATH                             | Local log directory.                                                                                                                                                                                                                                  | String                                                | `<FLOWISE_DATA_PATH>/logs`    |
| LOG_LEVEL                            | Different levels of logs                                                                                                                                                                                                                              | Enum String: `error`, `info`, `verbose`, `debug`      | `info`                        |
| LOG_JSON_SPACES                      | Spaces to beautify JSON logs                                                                                                                                                                                                                          |                                                       | 2                             |
| TOOL_FUNCTION_BUILTIN_DEP            | NodeJS built-in modules to be used for Custom Tool or Function                                                                                                                                                                                        | String                                                |                               |
| TOOL_FUNCTION_EXTERNAL_DEP           | External modules to be used for Custom Tool or Function                                                                                                                                                                                               | String                                                |                               |
| ALLOW_BUILTIN_DEP                    | Allow project dependencies to be used for Custom Tool or Function                                                                                                                                                                                     | Boolean                                               | false                         |
| DATABASE_TYPE                        | Type of database to store the flowise data                                                                                                                                                                                                            | Enum String: `sqlite`, `mysql`, `mariadb`, `postgres` | `sqlite`                      |
| FLOWISE_DATA_PATH                    | Shared data root; explicit individual path values take priority.                                                                                                                                                                                      | String                                                | `~/.flowise`                  |
| DATABASE_PATH                        | SQLite database directory and saved model-catalog directory, including when the main database is external.                                                                                                                                            | String                                                | `FLOWISE_DATA_PATH`           |
| DATABASE_HOST                        | Host URL or IP address (When DATABASE_TYPE is not sqlite)                                                                                                                                                                                             | String                                                |                               |
| DATABASE_PORT                        | Database port (When DATABASE_TYPE is not sqlite)                                                                                                                                                                                                      | String                                                |                               |
| DATABASE_USER                        | Database username (When DATABASE_TYPE is not sqlite)                                                                                                                                                                                                  | String                                                |                               |
| DATABASE_PASSWORD                    | Database password (When DATABASE_TYPE is not sqlite)                                                                                                                                                                                                  | String                                                |                               |
| DATABASE_NAME                        | Database name (When DATABASE_TYPE is not sqlite)                                                                                                                                                                                                      | String                                                |                               |
| DATABASE_SSL_KEY_BASE64              | Base64-encoded CA certificate; takes priority over DATABASE_SSL                                                                                                                                                                                       | String                                                |                               |
| DATABASE_SSL                         | Enable TLS for an external database                                                                                                                                                                                                                   | Boolean                                               | false                         |
| SECRETKEY_PATH                       | Directory exposed by legacy secret-file helpers; not the source of the active credential encryption key.                                                                                                                                              | String                                                | `FLOWISE_DATA_PATH`           |
| FLOWISE_SECRETKEY_OVERWRITE          | Explicit stored-credential encryption key; an unset or empty value uses FLOWISE_SECRET.                                                                                                                                                               | String                                                | `FLOWISE_SECRET`              |
| MODEL_LIST_CONFIG_JSON               | Optional local file path or HTTP(S) URL overriding the saved or bundled model catalog at startup. A failed load retains the saved catalog, then the bundled fallback. HTTP(S) requests have a 10-second timeout. See [Model catalog](#model-catalog). | String                                                |                               |
| DISABLE_DYNAMIC_MODELS               | Disable the Models.dev startup refresh with `true` or `TRUE`; the saved or configured base still loads. See [Model catalog](#model-catalog).                                                                                                          | Boolean string                                        | false                         |
| STORAGE_TYPE                         | Type of storage for uploaded files. default is `local`                                                                                                                                                                                                | Enum String: `s3`, `local`, `gcs` ,`azure`            | `local`                       |
| BLOB_STORAGE_PATH                    | Local file storage directory when STORAGE_TYPE is local.                                                                                                                                                                                              | String                                                | `<FLOWISE_DATA_PATH>/storage` |
| S3_STORAGE_BUCKET_NAME               | Bucket name to hold the uploaded files when `STORAGE_TYPE` is `s3`                                                                                                                                                                                    | String                                                |                               |
| S3_STORAGE_ACCESS_KEY_ID             | AWS Access Key                                                                                                                                                                                                                                        | String                                                |                               |
| S3_STORAGE_SECRET_ACCESS_KEY         | AWS Secret Key                                                                                                                                                                                                                                        | String                                                |                               |
| S3_STORAGE_REGION                    | Region for S3 bucket                                                                                                                                                                                                                                  | String                                                |                               |
| S3_ENDPOINT_URL                      | Custom Endpoint for S3                                                                                                                                                                                                                                | String                                                |                               |
| S3_FORCE_PATH_STYLE                  | Set this to true to force the request to use path-style addressing                                                                                                                                                                                    | Boolean                                               | false                         |
| GOOGLE_CLOUD_STORAGE_PROJ_ID         | The GCP project id for cloud storage & logging when `STORAGE_TYPE` is `gcs`                                                                                                                                                                           | String                                                |                               |
| GOOGLE_CLOUD_STORAGE_CREDENTIAL      | The credential key file path when `STORAGE_TYPE` is `gcs`                                                                                                                                                                                             | String                                                |                               |
| GOOGLE_CLOUD_STORAGE_BUCKET_NAME     | Bucket name to hold the uploaded files when `STORAGE_TYPE` is `gcs`                                                                                                                                                                                   | String                                                |                               |
| GOOGLE_CLOUD_UNIFORM_BUCKET_ACCESS   | Enable uniform bucket level access when `STORAGE_TYPE` is `gcs`                                                                                                                                                                                       | Boolean                                               | true                          |
| AZURE_BLOB_STORAGE_CONNECTION_STRING | Azure Blob Storage connection string when `STORAGE_TYPE` is `azure`. Either this or account name + key is required                                                                                                                                    | String                                                |                               |
| AZURE_BLOB_STORAGE_ACCOUNT_NAME      | Azure storage account name when `STORAGE_TYPE` is `azure`. Required if connection string is not provided                                                                                                                                              | String                                                |                               |
| AZURE_BLOB_STORAGE_ACCOUNT_KEY       | Azure storage account key when `STORAGE_TYPE` is `azure`. Required if connection string is not provided                                                                                                                                               | String                                                |                               |
| AZURE_BLOB_STORAGE_CONTAINER_NAME    | Container name to hold the uploaded files when `STORAGE_TYPE` is `azure`                                                                                                                                                                              | String                                                |                               |
| SHOW_COMMUNITY_NODES                 | Show nodes created by community                                                                                                                                                                                                                       | Boolean                                               |                               |
| DISABLED_NODES                       | Hide nodes from UI (comma separated list of node names)                                                                                                                                                                                               | String                                                |                               |

See [Custom Tool and Custom Function dependencies](packages/components/TOOL_DEPENDENCIES.md) for the package lists and examples for `TOOL_FUNCTION_BUILTIN_DEP`, `TOOL_FUNCTION_EXTERNAL_DEP`, `ALLOW_BUILTIN_DEP`.

Additional database setting: `DATABASE_REJECT_UNAUTHORIZED=true` enables certificate verification when `DATABASE_SSL_KEY_BASE64` is used; the implementation checks explicitly for the string `true`.

`APP_URL` is the application base URL used by server-side features such as scheduled executions, and its origin participates in the login endpoint's CORS allowlist. `CORS_ORIGINS` accepts an explicit comma-separated origin list. When cross-origin cookies are needed, also set `CORS_ALLOW_CREDENTIALS=true`; a wildcard origin does not enable credentialed requests. The login cookie remains `SameSite=Lax`, so using unrelated sites for the UI and API is not the standard supported setup.

Public static files under `/embed/`, including the [bundled chatbot module](README.md#website-chatbot-embed), allow cross-origin reads from any origin without credentials. Chatflow API requests still follow `CORS_ORIGINS` and the applicable chatflow **Allowed Domains** setting.

The [server example](packages/server/.env.example) also lists advanced settings for secret-key storage, queue workers and Redis, metrics, telemetry, MCP restrictions, document loaders, and schedules. These inherited settings are not all required for a normal local installation. The [upstream documentation](https://docs.flowiseai.com/) can supplement shared feature settings, but this fork's authentication and deployment instructions take precedence.

Commercial license keys, organization invitations, SMTP-based account management, and the old JWT/session settings do not configure this fork's authentication.

## Persistence

Set `FLOWISE_DATA_PATH` to the mounted persistent-volume directory (for example, `/data`). If unset or empty, it defaults to `~/.flowise` under the runtime user's home directory. Configuration is resolved once after environment files and CLI overrides have loaded; restart server and worker processes to apply changes. Startup reports `Flowise data directory: <resolved path>` without printing the config object or secrets.

When `FLOWISE_DATA_PATH` is explicitly set to a non-empty value, configuration initialization creates the directory if needed and checks actual access by listing its contents and writing, reading, and deleting a uniquely named temporary file. Startup stops with an error identifying the path and cause if any operation fails. Cleanup is attempted even after a failed write or read. This check applies only to the configured data root, without recursively checking its contents or checking individual path overrides. It is skipped when `FLOWISE_DATA_PATH` is unset or empty.

| Setting or data            | Default location                                               |
| -------------------------- | -------------------------------------------------------------- |
| `DATABASE_PATH`            | Data root; contains `database.sqlite` and `model-catalog.json` |
| `SECRETKEY_PATH`           | Data root; retained for legacy secret-file helpers             |
| `BLOB_STORAGE_PATH`        | `<root>/storage`                                               |
| `LOG_PATH`                 | `<root>/logs`                                                  |
| Temporary uploads          | `<BLOB_STORAGE_PATH>/uploads`                                  |
| Local vector-store default | `<root>/vectorstore`                                           |

Non-empty individual path variables override these defaults. Paths are resolved to absolute paths; relative environment paths are relative to the process working directory. The resolved data root is used directly, without appending another `.flowise` directory. SQLite memory/record-manager defaults use `DATABASE_PATH`; explicit node paths remain subject to the allowed-directory checks. Relative node paths resolve under the data root. Vector-store paths must be within the data root or blob-storage directory, and SQLite paths within the data root or database directory.

For SQLite, `DATABASE_PATH` is a directory, not a database filename. With PostgreSQL/MySQL/MariaDB, the main database persists externally, but the saved model catalog still uses `DATABASE_PATH`. S3/GCS/Azure retain uploaded files in their external storage; the local data-root setting does not relocate those services. Loader scratch files using the operating-system temporary directory are unchanged. Logs and temporary uploads are not required for long-term data recovery.

Preserve the database, permanent uploaded files, any local vector-store data, and the active credential encryption key together. The encryption key is the non-empty `FLOWISE_SECRETKEY_OVERWRITE`, otherwise the required `FLOWISE_SECRET`. Local `encryption.key` files and AWS encryption-key secrets are no longer read as fallback keys. Existing AWS-stored credential references remain a separate supported retrieval path.

**Existing installations:** set `FLOWISE_SECRETKEY_OVERWRITE` to the exact key previously used for stored credentials before adopting the new default. A database backup cannot restore encrypted credentials without that key. Keep the active key stable across deployments and migrations; changing it does not re-encrypt existing credentials automatically.

Existing files are not moved automatically. Copy data to the new paths or retain explicit path overrides. The previous default logs directory was `packages/server/logs`; the previous upload default, when `BLOB_STORAGE_PATH` was absent, was `~/.flowise/uploads`. They now default to `<root>/logs` and `<root>/storage/uploads` respectively.

The community migrations normalize existing workspace-scoped records to workspace `"0"` and remove foreign keys to the removed workspace model. Back up an existing installation before using its database with this fork. This is a conversion to a single workspace, not preservation of tenant separation.

Configure the deployment to mount persistent storage at the selected data root and pass the required variables to both server and worker processes. Backup procedures and the final production database choice remain installation-specific. The owner confirmed successful deployment and serverless sleep/wake with Railway's default build and start commands. That observation does not establish persistence or backup behavior.

## Development UI

Configure the UI through `packages/ui/.env`, starting from the [UI example](packages/ui/.env.example).

| Variable            | Default behavior         | Meaning                        |
| ------------------- | ------------------------ | ------------------------------ |
| `VITE_PORT`         | `8080`                   | Development UI port.           |
| `VITE_API_BASE_URL` | Same-origin API requests | Optional API origin override.  |
| `VITE_UI_BASE_URL`  | Application default      | Optional UI base URL override. |

In development, Vite reads the server host/port from `packages/server/.env` and proxies `/api` requests to that server. The standard setup lets browser authentication use the same UI origin. Never place `FLOWISE_PASSWORD` or `FLOWISE_SECRET` in a `VITE_*` variable: those variables are exposed to browser code.
