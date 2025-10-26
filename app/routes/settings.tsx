import { json } from "@remix-run/node";
import type { LoaderFunctionArgs } from "@remix-run/node";
// import { authenticate } from "~/shopify.server";
import { getProductSettingByFront } from "../utils/settings.server";

export const loader = async ({
    request
}: LoaderFunctionArgs) => {
    // handle "GET" request 
    // const { admin } = await authenticate.public(request);   
    const url = new URL(request.url);
    const shop = url.searchParams.get("shop");
    const productId = url.searchParams.get("productId");
    const productVariantId = url.searchParams.get("productVariantId");
    let setting = await getProductSettingByFront(shop, productId, productVariantId);
    return json({setting, code: 200}, {status: 200});
};