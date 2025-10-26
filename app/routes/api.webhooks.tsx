import { json } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import  prisma from '../db.server';

export const action = async ({ request }) => {

  const { topic, shop, session, admin, payload } = await authenticate.webhook(
    request
  );
  if (!admin) {
    // The admin context isn't returned if the webhook fired after a shop was uninstalled.
    throw new Response();
  }  

  switch (topic) {
    case "ORDERS_CREATE":                           
      console.log('Order create webhook body:', payload);
      const orderId = payload.name;
      const items = payload.line_items;      
      let saveImages = "";
      if (items.length > 0) {
        for (let i=0; i< items.length;i++) {
          let item = items[i];
          console.log("item ", item);
          let properties = item.properties;
          
          if (properties.length > 0) {            
            let customImages = properties.filter(property => {
                console.log("property custom-images", property);
                return property.name === "_custom-images";
              }             
            );  
            
            let customPdf = properties.filter(property => {
                console.log("property custom-pdf", property);
                return property.name === "_custom-pdf";
              }             
            );  
            
            if (customPdf !== '') {
              console.log("custom pdf", customPdf[0].value);
              saveImages = saveImages.concat(customPdf[0].value);
            }

            for (let j = 0;j<customImages.length;j++) {
              let image = customImages[j].value;              
              if (saveImages !== '') {
                saveImages = saveImages.concat(",");
              }
              saveImages = saveImages.concat(image);
            }
            
          }
        }        
      }  
      console.log("saved images", saveImages);
      if (saveImages !== "") {
        await prisma.order.create({
          data: {      
            shop: shop,
            orderId: orderId,
            images: saveImages                
          },
        });
      } else {
        console.log("cannot get upload files");
      }
      break;
    default:
      
      throw new Response("Unhandled webhook topic", { status: 404 });      
  }  
 
  return json({msg: "Recieve order creation event", code: 200}, {status: 200});
};
