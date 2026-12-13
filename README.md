<div align="center">

# 💖 Trophy Glow

**Habits, affirmations and to-dos in one pink little app, with XP, streaks, a bunny, and your data saved to your own Google Sheet.**

[**Open the app →**](https://72tefarie-art.github.io/trophy-ai-/)

<img src="preview.png" alt="Trophy Glow preview" width="640">

</div>

## 🎀 What is it?

**Three places to go** (bottom bar): 🌸 **Today** (habits first, a small bunny, one-line affirmation, to-dos due), 📅 **Plan** (weekly, every 2 weeks, monthly), ⚙️ **More** (to-dos, stats, settings). Removing a habit or deleting a to-do shows an **Undo** for 7 seconds. First time you open it, you pick or type your own habits.

One app, one set of data, styled like the original game: Morning Glow and Night Glow cards, a streak card, and a chest that opens when Night Glow is done. It is a daily glow-up game and a habit tracker at the same time:

| Piece | What it is | How it fits |
| --- | --- | --- |
| 🔁 **Habits** | Daily, weekly, biweekly and monthly routines | They drive your streak, XP and stats |
| 💬 **Affirmations** | 96 built in (morning, midday, night) plus your own | One per part of the day, as a one-line strip on Today (tap to open the full card). "Say today's affirmation" is a starter habit |
| ✅ **To-dos** | One-off tasks with an optional due date | Show under your habits on Today when due (overdue first). They earn a little XP but never touch your streak |
| 🎮 **The game** | XP, levels, ranks, bunny, confetti, sounds | Worked out from your checkmarks, so un-ticking and re-ticking can't farm points |

## ✨ How it works

- **Tick things off.** Tap a habit and you get hearts, a sound and XP. **✨ Done all** ticks a whole day, week or month in one tap, and **Undo all** takes it back.
- **XP.** Daily habit 10, weekly 20, biweekly 30, monthly 50. A fully done day +40. A to-do +10. Every 7-day streak +100.
- **Ranks.** Baby Doll → Glow Getter (level 5) → Sparkle Queen (10) → Radiant Babe (15) → Boss Babe (20) → Trophy Queen (25). A perfect year lands in the top rank.
- **Streaks.** A day counts when every daily habit is done. A missed day resets the streak, unless you use a **🛡️ grace day**: 2 per month, they skip a day without breaking or adding to the streak.
- **The bunny** is sleepy until your first tick, happy as you go, celebrates when the day is done, and wears a crown on a 7+ day streak.
- **Your habits are yours.** Add and remove any of them. A habit you add today only counts from today, and one you remove keeps its history.
- **Tiny start.** Don't feel like doing the whole routine? One big button says **Just do one: …** and ticks the next habit. Momentum beats perfection.
- **Streak on the line.** In the evening, if a streak is running and the day isn't finished, the app tells you how many are left, and reminds you a grace day is there.
- **Milestones.** Confetti at 3, 7, 14, 30, 60, 100, 200 and 365 days.
- **Welcome back.** After 3+ days away you get a friendly fresh start, not a lecture.
- **Insights.** Your strongest weekday, and the habit you skip most (only shown once there's enough history and it's actually lagging).
- **Share.** Send your streak to a friend with one tap.
- **Made for 2027** (Jan 1 to Dec 31) by default. Change the dates in Settings.

## ☁️ Save to your Google Sheet (and use any phone)

The app is a static page with no server, so a tiny script inside **your own** Google Sheet acts as the backend. One-time setup, about 3 minutes. The app walks you through it in **Settings → Google Sheets sync**:

1. Open a new Google Sheet ([sheets.new](https://sheets.new)), then **Extensions → Apps Script**.
2. In the app, tap **Copy script** and paste it into the editor, replacing what's there. It already contains your private key.
3. **Deploy → New deployment → Web app.** Set **Execute as: Me** and **Who has access: Anyone**. Deploy and approve Google's permission screens.
4. Paste the **Web app URL** into the app and tap **Connect**.

After that, every change is saved to the sheet a moment after you make it. The **Habits**, **Checks**, **To-dos** and **Summary** tabs are there for you to read or chart. Don't edit the **Trophy Glow data** tab, because that's what the app loads from.

**A second phone:** on the first phone open Settings → *Add another phone*, copy the code, and on the new phone paste it under *Already set this up?*.

**If both phones changed something**, the app stops and asks which version to keep. It never overwrites silently. Offline? Changes stay safe on the phone and sync when you're back.

**Privacy.** The sheet is yours and the script only answers requests that include the secret key. "Anyone" only means no Google login is needed to reach the address; without the key it returns nothing. The key is stored in the browser, so anyone who can open the app on your unlocked phone can use it. To cut access, change the key in the script or delete the deployment. Editing the script later? Use *Deploy → Manage deployments → Edit → New version* so the URL stays the same.

## 📱 Install on your phone

- **iPhone:** open the site in Safari → Share → **Add to Home Screen**.
- **Android:** open in Chrome → ⋮ → **Install app**.

It works offline once opened.

## 🔔 Daily reminders (optional)

Reminders at 7 AM, 12 PM and 9 PM Eastern, with the day's affirmation, sent by a GitHub Action.

1. Install the app to your Home Screen, open **Settings → Reminders → Turn on reminders**, and copy the subscription text it shows.
2. In this repo: **Settings → Secrets and variables → Actions → New repository secret**. Add `PUSH_SUBSCRIPTION` with that text, and `VAPID_PRIVATE_KEY` with the private key that goes with the public key in the app.
3. Test it from the **Actions** tab → *Daily reminders* → *Run workflow*.

**Smarter reminders (recommended).** If you've connected Google Sheets sync, add two more secrets, `SHEET_URL` and `SHEET_KEY` (Settings shows both). Then the reminders only speak when it helps:

- **Quiet when you're done.** If today's habits are finished, nothing is sent.
- **Streak check at night.** With a streak running and the day unfinished, 9 PM says how many are left.
- **Pause after 5 inactive days.** One kind "taking a little break" message, then silence until you're back. No guilt trips.
- Nothing on a grace day.

Without those two secrets you just get the daily affirmation.

## 💾 Backups

**Settings → Export JSON** downloads everything. **Import JSON** restores it. Older saves and exports are upgraded automatically.

## 🛠 Under the hood

Vite + React + **strict TypeScript** in [`app/`](app/), built into [`habits/`](habits/) for GitHub Pages. Fonts (Chewy and Bubblegum Sans) are bundled, sounds are synthesized, and the root page just redirects to the app.

- Dates, period starts (`PeriodStart<"weekly">` can't be passed where a monthly one is expected), and habit, to-do and check ids are separate branded types.
- One table describes how each frequency behaves. Adding a frequency without filling it in won't compile.
- All changes go through one pure reducer that refuses impossible moves (ticking the future, unknown ids, duplicates, a third grace day, bad date ranges).
- Anything read from storage, an import, or the sheet is validated first.
- **59 tests**, including the real Apps Script running against a simulated Google Sheet with two phones syncing, conflicts, offline, and a full year of data.

```bash
cd app
npm install
npm run check   # typecheck + tests + build into ../habits
npm run dev     # live preview
```

The sheet script is [`app/src/sync/Code.gs`](app/src/sync/Code.gs). The original Lovable route and the first single-file game are kept for reference in [`legacy/`](legacy/).

## 🗺 Maybe later

- 📅 Google Calendar appointment detection
- 🧾 Receipts and a product budget
- 📊 A weekly Trophy Report
