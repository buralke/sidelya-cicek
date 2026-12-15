(() => {
  const STORAGE_KEYS = {
    draft: 'sidelya-catalog-draft-v1',
    github: 'sidelya-github-config-v1',
    sessionToken: 'sidelya-github-token-session',
  };

  const DEFAULT_CATALOG = {
    version: 1,
    site: {
      brandName: 'Sidelya Çiçek Evi',
      logo: 'logo.jpeg',
      whatsapp: '905510146926',
      collectionTitle: 'Buketler',
      collectionSubtitle: 'Önizleme kataloğu · Örnek ürün ve fiyatlar',
      footerText: 'Sidelya Çiçek Evi',
      orderGuideTitle: 'Nasıl sipariş verilir?',
      orderGuideCta: 'Bir sorun mu var? WhatsApp’tan yaz',
      orderGuideSteps: [
        {
          title: 'Buketini seç',
          description: 'Ürün detayında ambalaj ve kurdele rengini seçebilir, özel isteğini yazabilirsin.',
        },
        {
          title: 'Teslimatı planla',
          description: 'Sepetten “Sipariş ver” adımına geçip teslimat tarihini, alıcı bilgilerini ve kart notunu gir.',
        },
        {
          title: 'Siparişi gözden geçir',
          description: 'Bu önizlemede sipariş formunu deneyebilirsin. Canlı ödeme henüz açık değil.',
        },
      ],
      customizationNote: 'Örnek seçenekler. Renk ve stok durumunu WhatsApp üzerinden teyit edebilirsin.',
      checkoutNote: 'Önizlemede teslimat ücreti hesaplanmaz ve kart bilgisi alınmaz.',
    },
    heroSlides: [
      {
        tabLabel: 'Mevsim',
        title: 'Bir buket, bin duygu.',
        description: 'Doğum gününden içinden gelen sürprizlere, sevdiklerine bir buket gönder.',
        ctaLabel: 'Buketleri keşfet',
        href: '#buketler',
        photo: '1561181286-d3fee7d55364',
      },
      {
        tabLabel: 'Güller',
        title: 'Güllerle anlat.',
        description: 'Romantik bir sürpriz için klasik gül buketi.',
        ctaLabel: 'Gül Buketini incele',
        href: '?buket=gul',
        photo: '1518895949257-7621c3c786d7',
      },
      {
        tabLabel: 'Papatyalar',
        title: 'Bir demet papatya.',
        description: 'Bir teşekkür ya da küçük bir sürpriz için.',
        ctaLabel: 'Papatya Buketini incele',
        href: '?buket=papatya',
        photo: '1490750967868-88aa4486c946',
      },
    ],
    categories: [
      {
        id: 'dogum',
        name: 'Doğum günü',
        showcaseTitle: 'Doğum günü',
        ctaLabel: 'Doğum günü buketleri',
        photo: '1561181286-d3fee7d55364',
        video: 'https://videos.pexels.com/video-files/6955836/6955836-hd_1864_1048_25fps.mp4',
        showInShowcase: true,
      },
      {
        id: 'sevgili',
        name: 'Sevgiliye',
        showcaseTitle: 'Sevgiliye',
        ctaLabel: 'Sevgiliye buketler',
        photo: '1518895949257-7621c3c786d7',
        video: 'https://videos.pexels.com/video-files/1494279/1494279-hd_1920_1080_24fps.mp4',
        showInShowcase: true,
      },
      {
        id: 'tesekkur',
        name: 'Teşekkür',
        showcaseTitle: 'Teşekkür',
        ctaLabel: 'Teşekkür buketleri',
        photo: '1490750967868-88aa4486c946',
        video: 'https://videos.pexels.com/video-files/4321753/4321753-uhd_2560_1440_25fps.mp4',
        showInShowcase: true,
      },
    ],
    options: {
      wraps: [
        { name: 'Standart', value: '', color: '#a18791' },
        { name: 'Krem', value: 'Krem', color: '#f0e2ca' },
        { name: 'Pudra pembe', value: 'Pudra pembe', color: '#e4b4c6' },
        { name: 'Bordo', value: 'Bordo', color: '#702840' },
      ],
      ribbons: [
        { name: 'Standart', value: '', color: '#a18791' },
        { name: 'Beyaz', value: 'Beyaz', color: '#ffffff' },
        { name: 'Pembe', value: 'Pembe', color: '#db89ae' },
        { name: 'Bordo', value: 'Bordo', color: '#702840' },
      ],
    },
    products: [
      {
        id: 'gul',
        name: 'Gül Buketi',
        price: 1090,
        photo: '1518895949257-7621c3c786d7',
        categories: ['sevgili', 'dogum'],
        description: 'Güllerin öne çıktığı klasik bir buket. Yıldönümü, kutlama veya romantik bir sürpriz için tercih edebilirsin.',
        active: true,
      },
      {
        id: 'papatya',
        name: 'Papatya Buketi',
        price: 790,
        photo: '1490750967868-88aa4486c946',
        categories: ['tesekkur', 'dogum'],
        description: 'Papatyaların açık tonlarda mevsim çiçekleriyle buluştuğu ferah bir buket. Bir teşekkür veya içinden gelen bir sürpriz için güzel bir seçenek.',
        active: true,
      },
      {
        id: 'mevsim',
        name: 'Mevsim Buketi',
        price: 950,
        photo: '1561181286-d3fee7d55364',
        categories: ['dogum', 'tesekkur'],
        description: 'Mevsim çiçeklerinden oluşan renkli bir buket. Kullanılan çiçekleri ve renk seçeneklerini WhatsApp üzerinden sorabilirsin.',
        active: true,
      },
    ],
  };

  function cloneData(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function slugify(value) {
    const map = { ç: 'c', ğ: 'g', ı: 'i', İ: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'c', Ğ: 'g', Ö: 'o', Ş: 's', Ü: 'u' };
    return String(value || '')
      .replace(/[çğıİöşüÇĞÖŞÜ]/g, ch => map[ch] || ch)
      .toLocaleLowerCase('en-US')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function resolvePhotoUrl(photo, width = 900) {
    const value = String(photo || '').trim();
    if (!value) return '';
    if (/^(https?:|data:|blob:|\.?\/)/i.test(value) || value.includes('/')) return value;
    if (/^[a-z0-9-]+$/i.test(value) && value.includes('-')) {
      return 'https://images.unsplash.com/photo-' + value + '?auto=format&fit=crop&w=' + width + '&q=80';
    }
    return value;
  }

  function resolveVideoUrl(video) {
    const value = String(video || '').trim();
    if (!value) return '';
    if (/^https?:\/\//i.test(value)) return value;
    return 'https://videos.pexels.com/video-files/' + value.replace(/^\/+/, '');
  }

  function sanitizeHref(href, fallback = '#buketler') {
    const value = String(href || '').trim();
    if (!value) return fallback;
    if (/^(javascript|data|vbscript):/i.test(value)) return fallback;
    return value;
  }

  function normalizeOptionList(list, fallbackList) {
    const source = Array.isArray(list) && list.length ? list : fallbackList;
    return source.map(item => ({
      name: String(item?.name || '').trim() || 'Seçenek',
      value: item?.value !== undefined ? String(item.value) : String(item?.name || '').trim(),
      color: /^#[0-9a-f]{3,8}$/i.test(String(item?.color || '').trim()) ? String(item.color).trim() : '#a18791',
    }));
  }

  function normalizeProductCustomization(rawCust, wraps, ribbons) {
    const cust = rawCust && typeof rawCust === 'object' ? rawCust : {};
    const validWrapValues = new Set(wraps.map(opt => opt.value));
    const validRibbonValues = new Set(ribbons.map(opt => opt.value));
    const selectedWraps = Array.isArray(cust.wraps)
      ? cust.wraps.map(v => String(v)).filter(v => validWrapValues.has(v))
      : wraps.map(opt => opt.value);
    const selectedRibbons = Array.isArray(cust.ribbons)
      ? cust.ribbons.map(v => String(v)).filter(v => validRibbonValues.has(v))
      : ribbons.map(opt => opt.value);

    return {
      enabled: cust.enabled !== false,
      allowWrap: cust.allowWrap !== false,
      wraps: Array.from(new Set(selectedWraps)),
      allowRibbon: cust.allowRibbon !== false,
      ribbons: Array.from(new Set(selectedRibbons)),
      allowRequest: cust.allowRequest !== false,
      requestPlaceholder: String(cust.requestPlaceholder || '').trim(),
      note: String(cust.note || '').trim(),
    };
  }

  function normalizeCatalog(raw) {
    const base = cloneData(DEFAULT_CATALOG);
    if (!raw || typeof raw !== 'object') return base;

    const site = raw.site && typeof raw.site === 'object' ? raw.site : {};
    const steps = Array.isArray(site.orderGuideSteps) && site.orderGuideSteps.length
      ? site.orderGuideSteps.map(step => ({
          title: String(step?.title || '').trim(),
          description: String(step?.description || '').trim(),
        })).filter(step => step.title || step.description)
      : base.site.orderGuideSteps;

    const categories = Array.isArray(raw.categories)
      ? raw.categories.map(cat => {
          const name = String(cat?.name || '').trim() || 'Kategori';
          const id = slugify(cat?.id || name) || 'kategori';
          return {
            id,
            name,
            showcaseTitle: String(cat?.showcaseTitle || name).trim(),
            ctaLabel: String(cat?.ctaLabel || (name + ' buketleri')).trim(),
            photo: String(cat?.photo || '').trim(),
            video: String(cat?.video || '').trim(),
            showInShowcase: cat?.showInShowcase !== false,
          };
        })
      : base.categories;

    const heroSlides = Array.isArray(raw.heroSlides) && raw.heroSlides.length
      ? raw.heroSlides.map(slide => ({
          tabLabel: String(slide?.tabLabel || slide?.title || 'Vitrin').trim(),
          title: String(slide?.title || '').trim(),
          description: String(slide?.description || '').trim(),
          ctaLabel: String(slide?.ctaLabel || 'Buketleri keşfet').trim(),
          href: sanitizeHref(slide?.href, '#buketler'),
          photo: String(slide?.photo || '').trim(),
        }))
      : base.heroSlides;

    const normalizedOptions = {
      wraps: normalizeOptionList(raw.options?.wraps, base.options.wraps),
      ribbons: normalizeOptionList(raw.options?.ribbons, base.options.ribbons),
    };

    const productsSource = Array.isArray(raw.products) ? raw.products : base.products;
    const products = productsSource.map(product => {
      const name = String(product?.name || '').trim() || 'Buket';
      const id = slugify(product?.id || name) || 'buket';
      const cats = Array.isArray(product?.categories)
        ? product.categories
        : Array.isArray(product?.occasions)
          ? product.occasions
          : [];
      return {
        id,
        name,
        price: Math.max(0, Number(product?.price) || 0),
        photo: String(product?.photo || '').trim(),
        categories: Array.from(new Set(cats.map(c => slugify(c)).filter(Boolean))),
        description: String(product?.description || '').trim(),
        active: product?.active !== false,
        customization: normalizeProductCustomization(
          product?.customization,
          normalizedOptions.wraps,
          normalizedOptions.ribbons
        ),
      };
    });

    return {
      version: Number(raw.version) || 1,
      site: {
        brandName: String(site.brandName || base.site.brandName).trim(),
        logo: String(site.logo || base.site.logo).trim(),
        whatsapp: String(site.whatsapp || base.site.whatsapp).replace(/\D/g, ''),
        collectionTitle: String(site.collectionTitle || base.site.collectionTitle).trim(),
        collectionSubtitle: String(site.collectionSubtitle || base.site.collectionSubtitle).trim(),
        footerText: String(site.footerText || base.site.footerText).trim(),
        orderGuideTitle: String(site.orderGuideTitle || base.site.orderGuideTitle).trim(),
        orderGuideCta: String(site.orderGuideCta || base.site.orderGuideCta).trim(),
        orderGuideSteps: steps,
        customizationNote: String(site.customizationNote || base.site.customizationNote).trim(),
        checkoutNote: String(site.checkoutNote || base.site.checkoutNote).trim(),
      },
      heroSlides,
      categories,
      options: normalizedOptions,
      products,
    };
  }

  function readDraft() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.draft);
      if (!raw) return null;
      return normalizeCatalog(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  function saveDraft(catalog) {
    try {
      localStorage.setItem(STORAGE_KEYS.draft, JSON.stringify(normalizeCatalog(catalog)));
      return true;
    } catch {
      return false;
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(STORAGE_KEYS.draft);
    } catch {
      // Ignore storage failures.
    }
  }

  async function fetchLiveCatalog() {
    try {
      const response = await fetch('./catalog.json?t=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return { catalog: normalizeCatalog(await response.json()), source: 'live' };
    } catch {
      return { catalog: cloneData(DEFAULT_CATALOG), source: 'fallback' };
    }
  }

  async function loadCatalogForStorefront() {
    const params = new URLSearchParams(location.search);
    if (params.get('onizleme') === '1') {
      const draft = readDraft();
      if (draft) return { catalog: draft, source: 'draft' };
    }
    return fetchLiveCatalog();
  }

  window.SidelyaStore = {
    STORAGE_KEYS,
    DEFAULT_CATALOG,
    cloneData,
    slugify,
    resolvePhotoUrl,
    resolveVideoUrl,
    sanitizeHref,
    normalizeCatalog,
    readDraft,
    saveDraft,
    clearDraft,
    fetchLiveCatalog,
    loadCatalogForStorefront,
  };
})();
