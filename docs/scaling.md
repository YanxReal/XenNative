# 2x and 3x benchmarks

**Every title in the [compatibility list](compatibility.md) is expected to work at 2x and 3x.** Treat the numbers below as a guide to how much headroom each Mac has at higher internal resolutions, not as a pass/fail verdict. Use them to choose a scale that fits both your Mac and the game.

**Settings → Display & sound → Internal resolution** tells XenNative to draw
the game at two or three times its console resolution — 1280×720 becomes
2560×1440 at 2x or 3840×2160 at 3x — which yields a crisper image. That extra
detail consumes GPU time, so a title that stays at full speed at 1x may dip at
2x or 3x on a less powerful Mac.

## How to read the table

- Every entry comes from an automated run that launched the game, drove it with a scripted controller to the same scene used in the compatibility list, and recorded the median frame rate there.
- Most Xbox 360 titles target 30 or 60 frames per second and enforce that cap. A 30 or 60 in this table therefore indicates full speed; a lower number shows that the Mac is struggling to keep up at that scale.
- Titles marked *(uncapped)* impose no frame-rate ceiling of their own. They run as fast as the Mac permits, so the figures reflect available headroom.
- A dash indicates that this run has no measurement, not that the game fails at that scale. The 2x sessions on the M4 Macs and M1 Max ended before every title had been reached.
- Most figures were measured on November 23–24, 2026 using a development build matching the 2x and 3x rendering of the current release, with the Metal renderer. The test machines were a base M4 Mac mini, an M4 Pro MacBook Pro, an M1 Max MacBook Pro with 32 GB, an M5 Max Mac Studio (3x only) and an M6 Mac mini (32 GB). Figures marked with a superscript `j` or `k` were re-measured on later development builds on December 18, 2026.

| Game | M4 mini 1x | M4 mini 2x | M4 Pro 1x | M4 Pro 2x | M1 Max 1x | M1 Max 2x | M5 Max 3x | M6 2x | M6 3x |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50 Cent: Blood on the Sand *(uncapped)* | 101 | 35 | 179 | 61 | 101 | 52 | 69 | 87 <sup>k</sup> | 42 <sup>k</sup> |
| Alan Wake | 30 | 29 <sup>k</sup> | 30 | – | 30 | 30 <sup>k</sup> | 30 | – | – |
| Assassin's Creed | 30 | 28 | 30 | 30 | 30 | 30 | 30 | – | – |
| Assassin's Creed II | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Assassin's Creed III | 60 | 27 | 60 | 49 | 60 | 38 | 56 | 60 <sup>k</sup> | 27 <sup>k</sup> |
| Batman: Arkham Asylum | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Batman: Arkham Origins | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Battlefield 3 | 30 | 30 <sup>j</sup> | 30 | – | 30 | – | 21 | – | – |
| Bayonetta | 60 | 60 | 60 | 60 | 60 | 60 | 60 | – | – |
| BioShock | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| BioShock 2 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Blood Bowl *(uncapped)* | 132 | 75 <sup>j</sup> | 132 | 79 | 97 | 67 | 77 | 140 <sup>k</sup> | 70 <sup>k</sup> |
| Blur | 30 | 30 <sup>j</sup> | 30 | – | 30 | 30 <sup>k</sup> | 30 | – | – |
| Bully: Scholarship Edition | 60 | 60 <sup>k</sup> | 60 | 60 <sup>k</sup> | 60 | 60 <sup>k</sup> | 21 | – | – |
| Burnout Paradise | 60 | 58 | 58 | 56 | 41 | 37 | 58 | 60 <sup>k</sup> | 60 <sup>k</sup> |
| Call of Duty 2 | 60 | 60 <sup>k</sup> | 60 | 60 <sup>k</sup> | 60 | – | 60 | – | – |
| Call of Duty 4: Modern Warfare | 60 | 32 | 60 | 59 | 60 | 60 | 60 | – | – |
| Call of Duty: Black Ops | 60 | 60 <sup>k</sup> | 60 | – | 60 | 60 <sup>k</sup> | 27 | – | – |
| Call of Duty: Black Ops II | 60 | 60 <sup>k</sup> | 60 | – | 60 | 60 <sup>k</sup> | – | – | – |
| Call of Duty: Modern Warfare 2 | 60 | 60 <sup>k</sup> | 60 | – | 60 | 60 <sup>k</sup> | 60 | – | – |
| Call of Duty: Modern Warfare 3 | 60 | 60 <sup>k</sup> | 60 | – | 60 | – | 60 | – | – |
| Crysis 2 | 31 | 21 | 31 | 31 | 31 | 28 | 31 | 31 <sup>k</sup> | 31 <sup>k</sup> |
| Crysis 3 | 31 | 26 | 31 | 31 | 31 | 24 | 31 | 31 <sup>k</sup> | 28 <sup>k</sup> |
| Dante's Inferno | 60 | 60 <sup>j</sup> | 60 | – | 60 | 60 <sup>k</sup> | 60 | – | – |
| Dark Souls | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Dark Souls II | 60 | 40 | 60 | 60 | 60 | 50 | 60 | – | – |
| Darkest of Days *(uncapped)* | 158 | 72 <sup>j</sup> | 241 | 98 | 149 | 102 | 119 | 133 <sup>k</sup> | 66 <sup>k</sup> |
| Darksiders *(uncapped)* | 133 | 61 <sup>j</sup> | 224 | 63 | 96 | 55 | 77 | 100 <sup>k</sup> | 53 <sup>k</sup> |
| Dead Rising | 30 | 30 <sup>j</sup> | 30 | 30 <sup>k</sup> | 30 | 30 <sup>k</sup> | 21 | – | – |
| Dead Space | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Dead Space 2 | 30 | 30 <sup>j</sup> | 30 | 30 | 30 | 25 | 30 | – | – |
| Dead to Rights: Retribution | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Deus Ex: Human Revolution | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 | 30 | – | – |
| Devil May Cry 4 | 30 | 30 | 60 | 30 | 30 | 30 | 30 | – | – |
| Diablo III | 60 | 56 <sup>k</sup> | 60 | – | 60 | 49 | 60 | – | – |
| Dishonored | 30 | – | 30 | – | 30 | – | 30 | – | – |
| Doom 3: BFG Edition | 60 | 60 <sup>k</sup> | 60 | – | 60 | – | 60 | – | – |
| The Elder Scrolls IV: Oblivion | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| The Elder Scrolls V: Skyrim | 30 | 26 | 30 | 30 | 30 | 30 | 30 | – | – |
| F.E.A.R. | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 <sup>k</sup> | 30 | – | – |
| Fable II | 30 | 26 | 30 | – | 29 | 25 | 30 | – | – |
| Fable III | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 | – | – | – |
| Fallout: New Vegas | 30 | 30 | 30 | – | 30 | 30 | 30 | – | – |
| Far Cry 2 | 30 | 30 <sup>k</sup> | 30 | 30 <sup>k</sup> | 30 | 30 <sup>k</sup> | 30 | – | – |
| Far Cry 3 | 30 | 26 <sup>k</sup> | 30 | – | 30 | – | 6 | – | – |
| Final Fantasy XIII | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 | 30 | – | – |
| Forza Horizon | 30 | 30 <sup>k</sup> | 30 | – | 30 | – | 30 | 30 <sup>k</sup> | 30 <sup>k</sup> |
| Forza Horizon 2 | 30 | 30 <sup>k</sup> | 30 | – | 30 | – | 30 | – | – |
| Forza Motorsport 4 | 60 | 60 <sup>k</sup> | 60 | – | 60 | – | 60 | 60 <sup>k</sup> | 60 <sup>k</sup> |
| Gears of War | 30 | 27 | 30 | 30 | 30 | 30 | 30 | – | – |
| Gears of War 2 | 30 | 29 | 30 | 30 | 30 | 30 | 30 | – | – |
| Gears of War 3 | 30 | 26 | 30 | 30 | 30 | 30 | 30 | – | – |
| Gears of War: Judgment | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Grand Theft Auto IV *(uncapped)* | 60 | 25 | 60 | 60 | 60 | 36 | 57 | 57 <sup>k</sup> | 27 <sup>k</sup> |
| Grand Theft Auto V | 30 | 26 | 30 | 30 | 30 | 29 | 30 | 30 <sup>k</sup> | 29 <sup>k</sup> |
| Halo 3 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Halo 3: ODST | 30 | 30 | 28 | 28 | 30 | 30 | 30 | – | – |
| Halo 4 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Halo: Reach | 30 | 28 | 30 | 30 | 30 | 30 | 30 | – | – |
| Juiced 2: Hot Import Nights *(uncapped)* | 108 | 40 | 135 | 68 | 83 | 57 | 79 | 126 <sup>k</sup> | 67 <sup>k</sup> |
| Just Cause 2 | 28 | 27 | 27 | 27 | 30 | 30 | 26 | – | – |
| L.A. Noire | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 <sup>k</sup> | 30 | – | – |
| LEGO Star Wars II | 60 | 60 | 60 | 60 | 60 | 59 | 60 | – | – |
| Mafia II *(uncapped)* | 143 | 51 | 163 | 85 | 101 | 67 | 109 | 111 <sup>k</sup> | 56 <sup>k</sup> |
| Mass Effect | 30 | 30 | 30 | – | 30 | 30 | 30 | – | – |
| Mass Effect 3 | 30 | 30 | 30 | – | 30 | 30 | 30 | – | – |
| Max Payne 3 | 33 | – | 33 | – | 33 | – | 33 | – | – |
| Metal Gear Solid V: The Phantom Pain | 60 | 37 <sup>k</sup> | 58 | – | 60 | – | 52 | – | – |
| Mirror's Edge | 30 | 30 <sup>k</sup> | 30 | – | 30 | – | 30 | – | – |
| Need for Speed: Most Wanted | 60 | 60 <sup>k</sup> | 60 | 60 <sup>k</sup> | 60 | – | 60 | – | – |
| Project Gotham Racing 3 | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 <sup>k</sup> | 30 | – | – |
| Rayman Legends | 60 | 60 | 60 | 60 | 60 | 60 | 60 | – | – |
| Red Dead Redemption | 30 | 25 | 30 | 30 | 30 | 29 | 30 | 30 <sup>k</sup> | 30 <sup>k</sup> |
| Resident Evil 5 | 29 | 29 | 27 | 28 | 30 | 30 | 28 | – | – |
| Saints Row 2 | 29 | 28 <sup>k</sup> | 28 | – | 30 | 28 <sup>k</sup> | 12 | – | – |
| Saints Row IV *(uncapped)* | 63 | 20 | 111 | 36 | 40 | 27 | 39 | 44 <sup>k</sup> | 20 <sup>k</sup> |
| Skate 2 | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Sonic Generations | 30 | 30 | 30 | 30 | 30 | 30 | 30 | – | – |
| Tales of Vesperia | 30 | 30 <sup>k</sup> | 30 | – | 30 | 30 | 30 | – | – |
| Ultra Street Fighter IV | 60 | 40 | 60 | 60 | 60 | 60 | 60 | – | – |

> [!NOTE]
> **Grand Theft Auto V:** rainbow colour corruption along edges at 2x and 3x has been resolved. Fine seam-like lines may still show up in some places.
