# Love Is Cat Rescue & Recovery website

The person asking may have no website experience. Use plain words and keep replies short.

## Where things are
- `content/cats/*.json`: one file per cat. The filename is the cat's web address.
- `photos/`: cat photos. The build resizes them and removes location data from the published copies.
- `content/settings.json`: email, hours, fees, links.
- `build.mjs`: page wording and layout. `static/assets/`: styles, logo, artwork.
- `.pages.yml`: the editing form. If you add or rename a field, change it here and in `build.mjs` together.
- `site.config.json`: launch switch, web address, contact form key.

## Adding or changing a cat
- Needed: name, status, kitten/adult/senior, a short bio. Ask for whatever is missing in one message. Never invent details, including health, age, or how a cat is with kids and pets.
- Status is `ready`, `healing`, `adopted` or `hidden`.
- Adopted means change the status. Don't delete the file unless asked to delete it.
- Put the photo in `photos/` with a simple name and set `"photo": "/photos/name.jpg"`. HEIC photos don't work, so convert them or ask for a JPG or a screenshot.
- Leave out `sample`. It marks made-up cats, which are dropped at launch.

## Rules
- Run `npm run build` and `npm test`, look at the page, and show the person a preview. Publish only after they say yes.
- "Undo that" means put back the previous version of what changed, as a new commit.
- Don't change the design, wording or settings unless asked.
- Never add adopter names, addresses, phone numbers, applications or medical paperwork. Ask whether anyone in a photo agreed to be shown.
- Never add passwords, card forms, or claims about nonprofit status, results or medical care that the rescue hasn't confirmed.
