(async () => {
  const box = document.getElementById('posts');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  let posts = [];
  try {
    const r = await fetch('posts.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    posts = await r.json();
  } catch (_) {
    box.replaceChildren(el('div', 'empty', 'Could not load the posts. Please try again later.'));
    return;
  }
  posts.sort((a, b) => new Date(b.date) - new Date(a.date));
  box.replaceChildren();
  if (!posts.length) { box.append(el('div', 'empty', 'No posts yet. Please check back soon ☕')); return; }
  for (const p of posts) {
    const card = el('div', 'card');
    if (p.img) { const im = el('img', 'photo'); im.src = p.img; im.alt = (p.text || '').slice(0, 80); im.loading = 'lazy'; card.append(im); }
    const body = el('div', 'body');
    body.append(el('p', 'quote', p.text || ''));
    const meta = el('div', 'meta');
    meta.append(el('span', '', p.by ? '— ' + p.by : ''),
      el('span', '', new Date(p.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })));
    body.append(meta); card.append(body); box.append(card);
  }
})();
