// Cat filters
const cards = [...document.querySelectorAll('[data-tags]')];
const chips = [...document.querySelectorAll('[data-filter]')];
for (const chip of chips) {
  chip.addEventListener('click', () => {
    for (const c of chips) c.setAttribute('aria-pressed', String(c === chip));
    for (const card of cards) card.hidden = !card.dataset.tags.split(' ').includes(chip.dataset.filter);
  });
}

// Contact form
const form = document.querySelector('#ask');
if (form) {
  const status = form.querySelector('[role=status]');
  const email = form.dataset.email;

  // A cat's page links here as #ask-juniper, so the note already names the cat.
  const fillFromLink = () => {
    const name = location.hash.startsWith('#ask-') && form.dataset.cats
      ? JSON.parse(form.dataset.cats)[location.hash.slice(5)] : null;
    if (!name) return;
    form.elements.about.value = 'Adopting ' + name;
    form.scrollIntoView();
  };
  fillFromLink();
  addEventListener('hashchange', fillFromLink);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    if (!data.access_key) {
      const body = `${data.message}\n\n${data.name}\n${data.email}`;
      status.textContent = `Your email app should open with this note. If it doesn't, write to ${email}.`;
      location.href = `mailto:${email}?subject=${encodeURIComponent(data.about || 'Hello')}&body=${encodeURIComponent(body)}`;
      return;
    }
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Sending...';
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...data, subject: 'Website: ' + (data.about || 'New note') }),
      });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      status.textContent = 'Thank you. Your note was sent.';
    } catch {
      status.textContent = `That didn't send. Please write to ${email} instead.`;
    }
    button.disabled = false;
  });
}
