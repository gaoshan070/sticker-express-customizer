document.addEventListener('DOMContentLoaded', function() {
    const uploadArea = document.getElementById('uploadArea');
    const pefFileInput = document.getElementById('pefFileInput');
    const browseBtn = document.getElementById('browseBtn');
    const resetPdfBtn = document.getElementById('resetPdfBtn');
    const savePdfBtn = document.getElementById('savePdfBtn');   
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const fileType = document.getElementById('fileType');
    const uploadTime = document.getElementById('uploadTime');
    const messageInput = document.getElementById('messageInput');
    const charCount = document.getElementById('charCount');   
    let selectedFile = null;
    
    // Click browse button
    browseBtn.addEventListener('click', function() {
        pefFileInput.click();
    });
    
    // change file event
    pefFileInput.addEventListener('change', function(e) {
        if (e.target.files.length > 0) {
            handleFileSelection(e.target.files[0]);
        }
    });
    
    // drag file to upload
    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', function() {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        
        if (e.dataTransfer.files.length > 0) {
            const file = e.dataTransfer.files[0];
            if (file.type === 'application/pdf') {
                handleFileSelection(file);
            } else {
                showNotification('Please select pdf', 'error');
            }
        }
    });
    
    //check pdf selection
    function handleFileSelection(file) {
        if (file.type !== 'application/pdf') {
            showNotification('Please select pdf format', 'error');
            return;
        }
        
        selectedFile = file;
        
        //Display file info
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
        fileType.textContent = file.type;
        uploadTime.textContent = new Date().toLocaleString();
        
        fileInfo.style.display = 'block';
        savePdfBtn.disabled = false;
    }    
    
    // Upload Pdf file
    savePdfBtn.addEventListener('click', function() {   
        if (selectedFile) {
            // Prepare form data
            const formData = new FormData();           
            // Add metadata
            formData.append("shop", Shopify.shop);            
            formData.append('uploadTime', new Date().toISOString());
            formData.append('original_pdf', selectedFile);
            formData.append('customerMessage', $("#messageInput").val());
            uploadFile(formData, 'pdf');
        } else {
            showNotification('Please upload one pdf file before uploading to server.', 'warning');
            return;
        }
    });
    
    // Reset Pdf
    resetPdfBtn.addEventListener('click', function() {
        resetForm();
    });
    
    // Reset for
    function resetForm() {
        pefFileInput.value = '';
        selectedFile = null;
        fileInfo.style.display = 'none';
        savePdfBtn.disabled = true;
    }
    
    // Check message
    messageInput.addEventListener('input', function() {
        const count = messageInput.value.length;
        charCount.textContent = count;
        
        if (count > 100) {
            charCount.style.color = '#e74c3c';
        } else {
            charCount.style.color = '#7f8c8d';
        }
    });
    
});