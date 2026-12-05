import  prisma from '../db.server';


export async function getAll(shop, graphql, skip=0, pageSize=1) {
    const orders = await prisma.order.findMany({
        where: { shop: shop },
        orderBy: {id: "desc"},
        skip: skip,
        take: pageSize  
    });
    if (orders.length === 0) return [];

   return orders;
}

export async function countOrders(shop) {
  const count = await prisma.order.count({
      where: { shop: shop }                  
  });
  return count;
}

export async function getOrderById(id, shop) {
    const order = await prisma.order.findFirst({ where: { id, shop } });
    if (!order) throw new Response("Not found", { status: 404 });
    return order;
}

async function supplementOrder(referOder, graphql) {    

    const response = await graphql(
        `
        query supplementOrder($id: ID!) {
            order(id: $id) {
              id
              ... on Order {
                name,
                lineItems(first: 100) {
                  nodes {
                    id
                    name
                    customAttributes {
                      key
                      value
                    }         
                  }
                }
                
              }
            }
          }
        `,
        {
          variables: {
            orderId: referOder.orderId,
          },
        }
      );
      const {
        data: { order },
      } = await response.json();

      return {
        ...order,                     
      };
}