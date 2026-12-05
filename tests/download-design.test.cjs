const assert = require('node:assert/strict');
const { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { runInNewContext } = require('node:vm');
const ts = require('typescript');
const remix = require('@remix-run/node');
remix.installGlobals();

const shop = 'template-fixture.myshopify.com';
const productId = 'gid://shopify/Product/123';
const pdf = '%PDF-1.7\nSynthetic template\n%%EOF';
const root = path.join(__dirname, '..');

function loadRoute(filename, imports) {
  const source = path.join(root, 'app/routes', filename);
  const { outputText, diagnostics } = ts.transpileModule(readFileSync(source, 'utf8'), {
    fileName: filename, reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  assert.equal(diagnostics.length, 0);
  const route = {};
  runInNewContext(outputText, {
    exports: route, require: name => name === '@remix-run/node' ? remix : name.startsWith('node:') ? require(name) :
      name.endsWith('.json') ? require(path.resolve(path.dirname(source), name)) : imports[name] ?? {},
    URL, Response, FormData, Uint8Array, TextDecoder, Buffer, console,
  });
  return route;
}

function adminRoute(settings) {
  return loadRoute('app.setting.$id.tsx', {
    '../shopify.server': { authenticate: { admin: async () => ({ session: { shop } }) } },
    '../db.server': { __esModule: true, default: { settings } },
  });
}

function save(route, fields, id = 'new') {
  const form = new FormData();
  for (const [name, value] of Object.entries({ productId, designType: '4', ...fields })) {
    if (value instanceof Blob) form.set(name, value, 'sticker-template.pdf');
    else form.set(name, value);
  }
  return route.action({ request: new Request('https://example.test/app/setting/' + id, { method: 'POST', body: form }), params: { id } });
}

test('image settings accept ten images but reject eleven before persistence', async () => {
  const saved = [];
  const route = adminRoute({ findFirst: async () => null, create: async ({ data }) => saved.push(data.imageNum) });
  const fields = { designType: '2', template: 'circle' };
  assert.equal((await save(route, { ...fields, imageNum: '10' })).status, 302);
  const overflow = await save(route, { ...fields, imageNum: '11' });
  assert.equal(overflow.status, 400);
  assert.ok((await overflow.json()).errors.imageNum);
  assert.deepEqual(saved, [10]);
});

test('the editor and upload route receive a bounded count for legacy settings', async () => {
  let imageNum = 11;
  const settings = loadRoute('../utils/settings.server.ts', { '../db.server': { __esModule: true,
    default: { settings: { findFirst: async () => ({ imageNum }) } } } });
  assert.equal((await settings.getProductSettingByFront(shop, productId, null)).imageNum, 10);
  imageNum = 3;
  assert.equal((await settings.getProductSettingByFront(shop, productId, null)).imageNum, 3);
});

test('a merchant can save a download-only PDF without an editor shape', async () => {
  let saved;
  const route = adminRoute({ findFirst: async () => null, create: async ({ data }) => { saved = data; } });
  const result = await save(route, { designFile: new Blob([pdf], { type: 'application/pdf' }) });
  assert.equal(result.status, 302);
  assert.equal(saved.shop, shop);
  assert.equal(saved.designType, 4);
  assert.equal(saved.designFileName, 'sticker-template.pdf');
  assert.equal(new TextDecoder().decode(saved.designFile), pdf);
});

test('adding a download for an already configured product points to its existing setting', async () => {
  const existingId = '0123456789abcdef01234567';
  let created = false;
  const route = adminRoute({ findFirst: async ({ where }) => {
    assert.equal(where.shop, shop); assert.equal(where.productId, productId); return { id: existingId };
  }, create: async () => { created = true; } });
  const result = await save(route, { designFile: new Blob([pdf], { type: 'application/pdf' }) });
  assert.equal(result.status, 409);
  assert.equal((await result.json()).existingId, existingId);
  assert.equal(created, false);
});

test('download settings show the PDF picker instead of editor settings', () => {
  const element = (type, props) => ({ type, props });
  const controls = node => Array.isArray(node) ? node.flatMap(controls) : node?.props ? [node, ...controls(node.props.children)] : [];
  const route = loadRoute('app.setting.$id.tsx', {
    react: { useState: initial => [initial, () => {}] },
    'react/jsx-runtime': { jsx: element, jsxs: element },
    '@shopify/polaris': new Proxy({}, { get: (_, key) => key }),
    '@remix-run/react': { useActionData: () => undefined, useLoaderData: () => ({ productId, designType: 4, designFileName: 'saved.pdf' }),
      useNavigation: () => ({ state: 'idle' }), useNavigate: () => () => {}, useSubmit: () => () => {} },
  });
  const nodes = controls(route.default());
  assert.ok(nodes.some(node => node.props.choices?.some(choice => choice.value === '4' && choice.label === 'Download design')));
  assert.ok(nodes.some(node => node.type === 'input' && node.props.type === 'file' && node.props.accept.includes('application/pdf')));
  assert.ok(!nodes.some(node => node.props.title === 'Custom template' || node.props.label === 'No. of Custom Images'));
});

test('a missing, oversized or non-PDF template cannot create a setting', async () => {
  const route = adminRoute({ create: assert.fail });
  for (const fields of [{}, { designFile: new Blob(['not a PDF']) }, { designFile: new Blob([pdf, new Uint8Array(10 * 1024 * 1024)]) }]) {
    const response = await save(route, fields);
    assert.equal(response.status, 400);
    assert.ok((await response.json()).errors.designFile);
  }
});

test('retaining a PDF requires an existing download setting in the same shop; switching mode clears it', async () => {
  const id = '0123456789abcdef01234567';
  const updates = [];
  const route = adminRoute({ updateMany: async query => { updates.push(query); return { count: 1 }; } });
  assert.equal((await save(route, {}, id)).status, 302);
  assert.equal(updates[0].where.shop, shop);
  assert.equal(updates[0].where.id, id);
  assert.equal(updates[0].where.designType, 4);
  assert.equal(updates[0].where.designFileName.not, null);
  assert.ok(!('designFile' in updates[0].data));
  assert.equal((await save(route, { designType: '2', imageNum: '2', template: 'circle' }, id)).status, 302);
  assert.equal(updates[1].data.designFile, null);
  assert.equal(updates[1].data.designFileName, null);
  assert.equal((await save(route, { designFile: new Blob([pdf], { type: 'application/pdf' }) }, id)).status, 302);
  assert.equal(updates[2].where.id, id);
  assert.equal(new TextDecoder().decode(updates[2].data.designFile), pdf);
});

const proxyAuth = { authenticate: { public: { appProxy: async () => ({ session: { shop } }) } } };

function isolatedUploads(t) {
  const previous = process.cwd();
  const directory = mkdtempSync(path.join(tmpdir(), 'sticker-artwork-'));
  process.chdir(directory);
  t.after(() => { process.chdir(previous); rmSync(directory, { recursive: true, force: true }); });
  const uploads = path.join(directory, 'public', 'uploads');
  return () => existsSync(uploads) ? readdirSync(uploads).sort() : [];
}

function imageBatch(count) {
  const form = new FormData();
  const image = new Blob(['synthetic artwork'], { type: 'image/png' });
  form.set('shop', shop);
  form.set('totalImages', String(count));
  for (let index = 0; index < count; index++) {
    for (const field of ['original', 'cropped']) form.append(`${field}_${index}`, image, 'design.png');
    form.set(`metadata_${index}`, JSON.stringify({ fileName: 'design.png' }));
  }
  return form;
}

test('multipart artwork accepts ten complete pairs and rolls back incomplete or excessive batches', async t => {
  const files = isolatedUploads(t);
  const setting = { designType: 1, imageNum: 11 };
  const route = loadRoute('upload.tsx', { '../shopify.server': proxyAuth,
    '../utils/settings.server': { getProductSettingByFront: async () => setting } });
  const upload = body => route.action({ request: new Request(`https://example.test/upload?productId=${encodeURIComponent(productId)}`, { method: 'POST', body }) });
  const valid = await upload(imageBatch(10));
  assert.equal(valid.status, 200);
  const stored = (await valid.json()).imgNames.sort();
  assert.equal(stored.length, 20);
  assert.deepEqual(files(), stored);

  const missing = imageBatch(2);
  missing.delete('cropped_1');
  const duplicate = imageBatch(1);
  duplicate.append('original_0', duplicate.get('original_0'));
  const wrongType = imageBatch(1);
  wrongType.set('cropped_0', new Blob(['synthetic'], { type: 'text/plain' }), 'design.txt');
  const missingPair = imageBatch(1);
  missingPair.set('totalImages', '2');
  for (const [reason, batch] of Object.entries({ overflow: imageBatch(11), missing, duplicate, wrongType, missingPair })) {
    const rejected = await upload(batch);
    assert.equal(rejected.status, 400, reason);
    assert.equal((await rejected.json()).imgNames, null);
    assert.deepEqual(files(), stored, reason);
  }
  setting.imageNum = 1;
  assert.equal((await upload(imageBatch(2))).status, 400, 'merchant limit');
  assert.deepEqual(files(), stored);
});

test('download-only products refuse customer uploads; the other modes still accept them', async t => {
  isolatedUploads(t);
  const variantId = 'gid://shopify/ProductVariant/102';
  for (const designType of [4, 1, 2, 3]) {
    const route = loadRoute('upload.tsx', {
      '../shopify.server': proxyAuth, 'node:crypto': require('node:crypto'),
      '../utils/settings.server': { getProductSettingByFront: async (owner, product, variant) => {
        assert.equal(owner, shop); assert.equal(product, productId); assert.equal(variant, variantId); return { designType };
      } },
    });
    const form = new FormData();
    form.set('original_pdf', new Blob([pdf], { type: 'application/pdf' }), 'customer.pdf');
    const request = new Request(`https://example.test/upload?${new URLSearchParams({ productId, productVariantId: variantId })}`, { method: 'POST', body: form });
    assert.equal((await route.action({ request })).status, designType === 4 ? 403 : 200);
    const missingProduct = new Request('https://example.test/upload', { method: 'POST', body: form });
    assert.equal((await route.action({ request: missingProduct })).status, 400);
  }
});

test('the proxy only downloads the current shop\'s active PDF as an attachment', async () => {
  const id = '0123456789abcdef01234567';
  const route = loadRoute('design-template.$id.ts', {
    '../shopify.server': proxyAuth,
    '../db.server': { __esModule: true, default: { settings: { findFirst: async ({ where }) => {
      assert.equal(where.shop, shop); assert.equal(where.designType, 4);
      return where.id === id ? { designFile: Buffer.from(pdf), designFileName: 'sticker-template.pdf' } : null;
    } } } },
  });
  const request = new Request('https://example.test/design-template/' + id);
  const response = await route.loader({ request, params: { id } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Content-Type'), 'application/pdf');
  assert.match(response.headers.get('Content-Disposition'), /^attachment;.*sticker-template\.pdf/);
  assert.equal(await response.text(), pdf);
  await assert.rejects(route.loader({ request, params: { id: '000000000000000000000000' } }), error => error.status === 404);
});

test('each product block switches independently and never hides its enclosing form or an unrelated product', () => {
  const script = readFileSync(path.join(root, 'extensions/sticker-customizer-theme-extension/assets/image-uploader.js'), 'utf8');
  for (const designType of [4, 1, 2, 3]) {
    function productBlock() {
      const elements = Object.fromEntries(['image-editor', 'pdf-editor', 'download-design', 'download-link', 'unavailable'].map(key => [`[data-${key}]`, { hidden: true }]));
      return { dataset: { productId: '123', variantIds: '101,102' }, querySelector: key => elements[key] };
    }
    const blocks = [productBlock(), productBlock()];
    function purchaseForm(variant, nestedBlock) {
      const button = { style: {}, closest: () => null };
      return { style: {}, button, contains: block => block === nestedBlock, elements: { namedItem: name => name === 'id' ? { value: variant } : null },
        querySelectorAll: () => [button] };
    }
    const forms = [purchaseForm('101', blocks[0]), purchaseForm('103')];
    let queries = 0;
    const jquery = () => ({ data: () => '123', show: () => {} });
    jquery.ajax = ({ success }) => { queries++; success({ code: 200, setting: { designType, id: 'test-setting', designFileName: 'design.pdf' } }); };
    const context = require('node:vm').createContext({ $: jquery, console, document: {
      querySelectorAll: selector => selector.startsWith('image-uploader') ? blocks : forms,
      getElementById: () => ({ hidden: true }),
    } });
    for (let load = 0; load < 2; load++) runInNewContext(script, context);
    assert.equal(queries, 2, 'one settings lookup per block, even when the asset loads twice');
    for (const block of blocks) {
      assert.equal(block.querySelector('[data-download-design]').hidden, designType !== 4);
      assert.equal(block.querySelector('[data-image-editor]').hidden, ![1, 2].includes(designType));
      assert.equal(block.querySelector('[data-pdf-editor]').hidden, ![1, 3].includes(designType));
      if (designType === 4) {
        assert.equal(block.querySelector('[data-download-link]').href, '/apps/api/design-template/test-setting');
        assert.equal(block.querySelector('[data-download-link]').download, 'design.pdf');
      }
    }
    assert.notEqual(forms[0].style.display, 'none');
    assert.equal(forms[0].button.style.display, 'none');
    assert.notEqual(forms[1].button.style.display, 'none');
  }
});

