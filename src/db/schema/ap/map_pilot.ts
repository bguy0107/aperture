import { bigint, bigserial, index, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { apMap } from './map';
import { apMapSystem } from './map_system';
import { universeType } from '../universe/items';

// A pilot someone reported from Local in one system on a map. The row belongs to
// the system, not to a chain: a chain is worked out from the map's connections
// when the list is shown, so rows follow their system as chains change.
export const apMapPilot = pgTable(
  'ap_map_pilot',
  {
    id: bigserial('id', { mode: 'bigint' }).primaryKey(),
    mapId: bigint('map_id', { mode: 'bigint' })
      .notNull()
      .references(() => apMap.id, { onDelete: 'cascade' }),
    mapSystemId: bigint('map_system_id', { mode: 'bigint' })
      .notNull()
      .references(() => apMapSystem.id, { onDelete: 'cascade' }),
    // Any EVE character, almost never one known to this instance, so no FK.
    eveCharacterId: bigint('eve_character_id', { mode: 'bigint' }).notNull(),
    name: text('name').notNull(),
    // The ship a viewer says they are flying; null is unknown.
    shipTypeId: integer('ship_type_id').references(() => universeType.id, { onDelete: 'set null' }),
    // When a paste last named them here; `pilot-reap` removes the row a day later.
    lastReportedAt: timestamp('last_reported_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('ap_map_pilot_map_id_idx').on(t.mapId),
    uniqueIndex('ap_map_pilot_system_character_uq').on(t.mapSystemId, t.eveCharacterId),
  ],
);
