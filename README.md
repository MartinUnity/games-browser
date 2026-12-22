# games-browser

A collection of small browser games. Each game lives in its own folder (historical `gameN/` numbering; the newest
is `game25/`), is
written in vanilla JS with canvas + Web Audio, and needs no build step or
server — just open the game's `index.html` (or the root `index.html` for the
landing page).

| Game | Folder | What it is |
|---|---|---|
| **Neon Breaker** | [`game1/`](game1/) | Neon arcade brick breaker |
| **Starfall** | [`game2/`](game2/) | Vertical space shooter — 8 stages, bosses, bombs, combos |
| **Grim Delve** | [`game3/`](game3/) | Dark-fantasy dungeon crawler — 10 floors, 10 bosses, crypt shop |
| **Bastion** | [`game4/`](game4/) | Circuit-board tower defense — 4 tower types, 12 waves, 2 bosses |
| **Bubble Caverns** | [`game5/`](game5/) | Bubble-spitting dino platformer — 10 caves, monster traps, chain pops |
| **Void Surge** | [`game6/`](game6/) | Neon twin-stick survival shooter — 10 levels, 10 bosses, gem shop |
| **Neon Viper** | [`game7/`](game7/) | Neon grid snake — 9 circuits, hunter AI, power-ups, den shop, boss |
| **Frostfall** | [`game8/`](game8/) | Neon gravity ice-shooter — 9 caverns, crystal physics, power-ups, Glacial Core boss |
| **Rift Runner** | [`game9/`](game9/) | Neon canyon flyer — 6 sectors, thrust and fuel, drones, upgrades, Rift Warden boss |
| **Neon Drift** | [`game10/`](game10/) | Thrust-and-fire Asteroids — 10 waves of splitting rocks, power-ups, 2 titans |
| **Hollow Pulse** | [`game11/`](game11/) | Neon bullet-hell dodging — 8 spell cards, graze scoring, bombs |
| **Trajectory Strike** | [`game12/`](game12/) | Artillery-style shooter — aim, shoot, and let gravity do the rest |
| **Neon Tether** | [`game13/`](game13/) | Gravity-swing tether platformer — hook pegs, swing across lava, reach the flag |
| **Neon Flip** | [`game14/`](game14/) | Gravity-flipping neon runner — 8 levels, spinning hazards, orbs, the Core |
| **Neon Frontier** | [`game15/`](game15/) | Neon territory-claiming grid — close loops to fence ground, dodge void-walkers, bomb the Core Reaper |
| **Neon Pinball** | [`game16/`](game16/) | Neon arcade pinball — 5 tables, bumpers, targets, bonus orbs, score multiplier |
| **Neon Chomp** | [`game17/`](game17/) | Neon maze chomper — clear the pellets, dodge four ghost programs, power-pellet chain eating |
| **Neon Cascade** | [`game18/`](game18/) | Neon block stacker — 9 wells, wall kicks, hold, T-spins, surges, boss wells |
| **Neon Bomber** | [`game19/`](game19/) | Neon grid bomber — 9 grids, chain blasts, five power-ups, the Core Warden, 2-player versus |
| **Neon Lander** | [`game20/`](game20/) | Neon lunar lander — 9 landing sites, fuel management, gravity, wind, moving pads |
| **Neon Sentinel** | [`game21/`](game21/) | Neon missile-command defense — 9 waves, MIRVs, dodging seekers, smart bombs, the Core Carrier |
| **Neon Rink** | [`game22/`](game22/) | Neon air hockey — 9-rival ladder, ice currents, golden-goal overtime, 2-player versus |
| **Dragon's Bane** | [`game23/`](game23/) | Open-world RPG — seeded tile world, turn-based combat, leveling, inns and a gear shop, caves, tiered monsters, a scaling Dragon Lord |
| **Neon Nonogram** | [`game24/`](game24/) | Neon picross logic puzzle — fill cells based on clues to reveal hidden pictures, 12 puzzles from 5x5 to 15x15 |
| **Neon Beat** | [`game25/`](game25/) | Four-lane neon rhythm game — procedural synthwave tracks synthesized live with Web Audio, hit exactly what you hear, combos, grades, HP bar, drop-in bonus tracks |

Each game folder contains its own `README.md` with controls, gameplay and
credits. Games that share music tracks reference them from the top-level
`assets/audio/` folder. See [`AGENTS.md`](AGENTS.md) for the conventions used in this repo.
