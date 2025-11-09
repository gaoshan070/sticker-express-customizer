var productId = $('#product-info').data('product-id');
const shopifyPrefix = "gid://shopify/Product/";
const shopifyProductId = shopifyPrefix + productId;

let buyForms = Array.from(document.querySelectorAll('form[action^="/cart/add"]'));            
if (buyForms.length > 0) {
    for(let i=0; i < buyForms.length; i++) {
        buyForms[i].style.display = "none";
    }
}

$.ajax({
    url: "/apps/api/settings?productId="+shopifyProductId,
    type: "GET",		    
    dataType: "JSON",
    cache: false,
    processData: false, 
    contentType: false,
    success: function(data) {        
        if (data.code == 200 && data.setting !== null) {
            let designType = data.setting.designType;
            console.log("designType", designType);
            switch(designType) {
                case 1:               
                    $('#openModalBtn').show();
                    $('#openModalUBtn').show();
                    break;  
                case 2:
                    $('#openModalBtn').show();
                    break;
                case 3:
                    $('#openModalUBtn').show();
                    break;
                default:
                    break;
            }

        }
    },
    error: function(request, status, error) {
        console.log("failed to get settings", error);
        if (buyForms.length > 0) {
            for(let i=0; i < buyForms.length; i++) {
                buyForms[i].style.display = "block";
            }
        }  
    }
});