# Brasscap 0.5.23: sdk 0.10.11 and the Wyrm's respawn post (HOST-AUDIT HA29, lane ha29-zones)

Meta W3-DELETES "BC and MG", plan D4. Brasscap r20 (0.5.22, sdk 0.10.1) was the last engine-pinned production head whose
encounter still named `respawn`, so format could not delete `combat.encounter-respawn`. Rebuilt from origin in a fresh
clone (Jake's checkout, with his two unpushed kit commits, was not touched).

- `wildshard upgrade 0.10.11` from 0.10.1: no manual steps, check pass.
- The Dust Wyrm's fight drops `respawn` from `rows/combat/encounters.json`; `world.ts` writes its `world/waypoints`
  respawn post (`brasscap.wyrm.respawn`, (2, 0, -80), yaw 0, `encounter: 'brasscap.wyrm'`). The built
  `world/waypoints` is byte-identical to the one sdk 0.10.11 derived from `respawn`; the only product change is the
  field leaving `combat/encounters.json` (and the version and the new hero).
- Fresh hero from `wildshard dev` (the API refuses a new version with the last card).

Proof, on engine 0.1.144 (npm, the sdk's), zones-small's mossgate-compare adapted (tmp/ha29-zones/bin/bc-compare.mjs):
the old room walks 1200 ticks, wakes the Wyrm at its arena's edge and fights it, falls to a lethal env blow, stands up,
comes back, falls again, then shoots it down and plays 600 ticks on. The new room replays every input and teleport;
every body, player and flag is compared every tick at full precision, with every blow, death and flag change.

- Upgrade-only build (respawn) against the posts build, both ways, one player (3698 ticks) and two (3778): equal. Saves
  at eight ticks across the walk, the deaths and the kill restore exactly into the other and stay equal to the end.
- Alone, a death is the room's (checkpoint false): the player stands where the room last saw them, as before. With a
  second player it is the fight's: they stand at the post, 0.000 m off it.
- Live r20 (sdk 0.10.1) against 0.5.23: the sdk step differs from the first death (the HA29 settle lifts the stand by
  ~1 cm); an r20 save's exact restore is refused (composed continuation), and the HA29 fallback carries flags and quests
  equal, as Pine's and Dunes' did.

## Production: 0.5.24

Staging took 0.5.23 (r21). Production needs the next version (API UP1) and a new hero (UP4): 0.5.24, the same
world, hero recaptured from `wildshard dev`.
