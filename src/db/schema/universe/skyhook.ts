import { index, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { universeSystem } from './geography';

// Raidable skyhooks from ESI (`/skyhooks/raidable`), full-replaced every ~5 min
// by the `skyhook-refresh` job. The feed lists only skyhooks whose theft window
// is open or opens shortly, so a skyhook missing here is not proof it is absent.
export const universeRaidableSkyhook = pgTable(
  'universe_raidable_skyhook',
  {
    planetId: integer('planet_id').primaryKey(),
    systemId: integer('system_id')
      .notNull()
      .references(() => universeSystem.id, { onDelete: 'cascade' }),
    raidableFrom: timestamp('raidable_from', { withTimezone: true }).notNull(),
    raidableUntil: timestamp('raidable_until', { withTimezone: true }).notNull(),
  },
  (t) => [index('universe_raidable_skyhook_system_id_idx').on(t.systemId)],
);

// Planet names and types, looked up from ESI the first time a planet shows up in
// the skyhook feed. Both are immutable, so a row is never re-fetched.
export const universePlanet = pgTable('universe_planet', {
  id: integer('id').primaryKey(),
  systemId: integer('system_id')
    .notNull()
    .references(() => universeSystem.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  typeId: integer('type_id').notNull(),
});
