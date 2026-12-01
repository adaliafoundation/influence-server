const { hash } = require('starknet');
const { decodeEvent } = require('@common/lib/buildingModules');
const Previous = require('./v1');

class Handler extends Previous {
  static eventConfig = {
    baseName: 'ShipAssemblyStarted',
    name: 'ShipAssemblyStartedV2',
    version: 2,
    keys: [hash.getSelectorFromName('ShipAssemblyStartedV2')]
  };

  static transformEventData(event) { return decodeEvent('ShipAssemblyStartedV2', event); }
}
module.exports = Handler;
