import { getStrategicRefuelQuote, getTravelCapabilities, getWorldDistance } from './campaignTravel';
import type { CampaignShip } from './campaignShips';
import type { OperationalState } from './campaignOperations';
import { getLogisticsCapabilities } from './campaignOperations';
import type { SystemId } from './campaign';

export interface SupplyWorld {
  id: SystemId;
  x: number;
  y: number;
}

export type LogisticsLoadQuote =
  | { ok: true; amount: number; stockBefore: number; stockAfter: number; cost: { credits: number; minerals: number } }
  | { ok: false; reason: 'NO_LOGISTICS_MODULE' | 'IN_TRANSIT' | 'NOT_AT_OWN_COLONY' | 'STOCK_FULL' };

export type FieldSupplyQuote =
  | { ok: true; amount: number; stockAfter: number; rateRemaining: number; targetFuelAfter: number }
  | { ok: false; reason: 'NO_LOGISTICS_MODULE' | 'SAME_SHIP' | 'DIFFERENT_FACTION' | 'IN_TRANSIT' | 'OUT_OF_RANGE' |
    'NO_STOCK' | 'RATE_EXHAUSTED' | 'TARGET_FULL' };

export function getLogisticsLoadQuote(ship: CampaignShip, operation: OperationalState, atOwnColony: boolean): LogisticsLoadQuote {
  const capabilities = getLogisticsCapabilities(ship.design);
  if (capabilities.stockCapacity === 0) return { ok: false, reason: 'NO_LOGISTICS_MODULE' };
  if (ship.transit) return { ok: false, reason: 'IN_TRANSIT' };
  if (!atOwnColony) return { ok: false, reason: 'NOT_AT_OWN_COLONY' };
  if (operation.logisticsStock >= capabilities.stockCapacity) return { ok: false, reason: 'STOCK_FULL' };
  const quote = getStrategicRefuelQuote(operation.logisticsStock, capabilities.stockCapacity);
  return { ok: true, amount: quote.amount, stockBefore: operation.logisticsStock,
    stockAfter: capabilities.stockCapacity, cost: quote.cost };
}

export function getFieldSupplyQuote(source: CampaignShip, sourceOperation: OperationalState,
  target: CampaignShip, worlds: readonly SupplyWorld[]): FieldSupplyQuote {
  if (source.id === target.id) return { ok: false, reason: 'SAME_SHIP' };
  const capabilities = getLogisticsCapabilities(source.design);
  if (capabilities.stockCapacity === 0) return { ok: false, reason: 'NO_LOGISTICS_MODULE' };
  if (source.transit || target.transit) return { ok: false, reason: 'IN_TRANSIT' };
  if (source.factionId !== target.factionId) return { ok: false, reason: 'DIFFERENT_FACTION' };
  if (source.systemId !== target.systemId &&
    getWorldDistance(worlds, source.systemId, target.systemId) > capabilities.range) {
    return { ok: false, reason: 'OUT_OF_RANGE' };
  }
  if (sourceOperation.logisticsStock <= 0) return { ok: false, reason: 'NO_STOCK' };
  const rateRemaining = capabilities.transferRate - sourceOperation.logisticsUsedThisTurn;
  if (rateRemaining <= 0) return { ok: false, reason: 'RATE_EXHAUSTED' };
  const targetCapacity = getTravelCapabilities(target.design.strategicEquipment).fuelCapacity;
  const missing = targetCapacity - target.fuel;
  if (missing <= 0) return { ok: false, reason: 'TARGET_FULL' };
  const amount = Math.min(sourceOperation.logisticsStock, rateRemaining, missing);
  return { ok: true, amount, stockAfter: sourceOperation.logisticsStock - amount,
    rateRemaining: rateRemaining - amount, targetFuelAfter: target.fuel + amount };
}

