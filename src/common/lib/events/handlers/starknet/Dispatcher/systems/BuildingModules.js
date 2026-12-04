const { hash } = require('starknet');
const { ActivityService } = require('@common/services');
const { decodeEvent } = require('@common/lib/buildingModules');
const Base = require('../../Handler');

const create = (name) => class extends Base {
  static eventConfig = { name, keys: [hash.getSelectorFromName(name)] };

  static transformEventData(event) {
    const data = decodeEvent(name, event);
    if (data.installation) {
      data.operationId = data.installation.operationId;
      data.finishTime = data.installation.finishTime;
    }
    return data;
  }

  async processEvent() {
    const { building, callerCrew, caller, sources = [] } = this.eventDoc.returnValues;
    const hashKeys = ['name', 'returnValues.building.id', 'returnValues.operationId'];
    if (name === 'BuildingModuleInstalled' || name === 'ModuleInstallationCancelled') {
      await ActivityService.resolveStartActivity('ModuleInstallationStarted', this.eventDoc, hashKeys);
    }
    await ActivityService.findOrCreateOne({
      addresses: [caller],
      entities: [building, callerCrew, ...sources.map((source) => source.inventory)],
      event: this.eventDoc,
      hashKeys: name === 'BuildingModuleDismantled' ? ['name', 'transactionHash', 'logIndex'] : hashKeys,
      unresolvedFor: name === 'ModuleInstallationStarted' ? [callerCrew] : []
    });
    this.addCrewRoomMessage(callerCrew);
    this.messages.push({ to: this.getRoomFromEntity(building) });
  }
};
module.exports = Object.fromEntries([
  'ModuleInstallationStarted', 'BuildingModuleInstalled', 'ModuleInstallationCancelled', 'BuildingModuleDismantled'
]
  .map((name) => [name, create(name)]));
