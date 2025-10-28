import {useEffect, useState} from 'react';
import {
  reactExtension,
  useApi,
  AdminAction,
  BlockStack,
  Button,
  Text,
  Image,
  Divider,
} from '@shopify/ui-extensions-react/admin';
import { getOrderInfo, getShopInfo } from './utils';


// The target used here must match the target used in the extension's toml file (./shopify.extension.toml)
const TARGET = 'admin.order-details.action.render';

export default reactExtension(TARGET, () => <App />);

function App() {
  // The useApi hook provides access to several useful APIs like i18n, close, and data.
  const {extension: {target}, i18n, close, data} = useApi(TARGET);     
  // const [orderInfo, setOrderInfo] = useState(null);
    
  const [customImages, setCustomImages] = useState([]);  
  const [shopDomain, setShopDomain] = useState('');
  const [orderInfo, setOrderInfo] = useState();
  // Use direct API calls to fetch data from Shopify.
  // See https://shopify.dev/docs/api/admin-graphql for more information about Shopify's GraphQL API  
  useEffect(() => {
    (async function getOrder() {
            
      const orderData = await getOrderInfo(data.selected[0].id);   
      const shopInfo = await getShopInfo();       
      setShopDomain(shopInfo.data.shop.myshopifyDomain);     
      setOrderInfo(orderData.data.order);
      const lineItems = orderData.data.order.lineItems.nodes;         
      
      if (lineItems.length > 0) {
        for (let i=0;i<lineItems.length; i++) {
          let item = lineItems[i];      
          let customAttributes = item.customAttributes;          
          if (customAttributes.length > 0) {
            for (let j=0;j<customAttributes.length;j++) {
              let attribute = customAttributes[j];              
              if (attribute.key.includes('custom-images')) {                                
                let valueArg = attribute.value.split(",");
                setCustomImages([...customImages, ...valueArg]);
              }
            }
          }
        }
      }                              
      
    })();
  }, []);
  

  return (
    // The AdminAction component provides an API for setting the title and actions of the Action extension wrapper.
    <AdminAction      
      primaryAction={
        <Button
          onPress={() => {
            console.log('closing');
            close();
          }}
        >
          Close
        </Button>
      }
    >
      <BlockStack>
        {/* Set the translation values for each supported language in the locales directory */}
        {/* <Text fontWeight="bold">{i18n.translate('welcome', {target})}</Text> */}
        {/* <Text>Current order: {orderInfo.name}</Text> */}
        <Divider />
        <Text>Custom Images</Text>                      
        {customImages.map((image, index) => (            
            <Image key={index} source={`https://${shopDomain}/apps/api/uploads/${image}`} />            
        ))}        
      </BlockStack>
    </AdminAction>
  );
}