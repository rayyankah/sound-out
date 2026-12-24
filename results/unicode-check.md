# Our splitter against the Unicode standard

Made 2026-12-24 with Node v24.11.1 (ICU 77.1, Unicode 16.0). For each distinct word, our akshara boundaries are compared with `Intl.Segmenter` grapheme clusters.

## Bangla

Same boundaries for 24,001 of 24,003 words (99.99%), 5,130 of 5,132 distinct words.

Every disagreement, most frequent first (up to 30):

| Word | Times | Ours | Unicode |
|---|---|---|---|
| ঢ্ঁযাড়স | 1 | ঢ্ঁ|যা|ড়|স | ঢ্ঁযা|ড়|স |
| শ্‌শ্‌শ্‌ | 1 | শ্‌শ্‌শ্‌ | শ্‌|শ্‌|শ্‌ |

## Hindi

Same boundaries for 90,587 of 90,605 words (99.98%), 8,057 of 8,062 distinct words.

Every disagreement, most frequent first (up to 30):

| Word | Times | Ours | Unicode |
|---|---|---|---|
| ठुड्‌डी | 7 | ठु|ड्‌डी | ठु|ड्‌|डी |
| गड्‌डे | 4 | ग|ड्‌डे | ग|ड्‌|डे |
| गड्‌डा | 4 | ग|ड्‌डा | ग|ड्‌|डा |
| लड्‌डू | 2 | ल|ड्‌डू | ल|ड्‌|डू |
| गड्‌डाः | 1 | ग|ड्‌डाः | ग|ड्‌|डाः |

## Marathi

Same boundaries for 57,214 of 57,215 words (100.00%), 13,228 of 13,229 distinct words.

Every disagreement, most frequent first (up to 30):

| Word | Times | Ours | Unicode |
|---|---|---|---|
| तु्म्ही | 1 | तु्|म्ही | तु्म्ही |

