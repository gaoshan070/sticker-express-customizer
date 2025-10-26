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

function uploadFile(formData, fileType) {
    // Upload using jQuery AJAX     
    const uploadProgress = document.getElementById('uploadProgress');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    const cartForm = document.getElementById("cartForm");	
    const url = "/apps/api/upload";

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
            progressFill.style.width = '100%';
            progressText.textContent = 'Upload complete!';
            showNotification('All files uploaded to server successfully!', 'success');
            
            // Hide progress bar after a delay
            setTimeout(() => {
                uploadProgress.style.display = 'none';
            }, 3000);
            
            console.log('Server response:', response);            
            if (fileType == 'pdf') {                                
                $("#customer-message").val(response.data.customerMessage);
                $("#custom-pdf").val(response.imgNames);
            } else {                    
                console.log("upload images", response.imgNames);
                $("#custom-images").val(response.imgNames);                
            }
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