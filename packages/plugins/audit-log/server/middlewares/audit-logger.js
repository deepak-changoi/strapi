'use strict';

module.exports = (config = {}, { strapi }) => {
  return async (ctx, next) => {
    const pluginConfig = strapi.config.get('plugin::audit-log', {
      enabled: true,
      excludeContentTypes: [],
    });

    if (!pluginConfig.enabled) {
      return next();
    }

    const isApiRoute = ctx.request.url.startsWith('/api/');
    const isContentManagerRoute =
      ctx.request.url.startsWith('/content-manager/collection-types/') ||
      ctx.request.url.startsWith('/content-manager/single-types/');

    if (!isApiRoute && !isContentManagerRoute) {
      return next();
    }

    const urlParts = ctx.request.url.split('?')[0].split('/').filter(Boolean);
    const method = ctx.request.method;
    let actionType = null;

    if (isContentManagerRoute && ctx.request.url.includes('/actions/')) {
      if (
        ctx.request.url.includes('/actions/publish') ||
        ctx.request.url.includes('/actions/unpublish')
      ) {
        const actionsIndex = urlParts.indexOf('actions');

        if (actionsIndex === 4) {
          actionType = 'update';
        } else if (actionsIndex === 3) {
          actionType = 'create';
        }
      }
    } else if (method === 'POST') {
      actionType = 'create';
    } else if (method === 'PUT') {
      actionType = 'update';
    } else if (method === 'DELETE') {
      actionType = 'delete';
    }

    if (!actionType) {
      return next();
    }

    let contentTypeName = null;

    if (isContentManagerRoute) {
      if (urlParts.length >= 3) {
        contentTypeName = urlParts[2];
      }
    } else if (isApiRoute) {
      if (urlParts.length >= 2) {
        const pluralName = urlParts[1];
        const singularName = pluralName.endsWith('s') ? pluralName.slice(0, -1) : pluralName;
        contentTypeName = `api::${singularName}.${singularName}`;
      }
    }

    if (!contentTypeName) {
      return next();
    }

    if (pluginConfig.excludeContentTypes.includes(contentTypeName)) {
      return next();
    }

    let beforeData = null;
    let recordId = null;

    if (actionType === 'update' || actionType === 'delete') {
      if (isContentManagerRoute) {
        const actionsIndex = urlParts.indexOf('actions');
        if (actionsIndex === 4) {
          recordId = urlParts[3];
        } else if (actionType === 'delete') {
          recordId = urlParts[3];
        }
      } else if (isApiRoute) {
        recordId = urlParts[2];
      }

      if (recordId) {
        try {
          beforeData = await strapi.entityService.findOne(contentTypeName, recordId);
        } catch (error) {
          console.warn(
            `Could not fetch before state for ${contentTypeName}:${recordId}`,
            error.message
          );
        }
      }
    }

    await next();

    if (ctx.response.status < 200 || ctx.response.status >= 300) {
      return;
    }

    let afterData = null;

    try {
      if (actionType === 'create') {
        if (ctx.response.body && typeof ctx.response.body === 'object') {
          afterData = ctx.response.body.data || ctx.response.body;
          recordId = afterData?.id || afterData?.documentId;
        }
      } else if (actionType === 'update') {
        if (!recordId && isContentManagerRoute) {
          const actionsIndex = urlParts.indexOf('actions');
          if (actionsIndex === 4) {
            recordId = urlParts[3];
          }
        }

        if (ctx.response.body && typeof ctx.response.body === 'object') {
          afterData = ctx.response.body.data || ctx.response.body;
          if (!recordId) {
            recordId = afterData?.id || afterData?.documentId;
          }
        }

        if (recordId && !afterData) {
          try {
            afterData = await strapi.entityService.findOne(contentTypeName, recordId);
          } catch (err) {
            console.warn('Could not fetch after data:', err.message);
          }
        }
      }
    } catch (error) {
      console.warn('Error extracting after data:', error.message);
    }

    if (!recordId) {
      console.warn('Could not determine record ID, skipping audit log');
      return;
    }

    const changes = calculateChanges(beforeData, afterData, actionType);
    const user = ctx.state.user || ctx.state.auth?.credentials;
    let userId = null;

    if (user) {
      userId = user.id || user.documentId;
    }

    try {
      await strapi.entityService.create('plugin::audit-log.audit-log', {
        data: {
          contentTypeName,
          recordId: String(recordId),
          actionType,
          timestamp: new Date().toISOString(),
          user: userId,
          changes: changes,
        },
      });
    } catch (error) {
      console.error('Failed to create audit log entry:', error.message);
    }
  };
};

function calculateChanges(beforeData, afterData, actionType) {
  const changes = {};

  if (actionType === 'create') {
    changes.new = sanitizeData(afterData);
  } else if (actionType === 'delete') {
    changes.old = sanitizeData(beforeData);
  } else if (actionType === 'update') {
    changes.old = {};
    changes.new = {};

    if (beforeData && afterData) {
      const allKeys = new Set([...Object.keys(beforeData), ...Object.keys(afterData)]);

      for (const key of allKeys) {
        if (
          [
            'id',
            'documentId',
            'createdAt',
            'updatedAt',
            'publishedAt',
            'createdBy',
            'updatedBy',
          ].includes(key)
        ) {
          continue;
        }

        const oldValue = beforeData[key];
        const newValue = afterData[key];

        if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          changes.old[key] = oldValue;
          changes.new[key] = newValue;
        }
      }
    } else {
      changes.new = sanitizeData(afterData);
    }
  }

  return changes;
}

function sanitizeData(data) {
  if (!data || typeof data !== 'object') {
    return data;
  }

  const sanitized = { ...data };

  const fieldsToRemove = [
    'id',
    'documentId',
    'createdAt',
    'updatedAt',
    'publishedAt',
    'createdBy',
    'updatedBy',
    'locale',
  ];

  fieldsToRemove.forEach((field) => {
    delete sanitized[field];
  });

  return sanitized;
}
