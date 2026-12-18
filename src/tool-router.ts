import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult, ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

import { FIELD_DOCS } from "./field-docs.js";
import { isSingleOperation, type OperationSpec, type ToolGroupSpec } from "./tool-groups.js";

type Shape = Record<string, z.ZodType>;
// The SDK passes a request-context object as the second argument; handlers only forward it.
type Handler = (args: Record<string, unknown>, extra: unknown) => CallToolResult | Promise<CallToolResult>;

export interface InternalTool {
  name: string;
  config: { description?: string; inputSchema?: Shape; annotations?: ToolAnnotations };
  handler: Handler;
}

/** Stand-in for McpServer that captures internal handlers instead of publishing them. */
export class ToolCollector {
  readonly tools = new Map<string, InternalTool>();

  registerTool(name: string, config: InternalTool["config"], handler: Handler): void {
    if (this.tools.has(name)) throw new Error(`Internal tool '${name}' registered twice.`);
    this.tools.set(name, { name, config, handler });
  }

  asServer(): McpServer {
    return this as unknown as McpServer;
  }

  get(name: string): InternalTool {
    const tool = this.tools.get(name);
    if (tool === undefined) throw new Error(`Unknown internal tool '${name}'.`);
    return tool;
  }
}

interface Unwrapped {
  inner: z.ZodType;
  optional: boolean;
  defaultValue?: unknown;
}

function unwrap(schema: z.ZodType): Unwrapped {
  let current: z.ZodType = schema;
  let optional = false;
  let defaultValue: unknown;
  for (;;) {
    if (current instanceof z.ZodDefault) {
      optional = true;
      defaultValue = (current.def as { defaultValue: unknown }).defaultValue;
      current = current.unwrap() as z.ZodType;
      continue;
    }
    if (current instanceof z.ZodOptional) {
      optional = true;
      current = current.unwrap() as z.ZodType;
      continue;
    }
    return { inner: current, optional, ...(defaultValue === undefined ? {} : { defaultValue }) };
  }
}

function schemaKey(schema: z.ZodType): string {
  return JSON.stringify(z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }));
}

function shapeOf(tool: InternalTool): Shape {
  return tool.config.inputSchema ?? {};
}

/** Fields an operation accepts (never the internal `action` discriminator). */
export function operationFields(operation: OperationSpec, tool: InternalTool): string[] {
  const all = Object.keys(shapeOf(tool)).filter((key) => key !== "action");
  if (operation.fields === undefined) return all;
  const unknown = operation.fields.filter((field) => !all.includes(field));
  if (unknown.length > 0) throw new Error(`${operation.action} restricts to unknown fields: ${unknown.join(", ")}.`);
  return operation.fields;
}

export function operationRequired(operation: OperationSpec, tool: InternalTool): string[] {
  const shape = shapeOf(tool);
  const fields = operationFields(operation, tool);
  const base = fields.filter((field) => {
    const schema = shape[field];
    return schema !== undefined && !unwrap(schema).optional;
  });
  return [...new Set([...base, ...(operation.requires ?? [])])];
}

function formatList(values: string[]): string {
  return values.join(", ");
}

function describeField(field: string, users: string[], required: string[], allActions: string[], defaults: unknown[]): string {
  const doc = FIELD_DOCS[field] ?? `The ${field} value for the selected action.`;
  const parts = [doc];
  const distinctDefaults = [...new Set(defaults.map((value) => JSON.stringify(value)))];
  if (distinctDefaults.length === 1 && distinctDefaults[0] !== undefined) parts.push(`Default: ${distinctDefaults[0]}.`);
  const everyAction = users.length === allActions.length;
  if (allActions.length > 1) {
    if (everyAction && required.length === allActions.length) parts.push("Required.");
    else {
      if (required.length > 0) parts.push(`Required for: ${formatList(required)}.`);
      const optionalUsers = users.filter((user) => !required.includes(user));
      if (optionalUsers.length > 0) parts.push(everyAction && required.length === 0 ? "Optional." : `Optional for: ${formatList(optionalUsers)}.`);
    }
  }
  return parts.join(" ");
}

function actionDescription(group: ToolGroupSpec): string {
  const lines = group.operations.map((operation) => {
    const marker = operation.kind === "destructive" ? " [destructive]" : operation.kind === "read" ? " [read]" : "";
    return `${operation.action}${marker}: ${operation.summary}`;
  });
  return `Operation to run. ${lines.join(" | ")}`;
}

/** Build the merged input shape for one grouped tool. */
export function buildGroupShape(group: ToolGroupSpec, collector: ToolCollector): Shape {
  const actions = group.operations.map((operation) => operation.action);
  interface FieldVariants { schemas: Map<string, z.ZodType>; users: string[]; required: string[]; defaults: unknown[] }
  const variants = new Map<string, FieldVariants>();

  for (const operation of group.operations) {
    const tool = collector.get(operation.tool);
    const shape = shapeOf(tool);
    if (operation.legacyAction !== undefined) {
      const actionSchema = shape.action;
      if (actionSchema === undefined) throw new Error(`${operation.tool} has no action field for ${group.name}.${operation.action}.`);
      const parsed = actionSchema.safeParse(operation.legacyAction);
      if (!parsed.success) throw new Error(`${operation.tool} does not accept action '${operation.legacyAction}'.`);
    }
    const required = operationRequired(operation, tool);
    for (const field of operationFields(operation, tool)) {
      const schema = shape[field];
      if (schema === undefined) continue;
      const { inner, defaultValue } = unwrap(schema);
      const entry: FieldVariants = variants.get(field) ?? { schemas: new Map<string, z.ZodType>(), users: [], required: [], defaults: [] };
      entry.schemas.set(schemaKey(inner), inner);
      entry.users.push(operation.action);
      if (required.includes(field)) entry.required.push(operation.action);
      if (defaultValue !== undefined) entry.defaults.push(defaultValue);
      variants.set(field, entry);
    }
  }

  const merged: Shape = {};
  if (!isSingleOperation(group)) {
    merged.action = z.enum(actions as [string, ...string[]]).describe(actionDescription(group));
  }
  for (const [field, entry] of variants) {
    const schemas = [...entry.schemas.values()];
    const base = schemas.length === 1 ? schemas[0]! : z.union(schemas as [z.ZodType, z.ZodType, ...z.ZodType[]]);
    const description = describeField(field, entry.users, entry.required, actions, entry.defaults);
    const allRequired = isSingleOperation(group) && entry.required.length === entry.users.length;
    merged[field] = (allRequired ? base : base.optional()).describe(description);
  }
  return merged;
}

export function groupAnnotations(group: ToolGroupSpec): ToolAnnotations {
  const kinds = new Set(group.operations.map((operation) => operation.kind));
  const readOnly = kinds.size === 1 && kinds.has("read");
  return {
    title: group.title,
    readOnlyHint: readOnly,
    destructiveHint: kinds.has("destructive"),
    idempotentHint: readOnly,
    openWorldHint: true
  };
}

function formatZodError(error: z.ZodError): string {
  return z.prettifyError(error).replace(/\n+/g, " ");
}

/** Build the call arguments for one internal handler from grouped-tool input. */
export function routeArguments(
  group: ToolGroupSpec,
  operation: OperationSpec,
  tool: InternalTool,
  input: Record<string, unknown>
): Record<string, unknown> {
  const fields = operationFields(operation, tool);
  const supplied = Object.keys(input).filter((key) => key !== "action" && input[key] !== undefined);
  const rejected = supplied.filter((key) => !fields.includes(key));
  if (rejected.length > 0) {
    throw new Error(`${group.name}.${operation.action} does not accept: ${formatList(rejected)}. Accepted fields: ${formatList(fields) || "none"}.`);
  }
  const missing = (operation.requires ?? []).filter((field) => input[field] === undefined);
  if (missing.length > 0) throw new Error(`${group.name}.${operation.action} requires: ${formatList(missing)}.`);
  const args: Record<string, unknown> = {};
  for (const field of supplied) args[field] = input[field];
  if (operation.legacyAction !== undefined) args.action = operation.legacyAction;
  const parsed = z.object(shapeOf(tool)).safeParse(args);
  if (!parsed.success) throw new Error(`Invalid arguments for ${group.name}.${operation.action}: ${formatZodError(parsed.error)}`);
  return parsed.data as Record<string, unknown>;
}

export function registerGroupedTools(server: McpServer, collector: ToolCollector, groups: ToolGroupSpec[]): void {
  for (const group of groups) {
    const operations = new Map(group.operations.map((operation) => [operation.action, operation]));
    const handler: Handler = async (input, extra) => {
      const operation = isSingleOperation(group)
        ? group.operations[0]!
        : operations.get(String(input.action));
      if (operation === undefined) throw new Error(`${group.name} has no action '${String(input.action)}'.`);
      const tool = collector.get(operation.tool);
      return tool.handler(routeArguments(group, operation, tool, input), extra);
    };
    server.registerTool(
      group.name,
      {
        title: group.title,
        description: group.description,
        inputSchema: buildGroupShape(group, collector),
        annotations: groupAnnotations(group)
      },
      handler as never
    );
  }
}

export function registerLegacyTools(server: McpServer, collector: ToolCollector, names: readonly string[]): void {
  for (const name of names) {
    const tool = collector.get(name);
    server.registerTool(
      name,
      {
        description: `[Legacy, enabled by DISCORD_LEGACY_TOOLS] ${tool.config.description ?? ""}`.trim(),
        inputSchema: shapeOf(tool),
        ...(tool.config.annotations === undefined ? {} : { annotations: tool.config.annotations })
      },
      tool.handler as never
    );
  }
}
