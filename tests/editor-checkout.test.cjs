const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { createContext, runInContext } = require('node:vm');

function storefront() {
  const elements = new Map();
  const handlers = {};
  const requests = [];
  const orders = [];
  const notifications = [];
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value: '', style: {}, dataset: {}, addEventListener() {},
      attachShadow: () => ({}), getContext: () => ({}) });
    return elements.get(id);
  };
  const cart = element('cartForm');
  cart.id = 'cartForm';
  cart.dataset.productId = '123';
  element('productVariantId').value = '101';
  cart.elements = { namedItem: name => name === 'id' ? element('productVariantId') : null };
  cart.submit = () => orders.push({ variant: element('productVariantId').value,
    images: element('custom-images').value, pdf: element('custom-pdf').value });

  function product(productId, variants, selected, nested) {
    const form = { elements: { namedItem: name => ({ value: name === 'id' ? selected : productId }) } };
    const section = { querySelectorAll: () => [form] };
    const block = { dataset: { productId, variantIds: variants }, closest: selector =>
      selector === '.shopify-section' ? section : nested ? form : null };
    return { form, section, button(kind) {
      const attribute = `data-${kind}-editor`;
      const trigger = { hasAttribute: name => name === attribute, closest: selector => selector === 'image-uploader' ? block :
        selector.includes(`[${attribute}]`) ? trigger : null };
      return trigger;
    } };
  }
  const page = product('123', '101,102', '102', true);
  const featured = product('456', '201,202', '202', false);
  const otherSection = product('456', '201,202', '201', false);
  const document = { getElementById: element, addEventListener: (name, callback) => (handlers[name] ??= []).push(callback),
    querySelectorAll: selector => selector.includes('form[') ? [cart, page.form, otherSection.form, featured.form] : [] };
  const jquery = selector => ({ val(value) {
    const field = element(selector.slice(1));
    if (value === undefined) return field.value;
    field.value = String(value);
  } });
  jquery.ajax = options => requests.push(options);
  const context = createContext({ document, window: { location: { search: '?variant=101' } }, $: jquery,
    FormData, URLSearchParams, console, setTimeout() {} });
  for (const filename of ['editor-common.js', 'image-editor.js']) {
    runInContext(readFileSync(path.join(__dirname, '../extensions/sticker-customizer-theme-extension/assets', filename), 'utf8'), context);
  }
  handlers.DOMContentLoaded.forEach(callback => callback());
  context.showNotification = (_, type) => notifications.push(type);
  return { page, featured, requests, orders, notifications, context, open(product, kind) {
    handlers.click.forEach(callback => callback({ target: product.button(kind) }));
  } };
}

function assertTarget(request, route, product, variant) {
  assert.ok(request, `expected ${route} request`);
  const url = new URL(request.url, 'https://example.test');
  assert.equal(url.pathname, `/apps/api/${route}`);
  assert.equal(url.searchParams.get('productId'), `gid://shopify/Product/${product}`);
  assert.equal(url.searchParams.get('productVariantId'), `gid://shopify/ProductVariant/${variant}`);
}

test('both editors keep the triggering form selection from settings through upload and cart', () => {
  const shop = storefront();
  for (const [block, product, variant, kind] of [[shop.featured, '456', '202', 'image'], [shop.page, '123', '102', 'pdf'],
    [shop.featured, '456', '202', 'pdf'], [shop.page, '123', '102', 'image']]) {
    shop.open(block, kind);
    const settings = shop.requests.shift();
    assertTarget(settings, 'settings', product, variant);
    settings.success({ code: 200, setting: { designType: 1, imageNum: 1, template: 'circle' } });
    const form = new FormData();
    if (kind === 'image') form.set('totalImages', '1');
    shop.context.uploadFile(form, kind === 'pdf' ? 'pdf' : 'images');
    const upload = shop.requests.shift();
    assertTarget(upload, 'upload', product, variant);
    assert.equal(upload.data, form);
    const imgNames = kind === 'pdf' ? ['original_pdf-test.pdf'] : ['original_0-test.png', 'cropped_0-test.png'];
    upload.success({ error: null, imgNames, data: { customerMessage: '' } });
    assert.deepEqual(shop.orders.at(-1), { variant, images: kind === 'image' ? imgNames.join(',') : '', pdf: kind === 'pdf' ? imgNames[0] : '' });
  }
  assert.equal(shop.orders.length, 4);
});

test('a featured form without a selection never borrows a variant from another section', () => {
  const shop = storefront();
  shop.featured.form.elements.namedItem = name => ({ value: name === 'id' ? '' : '456' });
  shop.open(shop.featured, 'image');
  shop.context.uploadFile(new FormData(), 'images');
  assert.equal(shop.requests.length, 0);
  assert.deepEqual(shop.notifications, ['error']);
});

test('the shared drawer cannot supply the variant when no purchase form exists', () => {
  const shop = storefront();
  const document = shop.context.document;
  const drawer = document.getElementById('cartForm');
  drawer.id = drawer.elements.namedItem('id');
  drawer.id.value = '201';
  shop.featured.section.querySelectorAll = () => [];
  document.querySelectorAll = selector => selector.includes('form[') ? [drawer] : [];
  shop.open(shop.featured, 'pdf');
  assert.equal(shop.requests.length, 0);
  assert.deepEqual(shop.notifications, ['error']);
});

test('a partial success or duplicate original never submits the artwork cart', () => {
  const shop = storefront();
  shop.open(shop.featured, 'image');
  shop.requests.shift().success({ code: 200, setting: { designType: 1, imageNum: 1, template: 'circle' } });
  const form = new FormData();
  form.set('totalImages', '1');
  shop.context.uploadFile(form, 'images');
  const upload = shop.requests.shift();
  assertTarget(upload, 'upload', '456', '202');
  for (const imgNames of [['original_0-test.png'], ['original_0-test.png', 'original_0-other.png']]) {
    upload.success({ error: null, imgNames, data: {} });
    assert.equal(shop.orders.length, 0);
  }
  assert.deepEqual(shop.notifications, ['error', 'error']);
});

test('a late upload from the previous editor never submits the newly opened product', () => {
  const shop = storefront();
  shop.open(shop.page, 'pdf');
  shop.requests.shift().success({ code: 200, setting: { designType: 3 } });
  shop.context.uploadFile(new FormData(), 'pdf');
  const previous = shop.requests.shift();
  shop.open(shop.featured, 'image');
  previous.success({ error: null, imgNames: ['original_pdf-test.pdf'], data: {} });
  assert.equal(shop.orders.length, 0);
});