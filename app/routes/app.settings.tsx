import { json } from "@remix-run/node";
import { useLoaderData, useNavigate } from "@remix-run/react";
import  {
    Page, IndexTable, Thumbnail, Card, EmptyState,Layout,Link,Pagination
} from "@shopify/polaris";
import { getAll, count } from "../utils/settings.server";
import { authenticate } from "../shopify.server";
import { ImageIcon } from "@shopify/polaris-icons";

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
    console.log("setting page", page);
    const total = await count(session.shop);
    const allSettings = await getAll(session.shop, admin.graphql, skip, pageSize);             
    return json({ allSettings: allSettings, total: total, page: page, size: pageSize });
};

const EmptySettingState = ({ onAction }) => {
  return (
      <EmptyState
        heading="Set up your customizable products"
        action={{
          content: "Create customizable product",
          onAction,
        }}
        image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
      >
        <p>Allow customers to set up customizable products.</p>
      </EmptyState>
    );
  }

const SettingTable = ( { settings }) => {
  return (
    <IndexTable
        resourceName={{
            singular: "Setting",
            plural: "Settings"
        }}
        itemCount={settings.length}
        headings={[
            { title: "Thumbnail"},
            { title: "Product" },
            // { title: "Variant" },
            { title: "Customisation" },
            { title: "Date created" },
            { title: "Action" },            
        ]}
        selectable={false}
        >
        {settings.map((setting)=>{            
            return (
              <SettingTableRow key={setting.id} setting={setting} />
            );
        })}
    </IndexTable>
  );
}

const SettingTableRow = ({ setting }) => {
  return (
    <IndexTable.Row id={setting.id} position={setting.id}>
        <IndexTable.Cell>
          <Thumbnail
            source={setting.productImage || ImageIcon}
            alt={setting.productTitle}
            size="small"
          />
        </IndexTable.Cell>
        <IndexTable.Cell>
          {setting.productTitle}
        </IndexTable.Cell>   
        {/* <IndexTable.Cell>
          {setting.productVariantName}
        </IndexTable.Cell>            */}
        <IndexTable.Cell>
          {setting.designType === 4 ? "Download design (PDF)" : `${setting.imageNum} custom image${setting.imageNum === 1 ? "" : "s"}`}
        </IndexTable.Cell> 
        <IndexTable.Cell>
          {new Date(setting.createdAt).toDateString()}
        </IndexTable.Cell> 
        <IndexTable.Cell>
          <Link url={`/app/setting/${setting.id}`}>Edit</Link>
        </IndexTable.Cell>    
    </IndexTable.Row>
  );
}
export default function Settings() {
    const { allSettings, total, page, size } = useLoaderData();        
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
                <ui-title-bar title="Customizable Products">
                  <button variant="primary" onClick={() => navigate("/app/setting/new")}>
                    Add Customizable Product
                  </button>
                </ui-title-bar>
                <Layout>       
                  <Layout.Section>
                    <Card padding="0">
                      { allSettings.length === 0 ? (
                        <EmptySettingState onAction={()=> navigate("/app/setting/new")} />
                      ): (
                        <SettingTable settings={allSettings} />
                      )}                            
                    </Card>       
                    </Layout.Section>  
                    <Layout.Section>    
                    { total > size ? (                           
                    <Pagination
                        hasPrevious={hasPrevious}
                        onPrevious={() => {
                          navigate(`/app/settings?page=${page-1}`)
                        }}
                        hasNext={hasNext}
                        onNext={() => {
                          navigate(`/app/settings?page=${page+1}`);
                        }}
                      /> ) : null }
                    </Layout.Section>                    
                </Layout>
            </Page>
        );

}