/**
 * generate-mcp-tools-doc.mjs
 *
 * Source-derived generator/validator for docs/mcp/tools.md.
 *
 * Reads the registered tool registry in apps/mcp-core/src/index.ts (the only
 * authoritative source for the MCP tool surface), then either:
 *   - writes a fresh docs/mcp/tools.md (no --check flag), or
 *   - diffs the existing docs/mcp/tools.md against the registry (--check).
 *
 * The generator is the source of truth: the doc is a build artifact. If the
 * registry changes, regenerate via `node scripts/generate-mcp-tools-doc.mjs`.
 *
 * Tool grouping:
 *   - Memory tools           (memory_*)
 *   - Intelligence tools     (intelligence_*)
 *   - Behavior tools         (behavior_*)
 *   - API key tools          (create_api_key, list_api_keys, ...)
 *   - Platform tools         (everything else: search_lanonasis_docs,
 *                             get_health_status, get_auth_status,
 *                             get_organization_info, create_project,
 *                             list_projects, get_config, set_config)
 *
 * Usage:
 *   node scripts/generate-mcp-tools-doc.mjs          # write
 *   node scripts/generate-mcp-tools-doc.mjs --check  # verify parity
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..');
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');
// Resolve the registry the same way scripts/validate-mcp-tools.mjs does, so the
// validator and the generator can never disagree about which source is live:
// MCP_REGISTRY_PATH, then the monorepo layout, then a sibling mcp-core checkout.
const DEFAULT_MCP_SRC = join(MONOREPO_ROOT, 'apps/mcp-core/src/index.ts');
const MCP_SRC =
  process.env.MCP_REGISTRY_PATH ||
  [
    DEFAULT_MCP_SRC,
    join(REPO_ROOT, 'apps/mcp-core/src/index.ts'),
    join(REPO_ROOT, '..', 'mcp-core/src/index.ts'),
  ].find(existsSync) ||
  DEFAULT_MCP_SRC;
const SNAPSHOT = join(REPO_ROOT, 'docs/.validator-allowlists/mcp-tools-registry.json');
const TOOLS_DOC = join(__dirname, '..', 'docs/mcp/tools.md');
const CHECK_MODE = process.argv.includes('--check');

/**
 * Parse the MCP tool registry from mcp-core/src/index.ts.
 *
 * The registry is an array of objects each shaped like:
 *   {
 *     name: '<tool_name>',
 *     description: '<human-readable>',
 *     annotations: toolAnnotations.<tool_name> | { title, readOnlyHint, ... },
 *     inputSchema: { type: 'object', properties: {...}, required: [...] },
 *     handler: async (...) => {...}
 *   }
 *
 * Source-of-truth grep patterns:
 *   - name: '...' inside the `tools` array (we filter by indentation: 6 spaces)
 *   - description: '...' on the line directly after
 */
/**
 * Extract the body of the `tools` registry array between its opening `[` and
 * the matching `];` token at the same indentation as the opening `const tools`.
 *
 * We track string-literal and template-literal boundaries so `];` inside a
 * string body (e.g. `description: 'something'];`) does not terminate the
 * match. We also skip bracket pairs inside comments and strings.
 *
 * Returns the substring strictly between the opening `[` and the line
 * containing the matching `];` (so the body keeps its interior indentation),
 * or `null` if no matching close is found.
 */
function extractRegistryBody(source, openMatch, openIndent) {
  // Derive the assignment-array `[` directly from the opening regex match
  // rather than re-scanning with `source.indexOf('[', openMatch.index)`.
  //
  // For an untyped declaration (`const tools = [`) the next `[` after the
  // match start is the assignment bracket, so both approaches agree.
  //
  // For a typed declaration (`const tools: McpTool[] = [`) the regex still
  // matches the whole prefix, but the FIRST `[` ahead of `openMatch.index`
  // sits inside the type annotation (`McpTool[]`), not on the assigned array.
  // Using `openMatch[0].lastIndexOf('[')` locates the assignment bracket
  // unambiguously regardless of how many `[` appear in the type clause.
  const bracketStart = openMatch.index + openMatch[0].lastIndexOf('[');
  if (bracketStart < 0 || bracketStart >= source.length || source[bracketStart] !== '[') {
    return null;
  }

  let depth = 1;
  let i = bracketStart + 1;
  const len = source.length;
  let lineStart = i;
  let closeLineStart = -1;

  while (i < len && depth > 0) {
    const ch = source[i];
    if (ch === '\n') {
      lineStart = i + 1;
      i++;
      continue;
    }
    // Skip line comments.
    if (ch === '/' && source[i + 1] === '/') {
      const nl = source.indexOf('\n', i);
      i = nl === -1 ? len : nl;
      continue;
    }
    // Skip block comments.
    if (ch === '/' && source[i + 1] === '*') {
      const end = source.indexOf('*/', i + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }
    // Skip single-quoted strings (with `\'` and `\\` escapes).
    if (ch === "'") {
      i++;
      while (i < len && source[i] !== "'") {
        if (source[i] === '\\') i += 2;
        else if (source[i] === '\n') { lineStart = i + 1; i++; }
        else i++;
      }
      i++;
      continue;
    }
    // Skip double-quoted strings.
    if (ch === '"') {
      i++;
      while (i < len && source[i] !== '"') {
        if (source[i] === '\\') i += 2;
        else if (source[i] === '\n') { lineStart = i + 1; i++; }
        else i++;
      }
      i++;
      continue;
    }
    // Skip template literals.
    if (ch === '`') {
      i++;
      while (i < len && source[i] !== '`') {
        if (source[i] === '\\') i += 2;
        else if (source[i] === '\n') { lineStart = i + 1; i++; }
        else i++;
      }
      i++;
      continue;
    }
    if (ch === '[') {
      depth++;
      i++;
      continue;
    }
    if (ch === ']') {
      depth--;
      if (depth === 0) {
        // Only accept the registry close when `]` sits at the exact
        // indentation of the opening `const tools` line and is followed by
        // `;`. Nested array closes at different indents (e.g. inside a
        // handler body) are ignored.
        const prefix = source.slice(lineStart, i);
        if (prefix === openIndent && source[i + 1] === ';') {
          closeLineStart = lineStart;
          break;
        }
      }
      i++;
      continue;
    }
    i++;
  }

  if (depth !== 0 || closeLineStart === -1) return null;
  return source.slice(bracketStart + 1, closeLineStart);
}

function extractToolRegistry(source) {
  const tools = [];
  // Locate the registry by balanced extraction: find the opening
  // `const tools = [` (or `const tools: T[] = [`) at any indent, capture that
  // indent, then scan forward until we find a `];` at the SAME indent. This
  // tolerates nested `];` sequences in handler bodies (e.g. an inline array
  // literal) and any reasonable indentation of the close marker.
  const openMatch = source.match(/^([ \t]*)const\s+tools(?:\s*:\s*[A-Za-z_][\w<>,\s\[\]]*)?\s*=\s*\[/m);
  if (!openMatch) {
    throw new Error('Could not locate MCP tool registry array in ' + MCP_SRC);
  }
  const openIndent = openMatch[1];
  const body = extractRegistryBody(source, openMatch, openIndent);
  if (body === null) {
    throw new Error('Could not locate MCP tool registry array in ' + MCP_SRC);
  }

  // Walk the body. Each tool object starts with `{` at column 4 and ends at the
  // matching `}`. We split on `}\n    ]` to capture the closing of each entry.
  // Simpler: tokenize by `    {` at column 4 and find the next `    }` at column 4.
  // Each tool entry is delimited by a `{` and a matching `}` at the same indent
  // level (6 spaces). The closing `}` may be followed by a comma.
  const entryRegex = /^      \{([\s\S]*?)^      \}(?:,|$)/gm;
  let match;
  while ((match = entryRegex.exec(body)) !== null) {
    const entry = match[1];
    const nameMatch = entry.match(/^\s*name:\s*'([a-z_]+)'/m);
    const descMatch = entry.match(/^\s*description:\s*'((?:[^'\\]|\\.)*)'/m);
    if (!nameMatch) continue;
    tools.push({
      name: nameMatch[1],
      description: descMatch ? descMatch[1].replace(/\\'/g, "'") : '',
      annotations: extractAnnotations(entry),
      inputProperties: extractInputProperties(entry),
    });
  }
  return tools;
}

function extractAnnotations(entry) {
  const m = entry.match(/annotations:\s*toolAnnotations\.([a-z_]+)/);
  if (!m) return null;
  return m[1];
}

function extractInputProperties(entry) {
  // Find inputSchema.properties and its top-level required list.
  const schemaMatch = entry.match(/inputSchema:\s*\{([\s\S]*?)\n\s{8}\}/);
  if (!schemaMatch) return [];
  const propsBlock = schemaMatch[1];
  const propsMatch = propsBlock.match(/properties:\s*\{([\s\S]*?)\n\s{10}\}/);
  if (!propsMatch) return [];
  const inner = propsMatch[1];
  const requiredMatch = propsBlock.match(/^\s{10}required:\s*\[([^\]]*)\]/m);
  const required = new Set(
    [...(requiredMatch?.[1] || '').matchAll(/'([^']+)'/g)].map((match) => match[1]),
  );
  const result = [];
  const fieldRegex = /^\s{12}([a-zA-Z0-9_]+):\s*\{/gm;
  let match;

  while ((match = fieldRegex.exec(inner)) !== null) {
    const objectStart = inner.indexOf('{', match.index + match[0].indexOf(':'));
    let depth = 0;
    let quote = null;
    let objectEnd = -1;

    for (let i = objectStart; i < inner.length; i++) {
      const character = inner[i];
      if (quote) {
        if (character === '\\') i++;
        else if (character === quote) quote = null;
        continue;
      }
      if (character === "'" || character === '"' || character === '`') {
        quote = character;
      } else if (character === '{') {
        depth++;
      } else if (character === '}' && --depth === 0) {
        objectEnd = i;
        break;
      }
    }

    if (objectEnd === -1) continue;
    const fieldObject = inner.slice(objectStart, objectEnd + 1);
    const typeMatch = fieldObject.match(/\btype:\s*'([^']+)'/);
    if (!typeMatch) continue;
    const descriptionMatch = fieldObject.match(/\bdescription:\s*'((?:[^'\\]|\\.)*)'/);
    const enumMatch = typeMatch[1] === 'string' ? fieldObject.match(/\benum:\s*\[([^\]]*)\]/) : null;
    const enumValues = [...(enumMatch?.[1] || '').matchAll(/'([^']+)'/g)].map((value) => value[1]);
    result.push({
      name: match[1],
      type: typeMatch[1],
      required: required.has(match[1]),
      enumValues,
      description: descriptionMatch ? descriptionMatch[1].replace(/\\'/g, "'") : '',
    });
  }
  return result;
}

function extractDocToolNames(docPath) {
  const content = readFileSync(docPath, 'utf8');
  const names = [];
  for (const match of content.matchAll(/^###\s+([a-z][a-z0-9_]*)\s*$/gm)) {
    names.push(match[1]);
  }
  return names.sort();
}

const GROUP_ORDER = [
  {
    label: 'Memory Tools',
    predicate: (t) => /^memory_/.test(t.name) || MEMORY_VERBS.has(t.name),
  },
  {
    label: 'Intelligence Tools',
    predicate: (t) => /^intelligence_/.test(t.name),
  },
  {
    label: 'Behavior Tools',
    predicate: (t) => /^behavior_/.test(t.name),
  },
  {
    label: 'API Key Tools',
    predicate: (t) => /api_key/.test(t.name),
  },
  {
    label: 'Platform Tools',
    predicate: (t) => true, // catch-all
  },
];

const MEMORY_VERBS = new Set([
  'create_memory',
  'get_memory',
  'update_memory',
  'delete_memory',
  'list_memories',
  'search_memories',
  'create_memory_chunked',
]);

function groupTools(tools) {
  const groups = GROUP_ORDER.map((g) => ({ ...g, items: [] }));
  for (const t of tools) {
    const target = groups.find((g) => g.predicate(t));
    if (target) target.items.push(t);
  }
  // Drop empty groups except the catch-all "Platform Tools"
  return groups.filter((g) => g.items.length > 0 || g.label === 'Platform Tools');
}

// Behaviour the registry schema cannot express. Rendered after the parameter
// table so it survives regeneration. Keep each note in step with the handler in
// mcp-core/src/tools/memory-tool.ts.
const TOOL_NOTES = {
  update_memory: `**If the history purge fails**: \`forget_history\` runs after the update is saved. If the saved
versions cannot be deleted, the call returns an error containing \`history_purge_failed\`. Any other
changes in the same call are already saved and are not rolled back.

To finish the purge, retry with \`forget_history\` alone. Do not resend the other fields:

\`\`\`json
{ "id": "<memory-id>", "forget_history": true }
\`\`\`

Until a retry succeeds, older saved versions may still hold the previous text. Recognised credential
formats are stored there as \`[REDACTED]\`. Other secrets, such as a plain password or a bearer token
in an unrecognised format, are kept as written. See
[Saved versions](../api/endpoints/memory.md#saved-versions).

With \`mode\` set to \`append\`, \`content\` is required and must not be blank.`,
};

// Registry descriptions are mixed: some end in a period, some do not.
function withTerminalPunctuation(text) {
  const trimmed = String(text).trimEnd();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function escapePipe(s) {
  return String(s).replace(/\|/g, '\\|');
}

function renderDoc(tools) {
  const groups = groupTools(tools);
  const stamp = new Date().toISOString().slice(0, 10);
  let out = '';
  out += '---\n';
  out += 'title: MCP Tools Reference\n';
  out += 'sidebar_label: Tools Reference\n';
  out += 'description: Complete reference for all MCP tools registered in the LanOnasis MCP server, with descriptions and parameter shapes extracted from the source registry.\n';
  out += '---\n\n';
  out += '<!-- DO NOT EDIT BY HAND. Generated from apps/mcp-core/src/index.ts by\n';
  out += '     scripts/generate-mcp-tools-doc.mjs. Run `node scripts/generate-mcp-tools-doc.mjs`\n';
  out += '     to regenerate. CI fails the build if the doc and the registry disagree\n';
  out += '     (`bun run validate:mcp-tools`). -->\n\n';
  // Frontmatter `title:` renders as the page h1, so the body heading is h2
  // (WCAG 1.3.1 — one h1 per page).
  out += '## MCP Tools Reference\n\n';
  out += `Complete reference for all ${tools.length} MCP tools registered in the\n`;
  out += 'LanOnasis MCP server. Tool names, descriptions, required fields, and parameter shapes are\n';
  out += 'extracted directly from the source registry at build time.\n\n';
  out += '## Discovery\n\n';
  out += '- **HTTP transport**: `GET https://mcp.lanonasis.com/api/v1/tools` (auth required)\n';
  out += '- **JSON-RPC over HTTP**: `POST https://mcp.lanonasis.com/` with method `tools/list`\n';
  out += '- **SSE**: `GET https://mcp.lanonasis.com/sse` (then send `tools/list` over the open stream)\n\n';

  for (const group of groups) {
    out += `## ${group.label}\n\n`;
    for (const t of group.items) {
      out += `### ${t.name}\n\n`;
      if (t.description) out += `${withTerminalPunctuation(t.description)}\n\n`;
      if (t.annotations) {
        out += `**Annotations**: \`toolAnnotations.${t.annotations}\` (read/write/destructive hints from the source registry).\n\n`;
      }
      if (t.inputProperties.length > 0) {
        out += '**Parameters**:\n\n';
        out += '| Name | Type | Required | Allowed values | Description |\n';
        out += '|------|------|----------|----------------|-------------|\n';
        for (const p of t.inputProperties) {
          const allowedValues = p.enumValues.length ? p.enumValues.map((value) => `\`${value}\``).join(', ') : '—';
          out += `| \`${p.name}\` | ${p.type} | ${p.required ? 'Yes' : 'No'} | ${escapePipe(allowedValues)} | ${escapePipe(p.description || '—')} |\n`;
        }
        out += '\n';
      } else {
        out += '**Parameters**: none.\n\n';
      }
      if (TOOL_NOTES[t.name]) out += `${TOOL_NOTES[t.name]}\n\n`;
    }
  }

  out += '## Common Error Codes\n\n';
  out += '| Code | Description |\n';
  out += '|------|-------------|\n';
  out += '| -32600 | Invalid Request |\n';
  out += '| -32601 | Method Not Found |\n';
  out += '| -32602 | Invalid Params |\n';
  out += '| -32603 | Internal Error |\n';
  out += '| -32000 | Server Error |\n';
  out += '| -32001 | Authentication Required |\n';
  out += '| -32002 | Permission Denied |\n';
  out += '| -32003 | Rate Limit Exceeded |\n';
  out += '| -32004 | Resource Not Found |\n';
  out += '| -32005 | Validation Error |\n\n';

  out += '## Best Practices\n\n';
  out += '1. **Always check for errors**: Inspect the response for `error` field\n';
  out += '2. **Use appropriate memory types**: Choose the right type for better organization\n';
  out += '3. **Add tags**: Tags improve searchability and organization\n';
  out += '4. **Set thresholds**: Use appropriate similarity thresholds for search (0.7-0.9 recommended)\n';
  out += '5. **Batch operations**: Use bulk operations when possible\n';
  out += '6. **Handle pagination**: Use `page` and `limit` for large result sets\n';
  out += '7. **Cache tool definitions**: Cache `tools/list` results to reduce API calls\n\n';

  out += '## Related Documentation\n\n';
  out += '- [MCP Overview](./overview.md) - MCP server overview\n';
  out += '- [IDE Integration](./ide-integration.md) - Connect IDEs to MCP\n';
  out += '- [Production Server](./production-server.md) - Production deployment\n';

  out += `\n<!-- Generated ${stamp} from ${tools.length} registered tools. -->\n`;
  return out;
}

export function normalizeDocForParity(value) {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/<!-- Generated \d{4}-\d{2}-\d{2} from \d+ registered tools\. -->\n/, '');
}

function main() {
  if (!existsSync(MCP_SRC)) {
    if (CHECK_MODE && existsSync(SNAPSHOT)) {
      if (!existsSync(TOOLS_DOC)) {
        console.error(`❌ ${TOOLS_DOC} missing — run without --check to generate.`);
        process.exit(1);
      }
      const snapshotTools = [...JSON.parse(readFileSync(SNAPSHOT, 'utf8')).tools].sort();
      const docTools = extractDocToolNames(TOOLS_DOC);
      if (JSON.stringify(snapshotTools) !== JSON.stringify(docTools)) {
        console.error(`❌ MCP tools doc headings are out of sync with snapshot (${snapshotTools.length} tools).`);
        console.error('   Regenerate from a mounted monorepo source or refresh docs/.validator-allowlists/mcp-tools-registry.json.');
        process.exit(1);
      }
      console.warn(`⚠️  MCP registry source not found at ${MCP_SRC}.`);
      console.warn('   Only the tool NAMES were checked, against the committed snapshot. Descriptions and parameters were NOT compared with mcp-core.');
      if (process.env.MCP_REGISTRY_PATH) {
        console.warn('   MCP_REGISTRY_PATH is set and takes precedence over a sibling or monorepo mcp-core checkout. Correct it, or unset it to use that checkout.');
      } else {
        console.warn('   Set MCP_REGISTRY_PATH (or check out mcp-core beside this repo) for a real parity check.');
      }
      console.log(`✅ MCP tools doc headings verified against snapshot (${snapshotTools.length} tools) — source parity NOT checked.`);
      return;
    }
    console.error(`❌ MCP source not found at ${MCP_SRC}`);
    process.exit(1);
  }
  const source = readFileSync(MCP_SRC, 'utf8');
  const tools = extractToolRegistry(source);
  if (tools.length === 0) {
    console.error('❌ Parsed 0 tools from MCP source — check regex');
    process.exit(1);
  }
  tools.sort((a, b) => a.name.localeCompare(b.name));
  const doc = renderDoc(tools);

  if (CHECK_MODE) {
    if (!existsSync(TOOLS_DOC)) {
      console.error(`❌ ${TOOLS_DOC} missing — run without --check to generate.`);
      process.exit(1);
    }
    const existing = readFileSync(TOOLS_DOC, 'utf8');
    // Normalize CRLF checkouts and strip the date-bearing footer before
    // comparing so parity depends on content, not platform or generation day.
    if (normalizeDocForParity(existing) !== normalizeDocForParity(doc)) {
      console.error(`❌ MCP tools doc is out of sync with source registry (${tools.length} tools).`);
      console.error(`   Run: node scripts/generate-mcp-tools-doc.mjs`);
      process.exit(1);
    }
    console.log(`✅ MCP tools doc parity verified (${tools.length} tools).`);
    return;
  }

  writeFileSync(TOOLS_DOC, doc, 'utf8');
  console.log(`✅ Generated ${TOOLS_DOC} (${tools.length} tools).`);
}

// Only run as a CLI script when invoked directly. When the file is imported
// (e.g. by the synthetic regression fixture in scripts/__tests__/), expose the
// pure helpers without triggering a `main()` call that would otherwise fail
// on missing MCP source files.
const isDirectInvocation =
  process.argv[1] && (
    process.argv[1].endsWith('generate-mcp-tools-doc.mjs') ||
    process.argv[1].endsWith('generate-mcp-tools-doc.cjs')
  );

if (isDirectInvocation && !process.env.MCP_TOOLS_DOC_NO_RUN) {
  try {
    main();
  } catch (err) {
    console.error(`❌ ${err.message}`);
    process.exit(1);
  }
}

export {
  extractRegistryBody,
  extractToolRegistry,
  extractAnnotations,
  extractInputProperties,
  groupTools,
  renderDoc,
  MEMORY_VERBS,
  GROUP_ORDER,
};
