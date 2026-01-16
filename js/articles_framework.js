document.addEventListener('DOMContentLoaded', async () => {
  const root = document.getElementById('articles-root');
  if (!root) return;

  const category = root.dataset.articlesCategory;
  if (!category) return;

  const featuredContainer = document.getElementById('articles-featured');
  const listContainer = document.getElementById('articles-list');
  const jumpMenu = document.getElementById('jumpMenuSide');
  if (!featuredContainer || !listContainer) return;

  /* ============================
     DATE FORMAT UTILITIES
     ============================ */

  function formatDateWithTokens(dateString, format) {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (isNaN(d)) return '';

    const pad = n => String(n).padStart(2, '0');

    const tokens = {
      '%Y': d.getFullYear(),
      '%m': pad(d.getMonth() + 1),
      '%d': pad(d.getDate()),
      '%H': pad(d.getHours()),
      '%M': pad(d.getMinutes()),
      '%S': pad(d.getSeconds()),
      '%A': d.toLocaleDateString('en-US', { weekday: 'long' }),
      '%a': d.toLocaleDateString('en-US', { weekday: 'short' }),
      '%B': d.toLocaleDateString('en-US', { month: 'long' }),
      '%b': d.toLocaleDateString('en-US', { month: 'short' }),
      '%p': d.getHours() >= 12 ? 'PM' : 'AM',
      '%I': pad(((d.getHours() + 11) % 12) + 1),
      '%D': `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${String(d.getFullYear()).slice(-2)}`
    };

    let output = format;
    for (const token in tokens) {
      output = output.replaceAll(token, tokens[token]);
    }
    return output;
  }

  function formatRelativeDate(dateString) {
    if (!dateString) return '';
    const d = new Date(dateString);
    if (isNaN(d)) return '';

    const now = new Date();
    const diffDays = Math.round((d - now) / 86400000);

    if (diffDays === 0) return 'Today';
    if (diffDays === -1) return 'Yesterday';
    if (diffDays === 1) return 'Tomorrow';

    return diffDays < 0
      ? `${Math.abs(diffDays)} days ago`
      : `In ${diffDays} days`;
  }

  function applyDateFilters(html, dateValue) {
    return html.replace(
      /{{\s*date\s*\|\s*"([^"]+)"\s*}}/g,
      (_, format) =>
        format === 'relative'
          ? formatRelativeDate(dateValue)
          : formatDateWithTokens(dateValue, format)
    );
  }

  /* ============================
     LOAD TEMPLATES
     ============================ */

  const [defaultTplRes, featuredTplRes] = await Promise.all([
    fetch('/articles/article-card.template.html'),
    fetch('/articles/article-card-featured.template.html')
  ]);

  if (!defaultTplRes.ok || !featuredTplRes.ok) return;

  const defaultTemplate = await defaultTplRes.text();
  const featuredTemplate = await featuredTplRes.text();

  /* ============================
     LOAD CATEGORY MANIFEST
     ============================ */

  const indexRes = await fetch(`/articles/${category}/index.json`);
  if (!indexRes.ok) return;

  const data = await indexRes.json();
  const featuredSet = new Set(data.featured || []);

  /* ============================
     RENDER ARTICLES (ORDER SAFE)
     ============================ */

  for (let i = 0; i < data.articles.length; i++) {
    const article = data.articles[i];
    const hasFile = Boolean(article.file);

    let articleEl = null;

    if (hasFile) {
      const res = await fetch(`/articles/${category}/${article.file}`);
      if (res.ok) {
        const html = await res.text();
        const temp = document.createElement('div');
        temp.innerHTML = html;
        articleEl = temp.querySelector('article');
      }
    }

    /* ============================
       TITLE
       ============================ */

    const title =
      articleEl?.querySelector('h1')?.textContent.trim() ||
      article.title ||
      '';

    /* ============================
       EXCERPT
       ============================ */

    const excerpt =
      article.excerpt ||
      articleEl?.querySelector('excerpt')?.innerHTML ||
      articleEl?.querySelector('p')?.innerHTML ||
      '';

    /* ============================
       DATE
       ============================ */

    const date =
      articleEl?.querySelector('date')?.textContent.trim() ||
      article.date ||
      '';

    /* ============================
       IMAGE
       ============================ */

    const articleImageEl = articleEl?.querySelector('article-image');

    const image =
      articleImageEl?.textContent.trim() ||
      article.image ||
      '';

    const imageAlt =
      articleImageEl?.getAttribute('alt') ||
      article.imageAlt ||
      title;

    const imageClass = image ? '' : 'd-none';

    /* ============================
       CTA BUTTONS
       ============================ */

    let ctaHTML = '';
    const canonicalUrl = hasFile
      ? `/articles/${category}/${article.file}`
      : null;

    const ctas = article.ctas || (
      hasFile
        ? [{
            label: article.cta || 'Read more',
            url: canonicalUrl,
            classes: 'hvac-cta-button'
          }]
        : []
    );

    ctas.forEach(cta => {
      const resolvedUrl =
        cta.url && cta.url !== '#'
          ? cta.url
          : canonicalUrl;

      if (!resolvedUrl) return;

      ctaHTML += `
        <a href="${resolvedUrl}" class="${cta.classes || 'hvac-cta-button'}">
          ${cta.label}
        </a>
      `;
    });

    /* ============================
       TEMPLATE
       ============================ */

    const isFeatured = hasFile && featuredSet.has(article.file);

    let rendered = (isFeatured ? featuredTemplate : defaultTemplate)
      .replace(/{{title}}/g, title)
      .replace(/{{excerpt}}/g, excerpt)
      .replace(/{{date}}/g, date)
      .replace(/{{badge}}/g, article.badge || '')
      .replace(/{{image}}/g, image)
      .replace(/{{imageAlt}}/g, imageAlt)
      .replace(/{{imageClass}}/g, imageClass)
      .replace(/{{ctaButtons}}/g, ctaHTML);

    rendered = applyDateFilters(rendered, date);

    const wrapper = document.createElement('div');
    wrapper.innerHTML = rendered;
    const articleNode = wrapper.firstElementChild;

    /* ============================
       ARTICLE ID
       ============================ */

    const baseId = article.file
      ? article.file.replace('.html', '')
      : title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '') || `article-${i}`;

    articleNode.id = `article-${baseId}`;

    /* ============================
       JUMP MENU
       ============================ */

    if (jumpMenu) {
      const jumpLink = document.createElement('a');
      jumpLink.href = `#article-${baseId}`;
      jumpLink.className = 'jumplink-item';
      jumpLink.appendChild(document.createTextNode(title));

      const arrow = document.createElement('span');
      arrow.className = 'link-arrow';
      arrow.textContent = '→';
      jumpLink.appendChild(arrow);

      const topLink = jumpMenu.querySelector('a[href="#"]');
      topLink
        ? jumpMenu.insertBefore(jumpLink, topLink)
        : jumpMenu.appendChild(jumpLink);
    }

    /* ============================
       APPEND
       ============================ */

    (isFeatured ? featuredContainer : listContainer)
      .appendChild(articleNode);
  }
});
