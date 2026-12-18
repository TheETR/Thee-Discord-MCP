import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const { LEGACY_TOOL_NAMES, TOOL_GROUPS, groupedInventory } = await import(pathToFileURL(resolve(process.cwd(), "dist", "tool-groups.js")).href);
const expected = groupedInventory();

const inheritedEnvironment = Object.fromEntries(
  Object.entries(process.env).filter((entry) => entry[1] !== undefined)
);

function createTransport(extraEnv = {}) {
  return new StdioClientTransport({
  command: process.execPath,
  args: ["dist/index.js"],
  cwd: process.cwd(),
  env: {
    ...inheritedEnvironment,
    DISCORD_BOT_TOKEN: "smoke-test-token-not-used-for-network",
    DISCORD_ALLOWED_GUILD_IDS: "123456789012345678",
    DISCORD_MODE: "read-only",
    DISCORD_LEGACY_TOOLS: "false",
    ...extraEnv
  },
  stderr: "pipe"
  });
}

const transport = createTransport();
const client = new Client({ name: "thee-discord-mcp-smoke", version: "1.0.0" });

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  const { resources } = await client.listResources();
  if (tools.length !== expected.mcpTools) {
    throw new Error(`Expected ${expected.mcpTools} MCP tools, received ${tools.length}.`);
  }
  const requiredTools = TOOL_GROUPS.map((group) => group.name);
  const availableNames = new Set(tools.map((tool) => tool.name));
  const missing = requiredTools.filter((name) => !availableNames.has(name));
  if (missing.length > 0) {
    throw new Error(`Missing grouped MCP tools: ${missing.join(", ")}`);
  }
  const requiredResources = ["discord://capabilities", "discord://safety", "discord://public-release"];
  const resourceUris = new Set(resources.map((resource) => resource.uri));
  const missingResources = requiredResources.filter((uri) => !resourceUris.has(uri));
  if (missingResources.length > 0) {
    throw new Error(`Missing MCP resources: ${missingResources.join(", ")}`);
  }
  const declaredOperations = tools.reduce((total, tool) => {
    const actionSchema = tool.inputSchema?.properties?.action;
    return total + (Array.isArray(actionSchema?.enum) ? actionSchema.enum.length : 1);
  }, 0);
  if (declaredOperations !== expected.schemaDeclaredOperations) {
    throw new Error(`Expected ${expected.schemaDeclaredOperations} schema-declared operations, received ${declaredOperations}.`);
  }
  for (const tool of tools) {
    if ((tool.description ?? "").length < 200) throw new Error(`${tool.name} needs a fuller description.`);
    if (tool.annotations?.readOnlyHint === undefined || tool.annotations?.destructiveHint === undefined) {
      throw new Error(`${tool.name} is missing readOnlyHint/destructiveHint annotations.`);
    }
    const undocumented = Object.entries(tool.inputSchema?.properties ?? {})
      .filter(([, schema]) => typeof schema?.description !== "string" || schema.description.length === 0)
      .map(([name]) => name);
    if (undocumented.length > 0) throw new Error(`${tool.name} has undocumented parameters: ${undocumented.join(", ")}.`);
  }
  const normalizedTools = tools
    .map((tool) => {
      const actionSchema = tool.inputSchema?.properties?.action;
      const schemaJson = JSON.stringify(tool.inputSchema ?? {});
      return {
        name: tool.name,
        description: tool.description ?? "",
        actions: Array.isArray(actionSchema?.enum) ? actionSchema.enum : [tool.name],
        schemaJsonBytes: Buffer.byteLength(schemaJson),
        schemaSha256: createHash("sha256").update(schemaJson).digest("hex"),
        annotations: tool.annotations ?? {}
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));
  const inventory = {
    generatedFrom: "MCP tools/list",
    mcpTools: tools.length,
    schemaDeclaredOperations: declaredOperations,
    mcpResources: resources.length,
    schemaJsonBytes: normalizedTools.reduce((total, tool) => total + tool.schemaJsonBytes, 0),
    tools: normalizedTools
  };
  const inventoryJson = `${JSON.stringify(inventory, null, 2)}\n`;
  const inventoryPath = resolve(process.cwd(), "docs", "capabilities.json");
  if (process.argv.includes("--write")) {
    await writeFile(inventoryPath, inventoryJson, "utf8");
    console.log(`Wrote ${inventoryPath}`);
  }
  if (process.argv.includes("--check")) {
    const committed = JSON.parse(await readFile(inventoryPath, "utf8"));
    if (JSON.stringify(committed) !== JSON.stringify(inventory)) {
      throw new Error("docs/capabilities.json is stale. Run pnpm inventory:write and commit the result.");
    }
  }
  console.log(`MCP handshake passed; ${tools.length} tools and ${declaredOperations} schema-declared operations discovered.`);
} finally {
  await client.close();
}

const legacyClient = new Client({ name: "thee-discord-mcp-smoke-legacy", version: "1.0.0" });
try {
  await legacyClient.connect(createTransport({ DISCORD_LEGACY_TOOLS: "true" }));
  const { tools } = await legacyClient.listTools();
  const expectedLegacy = expected.mcpTools + LEGACY_TOOL_NAMES.length;
  if (tools.length !== expectedLegacy) throw new Error(`Expected ${expectedLegacy} tools with DISCORD_LEGACY_TOOLS=true, received ${tools.length}.`);
  console.log(`Legacy compatibility passed; ${LEGACY_TOOL_NAMES.length} pre-0.2.0 tools published on request.`);
} finally {
  await legacyClient.close();
}
