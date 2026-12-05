import type { ActionFunctionArgs } from "@remix-run/node";
import {
  json,
  unstable_createFileUploadHandler as createFileUploadHandler,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  unstable_parseMultipartFormData as parseMultipartFormData,
} from "@remix-run/node";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { authenticate } from "../shopify.server";
import { maxImages } from "../utils/artwork-limits.json";
import { getProductSettingByFront } from "../utils/settings.server";

const EXT = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["application/pdf", ".pdf"],
]);
const IMAGE_FIELD = /^(?:original|cropped)_(0|[1-9]\d?)$/;
const directory = "public/uploads";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.public.appProxy(request);
  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId");
  const productVariantId = searchParams.get("productVariantId");
  if (!productId || !/^gid:\/\/shopify\/Product\/\d+$/.test(productId)) {
    return json({ error: "A product is required", imgNames: null }, { status: 400 });
  }
  if (productVariantId !== null && !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(productVariantId)) {
    return json({ error: "Invalid product variant", imgNames: null }, { status: 400 });
  }
  const setting = session && await getProductSettingByFront(session.shop, productId, productVariantId);
  if (!setting || ![1, 2, 3].includes(setting.designType)) {
    return json({ error: "This product does not accept uploads", imgNames: null }, { status: 403 });
  }

  const imageLimit = Math.min(setting.imageNum, maxImages);
  const stored = new Map<string, string>();
  const writeFile = createFileUploadHandler({
    directory, maxPartSize: 20 * 1024 * 1024,
    file: ({ name, contentType }) => {
      const filename = `${name}-${randomUUID()}${EXT.get(contentType)}`;
      stored.set(name, filename);
      return filename;
    },
  });
  const readText = createMemoryUploadHandler({ maxPartSize: 16 * 1024 });

  try {
    const formData = await parseMultipartFormData(request, async part => {
      const { name, filename, contentType } = part;
      if (!filename) {
        if (name === "totalImages" || name === "customerMessage") return readText(part);
        return;
      }
      const index = IMAGE_FIELD.exec(name)?.[1];
      const valid = name === "original_pdf"
        ? stored.size === 0 && contentType === "application/pdf"
        : index !== undefined && Number(index) < imageLimit && !stored.has("original_pdf") &&
          (contentType === "image/png" || contentType === "image/jpeg");
      if (!valid || stored.has(name)) throw new Error("Unexpected artwork file");
      const file = await writeFile(part);
      if (!file || typeof file === "string" || !file.size) throw new Error("Empty artwork file");
      stored.set(name, file.name);
    });
    if (stored.has("original_pdf")) {
      if (formData.has("totalImages")) throw new Error("Expected image pairs, not a PDF");
    } else {
      const count = Number(formData.get("totalImages"));
      if (formData.getAll("totalImages").length !== 1 || !Number.isSafeInteger(count) || count < 1 ||
          count > imageLimit || stored.size !== count * 2) throw new Error("Incomplete artwork batch");
      for (let index = 0; index < count; index++) {
        if (!stored.has(`original_${index}`) || !stored.has(`cropped_${index}`)) throw new Error("Missing artwork pair");
      }
    }
    return json({
      error: null,
      imgNames: [...stored.values()],
      data: { customerMessage: formData.get("customerMessage") ?? "" },
    });
  } catch (error) {
    await Promise.all([...stored.values()].map(filename => rm(join(directory, filename), { force: true })));
    console.error("Upload failed:", error instanceof Error ? error.message : error);
    return json({ error: "Upload failed", imgNames: null }, { status: 400 });
  }
};