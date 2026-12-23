# Five minutes with Sound Out

Open **https://rayyankah.github.io/sound-out/**. You don't need to read Bangla or Hindi.

1. **0:00 · The opening page.** A real Level 1 book, "আমার বন্ধুরা" (My Friends), as Mitu meets it. Mitu is made up: a child at the end of Class 1 who knows every letter and vowel sign but no joined letters. Underlined words have a sign she hasn't learned. The big number says she can sound out 81% of the words, under the 90% line.
2. **0:30 · Teach one sign.** On the right, press **Knows it now** next to ন্ধ. Ten words lose their underline, the number goes to 95%, and the book moves to "Easy now". That joined letter is in বন্ধু, *friend*.
3. **1:00 · Tap any word.** A sheet shows the word's parts and which part is missing.
4. **1:30 · Her shelf** (step 3). All 76 Bangla books, sorted for Mitu. The note under the totals compares the publisher's Level 1 with Mitu's band.
5. **2:30 · Next sign** (step 4). The signs that unlock the most words in her next books, with exact counts, and a comparison with "next on the chart" and "most used".
6. **3:00 · Practise** (step 5). A printable card of real words and sentences she can read once she knows the sign. Press **Mitu has learned it** and go back to the shelf.
7. **3:30 · Your own text.** On step 2, press **Check your own text** and paste any Bangla or Hindi. Try English or old Bijoy-font text to see how it answers.
8. **4:00 · हिन्दी** at the top. The same book in Hindi, "मेरे दोस्त", with दोस्त blocked by स्त.
9. **4:30 · How we know** (top right). The measurement behind every number, with its limits.

## Where things are in the code

| File | What it does |
|---|---|
| `src/engine/segment.ts` | Splits a word into aksharas and the signs a child must know |
| `src/engine/library.ts` | Book shares, the shelf, next-sign counts, practice words and sentences |
| `scripts/build-library.ts` | Builds the library from the open books at pinned commits |
| `scripts/measure.ts` | Makes every published number (`results/measure.md`) |
| `test/` | Known words in both scripts, 20,000 random strings, exact-count checks on the real library |

## Questions you may have

- **Is this a reading test?** No. It says which words a child can sound out from the signs she knows. Sight words can be added.
- **Where do the levels come from?** From the publishers: StoryWeaver for Pratham Books, Global Storybooks for African Storybook translations.
- **Does any data leave the browser?** No. There is no server and no tracking.
- **Why not AI?** The answer is in the script itself. Counting is exact and the same every time.
