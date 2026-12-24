# Measurements

Made by `npm run measure` on 2026-12-24. Engine: `src/engine`. Books: `public/data`.

## Bangla

76 books, 24,003 words. 12.9% of words have a joined letter or a ra/ya sign. 108 different ones appear.

| Publisher level | Books | Median words | Words with a joined letter (median book) | Pages with one (median book) | End-of-Class-1 child can sound out (median book) | Books at 90%+ | Books at 95%+ |
|---|---|---|---|---|---|---|---|
| StoryWeaver 1 | 13 | 107 | 13% | 81.8% | 87% | 6 | 4 |
| StoryWeaver 2 | 18 | 283 | 8.4% | 92.5% | 91.6% | 11 | 2 |
| StoryWeaver 3 | 6 | 1058 | 13.5% | 100% | 86.5% | 2 | 0 |
| Global Storybooks 1 | 5 | 36 | 15% | 37.5% | 85% | 1 | 0 |
| Global Storybooks 2 | 10 | 127 | 11.8% | 72.7% | 88.2% | 1 | 1 |
| Global Storybooks 3 | 8 | 373.5 | 17.6% | 100% | 82.4% | 0 | 0 |
| Global Storybooks 4 | 4 | 508 | 11.2% | 97.5% | 88.8% | 1 | 0 |
| Global Storybooks 5 | 2 | 796.5 | 14.4% | 100% | 85.6% | 0 | 0 |

For the same End-of-Class-1 child, 26 of all 76 books are at 90% or more, and 9 at 95% or more.

Teaching order: share of words a child can sound out after the first N signs (order learned on half the books, tested on the other half, averaged over both halves).

| Order | 10 | 20 | 30 | 40 | 50 | 60 | 80 |
|---|---|---|---|---|---|---|---|
| Alphabet chart (vowels, letters, then signs, then joined letters) | 1.2% | 1.6% | 2% | 4.1% | 36.3% | 86.8% | 92% |
| Most used first | 13% | 39.4% | 67.9% | 83.1% | 90.4% | 93.4% | 97.4% |
| Greedy: unlock the most words next | 13% | 40.5% | 67.9% | 83.8% | 90.4% | 93.8% | 97.4% |

The greedy order is within a point or two of "most used first". The big difference is between the chart and either of them.

Splitter check: our akshara boundaries match Unicode 16.0 grapheme clusters for 24,001 of 24,003 words (99.99%). Details in results/unicode-check.md.

For the End-of-Class-1 child, a StoryWeaver Level 1 book picked at random is at 90% or more 6 times in 13. Every book on Sound Out's "easy now" and "with help" shelf is, by construction.

## Hindi

177 books, 90,605 words. 8.1% of words have a joined letter or a ra/ya sign. 167 different ones appear.

| Publisher level | Books | Median words | Words with a joined letter (median book) | Pages with one (median book) | End-of-Class-1 child can sound out (median book) | Books at 90%+ | Books at 95%+ |
|---|---|---|---|---|---|---|---|
| StoryWeaver 1 | 44 | 130.5 | 5.7% | 55.6% | 94.3% | 36 | 15 |
| StoryWeaver 2 | 50 | 324 | 7.8% | 88.6% | 92.2% | 42 | 9 |
| StoryWeaver 3 | 26 | 1164.5 | 7.9% | 100% | 92.1% | 19 | 3 |
| StoryWeaver 4 | 6 | 1822 | 8.4% | 100% | 91.6% | 4 | 1 |
| Global Storybooks 1 | 5 | 42 | 4.8% | 25% | 95.2% | 5 | 3 |
| Global Storybooks 2 | 10 | 156.5 | 4.5% | 45.8% | 95.5% | 9 | 5 |
| Global Storybooks 3 | 8 | 482.5 | 7.8% | 93% | 92.2% | 6 | 1 |
| Global Storybooks 4 | 4 | 645 | 6.4% | 96.2% | 93.6% | 3 | 0 |
| Global Storybooks 5 | 2 | 1008.5 | 5.4% | 96.9% | 94.6% | 2 | 0 |

For the same End-of-Class-1 child, 139 of all 177 books are at 90% or more, and 39 at 95% or more.

Teaching order: share of words a child can sound out after the first N signs (order learned on half the books, tested on the other half, averaged over both halves).

| Order | 10 | 20 | 30 | 40 | 50 | 60 | 80 |
|---|---|---|---|---|---|---|---|
| Alphabet chart (vowels, letters, then signs, then joined letters) | 0.3% | 2% | 2.3% | 3.5% | 9.9% | 27% | 93.2% |
| Most used first | 17.4% | 40.7% | 65.2% | 83.3% | 90.4% | 93.9% | 97.5% |
| Greedy: unlock the most words next | 17.7% | 42.8% | 66.1% | 83.3% | 90.4% | 94.2% | 97.6% |

The greedy order is within a point or two of "most used first". The big difference is between the chart and either of them.

Splitter check: our akshara boundaries match Unicode 16.0 grapheme clusters for 90,587 of 90,605 words (99.98%). Details in results/unicode-check.md.

For the End-of-Class-1 child, a StoryWeaver Level 1 book picked at random is at 90% or more 36 times in 44. Every book on Sound Out's "easy now" and "with help" shelf is, by construction.

## Marathi

135 books, 57,215 words. 22.5% of words have a joined letter or a ra/ya sign. 168 different ones appear.

| Publisher level | Books | Median words | Words with a joined letter (median book) | Pages with one (median book) | End-of-Class-1 child can sound out (median book) | Books at 90%+ | Books at 95%+ |
|---|---|---|---|---|---|---|---|
| StoryWeaver 1 | 40 | 107 | 15.2% | 81.8% | 84.8% | 10 | 2 |
| StoryWeaver 2 | 49 | 270 | 19.6% | 100% | 80.4% | 4 | 1 |
| StoryWeaver 3 | 24 | 846.5 | 25.5% | 100% | 74.5% | 0 | 0 |
| StoryWeaver 4 | 7 | 1472 | 25.2% | 100% | 74.8% | 0 | 0 |

For the same End-of-Class-1 child, 17 of all 135 books are at 90% or more, and 4 at 95% or more.

Teaching order: share of words a child can sound out after the first N signs (order learned on half the books, tested on the other half, averaged over both halves).

| Order | 10 | 20 | 30 | 40 | 50 | 60 | 80 |
|---|---|---|---|---|---|---|---|
| Alphabet chart (vowels, letters, then signs, then joined letters) | 0.4% | 1.1% | 1.4% | 3.7% | 6.4% | 58.4% | 82.1% |
| Most used first | 8.5% | 30.7% | 55.8% | 75.1% | 85.6% | 91.2% | 95.6% |
| Greedy: unlock the most words next | 10.7% | 30.7% | 55.9% | 74.9% | 86.1% | 91.3% | 95.6% |

The greedy order is within a point or two of "most used first". The big difference is between the chart and either of them.

Splitter check: our akshara boundaries match Unicode 16.0 grapheme clusters for 57,214 of 57,215 words (99.99%). Details in results/unicode-check.md.

For the End-of-Class-1 child, a StoryWeaver Level 1 book picked at random is at 90% or more 10 times in 40. Every book on Sound Out's "easy now" and "with help" shelf is, by construction.

