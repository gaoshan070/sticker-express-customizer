import type { LoaderFunctionArgs } from '@remix-run/node';
import { useLoaderData } from "@remix-run/react";
import { authenticate } from "../shopify.server";

export const loader = async ({
    request
}: LoaderFunctionArgs) => {
    
    const { admin, session, liquid, storefront } = await authenticate.public.appProxy(
        request
      );

    const url = new URL(request.url);
    const shopName = url.searchParams.get("shop");
    console.log("shop name = " + shopName);
    
    const shopifyHeaders = request.headers;
    const shopDomain = shopifyHeaders.get("x-shop-domain");       
    
    console.log("shopify headers: ", shopifyHeaders);
    console.log("shopify domain: ", shopDomain);
    if (session && session.shop) {
        console.log("proxy session", session);
        console.log("admin info", admin);
        console.log("liquid info ", liquid);
        console.log("storefront info ", storefront);
    }    
    const response = await storefront.graphql(
        `#graphql
        query products {
          products(first: 3) {
            edges {
              node {
                id
                title
              }
            }
          }
        }`,
      );
      const data = await response.json();
      console.log("graphql response", data);
    return null;
}    
          
   

export default function ShopifyPage() {
    const response = useLoaderData<typeof loader>();
    console.log("response : ", response);
    return (
        <div>
           Hello, app proxy
        </div>
    );
}
