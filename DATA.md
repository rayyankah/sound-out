# Where the books come from

| Collection | Source | Pinned commit | Licence |
|---|---|---|---|
| Pratham Books stories (StoryWeaver) | https://github.com/global-asp/pb-source | `9ea530d` | CC BY 4.0, per book |
| African Storybook translations | https://github.com/global-asp/global-asp | `37aa41c` | CC BY, per book |
| Book covers and pictures | https://github.com/global-asp/pb-imagebank and https://github.com/global-asp/gsn-imagebank | `master`, fetched 24 Dec 2026 | CC BY 4.0, per picture |

Only books whose own licence line says plain CC BY are used. Books marked NC, ND or SA are left out (13 Bangla, 14 Hindi, 1 Marathi). Each book in `public/data/*.json` carries its writer, illustrator and translator, and the app shows them under the book. Pictures are used only when their own licence line says CC BY.

**English lines** under a page come from the English edition of the same Pratham story, used only when it has the same number of pages (38 Bangla, 110 Hindi and 112 Marathi books). **Page pictures** are shown only for "My Friends", where I checked their order by eye; other books show their cover.

**Reading levels** in `data/levels.json` are the publishers' own:
- Pratham Books: StoryWeaver's public search (`https://storyweaver.org.in/api/v1/books-search`), matched by exact title. 37 of 47 Bangla, 126 of 147 Hindi and 120 of 136 Marathi Pratham books matched.
- African Storybook: the level shown on the Global Storybooks sites for Bangladesh and Pakistan, by story number.

**To rebuild everything:**

```
npm run levels           # fetch the levels again (a few minutes, one request a second)
python scripts/covers.py # fetch covers and the picture list again (needs Pillow)
npm run library          # rebuild public/data from the pinned commits
npm run measure          # rebuild results/measure.md
npm run check-unicode    # rebuild results/unicode-check.md
```

Nothing about a child is ever sent anywhere. The app has no server: lists live in the browser's local storage, in a file the adult saves, or inside a link the adult shares.
