'use strict';

const auditLogger = require('./middlewares/audit-logger');

module.exports = {
  register({ strapi }) {
    strapi.server.use(auditLogger({}, { strapi }));
  },

  async bootstrap({ strapi }) {
    const actions = [
      {
        section: 'plugins',
        displayName: 'Read',
        uid: 'read',
        pluginName: 'audit-log',
        subCategory: 'auditLog',
      },
    ];

    await strapi.admin.services.permission.actionProvider.registerMany(actions);
  },

  contentTypes: require('./content-types'),
  config: require('./config'),
  routes: require('./routes'),
  controllers: require('./controllers'),
  services: {},
};
