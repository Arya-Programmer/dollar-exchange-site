# dollar.krd

The market price of the dollar in Kurdistan and Iraq, on one fast page.

- `lib/rates.js` reads the public preview of the [@iraqborsa](https://t.me/s/iraqborsa) Telegram channel and works out the price per city.
- `lib/page.js` is the page: HTML, CSS and the small script that switches city and converts.
- `lib/scenes.js` has the animated landmark on each city card.
- `lib/droplets.js` lets the city cards be dragged and merge like water droplets.
- `api/index.js` serves it on Vercel. The edge caches it and refreshes it in the background once a minute.

There are no packages to install, no build step, no database and no environment variables.

```bash
npm run dev    # http://localhost:3000
npm test
npx vercel --prod
```
