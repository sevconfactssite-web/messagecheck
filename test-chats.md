# MessageCheck test chats

Copy everything inside a grey box and paste it into https://messagecheck.netlify.app.
All names and conversations are made up.

---

## 1. Classic argument (Discord, multi-line, full dates)
Tests: Book opener, Best/Great, Mistake ("you ALWAYS"), Illegal insult, Miss, Brilliant apology, Blunder gloating.
Pick both players. Pick **NovaKid** as you.

```
NovaKid — 12/11/2026 8:01 PM
hey can we talk about the tournament
Rexxy — 12/11/2026 8:02 PM
about what
NovaKid — 12/11/2026 8:02 PM
you said you'd be online at 7 and you showed up at 7:40
Rexxy — 12/11/2026 8:03 PM
i had dinner
NovaKid — 12/11/2026 8:03 PM
for 40 minutes? we had to forfeit the first match
Rexxy — 12/11/2026 8:04 PM
you ALWAYS blame me for everything
NovaKid — 12/11/2026 8:04 PM
name one other time i blamed you
Rexxy — 12/11/2026 8:05 PM
whatever you're so annoying
NovaKid — 12/11/2026 8:05 PM
ok
Rexxy — 12/11/2026 8:07 PM
fine. i should have told you i'd be late. sorry, that cost us the match
NovaKid — 12/11/2026 8:08 PM
see was that so hard
```

---

## 2. Group chat with bystanders (Discord one-line paste, replies, tags)
Tests: one-line splitting, reply tags, "Image" removal, filtering people out.
Pick only **Mango [FRT]** and **Sk8rBoi [WAV]** as players. Leave the others out.

```
Mango [FRT],  — 12/11/2026 9:10 PM pineapple on pizza is elite Sk8rBoi [WAV],  — 12/11/2026 9:10 PM that's a crime against italy Lumen [ZZZ],  — 12/11/2026 9:11 PM anyone up for ranked? [WAV], Mango [FRT],  — 12/11/2026 9:11 PM italy didn't even invent tomatoes, they came from the americas Sk8rBoi [WAV],  — 12/11/2026 9:12 PM ok but they perfected pizza without fruit on it Lumen [ZZZ],  — 12/11/2026 9:12 PM Image [WAV], Mango [FRT],  — 12/11/2026 9:13 PM tomatoes are fruit Sk8rBoi [WAV],  — 12/11/2026 9:13 PM ...i hate that you're right Pebbles [QT],  — 12/11/2026 9:14 PM what is this conversation lmao
```

---

## 3. Spam burst (Discord, time only, name/tag/time on separate lines)
Tests: separate-line headers, spam → Illegal Move, single "lol" → Good.
Pick both. Pick **Clover** as you.

```
Clover
MOD
10:20 PM
you lost the 1v1 fair and square
Tumbleweed
10:21 PM
l
lo
l
olol
asdfgh
Clover
MOD
10:21 PM
spamming doesn't change the scoreboard
Tumbleweed
10:22 PM
lol fair, rematch tomorrow
```

---

## 4. Role icon format (Discord, "Role icon" text)
Tests: names cleaned from "name, Role icon, Server Booster".
Pick both. Pick **nobody** ("None, I'm just watching").

```
ˣᵛpixel [DEX], Role icon, Server Booster — 6:45 PM
the new map is way better than the old one
Fernweh, Role icon, [RSL] Community — 6:46 PM
the old one had actual flank routes though
ˣᵛpixel [DEX], Role icon, Server Booster — 6:46 PM
flank routes just meant everyone camped them
Fernweh, Role icon, [RSL] Community — 6:47 PM
so the fix was removing strategy? interesting choice
ˣᵛpixel [DEX], Role icon, Server Booster — 6:48 PM
fair point, the mid lane is a bit of a funnel now
Fernweh, Role icon, [RSL] Community — 6:48 PM
see we can agree on things
```

---

## 5. WhatsApp export
Tests: WhatsApp format, multi-line message, "<Media omitted>" removal.
Pick both. Pick **Jo** as you.

```
[12/10/26, 7:02 PM] Jo: did you take my charger again
[12/10/26, 7:03 PM] Sam: define "take"
[12/10/26, 7:03 PM] Jo: it was on my desk. now it's on yours
[12/10/26, 7:04 PM] Sam: <Media omitted>
[12/10/26, 7:04 PM] Sam: ok that's a photo of my desk and it's clearly a different charger
look at the cable colour
[12/10/26, 7:05 PM] Jo: mine is also white
[12/10/26, 7:06 PM] Sam: so is every charger on earth
[12/10/26, 7:06 PM] Jo: fine. i'll check my bag first
```

---

## 6. Simple "Name: message" lines (calm debate)
Tests: plain format, mostly Good/Best/Great, few blunders.
Pick both. Pick **nobody**.

```
Ava: i think homework should be optional
Ben: then nobody would do it
Ava: some people would, and the ones who don't probably weren't learning from it anyway
Ben: but practice is how you get better at maths
Ava: true, so maybe optional with a short quiz instead
Ben: ok that's actually a decent compromise
```

---

## 7. Essay posted inside a chat (long message)
Tests: very long message gets shortened to 1,000 characters with a notice.
Pick both.

```
Quill: ok here is my full argument on why cats are better than dogs. First, cats are independent. They don't need to be walked three times a day, they clean themselves, and they can be left alone for a weekend with enough food and water. Second, cats are quieter. A dog barking at 6am is a neighbourhood event; a cat meowing is a minor inconvenience. Third, cats take up less space, which matters if you live in a flat. Fourth, cats are cheaper over their lifetime: smaller food bills, fewer vet visits on average, no need for a garden. Fifth, cats are funnier. They knock things off tables while maintaining eye contact. Dogs just look guilty. Sixth, cats are cleaner: litter boxes are contained, while dogs track mud everywhere after every walk. Seventh, cats live longer on average, so you get more years with them. Eighth, cats choose to love you, which means it actually counts when they do. Ninth, cats don't need training classes. Tenth, cats purr, and that sound has been linked to lower stress. In conclusion, cats win.
Biscuit: dogs fetch though
```

---

## 8. Should fail: only one person
Expected message: "I only found messages from one person".

```
Solo — 12/11/2026 3:00 PM
hello?
anyone?
guess not
```

---

## 9. Should fail: an essay, not a chat
Expected message: "That looks like one long piece of writing, not a conversation".

```
The history of the bicycle is longer than most people think. Early designs appeared in the early nineteenth century, when inventors experimented with two-wheeled machines pushed along by the rider's feet. Pedals came later, attached directly to the front wheel, which led to the famous high-wheeled designs where the front wheel grew enormous to increase speed. These were dangerous, and riders often fell forward over the handlebars. The safety bicycle, with two wheels of similar size and a chain driving the rear wheel, solved many of these problems and quickly became the standard design. Pneumatic tyres made riding far more comfortable, and the bicycle became a cheap, practical way for ordinary people to travel. Today bicycles are used for commuting, sport and leisure all around the world.
```

## 10. Logical debate (should score high, few blunders)

Expected: mostly Best/Great/Good, a Book opening, maybe a Forced concession and one Brilliant; Maya's "everyone knows" is an Inaccuracy/Mistake.

```
Maya: should our school switch to a 4 day week?
Theo: depends what we're trying to fix. attendance, burnout, or costs?
Maya: mainly burnout. students are exhausted by thursday
Theo: fair, but a 4 day week usually means longer days. 8 hours instead of 6.5 doesn't obviously reduce exhaustion
Maya: the districts that tried it reported better attendance though
Theo: attendance yes, but the bigger studies found small drops in test scores, especially for younger kids
Maya: ok that's a real point. but everyone knows teachers would be happier
Theo: "everyone knows" isn't evidence. though teacher retention did improve in some rural districts, that part is true
Maya: right, retention is what i meant. so the tradeoff is retention vs a small learning loss
Theo: exactly. and the learning loss could be offset if the 5th day had optional tutoring
Maya: so a 4 day week with an optional 5th tutoring day. that keeps the retention benefit and covers the kids who fall behind
Theo: honestly that's better than what i was going to argue. i'd support a one year pilot with that design
Maya: deal. pilot, measure scores and retention, decide after
```
