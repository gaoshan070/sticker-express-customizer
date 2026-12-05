import { json, type LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { TitleBar } from "@shopify/app-bridge-react";
import {
  BlockStack,
  Card,
  InlineGrid,
  Link,
  Page,
  Text,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import { countOrders } from "../utils/orders.server";
import { count as countSettings } from "../utils/settings.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const [settingsCount, orderCount] = await Promise.all([
    countSettings(session.shop),
    countOrders(session.shop),
  ]);
  return json({ settingsCount, orderCount });
};

export default function Index() {
  const { settingsCount, orderCount } = useLoaderData<typeof loader>();

  return (
    <Page title="Overview">
      <TitleBar title="Sticker Express Customizer" />
      <InlineGrid columns={{ xs: 1, sm: 2 }} gap="400">
        <Card>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">Product settings</Text>
            <Text as="p" variant="headingXl">{settingsCount}</Text>
            <Link url="/app/settings">Manage settings</Link>
          </BlockStack>
        </Card>
        <Card>
          <BlockStack gap="200">
            <Text as="h2" variant="headingMd">Orders</Text>
            <Text as="p" variant="headingXl">{orderCount}</Text>
            <Link url="/app/orders">View orders</Link>
          </BlockStack>
        </Card>
      </InlineGrid>
    </Page>
  );
}
