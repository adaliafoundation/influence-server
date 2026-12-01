const { hash } = require('starknet');
const { decodeEvent } = require('@common/lib/buildingModules');
const Previous = require('./v1');

class Handler extends Previous {
  static eventConfig = {
    baseName: 'MaterialProcessingStarted',
    name: 'MaterialProcessingStartedV2',
    version: 2,
    keys: [hash.getSelectorFromName('MaterialProcessingStartedV2')]
  };

  static transformEventData(event) { return decodeEvent('MaterialProcessingStartedV2', event); }
}
module.exports = Handler;
