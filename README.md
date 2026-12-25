# Sound Out

**Shows you a children's book the way one beginner sees it, with the spellings they haven't learned swapped for shapes, and tells you which sound to teach first.**

Live: **https://rayyankah.github.io/sound-out/**. It runs in the browser without an account, works offline after the first visit, and keeps each child's list on the device.

Video, 3 minutes: https://youtu.be/0xpQ8YWOU0Y

Made for [ConstructEd 2026](https://constructed-2026.devpost.com/).

![A Level 1 book as a made-up first-year child sees it: the spellings the child hasn't learned are drawn as shapes](docs/look.png)

## The problem

"My Friends" is labelled Level 1, for beginners. A child at the end of the first school year can sound out *have*, *some* and *them*, but not *friends*, because the *ie* in *friend* isn't taught until the second year.

I wanted to know how often this happens, so I counted every word of 312 open English children's books (`results/measure.md`):

- 92 of them are labelled Level 1 by their publishers. A child who knows everything that England's phonics guide teaches in the first school year can sound out 90% of the words in only **1** of the 92.
- A year later, the same child could do it in **80** of the 92. The label suits the second year of school.
- The first-year child is a median of **9** sounds away from a Level 1 book, and 20 of the books are 5 sounds away or fewer.

The label can't show this, and an adult can't see it either, because someone who reads well no longer notices the spelling of *friend*.

It matters because many children never catch up. In 2024, 40% of fourth graders in the United States read below the Basic level ([The Nation's Report Card](https://www.nationsreportcard.gov/reports/reading/2024/g4_8/)), and in low- and middle-income countries about 70% of ten-year-olds can't read a simple text ([World Bank and UNICEF, 2022](https://www.worldbank.org/en/news/press-release/2022/06/23/70-of-10-year-olds-now-in-learning-poverty-unable-to-read-and-understand-a-simple-text)).

## What it does

1. **Tell it what the child knows.** Start from a school stage, tap sounds on or off, or run a quick check with the child beside you.
2. **Look at a book as the child sees it.** Every spelling the child hasn't learned is drawn as a made-up shape. Teach one sound, and its shapes turn back into letters across the whole book.
3. **Follow the plan for that book.** The app lists the sounds that stand between the child and 90% of the words, in the order that gets there soonest.
4. **Listen to the child read.** Tap the words that go wrong. The app compares the reading with the list and corrects the list, showing the words behind each change.
5. **Find books that fit.** Every book is sorted for this child, or for a group, and a book that is too hard says how many sounds away it is.
6. **Practise and share.** Print a card with real words and sentences from the books, or send the list to another phone with a QR code.

You can also paste any text of your own.

## Five languages

| Language | Books | Labelled Level 1 | Fit the sample child |
|---|---|---|---|
| English | 312 | 92 | 1 |
| Spanish | 36 | 5 | 4 |
| Hindi | 177 | 49 | 41 |
| Bangla | 76 | 18 | 7 |
| Marathi | 135 | 40 | 10 |

The sample child differs by language. In English the child has finished the first school year. In Spanish the child knows every letter but no blends such as *br*. In Hindi, Bangla and Marathi the child knows every letter and vowel sign but no joined letters such as ন্ধ.

"My Friends" is in the library in four languages, and the word for *friend* is blocked for the sample child in each one: *friend*, दोस्त, বন্ধু and मित्र.

## How it decides

Each word is split into the parts a reader has to know (`src/engine/segment.ts`).

- **English:** the letters are matched to the sounds in the CMU Pronouncing Dictionary, so *ie* in *friend* and *ie* in *pie* are two different things to learn (`scripts/align-english.ts`).
- **Spanish:** fixed spelling rules, such as *c* before *e* and *gu* before *i* (`src/engine/latin.ts`).
- **Hindi, Bangla and Marathi:** the Unicode structure of each syllable.

A word can be sounded out when the child knows all of its parts or knows the whole word by sight. At 95% of the words or more a book is "easy now", at 90 to 94% it is "fine with help", and below that it is "not yet".

## How I checked it

- **English, against a national phonics guide.** Letters and Sounds lists words for each stage. Of its 556 words for the first year, a first-year child in Sound Out can sound out **543**. Of its 139 words for the second year, **136** stay out of reach. All the disagreements are in `results/phonics-check.md`.
- **Hindi, Bangla and Marathi, against the Unicode standard.** The split agrees for 171,802 of 171,823 words. The differences are in `results/unicode-check.md`.
- **Against the simple rule "teach the most used sound first".** Over a whole library, that rule does as well as Sound Out. In English, both reach 49.4% of the words after 30 sounds, and the usual teaching order reaches 37.6%. Sound Out's own count is useful for one child and the next few books.

## What it can't tell you yet

- So far it has been tested on books and word lists. A classroom comes next, and the plan is below.
- "Can sound out" doesn't mean the child understands the word. The listening step measures real reading, one book at a time.
- The English split follows American pronunciation.
- The Spanish shelf has 36 books, and only 5 are labelled Level 1. Spanish has been checked with hand-picked words only.

## The plan to test it

| Step | Who | What I measure | It works if |
|---|---|---|---|
| 1. Done | 736 open books | How well Level 1 fits a first-year child, and the split against two outside standards | See above |
| 2. Reader check | One fluent reader for each language, 60 random words | Words that are split wrongly | 58 of 60 are right |
| 3. First use | A parent, a first-year teacher and a reading volunteer | Time to set up a child and find a book, and where they get stuck | Under five minutes without help |
| 4. Two-week pilot | One teacher and ten children | In week one the teacher picks books as usual, in week two from the shelf. Every reading is recorded with the listening step | More of the second week's books land between 90% and 98% correct |

If step 4 shows no difference, the shelf isn't helping, and I would keep only the listening step and the practice card.

## Run it

```
npm install
npm run dev             # http://localhost:5173
npm test                # 64 tests, including 20,000 random words
npm run measure         # rebuild results/measure.md
npm run check-phonics   # rebuild results/phonics-check.md
npm run check-unicode   # rebuild results/unicode-check.md
```

Sources and licences are in `DATA.md`, and `docs/JUDGES.md` is a five-minute tour.

## Licence

The code is under the MIT licence. Book texts and pictures are CC BY, credited on each book's page.
