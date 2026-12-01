const buildingModules = require('./BuildingModules');
const inventoryLogistics = require('./InventoryLogistics');
const prospecting = require('./Prospecting');
const ComponentUpdatedMission = require('./Mission');
const ComponentUpdatedAsteroidSale = require('./AsteroidSale');
const ComponentUpdatedBuilding = require('./Building');
const ComponentUpdatedCelestial = require('./Celestial');
const ComponentUpdatedControl = require('./Control');
const ComponentUpdatedCrew = require('./Crew/v0');
const ComponentUpdatedCrewV1 = require('./Crew/v1');
const ComponentUpdatedCrewmate = require('./Crewmate');
const ComponentUpdatedDelivery = require('./Delivery');
const ComponentUpdatedDeposit = require('./Deposit');
const ComponentUpdatedDock = require('./Dock');
const ComponentUpdatedDryDock = require('./DryDock');
const ComponentUpdatedExchange = require('./Exchange');
const ComponentUpdatedExtractor = require('./Extractor');
const ComponentUpdatedInventory = require('./Inventory');
const ComponentUpdatedLocation = require('./Location');
const ComponentUpdatedName = require('./Name');
const ComponentUpdatedOrbit = require('./Orbit');
const ComponentUpdatedOrder = require('./Order');
const ComponentUpdatedPrivateSale = require('./PrivateSale');
const ComponentUpdatedProcessor = require('./Processor/v0');
const ComponentUpdatedProcessorV1 = require('./Processor/v1');
const ComponentUpdatedShip = require('./Ship');
const ComponentUpdatedStation = require('./Station');
const ComponentUpdatedStarterPack = require('./StarterPack');
const ComponentUpdatedStarterPackBuildingFunding = require('./StarterPackBuildingFunding');
const ComponentUpdatedStarterPackLotLease = require('./StarterPackLotLease');
const ComponentUpdatedContractAgreement = require('./agreements/Contract');
const ComponentUpdatedPrepaidAgreement = require('./agreements/Prepaid');
const ComponentUpdatedPrepaidAgreementAuction = require('./agreements/PrepaidAuction');
const ComponentUpdatedWhitelistAgreement = require('./agreements/Whitelist');
const ComponentUpdatedContractPolicy = require('./policies/Contract');
const ComponentUpdatedPublicPolicy = require('./policies/Public');
const ComponentUpdatedPrepaidAgreementAuctionSet = require('./policies/PrepaidAuctionSet');
const ComponentUpdatedPrepaidMerklePolicy = require('./policies/PrepaidMerkle');
const ComponentUpdatedPrepaidPolicy = require('./policies/Prepaid');
const ComponentUpdatedUnique = require('./Unique');

module.exports = {
  ...buildingModules,
  ...inventoryLogistics,
  ...prospecting,
  ComponentUpdatedMission,
  ComponentUpdatedAsteroidSale,
  ComponentUpdatedBuilding,
  ComponentUpdatedCelestial,
  ComponentUpdatedControl,
  ComponentUpdatedCrew,
  ComponentUpdatedCrewV1,
  ComponentUpdatedCrewmate,
  ComponentUpdatedDelivery,
  ComponentUpdatedDeposit,
  ComponentUpdatedDock,
  ComponentUpdatedDryDock,
  ComponentUpdatedExchange,
  ComponentUpdatedExtractor,
  ComponentUpdatedInventory,
  ComponentUpdatedLocation,
  ComponentUpdatedName,
  ComponentUpdatedOrbit,
  ComponentUpdatedOrder,
  ComponentUpdatedPrivateSale,
  ComponentUpdatedProcessor,
  ComponentUpdatedProcessorV1,
  ComponentUpdatedShip,
  ComponentUpdatedStation,
  ComponentUpdatedStarterPack,
  ComponentUpdatedStarterPackBuildingFunding,
  ComponentUpdatedStarterPackLotLease,
  ComponentUpdatedContractAgreement,
  ComponentUpdatedPrepaidAgreement,
  ComponentUpdatedPrepaidAgreementAuction,
  ComponentUpdatedWhitelistAgreement,
  ComponentUpdatedContractPolicy,
  ComponentUpdatedPrepaidAgreementAuctionSet,
  ComponentUpdatedPrepaidPolicy,
  ComponentUpdatedPrepaidMerklePolicy,
  ComponentUpdatedPublicPolicy,
  ComponentUpdatedUnique
};
