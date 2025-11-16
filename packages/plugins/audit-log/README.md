# Strapi Audit Log Plugin

An automated audit logging system for Strapi that tracks all create, update, and delete operations on content types.

## Features

- Automatic logging of all CRUD operations via Content API and admin panel
- Stores audit logs in a dedicated `audit_logs` collection
- Captures full change history (before/after states)
- Tracks user information for authenticated requests
- REST API endpoint for querying audit logs with filtering and pagination
- Permission-based access control
- Configurable content type exclusions

## Installation

This plugin is already integrated into the Strapi monorepo.

```bash
# Install dependencies
yarn install

# Run setup
yarn setup

# Start development server
cd examples/getstarted
yarn develop
```

## Configuration

Configure the plugin in your app's config file:

**File:** `config/plugins.js`

```javascript
module.exports = {
  'audit-log': {
    enabled: true,
    config: {
      enabled: true,
      excludeContentTypes: ['api::sensitive-data.sensitive-data'],
    },
  },
};
```

### Configuration Options

- `enabled` (boolean): Enable/disable audit logging globally
- `excludeContentTypes` (array): List of content types to exclude from logging
  - Format: `'api::content-type.content-type'` or `'plugin::plugin-name.content-type'`

## Audit Log Schema

Each audit log entry contains:

- `contentTypeName`: The content type that was modified
- `recordId`: The ID of the record that was modified
- `actionType`: The type of action (`create`, `update`, or `delete`)
- `timestamp`: When the action occurred
- `user`: The admin user who performed the action (if authenticated)
- `changes`: Object containing the modifications
  - For `create`: `{ new: {...} }`
  - For `update`: `{ old: {...}, new: {...} }`
  - For `delete`: `{ old: {...} }`

## API Endpoint

### Get All Audit Logs

```
GET /audit-log/audit-logs
```

**Query Parameters:**

- `pagination[page]`: Page number (default: 1)
- `pagination[pageSize]`: Items per page (default: 25, max: 100)
- `sort`: Sort field and order (default: `timestamp:desc`)
  - Format: `fieldName:asc` or `fieldName:desc`
- `filters[contentTypeName]`: Filter by content type
- `filters[actionType]`: Filter by action (`create`, `update`, `delete`)
- `filters[recordId]`: Filter by record ID
- `filters[userId]`: Filter by user ID
- `filters[startDate]`: Filter by start date (ISO 8601)
- `filters[endDate]`: Filter by end date (ISO 8601)

**Example Requests:**

```bash
# Get all audit logs
GET /audit-log/audit-logs

# Get paginated results
GET /audit-log/audit-logs?pagination[page]=1&pagination[pageSize]=10

# Filter by action type
GET /audit-log/audit-logs?filters[actionType]=create

# Filter by content type
GET /audit-log/audit-logs?filters[contentTypeName]=api::article.article

# Combine filters
GET /audit-log/audit-logs?filters[actionType]=update&sort=timestamp:asc
```

### Get Single Audit Log

```
GET /audit-log/audit-logs/:id
```

## Authentication & Permissions

The API endpoints require:

1. Admin authentication (JWT token)
2. `plugin::audit-log.read` permission

### Granting Permissions

1. Go to Settings → Roles (under Administration Panel)
2. Select the role you want to grant access
3. Find "Audit Log" section
4. Check the "Read" permission
5. Save

### API Authentication

Include the JWT token in the Authorization header:

```bash
curl http://localhost:1337/audit-log/audit-logs \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Example Response

```json
{
  "data": [
    {
      "id": 1,
      "documentId": "abc123",
      "contentTypeName": "api::article.article",
      "recordId": "xyz789",
      "actionType": "update",
      "timestamp": "2025-11-16T14:52:09.585Z",
      "changes": {
        "old": {
          "title": "Original Title"
        },
        "new": {
          "title": "Updated Title"
        }
      },
      "user": {
        "id": 1,
        "firstname": "John",
        "lastname": "Doe",
        "username": null
      }
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "pageSize": 25,
      "pageCount": 1,
      "total": 1
    }
  }
}
```

## Development

### Project Structure

```
packages/plugins/audit-log/
├── server/
│   ├── config/
│   │   └── index.js          # Plugin configuration
│   ├── content-types/
│   │   ├── audit-log/
│   │   │   └── schema.json   # Audit log content type schema
│   │   └── index.js
│   ├── controllers/
│   │   ├── audit-log.js      # API controller
│   │   └── index.js
│   ├── middlewares/
│   │   ├── audit-logger.js   # Core middleware logic
│   │   └── index.js
│   ├── routes/
│   │   └── index.js          # API routes
│   └── index.js              # Plugin entry point
└── package.json
```

### Testing

1. Start the development server
2. Create, update, or delete content via the admin panel
3. View audit logs in Content Manager → Audit Log
4. Query logs via the API endpoint

## License

MIT
