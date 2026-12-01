const { CallData } = require('starknet');
const { Address, Entity } = require('@influenceth/sdk');
const { camelCase } = require('lodash');
const components = require('@influenceth/sdk/contracts/components');
const events = require('@influenceth/sdk/contracts/events');
const types = require('@influenceth/sdk/contracts/types');

const COMPONENTS = {
  BuildingModules: { type: 'building_modules::BuildingModules', path: 1 },
  BuildingModule: { type: 'building_module::BuildingModule', path: 2 },
  ModuleInstallation: { type: 'module_installation::ModuleInstallation', path: 1 }
};
const integer = (value) => {
  const number = Number(BigInt(value));
  if (!Number.isSafeInteger(number) || number < 0) throw new Error('Unsafe module integer');
  return number;
};
const decodeComponent = (name, event) => {
  const definition = COMPONENTS[name];
  const shape = components[`influence::components::${definition?.type}`];
  if (!shape || Number(event.data[0]) !== definition.path
    || event.data.length !== 1 + definition.path + shape.members.length) {
    throw new Error(`Invalid ${name} component payload`);
  }
  const subject = Entity.unpackEntity(BigInt(event.data[1]).toString());
  if (subject.label !== Entity.IDS.BUILDING || !Number.isSafeInteger(subject.id) || subject.id <= 0) {
    throw new Error('Invalid module building');
  }
  const values = event.data.slice(1 + definition.path);
  const data = Object.fromEntries(shape.members.map((member, index) => {
    const value = values[index];
    if (member.name === 'virtual') {
      if (![0n, 1n].includes(BigInt(value))) throw new Error('Invalid virtual module flag');
      return ['virtual', BigInt(value) === 1n];
    }
    const decoded = ['nonce', 'operation_id'].includes(member.name) ? BigInt(value).toString() : integer(value);
    return [camelCase(member.name), decoded];
  }));
  return {
    entity: { label: subject.label, id: subject.id },
    ...(definition.path === 2 ? { slot: integer(event.data[2]) } : {}),
    ...data
  };
};
const normalize = (value, key) => {
  if (typeof value === 'bigint') {
    if (key === 'caller') return Address.toStandard(`0x${value.toString(16)}`, 'starknet');
    if (key === 'operation_id') return value.toString();
    return integer(value);
  }
  if (Array.isArray(value)) return value.map((item) => normalize(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [camelCase(name), normalize(item, name)]));
  }
  return value;
};
const decoders = new Map();
const decodeEvent = (name, event) => {
  if (!decoders.has(name)) {
    const shape = events[name];
    if (!shape) throw new Error(`Missing module integration event: ${name}`);
    const eventType = {
      type: 'struct',
      name: 'ModuleEvent',
      members: shape.members.map(({ name: key, type }) => ({ name: key, type }))
    };
    decoders.set(name, new CallData([...Object.values(types), eventType, {
      type: 'function', name: 'decode', inputs: [], outputs: [{ type: 'ModuleEvent' }], state_mutability: 'view'
    }]));
  }
  return normalize(decoders.get(name).parse('decode', event.data));
};
module.exports = { COMPONENTS, decodeComponent, decodeEvent };
