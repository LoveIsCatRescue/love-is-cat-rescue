// Turns content/ and photos/ into the finished website in dist/.
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STATUS = { ready: 'Ready now', healing: 'Still healing', adopted: 'Adopted', hidden: 'Hidden' };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const readJson = async (file) => {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (e) { throw new Error(`Could not read ${path.basename(file)}: ${e.message}`); }
};
// Only full https links reach the page.
const link = (v) => { try { const u = new URL(String(v ?? '').trim()); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };

async function loadCats(root, launched, warn) {
  const dir = path.join(root, 'content/cats');
  const cats = [];
  for (const file of (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).sort()) {
    const cat = await readJson(path.join(dir, file));
    const slug = file.slice(0, -5).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    if (!cat.name) throw new Error(`${file} needs a name.`);
    if (!STATUS[cat.status]) throw new Error(`${file} has a status the website doesn't know: "${cat.status}".`);
    if (cat.status === 'hidden') continue;
    if (cat.sample && launched) { warn(`${cat.name} is a sample cat, so it was left off the live site.`); continue; }
    cats.push({ ...cat, slug });
  }
  return cats;
}

// Resizes each photo and drops hidden details such as where it was taken.
// The name changes with the photo, so browsers never show an old one.
async function makePhoto(root, out, cat, warn) {
  if (!cat.photo) return null;
  const base = path.join(root, 'photos');
  const src = path.resolve(root, '.' + path.posix.join('/', String(cat.photo)));
  if (!src.startsWith(base + path.sep)) { warn(`${cat.name}: photo must be in the photos folder.`); return null; }
  try {
    const input = await fs.readFile(src);
    const name = `photos/${cat.slug}-${createHash('sha256').update(input).digest('hex').slice(0, 8)}`;
    await sharp(input).rotate().resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(out, `${name}.webp`));
    await sharp(input).rotate().resize(1200, 630, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80 }).toFile(path.join(out, `${name}-share.jpg`));
    return name;
  } catch (e) {
    warn(`${cat.name}: photo could not be used (${e.message}). Showing a drawing instead.`);
    return null;
  }
}

export async function build({ root = HERE, out = path.join(HERE, 'dist'), config } = {}) {
  const warnings = [];
  const warn = (m) => warnings.push(m);
  const site = { ...(await readJson(path.join(root, 'site.config.json'))), ...config };
  const s = await readJson(path.join(root, 'content/settings.json'));
  const launched = site.launched === true;
  const url = link(site.url).replace(/\/$/, '');

  await fs.rm(out, { recursive: true, force: true });
  await fs.cp(path.join(root, 'static'), out, { recursive: true });
  await fs.mkdir(path.join(out, 'cats'), { recursive: true });
  await fs.mkdir(path.join(out, 'photos'), { recursive: true });

  const cats = await loadCats(root, launched, warn);
  await Promise.all(cats.map(async (c) => { c.img = await makePhoto(root, out, c, warn); }));
  const here = cats.filter((c) => c.status !== 'adopted');
  const homes = cats.filter((c) => c.status === 'adopted');

  // Before launch, missing details show as [ADD ...]. After launch they are left out.
  const need = (key, label) => { if (s[key]) return esc(s[key]); if (launched) return ''; return `[ADD ${label}]`; };
  const apply = link(s.application_url), donate = link(s.donate_url);
  if (launched) for (const [k, v] of Object.entries({ url, application_url: apply, donate_url: donate })) if (!v) warn(`${k} is missing or is not a full https link.`);
  const mail = `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`;
  const facebook = link(s.facebook);
  const reach = `${facebook ? `<a href="${esc(facebook)}">message us on Facebook</a> or ` : ''}email ${mail}`;
  const facts = (c) => [c.sex, c.age, c.look].filter(Boolean).map(esc).join(', ');
  const photo = (c, root, lazy = true) => c.img
    ? `<img class="photo" src="${root}${c.img}.webp" alt="${esc(c.name)}${c.look ? ', ' + esc(c.look.toLowerCase()) : ''}"${lazy ? ' loading="lazy"' : ''}>`
    : `<img class="photo none" src="${root}assets/fluffy.png" alt="Photo of ${esc(c.name)} coming soon">`;
  const tag = (c) => `<span class="tag ${c.status}">${STATUS[c.status]}</span>`;

  const page = ({ title, desc, body, root = '', share = 'assets/logo.webp', file }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${launched ? '' : '<meta name="robots" content="noindex">\n'}<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${url && file !== undefined ? `<meta property="og:url" content="${esc(url)}/${file}">\n<link rel="canonical" href="${esc(url)}/${file}">\n<meta property="og:image" content="${esc(url)}/${share}">\n` : ''}<link rel="icon" href="${root}assets/fluffy.png">
<link rel="stylesheet" href="${root}assets/style.css">
<script type="module" src="${root}assets/site.js"></script>
</head>
<body>
${launched ? '' : '<p class="draft">Draft website. Some details are still being added.</p>\n'}<header><div class="wrap">
<a class="brand" href="${root}index.html"><img src="${root}assets/sit.png" alt=""><span><b>Love Is</b><i>Cat Rescue &amp; Recovery</i></span></a>
<nav aria-label="Main"><a href="${root}index.html#cats">Adopt</a><a href="${root}index.html#recovery">Recovery</a><a href="${root}index.html#help">Get involved</a><a href="${root}index.html#found">Found a cat?</a><a class="btn fill" href="${root}index.html#donate">Donate</a></nav>
</div></header>
<main>
${body}
</main>
<footer><div class="wrap">
<div class="row"><img src="${root}assets/logo.webp" alt="Love Is Cat Rescue &amp; Recovery"><p>${mail}${s.phone ? `<br>${esc(s.phone)}` : ''}${[['Facebook', s.facebook], ['Instagram', s.instagram]].filter(([, v]) => link(v)).map(([n, v]) => `<br><a href="${esc(link(v))}">${n}</a>`).join('')}${!launched && !s.facebook && !s.instagram ? '<br>[ADD SOCIAL LINKS]' : ''}</p></div>
<nav aria-label="Footer"><a href="${root}index.html#cats">Adopt</a><a href="${root}index.html#help">Foster</a><a href="${root}index.html#donate">Donate</a><a href="${root}index.html#found">Found a cat?</a></nav>
</div></footer>
</body>
</html>
`;

  const icon = (d) => `<svg width="76" height="76" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="38" fill="#0d0d0d"/><path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  const tags = (c) => ['all', c.status, c.group === 'Kitten' ? 'kitten' : ''].filter(Boolean).join(' ');
  const filters = [['all', 'All cats'], ['ready', 'Ready now'], ['healing', 'Still healing'], ['kitten', 'Kittens']].filter(([k]) => here.some((c) => tags(c).split(' ').includes(k)));
  const top = [['Where we are', need('address', 'ADDRESS OR AREA')], ['Hours', need('hours', 'HOURS')], ['Email', mail], ['Phone', esc(s.phone)]].filter(([, v]) => v);

  const home = `<section class="hero"><div class="wrap">
<div class="words"><h1>Love is giving a cat a chance of a loving home</h1>
<p class="lead">We take in sick, injured and abandoned cats, see them through recovery, and find each one a home that fits.</p>
<div class="row"><a class="btn fill" href="#cats">Meet the cats</a>${apply ? `<a class="btn" href="${esc(apply)}">Apply to adopt</a>` : ''}</div></div>
<img class="logo" src="assets/logo.webp" width="1050" height="600" alt="Love Is Cat Rescue &amp; Recovery logo: black cats climbing over the letters on a burst of watercolor paint">
</div><img class="perch" src="assets/lie.png" alt=""></section>
<section class="facts" aria-label="Contact details"><div class="wrap">${top.map(([k, v]) => `<p><strong>${k}</strong><br>${v}</p>`).join('')}</div></section>

<section id="cats"><div class="wrap stack">
<div class="top"><div><h2>Cats looking for a home</h2><p>${here.length ? 'Some are ready now. Others are still healing, and you can ask about them today.' : `No cats are listed right now. Write to ${mail} and tell us who you are hoping to meet.`}</p></div>
${filters.length > 2 ? `<div class="row" role="group" aria-label="Filter cats">${filters.map(([k, l], i) => `<button class="chip" type="button" data-filter="${k}" aria-pressed="${!i}">${l}</button>`).join('')}</div>` : ''}</div>
<div class="cats">
${here.map((c) => `<article class="cat" data-tags="${tags(c)}">${photo(c, '')}<div class="name"><h3>${esc(c.name)}</h3>${tag(c)}</div><p><strong>${facts(c)}</strong></p><p class="bio">${esc(c.bio)}</p><a href="cats/${c.slug}.html">Meet ${esc(c.name)}</a></article>`).join('\n')}
</div>
${homes.length ? `<h3>Found their homes</h3><ul class="homes">${homes.map((c) => `<li>${photo(c, '')}${esc(c.name)}</li>`).join('')}</ul>` : ''}
${cats.some((c) => c.sample) ? '<p class="small">These are sample cats, drawn as stand-ins for real photos and listings.</p>' : ''}
</div></section>

${apply ? `<section class="apply" id="apply"><div class="wrap split">
<div class="words"><div><img class="jump" src="assets/pounce.png" alt=""><h2>Apply to adopt</h2></div>
<p class="lead">Use the same online application for kittens and adult cats. Questions first? You can ${reach}. Tell us who you are hoping to meet.</p>
${need('fees', 'ADOPTION FEES') ? `<p><strong>Adoption fees</strong><br>${need('fees', 'ADOPTION FEES')}</p>` : ''}
<a class="btn fill" href="${esc(apply)}">Open the application</a></div>
<div class="paint"><img src="assets/fluffy.png" alt=""></div>
</div></section>` : ''}

<section class="recovery" id="recovery"><img class="perch" src="assets/reach.png" alt=""><div class="wrap stack">
<div class="split"><h2>Recovery comes before adoption</h2><p class="lead">A cat in pain can't show you who they are. We treat the body first, then give trust as long as it takes.</p></div>
<ol class="steps">
<li>${icon('M18 34H58V56H18ZM28 34V24H48V34M27 42V50M38 42V50M49 42V50')}<h3>Safe arrival</h3><p>A quiet room, food, a microchip scan and a first health check, kept apart from other cats.</p></li>
<li>${icon('M32 18H44V32H58V44H44V58H32V44H18V32H32Z')}<h3>Treatment</h3><p>Vet care for the urgent problem first, then vaccines, parasite treatment and spay or neuter.</p></li>
<li>${icon('M16 46C16 34 60 34 60 46C60 60 16 60 16 46ZM27 38C26 24 50 24 49 38M30 28L29 20L35 25M46 28L47 20L41 25')}<h3>Foster rest</h3><p>Healing in a real home, where we learn how they feel about laps, kids, dogs and noise.</p></li>
<li>${icon('M18 38L38 20L58 38M24 34V56H52V34M38 51C31 46 30 43 31 41C33 38 37 39 38 42C39 39 43 38 45 41C46 43 45 46 38 51Z')}<h3>The right home</h3><p>We match on temperament and share the full medical history before you decide.</p></li>
</ol></div></section>

<section id="help"><div class="wrap split help">
<div class="ways"><h2>Ways to get involved</h2>
<div><h3>Foster a cat</h3><p>Offer a spare room and some patience. Tell us how long you can help, and whether you can give medication.</p></div>
<div><h3>Volunteer</h3><p>Clean, feed, drive to vet visits, take photos, or sit quietly with a shy cat.</p></div>
<div><h3>Give supplies</h3><p>Unopened food, litter, clean towels and blankets, carriers, and heating pads made for pets.</p></div></div>
<form id="ask" method="post" action="${site.contactFormKey ? 'https://api.web3forms.com/submit' : `mailto:${esc(s.email)}`}" data-email="${esc(s.email)}" data-cats="${esc(JSON.stringify(Object.fromEntries(here.map((c) => [c.slug, c.name]))))}">
<img class="perch" src="assets/sit.png" alt=""><h2>Send us a note</h2><p>You can also ${reach}.</p>
${site.contactFormKey ? `<input type="hidden" name="access_key" value="${esc(site.contactFormKey)}">` : ''}
<label class="trap" aria-hidden="true">Leave this empty<input type="checkbox" name="botcheck" tabindex="-1" autocomplete="off"></label>
<label>Your name<input id="ask-name" name="name" autocomplete="name" required></label>
<label>Email<input id="ask-email" name="email" type="email" autocomplete="email" required></label>
<label>What is it about?<input id="ask-about" name="about" placeholder="Adopting, fostering, volunteering"></label>
<label>Your note<textarea id="ask-message" name="message" rows="4" required></textarea></label>
<button class="btn fill" type="submit">Send note</button><p role="status"></p></form>
</div></section>

<section class="donate" id="donate"><div class="wrap split">
<div class="words"><h2>Help pay for the next recovery</h2><p class="lead">Your gift goes toward surgery, medicine, food and safe places to heal.</p>${need('nonprofit', 'NONPROFIT STATUS AND TAX ID') ? `<p>${need('nonprofit', 'NONPROFIT STATUS AND TAX ID')}</p>` : ''}</div>
<div class="give">${donate ? `<a class="btn sun" href="${esc(donate)}">Donate</a><p>Opens our secure donation page.</p>` : launched ? `<p class="lead">To give, write to ${mail}.</p>` : '<p class="lead">[ADD DONATION LINK]</p>'}</div>
</div></section>

<section class="found" id="found"><div class="wrap stack"><h2>Found a cat? Start here</h2><div class="three">
<div><h3>Hurt or very sick</h3><p>Go to the nearest open vet or emergency animal hospital now. Don't wait for us to reply. Move the cat in a carrier or a box with air holes, using a towel.</p></div>
<div><h3>Healthy and friendly</h3><p>They may have a family. Ask a vet or shelter to scan for a microchip, check with neighbors, and post a photo in local lost pet groups.</p></div>
<div><h3>Kittens on their own</h3><p>If they are warm and quiet, watch from a distance first. Their mother is often close by. If they are cold, crying or in danger, call a vet and email us.</p></div>
</div></div></section>`;

  await fs.writeFile(path.join(out, 'index.html'), page({ title: 'Love Is Cat Rescue & Recovery', desc: 'We take in sick, injured and abandoned cats, see them through recovery, and find each one a home that fits.', body: home, file: '' }));

  for (const c of cats) {
    const gone = c.status === 'adopted';
    await fs.writeFile(path.join(out, `cats/${c.slug}.html`), page({
      title: `${c.name} | Love Is Cat Rescue & Recovery`, desc: c.bio, root: '../', file: `cats/${c.slug}`, share: c.img ? `${c.img}-share.jpg` : undefined,
      body: `<section><div class="wrap split profile">${photo(c, '../', false)}<div class="words"><div class="name"><h1>${esc(c.name)}</h1>${tag(c)}</div>
<p><strong>${facts(c)}</strong></p><p class="bio">${esc(c.bio)}</p>
${gone ? `<p>${esc(c.name)} has found a home.</p>` : `<div class="row">${apply ? `<a class="btn fill" href="${esc(apply)}">Apply to adopt</a>` : ''}<a class="btn" href="../index.html#ask-${c.slug}">Ask about ${esc(c.name)}</a></div>\n<p>Interested in ${esc(c.name)}? You can also ${reach}.</p>`}
<a href="../index.html#cats">See all the cats</a></div></div></section>`,
    }));
  }

  // Served at any address, so its links start from the site root.
  await fs.writeFile(path.join(out, '404.html'), page({ title: 'Page not found | Love Is Cat Rescue & Recovery', desc: 'This page has moved or the cat has been taken off the list.', root: '/', body: `<section><div class="wrap split"><div class="stack"><h1>This page wandered off</h1><p class="lead">The cat may have been taken off the list, or the link is old.</p><p><a class="btn fill" href="/#cats">See all the cats</a></p></div><div class="paint"><img src="/assets/fluffy.png" alt=""></div></div></section>` }));
  await fs.writeFile(path.join(out, 'robots.txt'), launched ? `User-agent: *\nAllow: /\n${url ? `Sitemap: ${url}/sitemap.xml\n` : ''}` : 'User-agent: *\nDisallow: /\n');
  if (launched && url) await fs.writeFile(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...cats.map((c) => `cats/${c.slug}`)].map((p) => `<url><loc>${esc(url)}/${p}</loc></url>`).join('')}</urlset>\n`);
  return { cats, warnings };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { cats, warnings } = await build();
  for (const w of warnings) console.warn('Warning:', w);
  console.log(`Built ${cats.length} cats into dist/`);
}
