export async function getOrderInfo(orderId) {
    const getOrderQuery = `query Order($id: ID!) {
          order(id: $id) {
            id
            name            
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
        }`;
    const variables = {id: orderId};

    return await makeGraphQLQuery(getOrderQuery, variables);
}

export async function getShopInfo() {
    const getShopQuery = 
        `{
            shop {
                myshopifyDomain		
            }
        }
        `;

    return await makeGraphQLQuery(getShopQuery);
}



async function makeGraphQLQuery(query, variables) {
    const graphQLQuery = {
        query,
        variables,
    };

    const res = await fetch("shopify:admin/api/2025-07/graphql.json", {
        method: "POST",
        body: JSON.stringify(graphQLQuery),
    });

    if (!res.ok) {
        console.error("Network error");
    }

    return await res.json();
}  
  