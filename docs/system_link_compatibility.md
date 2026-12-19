# System Link compatibility

System Link connects two or more Macs running XenNative on the same local
network, recreating the wired LAN multiplayer of Xbox 360 consoles. On this
page you'll find the titles we have put through that test and the outcome of
each run. For single-Mac compatibility and performance, see the
[game compatibility list](compatibility.md).

## How these games are tested

- **Real Mac-to-Mac sessions.** We link two or more separate Macs on our home
  network, since that reflects how people actually play. Two copies on one
  Mac also work, but we reserve that setup for a quick side check.
- **Hosting both ways.** Every Mac gets a turn as host while another locates
  the lobby in the game's System Link browser and joins it.
- **Recorded input.** A saved controller sequence drives both Macs. We count a
  title as working when both reach the same lobby and the match begins on
  each.
- **Test Macs:**
  - an M4 Mac mini and an M5 Max Mac Studio (wired);
  - an M1 Max MacBook Pro (Wi-Fi and wired);
  - an M4 Pro MacBook Pro (Wi-Fi).

## Results

| Game | Title ID | Mode tested | Players | Result | Tested | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Halo 3 | 4D5307E6 | Custom Games, Slayer | 2 Macs | Works | Dec 1, 2026 | Mac mini and Mac Studio, each hosting in turn; also Mac Studio hosting with the M1 Max joining. Re-tested with games kept apart: M1 Max hosting with the Mac Studio joining, and alongside a Halo Wars match on two other Macs (Dec 1, 2026) |
| Halo 3: ODST (Disc 1) | 4D530877 | Firefight | 2 Macs | Works | Dec 1, 2026 | Mac mini and Mac Studio, each hosting in turn; also M4 Pro (Wi-Fi) hosting with the Mac Studio joining. Re-tested with games kept apart: Mac Studio hosting with the M4 Pro joining (Dec 1, 2026) |
| Halo: Reach | 4D53085B | Custom Game, Slayer | 2 Macs | Works | Dec 1, 2026 | Mac Studio and Mac mini, each hosting in turn. The first join attempt works. Re-tested with games kept apart: Mac Studio hosting with the Mac mini joining, and the reverse (Dec 1, 2026) |
| Gears of War | 4D5307D5 | Versus, Gridlock | 2 Macs | Works | Dec 1, 2026 | Mac mini and Mac Studio, each hosting in turn; also M1 Max hosting with the M4 Pro (Wi-Fi) joining. Re-tested with games kept apart: Mac Studio hosting with the M4 Pro joining (the Studio, on Wi-Fi and Ethernet, listed once), and M1 Max hosting with the M4 Pro joining (Dec 1, 2026) |
| Gears of War 2 | 4D53082D | Multiplayer, Warzone | 2 Macs | Works | Dec 1, 2026 | Mac Studio and M4 Pro (Wi-Fi), each hosting in turn; also Mac Studio hosting with the Mac mini joining. Re-tested with games kept apart: M1 Max (Wi-Fi and Ethernet) hosting with the Mac mini joining; listed once (Dec 1, 2026) |
| Gears of War 3 | 4D5308AB | Versus, Team Deathmatch (Private) | 2 Macs | Works | Dec 1, 2026 | Mac mini and Mac Studio, each hosting in turn; also M4 Pro (Wi-Fi) hosting with the M1 Max joining. Re-tested with games kept apart: M1 Max (Wi-Fi and Ethernet) hosting with the Mac Studio joining; listed once (Dec 1, 2026) |
| Halo Wars | 4D530808 | System Link, 1v1 on Blood Gulch | 2 Macs | Works | Dec 1, 2026 | Mac Studio and M4 Pro (Wi-Fi), each hosting in turn; also M1 Max hosting with the Mac Studio joining. No desync seen. Re-tested with games kept apart: Mac Studio hosting with the M1 Max joining, M1 Max hosting with the M4 Pro joining next to a Halo 3 match, and Mac Studio hosting with the M4 Pro joining while a Halo 3 copy browsed (Dec 1, 2026) |
| Call of Duty 4: Modern Warfare | 415607E6 | Team Deathmatch, Backlot | 2 Macs | Works | Dec 1, 2026 | Mac mini and M4 Pro (Wi-Fi), each hosting in turn; also Mac mini hosting with the Mac Studio joining. The joining Mac drops into the match in progress. Re-tested with games kept apart: Mac Studio hosting with the Mac mini joining (Dec 1, 2026) |
| Call of Duty: Modern Warfare 2 | 41560817 | Team Deathmatch, Afghan | 2 Macs | Works | Dec 1, 2026 | Mac Studio and M4 Pro (Wi-Fi), each hosting in turn; also Mac mini hosting with the M4 Pro joining. The joining Mac drops into the match in progress. Re-tested with games kept apart: M4 Pro hosting with the Mac Studio joining (Dec 1, 2026) |
| Call of Duty: Black Ops | 41560855 | Team Deathmatch, Array | 2 Macs | Works | Dec 1, 2026 | Mac mini and Mac Studio, each hosting in turn; also M4 Pro (Wi-Fi) hosting with the Mac mini joining. The host's game shows in the list once its match has started; the joining Mac drops into the match in progress. Re-tested with games kept apart: Mac mini hosting with the M4 Pro joining (Dec 1, 2026) |
| Perfect Dark Zero | 4D5307D3 | Combat Arena, Deathmatch | 2 Macs | Works | Dec 1, 2026 | Mac Studio and Mac mini, each hosting in turn; also Mac mini hosting with the M4 Pro (Wi-Fi) joining. Re-tested with games kept apart: M4 Pro hosting with the Mac mini joining (Dec 1, 2026) |
| Left 4 Dead 2 | 454108D4 | Campaign (co-op), Dead Center; also Versus, Survival and Scavenge | 2–4 Macs | Works | Dec 2, 2026 | Mac mini and Mac Studio, each hosting the campaign in turn. Four Macs played the campaign together (Mac mini hosting; Mac Studio, M1 Max and M4 Pro joining), and three Macs with the M4 Pro (Wi-Fi) hosting. Versus (M1 Max hosting, Mac mini joining), Survival (Mac Studio hosting, Mac mini joining) and Scavenge (Mac mini hosting, Mac Studio joining) also started on both Macs. Survival after another map in the same session stayed on its loading screen until a later fix (Dec 4, 2026); it now loads every time |
| Forza Motorsport 2 | 4D5307EA | Multiplayer, System Link race (Tsukuba Short) | 2–3 Macs | Works | Dec 2, 2026 | Mac Studio hosting with the M1 Max joining, and Mac mini hosting with the M1 Max joining: both in the lobby, both ready, and the race starts on both with the other car on track. Three Macs: Mac Studio hosting with the Mac mini and the M1 Max joining, all three in the lobby and the race. Before a later fix (Dec 2) the joining Mac saw the race in the list but joining failed with "Game session is full or no longer available" |
| Shadowrun | 4D5307D6 | Private Match, System Link | 2 Macs | Partial | Dec 2, 2026 | The joining Mac gets into the host's lobby, but its Race and Ready options stay greyed out, and when the host launches, the match starts without it (Mac mini hosting with the Mac Studio joining; Mac Studio hosting with the Mac mini or the M1 Max joining). A profile that has never played Shadowrun's training is asked about it when it opens Private Match |
| Far Cry 2 | 55530810 | LAN, Deathmatch on Dirty Work | 2–3 Macs | Works | Dec 2, 2026 | Mac Studio and Mac mini, each hosting in turn; also M1 Max hosting with the Mac Studio or the Mac mini joining. Three Macs: Mac mini hosting, Mac Studio and M1 Max joining (see below). Needed a later fix: before it the joining Mac saw the match but got "Cannot join this match at this time" |
| Project Gotham Racing 3 | 4D5307D1 | Playtime, Play Using System Link, Street Race in Tokyo | 2–3 Macs | Works | Dec 2, 2026 | M1 Max and Mac mini, each hosting in turn. Three Macs: Mac Studio hosting, Mac mini and M1 Max joining (see below) |
| Portal 2 | 45410912 | Play Cooperative Game, Play System Link (co-op) | 2 Macs | Works | Dec 2, 2026 | Mac mini and M1 Max, each hosting in turn; also M1 Max hosting with the Mac Studio joining. Co-op is for two players |
| Gears of War: Judgment | 4D530A26 | Versus, Private, Team Deathmatch on Gondola | 2 Macs | Works | Dec 2, 2026 | Mac mini and M1 Max, each hosting in turn. A profile that has never played Judgment first answers "New to Gears of War?" and a brightness screen |
| Enemy Territory: Quake Wars | 415607DF | System Link, Objective on Area 22 | 2 Macs | Works | Dec 2, 2026 | Mac mini and M1 Max, each hosting in turn. Every player presses Ready Up before the host can start |
| Frontlines: Fuel of War | 545107D8 | System Link, Frontlines on Gnaw | 2 Macs | Works | Dec 2, 2026 | Mac mini and M1 Max, each hosting in turn. The host's game starts at once; a joining player arrives in the round in progress |
| Crackdown | 4D5307DC | Campaign, Play Now - Co-op, Host/Join System Link Game | 2 Macs | Works | Dec 2, 2026 | Mac mini and M1 Max, each hosting in turn; both agents play together in the Agency. Co-op is for two players. Needed a later fix: before it the host waited forever for the other player |
| Blur | 41560845 | Multiplayer, System Link, Skirmish Racing | 2 Macs | Works | Dec 2, 2026 | M1 Max hosting with the Mac mini joining; both raced at Brighton. Tested by hand only (once): our scripted route doesn't get through the game's start-up screens reliably yet |
| Ghost Recon Advanced Warfighter | 555307D5 | Multiplayer, System Link, Team Elimination on Desert Gulch | 2 Macs | Works | Dec 4, 2026 | Mac Studio and Mac mini, each hosting in turn: the joining Mac lists the host's game, joins the pregame lobby (2/8 players), and once both are ready the lobby counts down and the match starts on both. System Link is under Multiplayer, which restarts the game into its multiplayer program; then Identity Setup (A to join, A to continue) and the game list, where Y creates a game. The Dec 2 "Doesn't work" came from our test route, which picked Local Play after that restart, not from XenNative |
| Call of Duty 3 | 415607E1 | Multiplayer, System Link, War on Merville | 2 Macs | Works | Dec 5, 2026 | Mac Studio hosting with the M4 Pro joining; both in the match, each listed on the other's scoreboard. Tested by hand only (once, one direction). The joining Mac's match list rated the host 5 stars. Under Multiplayer › System Link, Select Players asks for Ready and Play Game before the System Link menu |
| Call of Duty: Modern Warfare 3 | 415608CB | System Link, Team Deathmatch on Seatown | 2 Macs | Works | Dec 5, 2026 | Mac Studio hosting with the M4 Pro joining; both on the scoreboard. Tested by hand only (once, one direction). As in Modern Warfare 2, the host's game is listed once its match has started (press Refresh) and the joining Mac drops into the match in progress |
| Call of Duty: Black Ops II | 415608C3 | System Link, Team Deathmatch on Aftermath | 2 Macs | Works | Dec 5, 2026 | Mac Studio hosting with the M4 Pro joining; both in the lobby (2 Players), then both in the match and on the scoreboard. Tested by hand only (once, one direction). Unlike Black Ops, the host's lobby is listed before the match starts |
| Halo 3: ODST (Disc 2) | 4D5307E6 | Custom Games, Slayer on Last Resort | 2 Macs | Works | Dec 5, 2026 | Disc 2 is Halo 3 Mythic and reports Halo 3's title ID. Mac Studio hosting with the M4 Pro joining: listed, joined the lobby (2 Players), both in the match. Tested by hand; a scripted re-run got the M4 Pro into the lobby, but the Mac Studio dropped off the network as the match started, so it doesn't count |
| Crysis 2 | 454108E3 | Multiplayer | – | Can't test | Dec 2, 2026 | Multiplayer asks you to sign in to Xbox LIVE first, so its System Link games can't be reached with an offline profile |
| Full Auto | 534507D5 | Xbox LIVE | – | Can't test | Dec 2, 2026 | The only network option asks you to sign in to Xbox LIVE first; Head-to-Head is split-screen on one Mac |
| Halo 4 | 4D530919 | Infinity, War Games | – | Can't test | Dec 2, 2026 | War Games needs the multiplayer content from Disc 2 installed first |
| Ridge Racer 6 | 4E4D07D3 | – | – | No System Link | Dec 2, 2026 | Online Battle needs Xbox LIVE; Multi Battle is split-screen on one Mac |
| F.E.A.R. | 565507D9 | – | – | No System Link | Dec 2, 2026 | The menu has Campaign, Instant Action and Xbox Live only |
| Burnout Revenge | 454107DC | – | – | No System Link | Dec 2, 2026 | The menu has World Tour, Xbox LIVE and a split-screen Multiplayer; no System Link option was found |
| Lost Planet: Extreme Condition | 434307D3 | – | – | Can't test | Dec 5, 2026 | Online Battle, the menu with its network games, is greyed out with an offline profile and can't be selected |
| FlatOut: Ultimate Carnage | 454D07D2 | – | – | No System Link | Dec 5, 2026 | The menu has Xbox LIVE (needs signing in to Xbox LIVE) and Party Mode (players take turns on one Mac); no System Link option |
| Need for Speed: Carbon | 454107EC | – | – | No System Link | Dec 5, 2026 | Custom Match and Quick Match need Xbox LIVE ("Cannot connect to Xbox Live!"); no System Link option |

### More than two Macs, one Mac, and long matches

- **Three Macs, Halo 3:** this succeeded twice, each time with the Custom
  Games lobby listing 3 players and Slayer starting on all three. In the
  first run a Mac Studio hosted while a Mac mini and an M4 Pro (Wi-Fi)
  joined; in the second a Mac mini hosted while a Mac Studio and an M1 Max
  joined (Dec 1, 2026).
- **Two games at once:** a Halo 3 match (Mac mini hosting, Mac Studio
  joining) and a Halo Wars match (M1 Max hosting, M4 Pro joining) ran
  simultaneously on the same network. Both titles use the same network port;
  both matches started, and each Mac heard only its own game's partner
  (Dec 1, 2026).
- **Three Macs again, games kept apart:** a Mac mini hosted Halo 3 with a
  Mac Studio and an M1 Max joining; the lobby showed 3 players and Slayer
  started on all three (Dec 1, 2026).
- **Four Macs, Left 4 Dead 2:** a Mac mini hosted the Dead Center campaign
  while a Mac Studio, an M1 Max and an M4 Pro (Wi-Fi) joined. All four
  players appeared in the Campaign Lobby, and every Mac displayed the other
  three players' names in-game (no computer-controlled teammates). Three
  Macs also played, with the M4 Pro hosting and a Mac Studio and an M1 Max
  joining (Dec 2, 2026).
- **Three Macs, Far Cry 2:** a Mac mini hosted a Deathmatch with a Mac
  Studio and an M1 Max joining; the lobby listed all three players, and the
  match on Dirty Work started on all three with a 3-player scoreboard
  (Dec 2, 2026).
- **Three Macs, Project Gotham Racing 3:** a Mac Studio hosted a Street Race
  with a Mac mini and an M1 Max joining; the lobby listed all three and the
  Tokyo race started on all three (Dec 2, 2026).
- **Two copies on one Mac, Halo 3:** on an M1 Max, the second copy saw only
  the first copy's game (not its own), joined it, and the Slayer match
  started in both (Dec 1, 2026).
- **A long match, Halo 3:** a Mac mini and a Mac Studio played one Slayer
  match on Last Resort for 15 minutes (with nobody moving, it ran until we
  stopped it). Both stayed connected throughout, with no "connection lost"
  message and no slowdown in traffic between them (Dec 1, 2026).

**Result key:**
- **Works:** each Mac reached the lobby and the match started.
- **Partial:** the connection succeeds, but something goes wrong; the note
  explains what.
- **Doesn't work:** the Macs cannot find or join each other.
- **Can't test:** the game supports System Link, but reaching it needs an
  Xbox LIVE sign-in or extra content; the note explains why.
- **No System Link:** the game has no System Link option.

## Things to know

- **Keep every Mac on the same XenNative version.** Each copy shares its
  System Link protocol version with the others. When the versions differ, the
  game shows a notice on join suggesting an update for both Macs, though it
  still attempts the connection by default. Builds predating the per-game
  traffic isolation change can't communicate with current builds at all: the
  games won't see one another, and the newer Mac displays a notice explaining
  the mismatch.
- **Local Network permission.** macOS requests Local Network access the first
  time XenNative uses the network. If you decline, re-enable it under
  **System Settings › Privacy & Security › Local Network**; without it, the
  Macs won't discover each other. When a System Link game can't reach the
  network because permission is off, XenNative shows a notice once per
  session that names the setting. The check only runs when a title actually
  attempts network traffic, so single-player games never encounter it.
- **A game no longer lists itself.** XenNative suppresses a Mac's own System
  Link announcements, matching console behaviour, so a title won't see or
  answer its own session. Other XenNative copies — whether on the same Mac
  or another one — remain visible.
- **Console-like network error behaviour.** When a game requests the same
  network option twice by reusing an address, it receives the same error a
  console returns.
- **When the Mac's network address changes.** Some Wi-Fi setups assign a new
  address periodically (for example with a rotating private Wi-Fi address).
  XenNative notices within a second or two, informs the other Macs it knows,
  and uses the new address the next time you host or join; no restart is
  needed. A match already in progress when the address changes may drop. The
  same applies when the network disappears and returns. Giving the Mac a
  fixed address on your router avoids the interruption.
- **Several games on one network.** Different System Link titles can share
  the same network at once, for example a Halo 3 match on two Macs and a Halo
  Wars match on two others. Each copy of XenNative forwards only its own
  game's traffic, the way consoles keep games apart.
- **A Mac using both Wi-Fi and Ethernet** appears once in game lists, like
  any other Mac.
- **Call of Duty (4, Modern Warfare 2, Modern Warfare 3, Black Ops):** the
  host's game appears in the list once its match has started and the map has
  loaded. Black Ops II lists the host's lobby before the match. If the list
  is empty, press Refresh. The joining Mac drops into the match in progress.
- **Left 4 Dead 2:** System Link games live under Play Campaign (or Play
  Versus, Play Survival, Play Scavenge) › Play With Friends. That screen lists
  the System Link lobbies on your network and refreshes on its own; press X
  to create a new lobby instead. A lobby holds 4 players (8 in Versus and
  Scavenge), and computer-controlled teammates fill any empty places. Only
  the lobby leader can start the game.
- **Forza Motorsport 2:** System Link races live under Multiplayer › System
  Link › System Link Game. The host presses Y to create a match; a joining
  Mac presses X (Search Again) until the host's race appears, joins it, then
  picks its class and car. The host's lobby shows "NO CAR!" for a player still
  choosing. The race starts when every player has toggled Ready.
- **Real Xbox 360 consoles can't join yet.** A console encrypts its System
  Link traffic in a way XenNative doesn't support yet.
