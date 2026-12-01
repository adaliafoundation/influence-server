const { Address, Entity } = require('@influenceth/sdk');
const { shortString } = require('starknet');
const { camelCase } = require('lodash');
const types = require('@influenceth/sdk/contracts/components');

const COMPONENTS = {
  InventoryLogistics: { type: 'inventory_logistics::InventoryLogistics', path: 2 },
  LogisticsProduct: { type: 'logistics_product::LogisticsProduct', path: 3 },
  PendingFood: { type: 'pending_food::PendingFood', path: 1 },
  LogisticsApproval: { type: 'logistics_approval::LogisticsApproval', path: 1 }
};
const integer = (value) => {
  const result = Number(BigInt(value));
  if (!Number.isSafeInteger(result) || result < 0) throw new Error('Unsafe inventory integer');
  return result;
};
const entity = (value) => {
  const unpacked = Entity.unpackEntity(BigInt(value).toString());
  if (!Number.isSafeInteger(unpacked.id) || unpacked.id <= 0) throw new Error('Invalid inventory entity');
  return { label: unpacked.label, id: unpacked.id };
};
const decodeComponent = (name, event) => {
  const definition = COMPONENTS[name];
  const shape = types[`influence::components::${definition?.type}`];
  if (!shape || Number(event.data[0]) !== definition.path
    || event.data.length !== 1 + definition.path + shape.members.length) {
    throw new Error(`Invalid ${name} component payload`);
  }
  const path = event.data.slice(1, 1 + definition.path);
  const values = event.data.slice(1 + definition.path);
  const data = Object.fromEntries(shape.members.map((member, index) => {
    const value = values[index];
    let decoded;
    if (member.name === 'account') decoded = Address.toStandard(`0x${BigInt(value).toString(16)}`, 'starknet');
    else if (member.name === 'active') {
      if (![0n, 1n].includes(BigInt(value))) throw new Error('Invalid approval flag');
      decoded = BigInt(value) === 1n;
    } else if (['transaction_hash', 'max_delay', 'delay'].includes(member.name)) decoded = BigInt(value).toString();
    else decoded = integer(value);
    return [camelCase(member.name), decoded];
  }));
  if (name === 'LogisticsApproval') {
    return { key: shortString.decodeShortString(`0x${BigInt(path[0]).toString(16)}`), ...data };
  }
  return {
    entity: entity(path[0]),
    ...(definition.path > 1 ? { slot: integer(path[1]) } : {}),
    ...(definition.path > 2 ? { product: integer(path[2]) } : {}),
    ...data
  };
};

const decodeAccounting = (event) => {
  const component = shortString.decodeShortString(`0x${BigInt(event.data[0]).toString(16)}`);
  const length = component === 'Order' ? 7 : 2;
  if (!['Order', 'Processor', 'Extractor'].includes(component) || integer(event.data[1]) !== length
    || event.data.length !== length + 2) throw new Error('Invalid inventory accounting marker');
  const path = event.data.slice(2);
  const scope = component === 'Order' ? {
    crew: entity(path[0]),
    entity: entity(path[1]),
    orderType: integer(path[2]),
    product: integer(path[3]),
    price: integer(path[4]),
    storage: entity(path[5]),
    storageSlot: integer(path[6])
  } : { entity: entity(path[0]), slot: integer(path[1]) };
  return { component, scope };
};

module.exports = { COMPONENTS, decodeComponent, decodeAccounting };
