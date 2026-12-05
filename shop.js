const products = [
  { id: 'gul', name: 'Gül Buketi', price: 1090, photo: '1518895949257-7621c3c786d7', occasions: ['sevgili', 'dogum'], description: 'Güllerin öne çıktığı klasik bir buket. Yıldönümü, kutlama veya romantik bir sürpriz için tercih edebilirsin.' },
  { id: 'papatya', name: 'Papatya Buketi', price: 790, photo: '1490750967868-88aa4486c946', occasions: ['tesekkur', 'dogum'], description: 'Papatyaların açık tonlarda mevsim çiçekleriyle buluştuğu ferah bir buket. Bir teşekkür veya içinden gelen bir sürpriz için güzel bir seçenek.' },
  { id: 'mevsim', name: 'Mevsim Buketi', price: 950, photo: '1561181286-d3fee7d55364', occasions: ['dogum', 'tesekkur'], description: 'Mevsim çiçeklerinden oluşan renkli bir buket. Kullanılan çiçekleri ve renk seçeneklerini WhatsApp üzerinden sorabilirsin.' },
];
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const basket = new Map();
const cart = document.querySelector('#cart');
const checkout = document.querySelector('#checkout');
const paymentStatus = document.querySelector('#payment-status');
const cartSummary = document.querySelector('#cart-summary');
const cartTitle = document.querySelector('#cart-title');
const startCheckout = document.querySelector('#start-checkout');
const photoUrl = (product, width = 900) => 'https://images.unsplash.com/photo-' + product.photo + '?auto=format&fit=crop&w=' + width + '&q=80';
const productId = new URLSearchParams(location.search).get('buket');
const selectedProduct = products.find(product => product.id === productId);
const collection = document.querySelector('#buketler');
const navigationLinks = document.querySelectorAll('.bottom-nav a');
const whatsapp = 'https://wa.me/905510146926';
const customization = document.querySelector('#customization');

const colorSwatches = {
  Standart: '#a18791',
  Krem: '#f0e2ca',
  'Pudra pembe': '#e4b4c6',
  Bordo: '#702840',
  Beyaz: '#fff',
  Pembe: '#db89ae',
};

function enhanceColorFields() {
  const menus = [];
  for (const field of customization.querySelectorAll('.color-field')) {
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
      dot.style.setProperty('--swatch', colorSwatches[name]);
      dot.setAttribute('aria-hidden', 'true');
      container.replaceChildren(dot, document.createTextNode(name));
    }

    function refreshSelection() {
      const name = select.selectedOptions[0].text;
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
  return {
    wrap: customization.elements.wrap.value,
    ribbon: customization.elements.ribbon.value,
    request: customization.elements.request.value.trim(),
  };
}

function setWhatsAppLink(link, message) {
  link.href = message ? whatsapp + '?text=' + encodeURIComponent(message) : whatsapp;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
}

function setOccasionVideo(section, source) {
  if (!('IntersectionObserver' in window)) return;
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
    visible = entry.isIntersecting && entry.intersectionRatio >= .5;
    updatePlayback();
  }, { threshold: .5 });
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

for (const link of document.querySelectorAll('[data-whatsapp]')) setWhatsAppLink(link);
if (productId !== null) {
  document.querySelector('.hero').hidden = true;
  collection.hidden = true;
  document.querySelector('#kesfet').hidden = true;
  document.querySelector('#order-guide').hidden = true;
  document.querySelector('#product-page').hidden = false;
  for (const link of navigationLinks) {
    link.href = './' + link.hash;
    link.removeAttribute('aria-current');
  }
  if (selectedProduct) {
    enhanceColorFields();
    document.title = selectedProduct.name + ' | ' + document.title;
    document.querySelector('#detail-title').textContent = selectedProduct.name;
    document.querySelector('#detail-description').textContent = selectedProduct.description;
    document.querySelector('#detail-price').textContent = money.format(selectedProduct.price);
    const image = document.querySelector('#detail-image');
    image.src = photoUrl(selectedProduct);
    image.alt = selectedProduct.name + ' için örnek görsel';
    const updateCustomizeLink = () => {
      const message = [selectedProduct.name + 'ni özelleştirmek istiyorum', ...optionLines(getCustomization())];
      setWhatsAppLink(document.querySelector('#customize'), message.join('\n'));
    };
    customization.addEventListener('input', updateCustomizeLink);
    customization.addEventListener('change', updateCustomizeLink);
    updateCustomizeLink();
    setWhatsAppLink(document.querySelector('#ask'), selectedProduct.name + ' hakkında bilgi almak istiyorum');
  } else {
    document.querySelector('#product-content').hidden = true;
    document.querySelector('#product-missing').hidden = false;
    document.querySelector('#product-page').setAttribute('aria-label', 'Buket bulunamadı');
    document.querySelector('#product-page').removeAttribute('aria-labelledby');
  }
}

function productCard(product) {
  const card = document.createElement('article');
  const image = document.createElement('img');
  image.src = photoUrl(product);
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
  link.href = '?buket=' + encodeURIComponent(product.id);
  link.setAttribute('aria-label', product.name + ' detaylarını incele');
  body.append(name, price, link);
  card.append(image, body);
  return card;
}

if (productId === null) {
  const search = document.querySelector('#bouquet-search');
  const sort = document.querySelector('#bouquet-sort');
  const filters = document.querySelectorAll('[data-occasion]');
  const productsGrid = document.querySelector('#products');
  const hero = document.querySelector('.hero');
  const title = document.querySelector('#hero-title');
  const description = document.querySelector('#hero-description');
  const heroShop = document.querySelector('#hero-shop');
  const slideButtons = document.querySelectorAll('[data-slide]');
  const slides = [
    { title: title.textContent, description: description.textContent, product: products[2], href: '#buketler', label: 'Buketleri keşfet' },
    { title: 'Güllerle anlat.', description: 'Romantik bir sürpriz için klasik gül buketi.', product: products[0], href: '?buket=gul', label: 'Gül Buketini incele' },
    { title: 'Bir demet papatya.', description: 'Bir teşekkür ya da küçük bir sürpriz için.', product: products[1], href: '?buket=papatya', label: 'Papatya Buketini incele' },
  ];
  let occasion = '';

  function showSlide(index) {
    const slide = slides[index];
    title.textContent = slide.title;
    description.textContent = slide.description;
    heroShop.href = slide.href;
    heroShop.querySelector('span').textContent = slide.label;
    hero.style.setProperty('--hero-photo', 'url("' + photoUrl(slide.product, 1900) + '")');
    for (const button of slideButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.slide) === index));
  }

  for (const button of slideButtons) button.onclick = () => showSlide(Number(button.dataset.slide));
  const occasionPhotos = { dogum: products[2], sevgili: products[0], tesekkur: products[1] };
  const occasionVideos = {
    dogum: '6955836/6955836-hd_1864_1048_25fps.mp4',
    sevgili: '1494279/1494279-hd_1920_1080_24fps.mp4',
    tesekkur: '4321753/4321753-uhd_2560_1440_25fps.mp4',
  };
  for (const section of document.querySelectorAll('[data-occasion-photo]')) {
    const occasionKey = section.dataset.occasionPhoto;
    const product = occasionPhotos[occasionKey];
    section.style.setProperty('--occasion-photo', 'url("' + photoUrl(product, 1900) + '")');
    setOccasionVideo(section, 'https://videos.pexels.com/video-files/' + occasionVideos[occasionKey]);
  }
  for (const link of document.querySelectorAll('[data-shop-occasion]')) {
    link.onclick = () => {
      search.value = '';
      setOccasion(link.dataset.shopOccasion);
    };
  }
  function renderCatalog() {
    const query = search.value.trim().toLocaleLowerCase('tr');
    const results = products.filter(product =>
      (!occasion || product.occasions.includes(occasion)) &&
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
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.occasion === value));
    renderCatalog();
  }
  for (const button of filters) button.onclick = () => setOccasion(button.dataset.occasion);
  search.addEventListener('input', renderCatalog);
  sort.addEventListener('click', () => {
    sort.setAttribute('aria-pressed', String(sort.getAttribute('aria-pressed') !== 'true'));
    renderCatalog();
  });
  renderCatalog();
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
    const rows = Array.isArray(saved) ? saved : Object.entries(saved || {}).map(([id, quantity]) => ({ id, quantity, options: {} }));
    for (const row of rows) {
      const product = products.find(candidate => candidate.id === row?.id);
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
    const items = Array.from(basket.values(), ({ product, quantity, options }) => ({ id: product.id, quantity, options }));
    sessionStorage.setItem('sidelya-basket', JSON.stringify(items));
  } catch {
    // Storage may be unavailable in some browsing sessions.
  }
}

if (selectedProduct) {
  customization.addEventListener('submit', event => {
    event.preventDefault();
    const options = getCustomization();
    const key = basketKey(selectedProduct, options);
    const quantity = (basket.get(key)?.quantity ?? 0) + 1;
    basket.set(key, { product: selectedProduct, options, quantity });
    saveBasket();
    renderCart();
    const status = document.querySelector('#add-status');
    status.textContent = selectedProduct.name + ' sepete eklendi. Sepette ' + document.querySelector('#cart-count').textContent + ' ürün var.';
  });
}
loadBasket();
window.addEventListener('pageshow', event => {
  if (event.persisted) loadBasket();
});
function showCartSummary() {
  cartTitle.textContent = 'Sepetim';
  cartSummary.hidden = false;
  checkout.hidden = true;
  paymentStatus.textContent = '';
  cart.scrollTop = 0;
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

function updateNavigation() {
  const section = collection.getBoundingClientRect().top < window.innerHeight * 0.55
    ? '#buketler'
    : '#anasayfa';
  for (const link of navigationLinks) {
    if (link.hash === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

if (productId === null) {
  window.addEventListener('scroll', updateNavigation, { passive: true });
  window.addEventListener('resize', updateNavigation);
  updateNavigation();
}
checkout.elements.date.min = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
checkout.addEventListener('submit', event => {
  event.preventDefault();
  paymentStatus.textContent = 'Teslimat formu tamamlandı. Canlı ödeme bağlantısı henüz kurulmadı.';
});
