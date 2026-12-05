import { json } from "@remix-run/node";
import { useLoaderData,useNavigate } from "@remix-run/react";
import  {
    Page, IndexTable, Card,Layout, Link,Pagination,
} from "@shopify/polaris";
import { getAll, countOrders } from "../utils/orders.server";
import { authenticate } from "../shopify.server";

export const loader = async ({
    request,
}) => {        
    const { admin, session } = await authenticate.admin(request); 
    
    const url = new URL(request.url)
    let page = url.searchParams.get('page');  
    if (page != null && page !== '') {
      page = Number(page);
    } else {
      page = 1;
    }
    const pageSize = 20;
    const skip = (page-1) * pageSize;
    const total = await countOrders(session.shop);
    const allOrders = await getAll(session.shop, admin.graphql, skip, pageSize);
    
     
    return json({ allOrders: allOrders, total: total, page: page, size: pageSize });
};

const OrderTable = ( { orders }) => {
    return (
      <IndexTable
          resourceName={{
              singular: "Orders",
              plural: "Orders"
          }}
          itemCount={orders.length}
          headings={[
              { title: "Date"},
              { title: "Order ID" },
              { title: "Items"},
              { title: "Status" },  
              { title: "Last Update" },    
              { title: "Action" },            
          ]}
          selectable={false}
          >
          {orders.map((order)=>{            
              return (
                <OrderTableRow key={order.id} order={order} />
              );
          })}
      </IndexTable>
    );
  }
  
  const OrderTableRow = ({ order }) => {
    return (
      <IndexTable.Row id={order.id} position={order.id}>
          <IndexTable.Cell>
            {new Date(order.createdAt).toDateString()}
          </IndexTable.Cell>
          <IndexTable.Cell>
            {order.orderId}
          </IndexTable.Cell>           
          <IndexTable.Cell>
            {order.items}
          </IndexTable.Cell> 
          <IndexTable.Cell>
            {order.status}
          </IndexTable.Cell> 
          <IndexTable.Cell>
            {new Date(order.updatedAt).toDateString()}
          </IndexTable.Cell>   
          <IndexTable.Cell>
            <Link url={`/app/order/${order.id}`}>details</Link>
          </IndexTable.Cell>    
      </IndexTable.Row>
    );
  }

export default function Orders() {
    const { allOrders, total, page, size } = useLoaderData();            
    const navigate = useNavigate();    
    let hasPrevious = false;    
    if (page>1) {
      hasPrevious = true;
    }
    let hasNext = false;
    if (total >= page + size) {
      hasNext = true;
    }
    return (
        <Page>                       
        <Layout>       
          <Layout.Section>
            <Card padding="0">
              { allOrders.length === 0 ? (
                <span>No Data</span>
              ): (
                <OrderTable orders={allOrders} />
              )}                
            </Card>       
            </Layout.Section> 
            <Layout.Section>    
                    { total > size ? (                           
                    <Pagination
                        hasPrevious={hasPrevious}
                        onPrevious={() => {
                          navigate(`/app/orders?page=${page-1}`)
                        }}
                        hasNext={hasNext}
                        onNext={() => {
                          navigate(`/app/orders?page=${page+1}`);
                        }}
                      /> ) : null }
                    </Layout.Section>                        
        </Layout>
    </Page>
    );
}