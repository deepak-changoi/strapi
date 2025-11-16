# Design Note: Audit Log Plugin Implementation

## Overview

This document outlines the design decisions, architecture, and implementation details of the audit logging system for Strapi.

## Architecture

The audit logging system is implemented as a Strapi plugin with the following components:

### 1. Middleware Layer

- **File**: `server/middlewares/audit-logger.js`
- **Purpose**: Intercepts all HTTP requests to capture CRUD operations
- **Approach**: Koa middleware that runs before and after request handlers

### 2. Content Type

- **File**: `server/content-types/audit-log/schema.json`
- **Purpose**: Defines the database schema for storing audit logs
- **Storage**: SQLite database (configurable)

### 3. REST API

- **Files**: `server/routes/index.js`, `server/controllers/audit-log.js`
- **Purpose**: Provides queryable interface for audit logs
- **Security**: Protected by admin authentication and permissions

## Key Design Decisions

### Decision 1: Middleware vs Lifecycle Hooks

**Choice**: Middleware approach

**Rationale**:

- Strapi v5 lifecycle hooks are content-type specific
- Would require registering hooks for every content type
- Middleware provides a centralized interception point
- Captures operations from both API and admin panel

**Trade-offs**:

- Middleware runs on every request (minimal performance impact)
- Need to parse URLs to determine content types
- More complex logic for route pattern matching

### Decision 2: Before/After State Capture

**Choice**: Capture state before operation, extract from response after

**Implementation**:

- For updates/deletes: Query database for current state before operation
- For creates: Extract new record from response body
- For updates: Also attempt to extract from response, fallback to database query

**Rationale**:

- Ensures accurate change tracking
- Response body not always reliable (especially for Content Manager operations)
- Database queries provide consistent data

### Decision 3: Admin Panel Route Handling

**Challenge**: Admin panel uses different URL patterns than public API

**Solution**:

```
Public API:     /api/articles/:id
Admin Panel:    /content-manager/collection-types/api::article.article/:documentId
Publish Action: /content-manager/collection-types/api::article.article/:documentId/actions/publish
```

**Implementation**:

- Detect route type (API vs Content Manager)
- Parse URL segments differently based on type
- For `/actions/publish`: Count segments to determine if document ID exists
  - 3 segments before "actions" = new record (create)
  - 4 segments before "actions" = existing record (update)

### Decision 4: Permission Model

**Choice**: Single "read" permission for API access

**Rationale**:

- Audit logs are read-only by nature
- No create/update/delete operations needed via API
- Simple permission model reduces configuration complexity
- Admin users can still manage logs via Content Manager if needed

## Implementation Details

### Middleware Flow

```
1. Request arrives
2. Check if audit logging enabled (config)
3. Identify route type (API/Content Manager)
4. Extract HTTP method → Determine action type
5. Parse URL → Extract content type and record ID
6. Check if content type excluded (config)
7. For update/delete: Fetch current state from database
8. Execute actual operation (call next())
9. Check response status (only log successful operations)
10. Extract/fetch after state
11. Calculate changes
12. Create audit log entry
```

### Change Calculation

The `calculateChanges()` function implements different logic per action type:

- **Create**: Store entire new record (sanitized)
- **Delete**: Store entire old record (sanitized)
- **Update**: Compare before/after, store only changed fields

Sanitization removes internal Strapi fields (timestamps, IDs) to focus on actual content changes.

### URL Parsing

The middleware handles multiple URL patterns:

| Route Type               | Example                                          | Content Type Extraction  | Record ID Extraction |
| ------------------------ | ------------------------------------------------ | ------------------------ | -------------------- |
| Public API (create)      | POST /api/articles                               | urlParts[1] → "articles" | From response body   |
| Public API (update)      | PUT /api/articles/123                            | urlParts[1] → "articles" | urlParts[2] → "123"  |
| Admin (create + publish) | POST /content-manager/.../actions/publish        | urlParts[2]              | From response body   |
| Admin (update + publish) | POST /content-manager/.../DOC_ID/actions/publish | urlParts[2]              | urlParts[3]          |
| Admin (delete)           | DELETE /content-manager/.../DOC_ID               | urlParts[2]              | urlParts[3]          |

## Configuration System

The plugin uses Strapi's config system:

```javascript
// Default configuration
{
  enabled: true,
  excludeContentTypes: ['plugin::audit-log.audit-log']
}

// User can override in config/plugins.js
{
  'audit-log': {
    config: {
      enabled: true,
      excludeContentTypes: [
        'plugin::audit-log.audit-log',
        'api::sensitive.sensitive'
      ]
    }
  }
}
```

The validator ensures type safety and prevents misconfigurations.

## API Design

### Endpoint Structure

```
GET /audit-log/audit-logs          # List with filtering/pagination
GET /audit-log/audit-logs/:id      # Single entry
```

### Query Parameter Design

Following Strapi conventions:

- `pagination[page]`, `pagination[pageSize]` for pagination
- `filters[field]` for filtering
- `sort` for ordering

Maximum page size capped at 100 to prevent performance issues.

### Response Format

Consistent with Strapi's entity service responses:

```json
{
  "data": [...],
  "meta": {
    "pagination": {...}
  }
}
```

## Security Considerations

### 1. Authentication

- All endpoints require admin JWT token
- Uses Strapi's built-in `admin::isAuthenticatedAdmin` policy

### 2. Authorization

- Permission-based access via `admin::hasPermissions` policy
- Admin roles can be configured to grant/deny access

### 3. Data Sanitization

- Removes internal Strapi fields before storing
- Prevents sensitive metadata leakage

### 4. Self-Exclusion

- Audit logs exclude themselves by default
- Prevents infinite loops and unnecessary clutter

## Performance Considerations

### Database Queries

- Before-state queries only for updates/deletes
- Batch operations not yet optimized (future enhancement)

### Middleware Overhead

- Minimal: Only processes relevant routes
- Early returns for non-CRUD operations
- Async operations don't block response

### Storage Growth

- No automatic cleanup implemented
- Consider implementing retention policies for production
- Indexes on timestamp and contentTypeName recommended

## Scalability

### Current Limitations

1. No pagination for large change objects
2. JSON field for changes may hit size limits
3. No archival strategy

### Recommended Enhancements

1. Implement log rotation/archival after N days
2. Add database indexes for common query patterns
3. Consider separate storage for large change objects
4. Add bulk operation handling

## Testing Strategy

### Manual Testing Performed

1. Create operations via admin panel
2. Update operations via admin panel
3. Delete operations via admin panel
4. API endpoint with various filters
5. Permission-based access control
6. Configuration validation

### Future Testing Needs

1. Unit tests for middleware logic
2. Integration tests for API endpoints
3. Performance benchmarks under load
4. Edge case handling (concurrent operations, etc.)

## Challenges Faced

### 1. Strapi v5 Plugin Structure

- **Issue**: Initial confusion about plugin registration in v5
- **Solution**: Used `exports` field in package.json correctly

### 2. Content Manager Route Patterns

- **Issue**: Publish actions use different URLs than expected
- **Solution**: Implemented segment counting logic to detect create vs update

### 3. Permission Registration

- **Issue**: `permissions` key not recognized in plugin exports
- **Solution**: Registered permissions in bootstrap phase instead

### 4. Response Body Inconsistencies

- **Issue**: Response body structure varies by operation type
- **Solution**: Multiple fallback strategies for extracting record data

## Future Enhancements

1. **Export Functionality**: Allow exporting audit logs to CSV/JSON
2. **Advanced Filtering**: Date ranges, text search in changes
3. **Real-time Notifications**: WebSocket updates for new logs
4. **Rollback Capability**: Restore previous states from audit logs
5. **Performance Monitoring**: Track audit logging overhead
6. **Bulk Operation Support**: Handle batch operations more efficiently
7. **Custom Webhooks**: Trigger external systems on specific actions

## Conclusion

The audit logging system provides comprehensive tracking of content changes in Strapi with minimal configuration. The middleware approach ensures all operations are captured regardless of entry point (API or admin panel), while the permission system maintains security.

The implementation balances feature completeness with code maintainability, and provides a solid foundation for future enhancements.
