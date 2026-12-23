# Sound Out

**Reading levels count words, not the joined letters a child hasn't learned yet. Sound Out checks any Bangla or Hindi book against what one child knows.**

Live: **https://rayyankah.github.io/sound-out/** · No account, no install. Everything runs in the browser.

Made for [ConstructEd 2026](https://constructed-2026.devpost.com/).

![The opening screen: a Level 1 Bangla book as a made-up Class 1 child meets it](docs/look.png)

## The problem

Bangla, Hindi and the other scripts of South Asia write consonant clusters as joined letters: ন + ধ becomes ন্ধ, स + त becomes स्त. A child learns the letters and the vowel signs first, and the joined letters later, one by one. There are hundreds of them.

Books for beginners are levelled by length, sentence count and topic. Nobody counts the joined letters. We did, in 253 open children's books (`results/measure.md`):

- In the median Bangla book that StoryWeaver labels **Level 1**, **13% of words have a joined letter**, about one word in eight. At Level 3 it is 13.5%.
- In that median Level 1 book, 4 pages in 5 have at least one.
- A child who knows every letter, vowel sign and mark, but no joined letters yet, can sound out 87% of the median Level 1 book. Only 6 of the 13 Level 1 books reach 90%, the usual line below which a text is too hard to read alone.

In the Level 1 book "আমার বন্ধুরা" (My Friends) the word for *friend*, বন্ধু, is the one she can't sound out. It is the same in the Hindi edition, "मेरे दोस्त": दोस्त has स्त.

An adult who reads well no longer sees joined letters as hard, so the adult choosing the book doesn't see what stops the child. In 2024 only 23.4% of Class 3 children in government schools in rural India could read a Class 2 text ([ASER 2024](https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-National-findings.pdf)).

## What it does, in five steps

1. **Tell** it what the child knows: start from a common point, tap signs on the chart, or run a two-minute check with the child beside you.
2. **Look** at any book through the child's eyes. Words with a sign she hasn't learned are underlined, and the sign is marked. Paste your own text too.
3. **Find** her shelf: all 253 books sorted by the share of words she can sound out, with the publisher's level beside it.
4. **Choose** the next sign: the one that unlocks the most words in the books she will read next. Every count is exact: learn it and the shelf goes up by that much.
5. **Practise** with a printable card of real words and real sentences from the books, using only signs she knows plus the new one. Mark it learned and watch the shelf grow.

The list stays in the browser. It can be saved as a file and opened on another device.

## How it decides

No model decides anything. Each word is split by its Unicode structure into the parts a child must know: letters, vowel signs, marks, the ra and ya signs (reph, ra-phala, ya-phala) and every other consonant cluster as one joined letter (`src/engine/segment.ts`). A word "can be sounded out" when the child knows all its parts, or knows it by sight. A book's share is the share of its words that can be sounded out. 95% or more is "easy now", 90 to 94% is "with help", under 90% is "not yet".

The next-sign suggestion counts only the words that are missing exactly that one sign, so the number shown is the number that will change.

## How we know (and what we don't)

- Every number on the site and here is made by `npm run measure` from the books in `public/data`, with the app's own engine. See `results/measure.md`.
- The teaching-order test is cross-validated (order learned on half the books, tested on the other half). Teaching the most used signs first beats the alphabet-chart order by a wide margin: after 30 signs, 68% of words against 2% in Bangla. Our greedy order beats "most used first" by under two points, so we don't claim a better general order. The value is in counting the books one child will read next.
- The Bangla Level 1 result rests on 13 books. In Hindi, joined letters are rarer at Level 1 (5.7% of words) and rise slowly with level.
- "Can sound out" is not "can read". Children know some words by sight, and the adult can add those. The 90% and 95% lines come from running-record practice in English.
- No child or teacher has used Sound Out yet.

## The plan to test it

| Step | Who | What we measure | Success looks like |
|---|---|---|---|
| 1. Done | 253 open books | Joined letters by level; teaching orders | The level does not track joined letters (true for Bangla) |
| 2. Usability | 3 adults: a parent, a Class 1 to 2 teacher, a reading volunteer | Time to set up a child and find a book; where they get stuck | Under 5 minutes, no help needed |
| 3. Pilot, two weeks | One teacher, 10 children | Week A: teacher picks books as usual. Week B: from Sound Out's shelf. A running record (words read correctly) on each book picked | More picks land between 90% and 98% accuracy in week B |
| 4. Next | Teachers and NGOs who make books | A writer's mode that checks a new book against a teaching sequence | One publisher uses it on a real book |

**Risks:** fonts that draw a cluster as two letters side by side; children who read mostly by sight; no device in the classroom (the practice card and the shelf can be printed).

**Next scripts:** Marathi and Nepali use the same Devanagari engine, Assamese the Bengali one. Odia, Gujarati and Gurmukhi have the same Unicode layout and need only their chart lists.

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests, including 20,000 random words
npm run measure    # rebuild results/measure.md
```

Data sources and licences: `DATA.md`. Five-minute guide for judges: `docs/JUDGES.md`.

## AI use

The code was written with an AI coding assistant (Kiro). The app itself uses no AI. Every result is counted from the books.

## Licence

Code: MIT. Book texts: CC BY, credited per book (see `DATA.md`).
