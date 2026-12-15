(() => {
  const store = window.SidelyaStore;
  const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
  const basket = new Map();
  const cart = document.querySelector('#cart');
  const checkout = document.querySelector('#checkout');
  const paymentStatus = document.querySelector('#payment-status');
  const cartSummary = document.querySelector('#cart-summary');
  const cartTitle = document.querySelector('#cart-title');
  const startCheckout = document.querySelector('#start-checkout');
  const collection = document.querySelector('#buketler');
  const navigationLinks = document.querySelectorAll('.bottom-nav a');
  const customization = document.querySelector('#customization');

  const params = new URLSearchParams(location.search);
  const productId = params.get('buket');
  const isPreview = params.get('onizleme') === '1';

  let activeCatalog = store.cloneData(store.DEFAULT_CATALOG);
  let activeProducts = [];
  let selectedProduct = null;
  let whatsappBase = 'https://wa.me/' + activeCatalog.site.whatsapp;

  function withPreviewParam(href) {
    const clean = store.sanitizeHref(href, '#buketler');
    if (!isPreview) return clean;
    if (clean.startsWith('#')) return clean;
    if (clean.startsWith('?')) return '?onizleme=1&' + clean.slice(1);
    if (clean.startsWith('./#')) return './?onizleme=1' + clean.slice(2);
    return clean;
  }

  function populateSelectOptions(select, options, swatches) {
    select.replaceChildren();
    for (const opt of options) {
      const option = document.createElement('option');
      option.value = opt.value;
      option.textContent = opt.name;
      select.append(option);
      swatches[opt.name] = opt.color;
    }
  }

  function enhanceColorFields(swatches) {
    const menus = [];
    for (const field of customization.querySelectorAll('.color-field')) {
      if (field.hidden) continue;
      const select = field.querySelector('select');
      const label = field.firstChild.textContent.trim();
      const wrapper = document.createElement('div');
      wrapper.className = 'color-field';
      const caption = document.createElement('span');
      caption.textContent = label;
      const menu = document.createElement('details');
      menu.className = 'color-menu';
      const summary = document.createElement('summary');
      const list = document.createElement('div');
      list.className = 'color-options glass';
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', label);

      function colorLabel(container, name) {
        const dot = document.createElement('span');
        dot.className = 'color-dot';
        dot.style.setProperty('--swatch', swatches[name] || '#a18791');
        dot.setAttribute('aria-hidden', 'true');
        container.replaceChildren(dot, document.createTextNode(name));
      }

      function refreshSelection() {
        const current = select.selectedOptions[0] || select.options[0];
        const name = current ? current.text : 'Standart';
        colorLabel(summary, name);
        summary.setAttribute('aria-label', label + ': ' + name);
        for (const button of list.children) {
          button.setAttribute('aria-pressed', String(button.value === select.value));
        }
      }

      for (const option of select.options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = option.value;
        colorLabel(button, option.text);
        button.addEventListener('click', () => {
          select.value = button.value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
          menu.open = false;
          summary.focus();
        });
        list.append(button);
      }

      select.addEventListener('change', refreshSelection);
      menu.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !menu.open) return;
        event.preventDefault();
        menu.open = false;
        summary.focus();
      });
      summary.addEventListener('click', () => {
        for (const other of menus) {
          if (other !== menu) other.open = false;
        }
      });
      menus.push(menu);
      menu.append(summary, list);
      select.hidden = true;
      field.replaceWith(wrapper);
      wrapper.append(caption, select, menu);
      refreshSelection();
    }
    document.addEventListener('click', event => {
      for (const menu of menus) {
        if (!menu.contains(event.target)) menu.open = false;
      }
    });
  }

  function optionLines(options) {
    return [
      options.wrap && 'Ambalaj rengi: ' + options.wrap,
      options.ribbon && 'Kurdele rengi: ' + options.ribbon,
      options.request && 'Özel istek: ' + options.request,
    ].filter(Boolean);
  }

  function getCustomization() {
    const cust = selectedProduct?.customization || {};
    if (cust.enabled === false) {
      return { wrap: '', ribbon: '', request: '' };
    }
    const showWrap = cust.allowWrap !== false && (cust.wraps?.length ?? 0) > 0;
    const showRibbon = cust.allowRibbon !== false && (cust.ribbons?.length ?? 0) > 0;
    const showRequest = cust.allowRequest !== false;
    return {
      wrap: showWrap ? customization.elements.wrap.value : '',
      ribbon: showRibbon ? customization.elements.ribbon.value : '',
      request: showRequest ? customization.elements.request.value.trim() : '',
    };
  }

  function setWhatsAppLink(link, message) {
    if (!link) return;
    link.href = message ? whatsappBase + '?text=' + encodeURIComponent(message) : whatsappBase;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }

  function setOccasionVideo(section, source) {
    if (!source || !('IntersectionObserver' in window)) return;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const video = document.createElement('video');
    video.className = 'occasion-video';
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'none';
    video.setAttribute('aria-hidden', 'true');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'occasion-video-toggle glass';
    let visible = false;
    let enabled = !reducedMotion.matches;

    function updatePlayback() {
      toggle.textContent = enabled ? 'Videoyu duraklat' : 'Videoyu oynat';
      if (!enabled || !visible || document.hidden) {
        video.pause();
        return;
      }
      if (!video.hasAttribute('src')) video.src = source;
      video.play().catch(error => {
        if (error.name !== 'NotAllowedError') return;
        enabled = false;
        updatePlayback();
      });
    }

    toggle.onclick = () => {
      enabled = !enabled;
      updatePlayback();
    };
    video.addEventListener('playing', () => video.classList.add('is-ready'));
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      updatePlayback();
    }, { threshold: 0.5 });
    video.addEventListener('error', () => {
      observer.disconnect();
      video.classList.remove('is-ready');
      toggle.hidden = true;
    });
    document.addEventListener('visibilitychange', updatePlayback);
    reducedMotion.addEventListener('change', event => {
      enabled = !event.matches;
      if (!enabled) video.classList.remove('is-ready');
      updatePlayback();
    });
    section.prepend(video);
    section.append(toggle);
    updatePlayback();
    observer.observe(section);
  }

  function productCard(product) {
    const card = document.createElement('article');
    const image = document.createElement('img');
    image.src = store.resolvePhotoUrl(product.photo, 900) || activeCatalog.site.logo || 'logo.jpeg';
    image.alt = product.name + ' için örnek görsel';
    image.loading = 'lazy';
    const body = document.createElement('div');
    const name = document.createElement('h3');
    name.textContent = product.name;
    const price = document.createElement('p');
    price.textContent = money.format(product.price);
    const link = document.createElement('a');
    link.className = 'contact-link';
    link.textContent = 'İncele';
    link.href = withPreviewParam('?buket=' + encodeURIComponent(product.id));
    link.setAttribute('aria-label', product.name + ' detaylarını incele');
    body.append(name, price, link);
    card.append(image, body);
    return card;
  }

  function renderCart() {
    const items = document.querySelector('#cart-items');
    items.replaceChildren();
    let count = 0;
    let subtotal = 0;
    for (const [key, { product, quantity, options }] of basket) {
      count += quantity;
      subtotal += product.price * quantity;
      const row = document.createElement('div');
      row.className = 'cart-row';
      const label = document.createElement('div');
      const title = document.createElement('span');
      title.textContent = product.name + ' × ' + quantity;
      label.append(title);
      for (const line of optionLines(options)) {
        const detail = document.createElement('small');
        detail.textContent = line;
        label.append(detail);
      }
      const remove = document.createElement('button');
      remove.textContent = 'Bir adet çıkar';
      remove.setAttribute('aria-label', product.name + ' sepetten bir adet çıkar');
      remove.onclick = () => {
        if (quantity === 1) basket.delete(key);
        else basket.set(key, { product, options, quantity: quantity - 1 });
        saveBasket();
        renderCart();
      };
      row.append(label, remove);
      items.append(row);
    }
    document.querySelector('#cart-count').textContent = count;
    document.querySelector('#subtotal').textContent = count ? 'Ürün toplamı: ' + money.format(subtotal) : 'Sepetin boş.';
    startCheckout.hidden = count === 0;
  }

  function basketKey(product, options) {
    return JSON.stringify([product.id, options.wrap || '', options.ribbon || '', options.request || '']);
  }

  function loadBasket() {
    basket.clear();
    try {
      const saved = JSON.parse(sessionStorage.getItem('sidelya-basket') || '{}');
      const rows = Array.isArray(saved)
        ? saved
        : Object.entries(saved || {}).map(([id, quantity]) => ({ id, quantity, options: {} }));
      for (const row of rows) {
        const product = activeProducts.find(candidate => candidate.id === row?.id);
        if (product && Number.isSafeInteger(row.quantity) && row.quantity > 0) {
          const options = row.options || {};
          basket.set(basketKey(product, options), { product, quantity: row.quantity, options });
        }
      }
    } catch {
      // The current page can still keep an in-memory basket.
    }
    renderCart();
  }

  function saveBasket() {
    try {
      const items = Array.from(basket.values(), ({ product, quantity, options }) => ({
        id: product.id,
        quantity,
        options,
      }));
      sessionStorage.setItem('sidelya-basket', JSON.stringify(items));
    } catch {
      // Storage may be unavailable in some browsing sessions.
    }
  }

  function showCartSummary() {
    cartTitle.textContent = 'Sepetim';
    cartSummary.hidden = false;
    checkout.hidden = true;
    paymentStatus.textContent = '';
    cart.scrollTop = 0;
  }

  function updateNavigation() {
    const section = collection.getBoundingClientRect().top < window.innerHeight * 0.55
      ? '#buketler'
      : '#anasayfa';
    for (const link of navigationLinks) {
      if (link.hash === section) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }

  function applySiteMetadata(site) {
    document.title = site.brandName;
    document.querySelector('#brand-name').textContent = site.brandName;
    document.querySelector('#brand-logo').src = site.logo || 'logo.jpeg';
    document.querySelector('#collection-title').textContent = site.collectionTitle;
    document.querySelector('#collection-subtitle').textContent = site.collectionSubtitle;
    document.querySelector('#site-footer').textContent = site.footerText;
    document.querySelector('#guide-title').textContent = site.orderGuideTitle;
    document.querySelector('#order-guide-cta span').textContent = site.orderGuideCta;
    document.querySelector('#customization-note').textContent = site.customizationNote;
    document.querySelector('#checkout-note').textContent = site.checkoutNote;

    const list = document.querySelector('#order-guide-list');
    list.replaceChildren();
    for (const step of site.orderGuideSteps) {
      const li = document.createElement('li');
      const strong = document.createElement('strong');
      strong.textContent = step.title;
      const p = document.createElement('p');
      p.textContent = step.description;
      li.append(strong, p);
      list.append(li);
    }

    whatsappBase = 'https://wa.me/' + (site.whatsapp || '905510146926');
    for (const link of document.querySelectorAll('[data-whatsapp]')) setWhatsAppLink(link);
  }

  function initProductDetail(catalog) {
    document.querySelector('.hero').hidden = true;
    collection.hidden = true;
    document.querySelector('#kesfet').hidden = true;
    document.querySelector('#order-guide').hidden = true;
    document.querySelector('#product-page').hidden = false;
    document.querySelector('#back-to-catalog').href = withPreviewParam('./#buketler');

    for (const link of navigationLinks) {
      link.href = withPreviewParam('./' + link.hash);
      link.removeAttribute('aria-current');
    }

    if (!selectedProduct) {
      document.querySelector('#product-content').hidden = true;
      document.querySelector('#product-missing').hidden = false;
      document.querySelector('#product-page').setAttribute('aria-label', 'Buket bulunamadı');
      document.querySelector('#product-page').removeAttribute('aria-labelledby');
      return;
    }

    const cust = selectedProduct.customization || {};
    const custEnabled = cust.enabled !== false;
    const wrapSet = new Set(Array.isArray(cust.wraps) ? cust.wraps : catalog.options.wraps.map(o => o.value));
    const ribbonSet = new Set(Array.isArray(cust.ribbons) ? cust.ribbons : catalog.options.ribbons.map(o => o.value));
    const wrapOptions = custEnabled && cust.allowWrap !== false
      ? catalog.options.wraps.filter(opt => wrapSet.has(opt.value))
      : [];
    const ribbonOptions = custEnabled && cust.allowRibbon !== false
      ? catalog.options.ribbons.filter(opt => ribbonSet.has(opt.value))
      : [];
    const showRequest = custEnabled && cust.allowRequest !== false;

    const wrapField = document.querySelector('#wrap-field');
    const ribbonField = document.querySelector('#ribbon-field');
    const optionGrid = document.querySelector('#customization-option-grid');
    const requestField = document.querySelector('#request-field');
    const fieldset = document.querySelector('#customization-fieldset');

    wrapField.hidden = wrapOptions.length === 0;
    ribbonField.hidden = ribbonOptions.length === 0;
    optionGrid.hidden = wrapField.hidden && ribbonField.hidden;
    requestField.hidden = !showRequest;
    fieldset.hidden = !custEnabled || (optionGrid.hidden && !showRequest);

    if (cust.requestPlaceholder) {
      customization.elements.request.placeholder = cust.requestPlaceholder;
    }
    if (cust.note) {
      document.querySelector('#customization-note').textContent = cust.note;
    }

    const swatches = {};
    if (wrapOptions.length) populateSelectOptions(customization.elements.wrap, wrapOptions, swatches);
    if (ribbonOptions.length) populateSelectOptions(customization.elements.ribbon, ribbonOptions, swatches);
    enhanceColorFields(swatches);

    document.title = selectedProduct.name + ' | ' + catalog.site.brandName;
    document.querySelector('#detail-title').textContent = selectedProduct.name;
    document.querySelector('#detail-description').textContent = selectedProduct.description;
    document.querySelector('#detail-price').textContent = money.format(selectedProduct.price);
    const image = document.querySelector('#detail-image');
    image.src = store.resolvePhotoUrl(selectedProduct.photo, 900) || catalog.site.logo || 'logo.jpeg';
    image.alt = selectedProduct.name + ' için örnek görsel';

    const updateCustomizeLink = () => {
      const message = [selectedProduct.name + 'ni özelleştirmek istiyorum', ...optionLines(getCustomization())];
      setWhatsAppLink(document.querySelector('#customize'), message.join('\n'));
    };
    customization.addEventListener('input', updateCustomizeLink);
    customization.addEventListener('change', updateCustomizeLink);
    updateCustomizeLink();
    setWhatsAppLink(document.querySelector('#ask'), selectedProduct.name + ' hakkında bilgi almak istiyorum');

    customization.addEventListener('submit', event => {
      event.preventDefault();
      const options = getCustomization();
      const key = basketKey(selectedProduct, options);
      const quantity = (basket.get(key)?.quantity ?? 0) + 1;
      basket.set(key, { product: selectedProduct, options, quantity });
      saveBasket();
      renderCart();
      const status = document.querySelector('#add-status');
      status.textContent =
        selectedProduct.name +
        ' sepete eklendi. Sepette ' +
        document.querySelector('#cart-count').textContent +
        ' ürün var.';
    });
  }

  function initHomePage(catalog) {
    const search = document.querySelector('#bouquet-search');
    const sort = document.querySelector('#bouquet-sort');
    const filtersWrap = document.querySelector('#occasion-filters');
    const showcaseWrap = document.querySelector('#kesfet');
    const productsGrid = document.querySelector('#products');
    const hero = document.querySelector('.hero');
    const title = document.querySelector('#hero-title');
    const description = document.querySelector('#hero-description');
    const heroShop = document.querySelector('#hero-shop');
    const heroControls = document.querySelector('#hero-controls');

    const slides = catalog.heroSlides;
    heroControls.replaceChildren();
    const slideButtons = slides.map((slide, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.slide = String(index);
      btn.setAttribute('aria-pressed', String(index === 0));
      btn.textContent = slide.tabLabel || 'Vitrin ' + (index + 1);
      btn.onclick = () => showSlide(index);
      heroControls.append(btn);
      return btn;
    });
    heroControls.hidden = slides.length <= 1;

    function showSlide(index) {
      const slide = slides[index] || slides[0];
      if (!slide) return;
      title.textContent = slide.title;
      description.textContent = slide.description;
      heroShop.href = withPreviewParam(slide.href);
      heroShop.querySelector('span').textContent = slide.ctaLabel;
      const bg = store.resolvePhotoUrl(slide.photo, 1900);
      if (bg) hero.style.setProperty('--hero-photo', 'url("' + bg + '")');
      for (const button of slideButtons) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.slide) === index));
      }
    }
    showSlide(0);

    showcaseWrap.replaceChildren();
    const showcaseCategories = catalog.categories.filter(cat => cat.showInShowcase !== false);
    for (const cat of showcaseCategories) {
      const section = document.createElement('section');
      section.className = 'occasion-section';
      section.dataset.occasionPhoto = cat.id;
      const headingId = 'occasion-' + cat.id;
      section.setAttribute('aria-labelledby', headingId);

      const panel = document.createElement('div');
      panel.className = 'occasion-panel glass';
      const h2 = document.createElement('h2');
      h2.id = headingId;
      h2.textContent = cat.showcaseTitle || cat.name;
      const cta = document.createElement('a');
      cta.className = 'primary';
      cta.href = '#buketler';
      cta.dataset.shopOccasion = cat.id;
      const ctaText = document.createTextNode((cat.ctaLabel || cat.name + ' buketleri') + ' ');
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = '↗︎';
      cta.append(ctaText, arrow);
      panel.append(h2, cta);
      section.append(panel);

      const photo = store.resolvePhotoUrl(cat.photo, 1900);
      if (photo) section.style.setProperty('--occasion-photo', 'url("' + photo + '")');
      if (cat.video) setOccasionVideo(section, store.resolveVideoUrl(cat.video));
      showcaseWrap.append(section);
    }

    filtersWrap.replaceChildren();
    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.dataset.occasion = '';
    allBtn.setAttribute('aria-pressed', 'true');
    allBtn.textContent = 'Tüm buketler';
    filtersWrap.append(allBtn);

    for (const cat of catalog.categories) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.occasion = cat.id;
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = cat.name;
      filtersWrap.append(btn);
    }

    const filters = filtersWrap.querySelectorAll('[data-occasion]');
    let occasion = '';

    function renderCatalog() {
      const query = search.value.trim().toLocaleLowerCase('tr');
      const results = activeProducts.filter(product =>
        (!occasion || product.categories.includes(occasion)) &&
        (product.name + ' ' + product.description).toLocaleLowerCase('tr').includes(query)
      );
      if (sort.getAttribute('aria-pressed') === 'true') results.sort((a, b) => a.price - b.price);
      productsGrid.replaceChildren(...results.map(productCard));
      document.querySelector('#catalog-status').textContent = results.length
        ? results.length + ' buket'
        : 'Bu aramaya uygun buket bulunamadı.';
    }

    function setOccasion(value) {
      occasion = value;
      for (const filter of filters) {
        filter.setAttribute('aria-pressed', String(filter.dataset.occasion === value));
      }
      renderCatalog();
    }

    for (const button of filters) button.onclick = () => setOccasion(button.dataset.occasion);
    for (const link of showcaseWrap.querySelectorAll('[data-shop-occasion]')) {
      link.onclick = () => {
        search.value = '';
        setOccasion(link.dataset.shopOccasion);
      };
    }

    search.addEventListener('input', renderCatalog);
    sort.addEventListener('click', () => {
      sort.setAttribute('aria-pressed', String(sort.getAttribute('aria-pressed') !== 'true'));
      renderCatalog();
    });
    renderCatalog();

    window.addEventListener('scroll', updateNavigation, { passive: true });
    window.addEventListener('resize', updateNavigation);
    updateNavigation();
  }

  document.querySelector('#open-cart').onclick = () => {
    showCartSummary();
    cart.showModal();
  };
  startCheckout.onclick = () => {
    cartTitle.textContent = 'Sipariş';
    cartSummary.hidden = true;
    checkout.hidden = false;
    cart.scrollTop = 0;
    document.querySelector('#checkout-title').focus({ preventScroll: true });
  };
  document.querySelector('#back-to-cart').onclick = () => {
    showCartSummary();
    startCheckout.focus();
  };

  window.addEventListener('pageshow', event => {
    if (event.persisted) loadBasket();
  });

  checkout.elements.date.min = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
  checkout.addEventListener('submit', event => {
    event.preventDefault();
    paymentStatus.textContent = 'Teslimat formu tamamlandı. Canlı ödeme bağlantısı henüz kurulmadı.';
  });

  store.loadCatalogForStorefront().then(({ catalog, source }) => {
    activeCatalog = catalog;
    activeProducts = catalog.products.filter(product => product.active !== false);
    selectedProduct = activeProducts.find(product => product.id === productId) || null;

    if (source === 'draft') {
      document.querySelector('#preview-banner').hidden = false;
    }

    applySiteMetadata(catalog.site);
    if (productId !== null) initProductDetail(catalog);
    else initHomePage(catalog);
    loadBasket();
  });
})();
