import { json } from '@remix-run/node';
import { authenticate } from '../shopify.server';
import  prisma from '../db.server';

export const action = async ({ request }) => {

  const { topic, shop, admin, payload } = await authenticate.webhook(
    request
  );
  if (!admin) {
    // The admin context isn't returned if the webhook fired after a shop was uninstalled.
    throw new Response();
  }  

  switch (topic) {
    case "ORDERS_CREATE": {
      console.log("ORDERS_CREATE webhook received for shop:", shop, "payload:", payload);
      const images = (payload.line_items as any[])
        .flatMap((item) => item.properties ?? [])
        .filter((p) => (p.name === "_custom-images" || p.name === "_custom-pdf") && p.value)
        .map((p) => p.value)
        .join(",");
      if (images) {
        const shopifyOrderId = /^gid:\/\/shopify\/Order\/([1-9]\d*)$/.exec(payload.admin_graphql_api_id)?.[1] ??
          (typeof payload.id === 'string' || Number.isSafeInteger(payload.id) ? String(payload.id) : '');
        if (!/^[1-9]\d*$/.test(shopifyOrderId)) {
          return json({error: 'MIssing Shopify order ID'}, {status: 400});
        }
        if (!prisma.orderReceipt) {
          throw new Error('The running Prisma client is missing OrderReceipt.');
        }
        const receiptId = `${shop}:${shopifyOrderId}`;
        try {
          await prisma.$transaction(async tx => {
            await tx.orderReceipt.create({ data: {id: receiptId }});
            await tx.order.create({ data: {shop, shopifyOrderId, orderId: payload.name, images }});
          });
        } catch (error) {
          const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
          if (code !== 'P2002' && code !== 'P2034') throw error;
          const receipt = await prisma.orderReceipt.findUnique({ where: { id: receiptId } }).catch(() => null);
          if (!receipt) throw error;          
        }
      }
      break;
    }
    default:
      
      throw new Response("Unhandled webhook topic", { status: 404 });      
  }  
 
  return json({msg: "Recieve order creation event", code: 200}, {status: 200});
};
