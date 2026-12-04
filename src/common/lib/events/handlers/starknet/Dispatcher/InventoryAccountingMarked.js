const { hash } = require('starknet');
const { ComponentService, ElasticSearchService } = require('@common/services');
const { decodeAccounting } = require('@common/lib/inventory');
const BaseHandler = require('../Handler');

class Handler extends BaseHandler {
  static eventConfig = {
    keys: [hash.getSelectorFromName('InventoryAccountingMarked')], name: 'InventoryAccountingMarked'
  };

  static transformEventData(event) { return decodeAccounting(event); }

  async processEvent() {
    const { component, scope } = this.eventDoc.returnValues;
    const model = ComponentService.model(component);
    const doc = model(scope);
    await doc.validate();
    // The marker can precede or follow the full component event. Keep its provenance
    // separately so it never advances that component's state-event cursor.
    await model.updateOne(doc.uniquePath(), {
      $set: { accountingVersion: 2, accountingEvent: this.eventDoc._id },
      $setOnInsert: scope
    }, { upsert: true });
    if (component === 'Order') {
      const order = await model.findOne(doc.uniquePath());
      await ElasticSearchService.queueComponentForIndexing({ component, id: order._id });
    } else await ElasticSearchService.queueEntityForIndexing(scope.entity);
    this.messages.push({ to: this.getRoomFromEntity(scope.entity) });
  }
}
module.exports = Handler;
