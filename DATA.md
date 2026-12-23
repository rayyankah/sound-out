# Where the books come from

| Collection | Source | Pinned commit | Licence |
|---|---|---|---|
| Pratham Books stories (StoryWeaver) | https://github.com/global-asp/pb-source | `9ea530d` | CC BY 4.0, per book |
| African Storybook translations | https://github.com/global-asp/global-asp | `37aa41c` | CC BY, per book |

Only books whose own licence line says plain CC BY are used. Books marked NC, ND or SA are left out (13 Bangla and 14 Hindi). Each book in `public/data/bn.json` and `public/data/hi.json` carries its writer, illustrator and translator, and the app shows them under the book.

**Reading levels** in `data/levels.json` are the publishers' own:
- Pratham Books: StoryWeaver's public search (`https://storyweaver.org.in/api/v1/books-search`), matched to our books by exact title. 37 of 47 Bangla and 126 of 147 Hindi Pratham books matched.
- African Storybook: the level shown on the Global Storybooks sites for Bangladesh and Pakistan, by story number.

**To rebuild everything:**

```
npm run levels    # fetch levels again (about 3 minutes, one request a second)
npm run library   # rebuild public/data/bn.json and hi.json from the pinned commits
npm run measure   # rebuild results/measure.md and results/measure.json
```

Nothing about a child is ever sent anywhere. The app has no server: the lists live in the browser's local storage, or in a file the adult saves.
