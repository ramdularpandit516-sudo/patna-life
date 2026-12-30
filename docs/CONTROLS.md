# Controls

| Input | On foot | In a vehicle |
| --- | --- | --- |
| `W A S D` / Arrow keys | Move | Accelerate / brake / steer |
| Mouse (click canvas to capture) | Look around | Look around |
| `Shift` | Sprint | — |
| `Space` | Jump | Handbrake |
| `E` | Interact: talk to NPCs, open shops, use shopkeepers, enter public buildings/doors, sit/stand at benches & seats, use ticket counter / chai stall / HR desk / office desk / laptop / court hearing / hospital reception / dhaba kitchen / jail gate & bail counter, start work tasks | — |
| `F` | Enter nearest vehicle | Exit vehicle |
| `H` | — | Horn |
| `L` | — | Toggle headlights |
| `R` | Punch the nearest NPC in front (combat). Ambient NPCs stagger/flee; named NPCs count as assault → wanted level rises. Raises combat skill. | — |
| `Tab` | Open/close Phone | Open/close Phone |
| `M` | World map | World map |
| `V` | Toggle first / third-person camera | Toggle camera |
| `P` / `Esc` | Pause / close overlays | Pause / close overlays |

## Phone tabs

`💼 Work · 📖 Story · ⚖️ Case · 🏠 Ghar · 🏦 Bank · 🎒 Bag · 🗺️ Map · 👥 Co-op · ⚙️ Settings`

- **Work** — current profession, active shift, job list, and the freelance laptop task button.
- **Story** — 5-chapter story checklist, skills (Comms / Tech / Combat / Fitness) and ending replay button.
- **Case** — wanted stars, jail countdown, open case (bail / fine / hearing state), one-click **Pay bail** and
  **Pay fine**, and case history.
- **Ghar** — housing, rent/buy, owned homes, decor.
- **Bank** — balance, deposit / withdraw.
- **Bag** — inventory, vehicles (locate / sell), items.
- **Map** — Patna map with discovered landmarks.
- **Co-op** — create/join a room with a code over MQTT.
- **Settings** — language (English/हिंदी), graphics preset (Low/Medium/High/Auto), volume, controls, replay tutorial,
  reset save.

## Auto rickshaw rides

Walk to the auto stand near Patna Junction (or any parked auto/rickshaw), press `E`, choose one of the 8 real
destinations, then press **Pay ₹…** or **Refuse**:

- **Pay** — requires enough cash + bank; fare is deducted via the `payFare` state action; the rickshaw drives along
  the real OSM road graph to the destination; camera follows the ride; player is restored on arrival.
- **Refuse** — no money changes hands, Auto Bhai says "No money? Walk it then, bhaiya!" and moves on.

The quote in the modal is an estimate (straight-line distance × 1.34) priced at ₹30 base + ₹5.5 per 100 m,
rounded to the nearest ₹5; after 22:00 (before 05:00) there is a night surcharge (+₹10 and +₹1.2 per 100 m).
The actual ride follows the real OSM road graph to the drop point via A* pathfinding. The fare is charged when
you press **Pay**, not when you arrive; refusing never costs anything. Remember the auto rickshaw stays at the
drop point afterwards, so you can hail it there again.

## Crime, police & jail flow

1. **Get wanted:** grab cash at a shopkeeper counter (theft, +₹150, wanted +1, 25 s cooldown) or punch a named NPC
   (`R`, assault, wanted +1, 15 s cooldown). Ambient NPC hits raise combat skill only (no wanted level).
2. **Arrest:** walk within ~13 m of the police officer at Patna Police Station for ~2.2 s (warning first), or
   press `E` at the FIR desk inside the police station to surrender. A case is opened with bail, fine and sentence.
3. **Hearing (optional but saves 25% fine):** Patna Civil Court, 10:00–17:00, press `E` at the hearing spot.
4. **Resolve:** Phone → Case → **Pay bail** (immediate release), or after a hearing **Pay fine**, or wait out the
   sentence (`30 s × wanted`) and use the jail gate. Everything is logged in case history.

## Public buildings (opening hours)

| Building | Location area | Hours | Interiors / actions |
| --- | --- | --- | --- |
| Patna Junction waiting hall | Patna Junction | 00–24 | sit on benches, ₹10 platform ticket, ₹15 cutting chai, exit door |
| Patna Police Station | near Gandhi Maidan | 00–24 | FIR/surrender, lock-up entry |
| PMCH Hospital | PMCH / Ashok Rajpath area | 00–24 | ₹150 treatment → health 100, energy +30, +30 min |
| Patna College | Ashok Rajpath | 07–21 | communication class ₹150 (+36 XP), tech class ₹200 (+36 XP) |
| Patna Civil Court | Civil Court area | 10–17 | court hearing (fine −25 %) |
| Patna Techworks | Boring Road | 09–19 | HR interview, office desk shift, freelance laptop |
| Litti-Chokha Rasoi (dhaba) | near Gandhi Maidan | 08–23 | ₹120 litti-chokha thali (+60 energy, +10 health) |
| Bailey Road Mall | Bailey Road | 10–21 | fashion store, electronics store (real shop UI) |
| Maidan training corners | Gandhi Maidan | 00–24 | fitness drill (free, +24 XP), akhara sparring ₹100 (+32 XP) |
