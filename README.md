# Bici

School bike bus monitoring with KoboToolbox: [antoniotorres.eu/bici](https://antoniotorres.eu/bici/).

## Run and test

```sh
python -m http.server 8000 --directory site
npm test
npm run forms    # rewrites forms/*.xlsx from forms/definitions.mjs
```

`node tests/mock-kobo.mjs` stands in for KoboToolbox at `http://localhost:8787`. Requires Node 22 for the tests.
Nothing to install.

## Licence

All rights reserved. See [LICENSE](LICENSE).
