import { json } from "@remix-run/node";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { createCustomImage, getCustomImageByCookieIdAndShop } from "../utils/images.server";

export const loader = async ({
    request
}: LoaderFunctionArgs) => {
    // handle "GET" request    
    const url = new URL(request.url);
    const shop = url.searchParams.get("shop");
    const cart = url.searchParams.get("cart");
    
    const customImage = await getCustomImageByCookieIdAndShop(cart, shop);
    return json({customImage}, {status: 200});
};

export const action = async ({ request }: ActionFunctionArgs) => {
    switch (request.method) {
        case "POST": {
          /* handle "POST" */
          const data = await request.json(); 
          console.log("request body: ", data);
          const cookies = request.headers.get("Cookie");
          console.log("cookies :", cookies);
          let shop = data.shop;
          let productId = data.productId;
          let images = data.images;
          let cookieId = "Z2NwLXVzLWNlbnRyYWwxOjAxSEhHVENUWUJXVjU5TkFFQ0RCV1FQTTA5";
          return await createCustomImage({
            shop,productId,images,cookieId
          });
        }
    }
}