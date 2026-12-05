import type { LoaderFunctionArgs } from "@remix-run/node";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session } = await authenticate.public.appProxy(request);
  const id = params.id;
  if (!session || !id || !/^[a-f\d]{24}$/i.test(id)) throw new Response("Not found", { status: 404 });

  const setting = await prisma.settings.findFirst({
    where: { id, shop: session.shop, designType: 4 },
    select: { designFile: true, designFileName: true },
  });
  if (!setting?.designFile || !setting.designFileName) throw new Response("Not found", { status: 404 });

  const filename = encodeURIComponent(setting.designFileName).replace(/'/g, "%27");
  return new Response(new Uint8Array(setting.designFile), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="design-template.pdf"; filename*=UTF-8''${filename}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
};