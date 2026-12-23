/**
 * المنطق التفاعلي لجورنال الخديوي
 * - واجهة عرض وتحويل مباشر إلى التدوينات الأصلية على بلوجر (jurnalalkhidiwy.blogspot.com)
 * - استخراج رابط التدوينة (alternate link) ووجود الفيديو (YouTube/Vimeo/MP4/iframe)
 * - معاينة سريعة تعرض الملخص والصورة فقط مع زر الانتقال للتدوينة
 * - احتياطي تلقائي من ملف js/data.js + نظام مشاركات القراء تحت المراجعة
 */

(function () {
  'use strict';

  // =========================================================
  // إعدادات المدونة والإدارة
  // =========================================================
  const BLOGGER_URL = 'https://jurnalalkhidiwy.blogspot.com'; // رابط مدونة بلوجر الأساسية
  const BLOGGER_MAX_RESULTS = 24;
  const OPEN_BLOGGER_IN_NEW_TAB = true; // true = فتح التدوينة في تبويب جديد، false = نفس التبويب
  const ADMIN_PASSCODE = 'الخديوي'; // كلمة سر لوحة المراجعة والإدارة
  // =========================================================

  const STORAGE_KEY = 'khediwy_submissions_v1';
  const ADMIN_SESSION_KEY = 'khediwy_admin_auth_v2';

  const CATEGORY_DEFAULT_IMAGES = {
    'تاريخ وحكايات': 'assets/images/history-nile.jpg',
    'أخبار اليوم': 'assets/images/headline-cairo.jpg',
    'ثقافة وفنون': 'assets/images/culture-salon.jpg',
    'اقتصاد ومجتمع': 'assets/images/archive-photo.jpg'
  };

  const KNOWN_CATEGORIES = ['تاريخ وحكايات', 'أخبار اليوم', 'ثقافة وفنون', 'اقتصاد ومجتمع'];

  // عناصر DOM الرئيسية
  const mainHeadlineCard = document.getElementById('main-headline-card');
  const articlesGrid = document.getElementById('articles-grid');
  const opinionsGrid = document.getElementById('opinions-grid');
  const archiveGrid = document.getElementById('archive-grid');
  const mostReadList = document.getElementById('most-read-list');
  const activeFilterLabel = document.getElementById('active-filter-label');
  const emptyState = document.getElementById('empty-state');

  const filterPills = document.querySelectorAll('.filter-pill');
  const navLinks = document.querySelectorAll('.nav-link');
  const footerFilterLinks = document.querySelectorAll('.footer-links-col a[data-filter]');
  const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
  const navLinksContainer = document.getElementById('nav-links');

  const searchForm = document.getElementById('search-form');
  const searchInput = document.getElementById('search-input');
  const resetSearchBtn = document.getElementById('reset-search-btn');

  // عناصر النافذة المنبثقة (المعاينة السريعة)
  const articleModal = document.getElementById('article-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalDoneBtn = document.getElementById('modal-done-btn');
  const modalPrintBtn = document.getElementById('modal-print-btn');
  const modalCategory = document.getElementById('modal-article-category');
  const modalDate = document.getElementById('modal-article-date');
  const modalTitle = document.getElementById('modal-article-title');
  const modalAuthor = document.getElementById('modal-article-author');
  const modalReadTime = document.getElementById('modal-article-readtime');
  const modalImageWrap = document.getElementById('modal-image-wrap');
  const modalImage = document.getElementById('modal-article-image');
  const modalVideoWrap = document.getElementById('modal-video-wrap');
  const modalBody = document.getElementById('modal-article-body');
  const fontIncreaseBtn = document.getElementById('font-increase');
  const fontDecreaseBtn = document.getElementById('font-decrease');

  // عناصر مشاركات القراء (Visitor Submission)
  const openSubmitBtn = document.getElementById('open-submit-btn');
  const submitModal = document.getElementById('submit-modal');
  const submitCloseBtn = document.getElementById('submit-close-btn');
  const submitArticleForm = document.getElementById('submit-article-form');
  const submitFeedback = document.getElementById('submit-feedback');
  const postVideoFileInput = document.getElementById('post-video-file');

  // عناصر بوابة الإدارة ولوحة المراجعة
  const footerAdminTrigger = document.getElementById('footer-admin-trigger');
  const adminAuthModal = document.getElementById('admin-auth-modal');
  const adminAuthCloseBtn = document.getElementById('admin-auth-close-btn');
  const adminAuthForm = document.getElementById('admin-auth-form');
  const adminPasswordInput = document.getElementById('admin-password-input');
  const adminAuthError = document.getElementById('admin-auth-error');

  const adminDashboardModal = document.getElementById('admin-dashboard-modal');
  const adminDashboardCloseBtn = document.getElementById('admin-dashboard-close-btn');
  const pendingPostsCount = document.getElementById('pending-posts-count');
  const pendingPostsList = document.getElementById('pending-posts-list');
  const approvedPostsCount = document.getElementById('approved-posts-count');
  const approvedPostsList = document.getElementById('approved-posts-list');
  const exportDataBtn = document.getElementById('export-data-btn');
  const adminFeedback = document.getElementById('admin-feedback');

  // عناصر تعديل المقال داخل لوحة الإدارة
  const adminEditPanel = document.getElementById('admin-edit-panel');
  const adminEditForm = document.getElementById('admin-edit-form');
  const cancelEditBtn = document.getElementById('cancel-edit-btn');

  // عناصر النماذج والصور الجانبية
  const vintagePhotoTrigger = document.getElementById('vintage-photo-trigger');
  const openPhotoModalBtn = document.getElementById('open-photo-modal-btn');
  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterFeedback = document.getElementById('newsletter-feedback');
  const contactForm = document.getElementById('contact-form');
  const contactFeedback = document.getElementById('contact-feedback');
  const backToTopBtn = document.getElementById('back-to-top');

  let currentFilter = 'all';
  let currentSearch = '';
  let modalFontSize = 1.04;

  const fallbackArticles = Array.isArray(JOURNAL_DATA.articles) ? [...JOURNAL_DATA.articles] : [];
  let bloggerHeadline = null;
  let bloggerArticles = [];
  let submissions = loadSubmissions();
  let sessionVideoBlobs = {};

  function getLinkTargetAttrs() {
    return OPEN_BLOGGER_IN_NEW_TAB ? 'target="_blank" rel="noopener noreferrer"' : '';
  }

  function isAdminAuthenticated() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  }

  function setAdminAuthenticated() {
    try {
      sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    } catch {
      // ignore
    }
  }

  function loadSubmissions() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveSubmissions(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  function getApprovedSubmissions() {
    return submissions.filter((post) => post.status === 'approved');
  }

  function getPendingSubmissions() {
    return submissions.filter((post) => post.status === 'pending');
  }

  function getCurrentHeadline() {
    return bloggerHeadline || JOURNAL_DATA.headline;
  }

  function getPublishedArticles() {
    const remoteOrFallback = bloggerArticles.length > 0 ? bloggerArticles : fallbackArticles;
    return [...getApprovedSubmissions(), ...remoteOrFallback];
  }

  function getAllReadableItems() {
    return [
      getCurrentHeadline(),
      ...getPublishedArticles(),
      ...(JOURNAL_DATA.opinions || []),
      ...(JOURNAL_DATA.archive || [])
    ];
  }

  // =========================================================
  // سحب منشورات بلوجر عبر JSONP (alt=json-in-script)
  // =========================================================
  function extractVideoInfoFromHtml(htmlString) {
    if (!htmlString) return { hasVideo: false, videoUrl: '' };

    const ytMatch = htmlString.match(
      /https?:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{6,}[^\s"'<]*/i
    );
    if (ytMatch) return { hasVideo: true, videoUrl: ytMatch[0] };

    const vimeoMatch = htmlString.match(
      /https?:\/\/(?:player\.)?vimeo\.com\/(?:video\/)?\d+[^\s"'<]*/i
    );
    if (vimeoMatch) return { hasVideo: true, videoUrl: vimeoMatch[0] };

    const directMatch = htmlString.match(
      /https?:\/\/[^\s"'<>]+\.(?:mp4|webm|ogg)(?:\?[^\s"'<>]*)?/i
    );
    if (directMatch) return { hasVideo: true, videoUrl: directMatch[0] };

    const hasIframeOrVideoTag = /<(?:iframe|video)\b/i.test(htmlString);
    return { hasVideo: hasIframeOrVideoTag, videoUrl: '' };
  }

  function extractAlternateLink(entry) {
    if (!entry || !Array.isArray(entry.link)) return BLOGGER_URL;
    const alt = entry.link.find((l) => l.rel === 'alternate' && l.href);
    return (alt && alt.href) || BLOGGER_URL;
  }

  function extractFirstImageFromHtml(htmlString) {
    if (!htmlString) return '';
    const imgMatch = htmlString.match(/<img[^>]+src=["']([^"']+)["']/i);
    return imgMatch ? imgMatch[1] : '';
  }

  function htmlToParagraphs(htmlString) {
    if (!htmlString) return [];
    const temp = document.createElement('div');
    temp.innerHTML = htmlString
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>|<\/div>|<\/li>|<\/h[1-6]>/gi, '\n');
    const rawText = temp.textContent || temp.innerText || '';
    return rawText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  function mapBloggerCategory(entry) {
    const terms = Array.isArray(entry.category)
      ? entry.category.map((c) => (c.term || '').trim()).filter(Boolean)
      : [];

    for (const term of terms) {
      if (KNOWN_CATEGORIES.includes(term)) return term;
      if (term.includes('تاريخ') || term.includes('تراث')) return 'تاريخ وحكايات';
      if (term.includes('ثقافة') || term.includes('فن') || term.includes('أدب')) return 'ثقافة وفنون';
      if (term.includes('اقتصاد') || term.includes('مجتمع')) return 'اقتصاد ومجتمع';
      if (term.includes('أخبار') || term.includes('محليات')) return 'أخبار اليوم';
    }
    return 'أخبار اليوم';
  }

  function parseBloggerEntry(entry, index) {
    const rawHtml = (entry.content && entry.content.$t) || (entry.summary && entry.summary.$t) || '';
    const title = (entry.title && entry.title.$t) || 'مقال بدون عنوان';
    const category = mapBloggerCategory(entry);
    const postUrl = extractAlternateLink(entry);
    const authorName =
      entry.author && entry.author[0] && entry.author[0].name && entry.author[0].name.$t
        ? `بقلم: ${entry.author[0].name.$t}`
        : 'بقلم: هيئة تحرير الجورنال';

    let formattedDate = 'من أرشيف المدونة';
    if (entry.published && entry.published.$t) {
      try {
        formattedDate = new Intl.DateTimeFormat('ar-EG', {
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }).format(new Date(entry.published.$t));
      } catch {
        formattedDate = entry.published.$t.slice(0, 10);
      }
    }

    const paragraphs = htmlToParagraphs(rawHtml);
    const firstP = paragraphs[0] || '';
    const excerpt = firstP.length > 150 ? `${firstP.slice(0, 150)}...` : firstP;
    const wordCount = paragraphs.join(' ').split(/\s+/).filter(Boolean).length;
    const minutes = Math.max(1, Math.ceil(wordCount / 180));

    let thumbUrl = '';
    if (entry.media$thumbnail && entry.media$thumbnail.url) {
      thumbUrl = entry.media$thumbnail.url.replace(/\/s\d+(-c)?\//, '/s1200/');
    } else {
      thumbUrl = extractFirstImageFromHtml(rawHtml);
    }

    const videoInfo = extractVideoInfoFromHtml(rawHtml);

    return {
      id: (entry.id && entry.id.$t) || `blogger-${index}`,
      category,
      title,
      excerpt: excerpt || 'اضغط لقراءة الموضوع كاملاً ومشاهدة التفاصيل على التدوينة.',
      author: authorName,
      date: formattedDate,
      readTime: `${minutes.toLocaleString('ar-EG')} دقائق قراءة`,
      image: thumbUrl || CATEGORY_DEFAULT_IMAGES[category] || 'assets/images/headline-cairo.jpg',
      imageAlt: title,
      views: Math.max(120, 1500 - index * 95),
      hasVideo: videoInfo.hasVideo,
      videoUrl: videoInfo.videoUrl,
      postUrl,
      content: paragraphs.length > 0 ? paragraphs : [excerpt || title]
    };
  }

  function fetchBloggerPosts() {
    const cleanUrl = (BLOGGER_URL || '').trim().replace(/\/+$/, '');
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
      return;
    }

    const callbackName = `khediwyBloggerCb_${Date.now()}`;
    const scriptEl = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (scriptEl.parentNode) scriptEl.parentNode.removeChild(scriptEl);
      try {
        delete window[callbackName];
      } catch {
        window[callbackName] = undefined;
      }
    };

    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
    }, 4500);

    window[callbackName] = (data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();

      const entries = data && data.feed && Array.isArray(data.feed.entry) ? data.feed.entry : [];
      if (entries.length > 0) {
        const parsed = entries.map((entry, idx) => parseBloggerEntry(entry, idx));
        bloggerHeadline = { ...parsed[0], badge: 'مانشيت العدد' };
        bloggerArticles = parsed.length > 1 ? parsed.slice(1) : [];
        renderHeadline();
        renderArticles();
        renderMostRead();
      }
    };

    scriptEl.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
    };

    scriptEl.src = `${cleanUrl}/feeds/posts/default?alt=json-in-script&max-results=${BLOGGER_MAX_RESULTS}&callback=${callbackName}`;
    document.body.appendChild(scriptEl);
  }

  function renderDates() {
    const now = new Date();
    const hijriEl = document.getElementById('hijri-date');
    const gregorianEl = document.getElementById('gregorian-date');
    const yearEl = document.getElementById('current-year');

    try {
      const hijriFormatter = new Intl.DateTimeFormat('ar-EG-u-ca-islamic-umalqura', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      hijriEl.textContent = hijriFormatter.format(now);
    } catch {
      hijriEl.textContent = '١٤ رجب ١٤٤٨ هـ';
    }

    try {
      const gregFormatter = new Intl.DateTimeFormat('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      gregorianEl.textContent = gregFormatter.format(now) + ' م';
    } catch {
      gregorianEl.textContent = '٢٣ ديسمبر ٢٠٢٦ م';
    }

    if (yearEl) {
      yearEl.textContent = now.getFullYear().toLocaleString('ar-EG', { useGrouping: false });
    }
  }

  function renderHeadline() {
    const h = getCurrentHeadline();
    if (!h) return;
    const badgeLabel = h.badge || 'مانشيت العدد';
    const hasVideo = Boolean(h.hasVideo || h.videoUrl || sessionVideoBlobs[h.id]);
    const targetUrl = h.postUrl || '';
    const linkAttrs = getLinkTargetAttrs();

    const mediaHtml = targetUrl
      ? `<a href="${targetUrl}" ${linkAttrs} class="card-media-link"><img src="${h.image}" alt="${h.imageAlt || h.title}" /></a>`
      : `<img src="${h.image}" alt="${h.imageAlt || h.title}" data-open-id="${h.id}" style="cursor:pointer;" />`;

    const titleHtml = targetUrl
      ? `<h2 id="headline-title" class="headline-title"><a href="${targetUrl}" ${linkAttrs} class="card-title-link">${h.title}</a></h2>`
      : `<h2 id="headline-title" class="headline-title">${h.title}</h2>`;

    const primaryActionHtml = targetUrl
      ? `<a href="${targetUrl}" ${linkAttrs} class="btn-classic">قراءة الخبر والفيديو على التدوينة &larr;</a>`
      : `<button class="btn-classic" data-open-id="${h.id}">قراءة الخبر والفيديو على التدوينة &larr;</button>`;

    mainHeadlineCard.innerHTML = `
      <div class="headline-image-wrap">
        ${mediaHtml}
        ${hasVideo ? '<span class="video-badge-pill">&#9654; فيديو</span>' : ''}
      </div>
      <div class="headline-content">
        <div>
          <span class="article-category-badge">${h.category} &bull; ${badgeLabel}</span>
          ${titleHtml}
          <p class="headline-excerpt">${h.excerpt}</p>
        </div>
        <div>
          <div class="article-meta-row">
            <span>${h.author}</span>
            <span>${h.date} &bull; ${h.readTime}</span>
          </div>
          <div class="headline-actions-group">
            ${primaryActionHtml}
            <button type="button" class="btn-quick-preview" data-open-id="${h.id}">معاينة سريعة</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderArticles() {
    const query = currentSearch.trim().toLowerCase();
    const allArticles = getPublishedArticles();
    const filtered = allArticles.filter((art) => {
      const matchesCategory = currentFilter === 'all' || art.category === currentFilter;
      const matchesSearch =
        !query ||
        art.title.toLowerCase().includes(query) ||
        art.excerpt.toLowerCase().includes(query) ||
        art.category.toLowerCase().includes(query) ||
        art.author.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    if (currentFilter === 'all' && !query) {
      activeFilterLabel.textContent = 'عرض جميع الأقسام';
    } else if (query) {
      activeFilterLabel.textContent = `نتائج البحث عن: «${currentSearch}» (${filtered.length})`;
    } else {
      activeFilterLabel.textContent = `قسم: ${currentFilter}`;
    }

    if (filtered.length === 0) {
      articlesGrid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    const linkAttrs = getLinkTargetAttrs();

    articlesGrid.innerHTML = filtered
      .map((art) => {
        const hasVideo = Boolean(art.hasVideo || art.videoUrl || sessionVideoBlobs[art.id]);
        const videoBadge = hasVideo ? '<span class="video-badge-pill">&#9654; فيديو</span>' : '';
        const targetUrl = art.postUrl || '';

        const mediaHtml = targetUrl
          ? `<a href="${targetUrl}" ${linkAttrs} class="card-media-link"><img src="${art.image}" alt="${art.imageAlt || art.title}" loading="lazy" /></a>`
          : `<img src="${art.image}" alt="${art.imageAlt || art.title}" loading="lazy" data-open-id="${art.id}" style="cursor:pointer;" />`;

        const titleHtml = targetUrl
          ? `<h3 class="article-card-title"><a href="${targetUrl}" ${linkAttrs} class="card-title-link">${art.title}</a></h3>`
          : `<h3 class="article-card-title"><a href="#" data-open-id="${art.id}" class="card-title-link">${art.title}</a></h3>`;

        const primaryActionHtml = targetUrl
          ? `<a href="${targetUrl}" ${linkAttrs} class="btn-outline-classic btn-full">قراءة الخبر والفيديو على التدوينة</a>`
          : `<button type="button" class="btn-outline-classic btn-full" data-open-id="${art.id}">قراءة الخبر والفيديو على التدوينة</button>`;

        return `
      <article class="article-card">
        <div class="article-card-img-wrap">
          ${mediaHtml}
          ${videoBadge}
        </div>
        <div class="article-card-body">
          <span class="article-category-badge">${art.category}</span>
          ${titleHtml}
          <p class="article-card-excerpt">${art.excerpt}</p>
          <div class="article-meta-row">
            <span>${art.author}</span>
            <span>${art.date}</span>
          </div>
          <div class="card-actions-group">
            ${primaryActionHtml}
            <button type="button" class="btn-quick-preview" data-open-id="${art.id}">معاينة سريعة</button>
          </div>
        </div>
      </article>
    `;
      })
      .join('');
  }

  function renderOpinions() {
    opinionsGrid.innerHTML = (JOURNAL_DATA.opinions || [])
      .map(
        (op) => `
      <article class="opinion-card">
        <div>
          <div class="opinion-author-header">
            <div class="author-monogram">${op.monogram}</div>
            <div>
              <div class="author-name">${op.author}</div>
              <div class="author-role">${op.role}</div>
            </div>
          </div>
          <h3 class="opinion-title">${op.title}</h3>
          <p class="opinion-excerpt">${op.excerpt}</p>
        </div>
        <div>
          <div class="article-meta-row">
            <span>${op.date}</span>
            <span>${op.readTime}</span>
          </div>
          <button class="btn-outline-classic btn-full" data-open-id="${op.id}">مطالعة المقال</button>
        </div>
      </article>
    `
      )
      .join('');
  }

  function renderArchive() {
    archiveGrid.innerHTML = (JOURNAL_DATA.archive || [])
      .map(
        (item) => `
      <article class="archive-card">
        <span class="archive-year-badge">عدد ${item.year}</span>
        <h3 class="archive-title">${item.title}</h3>
        <p class="archive-summary">${item.summary}</p>
        <button class="btn-classic btn-full" data-open-id="${item.id}">تصفح العدد الأرشيفي</button>
      </article>
    `
      )
      .join('');
  }

  function renderMostRead() {
    const topArticles = [...getPublishedArticles()]
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 4);

    mostReadList.innerHTML = topArticles
      .map(
        (art) => `
      <li class="most-read-item" data-open-id="${art.id}" tabindex="0" role="button">
        <div>
          <div class="most-read-title">${art.title}</div>
          <div class="most-read-meta">${art.category} &bull; ${(art.views || 1).toLocaleString('ar-EG')} قراءة</div>
        </div>
      </li>
    `
      )
      .join('');
  }

  function renderModerationLists() {
    const pending = getPendingSubmissions();
    const approved = getApprovedSubmissions();

    pendingPostsCount.textContent = pending.length.toLocaleString('ar-EG');
    approvedPostsCount.textContent = approved.length.toLocaleString('ar-EG');

    if (pending.length === 0) {
      pendingPostsList.innerHTML =
        '<li class="moderation-card"><span class="manager-note" style="margin:0;">لا توجد مقالات قيد المراجعة حالياً.</span></li>';
    } else {
      pendingPostsList.innerHTML = pending
        .map(
          (post) => `
        <li class="moderation-card">
          <div class="moderation-info">
            <strong>${post.title}</strong>
            <div class="moderation-meta">${post.category} &bull; ${post.author} &bull; ${post.date}${post.videoUrl || sessionVideoBlobs[post.id] ? ' • مرفق فيديو' : ''}</div>
          </div>
          <div class="moderation-actions">
            <button type="button" class="btn-mod" data-mod-action="preview" data-mod-id="${post.id}">معاينة</button>
            <button type="button" class="btn-mod" data-mod-action="edit" data-mod-id="${post.id}">تعديل</button>
            <button type="button" class="btn-mod btn-mod-approve" data-mod-action="approve" data-mod-id="${post.id}">موافقة ونشر</button>
            <button type="button" class="btn-mod btn-mod-reject" data-mod-action="reject" data-mod-id="${post.id}">رفض وحذف</button>
          </div>
        </li>
      `
        )
        .join('');
    }

    if (approved.length === 0) {
      approvedPostsList.innerHTML =
        '<li class="moderation-card is-approved"><span class="manager-note" style="margin:0;">لا توجد مشاركات قراء معتمدة محلياً بعد.</span></li>';
    } else {
      approvedPostsList.innerHTML = approved
        .map(
          (post) => `
        <li class="moderation-card is-approved">
          <div class="moderation-info">
            <strong>${post.title}</strong>
            <div class="moderation-meta">${post.category} &bull; ${post.author} &bull; منشور</div>
          </div>
          <div class="moderation-actions">
            <button type="button" class="btn-mod" data-mod-action="preview" data-mod-id="${post.id}">معاينة</button>
            <button type="button" class="btn-mod btn-mod-reject" data-mod-action="reject" data-mod-id="${post.id}">حذف</button>
          </div>
        </li>
      `
        )
        .join('');
    }
  }

  /**
   * نافذة المعاينة السريعة: تعرض ملخصاً مختصراً والصورة فقط + زر بارز للانتقال إلى التدوينة على بلوجر
   */
  function openArticleModal(item) {
    if (!item) return;

    modalCategory.textContent = item.category || 'جورنال الخديوي';
    modalDate.textContent = item.date || '';
    modalTitle.textContent = item.title || '';
    modalAuthor.textContent = item.author || 'هيئة تحرير الجورنال';
    modalReadTime.textContent = item.readTime || 'معاينة سريعة';

    // عدم تضمين مشغل الفيديو الكامل داخل الموقع؛ نعرض الصورة والملخص فقط
    modalVideoWrap.innerHTML = '';
    modalVideoWrap.classList.add('hidden');

    if (item.image) {
      modalImage.src = item.image;
      modalImage.alt = item.imageAlt || item.title;
      modalImageWrap.classList.remove('hidden');
    } else {
      modalImageWrap.classList.add('hidden');
    }

    const summaryText =
      item.excerpt ||
      (Array.isArray(item.content) && item.content[0]) ||
      'اضغط على الزر أدناه للانتقال إلى التدوينة الأصلية ومشاهدة التفاصيل كاملة.';

    const targetBloggerUrl = item.postUrl || BLOGGER_URL;
    const linkAttrs = getLinkTargetAttrs();

    modalBody.innerHTML = `
      <p>${summaryText}</p>
      <div style="margin-top: 1.25rem;">
        <a href="${targetBloggerUrl}" ${linkAttrs} class="btn-classic btn-full">
          الانتقال إلى التدوينة لقراءة الموضوع كامل ومشاهدة الفيديو &larr;
        </a>
      </div>
    `;
    modalFontSize = 1.04;
    modalBody.style.fontSize = `${modalFontSize}rem`;

    articleModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    articleModal.classList.add('hidden');
    modalVideoWrap.innerHTML = '';
    document.body.style.overflow = '';
  }

  function openSubmitModal() {
    submitFeedback.classList.add('hidden');
    submitModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeSubmitModal() {
    submitModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function openAdminAuthOrDashboard() {
    if (isAdminAuthenticated()) {
      openAdminDashboard();
      return;
    }
    adminAuthError.classList.add('hidden');
    adminPasswordInput.value = '';
    adminAuthModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => adminPasswordInput.focus(), 50);
  }

  function closeAdminAuthModal() {
    adminAuthModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function openAdminDashboard() {
    if (!isAdminAuthenticated()) {
      openAdminAuthOrDashboard();
      return;
    }
    adminEditPanel.classList.add('hidden');
    adminFeedback.classList.add('hidden');
    renderModerationLists();
    adminDashboardModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeAdminDashboard() {
    adminDashboardModal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function readVideoFile(file) {
    return new Promise((resolve) => {
      if (!file) {
        resolve({ url: '', persistent: true });
        return;
      }
      const maxPersistentBytes = 3 * 1024 * 1024;
      if (file.size <= maxPersistentBytes) {
        const reader = new FileReader();
        reader.onload = () => resolve({ url: String(reader.result || ''), persistent: true });
        reader.onerror = () => resolve({ url: URL.createObjectURL(file), persistent: false });
        reader.readAsDataURL(file);
      } else {
        resolve({ url: URL.createObjectURL(file), persistent: false });
      }
    });
  }

  function exportApprovedDataJs() {
    if (!isAdminAuthenticated()) return;

    const mergedPayload = {
      headline: getCurrentHeadline(),
      articles: getPublishedArticles().map((art) => {
        const clean = { ...art };
        delete clean.status;
        return clean;
      }),
      opinions: JOURNAL_DATA.opinions,
      archive: JOURNAL_DATA.archive
    };

    const fileContent =
      `/**\n` +
      ` * بيانات جورنال الخديوي - المقالات المعتمدة، الآراء، والأرشيف\n` +
      ` * تم التصدير بتاريخ: ${new Date().toISOString()}\n` +
      ` */\n\n` +
      `const JOURNAL_DATA = ${JSON.stringify(mergedPayload, null, 2)};\n`;

    const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'data.js';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);

    adminFeedback.textContent =
      'تم تصدير المقالات المعتمدة إلى ملف data.js بنجاح! استبدله داخل مجلد js/ لتحديث النسخة الاحتياطية.';
    adminFeedback.classList.remove('hidden');
  }

  function setActiveCategoryFilter(category) {
    currentFilter = category;
    filterPills.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === category);
    });
    navLinks.forEach((link) => {
      if (link.dataset.filter) {
        link.classList.toggle('active', link.dataset.filter === category);
      } else {
        link.classList.remove('active');
      }
    });
    renderArticles();
  }

  function bindEvents() {
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-open-id]');
      if (!trigger) return;
      if (trigger.tagName === 'A' && trigger.getAttribute('href') === '#') {
        e.preventDefault();
      }
      const id = trigger.dataset.openId;
      const found = getAllReadableItems().find((item) => item.id === id);
      if (found) {
        openArticleModal(found);
      }
    });

    openSubmitBtn.addEventListener('click', openSubmitModal);
    submitCloseBtn.addEventListener('click', closeSubmitModal);
    submitModal.addEventListener('click', (e) => {
      if (e.target === submitModal) closeSubmitModal();
    });

    submitArticleForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('post-title').value.trim();
      const category = document.getElementById('post-category').value;
      const authorInput = document.getElementById('post-author').value.trim();
      const rawContent = document.getElementById('post-content').value.trim();
      const videoUrlInput = document.getElementById('post-video-url').value.trim();
      const videoFile = postVideoFileInput.files[0];

      if (!title || !rawContent) return;

      const paragraphs = rawContent
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean);

      const firstParagraph = paragraphs[0] || '';
      const excerpt =
        firstParagraph.length > 140 ? `${firstParagraph.slice(0, 140)}...` : firstParagraph;

      const wordCount = rawContent.split(/\s+/).length;
      const minutes = Math.max(1, Math.ceil(wordCount / 180));

      const todayFormatted = new Intl.DateTimeFormat('ar-EG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(new Date());

      const id = `sub-${Date.now()}`;
      let finalVideoUrl = videoUrlInput;

      if (!finalVideoUrl && videoFile) {
        const fileRes = await readVideoFile(videoFile);
        if (fileRes.persistent) {
          finalVideoUrl = fileRes.url;
        } else {
          sessionVideoBlobs[id] = fileRes.url;
        }
      }

      const pendingPost = {
        id,
        status: 'pending',
        category,
        title,
        excerpt,
        author: authorInput || 'بقلم: مشارك في الجورنال',
        date: todayFormatted,
        readTime: `${minutes.toLocaleString('ar-EG')} دقائق قراءة`,
        image: CATEGORY_DEFAULT_IMAGES[category] || 'assets/images/headline-cairo.jpg',
        imageAlt: title,
        views: 1,
        hasVideo: Boolean(finalVideoUrl || sessionVideoBlobs[id]),
        videoUrl: finalVideoUrl || '',
        content: paragraphs
      };

      submissions.unshift(pendingPost);
      saveSubmissions(submissions);
      submitArticleForm.reset();

      submitFeedback.textContent =
        'تم استلام مشاركتك بنجاح، وستُنشر بعد مراجعة هيئة التحرير';
      submitFeedback.classList.remove('hidden');
    });

    footerAdminTrigger.addEventListener('click', openAdminAuthOrDashboard);
    adminAuthCloseBtn.addEventListener('click', closeAdminAuthModal);
    adminAuthModal.addEventListener('click', (e) => {
      if (e.target === adminAuthModal) closeAdminAuthModal();
    });

    adminAuthForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (adminPasswordInput.value.trim() === ADMIN_PASSCODE) {
        setAdminAuthenticated();
        closeAdminAuthModal();
        openAdminDashboard();
      } else {
        adminAuthError.textContent = 'كلمة السر غير صحيحة. هذه البوابة مخصصة لمدير الجورنال فقط.';
        adminAuthError.classList.remove('hidden');
      }
    });

    adminDashboardCloseBtn.addEventListener('click', closeAdminDashboard);
    adminDashboardModal.addEventListener('click', (e) => {
      if (e.target === adminDashboardModal) closeAdminDashboard();
    });

    adminDashboardModal.addEventListener('click', (e) => {
      if (!isAdminAuthenticated()) return;
      const btn = e.target.closest('[data-mod-action]');
      if (!btn) return;

      const action = btn.dataset.modAction;
      const id = btn.dataset.modId;
      const targetIndex = submissions.findIndex((p) => p.id === id);
      if (targetIndex === -1) return;

      const post = submissions[targetIndex];

      if (action === 'preview') {
        openArticleModal(post);
      } else if (action === 'edit') {
        document.getElementById('edit-post-id').value = post.id;
        document.getElementById('edit-post-title').value = post.title;
        document.getElementById('edit-post-category').value = post.category;
        document.getElementById('edit-post-author').value = post.author;
        document.getElementById('edit-post-video').value = post.videoUrl || '';
        document.getElementById('edit-post-content').value = Array.isArray(post.content)
          ? post.content.join('\n')
          : '';
        adminEditPanel.classList.remove('hidden');
        adminEditPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (action === 'approve') {
        submissions[targetIndex].status = 'approved';
        saveSubmissions(submissions);
        renderModerationLists();
        renderArticles();
        renderMostRead();
        adminFeedback.textContent = `تمت الموافقة على «${post.title}» ونشره فوراً في الجورنال.`;
        adminFeedback.classList.remove('hidden');
      } else if (action === 'reject') {
        submissions.splice(targetIndex, 1);
        delete sessionVideoBlobs[id];
        saveSubmissions(submissions);
        renderModerationLists();
        renderArticles();
        renderMostRead();
        adminFeedback.textContent = `تم رفض وحذف المشاركة «${post.title}».`;
        adminFeedback.classList.remove('hidden');
      }
    });

    adminEditForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isAdminAuthenticated()) return;
      const id = document.getElementById('edit-post-id').value;
      const idx = submissions.findIndex((p) => p.id === id);
      if (idx === -1) return;

      const newTitle = document.getElementById('edit-post-title').value.trim();
      const newCat = document.getElementById('edit-post-category').value;
      const newAuthor = document.getElementById('edit-post-author').value.trim();
      const newVideo = document.getElementById('edit-post-video').value.trim();
      const newContentRaw = document.getElementById('edit-post-content').value.trim();

      const paragraphs = newContentRaw
        .split(/\r?\n+/)
        .map((line) => line.trim())
        .filter(Boolean);
      const firstP = paragraphs[0] || '';

      submissions[idx] = {
        ...submissions[idx],
        title: newTitle,
        category: newCat,
        author: newAuthor || submissions[idx].author,
        hasVideo: Boolean(newVideo || sessionVideoBlobs[id]),
        videoUrl: newVideo,
        content: paragraphs,
        excerpt: firstP.length > 140 ? `${firstP.slice(0, 140)}...` : firstP,
        image: CATEGORY_DEFAULT_IMAGES[newCat] || submissions[idx].image
      };

      saveSubmissions(submissions);
      adminEditPanel.classList.add('hidden');
      renderModerationLists();
      renderArticles();
      adminFeedback.textContent = `تم حفظ التعديلات على «${newTitle}».`;
      adminFeedback.classList.remove('hidden');
    });

    cancelEditBtn.addEventListener('click', () => {
      adminEditPanel.classList.add('hidden');
    });

    exportDataBtn.addEventListener('click', exportApprovedDataJs);

    mostReadList.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const itemEl = e.target.closest('[data-open-id]');
        if (itemEl) {
          e.preventDefault();
          const found = getAllReadableItems().find((item) => item.id === itemEl.dataset.openId);
          openArticleModal(found);
        }
      }
    });

    filterPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        setActiveCategoryFilter(pill.dataset.filter);
      });
    });

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (link.dataset.filter) {
          setActiveCategoryFilter(link.dataset.filter);
        } else {
          navLinks.forEach((l) => l.classList.remove('active'));
          link.classList.add('active');
        }
        navLinksContainer.classList.remove('open');
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
      });
    });

    footerFilterLinks.forEach((link) => {
      link.addEventListener('click', () => {
        setActiveCategoryFilter(link.dataset.filter);
      });
    });

    mobileMenuToggle.addEventListener('click', () => {
      const isOpen = navLinksContainer.classList.toggle('open');
      mobileMenuToggle.setAttribute('aria-expanded', String(isOpen));
    });

    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      currentSearch = searchInput.value;
      renderArticles();
      document.getElementById('articles-section').scrollIntoView({ behavior: 'smooth' });
    });

    searchInput.addEventListener('input', () => {
      if (searchInput.value === '' && currentSearch !== '') {
        currentSearch = '';
        renderArticles();
      }
    });

    resetSearchBtn.addEventListener('click', () => {
      currentSearch = '';
      searchInput.value = '';
      setActiveCategoryFilter('all');
    });

    const openVintagePhoto = () => {
      openArticleModal({
        category: 'صورة من الزمان',
        date: 'القاهرة المحروسة — عام ١٩٢٦',
        title: 'مشهد أرشيفي نادر لوسط القاهرة في عشرينيات القرن العشرين',
        author: 'أرشيف الصور الفوتوغرافية — جورنال الخديوي',
        readTime: 'وثيقة مصورة',
        image: 'assets/images/archive-photo.jpg',
        imageAlt: 'صورة أرشيفية نادرة من عشرينيات القرن الماضي',
        excerpt:
          'تُظهر هذه اللقطة الأرشيفية النادرة جانباً من الحياة التجارية واليومية في شوارع مصر خلال عشرينيات القرن الماضي.'
      });
    };

    vintagePhotoTrigger.addEventListener('click', openVintagePhoto);
    openPhotoModalBtn.addEventListener('click', openVintagePhoto);

    modalCloseBtn.addEventListener('click', closeModal);
    modalDoneBtn.addEventListener('click', closeModal);
    articleModal.addEventListener('click', (e) => {
      if (e.target === articleModal) closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!articleModal.classList.contains('hidden')) closeModal();
        if (!submitModal.classList.contains('hidden')) closeSubmitModal();
        if (!adminDashboardModal.classList.contains('hidden')) closeAdminDashboard();
        if (!adminAuthModal.classList.contains('hidden')) closeAdminAuthModal();
      }
    });

    fontIncreaseBtn.addEventListener('click', () => {
      modalFontSize = Math.min(1.4, +(modalFontSize + 0.08).toFixed(2));
      modalBody.style.fontSize = `${modalFontSize}rem`;
    });

    fontDecreaseBtn.addEventListener('click', () => {
      modalFontSize = Math.max(0.9, +(modalFontSize - 0.08).toFixed(2));
      modalBody.style.fontSize = `${modalFontSize}rem`;
    });

    modalPrintBtn.addEventListener('click', () => {
      window.print();
    });

    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('newsletter-email').value.trim();
      if (!email) return;
      newsletterFeedback.textContent = `تم تسجيل البريد (${email}) بنجاح في النشرة الأسبوعية لجورنال الخديوي.`;
      newsletterFeedback.classList.remove('hidden');
      newsletterForm.reset();
    });

    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('contact-name').value.trim();
      contactFeedback.textContent = `شكراً لك يا ${name}، وصلت برقيتك إلى هيئة تحرير جورنال الخديوي وسنرد عليك قريباً.`;
      contactFeedback.classList.remove('hidden');
      contactForm.reset();
    });

    window.addEventListener('scroll', () => {
      if (window.scrollY > 450) {
        backToTopBtn.classList.remove('hidden');
      } else {
        backToTopBtn.classList.add('hidden');
      }
    });

    backToTopBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  renderDates();
  renderHeadline();
  renderArticles();
  renderOpinions();
  renderArchive();
  renderMostRead();
  bindEvents();

  function checkAdminEntryPoint() {
    const isQueryAdmin = new URLSearchParams(window.location.search).get('admin') === '1';
    const isHashAdmin = window.location.hash.toLowerCase() === '#admin';
    if (isQueryAdmin || isHashAdmin) {
      openAdminAuthOrDashboard();
    }
  }

  window.addEventListener('hashchange', checkAdminEntryPoint);
  checkAdminEntryPoint();

  fetchBloggerPosts();
})();
