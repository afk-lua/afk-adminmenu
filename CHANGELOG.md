# Changelog

## 1.2.0 - 2026-12-26

### Fixed

- After no-clip or spectating you stayed invisible to other players, or kept flickering, until you reconnected. This happened on recent ArcaneMP versions when `hideFromOthers` was on.
- Animal form did nothing once you had used no-clip, spectate or invisibility.
- Player numbers were 10-digit values on ArcaneMP 1.19 and later. The menu now gives every player a short number (#1, #2, ...) that stays the same until the server restarts. Search, reports and markers use it.
- `aam owner <id>` refused the long ids of ArcaneMP 1.19 and later. It accepts the game id, the short number or the accountId, and prints the player's name.
- Go to, bring and saved places sometimes left the player at the old position. The menu now waits until the player has arrived, tries again when the game refuses, and tells you when it did not work.
- Teleporting someone while they fly in no-clip moves their flight along with them.

### Added

- Animal form colour and size (Myself, and a player's Attributes).
- Sort the player list by number, name, distance or ping.
- Go to, bring and teleport buttons show "on the way" until the player has arrived. Bring everyone reports how many arrived.
- Other resources can add their own pages and buttons to the menu, and give ranks: see "Pages from other resources" in the README.
- `admin.run`, `admin.itemList`, `admin.spellList`, `admin.setNoclip` and `admin.teleporting` for other resources, and the `afk-adminmenu:noclip` and `afk-adminmenu:spells` events.
- Automated test of the server script (`node --test scripts/test.js`).

### Changed

- Player markers: lighter labels with the player's number, drawn 20 times a second, only for players on screen.
- A rank that changes outside the menu (hmp-admin, another resource) is picked up within a minute, without rejoining.

## 1.1.1 - 2026-12-07

### Added

- Thai (ไทย) language. Choose it in Settings > Language, or set `language` to `th` in `data/afk-adminmenu.json`.

## 1.1.0 - 2026-12-07

### Added

- Spells page: give or take any spell, or all at once.
- Items page lists all 1846 items the game can put in an inventory, with images.
- Give items and spells by player ID, from the list, or from the player page. The player gets a notification.

### Changed

- Redesigned interface: torn-edge panels, diamond-framed powers, clickable day curve for the time.
- No-clip is set to hide you from every other player until you land.

### Fixed

- Unreadable dropdown lists.
- Announcement, message, note and report reply windows did not open.
- Camera position when a character's size is changed.

## 1.0.0 - 2026-12-07

First release.
