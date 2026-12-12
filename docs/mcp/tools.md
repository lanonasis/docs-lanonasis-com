---
title: MCP Tools Reference
sidebar_label: Tools Reference
description: Complete reference for all MCP tools registered in the LanOnasis MCP server, with descriptions and parameter shapes extracted from the source registry.
---

<!-- DO NOT EDIT BY HAND. Generated from apps/mcp-core/src/index.ts by
     scripts/generate-mcp-tools-doc.mjs. Run `node scripts/generate-mcp-tools-doc.mjs`
     to regenerate. CI fails the build if the doc and the registry disagree
     (`bun run validate:mcp-tools`). -->

## MCP Tools Reference

Complete reference for all 40 MCP tools registered in the
LanOnasis MCP server. Tool names, descriptions, required fields, and parameter shapes are
extracted directly from the source registry at build time.

## Discovery

- **HTTP transport**: `GET https://mcp.lanonasis.com/api/v1/tools` (auth required)
- **JSON-RPC over HTTP**: `POST https://mcp.lanonasis.com/` with method `tools/list`
- **SSE**: `GET https://mcp.lanonasis.com/sse` (then send `tools/list` over the open stream)

## Memory Tools

### create_memory

Create a new memory with vector embedding. Required: title, content, and type. type must be one of context, project, knowledge, reference, personal, or workflow.

**Annotations**: `toolAnnotations.create_memory` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `title` | string | Yes | — | Title of the memory (max 500 characters). Should be concise and descriptive. |
| `content` | string | Yes | — | Content of the memory. Supports plain text, markdown, and code. Will be automatically chunked and vectorized. |
| `type` | string | Yes | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | Type of memory: context (conversation), project (project-specific), knowledge (general info), reference (docs), personal (notes), workflow (processes) |
| `tags` | array | No | — | Tags for organizing and searching memories. Use lowercase, hyphenated tags (e.g., "api-design", "security") |
| `metadata` | object | No | — | Additional metadata like project_id, priority, source, custom fields, etc. |
| `topic_id` | string | No | — | Optional topic id for memory grouping. |
| `continuity_key` | string | No | — | Optional stable key used to append related writes into an existing in-progress memory. |
| `idempotency_key` | string | No | — | Optional dedupe key. If repeated, existing memory is returned instead of creating a duplicate. |
| `write_intent` | string | No | `new`, `continue`, `auto` | Write routing strategy: new forces create, continue prefers update by continuity key, auto tries continuity when available. |

### create_memory_chunked

Create chunked memories for very large content while preserving ownership and metadata.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `title` | string | Yes | — | Base title for the chunked memory set |
| `content` | string | Yes | — | Large content payload to split into chunks |
| `type` | string | Yes | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | Memory type |
| `tags` | array | No | — | Optional tags |
| `metadata` | object | No | — | Optional metadata |
| `topic_id` | string | No | — | Optional topic id for grouping |
| `chunk_max_chars` | number | No | — | Maximum characters per chunk (default: 1200) |
| `chunk_overlap_chars` | number | No | — | Chunk overlap size in characters (default: 120) |
| `max_chunks` | number | No | — | Maximum chunks to create (default: 24) |

### delete_memory

Soft-delete a memory by ID. Deleted memories can be restored by an authorized caller.

**Annotations**: `toolAnnotations.delete_memory` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `id` | string | Yes | — | Memory UUID returned by create_memory or list_memories. Use this id field for memory-management tools. |

### get_memory

Get a specific memory by ID. Use the UUID returned by create_memory or list_memories; this parameter is named id (intelligence tools use memory_id).

**Annotations**: `toolAnnotations.get_memory` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `id` | string | Yes | — | Memory UUID returned by create_memory or list_memories. Use this id field for memory-management tools. |

### list_memories

List memories with pagination and filters. Use the returned id values with get_memory or update_memory. Optional type filter: context, project, knowledge, reference, personal, or workflow.

**Annotations**: `toolAnnotations.list_memories` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `limit` | number | No | — | Maximum number of memories to return (default: 20) |
| `offset` | number | No | — | Number of memories to skip for pagination (default: 0) |
| `type` | string | No | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | Filter by memory type (optional): context, project, knowledge, reference, personal, or workflow |
| `tags` | array | No | — | Filter by tags - returns memories with ANY of these tags (optional) |
| `search` | string | No | — | Text search on title and content (case-insensitive pattern match) |
| `include_deleted` | boolean | No | — | Include soft-deleted memories (default: false) |
| `include_preview` | boolean | No | — | Add a content_preview (first 200 characters) to each row. Rows carry no full content; use get_memory for that (default: false) |
| `sortBy` | string | No | — | Field to sort by (default: updated_at, options: created_at, updated_at, title) |
| `sortOrder` | string | No | `asc`, `desc` | Sort direction (default: desc) |

### memory_ask_profile

Ask a natural-language question about a subject and get an AI-synthesised answer derived from their living memory profile.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `subject_id` | string | Yes | — | Subject UUID to query |
| `question` | string | Yes | — | Natural-language question about the subject |

### memory_bulk_delete

Soft-delete multiple active memories in a single idempotent operation.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `ids` | array | Yes | — | Memory IDs to delete |

### memory_get_profile

Retrieve the living memory profile for a subject — includes profile summary, structured fields (preferences, goals, constraints, tendencies, facts), and per-field confidence scores.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `subject_id` | string | Yes | — | Subject UUID whose profile to retrieve |

### memory_get_profile_history

Retrieve the version history of a subject's living memory profile (most recent first).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `subject_id` | string | Yes | — | Subject UUID |
| `limit` | number | No | — | Maximum versions to return (default 20, max 100) |

### memory_stats

Get memory statistics and activity summary.

**Parameters**: none.

### search_memories

Search memories using semantic vector search. Required: query. Optional type filter: context, project, knowledge, reference, personal, or workflow. Use returned memory IDs with get_memory.

**Annotations**: `toolAnnotations.search_memories` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `query` | string | Yes | — | Search query |
| `type` | string | No | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | Filter by memory type (optional): context, project, knowledge, reference, personal, or workflow |
| `threshold` | number | No | — | Similarity threshold 0-1 (default: 0.8, higher = more strict) |
| `limit` | integer | No | — | Maximum number of results (default: 10) |

### update_memory

Update an existing memory. Use the UUID returned by create_memory or list_memories; the identifier parameter is named id.

**Annotations**: `toolAnnotations.update_memory` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `id` | string | Yes | — | Memory UUID returned by create_memory or list_memories. Use this id field for memory-management tools. |
| `title` | string | No | — | New title (optional, max 500 characters) |
| `content` | string | No | — | New content (optional, will regenerate embeddings if changed) |
| `type` | string | No | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | New memory type (optional): context, project, knowledge, reference, personal, or workflow |
| `tags` | array | No | — | New tags array (optional, replaces existing tags) |
| `metadata` | object | No | — | New metadata (optional, merged with existing metadata) |
| `mode` | string | No | `replace`, `append` | replace (default) overwrites content; append adds content under the existing text and leaves the other fields as they are |
| `forget_history` | boolean | No | — | Delete every saved version of this memory after the update, for example after removing a leaked secret. Can be sent alone. Not allowed with mode append. |

**If the history purge fails**: `forget_history` runs after the update is saved. If the saved
versions cannot be deleted, the call returns an error containing `history_purge_failed`. Any other
changes in the same call are already saved and are not rolled back.

To finish the purge, retry with `forget_history` alone. Do not resend the other fields:

```json
{ "id": "<memory-id>", "forget_history": true }
```

Until a retry succeeds, older saved versions may still hold the previous text. Recognised credential
formats are stored there as `[REDACTED]`. Other secrets, such as a plain password or a bearer token
in an unrecognised format, are kept as written. See
[Saved versions](../api/endpoints/memory.md#saved-versions).

With `mode` set to `append`, `content` is required and must not be blank.

## Intelligence Tools

### intelligence_analyze_patterns

Analyze memory usage patterns and produce operational recommendations for the authenticated user. Do not pass user_id.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `time_range_days` | number | No | — | Time range in days (default: 30) |
| `include_insights` | boolean | No | — | Include generated pattern insights (default: true) |
| `response_format` | string | No | `json`, `markdown` | Response format (default: json) |

### intelligence_detect_duplicates

Detect potentially duplicate memories using embeddings/text similarity within the authenticated user scope. Do not pass user_id.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `similarity_threshold` | number | No | — | Similarity threshold (default: 0.85) |
| `limit` | number | No | — | Maximum duplicate groups to return (default: 20) |
| `max_scan` | number | No | — | Maximum memory rows to analyze (default: 300) |

### intelligence_extract_insights

Extract themes, gaps, actions, and summary insights from the authenticated user memory scope. Do not pass user_id.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `memory_ids` | array | No | — | Optional specific memory ids to analyze |
| `topic` | string | No | — | Optional topic filter for memory selection |
| `time_range_days` | number | No | — | Time range to analyze when memory_ids are omitted (default: 30) |
| `insight_types` | array | No | — | Insight categories to include |
| `detail_level` | string | No | `brief`, `detailed`, `comprehensive` | Requested insight detail level |

### intelligence_find_related

Find semantically related memories. Provide at least one of memory_id or query; memory_id is the UUID returned by create_memory or list_memories. Uses the authenticated user scope; do not pass user_id.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `memory_id` | string | No | — | Optional source memory UUID returned by create_memory or list_memories; use memory_id here (core memory tools use id). |
| `query` | string | No | — | Optional free-text query |
| `limit` | number | No | — | Maximum related memories to return (default: 5) |
| `similarity_threshold` | number | No | — | Similarity threshold (default: 0.7) |
| `exclude_ids` | array | No | — | Optional memory ids to exclude |

### intelligence_flush_queue

Force-immediate reasoning for a subject (bypass cron threshold).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `subject_id` | string | Yes | — | Subject UUID to force-reason |

### intelligence_get_job_status

Get the status of an async reasoning job by ID.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `job_id` | string | Yes | — | Reasoning job ID from memory_inference_jobs |

### intelligence_health_check

Run a memory intelligence health check (content quality, tags, embeddings, usage) for the authenticated user. Do not pass user_id; scope is derived from the active API key.

**Parameters**: none.

### intelligence_list_conclusions

List pre-reasoned inferred conclusions for a subject from the async inference queue.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `subject_id` | string | Yes | — | Subject UUID whose conclusions to retrieve |
| `limit` | number | No | — | Maximum conclusions to return (default: 20) |
| `include_superseded` | boolean | No | — | Include superseded conclusions (default: false) |

### intelligence_suggest_tags

Suggest tags using user vocabulary and content heuristics. Provide either memory_id or content; title is optional with content. Uses the authenticated user scope; do not pass user_id.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `memory_id` | string | No | — | Optional source memory UUID returned by create_memory or list_memories; use memory_id here (core memory tools use id). |
| `content` | string | No | — | Optional raw content when memory_id is not provided |
| `title` | string | No | — | Optional title when content is provided directly |
| `existing_tags` | array | No | — | Existing tags to exclude from suggestions |
| `max_suggestions` | number | No | — | Maximum suggestions to return (default: 5) |

## Behavior Tools

### behavior_recall

Recall similar workflow patterns for the current task context.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `context` | object | Yes | — | The task to find matching patterns for |
| `limit` | number | No | — | Maximum patterns to return (default: 5) |
| `similarity_threshold` | number | No | — | Similarity threshold (default: 0.7) |

### behavior_record

Record a successful behavior/workflow pattern for future recall. Required: trigger (at least 10 characters), context, actions, and final_outcome.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `trigger` | string | Yes | — | Task trigger description (min 10 chars) |
| `context` | object | Yes | — | Where the workflow ran |
| `actions` | array | Yes | — | Ordered steps taken, each with the tool used and its outcome |
| `final_outcome` | string | Yes | `success`, `partial`, `failed` | Overall result of the workflow |
| `confidence` | number | No | — | Confidence that this pattern is worth reusing, 0-1 (optional) |

### behavior_suggest

Suggest next actions based on recalled behavior patterns.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `current_state` | object | Yes | — | Progress on the current task |
| `max_suggestions` | number | No | — | Maximum suggestions to return (default: 3) |

## API Key Tools

### create_api_key

Create a new API key.

**Annotations**: `toolAnnotations.create_api_key` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `name` | string | Yes | — | API key name |
| `description` | string | No | — | Detailed description of what this API key is for (optional) |
| `access_level` | string | No | `public`, `authenticated`, `team`, `admin`, `enterprise` | Access level scope (default: authenticated) |
| `key_context` | string | No | `personal`, `team`, `enterprise` | — |
| `scopes` | array | No | — | — |
| `expires_in_days` | number | No | — | Number of days until key expires (default: 365) |
| `project_id` | string | No | — | Restrict API key to specific project (optional) |

### delete_api_key

Delete an API key.

**Annotations**: `toolAnnotations.delete_api_key` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `key_id` | string | Yes | — | API key ID to delete |

### list_api_keys

List API keys.

**Annotations**: `toolAnnotations.list_api_keys` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `active_only` | boolean | No | — | If true, only return active (non-revoked, non-expired) API keys |
| `project_id` | string | No | — | Filter API keys by project ID. Omit to see all keys. |

### revoke_api_key

Revoke (deactivate) an API key without deleting it.

**Annotations**: `toolAnnotations.revoke_api_key` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `key_id` | string | Yes | — | API key ID to revoke |

### rotate_api_key

Rotate an API key.

**Annotations**: `toolAnnotations.rotate_api_key` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `key_id` | string | Yes | — | API key ID to rotate |

## Platform Tools

### create_project

Create a new project.

**Annotations**: `toolAnnotations.create_project` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `name` | string | Yes | — | Project name |
| `description` | string | No | — | Project description (optional) |
| `organization_id` | string | No | — | Organization ID (optional, defaults to current user organization) |

### get_auth_status

Get authentication status.

**Annotations**: `toolAnnotations.get_auth_status` (read/write/destructive hints from the source registry).

**Parameters**: none.

### get_config

Get configuration settings.

**Annotations**: `toolAnnotations.get_config` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `key` | string | No | — | Specific config key to retrieve |

### get_health_status

Get system health status.

**Annotations**: `toolAnnotations.get_health_status` (read/write/destructive hints from the source registry).

**Parameters**: none.

### get_organization_info

Get organization information.

**Annotations**: `toolAnnotations.get_organization_info` (read/write/destructive hints from the source registry).

**Parameters**: none.

### list_deleted_memories

List soft-deleted memories in the authenticated memory boundary.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `limit` | number | No | — | Maximum number of deleted memories to return |
| `offset` | number | No | — | Number of deleted memories to skip |
| `type` | string | No | `context`, `project`, `knowledge`, `reference`, `personal`, `workflow` | Filter by memory type (optional): context, project, knowledge, reference, personal, or workflow |

### list_projects

List projects.

**Annotations**: `toolAnnotations.list_projects` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `organization_id` | string | No | — | Organization ID to filter projects. Defaults to current user's organization. |

### purge_deleted_memories

Admin-only physical purge. Run dry_run first; confirm with the returned token within ten minutes.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `cutoff` | string | Yes | — | Required ISO-8601 cutoff. Only deleted memories older than this may be purged. |
| `batch_size` | number | Yes | — | Required batch size from 1 to 100 |
| `dry_run` | boolean | No | — | Preview candidates before any physical deletion |
| `confirmation_token` | string | No | — | Token returned by the matching dry run, required when dry_run is false |

### restore_memory

Restore a soft-deleted memory within the authenticated memory boundary.

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `id` | string | Yes | — | Soft-deleted memory ID |

### search_lanonasis_docs

Search LanOnasis documentation for Memory as a Service (MaaS) platform.

**Annotations**: `toolAnnotations.search_lanonasis_docs` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `query` | string | Yes | — | Search query for documentation |
| `section` | string | No | `all`, `api`, `guides`, `sdks` | Filter by section: api, guides, sdks, or all |
| `limit` | number | No | — | Maximum number of results to return |

### set_config

Set configuration setting.

**Annotations**: `toolAnnotations.set_config` (read/write/destructive hints from the source registry).

**Parameters**:

| Name | Type | Required | Allowed values | Description |
|------|------|----------|----------------|-------------|
| `key` | string | Yes | — | Configuration key |
| `value` | string | Yes | — | Configuration value |

## Common Error Codes

| Code | Description |
|------|-------------|
| -32600 | Invalid Request |
| -32601 | Method Not Found |
| -32602 | Invalid Params |
| -32603 | Internal Error |
| -32000 | Server Error |
| -32001 | Authentication Required |
| -32002 | Permission Denied |
| -32003 | Rate Limit Exceeded |
| -32004 | Resource Not Found |
| -32005 | Validation Error |

## Best Practices

1. **Always check for errors**: Inspect the response for `error` field
2. **Use appropriate memory types**: Choose the right type for better organization
3. **Add tags**: Tags improve searchability and organization
4. **Set thresholds**: Use appropriate similarity thresholds for search (0.7-0.9 recommended)
5. **Batch operations**: Use bulk operations when possible
6. **Handle pagination**: Use `page` and `limit` for large result sets
7. **Cache tool definitions**: Cache `tools/list` results to reduce API calls

## Related Documentation

- [MCP Overview](./overview.md) - MCP server overview
- [IDE Integration](./ide-integration.md) - Connect IDEs to MCP
- [Production Server](./production-server.md) - Production deployment

<!-- Generated 2026-12-12 from 40 registered tools. -->
