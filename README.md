# 👑 Trophy Beauty Tracker

A personal beauty maintenance tracker built with love (and vibe coding).

## Play it
Open `index.html` in a browser (or on your phone). No build, no backend. Data lives in localStorage.

## Game mechanics
- **XP + levels**: +10 per task, +40 routine bonus, +25 night chest, +10 per streak day
- **Ranks**: Rookie, Glow Getter, Polished, Radiant, Boss, Trophy
- **Daily quests**: Morning and Night checklists reset every day
- **Night chest**: locked until PM routine is done, then opens your night affirmation
- **Streak**: both routines done = +1 day; missing a day resets it
- **Haptics**: phone vibration on taps and wins

## 2027 mode
- Every date has a fixed affirmation for each slot (morning, midday, night), generated so none repeats back-to-back and each of the 32 is used 11-12 times across the year
- 2027 calendar: pink = both routines done, light pink = one done, tap any day to preview its affirmations
- Tracks days completed out of 365 and your best streak

## Features

### Live (v1)
- ✅ **Streak Counter** — flame emoji streak on the home screen, resets if you miss a day
- 🎊 **Confetti Celebrations** — gold, cream & dusty rose confetti on morning AND night routine completion
- 🌙 **Night Affirmation Gate** — night affirmations only unlock after PM routine is fully logged
- 💬 **Rotating Affirmations** — 96 total (32 morning / 32 midday / 32 night), no back-to-back repeats

### Roadmap (v2)
- 📅 Google Calendar appointment detection
- 🧾 Receipt scanning & service cost tracking
- 🧠 Behavioral interval learning (remembers how long you keep each service)
- 📊 Weekly Trophy Report shareable card
- 🏆 Milestone celebrations

## Affirmation Schedule
| Slot | Time | Count | Trigger |
|------|------|-------|---------|
| Morning | 7:00 AM | 32 | Automatic |
| Midday | 12:00 PM | 32 | Automatic |
| Night | 9:00 PM | 32 | Only after PM routine logged |

## Confetti Spec
- Colors: Gold `#D4AF37`, Cream `#F5F0E8`, Dusty Rose `#C4A0A0`
- Shapes: Rectangles, stars, circles (mixed)
- Direction: Top → bottom
- Speed: Medium-slow
- Duration: 4–5 seconds
- Triggers: Morning completion ✅ + Night completion ✅

## Built With
- [Lovable](https://lovable.dev) — AI-powered app builder
- localStorage — data persistence

## Development

This app was scaffolded via Lovable. To make changes:
1. Open the project in Lovable
2. Use the prompt below to add/modify features
3. Deploy directly from Lovable

## Lovable Prompt (Bare Minimum v1)

```
Add these 4 features to my Trophy Beauty Tracker:

1. STREAK COUNTER
Add a streak counter to the home screen with a flame emoji 🔥. It counts consecutive days where both morning AND night routines are logged. Display format: "🔥 X day streak". Reset to 0 if a day is missed. Store in localStorage.

2. CONFETTI ON COMPLETION
When the user checks off the last task in their morning routine, trigger a confetti animation. Same for night routine completion. Confetti falls top-to-bottom. Colors: gold (#D4AF37), cream (#F5F0E8), dusty rose (#C4A0A0). Shapes: mix of rectangles, stars, and circles. Speed: medium-slow. Duration: 4-5 seconds. No sound.

3. NIGHT AFFIRMATION GATE
The night affirmation card/modal should NOT appear until all PM routine tasks are checked off. If user tries to access night affirmations before completing PM routine, show a gentle message: "Complete your night routine first 🌙". Once PM routine is 100% complete, unlock the night affirmations automatically.

4. ROTATING AFFIRMATIONS (96 total)
Show one affirmation per slot (morning, midday, night). Rotate through the list so no affirmation repeats back-to-back. Store last shown index in localStorage. Use these affirmations:

MORNING (32):
1. I wake up ready to show up for myself.
2. My morning routine is an act of self-respect.
3. I move through this day with intention and grace.
4. I am becoming the woman I always knew I could be.
5. My discipline is quiet, consistent, and powerful.
6. Today I choose myself first.
7. I am worthy of the effort I put into myself.
8. The care I give myself sets the tone for everything else.
9. I carry myself like the answer to someone's prayer.
10. I am not behind. I am exactly where I need to be.
11. I walk into every room knowing my worth.
12. My consistency is building the life I deserve.
13. I am the proof that dedication and beauty coexist.
14. I honor my body by showing up for it daily.
15. I am that girl — grounded, glowing, and focused.
16. The version of me I'm building is worth every morning.
17. I radiate confidence because I do the work.
18. I am creating habits that will carry me for decades.
19. My morning sets the standard for my entire day.
20. I am disciplined, devoted, and destined for more.
21. What I do in private shows up in public.
22. I am the main character of my own story.
23. I wake up with purpose because I have something to give.
24. My presence is a gift I cultivate daily.
25. I am a woman who keeps her promises to herself.
26. Every good habit I build is an investment in my future.
27. I am magnetic, polished, and prepared.
28. I show up for myself the way I show up for others.
29. My routine is my ritual. My ritual is my power.
30. I am becoming more of myself every single day.
31. I glow from the inside out because I tend to both.
32. This is what it looks like to love yourself in action.

MIDDAY (32):
1. I move through this afternoon with energy and elegance.
2. I am confident in who I am right now.
3. I bring value to every room I enter.
4. I am allowed to take up space.
5. My goals are within reach because I stay consistent.
6. I trust myself to make the right decisions today.
7. I am building something real and it starts with me.
8. I deserve every good thing coming my way.
9. I am sharp, capable, and completely in my power.
10. I don't shrink. I expand into who I'm meant to be.
11. My work ethic is my brand.
12. I am a woman who gets things done.
13. I remain calm under pressure because I've prepared.
14. I am the kind of person people can count on.
15. Everything I need is already inside me.
16. I am exactly where I'm supposed to be.
17. I carry myself with dignity in every environment.
18. I am proud of how far I've come.
19. My ambition is not too much. It's exactly right.
20. I attract opportunities because I stay ready.
21. I lead with excellence and follow through with grace.
22. I am building a legacy, one decision at a time.
23. My presence commands respect without demanding it.
24. I know my value and I don't negotiate it.
25. I am a rare combination of soft and strong.
26. I am not in competition. I am in collaboration with my destiny.
27. The energy I put out is the energy I get back.
28. I work hard because I believe in what I'm building.
29. I remain focused because my future depends on it.
30. I am a visionary who also does the work.
31. I am steady, strategic, and stepping into greatness.
32. The best version of me shows up every afternoon too.

NIGHT (32):
1. I did enough today. I am enough today.
2. My body deserves rest and I give it willingly.
3. I release what did not serve me and welcome peace.
4. I am proud of the woman I showed up as today.
5. My love standards are high because I know my worth.
6. I am building something that will outlast this moment.
7. I am held, guided, and protected.
8. I release comparison and return to my own lane.
9. I attract love that is consistent, safe, and chosen.
10. I deserve a partner who matches my effort.
11. I am not waiting to be chosen. I am becoming undeniable.
12. My softness is not weakness. It is my gift.
13. I trust the timing of my life.
14. I am closer to my vision than I was yesterday.
15. The care I gave myself today was not wasted.
16. I am building the future version of me right now.
17. I am learning to receive as gracefully as I give.
18. Rest is part of my success strategy.
19. I am whole, with or without anyone's validation.
20. I am not lost. I am in the middle of becoming.
21. What I want wants me back.
22. I go to sleep as a woman who keeps her promises.
23. My dreams are valid and they are coming.
24. I love the woman looking back at me.
25. I release the day and trust tomorrow is already handled.
26. I am exactly the kind of woman I always wanted to be.
27. My future husband will find a woman who loved herself first.
28. I am writing a story worth being proud of.
29. Peace is my birthright and I claim it tonight.
30. Every night I complete this routine, I am choosing me.
31. I am planting seeds tonight that will bloom into my empire.
32. I close this day knowing I showed up. That is enough.
```

## License
MIT
