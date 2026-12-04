const { expect } = require('chai');
const mongoose = require('mongoose');
const { shortString } = require('starknet');
const { Address, Delivery, Entity, Logistics } = require('@influenceth/sdk');
const { decodeComponent, decodeAccounting } = require('@common/lib/inventory');
const {
  ActivityService, ComponentService, ElasticSearchService, EntityService, ResolvableEventNotificationService
} = require('@common/services');
const Accounting = require('@common/lib/events/handlers/starknet/Dispatcher/InventoryAccountingMarked');
const Components = require('@common/lib/events/handlers/starknet/Dispatcher/components/InventoryLogistics');
const ReturnStarted = require('@common/lib/events/handlers/starknet/Dispatcher/systems/DeliveryReturnStarted');
const Received = require('@common/lib/events/handlers/starknet/Dispatcher/systems/DeliveryReceived');
const ReturnFormatter = require('@common/lib/notifications/formatters/Resolvable');
const { getCrewToNotify } = require('@common/lib/notifications/utils');

const OrderHandler = require('@common/lib/events/handlers/starknet/Dispatcher/components/Order');
const ProcessorHandler = require('@common/lib/events/handlers/starknet/Dispatcher/components/Processor/v1');
const ExtractorHandler = require('@common/lib/events/handlers/starknet/Dispatcher/components/Extractor');

const handlers = { Order: OrderHandler, Processor: ProcessorHandler, Extractor: ExtractorHandler };
const owner = Address.toStandard('0x123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', 'starknet');
const building = { label: 5, id: 301 };
const destination = { label: 5, id: 302 };
const crew = { label: 1, id: 51 };
const delivery = { label: 9, id: 301 };
const pack = (value) => Entity.packEntity(value);
let sequence = 0;
const event = (name, returnValues, data = []) => {
  sequence += 1;
  return mongoose.model('Starknet').create({
    blockHash: '0x123',
    event: name,
    name,
    returnValues,
    data,
    blockNumber: 1000 + sequence,
    logIndex: sequence,
    timestamp: 1700000000 + sequence,
    transactionIndex: 1,
    transactionHash: `0xabc${sequence.toString(16)}`,
    removed: false
  });
};
const componentEvent = async (name, data) => {
  const type = `ComponentUpdated_${name}`;
  const values = Components[`ComponentUpdated${name}`].transformEventData({ data });
  const doc = await event(type, values, data);
  await new Components[`ComponentUpdated${name}`](doc).processEvent();
  return values;
};

describe('Inventory v2 indexing', function () {
  beforeEach(function () {
    this._sandbox.stub(ElasticSearchService, 'queueEntityForIndexing').resolves();
    this._sandbox.stub(ElasticSearchService, 'queueComponentForIndexing').resolves();
  });
  afterEach(async function () {
    await this.utils.resetCollections([
      'InventoryLogisticsComponent', 'LogisticsProductComponent', 'LogisticsApprovalComponent', 'PendingFoodComponent',
      'InventoryComponent', 'OrderComponent', 'ProcessorComponent', 'ExtractorComponent', 'DeliveryComponent',
      'CrewComponent', 'ControlComponent', 'LocationComponent', 'Activity', 'Notification', 'Event', 'Entity'
    ]);
    await mongoose.model('User').deleteOne({ address: owner });
  });

  it('indexes exact incoming/escrow quantities and exposes them on entities', async function () {
    const mass = 2 ** 49 + 1;
    await componentEvent('InventoryLogistics', [2, pack(building), 2, mass, 1000, 5, 7, 5000, 2, 3]);
    await componentEvent('LogisticsProduct', [3, pack(building), 2, 1, 200, 50]);
    const result = await EntityService.getEntity({ ...building,
      components: ['InventoryLogistics', 'LogisticsProduct'],
      format: true });
    expect(result.InventoryLogistics[0]).to.include({ incomingMass: mass, incomingOperations: 2, openBuyOrders: 3 });
    expect(result.LogisticsProducts[0]).to.include({ product: 1, incoming: 200, escrow: 50 });
    expect(Logistics.getProjectedOccupancy({ inventory: { mass: 10, volume: 20 },
      logistics: result.InventoryLogistics[0] })).to.deep.equal({ mass: BigInt(mass) + 15n, volume: 1027n });
  });

  it('does not resurrect settled incoming balances when an older booking is replayed', async function () {
    const data = [2, pack(building), 2, 100, 100, 0, 0, 5000, 1, 0];
    const Handler = Components.ComponentUpdatedInventoryLogistics;
    const booking = await event('ComponentUpdated_InventoryLogistics', Handler.transformEventData({ data }), data);
    await new Handler(booking).processEvent();
    await componentEvent('InventoryLogistics', [2, pack(building), 2, 0, 0, 0, 0, 5000, 0, 0]);
    const replay = new Handler(booking);
    await replay.processEvent();
    const result = await EntityService.getEntity({ ...building, components: ['InventoryLogistics'], format: true });
    expect(result.InventoryLogistics[0]).to.include({ incomingMass: 0,
      incomingVolume: 0,
      incomingOperations: 0,
      handlingReadyAt: 5000 });
    expect(replay.messages._messages).to.have.lengthOf(0);
  });

  it('exposes and clears buy-order restrictions without forecasting goods or handling', async function () {
    await componentEvent('InventoryLogistics', [2, pack(building), 2, 0, 0, 0, 0, 0, 0, 2]);
    await componentEvent('InventoryLogistics', [2, pack(building), 3, 0, 0, 0, 0, 0, 0, 1]);
    let result = await EntityService.getEntity({ ...building, components: ['InventoryLogistics'], format: true });
    expect(result.InventoryLogistics.find(({ slot }) => slot === 2)).to.include({ openBuyOrders: 2,
      incomingMass: 0,
      incomingVolume: 0,
      incomingOperations: 0,
      handlingReadyAt: 0 });
    await componentEvent('InventoryLogistics', [2, pack(building), 2, 0, 0, 0, 0, 0, 0, 0]);
    result = await EntityService.getEntity({ ...building, components: ['InventoryLogistics'], format: true });
    expect(result.InventoryLogistics.find(({ slot }) => slot === 2).openBuyOrders).to.equal(0);
    expect(result.InventoryLogistics.find(({ slot }) => slot === 3).openBuyOrders).to.equal(1);
  });

  it('keeps incoming product balances independent across slots and inventories', async function () {
    await componentEvent('LogisticsProduct', [3, pack(building), 2, 1, 100, 25]);
    await componentEvent('LogisticsProduct', [3, pack(building), 3, 1, 200, 50]);
    await componentEvent('LogisticsProduct', [3, pack(destination), 2, 1, 300, 75]);
    await componentEvent('LogisticsProduct', [3, pack(building), 2, 1, 0, 0]);
    const result = await EntityService.getEntity({ ...building, components: ['LogisticsProduct'], format: true });
    expect(result.LogisticsProducts.find(({ slot }) => slot === 2)).to.include({ incoming: 0, escrow: 0 });
    expect(result.LogisticsProducts.find(({ slot }) => slot === 3)).to.include({ incoming: 200, escrow: 50 });
    const other = await EntityService.getEntity({ ...destination, components: ['LogisticsProduct'], format: true });
    expect(other.LogisticsProducts[0]).to.include({ incoming: 300, escrow: 75 });
  });

  it('notifies the storage controller when another crew changes its queue', async function () {
    await mongoose.model('ControlComponent').create({ entity: building, controller: crew });
    const data = [2, pack(building), 2, 100, 100, 0, 0, 5000, 1, 0];
    const Handler = Components.ComponentUpdatedInventoryLogistics;
    const doc = await event('ComponentUpdated_InventoryLogistics', Handler.transformEventData({ data }), data);
    const handler = new Handler(doc);
    await handler.processEvent();
    expect(handler.messages._messages.map(({ to }) => to)).to.have.members(['Building::301', 'Crew::51']);
  });

  it('keeps food metadata separate from the crew timestamp until arrival', async function () {
    await componentEvent('PendingFood', [1, pack(crew), 5000, 100]);
    const result = await EntityService.getEntity({ ...crew, components: ['PendingFood'], format: true });
    const food = { lastFed: 4500, pendingFood: result.PendingFood };
    expect(Logistics.getEffectiveLastFed({ ...food, now: 4999 })).to.equal(100n);
    expect(Logistics.getEffectiveLastFed({ ...food, now: 5000 })).to.equal(4500n);
  });

  it('retains felt hashes and u64 quote limits as decimal strings', async function () {
    const limit = 2n ** 64n - 1n;
    await componentEvent('LogisticsApproval', [1, shortString.encodeShortString('Active'),
      '0x123456789abcdef0123456789', owner, limit.toString(), '0', '0']);
    const result = await mongoose.model('LogisticsApprovalComponent').findOne().lean();
    expect(result.maxDelay).to.equal(limit.toString());
    expect(result.active).to.equal(false);
  });

  it('rejects malformed or unsafe component payloads instead of truncating quantities', function () {
    expect(() => decodeComponent('PendingFood', { data: [1, pack(crew), 10] })).to.throw('payload');
    expect(() => decodeComponent('PendingFood', { data: [1, pack(crew), 2n ** 54n, 1] })).to.throw('Unsafe');
    expect(() => decodeAccounting({ data: [shortString.encodeShortString('Order'), 2, pack(building), 1] }))
      .to.throw('marker');
  });

  for (const component of ['Order', 'Processor', 'Extractor']) {
    for (const markerFirst of [true, false]) {
      const position = markerFirst ? 'before' : 'after';
      it(`preserves ${component} accounting with marker ${position} the full update`, async function () {
        const path = component === 'Order'
          ? [pack(crew), pack(building), 1, 1, 100, pack(destination), 2]
          : [pack(building), 1];
        const markerData = [shortString.encodeShortString(component), path.length, ...path];
        const { scope } = decodeAccounting({ data: markerData });
        const full = { ...scope, status: 1, amount: 100, validTime: 100, finishTime: 1000, outputProduct: 1 };
        const fullEvent = await event(`ComponentUpdated_${component}`, full);
        const marker = await event('InventoryAccountingMarked', decodeAccounting({ data: markerData }), markerData);
        const fullHandler = new handlers[component](fullEvent);
        if (!markerFirst) await fullHandler.processEvent();
        await new Accounting(marker).processEvent();
        const marked = await ComponentService.model(component).findOne();
        if (!markerFirst) expect(marked.event.id.toString()).to.equal(fullEvent.id);
        await fullHandler.processEvent();
        const update = await event(`ComponentUpdated_${component}`, { ...full, status: 0, amount: 50 });
        await new handlers[component](update).processEvent();
        const result = await ComponentService.model(component).findOne();
        expect(result.accountingVersion).to.equal(2);
        expect(result.status).to.equal(0);
        expect(result.event.id.toString()).to.equal(update.id);
        if (component !== 'Order') {
          const entity = await EntityService.getEntity({ ...building, components: [component], format: true });
          const name = component === 'Extractor' ? 'Extractors' : 'Processors';
          expect(entity[name][0].accountingVersion).to.equal(2);
          expect(entity[name][0]).not.to.have.property('accountingEvent');
        }
        marker.removed = true;
        await marker.save();
        const canonical = await event(`ComponentUpdated_${component}`, { ...full, amount: 25 });
        await new handlers[component](canonical).processEvent();
        expect((await ComponentService.model(component).findOne()).accountingVersion).to.equal(undefined);
      });
    }
  }

  it('points active returning transfers at their origin without rewriting chain endpoints', async function () {
    const doc = mongoose.model('DeliveryComponent')({ entity: delivery,
      origin: building,
      originSlot: 2,
      dest: destination,
      destSlot: 3,
      status: Delivery.STATUSES.RETURNING });
    expect(doc.toJSON().receivingAt.id).to.equal(building.id);
    expect(doc.toJSON().receivingSlot).to.equal(2);
    expect(doc.toJSON().dest.id).to.equal(destination.id);
    doc.status = Delivery.STATUSES.SENT;
    expect(doc.toJSON().receivingAt.id).to.equal(destination.id);
    doc.status = Delivery.STATUSES.COMPLETE;
    expect(doc.toJSON()).not.to.have.property('receivingAt');
  });

  it('replaces outward notifications with a return and settles both activities once', async function () {
    await mongoose.model('User').create({ address: owner,
      email: 'inventory@example.test',
      notificationSubscriptions: { TASK: true } });
    await mongoose.model('CrewComponent').create({ entity: crew, delegatedTo: owner, roster: [] });
    await mongoose.model('DeliveryComponent').create({ entity: delivery,
      status: Delivery.STATUSES.RETURNING,
      origin: building,
      originSlot: 2,
      dest: destination,
      destSlot: 3,
      contents: [{ product: 1, amount: 50 }] });
    expect(await getCrewToNotify(crew, 'TASK')).to.have.lengthOf(1);
    const finishTime = Math.floor(Date.now() / 1000) + 10000;
    const start = await event('DeliverySent', { delivery, callerCrew: crew, caller: owner, finishTime });
    const { doc: activity } = await ActivityService.findOrCreateOne({ event: start,
      hashKeys: ['name', 'returnValues.delivery.id'],
      unresolvedFor: [crew] });
    await mongoose.model('DeliveryNotification').create({ activity: activity.id,
      event: start.toJSON(),
      notifyOn: new Date(Date.now() + 10000) });
    const raw = { data: [delivery.label, delivery.id, finishTime, crew.label, crew.id, owner] };
    const returning = await event('DeliveryReturnStarted', ReturnStarted.transformEventData(raw), raw.data);
    const failedNotification = new Error('Notification storage temporarily unavailable');
    const notify = this._sandbox.stub(ResolvableEventNotificationService, 'createOrUpdate').rejects(failedNotification);
    const failure = await new ReturnStarted(returning).processEvent().catch((error) => error);
    expect(failure).to.equal(failedNotification);
    notify.restore();
    await new ReturnStarted(returning).processEvent();
    const pendingReturn = await mongoose.model('Activity').findOne({ 'event.name': 'DeliveryReturnStarted' });
    expect(pendingReturn.isUnresolved).to.equal(true);
    await new ReturnStarted(returning).processEvent();
    expect((await mongoose.model('Activity').findById(activity.id)).isUnresolved).to.equal(null);
    expect(await mongoose.model('DeliveryNotification').countDocuments({ 'event.name': 'DeliverySent' })).to.equal(0);
    const notifications = await mongoose.model('DeliveryNotification').find({ 'event.name': 'DeliveryReturnStarted' });
    expect(notifications).to.have.lengthOf(1);
    expect(notifications[0].recipients.entities[0].id).to.equal(crew.id);
    const formatted = await new ReturnFormatter({ notification: notifications[0] }).format();
    expect(formatted.title).to.equal('Returned Surface Transfer Ready');
    const received = await event('DeliveryReceived', { delivery,
      callerCrew: crew,
      caller: owner,
      origin: building,
      originSlot: 2,
      dest: building,
      destSlot: 2,
      products: [{ product: 1, amount: 50 }] });
    await new Received(received).processEvent();
    await new Received(received).processEvent();
    const returned = await mongoose.model('Activity').findOne({ 'event.name': 'DeliveryReturnStarted' });
    expect(returned.isUnresolved).to.equal(null);
    expect(await mongoose.model('DeliveryNotification').countDocuments()).to.equal(0);
    await new ReturnStarted(returning).processEvent();
    expect(await mongoose.model('DeliveryNotification').countDocuments()).to.equal(0);
  });
});
