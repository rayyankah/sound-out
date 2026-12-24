# Five minutes with Sound Out

Open **https://rayyankah.github.io/sound-out/**. You don't need to read Bangla: every page of the opening book has its picture and its English line.

1. **0:00 · The opening page.** A real Level 1 book, "আমার বন্ধুরা" (My Friends), as Mitu meets it. Mitu is made up: a child at the end of Class 1 who knows every letter and vowel sign but no joined letters. Underlined words have a sign she hasn't learned. The big number says she can sound out 81% of the words, under the 90% line.
2. **0:30 · Teach one sign.** On the right, press **Knows it now** next to ন্ধ (shown as ন + ধ). Ten words lose their underline, the number goes to 95%, and the book moves to *Easy now*. That joined letter is in বন্ধু, *friend*.
3. **1:00 · Listen to her read.** Press **Listen to Mitu read it**. The underlines disappear. Tap two or three words as if she had missed them, then press **Mitu has finished**. You get her real accuracy beside the one Sound Out expected, and the signs she clearly knows or doesn't, with the words as evidence. Press **Save and update the list**.
4. **1:45 · Her shelf** (step 3). All 76 Bangla books, sorted for her, with covers and the publisher's level. At the bottom, **Make a link and a QR code** and scan it with your phone: the same list opens there.
5. **2:30 · Next sign** (step 4). The signs that unlock the most words in her next books, with exact counts, compared with "next on the chart" and "most used".
6. **3:00 · Practise** (step 5). A printable card of real words and sentences. Press **Mitu has learned it** and go back to the shelf.
7. **3:30 · Your own text.** On step 2, press **Check your own text** and type or paste any Bangla, Hindi or Marathi. The count updates as you type. Try English or old Bijoy-font text to see how it answers.
8. **4:00 · हिन्दी and मराठी** at the top. The same book in Hindi and Marathi, where *friend* is दोस्त and मित्र, both with a joined letter.
9. **4:30 · How we know** (top right). The measurement behind every number, with its limits.

## Where things are in the code

| File | What it does |
|---|---|
| `src/engine/segment.ts` | Splits a word into aksharas and the signs a child must know |
| `src/engine/library.ts` | Book shares, the shelf, next-sign counts, practice words and sentences, the running record |
| `scripts/build-library.ts` | Builds the library from the open books at pinned commits |
| `scripts/measure.ts` | Makes every published number (`results/measure.md`) |
| `scripts/check-unicode.ts` | Compares the split with Unicode's grapheme rules (`results/unicode-check.md`) |
| `test/` | Known words in two scripts, 20,000 random strings, exact-count checks on the real library, the running record |

## Questions you may have

- **Is this a reading test?** The book view is not: it says which words a child can sound out from the signs she knows. The listening mode is a simple running record, the check teachers already use, and it is what corrects the list.
- **Where do the levels come from?** From the publishers: StoryWeaver for Pratham Books, Global Storybooks for African Storybook translations.
- **Does any data leave the browser?** No. There is no server and no tracking. A shared link carries the list inside itself.
- **Why not AI?** The answer is in the script itself. Counting is exact and the same every time.
