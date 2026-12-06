(() => {
    const tag = 'sticker-cart-artwork';
    if (customElements.get(tag)) return;

    const uploads = '/apps/api/uploads/';
    const rowSelector = '[data-cart-item-key], [data-line-item-key], [data-line-key], [data-key], [id^="item-"], [id^="CartItem-"], .cart-item, .cart-items__table-row';
    const drawerSelector = 'cart-drawer, mini-cart, #CartDrawer, .cart-drawer, [data-cart-drawer]';

    function fileUrl(value, extension) {
        if (typeof value !== 'string') return null;
        let name = value.trim();
        if (name.startsWith('/') || /^https?:\/\//i.test(name)) {
            try {
                const url = new URL(name, location.href);
                if (url.origin !== location.origin || !url.pathname.startsWith(uploads) || url.search || url.hash) return null;
                name = decodeURIComponent(url.pathname.slice(uploads.length));
            } catch { return null; }
        }
        if (!extension.test(name) || /[\/\\:?#%\u0000-\u001f]/.test(name)) return null;
        return uploads + encodeURIComponent(name);
    }

    function imageUrls(value) {
        if (typeof value === 'string' && /^\s*(?:\[|")/.test(value)) {
            try { value = JSON.parse(value); } catch { return []; }
        }
        const names = typeof value === 'string' ? value.split(',') : value;
        if (!Array.isArray(names)) return [];
        const urls = [...new Set(names.map(name => fileUrl(name, /\.(?:jpe?g|png|webp|gif|avif)$/i)).filter(Boolean))];
        const crops = urls.filter(url => url.includes('cropped_'));
        return crops.length ? crops : urls;
    }

    function findRow(rows, item, index, items) {
        const rowKey = row => row.dataset.cartItemKey || row.dataset.lineItemKey || row.dataset.lineKey || row.dataset.key;
        const keyed = item.key && rows.find(row => rowKey(row) === item.key || row.id === `item-${item.key}`);
        if (keyed) return keyed.closest('tr, .cart-item, .cart-items__table-row') || keyed;
        const numbered = rows.find(row => !rowKey(row) && row.id === `CartItem-${index + 1}`);
        if (numbered) return numbered;
        if (items.filter(line => line.id === item.id).length !== 1) return null;
        const legacy = rows.filter(row => !rowKey(row) && row.id === `item-${item.id}`);
        return legacy.length === 1 ? legacy[0] : null;
    }

    function showGallery(event, urls, start, title) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !window.HTMLDialogElement) return;
        event.preventDefault();
        const dialog = document.createElement('dialog');
        dialog.className = 'sticker-cart-gallery';
        dialog.setAttribute('aria-label', `Uploaded artwork for ${title}`);
        dialog.innerHTML = '<form method="dialog"><button aria-label="Close gallery" title="Close gallery" autofocus>&times;</button></form>' +
            '<img alt=""><div class="sticker-cart-gallery__nav"><button type="button" aria-label="Previous image" title="Previous image">&larr;</button>' +
            '<span aria-live="polite"></span><button type="button" aria-label="Next image" title="Next image">&rarr;</button></div>';
        const image = dialog.querySelector('img');
        const nav = dialog.querySelector('.sticker-cart-gallery__nav');
        const [previous, next] = nav.querySelectorAll('button');
        let current = start;
        function display(offset) {
            current = (current + offset + urls.length) % urls.length;
            image.src = urls[current];
            image.alt = `Artwork ${current + 1} for ${title}`;
            nav.querySelector('span').textContent = `${current + 1} / ${urls.length}`;
        }
        previous.onclick = () => display(-1);
        next.onclick = () => display(1);
        nav.hidden = urls.length === 1;
        dialog.addEventListener('keydown', key => {
            if (key.key !== 'ArrowLeft' && key.key !== 'ArrowRight') return;
            key.preventDefault();
            display(key.key === 'ArrowLeft' ? -1 : 1);
        });
        dialog.addEventListener('click', click => { if (click.target === dialog) dialog.close(); });
        dialog.addEventListener('close', () => dialog.remove(), { once: true });
        display(0);
        document.body.append(dialog);
        dialog.showModal();
    }

    function replaceAttribute(element, name, value, undo) {
        const original = element.getAttribute(name);
        element.setAttribute(name, value);
        undo.push(() => {
            if (element.getAttribute(name) !== value) return;
            if (original === null) element.removeAttribute(name);
            else element.setAttribute(name, original);
        });
    }

    class CartArtwork extends HTMLElement {
        connectedCallback() {
            if (this.observer || document.querySelector(tag) !== this) return;
            this.undo = [];
            this.observer = new MutationObserver(records => {
                const touchesRow = records.some(record => record.type === 'attributes' || record.target.closest?.(rowSelector) ||
                    [...record.addedNodes, ...record.removedNodes].some(node => node.nodeType === 1 &&
                        (node.matches(rowSelector) || node.querySelector(rowSelector))));
                if (touchesRow) this.refresh();
            });
            this.render(JSON.parse(this.dataset.items));
        }

        disconnectedCallback() {
            if (!this.observer) return;
            this.pending?.abort();
            this.observer.disconnect();
            this.observer = null;
            this.clear();
            document.querySelector(tag)?.connectedCallback();
        }

        clear() {
            this.listeners?.abort();
            for (const restore of this.undo) restore();
            this.undo = [];
        }

        async refresh() {
            this.pending?.abort();
            const request = this.pending = new AbortController();
            try {
                const response = await fetch(this.dataset.cartUrl, { signal: request.signal, headers: { Accept: 'application/json' } });
                const cart = response.ok ? await response.json() : null;
                if (!request.signal.aborted) this.render(Array.isArray(cart?.items) ? cart.items : []);
            } catch {
                if (!request.signal.aborted) this.render([]);
            }
        }

        render(items) {
            this.observer.disconnect();
            this.clear();
            this.listeners = new AbortController();
            const rows = [...document.querySelectorAll(rowSelector)].filter(row => !row.closest(drawerSelector));
            items.forEach((item, index) => {
                const props = item.properties || {};
                const pdf = typeof props['_custom-pdf'] === 'string' && props['_custom-pdf'].trim();
                const download = pdf && fileUrl(pdf, /\.pdf$/i);
                const images = pdf ? [] : imageUrls(props['_custom-images'] ?? props._custom_images ?? props['custom-images'] ?? props.customImages);
                if (!download && !images.length) return;

                const row = findRow(rows, item, index, items);
                const details = row?.querySelector('[data-cart-item-details], .cart-item__details, .cart-items__details') ||
                    (row?.matches('tr') ? row.cells[1] || row.cells[0] : row);
                const files = document.createElement('div');
                files.className = 'sticker-cart-files';
                if (!details) {
                    const label = document.createElement('strong');
                    label.textContent = `Item ${index + 1}: ${item.title}`;
                    files.append(label);
                }
                if (download) {
                    const link = document.createElement('a');
                    link.href = download;
                    link.download = 'artwork.pdf';
                    link.textContent = 'Download uploaded PDF';
                    files.append(link);
                } else {
                    const primary = row?.querySelector('img.cart-item__image, .cart-item__media img, .cart-items__media img') || row?.querySelector('img');
                    if (primary) {
                        replaceAttribute(primary, 'src', images[0], this.undo);
                        replaceAttribute(primary, 'srcset', images[0], this.undo);
                        replaceAttribute(primary, 'alt', `Uploaded artwork for ${item.title}`, this.undo);
                        primary.closest('picture')?.querySelectorAll('source').forEach(source => replaceAttribute(source, 'srcset', images[0], this.undo));
                        (primary.closest('a') || primary).addEventListener('click', event => showGallery(event, images, 0, item.title), { signal: this.listeners.signal });
                    }
                    images.forEach((url, position) => {
                        const link = document.createElement('a');
                        link.href = url;
                        const thumbnail = document.createElement('img');
                        thumbnail.src = url;
                        thumbnail.width = thumbnail.height = 56;
                        thumbnail.loading = 'lazy';
                        thumbnail.alt = `View artwork ${position + 1} for ${item.title}`;
                        link.append(thumbnail);
                        link.addEventListener('click', event => showGallery(event, images, position, item.title));
                        files.append(link);
                    });
                }
                (details || this).append(files);
                this.undo.push(() => files.remove());
            });
            this.observer.observe(document.body, { childList: true, subtree: true,
                attributeFilter: ['data-cart-item-key', 'data-line-item-key', 'data-line-key', 'data-key'] });
        }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => customElements.define(tag, CartArtwork), { once: true });
    else customElements.define(tag, CartArtwork);
})();