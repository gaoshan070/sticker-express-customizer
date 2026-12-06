const query = `query OrderArtwork($id: ID!, $after: String) {
    shop { myshopifyDomain }
    order(id: $id) {
        lineItems(first: 100, after: $after) {
            nodes { id name customAttributes { key value } }
            pageInfo { hasNextPage endCursor }
        }
    }
}`;

export async function getOrderInfo(id) {
    const lines = [];
    let after = null;
    while (true) {
        const response = await fetch('shopify:admin/api/2025-07/graphql.json', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query, variables: { id, after } }),
        });
        if (!response.ok) throw new Error('Order artwork unavailable');
        const { data, errors } = await response.json();
        const page = data?.order?.lineItems;
        if (errors?.length || !Array.isArray(page?.nodes) || !page.pageInfo) throw new Error('Order artwork unavailable');
        lines.push(...page.nodes);
        if (!page.pageInfo.hasNextPage) return { shop: data.shop?.myshopifyDomain, lines };
        const cursor = page.pageInfo.endCursor;
        if (!cursor || cursor === after) throw new Error('Missing order line cursor');
        after = cursor;
    }
}
  