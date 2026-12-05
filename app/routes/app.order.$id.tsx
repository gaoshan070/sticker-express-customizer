import { json } from "@remix-run/node";
import {     
    useLoaderData,
    useNavigate    
} from "@remix-run/react";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import {
    Card,  
    InlineStack,
    Layout,
    Page,
    Text,    
    BlockStack,
    PageActions,
    Image,
    Divider,
  } from "@shopify/polaris";
import { getOrderById } from "../utils/orders.server";
import pkg from 'file-saver';

const {saveAs} = pkg
export const loader = async ({request, params}) => {
    const { admin, session } = await authenticate.admin(request);

    if (!admin) {
        return json({error: "Invalid request"}, {status: 400})
    }
    console.log("order info loading....");
    
    if (params.id === '') {        
        return json({error: "order id is invalid"}, {status: 400})
    }

    return json(await getOrderById(params.id, session.shop));
}


export default function Order() {        
    const order = useLoaderData();        

    const [orderState, setOrderState] = useState(order);
    const navigate = useNavigate();
    const customImgArg = orderState.images.split(",");
    const handleDownload = async () => {        
        customImgArg.forEach((image, index) => {
          
            let imageOrder = index+1;      
            console.log("start downloading....", imageOrder);
            let url = "/uploads/" +image; 
            console.log("download url...", url);
            let imageType = image.split(".").pop();
            let fileName = `${orderState.orderId}_${imageOrder}.${imageType}`;
            console.log("file name is ", fileName);
                        
            fetch(url, {
              method: 'GET',
              mode: 'cors'
            })
            .then(response => response.blob())
            .then(blob => {          
              saveAs(blob, fileName);
            })
            .catch(error => {
              console.error('Error downloading image:', error);
            });
          });        
    }
    return (
        <Page>
            <ui-title-bar title={"Order Details"}>
                <button variant="breadcrumb" onClick={() => navigate("/app")}>
                    Customizable Products
                </button>
            </ui-title-bar>
            <Layout>
                <Layout.Section>
                    <Card>
                        <BlockStack gap="500">                                                        
                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <Text as={"h2"} variant="headingLg">
                                    Order {orderState.orderId}
                                </Text>                           
                            </InlineStack>

                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <Text as="span" variant="headingMd" fontWeight="semibold">
                                    {orderState.orderId}
                                </Text>                                                            
                            </InlineStack>
                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <Text as="span" variant="headingMd" fontWeight="semibold">Custom Files</Text>
                                <Divider />
                                <InlineStack gap="100" align="space-between" blockAlign="start">
                                {customImgArg.map((image, index) => {
                                    const fileExtension = image.split('.').pop()?.toLowerCase();
                                    const isPDF = fileExtension === 'pdf';                                    
                                    if (isPDF) {
                                        return <a key={index} href={`/uploads/${image}`} target="_blank" rel="noopener noreferrer">
                                            View PDF {index + 1}
                                        </a>
                                        
                                    } else  {
                                        return <Image width={`300px`} key={index} source={`/uploads/${image}`} /> 
                                    }  
                                })}                                                                                                                                                                                                
                                </InlineStack>                      
                            </InlineStack>
                        </BlockStack>
                    </Card>
                </Layout.Section>

                 {/* [START actions] */}
                <Layout.Section>
                <PageActions                    
                    primaryAction={{
                    content: "Download",                                        
                    onAction: handleDownload,
                    }}
                />
                </Layout.Section>
                {/* [END actions] */}
            </Layout>
        </Page>
    );
}
