# Sound Out

**Reading levels count words, not the joined letters a child hasn't learned yet. Sound Out checks any Bangla, Hindi or Marathi book against what one child knows.**

Live: **https://rayyankah.github.io/sound-out/** · No account, no install, works offline after the first visit, and nothing about a child leaves the browser.

Made for [ConstructEd 2026](https://constructed-2026.devpost.com/).

![The opening screen: a Level 1 Bangla book as a made-up Class 1 child meets it](docs/look.png)

## The problem

Bangla, Hindi and Marathi write a consonant cluster as one joined shape: ন + ধ becomes ন্ধ, स + त becomes स्त. A child learns the letters and the vowel signs first, and the joined letters later, one by one. There are more than a hundred of them in children's books alone.

Books for beginners are levelled by length, sentences and topic. Nobody counts the joined letters, so I did, in 388 open children's books (`results/measure.md`):

- Of 97 books that StoryWeaver labels **Level 1**, a child who knows every letter, vowel sign and mark, but no joined letters yet, can sound out 90% of the words in only **52**. Below 90%, a text is usually too hard to read alone.
- In Bangla, the median Level 1 book has a joined letter in **13%** of its words, about one word in eight. At Level 3 it is 13.5%. In Marathi it is 15.2% at Level 1. In Hindi it is 5.7%.
- In the Level 1 book "My Friends", the word *friend* is the one she can't sound out, in all three editions: বন্ধু, दोस्त and मित्र.

An adult who reads well no longer sees joined letters as hard, so the adult choosing the book doesn't see what stops the child. In 2024 only 23.4% of Class 3 children in government schools in rural India could read a Class 2 text ([ASER 2024](https://asercentre.org/wp-content/uploads/2022/12/ASER-2024-National-findings.pdf)).

## What it does

1. **Tell** it what the child knows: start from a common point, tap signs on the chart, or run a quick check with the child beside you.
2. **Look** at any book through her eyes. Words with a sign she hasn't learned are underlined, and the sign is marked. The book's own pictures and its English edition are shown beside the pages, so you can follow it without reading the script.
3. **Listen** to her read. Tap the words she misses. Sound Out gives her real accuracy, compares it with what it expected, and shows which signs she has clearly learned or not, with the words as evidence. One press updates her list.
4. **Find** her shelf: all the books in her language sorted for her, with the publisher's level beside each. Or a shelf for a whole group, judged by the child who would find each book hardest.
5. **Choose** the next sign: the one that unlocks the most words in her next books. Every count is exact: learn it and the shelf goes up by that much.
6. **Practise** with a printable card of real words and sentences from the books, and **take her list home**: a link and a QR code open it on a parent's phone.

## How it decides

No model decides anything. Each word is split by its Unicode structure into the parts a child must know: letters, vowel signs, marks, the ra and ya signs, and every other consonant cluster as one joined letter (`src/engine/segment.ts`). A word "can be sounded out" when the child knows all its parts, or knows it by sight. 95% or more is "easy now", 90 to 94% is "with help", under 90% is "not yet".

## How we know (and what we don't)

- Every number on the site and here is made by `npm run measure` from the books in `public/data`, with the app's own engine.
- The split agrees with the Unicode standard's own grapheme rules for 99.99% of 171,823 words in the three languages. Every difference is listed in `results/unicode-check.md`.
- Teaching the most used signs first beats the alphabet-chart order by a wide margin (after 30 signs, 68% of words against 2% in Bangla). A greedy order that always unlocks the most words is within two points of "most used first", so we don't claim a better general order. The value is in counting the books one child will read next.
- The Bangla Level 1 result rests on 13 books, the Marathi one on 40, the Hindi one on 44.
- "Can sound out" is not "can read". Children know some words by sight, and the adult can add those; the listening mode measures real reading.
- No child or teacher has used Sound Out yet.

## The plan to test it

| Step | Who | What we measure | Success looks like |
|---|---|---|---|
| 1. Done | 388 open books | Joined letters by level; teaching orders; the split against Unicode | Shown above |
| 2. A reader checks the split | A native Bangla reader, 60 random words | Words where the split or the signs are wrong | 58 of 60 or better |
| 3. Usability | A parent, a Class 1 or 2 teacher, a reading volunteer | Time to set up a child and find a book; where they get stuck | Under five minutes, without help |
| 4. Pilot, two weeks | One teacher, ten children | Week A: books chosen as usual. Week B: from the shelf. A running record on each book (the listening mode) | More of week B's books land between 90% and 98% accuracy |

## Run it

```
npm install
npm run dev            # http://localhost:5173
npm test               # 45 tests, including 20,000 random words and the Unicode check
npm run measure        # rebuild results/measure.md
npm run check-unicode  # rebuild results/unicode-check.md
```

Data sources and licences: `DATA.md`. Five-minute guide for judges: `docs/JUDGES.md`.

## AI use

The code was written with an AI coding assistant (Kiro). The app itself uses no AI. Every result is counted from the books.

## Licence

Code: MIT. Book texts and pictures: CC BY, credited per book (see `DATA.md`).
