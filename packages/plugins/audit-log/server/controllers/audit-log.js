'use strict';

module.exports = {
  async find(ctx) {
    try {
      const {
        filters = {},
        sort = 'timestamp:desc',
        pagination = { page: 1, pageSize: 25 },
      } = ctx.query;

      const queryOptions = {
        filters: {},
        sort: {},
        pagination: {
          page: parseInt(pagination.page) || 1,
          pageSize: Math.min(parseInt(pagination.pageSize) || 25, 100),
        },
        populate: {
          user: {
            fields: ['id', 'firstname', 'lastname', 'username'],
          },
        },
      };

      if (filters.contentTypeName) {
        queryOptions.filters.contentTypeName = {
          $eq: filters.contentTypeName,
        };
      }

      if (filters.actionType) {
        queryOptions.filters.actionType = {
          $eq: filters.actionType,
        };
      }

      if (filters.recordId) {
        queryOptions.filters.recordId = {
          $eq: filters.recordId,
        };
      }

      if (filters.startDate) {
        queryOptions.filters.timestamp = {
          ...queryOptions.filters.timestamp,
          $gte: filters.startDate,
        };
      }

      if (filters.endDate) {
        queryOptions.filters.timestamp = {
          ...queryOptions.filters.timestamp,
          $lte: filters.endDate,
        };
      }

      if (filters.userId) {
        queryOptions.filters.user = {
          id: { $eq: filters.userId },
        };
      }

      if (sort) {
        const sortParts = sort.split(':');
        const sortField = sortParts[0].replace(/^-/, '');
        const sortOrder = sortParts[1] || (sort.startsWith('-') ? 'desc' : 'asc');
        queryOptions.sort = { [sortField]: sortOrder };
      }

      const auditLogs = await strapi.entityService.findMany(
        'plugin::audit-log.audit-log',
        queryOptions
      );

      const total = await strapi.entityService.count('plugin::audit-log.audit-log', {
        filters: queryOptions.filters,
      });

      ctx.body = {
        data: auditLogs,
        meta: {
          pagination: {
            page: queryOptions.pagination.page,
            pageSize: queryOptions.pagination.pageSize,
            pageCount: Math.ceil(total / queryOptions.pagination.pageSize),
            total: total,
          },
        },
      };
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      ctx.throw(500, 'Failed to fetch audit logs', { error: error.message });
    }
  },

  async findOne(ctx) {
    try {
      const { id } = ctx.params;

      const auditLog = await strapi.entityService.findOne('plugin::audit-log.audit-log', id, {
        populate: {
          user: {
            fields: ['id', 'firstname', 'lastname', 'username'],
          },
        },
      });

      if (!auditLog) {
        return ctx.notFound('Audit log not found');
      }

      ctx.body = {
        data: auditLog,
      };
    } catch (error) {
      console.error('Error fetching audit log:', error);
      ctx.throw(500, 'Failed to fetch audit log', { error: error.message });
    }
  },
};
