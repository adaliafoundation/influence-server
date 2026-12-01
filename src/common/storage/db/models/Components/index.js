const buildingModules = require('./BuildingModules');
const prospecting = require('./Prospecting');
const inventoryLogistics = require('./InventoryLogistics');
const MissionComponent = require('./Mission');
const AsteroidProofComponent = require('./AsteroidProof');
const AsteroidRewardComponent = require('./AsteroidReward');
const BuildingComponent = require('./Building');
const CelestialComponent = require('./Celestial');
const ContractAgreementComponent = require('./Agreements/Contract');
const ContractPolicyComponent = require('./Policies/Contract');
const ControlComponent = require('./Control');
const CrewComponent = require('./Crew');
const CrewmateComponent = require('./Crewmate');
const CrewmateRewardComponent = require('./CrewmateReward');
const DeliveryComponent = require('./Delivery');
const DepositComponent = require('./Deposit');
const DockComponent = require('./Dock');
const DryDockComponent = require('./DryDock');
const ExchangeComponent = require('./Exchange');
const ExtractorComponent = require('./Extractor');
const InternalSaleComponent = require('./InternalSale');
const InventoryComponent = require('./Inventory');
const LocationComponent = require('./Location');
const NameComponent = require('./Name');
const NftComponent = require('./Nft');
const OrderComponent = require('./Order');
const OrbitComponent = require('./Orbit');
const PrepaidAgreementComponent = require('./Agreements/Prepaid');
const PrepaidAgreementAuctionComponent = require('./Agreements/PrepaidAuction');
const PrepaidAgreementAuctionSetComponent = require('./Policies/PrepaidAuctionSet');
const PrepaidMerklePolicyComponent = require('./Policies/PrepaidMerkle');
const PrepaidPolicyComponent = require('./Policies/Prepaid');
const PrivateSaleComponent = require('./PrivateSale');
const ProcessorComponent = require('./Processor');
const PublicPolicyComponent = require('./Policies/Public');
const ShipComponent = require('./Ship');
const StationComponent = require('./Station');
const StarterPackComponent = require('./StarterPack');
const StarterPackBuildingFundingComponent = require('./StarterPackBuildingFunding');
const StarterPackCrewmateComponent = require('./StarterPackCrewmate');
const StarterPackLotLeaseComponent = require('./StarterPackLotLease');
const UseLotComponent = require('./UseLot');
const WhitelistAgreementComponent = require('./Agreements/Whitelist');
const WhitelistAccountAgreementComponent = require('./Agreements/WhitelistAccount');

module.exports = {
  ...buildingModules,
  ...prospecting,
  ...inventoryLogistics,
  MissionComponent,
  AsteroidProofComponent,
  AsteroidRewardComponent,
  BuildingComponent,
  CelestialComponent,
  ContractAgreementComponent,
  ContractPolicyComponent,
  ControlComponent,
  CrewComponent,
  CrewmateComponent,
  CrewmateRewardComponent,
  DeliveryComponent,
  DepositComponent,
  DockComponent,
  DryDockComponent,
  ExchangeComponent,
  ExtractorComponent,
  InternalSaleComponent,
  InventoryComponent,
  LocationComponent,
  NameComponent,
  NftComponent,
  OrderComponent,
  OrbitComponent,
  PrepaidAgreementComponent,
  PrepaidAgreementAuctionComponent,
  PrepaidAgreementAuctionSetComponent,
  PrepaidMerklePolicyComponent,
  PrepaidPolicyComponent,
  PrivateSaleComponent,
  ProcessorComponent,
  PublicPolicyComponent,
  ShipComponent,
  StationComponent,
  StarterPackComponent,
  StarterPackBuildingFundingComponent,
  StarterPackCrewmateComponent,
  StarterPackLotLeaseComponent,
  UseLotComponent,
  WhitelistAgreementComponent,
  WhitelistAccountAgreementComponent
};
