const { expect } = require('chai');
const mongoose = require('mongoose');
const { Entity } = require('@influenceth/sdk');
const { decodeComponent, decodeEvent } = require('@common/lib/buildingModules');
const { ActivityService, ComponentService, ElasticSearchService } = require('@common/services');
const Components = require('@common/lib/events/handlers/starknet/Dispatcher/components/BuildingModules');
const Modules = require('@common/lib/events/handlers/starknet/Dispatcher/systems/BuildingModules');
const Processing = require('@common/lib/events/handlers/starknet/Dispatcher/systems/MaterialProcessingStarted/v2');
const Assembly = require('@common/lib/events/handlers/starknet/Dispatcher/systems/ShipAssemblyStarted/v2');
const Inventory = require('@common/lib/events/handlers/starknet/Dispatcher/components/Inventory');

const building = { label: 5, id: 301 };
const crew = { label: 1, id: 51 };
const packed = Entity.packEntity(building);
const operation = '18446744073709551615';
const installation = [operation, 1, 206, 200, 100, 1, 2];
const sources = [2, 5, 302, 2, 1, 1, 10, 5, 303, 2, 1, 1, 20];
const raw = (values) => ({ data: values.map(String) });
let sequence = 0;
const event = async (name, values) => {
  sequence += 1;
  return mongoose.model('Starknet').create({
    blockHash: '0x123',
    event: name,
    name,
    returnValues: values,
    data: [],
    blockNumber: 1000 + sequence,
    logIndex: sequence,
    timestamp: 1700000000 + sequence,
    transactionIndex: 1,
    transactionHash: `0xabc${sequence.toString(16)}`,
    removed: false
  });
};

describe('Modular building and multi-source indexing', function () {
  beforeEach(function () {
    this._sandbox.stub(ElasticSearchService, 'queueEntityForIndexing').resolves();
    this._sandbox.stub(ElasticSearchService, 'queueComponentForIndexing').resolves();
  });
  afterEach(async function () {
    await this.utils.resetCollections(['BuildingModulesComponent', 'BuildingModuleComponent',
      'ModuleInstallationComponent', 'InventoryComponent', 'Activity', 'Event', 'Entity']);
  });
  it('preserves u64 operation identities and rejects malformed components', function () {
    expect(decodeComponent('BuildingModules', raw([1, packed, 1, operation])).nonce).to.equal(operation);
    expect(decodeComponent('BuildingModule', raw([2, packed, 2, 206, 1])))
      .to.deep.equal({ entity: building, slot: 2, moduleType: 206, virtual: true });
    expect(() => decodeComponent('BuildingModule', raw([2, packed, 2, 206, 2]))).to.throw('virtual');
    expect(() => decodeComponent('BuildingModules', raw([1, packed, 1]))).to.throw('payload');
    expect(() => decodeComponent('BuildingModules', raw([1, Entity.packEntity(crew), 1, 1]))).to.throw('building');
  });
  it('indexes installed and pending modules without losing operation precision', async function () {
    for (const [name, values] of [
      ['BuildingModules', [1, packed, 1, operation]],
      ['BuildingModule', [2, packed, 1, 206, 0]],
      ['ModuleInstallation', [1, packed, ...installation]]
    ]) {
      const Handler = Components[`ComponentUpdated${name}`];
      const decoded = Handler.transformEventData(raw(values));
      await new Handler(await event(`ComponentUpdated_${name}`, decoded)).processEvent();
    }
    const pending = await ComponentService.findOneByEntity('ModuleInstallation', building);
    expect(pending.operationId).to.equal(operation);
    const layout = await ComponentService.findOneByEntity('BuildingModules', building);
    expect(layout.nonce).to.equal(operation);
  });
  for (const finish of ['BuildingModuleInstalled', 'ModuleInstallationCancelled']) {
    it(`resolves the exact pending installation on ${finish}`, async function () {
      const Started = Modules.ModuleInstallationStarted;
      const start = Started.transformEventData(raw([5, 301, ...installation, ...sources, 1, 51, 123]));
      expect(start.finishTime).to.equal(start.installation.finishTime);
      expect(start.sources.map((source) => source.inventory.id)).to.deep.equal([302, 303]);
      const startDoc = await event('ModuleInstallationStarted', start);
      await new Started(startDoc).processEvent();
      const Finished = Modules[finish];
      const finishValues = finish === 'BuildingModuleInstalled'
        ? [5, 301, ...installation, 1, 51, 123] : [5, 301, operation, 9, 401, 1, 51, 123];
      await new Finished(await event(finish, Finished.transformEventData(raw(finishValues)))).processEvent();
      const activity = await ActivityService.findStartActivity(
        'ModuleInstallationStarted',
        { ...startDoc.toObject(), timestamp: startDoc.timestamp + 10 },
        ['name', 'returnValues.building.id', 'returnValues.operationId']
      );
      expect(activity.isUnresolved).to.not.equal(true);
    });
  }
  it('decodes source arrays for processing and ship assembly without a scalar origin', function () {
    const processing = Processing.transformEventData(raw([
      5, 301, 3, 1, 1, 1, 30, ...sources, 1, 1, 40, 5, 304, 2, 200, 1, 51, 123
    ]));
    expect(processing.sources.map((source) => source.items[0].amount)).to.deep.equal([10, 20]);
    expect(processing.processorSlot).to.equal(3);
    expect(processing.origin).to.equal(undefined);
    const assembly = Assembly.transformEventData(raw([6, 401, 1, 5, 301, 3, ...sources, 200, 1, 51, 123]));
    expect(assembly.sources.map((source) => source.inventory.id)).to.deep.equal([302, 303]);
    expect(assembly.dryDockSlot).to.equal(3);
  });
  it('indexes locked module materials and their clearing through ordinary inventory events', async function () {
    for (const payload of [
      [2, packed, 18, 20, 0, 11, 11, 0, 0, 1, 213, 11, 0],
      [2, packed, 18, 20, 0, 0, 0, 0, 0, 0, 0]
    ]) {
      const decoded = Inventory.transformEventData(raw(payload));
      expect(decoded.inventoryType).to.equal(20);
      expect(decoded.status).to.equal(0);
      await new Inventory(await event('ComponentUpdated_Inventory', decoded)).processEvent();
      const indexed = await ComponentService.findOneByEntity('Inventory', building, { filter: { slot: 18 } });
      expect(indexed.contents).to.have.length(decoded.contents.length);
      expect(indexed.mass).to.equal(decoded.mass);
    }
  });

  it('decodes ordinary recovery deliveries through the shared event ABI', function () {
    const delivery = decodeEvent('DeliverySent', raw([5, 301, 0, 1, 1, 75, 5, 302, 2, 9, 401, 200, 1, 51, 123]));
    expect(delivery.products).to.deep.equal([{ product: 1, amount: 75 }]);
    expect(delivery.dest).to.deep.equal({ label: 5, id: 302 });
  });
});
