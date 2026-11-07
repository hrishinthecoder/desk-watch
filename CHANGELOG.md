# Changelog

All notable changes to Desk Watch. Newest first. Longer notes for each release: [docs/RELEASE_NOTES.md](docs/RELEASE_NOTES.md).

## 0.1.2-beta (2026-11-07)

### Added
- **Data & privacy** section in Settings (was "Your data"): says plainly that camera images never leave the computer
  and are never saved, shows the full path of the data file, lists what is stored, and has Open folder, Export and
  Delete all my data in one place.
- **Find a task** box above the to-do list: type part of a name to find a task in every list.
- **Delete on each task row** (trash icon, shown on hover or keyboard focus), with Undo for 5 seconds.
- **Estimate explained:** "1 circle = 1 Pomodoro (25 min of focus)" next to the circles; each circle's tooltip gives
  the minutes.
- **Sound when a task is done:** a short soft chime (alarm volume). Switch in Settings → Sessions.
- **Task rows: Compact / Comfortable** in Settings → App. Compact (smaller rows) is the new default.
- **Mini timer switch** in Settings → Sessions: off = leaving Focus mode just shows the app window.

- **Short-video blocking:** quick-add cards for **Instagram Reels**, **Facebook Reels** and **Snapchat Spotlight**
  (next to YouTube Shorts and TikTok). Only the short videos are blocked; the rest of each site still works.
  (Reels that play inside the normal feed have no address of their own and cannot be blocked this way.)
- **Detection numbers on the camera view** (Study → Show camera → Show detection numbers, or Settings → Advanced):
  what the camera sees and how sure it is.

- **Leaning back counts as sleepy** after 50 seconds (head tilted back 25° or more, face seen). Settings → Advanced.
- **Main detection settings** first in Settings → Advanced → Detection thresholds, the rest under "More"; new
  settings for phone-score smoothing (off by default), the eyes-open gap and the head-down gap.

### Changed
- The mini timer hides while the Desk Watch window is in use and comes back when you switch to another window.
- **Phone call:** a hand on your ear alone never rings the call alarm any more; a phone has to be seen at that hand.
  (On the test clips: one false call alarm gone, real calls still caught 5 of 6, one call alarm 1 s later.)
- **Head on the desk:** the camera losing you for a few seconds, or a glimpse of your face, no longer restarts the
  15-second count (test clips: sleepy caught 4 of 6, was 3 of 6, no new false alarms).

### Fixed
- **Focus mode and alarms:** an alarm (for example picking up your phone) made the window jump: it was brought to
  the front by the alarm and by Focus mode at the same time, switching "always on top" off and on, and leaving the mini
  timer during an alarm made it leave full screen and come straight back. Now Focus mode alone controls the window, the
  alarm shows inside Focus mode, and the session keeps running.

## 0.1.1-beta (2026-10-23)

### Added
- New look ("Night Desk") on every screen, dark and light themes; Focus mode follows the light theme.
- Website notifications blocked during a session (Chrome and Edge, extension 1.1.0).
- Reminder bar that opens Windows' Do not disturb setting.

## 0.1.0-beta (2026-10-23)

First public test version: camera alarms (phone, phone call, away, looking away, sleepy), study sessions, Focus mode,
planner (to-do, board, routines, day view), reports and history, Blocker mode with the Chrome/Edge extension,
English and Bangla.
