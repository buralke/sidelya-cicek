(() => {
  const store = window.SidelyaStore;
  const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });

  let liveCatalogSnapshot = '';
  let catalog = store.cloneData(store.DEFAULT_CATALOG);
  const pendingAssets = new Map();

  const statusBar = document.querySelector('#admin-status');
  const syncBadge = document.querySelector('#sync-badge');
  const tabButtons = document.querySelectorAll('[data-tab]');
  const tabPanels = document.querySelectorAll('[data-panel]');

  const productForm = document.querySelector('#product-form');
  const categoryForm = document.querySelector('#category-form');
  const slideForm = document.querySelector('#slide-form');
  const wrapForm = document.querySelector('#wrap-form');
  const ribbonForm = document.querySelector('#ribbon-form');
  const siteForm = document.querySelector('#site-form');
  const githubForm = document.querySelector('#github-form');

  function setStatus(message, isError = false) {
    statusBar.textContent = message || '';
    statusBar.classList.toggle('is-error', Boolean(isError));
  }

  function switchTab(name) {
    for (const btn of tabButtons) {
      btn.setAttribute('aria-selected', String(btn.dataset.tab === name));
    }
    for (const panel of tabPanels) {
      panel.hidden = panel.dataset.panel !== name;
    }
  }

  for (const btn of tabButtons) {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  }

  function updateSyncBadge() {
    const currentJson = JSON.stringify(store.normalizeCatalog(catalog));
    const isDirty = liveCatalogSnapshot && currentJson !== liveCatalogSnapshot;
    syncBadge.classList.toggle('is-dirty', Boolean(isDirty));
    syncBadge.classList.toggle('is-live', !isDirty);
    syncBadge.textContent = isDirty ? 'Yayınlanmamış değişiklik var' : 'Canlı ile eşleşiyor';
  }

  function commitLocalChange(message) {
    catalog = store.normalizeCatalog(catalog);
    const ok = store.saveDraft(catalog);
    updateSyncBadge();
    renderAll();
    if (!ok) {
      setStatus('Değişiklik bellekte tutuldu ancak tarayıcı depolaması dolu olabilir.', true);
      return;
    }
    if (message) setStatus(message);
  }

  function uniqueSlug(baseText, existingIds, currentId = '') {
    const base = store.slugify(baseText) || 'oge';
    let candidate = base;
    let i = 2;
    while (existingIds.includes(candidate) && candidate !== currentId) {
      candidate = base + '-' + i;
      i += 1;
    }
    return candidate;
  }

  function moveItem(list, index, delta, onMoved) {
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const [item] = list.splice(index, 1);
    list.splice(target, 0, item);
    if (onMoved) onMoved(target);
    commitLocalChange('Sıralama güncellendi.');
  }

  function makeActionButton(label, handler, className = 'admin-mini-btn') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = label;
    btn.addEventListener('click', handler);
    return btn;
  }

  function categoryNameById(id) {
    return catalog.categories.find(cat => cat.id === id)?.name || id;
  }

  function updatePhotoPreview(input, previewEl) {
    const resolved = store.resolvePhotoUrl(input.value, 400);
    if (resolved) {
      previewEl.src = resolved;
      previewEl.style.visibility = 'visible';
    } else {
      previewEl.removeAttribute('src');
      previewEl.style.visibility = 'hidden';
    }
  }

  function optimizeImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Dosya okunamadı.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Geçerli bir görsel seçilmedi.'));
        img.onload = () => {
          const maxWidth = 1400;
          const scale = img.width > maxWidth ? maxWidth / img.width : 1;
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
          const base64 = dataUrl.split(',')[1];
          resolve({ dataUrl, base64 });
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  function bindImageUpload(fileInput, photoInput, previewEl, prefixFn) {
    photoInput.addEventListener('input', () => updatePhotoPreview(photoInput, previewEl));
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const { dataUrl, base64 } = await optimizeImageFile(file);
        const nameHint = store.slugify(prefixFn() || file.name.replace(/\.[^.]+$/, '')) || 'gorsel';
        const repoPath = 'assets/' + nameHint + '-' + Date.now().toString(36) + '.jpg';
        pendingAssets.set(dataUrl, { path: repoPath, base64 });
        photoInput.value = dataUrl;
        updatePhotoPreview(photoInput, previewEl);
        setStatus('Görsel hazırlandı. Canlıya yayınladığınızda GitHub deposuna (' + repoPath + ') yüklenecek.');
      } catch (err) {
        setStatus(err.message || 'Görsel işlenemedi.', true);
      } finally {
        fileInput.value = '';
      }
    });
  }

  // ---------- Quick category creator inside product form ----------
  const quickAddWrap = document.createElement('div');
  quickAddWrap.hidden = true;
  quickAddWrap.style.cssText = 'display:flex;gap:.45rem;align-items:center;margin-top:.25rem';
  const quickCatInput = document.createElement('input');
  quickCatInput.type = 'text';
  quickCatInput.placeholder = 'Yeni kategori adı';
  const quickCatSave = makeActionButton('Ekle', () => {
    const name = quickCatInput.value.trim();
    if (!name) return;
    const id = uniqueSlug(name, catalog.categories.map(c => c.id));
    catalog.categories.push({
      id,
      name,
      showcaseTitle: name,
      ctaLabel: name + ' buketleri',
      photo: '',
      video: '',
      showInShowcase: false,
    });
    const selected = getCheckedCategoryIds();
    selected.push(id);
    quickCatInput.value = '';
    quickAddWrap.hidden = true;
    commitLocalChange('"' + name + '" kategorisi eklendi.');
    setCheckedCategoryIds(selected);
  });
  quickAddWrap.append(quickCatInput, quickCatSave);
  document.querySelector('.admin-category-picker').append(quickAddWrap);
  document.querySelector('#quick-add-category-btn').addEventListener('click', () => {
    quickAddWrap.hidden = !quickAddWrap.hidden;
    if (!quickAddWrap.hidden) quickCatInput.focus();
  });

  // ---------- Products CRUD ----------
  const productSearch = document.querySelector('#admin-product-search');
  const productFilter = document.querySelector('#admin-product-filter');
  const productPhotoPreview = document.querySelector('#product-photo-preview');
  const wrapChipsEl = document.querySelector('#product-wrap-chips');
  const ribbonChipsEl = document.querySelector('#product-ribbon-chips');
  const custFieldsEl = document.querySelector('#product-cust-fields');
  const reqPlaceholderWrap = document.querySelector('#product-request-placeholder-wrap');
  let productIdEditedManually = false;

  function getCheckedValues(container) {
    return Array.from(container.querySelectorAll('input:checked')).map(el => el.value);
  }

  function setCheckedValues(container, values) {
    const set = new Set(values);
    for (const input of container.querySelectorAll('input')) {
      input.checked = set.has(input.value);
    }
  }

  function getCheckedCategoryIds() {
    return getCheckedValues(document.querySelector('#product-category-chips'));
  }

  function setCheckedCategoryIds(ids) {
    setCheckedValues(document.querySelector('#product-category-chips'), ids);
  }

  function syncCustVisibility() {
    custFieldsEl.hidden = !productForm.elements.custEnabled.checked;
    wrapChipsEl.hidden = !productForm.elements.allowWrap.checked;
    ribbonChipsEl.hidden = !productForm.elements.allowRibbon.checked;
    reqPlaceholderWrap.hidden = !productForm.elements.allowRequest.checked;
  }

  function renderOptionChips(optionsKey, container, defaultAll = true) {
    const hasExisting = container.children.length > 0;
    const current = hasExisting
      ? getCheckedValues(container)
      : defaultAll
        ? catalog.options[optionsKey].map(opt => opt.value)
        : [];
    container.replaceChildren();
    for (const opt of catalog.options[optionsKey]) {
      const label = document.createElement('label');
      label.className = 'admin-chip';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = opt.value;
      input.checked = current.includes(opt.value);
      const dot = document.createElement('span');
      dot.className = 'color-dot';
      dot.style.setProperty('--swatch', opt.color);
      dot.setAttribute('aria-hidden', 'true');
      label.append(input, dot, document.createTextNode(opt.name));
      container.append(label);
    }
  }

  function setupQuickColorAdder(optionsKey, chipsEl, toggleBtn, boxEl, nameInput, colorInput, saveBtn, label) {
    toggleBtn.addEventListener('click', () => {
      boxEl.hidden = !boxEl.hidden;
      if (!boxEl.hidden) nameInput.focus();
    });
    saveBtn.addEventListener('click', () => {
      const name = nameInput.value.trim();
      if (!name) return;
      const value = name.toLocaleLowerCase('tr') === 'standart' ? '' : name;
      const existing = catalog.options[optionsKey].find(opt => opt.value === value);
      if (existing) {
        setStatus('"' + name + '" zaten mevcut.', true);
        return;
      }
      catalog.options[optionsKey].push({ name, value, color: colorInput.value });
      const selected = getCheckedValues(chipsEl);
      selected.push(value);
      nameInput.value = '';
      boxEl.hidden = true;
      commitLocalChange('"' + name + '" ' + label + ' eklendi.');
      setCheckedValues(chipsEl, selected);
    });
  }

  setupQuickColorAdder(
    'wraps',
    wrapChipsEl,
    document.querySelector('#quick-add-wrap-btn'),
    document.querySelector('#quick-wrap-box'),
    document.querySelector('#quick-wrap-name'),
    document.querySelector('#quick-wrap-color'),
    document.querySelector('#quick-wrap-save'),
    'ambalaj rengi'
  );
  setupQuickColorAdder(
    'ribbons',
    ribbonChipsEl,
    document.querySelector('#quick-add-ribbon-btn'),
    document.querySelector('#quick-ribbon-box'),
    document.querySelector('#quick-ribbon-name'),
    document.querySelector('#quick-ribbon-color'),
    document.querySelector('#quick-ribbon-save'),
    'kurdele rengi'
  );

  for (const toggleName of ['custEnabled', 'allowWrap', 'allowRibbon', 'allowRequest']) {
    productForm.elements[toggleName].addEventListener('change', syncCustVisibility);
  }

  function renderProductCategoryPicker() {
    const current = getCheckedCategoryIds();
    const chips = document.querySelector('#product-category-chips');
    chips.replaceChildren();
    if (!catalog.categories.length) {
      const note = document.createElement('span');
      note.className = 'admin-muted';
      note.style.margin = '0';
      note.textContent = 'Henüz kategori yok. Yukarıdaki "+ Yeni kategori" ile ekleyebilirsin.';
      chips.append(note);
    } else {
      for (const cat of catalog.categories) {
        const label = document.createElement('label');
        label.className = 'admin-chip';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = cat.id;
        input.checked = current.includes(cat.id);
        label.append(input, document.createTextNode(cat.name));
        chips.append(label);
      }
    }

    const prevFilter = productFilter.value;
    productFilter.replaceChildren();
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = 'Tüm kategoriler';
    productFilter.append(allOpt);
    for (const cat of catalog.categories) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.name;
      productFilter.append(opt);
    }
    productFilter.value = catalog.categories.some(c => c.id === prevFilter) ? prevFilter : '';
  }

  function resetProductForm() {
    productForm.reset();
    productForm.elements.editIndex.value = '-1';
    productForm.elements.active.checked = true;
    productForm.elements.custEnabled.checked = true;
    productForm.elements.allowWrap.checked = true;
    productForm.elements.allowRibbon.checked = true;
    productForm.elements.allowRequest.checked = true;
    productIdEditedManually = false;
    document.querySelector('#product-form-title').textContent = 'Yeni ürün ekle';
    document.querySelector('#product-submit-btn').textContent = 'Ürünü kaydet';
    setCheckedCategoryIds([]);
    setCheckedValues(wrapChipsEl, catalog.options.wraps.map(opt => opt.value));
    setCheckedValues(ribbonChipsEl, catalog.options.ribbons.map(opt => opt.value));
    syncCustVisibility();
    updatePhotoPreview(productForm.elements.photo, productPhotoPreview);
    renderProductsList();
  }

  function editProduct(index) {
    const product = catalog.products[index];
    if (!product) return;
    const cust = product.customization || {};
    productForm.elements.editIndex.value = String(index);
    productForm.elements.name.value = product.name;
    productForm.elements.id.value = product.id;
    productForm.elements.price.value = String(product.price);
    productForm.elements.photo.value = product.photo;
    productForm.elements.description.value = product.description;
    productForm.elements.active.checked = product.active !== false;
    productForm.elements.custEnabled.checked = cust.enabled !== false;
    productForm.elements.allowWrap.checked = cust.allowWrap !== false;
    productForm.elements.allowRibbon.checked = cust.allowRibbon !== false;
    productForm.elements.allowRequest.checked = cust.allowRequest !== false;
    productForm.elements.requestPlaceholder.value = cust.requestPlaceholder || '';
    productForm.elements.custNote.value = cust.note || '';
    productIdEditedManually = true;
    document.querySelector('#product-form-title').textContent = 'Ürünü düzenle: ' + product.name;
    document.querySelector('#product-submit-btn').textContent = 'Değişiklikleri kaydet';
    setCheckedCategoryIds(product.categories);
    setCheckedValues(wrapChipsEl, Array.isArray(cust.wraps) ? cust.wraps : catalog.options.wraps.map(o => o.value));
    setCheckedValues(ribbonChipsEl, Array.isArray(cust.ribbons) ? cust.ribbons : catalog.options.ribbons.map(o => o.value));
    syncCustVisibility();
    updatePhotoPreview(productForm.elements.photo, productPhotoPreview);
    renderProductsList();
    productForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderProductsList() {
    const container = document.querySelector('#admin-products-list');
    container.replaceChildren();
    const query = productSearch.value.trim().toLocaleLowerCase('tr');
    const catFilter = productFilter.value;
    const editingIndex = Number(productForm.elements.editIndex.value);

    const rows = catalog.products
      .map((product, index) => ({ product, index }))
      .filter(({ product }) =>
        (!catFilter || product.categories.includes(catFilter)) &&
        (product.name + ' ' + product.description + ' ' + product.id).toLocaleLowerCase('tr').includes(query)
      );

    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'admin-empty';
      empty.textContent = 'Eşleşen ürün bulunamadı.';
      container.append(empty);
      return;
    }

    for (const { product, index } of rows) {
      const card = document.createElement('div');
      card.className = 'admin-item' + (index === editingIndex ? ' is-editing' : '');
      const img = document.createElement('img');
      img.className = 'admin-thumb';
      img.src = store.resolvePhotoUrl(product.photo, 300) || (catalog.site.logo || 'logo.jpeg');
      img.alt = product.name;

      const body = document.createElement('div');
      body.className = 'admin-item-body';

      const head = document.createElement('div');
      head.className = 'admin-item-head';
      const title = document.createElement('h3');
      title.className = 'admin-item-title';
      title.textContent = product.name;
      const price = document.createElement('span');
      price.className = 'admin-item-price';
      price.textContent = money.format(product.price);
      head.append(title, price);

      const meta = document.createElement('div');
      meta.className = 'admin-item-meta';
      const statusPill = document.createElement('span');
      statusPill.className = 'admin-pill' + (product.active === false ? ' is-off' : '');
      statusPill.textContent = product.active === false ? 'Gizli' : 'Yayında';
      meta.append(statusPill);

      for (const catId of product.categories) {
        const pill = document.createElement('span');
        pill.className = 'admin-pill';
        pill.textContent = categoryNameById(catId);
        meta.append(pill);
      }

      const cust = product.customization || {};
      const custPill = document.createElement('span');
      custPill.className = 'admin-pill' + (cust.enabled === false ? ' is-off' : '');
      if (cust.enabled === false) {
        custPill.textContent = 'Özelleştirme kapalı';
      } else {
        const parts = [];
        if (cust.allowWrap !== false && cust.wraps?.length) parts.push(cust.wraps.length + ' ambalaj');
        if (cust.allowRibbon !== false && cust.ribbons?.length) parts.push(cust.ribbons.length + ' kurdele');
        if (cust.allowRequest !== false) parts.push('özel istek');
        custPill.textContent = parts.length ? parts.join(' · ') : 'Seçenek yok';
      }
      meta.append(custPill);

      const actions = document.createElement('div');
      actions.className = 'admin-item-actions';
      actions.append(
        makeActionButton('Düzenle', () => editProduct(index)),
        makeActionButton('↑', () => moveItem(catalog.products, index, -1, nextIdx => {
          if (editingIndex === index) productForm.elements.editIndex.value = String(nextIdx);
        })),
        makeActionButton('↓', () => moveItem(catalog.products, index, 1, nextIdx => {
          if (editingIndex === index) productForm.elements.editIndex.value = String(nextIdx);
        })),
        makeActionButton('Sil', () => {
          if (!confirm('"' + product.name + '" ürününü silmek istiyor musun?')) return;
          catalog.products.splice(index, 1);
          if (editingIndex === index) resetProductForm();
          else if (editingIndex > index) productForm.elements.editIndex.value = String(editingIndex - 1);
          commitLocalChange('"' + product.name + '" silindi.');
        }, 'admin-mini-btn is-danger')
      );

      body.append(head, meta, actions);
      card.append(img, body);
      container.append(card);
    }
  }

  productForm.elements.name.addEventListener('input', () => {
    if (!productIdEditedManually && Number(productForm.elements.editIndex.value) === -1) {
      productForm.elements.id.value = store.slugify(productForm.elements.name.value);
    }
  });
  productForm.elements.id.addEventListener('input', () => {
    productIdEditedManually = true;
  });
  productSearch.addEventListener('input', renderProductsList);
  productFilter.addEventListener('change', renderProductsList);
  document.querySelector('#product-reset-btn').addEventListener('click', resetProductForm);
  bindImageUpload(
    document.querySelector('#product-photo-file'),
    productForm.elements.photo,
    productPhotoPreview,
    () => productForm.elements.id.value || productForm.elements.name.value
  );

  productForm.addEventListener('submit', event => {
    event.preventDefault();
    const editIndex = Number(productForm.elements.editIndex.value);
    const name = productForm.elements.name.value.trim();
    const currentId = editIndex >= 0 ? catalog.products[editIndex]?.id || '' : '';
    const existingIds = catalog.products.map(p => p.id);
    const id = uniqueSlug(productForm.elements.id.value || name, existingIds, currentId);

    const record = {
      id,
      name,
      price: Math.max(0, Number(productForm.elements.price.value) || 0),
      photo: productForm.elements.photo.value.trim(),
      categories: getCheckedCategoryIds(),
      description: productForm.elements.description.value.trim(),
      active: productForm.elements.active.checked,
      customization: {
        enabled: productForm.elements.custEnabled.checked,
        allowWrap: productForm.elements.allowWrap.checked,
        wraps: getCheckedValues(wrapChipsEl),
        allowRibbon: productForm.elements.allowRibbon.checked,
        ribbons: getCheckedValues(ribbonChipsEl),
        allowRequest: productForm.elements.allowRequest.checked,
        requestPlaceholder: productForm.elements.requestPlaceholder.value.trim(),
        note: productForm.elements.custNote.value.trim(),
      },
    };

    if (editIndex >= 0 && catalog.products[editIndex]) {
      catalog.products[editIndex] = record;
      commitLocalChange('"' + name + '" güncellendi.');
    } else {
      catalog.products.push(record);
      commitLocalChange('"' + name + '" kataloğa eklendi.');
    }
    resetProductForm();
  });

  // ---------- Categories CRUD ----------
  const categoryPhotoPreview = document.querySelector('#category-photo-preview');
  let categoryIdEditedManually = false;

  function resetCategoryForm() {
    categoryForm.reset();
    categoryForm.elements.editIndex.value = '-1';
    categoryForm.elements.showInShowcase.checked = true;
    categoryIdEditedManually = false;
    document.querySelector('#category-form-title').textContent = 'Yeni kategori ekle';
    document.querySelector('#category-submit-btn').textContent = 'Kategoriyi kaydet';
    updatePhotoPreview(categoryForm.elements.photo, categoryPhotoPreview);
    renderCategoriesList();
  }

  function editCategory(index) {
    const cat = catalog.categories[index];
    if (!cat) return;
    categoryForm.elements.editIndex.value = String(index);
    categoryForm.elements.name.value = cat.name;
    categoryForm.elements.id.value = cat.id;
    categoryForm.elements.showcaseTitle.value = cat.showcaseTitle;
    categoryForm.elements.ctaLabel.value = cat.ctaLabel;
    categoryForm.elements.photo.value = cat.photo;
    categoryForm.elements.video.value = cat.video;
    categoryForm.elements.showInShowcase.checked = cat.showInShowcase !== false;
    categoryIdEditedManually = true;
    document.querySelector('#category-form-title').textContent = 'Kategoriyi düzenle: ' + cat.name;
    document.querySelector('#category-submit-btn').textContent = 'Değişiklikleri kaydet';
    updatePhotoPreview(categoryForm.elements.photo, categoryPhotoPreview);
    renderCategoriesList();
  }

  function renderCategoriesList() {
    const container = document.querySelector('#admin-categories-list');
    container.replaceChildren();
    const editingIndex = Number(categoryForm.elements.editIndex.value);

    if (!catalog.categories.length) {
      const empty = document.createElement('div');
      empty.className = 'admin-empty';
      empty.textContent = 'Henüz kategori yok.';
      container.append(empty);
      return;
    }

    for (const [index, cat] of catalog.categories.entries()) {
      const card = document.createElement('div');
      card.className = 'admin-item' + (index === editingIndex ? ' is-editing' : '');
      const img = document.createElement('img');
      img.className = 'admin-thumb';
      img.src = store.resolvePhotoUrl(cat.photo, 300) || (catalog.site.logo || 'logo.jpeg');
      img.alt = cat.name;

      const body = document.createElement('div');
      body.className = 'admin-item-body';
      const head = document.createElement('div');
      head.className = 'admin-item-head';
      const title = document.createElement('h3');
      title.className = 'admin-item-title';
      title.textContent = cat.name;
      const slugSpan = document.createElement('span');
      slugSpan.className = 'admin-pill';
      slugSpan.textContent = '#' + cat.id;
      head.append(title, slugSpan);

      const usedCount = catalog.products.filter(p => p.categories.includes(cat.id)).length;
      const meta = document.createElement('div');
      meta.className = 'admin-item-meta';
      const countPill = document.createElement('span');
      countPill.className = 'admin-pill';
      countPill.textContent = usedCount + ' ürün';
      const showPill = document.createElement('span');
      showPill.className = 'admin-pill' + (cat.showInShowcase === false ? ' is-off' : '');
      showPill.textContent = cat.showInShowcase === false ? 'Sadece filtrede' : 'Ana sayfa vitrininde';
      meta.append(countPill, showPill);

      const actions = document.createElement('div');
      actions.className = 'admin-item-actions';
      actions.append(
        makeActionButton('Düzenle', () => editCategory(index)),
        makeActionButton('↑', () => moveItem(catalog.categories, index, -1, nextIdx => {
          if (editingIndex === index) categoryForm.elements.editIndex.value = String(nextIdx);
        })),
        makeActionButton('↓', () => moveItem(catalog.categories, index, 1, nextIdx => {
          if (editingIndex === index) categoryForm.elements.editIndex.value = String(nextIdx);
        })),
        makeActionButton('Sil', () => {
          const msg = usedCount
            ? '"' + cat.name + '" kategorisi ' + usedCount + ' üründe kullanılıyor. Silinirse bu ürünlerden de kaldırılacak. Onaylıyor musun?'
            : '"' + cat.name + '" kategorisini silmek istiyor musun?';
          if (!confirm(msg)) return;
          catalog.categories.splice(index, 1);
          for (const prod of catalog.products) {
            prod.categories = prod.categories.filter(id => id !== cat.id);
          }
          if (editingIndex === index) resetCategoryForm();
          else if (editingIndex > index) categoryForm.elements.editIndex.value = String(editingIndex - 1);
          commitLocalChange('"' + cat.name + '" kategorisi silindi.');
        }, 'admin-mini-btn is-danger')
      );

      body.append(head, meta, actions);
      card.append(img, body);
      container.append(card);
    }
  }

  categoryForm.elements.name.addEventListener('input', () => {
    if (!categoryIdEditedManually && Number(categoryForm.elements.editIndex.value) === -1) {
      categoryForm.elements.id.value = store.slugify(categoryForm.elements.name.value);
    }
  });
  categoryForm.elements.id.addEventListener('input', () => {
    categoryIdEditedManually = true;
  });
  document.querySelector('#category-reset-btn').addEventListener('click', resetCategoryForm);
  bindImageUpload(
    document.querySelector('#category-photo-file'),
    categoryForm.elements.photo,
    categoryPhotoPreview,
    () => categoryForm.elements.id.value || categoryForm.elements.name.value
  );

  categoryForm.addEventListener('submit', event => {
    event.preventDefault();
    const editIndex = Number(categoryForm.elements.editIndex.value);
    const name = categoryForm.elements.name.value.trim();
    const oldId = editIndex >= 0 ? catalog.categories[editIndex]?.id || '' : '';
    const existingIds = catalog.categories.map(c => c.id);
    const id = uniqueSlug(categoryForm.elements.id.value || name, existingIds, oldId);

    const record = {
      id,
      name,
      showcaseTitle: categoryForm.elements.showcaseTitle.value.trim() || name,
      ctaLabel: categoryForm.elements.ctaLabel.value.trim() || (name + ' buketleri'),
      photo: categoryForm.elements.photo.value.trim(),
      video: categoryForm.elements.video.value.trim(),
      showInShowcase: categoryForm.elements.showInShowcase.checked,
    };

    if (editIndex >= 0 && catalog.categories[editIndex]) {
      catalog.categories[editIndex] = record;
      if (oldId && oldId !== id) {
        for (const prod of catalog.products) {
          prod.categories = prod.categories.map(c => (c === oldId ? id : c));
        }
      }
      commitLocalChange('"' + name + '" kategorisi güncellendi.');
    } else {
      catalog.categories.push(record);
      commitLocalChange('"' + name + '" kategorisi eklendi.');
    }
    resetCategoryForm();
  });

  // ---------- Hero Slides ----------
  const slideHrefHelper = document.querySelector('#slide-href-helper');

  function renderSlideHrefHelper() {
    slideHrefHelper.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Bağlantı seç…';
    const catalogOpt = document.createElement('option');
    catalogOpt.value = '#buketler';
    catalogOpt.textContent = 'Katalog bölümü (#buketler)';
    slideHrefHelper.append(placeholder, catalogOpt);
    for (const prod of catalog.products) {
      const opt = document.createElement('option');
      opt.value = '?buket=' + prod.id;
      opt.textContent = 'Ürün: ' + prod.name;
      slideHrefHelper.append(opt);
    }
  }

  slideHrefHelper.addEventListener('change', () => {
    if (slideHrefHelper.value) slideForm.elements.href.value = slideHrefHelper.value;
  });

  function resetSlideForm() {
    slideForm.reset();
    slideForm.elements.editIndex.value = '-1';
    document.querySelector('#slide-form-title').textContent = 'Yeni vitrin slaytı ekle';
    renderSlidesList();
  }

  function renderSlidesList() {
    const container = document.querySelector('#admin-slides-list');
    container.replaceChildren();
    const editingIndex = Number(slideForm.elements.editIndex.value);

    for (const [index, slide] of catalog.heroSlides.entries()) {
      const card = document.createElement('div');
      card.className = 'admin-item' + (index === editingIndex ? ' is-editing' : '');
      const img = document.createElement('img');
      img.className = 'admin-thumb';
      img.src = store.resolvePhotoUrl(slide.photo, 300) || (catalog.site.logo || 'logo.jpeg');
      img.alt = slide.tabLabel;

      const body = document.createElement('div');
      body.className = 'admin-item-body';
      const head = document.createElement('div');
      head.className = 'admin-item-head';
      const title = document.createElement('h3');
      title.className = 'admin-item-title';
      title.textContent = slide.tabLabel + ' — ' + slide.title;
      head.append(title);

      const actions = document.createElement('div');
      actions.className = 'admin-item-actions';
      actions.append(
        makeActionButton('Düzenle', () => {
          slideForm.elements.editIndex.value = String(index);
          slideForm.elements.tabLabel.value = slide.tabLabel;
          slideForm.elements.title.value = slide.title;
          slideForm.elements.description.value = slide.description;
          slideForm.elements.ctaLabel.value = slide.ctaLabel;
          slideForm.elements.href.value = slide.href;
          slideForm.elements.photo.value = slide.photo;
          document.querySelector('#slide-form-title').textContent = 'Slaytı düzenle: ' + slide.tabLabel;
          renderSlidesList();
        }),
        makeActionButton('↑', () => moveItem(catalog.heroSlides, index, -1)),
        makeActionButton('↓', () => moveItem(catalog.heroSlides, index, 1)),
        makeActionButton('Sil', () => {
          if (catalog.heroSlides.length <= 1) {
            setStatus('En az bir açılış vitrini slaytı kalmalıdır.', true);
            return;
          }
          catalog.heroSlides.splice(index, 1);
          resetSlideForm();
          commitLocalChange('Vitrin slaytı silindi.');
        }, 'admin-mini-btn is-danger')
      );

      body.append(head, actions);
      card.append(img, body);
      container.append(card);
    }
  }

  document.querySelector('#slide-reset-btn').addEventListener('click', resetSlideForm);
  slideForm.addEventListener('submit', event => {
    event.preventDefault();
    const editIndex = Number(slideForm.elements.editIndex.value);
    const record = {
      tabLabel: slideForm.elements.tabLabel.value.trim(),
      title: slideForm.elements.title.value.trim(),
      description: slideForm.elements.description.value.trim(),
      ctaLabel: slideForm.elements.ctaLabel.value.trim(),
      href: store.sanitizeHref(slideForm.elements.href.value, '#buketler'),
      photo: slideForm.elements.photo.value.trim(),
    };
    if (editIndex >= 0 && catalog.heroSlides[editIndex]) {
      catalog.heroSlides[editIndex] = record;
      commitLocalChange('Vitrin slaytı güncellendi.');
    } else {
      catalog.heroSlides.push(record);
      commitLocalChange('Yeni vitrin slaytı eklendi.');
    }
    resetSlideForm();
  });

  // ---------- Wrap & Ribbon Option Lists ----------
  function setupOptionCrud(key, listEl, formEl, resetBtnEl, label) {
    function reset() {
      formEl.reset();
      formEl.elements.editIndex.value = '-1';
      formEl.elements.color.value = key === 'wraps' ? '#f0e2ca' : '#db89ae';
      render();
    }

    function render() {
      listEl.replaceChildren();
      const list = catalog.options[key];
      const editingIndex = Number(formEl.elements.editIndex.value);
      for (const [index, opt] of list.entries()) {
        const card = document.createElement('div');
        card.className = 'admin-item is-no-thumb' + (index === editingIndex ? ' is-editing' : '');
        const body = document.createElement('div');
        body.className = 'admin-item-body';
        const row = document.createElement('div');
        row.className = 'admin-item-head';
        const left = document.createElement('div');
        left.style.cssText = 'display:flex;align-items:center;gap:.55rem';
        const dot = document.createElement('span');
        dot.className = 'color-dot';
        dot.style.setProperty('--swatch', opt.color);
        const title = document.createElement('strong');
        title.textContent = opt.name;
        const val = document.createElement('span');
        val.className = 'admin-pill';
        val.textContent = opt.value === '' ? 'Varsayılan' : opt.value;
        left.append(dot, title, val);

        const actions = document.createElement('div');
        actions.className = 'admin-item-actions';
        actions.append(
          makeActionButton('Düzenle', () => {
            formEl.elements.editIndex.value = String(index);
            formEl.elements.name.value = opt.name;
            formEl.elements.value.value = opt.value;
            formEl.elements.color.value = opt.color;
            render();
          }),
          makeActionButton('Sil', () => {
            if (list.length <= 1) {
              setStatus('En az bir ' + label + ' seçeneği kalmalıdır.', true);
              return;
            }
            list.splice(index, 1);
            reset();
            commitLocalChange(label + ' seçeneği silindi.');
          }, 'admin-mini-btn is-danger')
        );
        row.append(left, actions);
        body.append(row);
        card.append(body);
        listEl.append(card);
      }
    }

    resetBtnEl.addEventListener('click', reset);
    formEl.addEventListener('submit', event => {
      event.preventDefault();
      const editIndex = Number(formEl.elements.editIndex.value);
      const record = {
        name: formEl.elements.name.value.trim(),
        value: formEl.elements.value.value.trim(),
        color: formEl.elements.color.value,
      };
      const list = catalog.options[key];
      if (editIndex >= 0 && list[editIndex]) {
        list[editIndex] = record;
        commitLocalChange(label + ' seçeneği güncellendi.');
      } else {
        list.push(record);
        commitLocalChange(label + ' seçeneği eklendi.');
      }
      reset();
    });

    return render;
  }

  const renderWrapsList = setupOptionCrud(
    'wraps',
    document.querySelector('#admin-wraps-list'),
    wrapForm,
    document.querySelector('#wrap-reset-btn'),
    'Ambalaj rengi'
  );
  const renderRibbonsList = setupOptionCrud(
    'ribbons',
    document.querySelector('#admin-ribbons-list'),
    ribbonForm,
    document.querySelector('#ribbon-reset-btn'),
    'Kurdele rengi'
  );

  // ---------- Site Settings ----------
  function fillSiteForm() {
    const s = catalog.site;
    siteForm.elements.brandName.value = s.brandName;
    siteForm.elements.whatsapp.value = s.whatsapp;
    siteForm.elements.logo.value = s.logo;
    siteForm.elements.footerText.value = s.footerText;
    siteForm.elements.collectionTitle.value = s.collectionTitle;
    siteForm.elements.collectionSubtitle.value = s.collectionSubtitle;
    siteForm.elements.orderGuideTitle.value = s.orderGuideTitle;
    siteForm.elements.orderGuideCta.value = s.orderGuideCta;
    siteForm.elements.customizationNote.value = s.customizationNote;
    siteForm.elements.checkoutNote.value = s.checkoutNote;

    const steps = s.orderGuideSteps || [];
    siteForm.elements.step1Title.value = steps[0]?.title || '';
    siteForm.elements.step1Desc.value = steps[0]?.description || '';
    siteForm.elements.step2Title.value = steps[1]?.title || '';
    siteForm.elements.step2Desc.value = steps[1]?.description || '';
    siteForm.elements.step3Title.value = steps[2]?.title || '';
    siteForm.elements.step3Desc.value = steps[2]?.description || '';
  }

  siteForm.addEventListener('submit', event => {
    event.preventDefault();
    catalog.site = {
      brandName: siteForm.elements.brandName.value.trim(),
      whatsapp: siteForm.elements.whatsapp.value.replace(/\D/g, ''),
      logo: siteForm.elements.logo.value.trim(),
      footerText: siteForm.elements.footerText.value.trim(),
      collectionTitle: siteForm.elements.collectionTitle.value.trim(),
      collectionSubtitle: siteForm.elements.collectionSubtitle.value.trim(),
      orderGuideTitle: siteForm.elements.orderGuideTitle.value.trim(),
      orderGuideCta: siteForm.elements.orderGuideCta.value.trim(),
      orderGuideSteps: [
        { title: siteForm.elements.step1Title.value.trim(), description: siteForm.elements.step1Desc.value.trim() },
        { title: siteForm.elements.step2Title.value.trim(), description: siteForm.elements.step2Desc.value.trim() },
        { title: siteForm.elements.step3Title.value.trim(), description: siteForm.elements.step3Desc.value.trim() },
      ],
      customizationNote: siteForm.elements.customizationNote.value.trim(),
      checkoutNote: siteForm.elements.checkoutNote.value.trim(),
    };
    commitLocalChange('Site ayarları kaydedildi.');
  });

  // ---------- GitHub Sync & Backup ----------
  function loadGithubConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(store.STORAGE_KEYS.github) || '{}');
      githubForm.elements.owner.value = saved.owner || 'buralke';
      githubForm.elements.repo.value = saved.repo || 'sidelya-cicek';
      githubForm.elements.branch.value = saved.branch || 'main';
      githubForm.elements.path.value = saved.path || 'catalog.json';
      if (saved.token) {
        githubForm.elements.token.value = saved.token;
        githubForm.elements.rememberToken.checked = true;
      } else {
        const sessionToken = sessionStorage.getItem(store.STORAGE_KEYS.sessionToken);
        if (sessionToken) githubForm.elements.token.value = sessionToken;
      }
    } catch {
      // Defaults remain in inputs.
    }
  }

  function saveGithubConfig() {
    const cfg = {
      owner: githubForm.elements.owner.value.trim() || 'buralke',
      repo: githubForm.elements.repo.value.trim() || 'sidelya-cicek',
      branch: githubForm.elements.branch.value.trim() || 'main',
      path: githubForm.elements.path.value.trim() || 'catalog.json',
    };
    const token = githubForm.elements.token.value.trim();
    const remember = githubForm.elements.rememberToken.checked;
    try {
      if (remember && token) {
        localStorage.setItem(store.STORAGE_KEYS.github, JSON.stringify({ ...cfg, token }));
        sessionStorage.removeItem(store.STORAGE_KEYS.sessionToken);
      } else {
        localStorage.setItem(store.STORAGE_KEYS.github, JSON.stringify(cfg));
        if (token) sessionStorage.setItem(store.STORAGE_KEYS.sessionToken, token);
        else sessionStorage.removeItem(store.STORAGE_KEYS.sessionToken);
      }
    } catch {
      // Ignore storage errors.
    }
    return { ...cfg, token };
  }

  function encodeBase64Utf8(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function decodeBase64Utf8(b64) {
    const binary = atob(String(b64 || '').replace(/\s+/g, ''));
    const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function githubRequest(cfg, endpoint, options = {}) {
    const headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.headers || {}),
    };
    if (cfg.token) headers.Authorization = 'Bearer ' + cfg.token;
    const response = await fetch('https://api.github.com' + endpoint, { ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || 'GitHub API hatası (' + response.status + ')');
    }
    return data;
  }

  async function getFileSha(cfg, filePath) {
    try {
      const encoded = filePath.split('/').map(encodeURIComponent).join('/');
      const res = await githubRequest(
        cfg,
        '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) +
          '/contents/' + encoded + '?ref=' + encodeURIComponent(cfg.branch)
      );
      return res.sha || null;
    } catch (err) {
      if (String(err.message).includes('Not Found')) return null;
      throw err;
    }
  }

  async function putRepoFile(cfg, filePath, base64Content, message) {
    const sha = await getFileSha(cfg, filePath);
    const encoded = filePath.split('/').map(encodeURIComponent).join('/');
    const body = {
      message,
      content: base64Content,
      branch: cfg.branch,
      ...(sha ? { sha } : {}),
    };
    return githubRequest(
      cfg,
      '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) + '/contents/' + encoded,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }
    );
  }

  async function uploadPendingAssets(cfg) {
    const replacements = new Map();
    const targets = [
      ...catalog.products,
      ...catalog.categories,
      ...catalog.heroSlides,
    ];
    for (const item of targets) {
      const photo = item.photo;
      if (photo && photo.startsWith('data:') && pendingAssets.has(photo)) {
        if (!replacements.has(photo)) {
          const asset = pendingAssets.get(photo);
          await putRepoFile(cfg, asset.path, asset.base64, 'Add image asset ' + asset.path);
          replacements.set(photo, asset.path);
          pendingAssets.delete(photo);
        }
        item.photo = replacements.get(photo);
      }
    }
  }

  async function publishToGithub() {
    const cfg = saveGithubConfig();
    if (!cfg.token) {
      switchTab('publish');
      document.querySelector('#github-token-input').focus();
      setStatus('Canlıya yayınlamak için GitHub Personal Access Token (PAT) girin.', true);
      return;
    }
    const publishBtn = document.querySelector('#github-publish-btn');
    const topBtn = document.querySelector('#top-publish-btn');
    publishBtn.disabled = true;
    topBtn.disabled = true;
    setStatus('GitHub deposuna yayınlanıyor…');
    try {
      await uploadPendingAssets(cfg);
      catalog = store.normalizeCatalog(catalog);
      const formatted = JSON.stringify(catalog, null, 2) + '\n';
      await putRepoFile(cfg, cfg.path, encodeBase64Utf8(formatted), 'Update catalog via admin panel');
      liveCatalogSnapshot = JSON.stringify(catalog);
      store.saveDraft(catalog);
      updateSyncBadge();
      renderAll();
      setStatus('Başarıyla yayınlandı! GitHub Pages yaklaşık 30-60 saniye içinde güncellenecektir.');
    } catch (err) {
      setStatus('Yayınlama başarısız: ' + err.message, true);
    } finally {
      publishBtn.disabled = false;
      topBtn.disabled = false;
    }
  }

  document.querySelector('#toggle-token-btn').addEventListener('click', () => {
    const input = document.querySelector('#github-token-input');
    const btn = document.querySelector('#toggle-token-btn');
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    btn.textContent = hidden ? 'Gizle' : 'Göster';
  });

  document.querySelector('#github-test-btn').addEventListener('click', async () => {
    const cfg = saveGithubConfig();
    if (!cfg.token) {
      setStatus('Bağlantı testi için token girin.', true);
      return;
    }
    try {
      const repo = await githubRequest(
        cfg,
        '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo)
      );
      const canPush = repo.permissions?.push;
      setStatus(
        'Bağlantı başarılı: ' +
          repo.full_name +
          (canPush ? ' (yazma yetkisi doğrulandı).' : ' (yalnızca okuma görünüyor, Contents yazma yetkisini kontrol edin).'),
        !canPush
      );
    } catch (err) {
      setStatus('Bağlantı hatası: ' + err.message, true);
    }
  });

  document.querySelector('#github-pull-btn').addEventListener('click', async () => {
    const cfg = saveGithubConfig();
    try {
      const encoded = cfg.path.split('/').map(encodeURIComponent).join('/');
      const res = await githubRequest(
        cfg,
        '/repos/' + encodeURIComponent(cfg.owner) + '/' + encodeURIComponent(cfg.repo) +
          '/contents/' + encoded + '?ref=' + encodeURIComponent(cfg.branch)
      );
      const remoteCatalog = store.normalizeCatalog(JSON.parse(decodeBase64Utf8(res.content)));
      catalog = remoteCatalog;
      liveCatalogSnapshot = JSON.stringify(catalog);
      pendingAssets.clear();
      commitLocalChange('GitHub üzerindeki güncel catalog.json çekildi.');
      fillSiteForm();
    } catch (err) {
      setStatus('Canlıdan çekilemedi: ' + err.message, true);
    }
  });

  githubForm.addEventListener('submit', event => {
    event.preventDefault();
    publishToGithub();
  });
  document.querySelector('#top-publish-btn').addEventListener('click', publishToGithub);

  document.querySelector('#export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'catalog.json';
    link.click();
    URL.revokeObjectURL(url);
    setStatus('catalog.json indirildi.');
  });

  document.querySelector('#import-json-input').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      catalog = store.normalizeCatalog(parsed);
      fillSiteForm();
      commitLocalChange('JSON yedeği içe aktarıldı.');
    } catch {
      setStatus('Geçersiz JSON dosyası.', true);
    } finally {
      event.target.value = '';
    }
  });

  document.querySelector('#reset-draft-btn').addEventListener('click', async () => {
    if (!confirm('Tarayıcıdaki yayınlanmamış taslak değişiklikler silinecek. Emin misin?')) return;
    store.clearDraft();
    pendingAssets.clear();
    const { catalog: live } = await store.fetchLiveCatalog();
    catalog = live;
    liveCatalogSnapshot = JSON.stringify(live);
    fillSiteForm();
    updateSyncBadge();
    renderAll();
    setStatus('Taslak canlı sürüme geri döndürüldü.');
  });

  function renderSummaryStats() {
    const activeCount = catalog.products.filter(p => p.active !== false).length;
    const stats = document.querySelector('#admin-summary-stats');
    stats.replaceChildren();
    const lines = [
      'Toplam ürün: ' + catalog.products.length + ' (' + activeCount + ' yayında)',
      'Kategori sayısı: ' + catalog.categories.length,
      'Vitrin slaytı: ' + catalog.heroSlides.length,
      'Ambalaj / Kurdele rengi: ' + catalog.options.wraps.length + ' / ' + catalog.options.ribbons.length,
    ];
    for (const line of lines) {
      const div = document.createElement('div');
      div.textContent = line;
      stats.append(div);
    }
  }

  function renderAll() {
    document.querySelector('#admin-brand-name').textContent = catalog.site.brandName + ' · Yönetim';
    document.querySelector('#admin-brand-logo').src = catalog.site.logo || 'logo.jpeg';
    renderProductCategoryPicker();
    renderOptionChips('wraps', wrapChipsEl, true);
    renderOptionChips('ribbons', ribbonChipsEl, true);
    syncCustVisibility();
    renderProductsList();
    renderCategoriesList();
    renderSlideHrefHelper();
    renderSlidesList();
    renderWrapsList();
    renderRibbonsList();
    renderSummaryStats();
  }

  async function init() {
    loadGithubConfig();
    const { catalog: live } = await store.fetchLiveCatalog();
    liveCatalogSnapshot = JSON.stringify(live);
    const draft = store.readDraft();
    catalog = draft || live;
    fillSiteForm();
    updateSyncBadge();
    renderAll();
    updatePhotoPreview(productForm.elements.photo, productPhotoPreview);
    updatePhotoPreview(categoryForm.elements.photo, categoryPhotoPreview);
    if (draft && JSON.stringify(draft) !== liveCatalogSnapshot) {
      setStatus('Tarayıcıda kayıtlı taslak değişiklikleriniz yüklendi.');
    }
  }

  init();
})();
