---
name: game-writing
description: Write the words in a game so that people read them - letters, shop talk, adverts, news, quest text, notices, hints and jokes by a cast that knows each other, with running stories, lines that don't repeat, and filled-in blanks that are grammatical every time. Comes with a tested line engine and a proofreader. Use it whenever a game needs dialogue, flavour text, item descriptions, procedural letters or reports, character voices, humour or a storyline, when players say the text repeats or feels random, or when "a ammonite", "1 bones" or an unfilled {name} shows up.
---

# Writing for games

Players skip text that could have been in any game, and read every line once they notice that somebody remembers something. So aim for a small community of people who know each other, not for a pool of amusing lines.

## A community, not a pool

- **Give each voice a want and a worry of their own,** apart from the player. A grocer who is feuding with the post office about a bicycle will have something to say for twenty days.
- **Tell one story through several mouths.** An advert asks for a lost ladder. A week later the shop mentions a man on a roof. The letter after that is written from the roof. The player puts it together, and that is the fun.
- **Running stories beat random lines.** Write instalments in order, 4 to 8 of them, each a small turn that needs no recap. When it ends, it ends, and something in the world stays changed.
- **Let the player's own acts come back:** the name they gave the dog, a phrase from their letter, the thing they sold. Once, later, in an unexpected place.
- **Cross-mention freely.** Two characters who disagree about the same event are worth more than two events.
- **Let it be kind.** Jokes come from character, pride and misunderstanding, not from making anybody small. A calm game can hold a little sadness too.
- Plant a story at three levels: the plot everyone sees, the threads a regular reader follows, and one or two things only the very attentive find.

Make a small table before writing: who, what they want, who they talk about, how they speak (two habits each: long sentences, never finishes, capital letters), which stories pass through them. With the voice covered up, you should know who is speaking.

## Repetition is what breaks the spell

`assets/lines.mjs` is tested and small. It remembers in the save what has been told.

```js
const W = makeLines({ said: G.said ||= {} });
W.next('lantern', STORIES.lantern, ctx) ?? W.say('camp', POOLS.camp, ctx);      // the story while it lasts, then the pool
```

- A line comes back only when its pool is used up. Write for the real number of times: shown daily for 60 days, 8 lines are not a pool.
- Lines have conditions (`when`), so they fit the weather, the place and what was found. A fitting plain line beats a clever one that could be about anything.
- **Count a line as told when the player has read it or sent it,** not when a draft is made. Otherwise opening and closing a page uses up the jokes (`peek`, then `told`).
- Two texts about the same thing on the same page must share their context, so they don't contradict each other.
- Keep the text in tables near each other, apart from the code that shows it.

## Blanks

Filled-in text goes wrong in the combinations nobody looked at.

- `{an thing}` picks "a" or "an" from the word that really lands there ("an hour", "a unicorn"). Watch blanks in capitals.
- Numbers: one, two, many, none, each with its own wording. "One of your 1 finds" is worse than no line.
- Use names as people say them, lists with "and", dates as that person would write them.
- Give every word that can be filled in a plural and a short form in the data, not by adding "s".
- Player input can be empty, very long, or contain `<`. Put it in as text, never as HTML.
- Don't assume the player's gender, or anyone's that you have not decided.

Then **generate a few hundred and proofread**:

```js
for (const t of samples) for (const fault of proofread(t)) console.log(fault, '|', t);
```

Run whole seasons with every kind of find, name and place. After that, read thirty aloud. The proofreader passes a sentence that is correct and dead.

## Small words

- **A hint says what to do with the hands and what will happen:** "Hold to dig down, then drag to clear at that depth."
- Say the verb on the button ("Post the letter"), and the same verb in the message after it.
- An error says what happened, what is safe and what to do next.
- Nobody in a world from 1890 says "invalid input". Let the interface speak in the world's voice wherever that stays clear, and drop the voice where it doesn't.
- British or American spelling, one measure system, one way of writing dates: decide and keep it.

## When you hand it over

Say which stories there are and where they begin. Keep the ends, the twists and the hidden jokes to yourself: the person you are writing for is also a player.
