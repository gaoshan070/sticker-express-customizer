import { createReadableStreamFromReadable, type LoaderFunctionArgs } from "@remix-run/node";
import { constants } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";
import { authenticate } from "../shopify.server";

const artworkKeys = new Set(["_custom-pdf", "custom-pdf", "_custom-images", "custom-images"]);
const notFound = () => new Response("Not found", { status: 404 });

export async function loader({ request, params }: LoaderFunctionArgs) {
  const { session, admin } = await authenticate.public.appProxy(request);
  const { filename } = params;
  const lineItemId = new URL(request.url).searchParams.get("lineItemId");
  if (!session || !admin || !lineItemId || !/^gid:\/\/shopify\/LineItem\/[1-9]\d*$/.test(lineItemId) ||
      !filename || Buffer.byteLength(filename) > 255 || !/^[^/\\:?#%\p{Cc}]+\.pdf$/iu.test(filename)) throw notFound();

  const result = await admin.graphql(`#graphql
    query DownloadLineArtwork($id: ID!) {
      node(id: $id) { ... on LineItem { customAttributes { key value } } }
    }`, { variables: { id: lineItemId } });
  const attributes: {key: string; value: string | null}[] | undefined = (await result.json()).data?.node?.customAttributes;
  if (!attributes?.some(({key, value}) => artworkKeys.has(key) && value?.split(",").some(part => part.trim() === filename))) {
    throw notFound();
  }

  const file = await open(join("public", "uploads", filename), constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
    .catch((error: NodeJS.ErrnoException) => {
      if (["ENOENT", "ENOTDIR", "ELOOP"].includes(error.code ?? "")) throw notFound();
      throw error;
    });
  try {
    const info = await file.stat();
    if (!info.isFile()) throw notFound();
    const encoded = encodeURIComponent(filename).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
    const headers = {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="artwork.pdf"; filename*=UTF-8''${encoded}`,
      "Content-Length": String(info.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    };
    if (request.method === "HEAD") {
      await file.close();
      return new Response(null, { headers });
    }
    return new Response(createReadableStreamFromReadable(file.createReadStream()), { headers });
  } catch (error) {
    await file.close();
    throw error;
  }
}