function resolveArtworkVariant(block, initialiseFields = false) {
    const { productId, variantIds, selectedVariantId } = block.dataset;
    const variants = (variantIds || '').split(',').filter(id => /^\d+$/.test(id));
    const selector = 'form[action*="/cart/add"]';
    const drawerForm = document.getElementById('cartForm');
    const enclosing = block.closest(selector);    
    const localForms = enclosing ? [enclosing] : block.closest('.shopify-section')?.querySelectorAll(selector);
    const forms = Array.from(localForms?.length ? localForms : document.querySelectorAll(selector)).filter(form => {
        if (form === drawerForm) return false;
        const owner = form.elements.namedItem('product-id')?.value;
        const variant = form.elements.namedItem('id')?.value;
        return owner ? owner === productId : variants.includes(variant) || (variant === '' && localForms?.length > 0);    
    });
    const purchaseForms = forms.filter(form => form.elements.namedItem('add') || form.querySelectorAll('[type="submit"], button:not([type])').length);
    const candidates = purchaseForms.length ? purchaseForms : forms;
    const selected = new Set(candidates.map(form => form.elements.namedItem('id')?.value).filter(value => /^\d+$/.test(value)));
    if (selected.size) return selected.size === 1 ? selected.values().next().value : null;
    if (selectedVariantId === '') return null;

    const urlVariant = new URLSearchParams(window.location.search).get('variant');
    const fallback = variants.includes(urlVariant) ? urlVariant : selectedVariantId ?? (variants.length === 1 ? variants[0] : null);
    if (!variants.includes(fallback)) return null;
    if (initialiseFields && localForms?.length) {
        for (const form of candidates) {
            const field = form.elements.namedItem('id');
            if (field?.value !== '' || field.disabled) continue;
            if (form !== enclosing && form.elements.namedItem('product-id')?.value !== productId &&
                !Array.from(field.options ?? []).some(option => option.value === fallback)) continue;
            field.value = fallback;
            if (field.value === fallback) field.dispatchEvent?.(new Event('change', { bubbles: true }));
        }
    }
    return fallback;
}

document.querySelectorAll('image-uploader[data-product-id]').forEach(block => {
    if (block.dataset.initialised) return;
    block.dataset.initialised = 'true';
    resolveArtworkVariant(block, true);
    const productId = block.dataset.productId;
    $.ajax({
        url: '/apps/api/settings?productId=' + encodeURIComponent('gid://shopify/Product/' + productId),
        dataType: 'json', cache: false,
        success: ({ setting }) => {
            if (!setting || ![1, 2, 3, 4].includes(setting.designType)) return;
            const variants = block.dataset.variantIds.split(',');
            document.querySelectorAll('form[action*="/cart/add"]').forEach(form => {
                const owner = form.elements.namedItem('product-id')?.value;
                const variant = form.elements.namedItem('id')?.value;
                if (!form.contains(block) && owner !== productId && !variants.includes(variant)) return;
                form.querySelectorAll('[type="submit"], button:not([type]), [name="add"], [data-cart-add], .shopify-payment-button, shopify-accelerated-checkout').forEach(control => {
                    if (!control.closest('image-uploader')) control.style.display = 'none';
                });
            });
            block.querySelector('[data-image-editor]').hidden = ![1, 2].includes(setting.designType);
            block.querySelector('[data-pdf-editor]').hidden = ![1, 3].includes(setting.designType);
            if (setting.designType !== 4) return;            
            const button = block.querySelector('[data-download-button]');
            const available = Boolean(setting.id && setting.designFileName);
            if (available) {
                const link = block.querySelector('[data-download-link]');
                link.href = '/apps/api/design-template/' + encodeURIComponent(setting.id);
                link.download = setting.designFileName;
                button.onclick = () => { link.click(); };
            }            
            button.hidden = !available;
            block.querySelector('[data-unavailable]').hidden = available;
            block.querySelector('[data-download-design]').hidden = false;
        },
        error: () => { delete block.dataset.initialised; },
    });
});