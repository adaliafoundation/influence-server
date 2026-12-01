const { Schema, model } = require('mongoose');
const { ChainComponent } = require('@common/storage/db/schemas');
const { uniquePathPlugin } = require('@common/storage/db/plugins');

const create = (name, fields, keys) => {
  const schema = new Schema([ChainComponent, fields], {
    collection: `Component_${name}`, pluginTags: ['useEntitiesPlugin']
  });
  schema.plugin(uniquePathPlugin, keys).index(Object.fromEntries(keys.map((key) => [key, 1])), { unique: true });
  return model(`${name}Component`, schema);
};
module.exports = {
  BuildingModulesComponent: create('BuildingModules', { version: Number, nonce: String }, ['entity.uuid']),
  BuildingModuleComponent: create('BuildingModule', {
    slot: Number, moduleType: Number, recipeVersion: Number, virtual: Boolean
  }, ['entity.uuid', 'slot']),
  ModuleInstallationComponent: create('ModuleInstallation', {
    operationId: String,
    slot: Number,
    moduleType: Number,
    recipeVersion: Number,
    finishTime: Number,
    arrivalTime: Number,
    asteroid: Number,
    lot: Number
  }, ['entity.uuid'])
};
