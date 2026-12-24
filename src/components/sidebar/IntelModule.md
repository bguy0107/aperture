## IntelModule

**Purpose:** Shows selected-system read-side intel from sovereignty/FW tables and third-party integrations.
**File:** `src/components/sidebar/IntelModule.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| mapId | string | yes | Passed to `PilotLookup` |
| system | MapSystemNode \| null | yes | Currently selected system, or null when nothing is selected |
| intel | SystemIntelSummary \| undefined | no | Read-side intel keyed by the selected system id |
| systems | MapSystemNode[] | yes | Every system on the map, passed to `PilotLookup` |
| connections | MapConnectionEdge[] | yes | Every connection on the map, passed to `PilotLookup` |
| homeMapSystemId | string \| null | yes | The map's Home, passed to `PilotLookup` |
| pilots | MapPilot[] | yes | Every pilot reported on the map, passed to `PilotLookup` |
| onPilotEvents | (payloads: MapEventPayload[]) => void | yes | Applies the events `PilotLookup` commits |

### Renders
Compact sidebar card split into two equal columns. Left: system metadata, sovereignty, faction warfare, incursion, EVE-Scout hits, and external links for the selected system. Right: `PilotLookup`, the pilots reported in the selected system's chain. Recent kills live in the separate `SystemKillboardModule`, not here.

### Behaviour & Interactions
- With no system selected, both columns prompt the user to select one.
- Missing external data renders an empty state instead of blocking the map.
- External links open in a new tab.
- The system-meta block shows the W-space anomaly effect (when set) as a colour swatch (`systemEffectColor`) + friendly name (`systemEffectName`), not the raw `effect` key.
- **Security** shows the numeric `trueSec` (e.g. `0.4`) colour-coded by `trueSecColor` for k-space; for WH/Pochven/Abyssal (no `trueSec`) it shows the `security` label coloured by `systemClassColor`.
- **Sovereignty / FW** prefer the resolved entity name (alliance → corp → faction precedence for sov), falling back to `Alliance <id>` / `Faction <id>` only until the name cache warms.
- **Incursion** block renders only when the selected system is in an active incursion; shows faction, state, influence %, a `Staging` marker for the staging system, and `Boss spawned` when `has_boss`.

### Depends On
- `PilotLookup` - pilots listed per chain, with zKillboard links.
- `SystemIntelSummary` - server-computed view model from `src/lib/map/intel.ts`.
- `@/lib/eve/systemEffects` (`systemEffectName`, `SystemEffectKey`), `@/components/map/styling` (`systemEffectColor`, `systemClassColor`, `trueSecColor`).
- `lucide-react` - external-link icon.
