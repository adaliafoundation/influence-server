const { Delivery, Logistics } = require('@influenceth/sdk');
const { Schema, model } = require('mongoose');
const { ChainComponent, EntitySchema, InventoryItem } = require('@common/storage/db/schemas');
const { uniquePathPlugin } = require('@common/storage/db/plugins');
const { EntityHelper } = require('@common/storage/db/helpers');

const schema = new Schema([
  ChainComponent, {
    contents: [InventoryItem],
    dest: { type: EntitySchema, set: EntityHelper.toEntity },
    destSlot: { type: Number },
    finishTime: { type: Number },
    origin: { type: EntitySchema, set: EntityHelper.toEntity },
    originSlot: { type: Number },
    status: { type: Number }
  }
], {
  collection: 'Component_Delivery',
  pluginTags: ['useEntitiesPlugin']
});

// Only active transfers have an outstanding receiving inventory. Completed return
// direction is recorded by DeliveryReceived, rather than retained in chain state.
schema.virtual('receivingAt').get(function () {
  if (![Delivery.STATUSES.SENT, Delivery.STATUSES.RETURNING].includes(this.status)) return undefined;
  return Logistics.getDeliveryDestination(this).entity;
});
schema.virtual('receivingSlot').get(function () {
  return this.receivingAt ? Logistics.getDeliveryDestination(this).slot : undefined;
});

schema
  .plugin(uniquePathPlugin, ['entity.uuid'])
  .index({ 'entity.uuid': 1 }, { unique: true });

module.exports = model('DeliveryComponent', schema);
