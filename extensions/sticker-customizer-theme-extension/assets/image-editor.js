const shadowHost = document.getElementById('customizer-drawer');
const shadowRoot = shadowHost.attachShadow({ mode: 'open' });

shadowRoot.innerHTML = `
    <style>
        [hidden] {
            display: none !important;
        }
    </style>
    <div part="overlay"></div>
    <div part="content">         
      <div part="body" style="opacity: 1;">
        <slot></slot>
      </div>
      <footer part="footer" hidden="" style="opacity: 1;">
        <slot name="footer"></slot>
      </footer>
    </div>            
    `;

document.addEventListener('DOMContentLoaded', function() {
    // Get Canvas elements and context
    const sourceCanvas = document.getElementById('sourceCanvas');
    const sourceCtx = sourceCanvas.getContext('2d');
    
    // Get control elements
    const imageInput = document.getElementById('imageInput');
    const uploadBtn = document.getElementById('uploadBtn');
    const scaleSlider = document.getElementById('scaleSlider');
    const scalePercent = document.getElementById('scalePercent');
    const scaleDecreaseBtn = document.getElementById('scaleDecreaseBtn');
    const scaleIncreaseBtn = document.getElementById('scaleIncreaseBtn');
    const templateSizeSlider = document.getElementById('templateSizeSlider');
    const templateSizePercent = document.getElementById('templateSizePercent');
    const templateSizeDecreaseBtn = document.getElementById('templateSizeDecreaseBtn');
    const templateSizeIncreaseBtn = document.getElementById('templateSizeIncreaseBtn');
    const cropBtn = document.getElementById('cropBtn');
    const resetBtn = document.getElementById('resetBtn');
    const saveBtn = document.getElementById('saveBtn');
    const savePdfBtn = document.getElementById('savePdfBtn');

    const resultImage = document.getElementById('resultImage');
    const imageList = document.getElementById('imageList');
    const allPreviews = document.getElementById('allPreviews');
    
    // Image detail elements
    const detailName = document.getElementById('detailName');
    const detailDimensions = document.getElementById('detailDimensions');
    const detailSize = document.getElementById('detailSize');
    const detailScale = document.getElementById('detailScale');    
        
    // Set Canvas dimensions
    const canvasSize = 400;
    sourceCanvas.width = canvasSize;
    sourceCanvas.height = canvasSize;
    
    // State variables
    let images = []; // Store all image data
    let currentImageIndex = -1; // Current editing image index
    let MAX_IMAGES = 1; // Maximum number of images allowed
    let currentShape = '';

    // Default image state
    const defaultImageState = {
        originalImage: null,
        scale: 1.0,
        templateScale: 1.0,
        offsetX: 0,
        offsetY: 0,
        previewData: null,
        fileName: '',
        fileSize: 0,
        uploadTime: null,
        edited: false,
        originalFile: null
    };
    
    // Shape parameters
    const shapeParams = {
        circle: { baseRadius: 180 },
        square: { baseSize: 300 },
        rectangle: { baseWidth: 300, baseHeight: 200 },
        triangle: { baseSize: 300 },
        heart: { baseSize: 300 }
    };
    
    // Upload button event
    uploadBtn.addEventListener('click', function() {
        imageInput.click();
    });    
    
    // Image upload event
    imageInput.addEventListener('change', function(e) {
        const files = e.target.files;
        if (!files || files.length === 0) return;
        
        // Check if adding these files would exceed the limit
        if (images.length + files.length > MAX_IMAGES) {
            showNotification(`You can only upload up to ${MAX_IMAGES} images. You currently have ${images.length} and tried to add ${files.length}.`, 'error');
            return;
        }
        
        Array.from(files).forEach(file => {
            const reader = new FileReader();
            reader.onload = function(event) {
                const img = new Image();
                img.onload = function() {
                    // Create new image state
                    const imageState = {
                        ...defaultImageState,
                        originalImage: img,
                        id: Date.now() + Math.random(), // Unique ID
                        fileName: file.name,
                        fileSize: file.size,
                        uploadTime: new Date(),
                        originalFile: file
                    };
                    
                    // Add to images array
                    images.push(imageState);
                    
                    // If this is the first image, set as current editing image
                    if (currentImageIndex === -1) {
                        currentImageIndex = 0;
                        updateUIForCurrentImage(); 
                        drawImageToCanvas();
                        updateImageDetails();                      
                    }
                    
                    // Update image list
                    updateImageList();
                    
                    // Update previews
                    updateAllPreviews();
                    
                    showNotification(`Image "${file.name}" uploaded successfully`, 'success');
                };
                img.src = event.target.result;
            };
            reader.readAsDataURL(file);
        });
    });
    
    // Scale slider event
    scaleSlider.addEventListener('input', function() {
        if (currentImageIndex >= 0) {
            images[currentImageIndex].scale = scaleSlider.value / 100;
            scalePercent.textContent = `${scaleSlider.value}%`;
            drawImageToCanvas();
            updateImageDetails();
        }
    });
    
    // Scale decrease button event
    scaleDecreaseBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            let currentValue = parseInt(scaleSlider.value);
            if (currentValue > parseInt(scaleSlider.min)) {
                scaleSlider.value = currentValue - 5;
                images[currentImageIndex].scale = scaleSlider.value / 100;
                scalePercent.textContent = `${scaleSlider.value}%`;
                drawImageToCanvas();
                updateImageDetails();
            }
        }
    });
    
    // Scale increase button event
    scaleIncreaseBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            let currentValue = parseInt(scaleSlider.value);
            if (currentValue < parseInt(scaleSlider.max)) {
                scaleSlider.value = currentValue + 5;
                images[currentImageIndex].scale = scaleSlider.value / 100;
                scalePercent.textContent = `${scaleSlider.value}%`;
                drawImageToCanvas();
                updateImageDetails();
            }
        }
    });
    
    // Template size slider event
    templateSizeSlider.addEventListener('input', function() {
        if (currentImageIndex >= 0) {
            images[currentImageIndex].templateScale = templateSizeSlider.value / 100;
            templateSizePercent.textContent = `${templateSizeSlider.value}%`;
            drawImageToCanvas();
        }
    });
    
    // Template size decrease button event
    templateSizeDecreaseBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            let currentValue = parseInt(templateSizeSlider.value);
            if (currentValue > parseInt(templateSizeSlider.min)) {
                templateSizeSlider.value = currentValue - 5;
                images[currentImageIndex].templateScale = templateSizeSlider.value / 100;
                templateSizePercent.textContent = `${templateSizeSlider.value}%`;
                drawImageToCanvas();
            }
        }
    });
    
    // Template size increase button event
    templateSizeIncreaseBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            let currentValue = parseInt(templateSizeSlider.value);
            if (currentValue < parseInt(templateSizeSlider.max)) {
                templateSizeSlider.value = currentValue + 5;
                images[currentImageIndex].templateScale = templateSizeSlider.value / 100;
                templateSizePercent.textContent = `${templateSizeSlider.value}%`;
                drawImageToCanvas();
            }
        }
    });
    
    // Crop button event
    cropBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            // Apply crop with current shape
            applyCrop();
        } else {
            showNotification('Please select an image first!', 'warning');
        }
    });            
    
    // Reset button event
    resetBtn.addEventListener('click', function() {
        if (currentImageIndex >= 0) {
            // Reset current image state
            images[currentImageIndex] = {
                ...images[currentImageIndex],
                ...defaultImageState,
                originalImage: images[currentImageIndex].originalImage,
                id: images[currentImageIndex].id,
                fileName: images[currentImageIndex].fileName,
                fileSize: images[currentImageIndex].fileSize,
                uploadTime: images[currentImageIndex].uploadTime,
                originalFile: images[currentImageIndex].originalFile
            };
            
            // Update UI
            updateUIForCurrentImage();
            drawImageToCanvas();
            
            // Clear preview
            resultImage.innerHTML = 'Cropped image will appear here';
            images[currentImageIndex].previewData = null;
            images[currentImageIndex].edited = false;
            updateAllPreviews();
            updateImageDetails();
            
            showNotification('Image reset successfully', 'success');
        }
    });    
    
    // Save button event
    saveBtn.addEventListener('click', function() {
        // Check if there are any images
       uploadImages();
    });
    
    // Upload to server button event
   function uploadImages() {
        if (images.length === 0) {
            showNotification('Please upload at least one image before uploading to server.', 'warning');
            return;
        }
        if (images.length > MAX_IMAGES) {
            showNotification(`This product accepts up to ${MAX_IMAGES} images. Remove the extra images before saving.`, 'error');
            return;
        }
        
        // Check if all images have been edited
        const uneditedImages = images.filter(img => !img.edited);
        if (uneditedImages.length > 0) {
            showNotification(`Please edit all images before uploading. ${uneditedImages.length} image(s) still need editing.`, 'error');
            return;
        }
        
        // Prepare form data
        const formData = new FormData();
        
        // Add metadata
        formData.append("shop", Shopify.shop);
        formData.append('totalImages', images.length);
        formData.append('uploadTime', new Date().toISOString());
        
        // Add all original and cropped images
        images.forEach((image, index) => {
            // Add original image
            if (image.originalFile) {
                formData.append(`original_${index}`, image.originalFile);
            }
            
            // Add cropped image
            if (image.previewData) {
                // Convert base64 to blob
                const blob = dataURLtoBlob(image.previewData);
                formData.append(`cropped_${index}`, blob, `cropped_${image.fileName}`);
            }
            
            // Add image metadata
            formData.append(`metadata_${index}`, JSON.stringify({
                fileName: image.fileName,
                fileSize: image.fileSize,
                uploadTime: image.uploadTime,
                currentShape: currentShape,
                scale: image.scale,
                templateScale: image.templateScale
            }));
        });
        uploadFile(formData, 'images');
    }

    
    // Update image list
    function updateImageList() {
        imageList.innerHTML = '';
        
        images.forEach((image, index) => {
            const imageItem = document.createElement('div');
            imageItem.className = `image-item ${index === currentImageIndex ? 'active' : ''}`;
            imageItem.innerHTML = `
                <img src="${image.originalImage.src}" alt="Product Image ${index+1}">
                <button class="remove-btn" data-index="${index}">×</button>
            `;
            
            // Click to switch image
            imageItem.addEventListener('click', function(e) {
                if (!e.target.classList.contains('remove-btn')) {
                    currentImageIndex = index;
                    updateUIForCurrentImage();
                    drawImageToCanvas();
                    updateImageList();
                    updateImageDetails();
                }
            });
            
            // Delete image
            const removeBtn = imageItem.querySelector('.remove-btn');
            removeBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                const indexToRemove = parseInt(this.getAttribute('data-index'));
                const removedImage = images[indexToRemove];
                images.splice(indexToRemove, 1);
                
                if (currentImageIndex === indexToRemove) {
                    if (images.length > 0) {
                        currentImageIndex = Math.min(indexToRemove, images.length - 1);
                        updateUIForCurrentImage();
                        drawImageToCanvas();
                        updateImageDetails();
                    } else {
                        currentImageIndex = -1;
                        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
                        resultImage.innerHTML = 'Cropped image will appear here';
                        resetUI();
                        updateImageDetails();
                    }
                } else if (currentImageIndex > indexToRemove) {
                    currentImageIndex--;
                }
                
                updateImageList();
                updateAllPreviews();
                
                showNotification(`Image "${removedImage.fileName}" removed`, 'info');
            });
            
            imageList.appendChild(imageItem);
        });
    }
    
    // Update all previews
    function updateAllPreviews() {
        allPreviews.innerHTML = '';
        
        images.forEach((image, index) => {
            const previewItem = document.createElement('div');
            previewItem.className = 'preview-item';
            
            if (image.previewData) {
                previewItem.innerHTML = `                
                    <img src="${image.previewData}" alt="Preview ${index+1}">
                    <div class="preview-label">Image ${index+1}</div>
                `;
            } else {
                previewItem.innerHTML = `
                    <div>Not Edited</div>
                    <div class="preview-label">Image ${index+1}</div>
                `;
            }
            
            allPreviews.appendChild(previewItem);
        });
    }
    
    // Update UI for current image
    function updateUIForCurrentImage() {
        if (currentImageIndex >= 0) {
            const currentImage = images[currentImageIndex];
            
            // Update slider values
            scaleSlider.value = currentImage.scale * 100;
            scalePercent.textContent = `${currentImage.scale * 100}%`;
            templateSizeSlider.value = currentImage.templateScale * 100;
            templateSizePercent.textContent = `${currentImage.templateScale * 100}%`;
            
            // Update preview
            if (currentImage.previewData) {
                resultImage.innerHTML = '';
                const img = document.createElement('img');
                img.src = currentImage.previewData;
                img.alt = 'Cropped product image';
                img.style.maxWidth = '100%';
                img.style.borderRadius = '8px';
                resultImage.appendChild(img);
            } else {
                resultImage.innerHTML = 'Cropped image will appear here';
            }
            
            // Update image details
            updateImageDetails();
        }
    }
    
    // Update image details
    function updateImageDetails() {
        if (currentImageIndex >= 0) {
            const currentImage = images[currentImageIndex];
            
            // Update image detail display
            detailName.textContent = currentImage.fileName || 'Unnamed image';
            detailName.className = 'detail-value';
            
            if (currentImage.originalImage) {
                detailDimensions.textContent = `${currentImage.originalImage.width} × ${currentImage.originalImage.height} pixels`;
                detailDimensions.className = 'detail-value';
            } else {
                detailDimensions.textContent = '-';
                detailDimensions.className = 'detail-placeholder';
            }
            
            if (currentImage.fileSize) {
                detailSize.textContent = formatFileSize(currentImage.fileSize);
                detailSize.className = 'detail-value';
            } else {
                detailSize.textContent = '-';
                detailSize.className = 'detail-placeholder';
            }
            
            detailScale.textContent = `${Math.round(currentImage.scale * 100)}%`;            
                     
        } else {
            // Display when no image is selected
            detailName.textContent = 'No image selected';
            detailName.className = 'detail-placeholder';
            detailDimensions.textContent = '-';
            detailDimensions.className = 'detail-placeholder';
            detailSize.textContent = '-';
            detailSize.className = 'detail-placeholder';
            detailScale.textContent = '100%';
        }
    }
    
    // Reset UI
    function resetUI() {
        scaleSlider.value = 100;
        scalePercent.textContent = '100%';
        templateSizeSlider.value = 100;
        templateSizePercent.textContent = '100%';        
    }
    
    // Calculate image position and dimensions in Canvas
    function calculateImagePosition(image) {
        // Calculate base ratio to fit image to Canvas
        const baseRatio = Math.min(
            sourceCanvas.width / image.originalImage.width,
            sourceCanvas.height / image.originalImage.height
        );
        
        // Calculate scaled dimensions
        const scaledWidth = image.originalImage.width * baseRatio * image.scale;
        const scaledHeight = image.originalImage.height * baseRatio * image.scale;
        
        // Calculate position (centered + offset)
        const x = (sourceCanvas.width - scaledWidth) / 2 + image.offsetX;
        const y = (sourceCanvas.height - scaledHeight) / 2 + image.offsetY;
        
        return {
            x,
            y,
            width: scaledWidth,
            height: scaledHeight,
            baseRatio
        };
    }
    
    // Draw image to Canvas (with scaling and offset)
    function drawImageToCanvas() {
        if (currentImageIndex < 0) return;
        
        const currentImage = images[currentImageIndex];
        
        // Clear Canvas
        sourceCtx.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);
        
        // Calculate image position and dimensions
        const { x, y, width, height } = calculateImagePosition(currentImage);
        
        // Draw image
        sourceCtx.drawImage(currentImage.originalImage, x, y, width, height);
        
        // Draw shape template (over the image)
        drawShapeTemplate(sourceCtx, currentImage);
    }
    
    // Draw shape template
    function drawShapeTemplate(ctx, image) {
        ctx.save();
        // bleed are (10%)
        const bleedRatio = 1.1;
        
        // draw bleed area
        ctx.strokeStyle = 'rgba(100, 100, 100, 0.5)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        
        switch(currentShape) {
            case 'circle':
                // Circle template
                const bleedCircleRadius = shapeParams.circle.baseRadius * image.templateScale * bleedRatio;
                ctx.beginPath();
                ctx.arc(sourceCanvas.width / 2, sourceCanvas.height / 2, bleedCircleRadius, 0, Math.PI * 2);
                ctx.stroke();
                
                // 
                const circleRadius = shapeParams.circle.baseRadius * image.templateScale;
                ctx.strokeStyle = 'rgba(5, 5, 5, 0.8)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // solid
                ctx.beginPath();
                ctx.arc(sourceCanvas.width / 2, sourceCanvas.height / 2, circleRadius, 0, Math.PI * 2);
                ctx.stroke();
                break;
            case 'square':
                // Square template
                const bleedSquareSize = shapeParams.square.baseSize * image.templateScale * bleedRatio;
                const bleedSquareX = (sourceCanvas.width - bleedSquareSize) / 2;
                const bleedSquareY = (sourceCanvas.height - bleedSquareSize) / 2;
                ctx.beginPath();
                ctx.rect(bleedSquareX, bleedSquareY, bleedSquareSize, bleedSquareSize);
                ctx.stroke();
                
                //
                const squareSize = shapeParams.square.baseSize * image.templateScale;
                const squareX = (sourceCanvas.width - squareSize) / 2;
                const squareY = (sourceCanvas.height - squareSize) / 2;
                ctx.strokeStyle = 'rgba(5, 5, 5, 0.8)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // solid
                ctx.beginPath();
                ctx.rect(squareX, squareY, squareSize, squareSize);
                ctx.stroke();
                break;
            case 'rectangle':
                // Rectangle template
                const bleedRectWidth = shapeParams.rectangle.baseWidth * image.templateScale * bleedRatio;
                const bleedRectHeight = shapeParams.rectangle.baseHeight * image.templateScale * bleedRatio;
                const bleedRectX = (sourceCanvas.width - bleedRectWidth) / 2;
                const bleedRectY = (sourceCanvas.height - bleedRectHeight) / 2;
                ctx.beginPath();
                ctx.rect(bleedRectX, bleedRectY, bleedRectWidth, bleedRectHeight);
                ctx.stroke();
                
                // 
                const rectWidth = shapeParams.rectangle.baseWidth * image.templateScale;
                const rectHeight = shapeParams.rectangle.baseHeight * image.templateScale;
                const rectX = (sourceCanvas.width - rectWidth) / 2;
                const rectY = (sourceCanvas.height - rectHeight) / 2;
                ctx.strokeStyle = 'rgba(5, 5, 5, 0.8)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // 
                ctx.beginPath();
                ctx.rect(rectX, rectY, rectWidth, rectHeight);
                ctx.stroke();
                break;
            case 'triangle':
                // Triangle template
                const bleedTriangleSize = shapeParams.triangle.baseSize * image.templateScale * bleedRatio;
                const bleedTriangleX = sourceCanvas.width / 2;
                const bleedTriangleY = (sourceCanvas.height - bleedTriangleSize) / 2;
                ctx.beginPath();
                ctx.moveTo(bleedTriangleX, bleedTriangleY);
                ctx.lineTo(bleedTriangleX - bleedTriangleSize/2, bleedTriangleY + bleedTriangleSize);
                ctx.lineTo(bleedTriangleX + bleedTriangleSize/2, bleedTriangleY + bleedTriangleSize);
                ctx.closePath();
                ctx.stroke();
                
                // 
                const triangleSize = shapeParams.triangle.baseSize * image.templateScale;
                const triangleX = sourceCanvas.width / 2;
                const triangleY = (sourceCanvas.height - triangleSize) / 2;
                ctx.strokeStyle = 'rgba(5, 5, 5, 0.8)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // 
                ctx.beginPath();
                ctx.moveTo(triangleX, triangleY);
                ctx.lineTo(triangleX - triangleSize/2, triangleY + triangleSize);
                ctx.lineTo(triangleX + triangleSize/2, triangleY + triangleSize);
                ctx.closePath();
                ctx.stroke();
                break;
            case 'heart':
                // Heart template
                const bleedHeartSize = shapeParams.heart.baseSize * image.templateScale * bleedRatio;
                drawHeart(ctx, 
                            sourceCanvas.width / 2, 
                            sourceCanvas.height / 2, 
                            bleedHeartSize / 2, 
                            true); // true is bleed area
                
                // 
                const heartSize = shapeParams.heart.baseSize * image.templateScale;
                ctx.strokeStyle = 'rgba(5, 5, 5, 0.8)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // 
                drawHeart(ctx, 
                            sourceCanvas.width / 2, 
                            sourceCanvas.height / 2, 
                            heartSize / 2, 
                            false); // false is template
            break;
        }
        
        ctx.restore();
    }
    
    // Draw heart shape
    function drawHeart(ctx, x, y, size, isBleedArea = false) {
        ctx.beginPath();
                
        // Heart parametric equation
        for (let i = 0; i <= Math.PI * 2; i += 0.01) {
            // Heart parametric equation
            const t = i;
            const px = 16 * Math.pow(Math.sin(t), 3);
            const py = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
            
            // Scale and translate to specified position
            const scaleFactor = size / 20; // 20 is the standard size for heart parametric equation
            const drawX = x - px * scaleFactor;
            const drawY = y - py * scaleFactor;
            
            if (i === 0) {
                ctx.moveTo(drawX, drawY);
            } else {
                ctx.lineTo(drawX, drawY);
            }
        }
        
        ctx.closePath();
        
        // 
        if (isBleedArea) {
            ctx.strokeStyle = 'rgba(100, 100, 100, 0.5)';
            ctx.lineWidth = 1;
            ctx.setLineDash([5, 5]);
        } else {
            ctx.strokeStyle = 'rgba(0, 115, 230, 0.8)';
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
        }
        
        ctx.stroke();
    }
    
    // Apply crop - ensure screenshot matches main canvas
    function applyCrop() {
        if (currentImageIndex < 0) return;
        if (!shapeParams[currentShape]) {
            showNotification('This product has no sticker shape set up yet. Please contact the store.', 'error');
            return;
        }
        
        const currentImage = images[currentImageIndex];
        
        // Create temporary Canvas for cropping, same size as main canvas
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = sourceCanvas.width;
        tempCanvas.height = sourceCanvas.height;
        const tempCtx = tempCanvas.getContext('2d');
        
        // Clear to transparent
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        // Save current state
        tempCtx.save();
        
        // Create clipping path
        createClipPath(tempCtx, currentShape);
        
        // Apply clipping
        tempCtx.clip();
        
        // Use same calculation method as main canvas
        const { x, y, width, height } = calculateImagePosition(currentImage);
        
        // Draw image - using same parameters as main canvas
        tempCtx.drawImage(currentImage.originalImage, x, y, width, height);
        
        // Restore state
        tempCtx.restore();
        
        // Add template border
        tempCtx.save();
        tempCtx.strokeStyle = '#111112ff';
        tempCtx.lineWidth = 4;
        createClipPath(tempCtx, currentShape, false);
        tempCtx.stroke();
        tempCtx.restore();
        
        // Convert Canvas to image
        const dataURL = tempCanvas.toDataURL('image/png');
        
        // Save preview data
        currentImage.previewData = dataURL;
        currentImage.edited = true;
        
        // Display image
        resultImage.innerHTML = '';
        const img = document.createElement('img');
        img.src = dataURL;
        img.alt = 'Cropped product image';
        img.style.maxWidth = '100%';
        img.style.borderRadius = '8px';
        resultImage.appendChild(img);
        
        // Update all previews
        updateAllPreviews();
        
        showNotification('Image cropped successfully', 'success');
    }
    
    // Create clipping path
    function createClipPath(ctx, shape, closePath = true) {
        ctx.beginPath();
        
        const currentImage = currentImageIndex >= 0 ? images[currentImageIndex] : null;
        const templateScale = currentImage ? currentImage.templateScale : 1;
        
        switch(shape) {
            case 'circle':
                // Circular path
                const circleRadius = shapeParams.circle.baseRadius * templateScale;
                ctx.arc(ctx.canvas.width / 2, ctx.canvas.height / 2, circleRadius, 0, Math.PI * 2);
                break;
            case 'square':
                // Square path
                const squareSize = shapeParams.square.baseSize * templateScale;
                const squareX = (ctx.canvas.width - squareSize) / 2;
                const squareY = (ctx.canvas.height - squareSize) / 2;
                ctx.rect(squareX, squareY, squareSize, squareSize);
                break;
            case 'rectangle':
                // Rectangle path
                const rectWidth = shapeParams.rectangle.baseWidth * templateScale;
                const rectHeight = shapeParams.rectangle.baseHeight * templateScale;
                const rectX = (ctx.canvas.width - rectWidth) / 2;
                const rectY = (ctx.canvas.height - rectHeight) / 2;
                ctx.rect(rectX, rectY, rectWidth, rectHeight);
                break;
            case 'triangle':
                // Triangle path
                const triangleSize = shapeParams.triangle.baseSize * templateScale;
                const triangleX = ctx.canvas.width / 2;
                const triangleY = (ctx.canvas.height - triangleSize) / 2;
                ctx.moveTo(triangleX, triangleY);
                ctx.lineTo(triangleX - triangleSize/2, triangleY + triangleSize);
                ctx.lineTo(triangleX + triangleSize/2, triangleY + triangleSize);
                break;
            case 'heart':
                // Heart path
                const heartSize = shapeParams.heart.baseSize * templateScale;
                drawHeart(ctx, 
                            ctx.canvas.width / 2, 
                            ctx.canvas.height / 2, 
                            heartSize / 2);
                break;
        }
        
        if (closePath) {
            ctx.closePath();
        }
    }
    
    // Mouse event handling - for dragging images
    sourceCanvas.addEventListener('mousedown', startDrag);
    sourceCanvas.addEventListener('mousemove', drag);
    sourceCanvas.addEventListener('mouseup', endDrag);
    sourceCanvas.addEventListener('mouseleave', endDrag);
    
    let isDragging = false;
    let lastX, lastY;
    
    function startDrag(e) {
        if (currentImageIndex < 0) return;
        isDragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        sourceCanvas.style.cursor = 'grabbing';
    }
    
    function drag(e) {
        if (!isDragging || currentImageIndex < 0) return;
        
        const deltaX = e.clientX - lastX;
        const deltaY = e.clientY - lastY;
        
        images[currentImageIndex].offsetX += deltaX;
        images[currentImageIndex].offsetY += deltaY;
        
        lastX = e.clientX;
        lastY = e.clientY;
        
        drawImageToCanvas();
    }
    
    function endDrag() {
        isDragging = false;
        sourceCanvas.style.cursor = 'move';
    }

    const closeBtn = document.getElementById('closeBtn');
    function closeDrawer() {
        activeArtworkProduct = null;
        const modal = document.getElementById('customizer-drawer');
        modal.style.visibility = 'hidden';
        modal.style.opacity = 0;   
        imageEditorToolBar.style.display = 'none';        
        imageEditorContent.style.display = 'none';   
        pdfEditor.style.display = 'none';  
        saveBtn.style.display = "none";
        savePdfBtn.style.display = "none"; 
        document.querySelectorAll('.image-instruction').forEach(el => {
            el.style.display = 'none';
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
            el.setAttribute('hidden', 'true');
        });
        document.querySelectorAll('.pdf-instruction').forEach(el => {
            el.style.display = 'none';
            el.style.visibility = 'hidden';
            el.style.opacity = '0';
            el.setAttribute('hidden', 'true');
        });
    }
    // Close button event
    closeBtn.addEventListener('click', function() {        
        closeDrawer();
    });

    const modal = document.getElementById('customizer-drawer');
    const imageEditorToolBar = document.getElementById('imageEditorToolBar');
    const imageEditorContent = document.getElementById('imageEditorContent');
    const pdfEditor = document.getElementById('pdfEditor');    

    document.addEventListener('click', function (event) {
                const trigger = event.target.closest?.('image-uploader [data-image-editor], image-uploader [data-pdf-editor]');
        if (!trigger) return;
                closeDrawer();
                const product = selectArtworkProduct(trigger);
                if (!product) return;
                const pdf = trigger.hasAttribute('data-pdf-editor');
                const unavailable = () => {
                        if (activeArtworkProduct !== product) return;
                        activeArtworkProduct = null;
                        showNotification('Could not load design settings for this product. Please try again.', 'error');
                };
        
        $.ajax({
                        url: '/apps/api/settings?' + product.query, dataType: 'json', cache: false,
                        success: ({ code, setting }) => {
                                if (activeArtworkProduct !== product) return;
                                if (code !== 200 || !(pdf ? [1, 3] : [1, 2]).includes(setting?.designType)) return unavailable();
                                if (pdf) {
                                        pdfEditor.style.display = 'block';
                                        savePdfBtn.style.display = 'block';
                                } else {
                                        MAX_IMAGES = setting.imageNum;
                                        currentShape = setting.template === 'rect' ? 'rectangle' : setting.template;
                                        imageEditorToolBar.style.display = 'block';
                                        imageEditorContent.style.display = 'block';
                                        saveBtn.style.display = 'block';
                                }
                                document.querySelectorAll(pdf ? '.pdf-instruction' : '.image-instruction').forEach(el => {
                                        el.style.display = 'block';
                                        el.style.visibility = 'visible';
                                        el.style.opacity = '1';
                                        el.removeAttribute('hidden');
                                });
                                modal.style.visibility = 'visible';
                                modal.style.opacity = 1;
                        },
                        error: unavailable,
        });
    });
});