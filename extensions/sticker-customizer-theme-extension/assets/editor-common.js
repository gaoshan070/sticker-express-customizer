 function showNotification(message, type = 'info') {
    // Remove any existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => {
        notification.remove();
    });
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <span>${message}</span>
    `;
    
    // Add to document
    document.body.appendChild(notification);
    
    // Remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);
}

let activeArtworkProduct = defaultArtworkfProduct();

if (!activeArtworkProduct && document.readyState !== 'complete') {
    document.addEventListener('DOMContentLoaded', () => {
        activeArtworkProduct ??= defaultArtworkfProduct();
    }, { once: true });
}

function defaultArtworkfProduct() {
    const pageId = window.ShopifyAnalytics?.meta?.product?.id;
    const blocks = Array.from(document.querySelectorAll('image-uploader[data-product-id]')).filter(block => pageId == null || block.dataset.productId === String(pageId));
    return blocks.length ===1 ? artworkProductFor(blocks[0]) : null;
}

function artworkProductFor(block) {
    const productId = block?.dataset.productId;
    if (!/^\d+$/.test(productId) || typeof resolveArtworkVariant !== 'function') return null;
    const variantId = resolveArtworkVariant(block);
    console.log('Resolved variantId:', variantId, 'for productId:', productId);
    if (!variantId) return null;
    const query = new URLSearchParams({ productId: `gid://shopify/Product/${productId}`,
        productVariantId: `gid://shopify/ProductVariant/${variantId}` }).toString();
    return { variantId, query };
}

function selectArtworkProduct(trigger) {
    activeArtworkProduct = artworkProductFor(trigger.closest('image-uploader'));
    console.log('Selected artwork product:', activeArtworkProduct);
    if (!activeArtworkProduct) showNotification('Choose a product variant before opening the editor.', 'error');
    return activeArtworkProduct;
}

function completeArtworkReceipt(names, fileType, imageCount) {
    if (!Array.isArray(names)) return false;
    const fields = new Set(names.map(name => typeof name === 'string' ? name.split('-', 1)[0] : null));
    if (fileType === 'pdf') return names.length === 1 && fields.has('original_pdf');
    if (!Number.isSafeInteger(imageCount) || imageCount < 1 || names.length !== 2 * imageCount) return false;
    for (let index = 0; index < imageCount; index++) {
        if (!fields.has(`original_${index}`) || !fields.has(`cropped_${index}`)) return false;
    }
    return true;
}

function uploadFile(formData, fileType) {
    const product = activeArtworkProduct;
    if (!product) return;
    // Upload using jQuery AJAX     
    const uploadProgress = document.getElementById('uploadProgress');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const cartForm = document.getElementById("cartForm");	
    const url = `/apps/api/upload?${product.query}`;
    const imageCount = Number(formData.get('totalImages'));

    // Show progress bar
    uploadProgress.style.display = 'block';
    progressFill.style.width = '0%';
    progressText.textContent = 'Preparing upload...';
    $.ajax({
        url: url,
        type: 'POST',
        data: formData,
        processData: false,
        contentType: false,
        xhr: function() {
            const xhr = new window.XMLHttpRequest();
            
            // Upload progress
            xhr.upload.addEventListener('progress', function(evt) {
                if (evt.lengthComputable) {
                    const percentComplete = (evt.loaded / evt.total) * 100;
                    progressFill.style.width = percentComplete + '%';
                    progressText.textContent = `Uploading: ${Math.round(percentComplete)}%`;
                }
            }, false);
            
            return xhr;
        },
        success: function(response) {
            if (activeArtworkProduct !== product) return;
            if (response?.error || !completeArtworkReceipt(response?.imgNames, fileType, imageCount)) {
                progressText.textContent = 'Upload incomplete.';
                showNotification('Not all artwork was uploaded. Please retry.', 'error');
                return;
            }
            progressFill.style.width = '100%';
            progressText.textContent = 'Upload complete!';
            showNotification('All files uploaded to server successfully!', 'success');
            
            // Hide progress bar after a delay
            setTimeout(() => {
                uploadProgress.style.display = 'none';
            }, 3000);
            
            const pdf = fileType === 'pdf';
            $("#productVariantId").val(product.variantId);
            $("#customer-message").val(pdf ? response.data?.customerMessage ?? '' : '');
            $("#custom-pdf").val(pdf ? response.imgNames[0] : '');
            $("#custom-images").val(pdf ? '' : response.imgNames.join(','));
            cartForm.submit();
        },
        error: function(xhr, status, error) {
            progressText.textContent = 'Upload failed!';
            showNotification(`Upload failed: ${error}`, 'error');
            
            console.error('Upload error:', error);
        }
    });
}

// Format file size
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Convert data URL to Blob
function dataURLtoBlob(dataurl) {
    var arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
        bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
    while(n--){
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], {type:mime});
}