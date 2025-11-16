'use strict';

module.exports = {
  default: {
    enabled: true,
    excludeContentTypes: ['plugin::audit-log.audit-log'],
  },

  validator: (config) => {
    if (typeof config.enabled !== 'boolean') {
      throw new Error('audit-log plugin config: "enabled" must be a boolean');
    }

    if (!Array.isArray(config.excludeContentTypes)) {
      throw new Error('audit-log plugin config: "excludeContentTypes" must be an array');
    }

    if (!config.excludeContentTypes.every((ct) => typeof ct === 'string')) {
      throw new Error(
        'audit-log plugin config: all items in "excludeContentTypes" must be strings'
      );
    }
  },
};
