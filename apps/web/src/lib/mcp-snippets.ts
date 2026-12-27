import type { ENGLISH } from "@/i18n/english";
export const STDIO_ENTRYPOINT =
  "/absolute/path/to/asobeast/apps/mcp/dist/index.js";

const MCP_REMOTE_PACKAGE = "mcp-remote@0.14.2";
const VSCODE_TOKEN_INPUT = "asobeast-token";
const MCP_REMOTE_PLAIN_HTTP_HOSTS = new Set(["localhost", "127.0.0.1"]);

export const MCP_CLIENTS = [
  "Claude Code",
  "Claude Desktop",
  "Codex",
  "Cursor",
  "VS Code",
  "Gemini CLI",
  "Windsurf",
  "Other",
] as const;

export type McpClient = (typeof MCP_CLIENTS)[number];

export const DEFAULT_MCP_CLIENT: McpClient = "Claude Code";

export function isMcpClient(value: string): value is McpClient {
  return MCP_CLIENTS.some((client) => client === value);
}

export type SnippetLanguage = "bash" | "json" | "toml" | "text";

type IntegrationMessageKey = keyof typeof ENGLISH.workspace.integrations;

export interface ConnectSnippet {
  id: string;
  client: McpClient;
  labelKey: Extract<IntegrationMessageKey, `mcp${string}Label`>;
  locationKey: Extract<IntegrationMessageKey, `mcp${string}Location`>;
  language: SnippetLanguage;
  value: string;
}

export function apiOrigin(origin?: string): string {
  const base =
    origin ?? (typeof window === "undefined" ? "" : window.location.origin);
  return `${base}/api/backend`;
}

export function remoteEndpoint(origin?: string): string {
  return `${apiOrigin(origin)}/mcp`;
}

function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function mcpServersFile(entry: unknown): string {
  return json({ mcpServers: { asobeast: entry } });
}

function tomlString(value: string): string {
  return JSON.stringify(value);
}

function codexTable(lines: string[]): string {
  return ["[mcp_servers.asobeast]", ...lines].join("\n");
}

type UrlKey = "url" | "httpUrl" | "serverUrl";

function headerEntry(urlKey: UrlKey, token: string, endpoint: string) {
  return { [urlKey]: endpoint, headers: { Authorization: `Bearer ${token}` } };
}

function stdioEntry(token: string, api: string) {
  return {
    command: "node",
    args: [STDIO_ENTRYPOINT],
    env: { ASOBEAST_API_URL: api, ASOBEAST_API_TOKEN: token },
  };
}

function typedHttpEntry(authorization: string, endpoint: string) {
  return {
    type: "http",
    url: endpoint,
    headers: { Authorization: authorization },
  };
}

function needsAllowHttp(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname } = new URL(endpoint);
  return protocol === "http:" && !MCP_REMOTE_PLAIN_HTTP_HOSTS.has(hostname);
}

function claudeDesktopEntry(token: string, endpoint: string) {
  return {
    command: "npx",
    args: [
      "-y",
      MCP_REMOTE_PACKAGE,
      endpoint,
      ...(needsAllowHttp(endpoint) ? ["--allow-http"] : []),
      "--header",
      "Authorization:${ASOBEAST_AUTH_HEADER}",
    ],
    env: { ASOBEAST_AUTH_HEADER: `Bearer ${token}` },
  };
}

export function hostedSnippets(
  token: string,
  origin?: string,
): ConnectSnippet[] {
  const endpoint = remoteEndpoint(origin);
  return [
    {
      id: "claude-code-command",
      client: "Claude Code",
      labelKey: "mcpClaudeCodeCommandLabel",
      locationKey: "mcpTerminalLocation",
      language: "bash",
      value: `claude mcp add --transport http asobeast ${endpoint} --header "Authorization: Bearer ${token}"`,
    },
    {
      id: "claude-code-add-json",
      client: "Claude Code",
      labelKey: "mcpClaudeCodeAddJsonLabel",
      locationKey: "mcpClaudeCodeAddJsonLocation",
      language: "bash",
      value: `claude mcp add-json asobeast '${JSON.stringify(typedHttpEntry(`Bearer ${token}`, endpoint))}'`,
    },
    {
      id: "claude-code-project",
      client: "Claude Code",
      labelKey: "mcpClaudeCodeProjectLabel",
      locationKey: "mcpClaudeCodeProjectLocation",
      language: "json",
      value: mcpServersFile(
        typedHttpEntry("Bearer ${ASOBEAST_API_TOKEN}", endpoint),
      ),
    },
    {
      id: "claude-desktop",
      client: "Claude Desktop",
      labelKey: "mcpClaudeDesktopLabel",
      locationKey: "mcpClaudeDesktopLocation",
      language: "json",
      value: mcpServersFile(claudeDesktopEntry(token, endpoint)),
    },
    {
      id: "codex-config",
      client: "Codex",
      labelKey: "mcpCodexConfigLabel",
      locationKey: "mcpCodexConfigLocation",
      language: "toml",
      value: codexTable([
        `url = ${tomlString(endpoint)}`,
        `http_headers = { Authorization = ${tomlString(`Bearer ${token}`)} }`,
      ]),
    },
    {
      id: "codex-command",
      client: "Codex",
      labelKey: "mcpCodexCommandLabel",
      locationKey: "mcpCodexCommandLocation",
      language: "bash",
      value: `codex mcp add asobeast --url ${endpoint} --bearer-token-env-var ASOBEAST_API_TOKEN`,
    },
    {
      id: "cursor",
      client: "Cursor",
      labelKey: "mcpCursorLabel",
      locationKey: "mcpCursorLocation",
      language: "json",
      value: mcpServersFile(headerEntry("url", token, endpoint)),
    },
    {
      id: "vscode",
      client: "VS Code",
      labelKey: "mcpVscodeLabel",
      locationKey: "mcpVscodeLocation",
      language: "json",
      value: json({
        inputs: [
          {
            type: "promptString",
            id: VSCODE_TOKEN_INPUT,
            description: "AsoBeast personal API token",
            password: true,
          },
        ],
        servers: {
          asobeast: typedHttpEntry(
            `Bearer \${input:${VSCODE_TOKEN_INPUT}}`,
            endpoint,
          ),
        },
      }),
    },
    {
      id: "gemini-command",
      client: "Gemini CLI",
      labelKey: "mcpGeminiCommandLabel",
      locationKey: "mcpTerminalLocation",
      language: "bash",
      value: `gemini mcp add --transport http --scope user --header "Authorization: Bearer ${token}" asobeast ${endpoint}`,
    },
    {
      id: "gemini-settings",
      client: "Gemini CLI",
      labelKey: "mcpGeminiSettingsLabel",
      locationKey: "mcpGeminiSettingsLocation",
      language: "json",
      value: mcpServersFile(headerEntry("httpUrl", token, endpoint)),
    },
    {
      id: "windsurf",
      client: "Windsurf",
      labelKey: "mcpWindsurfLabel",
      locationKey: "mcpWindsurfLocation",
      language: "json",
      value: mcpServersFile(headerEntry("serverUrl", token, endpoint)),
    },
    {
      id: "other",
      client: "Other",
      labelKey: "mcpOtherLabel",
      locationKey: "mcpOtherLocation",
      language: "text",
      value: [
        `Endpoint   ${endpoint}`,
        "Transport  Streamable HTTP",
        `Header     Authorization: Bearer ${token}`,
      ].join("\n"),
    },
  ];
}

export function localSnippets(
  token: string,
  origin?: string,
): ConnectSnippet[] {
  const api = apiOrigin(origin);
  return [
    {
      id: "claude-code-stdio",
      client: "Claude Code",
      labelKey: "mcpClaudeCodeStdioLabel",
      locationKey: "mcpClaudeCodeStdioLocation",
      language: "bash",
      value: `claude mcp add asobeast --env ASOBEAST_API_URL=${api} --env ASOBEAST_API_TOKEN=${token} -- node "${STDIO_ENTRYPOINT}"`,
    },
    {
      id: "claude-desktop-stdio",
      client: "Claude Desktop",
      labelKey: "mcpClaudeDesktopStdioLabel",
      locationKey: "mcpClaudeDesktopStdioLocation",
      language: "json",
      value: mcpServersFile(stdioEntry(token, api)),
    },
    {
      id: "codex-stdio",
      client: "Codex",
      labelKey: "mcpCodexStdioLabel",
      locationKey: "mcpCodexStdioLocation",
      language: "toml",
      value: codexTable([
        `command = "node"`,
        `args = [${tomlString(STDIO_ENTRYPOINT)}]`,
        `env = { ASOBEAST_API_URL = ${tomlString(api)}, ASOBEAST_API_TOKEN = ${tomlString(token)} }`,
      ]),
    },
    {
      id: "cursor-stdio",
      client: "Cursor",
      labelKey: "mcpCursorStdioLabel",
      locationKey: "mcpCursorStdioLocation",
      language: "json",
      value: mcpServersFile(stdioEntry(token, api)),
    },
  ];
}

export function snippetById(
  snippets: ConnectSnippet[],
  id: string,
): ConnectSnippet {
  const snippet = snippets.find((candidate) => candidate.id === id);
  if (!snippet) throw new Error(`no connect snippet named ${id}`);
  return snippet;
}

export function snippetsFor(
  snippets: ConnectSnippet[],
  client: McpClient,
): ConnectSnippet[] {
  return snippets.filter((snippet) => snippet.client === client);
}
