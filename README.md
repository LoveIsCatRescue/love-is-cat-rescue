# Love Is Cat Rescue & Recovery

`npm ci`, then `npm run build` writes the site to `dist/`. `npm test` checks it. `GUIDE.md` is for the person who updates the cats.

## Putting it online
1. **Hosting:** in Cloudflare, go to Workers & Pages > Create application and connect this repository through GitHub (not by URL, which makes a copy). Project name `love-is-cat-rescue`, build command `npm run build`, deploy command `npx wrangler deploy`.
2. **Editing form:** a person with write access signs in at https://app.pagescms.org with GitHub, installs it on this repository only, then invites editors by email under Collaborators. `/admin` on the site forwards there.
3. **Contact form:** create an access key at https://web3forms.com for the rescue's email and put it in `contactFormKey` in `site.config.json`. The key is meant to be public. Without one, the form opens the visitor's email app.
4. **Domain:** add it under the Cloudflare project's Settings > Domains & Routes and set `url` in `site.config.json`, for example `https://example.org`.

## Before launch
- [ ] Real cats added
- [ ] Rescue details and donation link filled in
- [ ] The rescue has confirmed every claim on the page, especially the four recovery steps
- [ ] Application link opens and accepts responses
- [ ] Test note received (check spam)
- [ ] Editor tested on a phone: add a cat, mark it adopted

Then set `"launched": true` in `site.config.json`. This removes the draft notice, sample cats and [ADD ...] notes, and lets search engines list the site.
