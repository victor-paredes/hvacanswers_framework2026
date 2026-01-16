document.addEventListener('DOMContentLoaded', async () => {
  const parts = window.location.pathname.split('/').filter(Boolean);

  // Expected: /articles/{category}/{file}
  const category = parts[1];
  const file = parts[2];
  if (!category || !file) return;

  const [templateRes, articleRes, indexRes] = await Promise.all([
    fetch('/articles/article-pdp.template.html'),
    fetch(`/articles/${category}/${file}`),
    fetch(`/articles/${category}/index.json`)
  ]);

  if (!templateRes.ok || !articleRes.ok || !indexRes.ok) return;

  const templateHTML = await templateRes.text();
  const articleHTML = await articleRes.text();
  const index = await indexRes.json();

  const articleMeta = index.articles.find(a => a.file === file);
  if (!articleMeta) return;

  /* ============================
     DERIVED URL / SLUG
     ============================ */

  const slug = file.replace('.html', '');
  const articleUrl = `/articles/${category}/${file}`;

  /* ============================
     PARSE ARTICLE CONTENT
     ============================ */

  const temp = document.createElement('div');
  temp.innerHTML = articleHTML;

  const articleEl = temp.querySelector('article');
  if (!articleEl) {
    console.warn('PDP: <article> not found in', file);
    return;
  }

  /* ============================
     CATEGORY LABEL OVERRIDE
     ============================ */

  const categoryTitleEl = articleEl.querySelector('categorytitle');
  const categoryLabel = categoryTitleEl
    ? categoryTitleEl.textContent.trim()
    : index.category;

  /* ============================
     TITLE (ARTICLE FIRST)
     ============================ */

  const title =
    articleEl.querySelector('h1')?.textContent.trim() ||
    articleMeta.title ||
    '';

  /* ============================
     EXCERPT
     ============================ */

  const excerpt =
    articleMeta.excerpt ||
    articleEl.querySelector('excerpt')?.innerHTML.trim() ||
    articleEl.querySelector('p')?.innerHTML.trim() ||
    '';

  /* ============================
     DATE (ARTICLE FIRST)
     ============================ */

  const rawDate =
    articleEl.querySelector('date')?.textContent.trim() ||
    articleMeta.date ||
    '';

  const parsedDate = rawDate ? new Date(rawDate) : null;

  /* ============================
     IMAGE (ARTICLE FIRST)
     ============================ */

  const articleImageEl = articleEl.querySelector('article-image');

  const heroImage =
    articleImageEl?.textContent.trim() ||
    articleMeta.image ||
    '';

  const heroImageAlt =
    articleImageEl?.getAttribute('alt') ||
    articleMeta.imageAlt ||
    title;

  const heroImageClass = heroImage ? '' : 'd-none';

  /* ============================
     DATE FORMATTER
     ============================ */

  function formatDate(date, format) {
    if (!date || isNaN(date)) return '';

    if (format === 'relative') {
      const diffMs = date - new Date();
      const diffDays = Math.round(diffMs / 86400000);

      if (diffDays === 0) return 'Today';
      if (diffDays > 0) return `In ${diffDays} day${diffDays !== 1 ? 's' : ''}`;
      return `${Math.abs(diffDays)} day${diffDays !== -1 ? 's' : ''} ago`;
    }

    const map = {
      '%Y': date.getFullYear(),
      '%m': String(date.getMonth() + 1).padStart(2, '0'),
      '%d': String(date.getDate()).padStart(2, '0'),
      '%B': date.toLocaleString('en-US', { month: 'long' }),
      '%b': date.toLocaleString('en-US', { month: 'short' }),
      '%A': date.toLocaleString('en-US', { weekday: 'long' }),
      '%a': date.toLocaleString('en-US', { weekday: 'short' }),
      '%D': `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}/${String(date.getFullYear()).slice(-2)}`
    };

    return format.replace(/%[YmdBbAaD]/g, m => map[m] ?? m);
  }

  /* ============================
     ARTICLE BODY
     ============================ */

  const articleContent = articleEl.innerHTML.trim();

  /* ============================
     RENDER PDP TEMPLATE
     ============================ */

  let rendered = templateHTML
    .replace(/{{title}}/g, title)
    .replace(/{{slug}}/g, slug)
    .replace(/{{url}}/g, articleUrl)
    .replace(/{{description}}/g, articleMeta.description || '')
    .replace(/{{intro}}/g, articleMeta.intro || '')
    .replace(/{{excerpt}}/g, excerpt)
    .replace(/{{categoryLabel}}/g, categoryLabel || '')
    .replace(/{{heroImage}}/g, heroImage)
    .replace(/{{heroImageAlt}}/g, heroImageAlt)
    .replace(/{{ogImage}}/g, heroImage)
    .replace(/{{ogImageAlt}}/g, heroImageAlt)
    .replace(/{{heroImageClass}}/g, heroImageClass)
    .replace(/{{articleContent}}/g, articleContent);

  /* ============================
     DATE TOKEN PARSING
     ============================ */

  rendered = rendered.replace(
    /{{date(?:\s*\|\s*"([^"]+)")?}}/g,
    (_, format) => formatDate(parsedDate, format || '%Y-%m-%d')
  );

  document.open();
  document.write(rendered);
  document.close();
});
