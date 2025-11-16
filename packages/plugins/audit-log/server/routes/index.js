'use strict';

module.exports = [
  {
    method: 'GET',
    path: '/audit-logs',
    handler: 'audit-log.find',
    config: {
      policies: [
        'admin::isAuthenticatedAdmin',
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::audit-log.read'],
          },
        },
      ],
    },
  },
  {
    method: 'GET',
    path: '/audit-logs/:id',
    handler: 'audit-log.findOne',
    config: {
      policies: [
        'admin::isAuthenticatedAdmin',
        {
          name: 'admin::hasPermissions',
          config: {
            actions: ['plugin::audit-log.read'],
          },
        },
      ],
    },
  },
];
