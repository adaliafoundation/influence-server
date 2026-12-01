const { Schema, model } = require('mongoose');
const { ChainComponent } = require('@common/storage/db/schemas');
const { uniquePathPlugin } = require('@common/storage/db/plugins');

const create = (name, fields, keys, entityScoped = true) => {
  const schema = new Schema([ChainComponent, fields], {
    collection: `Component_${name}`, ...(entityScoped ? { pluginTags: ['useEntitiesPlugin'] } : {})
  });
  schema.plugin(uniquePathPlugin, keys).index(Object.fromEntries(keys.map((key) => [key, 1])), { unique: true });
  return model(`${name}Component`, schema);
};
module.exports = {
  InventoryLogisticsComponent: create('InventoryLogistics', {
    slot: Number,
    incomingMass: Number,
    incomingVolume: Number,
    escrowMass: Number,
    escrowVolume: Number,
    handlingReadyAt: Number,
    incomingOperations: Number,
    openBuyOrders: Number
  }, ['entity.uuid', 'slot']),
  LogisticsProductComponent: create('LogisticsProduct', {
    slot: Number, product: Number, incoming: Number, escrow: Number
  }, ['entity.uuid', 'slot', 'product']),
  PendingFoodComponent: create('PendingFood', {
    effectiveAt: Number, previousLastFed: Number
  }, ['entity.uuid']),
  LogisticsApprovalComponent: create('LogisticsApproval', {
    key: String, transactionHash: String, account: String, maxDelay: String, delay: String, active: Boolean
  }, ['key'], false)
};
