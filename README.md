<div align="center">

# 💖 Trophy Beauty Tracker 💖

### your daily glow-up game ✨

🌸 **[Play it here](https://72tefarie-art.github.io/trophy-ai-/)** 🌸

**Live site:** https://72tefarie-art.github.io/trophy-ai-/

<img src="preview.png" alt="Trophy Beauty Tracker preview" width="320">

</div>

---

## 🎀 What is it?

A pink, girly little game that turns your beauty routine into something you actually want to do every day.
Finish your **Morning Glow** and **Night Glow**, earn XP, level up, keep your 🔥 streak alive, and open your night gift 💝.

No login. No backend. One file. It lives on your phone.

## 🌷 How it works

| | |
|---|---|
| 🌸 **Morning Glow** | Check off your morning steps. Add or delete your own with ✏️ Edit. |
| 🌙 **Night Glow** | Same for night. Finish it to unlock your night gift. |
| 💝 **Night gift** | Locked until Night Glow is done. Opens a night affirmation. |
| 🔥 **Streak** | Both routines done = +1 day. Miss a day and it resets (your best streak is saved). |
| 💖 **Next up** | A banner that tells you what to do next. |
| 🎊 **Confetti** | Gold, cream and dusty rose, falling from the top when you finish. |
| 🔊 **Sounds** | Bird chirps for morning, bells for night, sparkles for the gift. Tap 🔊 to mute. |

## ✨ XP and ranks

+10 per step · +40 per finished routine · +25 for the night gift · +10 for each streak day

**Baby Doll → Glow Getter → Sparkle Queen → Radiant Babe → Boss Babe → Trophy Queen** 👑

## 📅 Made for every day of 2027

- Every date in 2027 has its own **morning, midday and night affirmation**, planned in advance
- None repeats back-to-back, and all 32 in each slot get used 11-12 times across the year
- The 2027 calendar shows your progress: **pink = both routines done**, light pink = one done
- Tap any day to preview its affirmations
- Midday affirmation appears after 12 PM

## 📱 Built for your phone

It installs like a real app and works **offline**.

- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**
- **Android:** open it in Chrome, tap the ⋮ menu, then **Install app** / **Add to Home screen**

It opens full-screen with its own 💖 icon, has big touch-friendly buttons, and starts fresh on a new day even if you left it open overnight.

## 🔔 Daily reminders (7 AM, 12 PM, 9 PM)

A free GitHub job sends a cute push with that day's affirmation. One-time setup, about 5 minutes:

1. **Install the app** on your phone first (see above). On iPhone this is required, and it needs iOS 16.4 or newer.
2. Open the app from its 💖 icon, scroll to **Daily reminders**, tap **turn on reminders**, and allow notifications.
3. Tap **copy** on the box that appears.
4. In this repo go to **Settings → Secrets and variables → Actions → New repository secret**.
   - Name: `PUSH_SUBSCRIPTION`, value: what you just copied.
   - Add a second secret named `VAPID_PRIVATE_KEY` with the private key you were given.
5. Go to **Actions → Daily reminders → Run workflow** (pick `morning`) to send a test.

Times are Eastern and follow daylight saving. GitHub can run scheduled jobs a few minutes late. Using more than one phone? Put the subscriptions in a list: `[{...},{...}]`.

## 💾 New phone? Keep your streak

Open **Backup & new phone** in the app, tap **copy my backup code**, then paste it on the new phone under **restore from code**.

## 🧸 Run it on a computer

Open `index.html` in any browser. That's it.

Your progress is saved in your browser only. Clearing site data erases it.

## 📋 Habit Tracker (typed)

A second app lives in [`app/`](app/) and is served at [`/habits/`](https://72tefarie-art.github.io/trophy-ai-/habits/). Habits, affirmations and to-dos all work together in one place:

| Piece | What it is | How it fits |
| --- | --- | --- |
| 🔁 **Habits** | Daily, weekly, biweekly and monthly routines | They drive your streak, percentages and heatmap |
| 💬 **Affirmations** | 96 built in (morning, midday, night) plus your own | One per part of the day, shown at the top of the Daily tab. Same list as the game. "Say today's affirmation" is a starter daily habit |
| ✅ **To-dos** | One-off tasks with an optional due date | Show up on the Daily tab on the day they're due (overdue first), have their own tab, and never touch your streak |

Tracking range is 2027 by default and can be changed on the Dashboard, which also has streaks, per-habit and per-frequency percentages, a heatmap of every day, and JSON export and import.

It's written in strict TypeScript, so the compiler catches mistakes before you do:

- Dates, period starts (`PeriodStart<"weekly">` can't be passed where a monthly one is expected), and habit, to-do and check ids are separate branded types.
- One table says how each frequency behaves, and adding a frequency without filling it in won't compile.
- All state changes go through one pure reducer that refuses impossible moves (ticking the future, unknown ids, duplicates, bad date ranges).
- Anything read from storage or an imported file is validated, and older saves upgrade automatically.
- 30 unit tests cover period math, streaks, the reducer, to-dos, affirmation rotation and storage.

```bash
cd app
npm install
npm run check   # typecheck + tests + build into ../habits
npm run dev     # live preview
```

The original Lovable route this grew from is kept for reference in [`legacy/lovable-index.tsx`](legacy/lovable-index.tsx). It isn't built, because it imports files that weren't part of the upload.

## 🛠 Under the hood

Plain HTML, CSS and JavaScript in a single file. Fonts (Chewy and Bubblegum Sans) are built in, sounds are synthesized with the Web Audio API, and data is stored in localStorage. No dependencies, no build step.

## 🗺 Coming later

- ☁️ Sync that works across phones without copy and paste
- 📅 Google Calendar appointment detection
- 🧾 Receipt scanning and beauty budget
- 🧠 Learning how long you keep each service
- 📊 Weekly Trophy Report card

---

<div align="center">

made with love 💕

</div>
