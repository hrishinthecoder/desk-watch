# Desk Watch 0.1.3-beta

Windows 10/11 only. **Beta: still being tested.** Every change: [CHANGELOG.md](https://github.com/hrishinthecoder/desk-watch/blob/main/CHANGELOG.md).
Version 0.1.2-beta was not published on its own: its changes are in this version too (see "Also new" below).

## New
- **Reels and Shorts disappear inside the sites** during a session with Blocker mode on: Instagram, Facebook, YouTube and
  Snapchat Spotlight. Messages, posts, search and normal videos keep working. Everything comes back on pause or at the end.
- **Time left on the taskbar button** and in the tray icon's tooltip.
- **Note in Focus mode:** write down a thought and go on studying; it goes to your to-do list.
- **Exam date per subject** in the Planner: "Exam in 12 days".
- **Eye-rest reminder** every 20 minutes (Settings → Sessions, off by default).
- **× on the small timer:** hides it; the session keeps running.
- **Help → Send feedback:** a short form in your browser, no GitHub account needed.

## Fixed
- **Phone detection comes back by itself** after Windows resets the graphics chip. Before, phones were missed until
  Desk Watch was restarted.
- **Ticking a task:** the mark is centred and the circle is easier to click.
- "Find a task" says clearly when nothing matches.

## Also new since 0.1.1-beta
- Block only the short videos: cards for Instagram Reels, Facebook Reels and Snapchat Spotlight.
- Find a task by name, delete on the row with Undo, smaller task rows, a chime when a task is done.
- Settings → Data & privacy; detection numbers on the camera view; leaning back for 50 seconds counts as sleepy.
- Focus mode no longer jumps when an alarm rings. Hands on your ears are no longer a phone call.

## Update from an earlier version
1. Quit Desk Watch from the tray icon, then run the new installer (your data is kept; a backup is made before the upgrade).
2. **Reload the browser extension:** open `chrome://extensions` (Edge: `edge://extensions`) and click the round arrow on
   Desk Watch blocker. It should say version 1.2.0. It now also needs access to instagram.com, facebook.com, youtube.com and
   snapchat.com, to hide the short videos there. It sends nothing from those pages.

## Install
Download `Desk-Watch-Setup-0.1.3-beta.exe` below. The installer is not code-signed, so Windows SmartScreen warns once:
click **More info**, check the name is Desk Watch, then **Run anyway**. Details in the README.

## Known limits
- The phone model was trained on one person, one room, one phone. It may miss your phone or see one that isn't there.
- All test clips were recorded at night, under one light, with glasses on.
- With glasses, closed eyes while sitting up look like reading to the camera, so that case may not ring.
- A phone lying flat on the desk while you look down at it can be logged as sleepy.
- Firefox is not supported for site or notification blocking.
- Hiding Reels and Shorts depends on how each site is built: after a site changes, some may show again. On Instagram and
  Facebook a few of the rules need the site to be in English.

---

# Desk Watch 0.1.2-beta

Third test version. Windows 10/11 only. **Beta: still being tested.** Every change: [CHANGELOG.md](../CHANGELOG.md).

## New
- **Block just the short videos:** quick-add cards for Instagram Reels, Facebook Reels and Snapchat Spotlight (next to
  YouTube Shorts and TikTok). The rest of each site keeps working.
- **Tasks:** find a task by name, delete right on the row (with Undo), the estimate explained ("1 circle = 1 Pomodoro"),
  smaller rows (Settings → App → Task rows), a soft chime when a task is done (can be switched off).
- **Settings → Data & privacy:** where your data file is, what is stored, open the folder, export, delete. Camera
  images never leave your computer.
- **Detection numbers on the camera view** (Study → Show camera → Show detection numbers): see what the camera sees.
- **Leaning back counts as sleepy** after 50 seconds.

## Fixed
- **Focus mode no longer jumps** when an alarm rings (for example when you pick up your phone): the alarm shows inside
  Focus mode and the session keeps running.
- **Hands on your ears are no longer a phone call:** a phone has to be seen at your ear.
- **Head down on the desk** is caught more reliably.
- The mini timer hides while you use the Desk Watch window (Settings → Sessions → Mini timer to switch it off).

## Update from 0.1.1-beta
Run the new installer (your data is kept). The browser extension did not change.

## Install
Download `Desk-Watch-Setup-0.1.2-beta.exe` below. The installer is not code-signed, so Windows SmartScreen warns once:
click **More info**, check the name is Desk Watch, then **Run anyway**. Details in the README.

## Known limits
- The phone model was trained on one person, one room, one phone. It may miss your phone or see one that isn't there.
- All test clips were recorded at night, under one light, with glasses on.
- With glasses, closed eyes while sitting up look like reading to the camera, so that case may not ring.
- A phone lying flat on the desk while you look down at it can be logged as sleepy.
- Reels that play inside the normal Instagram or Facebook feed cannot be blocked (they have no address of their own).
- Firefox is not supported for site or notification blocking.

---

# Desk Watch 0.1.1-beta

Second test version. Windows 10/11 only. **Beta: still being tested.**

## New
- **A new look ("Night Desk")** on every screen: Study, Focus mode, alarms, Planner, History and the session report,
  Settings (with a section list) and the first-run setup. A dark and a light theme; **Focus mode now follows the light
  theme too**, with four light backgrounds.
- **Website notifications are blocked during a session** (Chrome and Edge, with the extension), and come back when it
  ends, during a break or a pause. Settings → Sessions.
- **Do not disturb reminder:** Windows does not let apps switch its notifications off, so a bar at the start of a
  session opens the Windows setting for you.

## Update from 0.1.0-beta
1. Run the new installer (your data is kept).
2. **Update the browser extension:** open `chrome://extensions` (Edge: `edge://extensions`) and click the reload
   button on Desk Watch blocker. Chrome asks to allow the new permission ("change your settings that control websites'
   access to features"): it is used only for blocking notifications during sessions.

## Install
Download `Desk-Watch-Setup-0.1.1-beta.exe` below. The installer is not code-signed, so Windows SmartScreen warns once:
click **More info**, check the name is Desk Watch, then **Run anyway**. Details in the README.

## Known limits
- The phone model was trained on one person, one room, one phone. It may miss your phone or see one that isn't there.
- All test clips were recorded at night, under one light, with glasses on. Glasses can hide closed eyes.
- A phone lying flat on the desk while you look down at it can be logged as sleepy.
- Firefox is not supported for site or notification blocking.

---

# Desk Watch 0.1.0-beta

First public test version. Windows 10/11 only. **Beta: still being tested.**

## What it does
- Watches your webcam while you study and rings an alarm for a phone in your hand or at your ear, leaving your desk,
  looking away, or falling asleep (eyes closed 6 s, head on the desk 15 s).
- Study sessions, a full-screen Focus mode (Pomodoro, Countdown, Count-up), a to-do list, a board, weekly routines and a
  day view, honest reports and history.
- Blocker mode: blocks sites (Chrome and Edge, with the included extension) and apps during a session, with a warning
  first, then the alarm.
- English and বাংলা. A dark and a light theme.
- Everything stays on your computer: no account, no cloud, no tracking; camera images are never saved.

## Install
Download `Desk-Watch-Setup-0.1.0-beta.exe` below. The installer is not code-signed, so Windows SmartScreen warns once:
click **More info**, check the name is Desk Watch, then **Run anyway**. Details in the README.

## Known limits
- The phone model was trained on one person, one room, one phone. It may miss your phone or see one that isn't there.
- All test clips were recorded at night, under one light, with glasses on. Glasses can hide closed eyes.
- A phone lying flat on the desk while you look down at it can be logged as sleepy.
- Firefox is not supported for site blocking.
