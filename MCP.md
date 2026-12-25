# Model Context Protocol (MCP) Architecture

MCP support is kept strictly separate from `@nexus/ai-gateway` (direct model inference).

## Planned Phase 5 Integration (using `@modelcontextprotocol/sdk`)
### Inbound MCP Server (External AI clients -> Nexus)
Scoped read-only tools:
- `nexus_search_feed`
- `nexus_search_library`
- `nexus_list_collections`
- `nexus_list_spaces`
- `nexus_connector_health`

Write tools (require explicit `capture` / `admin` authorization):
- `nexus_save_url` (delegates directly to `POST /api/v1/items`)
- `nexus_propose_connector` (dry-run validated preview only — never auto-activates)

### Outbound MCP Client (Nexus -> External MCP servers)
- User-configured MCP endpoints with explicit permission manifest, connection testing, timeouts, and audit logging.
- Untrusted MCP tool responses treated identically to external web data.
