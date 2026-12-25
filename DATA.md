# Where the data comes from

## Books

| Collection | Source | Pinned commit | Licence |
|---|---|---|---|
| Pratham Books stories (StoryWeaver) | https://github.com/global-asp/pb-source | `9ea530d` | CC BY 4.0, per book |
| African Storybook, English originals | https://github.com/global-asp/asp-source | `b5c3d5b` | CC BY, per book |
| African Storybook, translations | https://github.com/global-asp/global-asp | `37aa41c` | CC BY, per book |
| Covers and pictures | https://github.com/global-asp/pb-imagebank and https://github.com/global-asp/gsn-imagebank | fetched 24 and 25 December 2026 | CC BY, per picture |

Only books whose own licence line says plain CC BY are used, and NC, ND and SA books are left out. In English there are hundreds more, so only books with a publisher's level are included. Each book in `public/data/*.json` carries its writer, illustrator and translator, and the app shows them under the book.

The English lines under a page come from the English edition of the same story, and only when it has the same number of pages. Page pictures are shown for "My Friends" and "The hungry crocodile", whose order I checked by eye. Other books show their cover.

## Reading levels

`data/levels.json` holds the publishers' own levels:

- Pratham Books: StoryWeaver's public search, matched by exact title. For English, which has thousands of titles, the writer or translator has to match as well. 284 of 396 English, 126 of 147 Hindi, 37 of 47 Bangla and 120 of 136 Marathi books matched.
- African Storybook: the level shown on the Global Storybooks sites, by story number (40 stories).

## English spelling and sounds

- CMU Pronouncing Dictionary (https://github.com/cmusphinx/cmudict), BSD licence. It has 95.3% of the words in the English books. The rest, mostly names, are split by common spelling rules.
- Peter Norvig's word counts (https://norvig.com/ngrams/), used to choose which 25,000 common words to include for pasted text.
- Letters and Sounds, Department for Education and Skills, England, 2007, Crown copyright. It gives the order of sounds for the three English stages, the common words of each stage, and the word lists used as an outside check (`data/phonics-guide-words.json`).

## Rebuild everything

```
npm run levels            # fetch the levels again, one request a second
python scripts/covers.py  # fetch new covers and pictures (needs Pillow)
npm run library           # rebuild the books and the English word list
npm run measure           # rebuild results/measure.md
npm run check-phonics     # rebuild results/phonics-check.md
npm run check-unicode     # rebuild results/unicode-check.md
```

## Children's lists

There is no server. A list is kept in the browser's local storage, in a file that the adult saves, or inside a link that the adult shares.
