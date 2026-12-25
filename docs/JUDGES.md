# Sound Out in five minutes

Open **https://rayyankah.github.io/sound-out/**. If you have been there before, use a private window so that you start with the sample child.

1. **The first screen.** "My Friends" is labelled Level 1. Sam, a made-up child at the end of the first school year, can sound out **71%** of it. The shapes are spellings Sam hasn't learned. Try to read page 2 aloud.
2. **Teach one sound.** Press **Teach it** beside *ie as in friend*. Eight words turn back into letters, and the number goes to **82%**. The panel says three more sounds would make the book fit.
3. **What you see.** Press it to get the ordinary page back, with the new spellings underlined. Tap any word to see its parts.
4. **Listen to Sam read it.** Press it, tap two words as if Sam had missed them, then **Sam has finished**. You get the accuracy, what the list predicted, and the sounds to add or take off.
5. **Sam's shelf** (step 3). Every English book sorted for Sam. A book that is too hard says how many sounds away it is.
6. **Next sound** (step 4). The sounds that open the most words in the books Sam is closest to reading. Press **Make a practice card** for a page you can print.
7. **Use your own text** (step 2). Paste a few sentences from any page.
8. **Books in: Hindi**, Bangla or Marathi. It is the same story, and the word for *friend* is blocked again. In Spanish it is *hambriento*, hungry, in a story about a crocodile.
9. **The numbers** (top right). Each dot is a book labelled Level 1. One of 92 fits a first-year child.

## Where things are

| File | What it does |
|---|---|
| `scripts/align-english.ts` | Matches the letters of an English word to its sounds |
| `src/engine/latin.ts`, `src/engine/segment.ts` | Split a word into the parts a reader has to know |
| `src/engine/library.ts` | Shares, plans, the shelf, next sounds, practice words, the reading record |
| `src/ui/shapes.ts` | The made-up shapes |
| `scripts/measure.ts` | Makes every published number |
| `scripts/check-phonics.ts`, `scripts/check-unicode.ts` | The two outside checks |
| `test/` | 64 tests |

## Questions you may have

- **Where do the levels come from?** From the publishers: StoryWeaver for Pratham Books and Global Storybooks for African Storybook.
- **Why 90%?** Teachers use 90% and 95% correct in running records. Researchers still argue about the exact numbers.
- **Aren't there decodable books and decodability scores already?** Yes. Decodable books are written for one teaching order, and scores such as Lexile's rate a text for a general reader. I found no tool that checks any book against one child's own list and corrects that list from the child's reading.
- **Where do children's lists go?** They stay in the browser. A shared link carries the list inside itself.
