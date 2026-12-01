const { Address } = require('@influenceth/sdk');
const { hash } = require('starknet');
const {
  ActivityService, ComponentService, EntityService, ResolvableEventNotificationService
} = require('@common/services');
const BaseHandler = require('../../Handler');

class Handler extends BaseHandler {
  static eventConfig = { keys: [hash.getSelectorFromName('DeliveryReturnStarted')], name: 'DeliveryReturnStarted' };

  static transformEventData(event) {
    if (event.data.length !== 6) throw new Error('Invalid delivery return payload');
    const data = [...event.data];
    return {
      delivery: this._entityFromData(data),
      finishTime: Number(data.shift()),
      callerCrew: this._entityFromData(data),
      caller: Address.toStandard(data.shift(), 'starknet')
    };
  }

  async processEvent() {
    const { delivery, callerCrew, caller } = this.eventDoc.returnValues;
    const state = await ComponentService.findOneByEntity('Delivery', delivery);
    if (!state) throw new Error('Returning delivery component is not indexed');
    await ResolvableEventNotificationService.resolveStartActivity(
      'DeliverySent',
      this.eventDoc,
      ['name', 'returnValues.delivery.id']
    );
    const result = await ActivityService.findOrCreateOne({
      addresses: [caller],
      entities: [delivery, callerCrew, state.origin, state.dest],
      data: { destination: state.origin, products: state.contents },
      event: this.eventDoc,
      hashKeys: ['name', 'returnValues.delivery.id'],
      unresolvedFor: [callerCrew]
    });
    // Also repair a notification if a previous attempt stopped after creating the activity.
    if (result.doc.isUnresolved) {
      await ResolvableEventNotificationService.createOrUpdate({
        type: 'Delivery', event: this.eventDoc, activity: result.doc
      });
    }
    this.addCrewRoomMessage(callerCrew);
    for (const endpoint of [state.origin, state.dest]) {
      const entity = await EntityService.getEntity({ ...endpoint, components: ['Control'], format: true });
      if (entity?.Control?.controller) this.addCrewRoomMessage(entity.Control.controller);
      this.messages.push({ to: this.getRoomFromEntity(endpoint) });
    }
  }
}
module.exports = Handler;
