// assets/cart-image-extension.js
document.addEventListener('DOMContentLoaded', () => {        
    if (!window.CustomCartData) return;
    
    window.CustomCartData.items.forEach((item, index) => {
        const props = item.properties || {};
        const raw = props['_custom-images'] ?? props._custom_images ?? props['custom-images'] ?? props.customImages;
        let customImages = null;
        let product_item_id = item.id;
        if (typeof raw === 'string') {
            try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) customImages = parsed;
            else if (typeof parsed === 'string') customImages = [parsed];
            } catch (e) {            
            customImages = raw.includes(',') ? raw.split(',').map(s => s.trim()).filter(Boolean) : [raw.trim()];
            }
        } else if (Array.isArray(raw)) {
            customImages = raw;
        } else if (raw) {
            customImages = [raw];
        }        
        
        // detect any custom images that contain "cropped_"
        const croppedImages = (customImages || []).filter(url => typeof url === 'string' && url.includes('cropped_'));
        var customImageUrl = null;
        if (croppedImages.length > 0) {            
            // mark the item for later use and pick the first cropped image as the primary one
            item.croppedImages = croppedImages;
            item.hasCroppedImages = true;
            customImageUrl = croppedImages[0];
        } else {
            // fallback to the first custom image if no cropped one exists
            customImageUrl = Array.isArray(customImages) ? customImages[0] : customImages;
        }
          
        const cartItem = document.getElementById('item-' + product_item_id);
        if (cartItem) {
            console.log("Item " + product_item_id + " found in the cart");
        }          
        const imgElement = cartItem ? cartItem.querySelector('img') : null;
        if (imgElement) {
            imgElement.src = "/apps/api/uploads/" + customImageUrl;
            imgElement.srcset = "/apps/api/uploads/" + customImageUrl;
        }  
        // Restrict gallery to cropped images only (no fallback gallery)
        if (croppedImages.length > 0) {
            customImages = croppedImages.slice();
            item.galleryImages = customImages;
        } else {
            customImages = [];
            item.galleryImages = [];
        }
        if (imgElement) {
            imgElement.style.cursor = 'pointer';
            imgElement.addEventListener('click', (e) => {
                e.preventDefault();

                // If the gallery button exists (created below), trigger it to reuse its behavior
                const existingBtn = cartItem ? cartItem.querySelector('.custom-image-gallery-button') : null;
                if (existingBtn) {
                    existingBtn.click();
                    return;
                }

                // Fallback: build a lightweight gallery overlay directly from customImages
                if (!Array.isArray(customImages) || customImages.length === 0) return;

                const buildUrl = (u) => (/^(https?:)?\/\//i.test(u) ? u : '/apps/api/uploads/' + u);
                const overlayId = `custom-gallery-overlay-${product_item_id}`;
                if (document.getElementById(overlayId)) return;

                const overlay = document.createElement('div');
                overlay.id = overlayId;
                Object.assign(overlay.style, {
                    position: 'fixed',
                    inset: '0',
                    background: 'rgba(0,0,0,0.75)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: '9999'
                });
                document.body.style.overflow = 'hidden';

                const container = document.createElement('div');
                Object.assign(container.style, {
                    position: 'relative',
                    maxWidth: '90vw',
                    maxHeight: '90vh',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#111',
                    padding: '12px',
                    borderRadius: '8px',
                    boxSizing: 'border-box'
                });

                const galleryImg = document.createElement('img');
                Object.assign(galleryImg.style, {
                    maxWidth: '100%',
                    maxHeight: '80vh',
                    display: 'block',
                    objectFit: 'contain'
                });
                galleryImg.alt = props && props.title ? props.title : 'Custom image';

                const caption = document.createElement('div');
                Object.assign(caption.style, {
                    position: 'absolute',
                    bottom: '8px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    color: '#fff',
                    background: 'rgba(0,0,0,0.4)',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '13px'
                });

                const makeBtn = (text, left) => {
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.textContent = text;
                    Object.assign(b.style, {
                        position: 'absolute',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'rgba(0,0,0,0.6)',
                        color: '#fff',
                        border: 'none',
                        padding: '8px 10px',
                        cursor: 'pointer',
                        borderRadius: '4px'
                    });
                    if (left) b.style.left = '8px';
                    else b.style.right = '8px';
                    return b;
                };

                const prevBtn = makeBtn('◀', true);
                const nextBtn = makeBtn('▶', false);
                const closeBtn = document.createElement('button');
                closeBtn.type = 'button';
                closeBtn.textContent = '✕';
                Object.assign(closeBtn.style, {
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    background: 'rgba(0,0,0,0.6)',
                    color: '#fff',
                    border: 'none',
                    padding: '6px 8px',
                    cursor: 'pointer',
                    borderRadius: '4px'
                });

                container.appendChild(galleryImg);
                container.appendChild(prevBtn);
                container.appendChild(nextBtn);
                container.appendChild(closeBtn);
                container.appendChild(caption);
                overlay.appendChild(container);
                document.body.appendChild(overlay);

                const imgs = customImages.slice();
                imgs.forEach(s => { const p = new Image(); p.src = buildUrl(s); });

                let idx = 0;
                const update = () => {
                    galleryImg.src = buildUrl(imgs[idx]);
                    caption.textContent = `${idx + 1} / ${imgs.length}`;
                };

                const showPrev = (ev) => { if (ev) ev.stopPropagation(); idx = (idx - 1 + imgs.length) % imgs.length; update(); };
                const showNext = (ev) => { if (ev) ev.stopPropagation(); idx = (idx + 1) % imgs.length; update(); };

                prevBtn.addEventListener('click', showPrev);
                nextBtn.addEventListener('click', showNext);

                function closeGallery() {
                    document.removeEventListener('keydown', keyHandler);
                    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
                    document.body.style.overflow = '';
                }

                closeBtn.addEventListener('click', closeGallery);
                overlay.addEventListener('click', (ev) => { if (ev.target === overlay) closeGallery(); });

                const keyHandler = (ev) => {
                    if (ev.key === 'Escape') closeGallery();
                    else if (ev.key === 'ArrowLeft') showPrev();
                    else if (ev.key === 'ArrowRight') showNext();
                };
                document.addEventListener('keydown', keyHandler);

                update();
            });
        }
    });
});