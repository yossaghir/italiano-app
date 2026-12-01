# PPTX Course Content Pipeline

Drop `.pptx` lesson files into `/content/courses/` and run:

```bash
npm run generate:courses
```

This deterministic parser (powered by `jszip` + `fast-xml-parser`, **zero AI / zero external APIs**) extracts:
- Slide titles, paragraphs, and bullet lists sorted by lesson number in filename (`Lezione 1 G9.pptx`, `Lezioni 3 & 4 G9.pptx`, `lesson-01.pptx`, etc.).
- Formatting metadata (`<a:rPr>` bold, underline, text color, highlight) automatically tagged as `grammarTargets` for interactive Cloze quizzes.
- Q&A dialogue pairs (`?` followed by `- ` replies), vocabulary (`=`), alternatives (`/`), grammar breakdowns like `(in+la)`, sequences (days of week, numbers, time words), and pronunciation rules (`Sca /ska/`, `Sce /shé/`).
- Client-relevance tags (`riunione`, `cliente`, `disponibile`, `esitare`, `ufficio`, `chiedere`, `ripetere`, etc.) for the **Client Kit**.
- Embedded slide images (`ppt/media/*`) extracted to `/public/courses/<lesson-id>/`.

---

## Bilingual Translations (`EN` & `AR`) Without AI

1. **Global Dictionary (`/content/dictionary.json`)**:
   Maps Italian phrases to `{ "en": "...", "ar": "..." }`.
2. **Inline Speaker Notes**:
   Inside PowerPoint Speaker Notes, you can add inline translations:
   ```text
   Buongiorno, sono disponibile domani. [EN: Good morning, I am available tomorrow.] [AR: صباح الخير، أنا متاح غداً.]
   ```
3. **Missing Translations Workflow**:
   If `npm run generate:courses` encounters any Italian phrase not yet in `dictionary.json` or speaker notes, it does **not** fail. Instead, it writes all missing phrases into `/content/missing-translations.json`:
   ```json
   {
     "Nuova frase italiana": {
       "en": "",
       "ar": ""
     }
   }
   ```
   Copy those entries into `/content/dictionary.json`, fill in `"en"` and `"ar"`, and re-run `npm run generate:courses`.

---

## Image-Only Textbook Slides (`.extra.json`)

For slides that contain scanned textbook pages (`ppt/media/*`) without selectable text, create a companion file matching the `.pptx` filename (e.g. `Lezioni 13 & 14 G9.extra.json`):

```json
{
  "subtitle": {
    "en": "Optional custom subtitle",
    "ar": "عنوان فرعي اختياري"
  },
  "slides": [
    {
      "slideNumber": 9,
      "title": "Dialogo dal manuale",
      "items": [
        {
          "it": "Buongiorno, come posso aiutarla?",
          "en": "Good morning, how can I help you?",
          "ar": "صباح الخير، كيف يمكنني مساعدتك؟",
          "isClientRelevant": true,
          "clientIntent": "greetings"
        }
      ],
      "trueFalseExercises": [
        {
          "statement": "Il cliente chiede una riunione settimanale.",
          "answer": true,
          "en": "The client asks for a weekly meeting.",
          "ar": "يطلب العميل اجتماعاً أسبوعياً."
        }
      ]
    }
  ]
}
```

Re-run `npm run generate:courses` to merge them into `/src/data/generated/`.
