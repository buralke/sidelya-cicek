const products = [
  { id: 'gul', name: 'Gül Buketi', price: 1090, photo: '1518895949257-7621c3c786d7', description: 'Klasik gül buketi.' },
  { id: 'papatya', name: 'Papatya Buketi', price: 790, photo: '1490750967868-88aa4486c946', description: 'Açık tonlarda mevsim çiçekleriyle hazırlanan buket.' },
  { id: 'mevsim', name: 'Mevsim Buketi', price: 950, photo: '1561181286-d3fee7d55364', description: 'Mevsim çiçeklerinden renkli bir seçki.' },
];
const money = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' });
const basket = new Map();
const detail = document.querySelector('#detail');
const cart = document.querySelector('#cart');
const checkout = document.querySelector('#checkout');
const paymentStatus = document.querySelector('#payment-status');
const photoUrl = product => 'https://images.unsplash.com/photo-' + product.photo + '?auto=format&fit=crop&w=900&q=80';
let selectedProduct;

for (const product of products) {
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
  const button = document.createElement('button');
  button.textContent = 'İncele';
  button.setAttribute('aria-label', product.name + ' detaylarını incele');
  button.onclick = () => {
    selectedProduct = product;
    document.querySelector('#detail-title').textContent = product.name;
    document.querySelector('#detail-description').textContent = product.description;
    document.querySelector('#detail-price').textContent = money.format(product.price);
    const detailImage = document.querySelector('#detail-image');
    detailImage.src = photoUrl(product);
    detailImage.alt = image.alt;
    detail.showModal();
  };
  body.append(name, price, button);
  card.append(image, body);
  document.querySelector('#products').append(card);
}

function renderCart() {
  const items = document.querySelector('#cart-items');
  items.replaceChildren();
  let count = 0;
  let subtotal = 0;
  for (const [product, quantity] of basket) {
    count += quantity;
    subtotal += product.price * quantity;
    const row = document.createElement('div');
    row.className = 'cart-row';
    const label = document.createElement('span');
    label.textContent = product.name + ' × ' + quantity;
    const remove = document.createElement('button');
    remove.textContent = 'Bir adet çıkar';
    remove.setAttribute('aria-label', product.name + ' sepetten bir adet çıkar');
    remove.onclick = () => {
      if (quantity === 1) basket.delete(product);
      else basket.set(product, quantity - 1);
      renderCart();
    };
    row.append(label, remove);
    items.append(row);
  }
  document.querySelector('#cart-count').textContent = count;
  document.querySelector('#subtotal').textContent = count ? 'Ürün toplamı: ' + money.format(subtotal) : 'Sepetin boş.';
  checkout.hidden = count === 0;
  paymentStatus.textContent = '';
}

document.querySelector('#add').onclick = () => {
  basket.set(selectedProduct, (basket.get(selectedProduct) ?? 0) + 1);
  renderCart();
  detail.close();
  cart.showModal();
};
document.querySelector('#open-cart').onclick = () => cart.showModal();

const navigationLinks = document.querySelectorAll('.bottom-nav a');
const collection = document.querySelector('#buketler');

function updateNavigation() {
  const section = collection.getBoundingClientRect().top < window.innerHeight * 0.55
    ? '#buketler'
    : '#anasayfa';
  for (const link of navigationLinks) {
    if (link.hash === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('scroll', updateNavigation, { passive: true });
window.addEventListener('resize', updateNavigation);
updateNavigation();
checkout.elements.date.min = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
checkout.addEventListener('submit', event => {
  event.preventDefault();
  paymentStatus.textContent = 'Teslimat formu tamamlandı. Canlı ödeme bağlantısı henüz kurulmadı.';
});
