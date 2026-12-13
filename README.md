# bici

Tools for cycling projects. The first is the monitoring of school bike buses ("comboios de bicicletas"): forms that
the maquinistas fill in KoboCollect, analysed in the kobo-viewer.

## Layout

| Path | What |
|---|---|
| `forms/` | XLSForms for KoboToolbox and their contract with kobo-viewer (see `forms/README.md`) |
| `forms/media/` | Example media files for the trip form, with invented data |
| `tools/build-forms.mjs` | Writes `forms/*.xlsx` from `forms/definitions.mjs`, with no dependencies |
| `tests/` | Checks of the forms |

## Commands

Requires Node 22.

```sh
npm test              # checks the forms and that the committed .xlsx files are current
npm run forms         # rewrites forms/*.xlsx from forms/definitions.mjs
```

No survey data, tokens or real names belong in this repository: examples use invented data only.
