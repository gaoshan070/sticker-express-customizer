import {
    json, redirect, type ActionFunctionArgs, type LoaderFunctionArgs,
    unstable_createMemoryUploadHandler as memoryUploadHandler,
    unstable_parseMultipartFormData as parseMultipart,
} from "@remix-run/node";
import type { Prisma } from "@prisma/client";
// import invariant from "tiny-invariant";
import { 
    useActionData, 
    useLoaderData, 
    useNavigate, 
    useNavigation, 
    useSubmit 
} from "@remix-run/react";

import prisma from "../db.server";
import { authenticate } from "../shopify.server";
import { useState } from "react";
import {
    Card,
    Bleed,
    Button,
    ChoiceList,
    Divider,    
    InlineStack,
    InlineError,
    Layout,
    Link,
    Page,
    Text,
    TextField,
    Thumbnail,
    BlockStack,
    PageActions,
  } from "@shopify/polaris";
import { ImageIcon } from "@shopify/polaris-icons";
import { maxImages } from "../utils/artwork-limits.json";
import { getSettingById } from "../utils/settings.server";

type SettingForm = {
    id?: string; productId?: string; productTitle?: string; productAlt?: string | null; productImage?: string | null;
    imageNum: number | string; designType: number | string; template?: string | null; designFileName?: string | null;
};

export const loader = async ({request, params}: LoaderFunctionArgs) => {
    const { admin, session } = await authenticate.admin(request); 
    // const allSettings = await getAll(session.shop, admin.graphql);    
    
    if (params.id === "new") {
        console.log("creating a new setting form....");
        return json<SettingForm>({
            imageNum: Number(1),
            designType: Number(1),
        })
    }
    const setting = await getSettingById(params.id, session.shop, admin.graphql);
    return json<SettingForm>(setting);
}

const pdfLimit = 10 * 1024 * 1024;
const pdfError = "Choose a PDF file of 10 MiB or less.";
const fieldError = (field: string, message: string, existingId?: string) =>
    json({ errors: { [field]: message }, existingId }, { status: existingId ? 409 : 400 });

async function readSettingForm(request: Request) {
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) return request.formData();
    const fields = new Set(["action", "productId", "imageNum", "template", "designType", "designFile"]);
    const readFile = memoryUploadHandler({ maxPartSize: pdfLimit });
    const readText = memoryUploadHandler({ maxPartSize: 1024 });
    return parseMultipart(request, async part => {
        if (!fields.delete(part.name)) return;
        if (part.name === "designFile") return part.filename ? readFile(part) : undefined;
        if (!part.filename) return readText(part);
    });
}

export const action = async ({ request, params }: ActionFunctionArgs) => {
    const { session } = await authenticate.admin(request);
    const { shop } = session;
    const id = params.id;
    if (!id || (id !== "new" && !/^[a-f\d]{24}$/i.test(id))) throw new Response("Not found", { status: 404 });
    let form: FormData;
    try {
        form = await readSettingForm(request);
    } catch {
        return fieldError("designFile", pdfError);
    }
    if (form.get("action") === "delete" && id !== "new") {
        await prisma.settings.deleteMany({ where: { id, shop } });
        return redirect("/app");
    }
    const productId = String(form.get("productId") ?? "");
    const designType = Number(form.get("designType"));
    if (!/^gid:\/\/shopify\/Product\/\d+$/.test(productId)) return fieldError("productId", "Select a product.");
    if (![1, 2, 3, 4].includes(designType)) return fieldError("designType", "Choose a design type.");
    const downloadOnly = designType === 4;
    const template = downloadOnly ? null : String(form.get("template") ?? "");
    if (template !== null && !["circle", "heart", "square", "rectangle"].includes(template)) {
        return fieldError("template", "Choose a template");
    }
    const imageNum = downloadOnly ? 1 : Number(form.get("imageNum"));
    if (!Number.isSafeInteger(imageNum) || imageNum < 1 || imageNum > maxImages) return fieldError("imageNum", `Enter between 1 and ${maxImages} images.`);

    const file = form.get("designFile");
    let uploaded: Pick<Prisma.SettingsCreateInput, "designFile" | "designFileName"> | undefined;
    if (downloadOnly && file !== null) {
        if (typeof file === "string" || !/\.pdf$/i.test(file.name) || !file.size || file.size > pdfLimit ||
            await file.slice(0, 5).text() !== "%PDF-") return fieldError("designFile", pdfError);
        const stem = file.name.split(/[\\/]/).pop()!.slice(0, -4).replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 120).trim();
        uploaded = { designFile: new Uint8Array(await file.arrayBuffer()), designFileName: `${stem || "design-template"}.pdf` };
    }
    const keepFile = downloadOnly && !uploaded;
    const data = { shop, productId, productVariantId: "0", designType, template, imageNum,
        ...(downloadOnly ? uploaded : { designFile: null, designFileName: null }) };
    if (id === "new") {
        if (keepFile) return fieldError("designFile", pdfError);
        const existing = await prisma.settings.findFirst({ where: { shop, productId }, select: { id: true } });
        if (existing) return fieldError("productId", "This product already has settings.", existing.id);
        await prisma.settings.create({ data, select: { id: true } });
    } else {
        const { count } = await prisma.settings.updateMany({
            where: { id, shop, ...(keepFile ? { designType: 4, designFileName: { not: null } } : {}) }, data,
        });
        if (!count && keepFile) return fieldError("designFile", pdfError);
        if (!count) throw new Response("Not found", { status: 404 });
    }
    return redirect("/app/settings");
}

export default function Setting() {    
    const feedback = useActionData<typeof action>();
    const errors = feedback?.errors || {};
    const setting = useLoaderData<typeof loader>();

    const [formState, setFormState] = useState(setting);
    const [designFile, setDesignFile] = useState<File | null>(null);
    const downloadOnly = Number(formState.designType) === 4;
    const isDirty = Boolean(designFile) || JSON.stringify(formState) !== JSON.stringify(setting);

    const nav = useNavigation();
    const isSaving = nav.state === "submitting" && nav.formData?.get("action") !== "delete";
    const isDeleting = nav.state === "submitting" && nav.formData?.get("action") === "delete";

    const navigate = useNavigate();

    async function selectProduct() {          

        const products = await window.shopify.resourcePicker({
          type: "product",
          action: "select", // customized action verb, either 'select' or 'add',
          options: {
            select: 1, //only 1 item can be selected
          },
          filter: {
            variants: true,                         
          },
        });
                    
                if (products?.length) {
                    const { images, id, title } = products[0];
          setFormState({
            ...formState,
            productId: id,
            productTitle: title,
            productAlt: images[0]?.altText,
            productImage: images[0]?.originalSrc,
          });
        }
    }

    const submit = useSubmit();
    function handleSave() {
        const data = new FormData();
        data.set("productId", formState.productId || "");
        data.set("designType", String(formState.designType));
        if (downloadOnly) {
            if (designFile) data.set("designFile", designFile);
        } else {
            data.set("imageNum", String(formState.imageNum));
            data.set("template", formState.template || "");
        }
        submit(data, { method: "post", encType: "multipart/form-data" });
    }   

    return (
        <Page>
            <ui-title-bar title={setting.id ? "Edit customizable product" : "Create new customizable product"}>
                <button variant="breadcrumb" onClick={() => navigate("/app")}>
                    Customizable Products
                </button>
            </ui-title-bar>
            <Layout>
                <Layout.Section>
                    <Card>
                        <BlockStack gap="500">
                            {/* [START product] */}
                            <InlineStack align="space-between">
                                <Text as={"h2"} variant="headingLg">
                                    Product
                                </Text>
                                {formState.productId && setting.id==null ? (
                                    <Button id="select-product" variant="plain" onClick={selectProduct}>
                                    Change product
                                    </Button>
                                ) : null}
                            </InlineStack>
                            {formState.productId ? (
                            <InlineStack blockAlign="center" gap="500">
                                <Thumbnail
                                source={formState.productImage || ImageIcon}
                                alt={formState.productAlt || formState.productTitle || "Product"}
                                />
                                <Text as="span" variant="headingMd" fontWeight="semibold">
                                {formState.productTitle}
                                </Text>
                                {/* <Text as="span" variant="headingMd" fontWeight="semibold">
                                {formState.productVariantTitle}
                                </Text> */}
                            </InlineStack>
                            ) : (
                            <BlockStack gap="200">
                                <Button onClick={selectProduct} id="select-product">
                                Select product
                                </Button>
                            </BlockStack>
                            )}
                            {errors.productId && <InlineError message={errors.productId} fieldID="select-product" />}
                            {feedback?.existingId && <Link url={`/app/setting/${feedback.existingId}`}>Edit existing settings</Link>}
                            {/* [END product] */}  
                            {formState.productId ? (                          
                            <Bleed marginInlineStart="200" marginInlineEnd="200">
                                <Divider />
                            </Bleed>
                            ): null}                            
                            <ChoiceList
                                title="Custom design type"
                                choices={[
                                    { label: "All", value: "1" },
                                    { label: "Custom Design", value: "2" },
                                    { label: "Upload Design", value: "3" },
                                    { label: "Download design", value: "4" },
                                ]}
                                selected={[String(formState.designType)]}
                                onChange={([designType]) => {
                                    setFormState({ ...formState, designType });
                                    setDesignFile(null);
                                }}
                                error={errors.designType}
                            />
                            {downloadOnly ? (
                                <BlockStack gap="200">
                                    <label htmlFor="designFile">Design template (PDF)</label>
                                    <input id="designFile" type="file" accept=".pdf,application/pdf"
                                        aria-invalid={Boolean(errors.designFile)}
                                        aria-describedby={errors.designFile ? "design-file-help designFileError" : "design-file-help"}
                                        onChange={event => setDesignFile(event.currentTarget.files?.[0] ?? null)} />
                                    <Text as="p" id="design-file-help" variant="bodyMd" tone="subdued">
                                        {setting.designFileName ? `Current file: ${setting.designFileName}. ` : ""}Maximum 10 MiB.
                                    </Text>
                                    {errors.designFile && <InlineError fieldID="designFile" message={errors.designFile} />}
                                </BlockStack>
                            ) : (<>
                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <TextField
                                    label="No. of Custom Images"
                                    type="number"                                    
                                    autoComplete="off"
                                    min={1}
                                    max={maxImages}
                                    value={String(formState.imageNum)}
                                    error={errors.imageNum}
                                    onChange={(num) => 
                                        setFormState({
                                            ...formState,
                                            imageNum: num
                                        })
                                    }                                    
                                    />                              
                            </InlineStack>
                            
                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <ChoiceList
                                    title="Custom template"
                                    choices={[
                                    { label: "Round", value: "circle" },
                                    { label: "Heart", value: "heart" },
                                    { label: "Square",value: "square"},
                                    { label: "Rectangle",value: "rectangle"},
                                    ]}
                                    selected={formState.template ? [formState.template] : []}
                                    onChange={(template) =>
                                    setFormState({
                                        ...formState,
                                        template: template[0],
                                    })
                                    }
                                    error={errors.template}
                                />                               
                            </InlineStack>

                            </>)}
                        </BlockStack>
                    </Card>
                </Layout.Section>

                 {/* [START actions] */}
                <Layout.Section>
                <PageActions
                    secondaryActions={[
                    {
                        content: "Delete",
                        loading: isDeleting,
                        disabled: !setting.id || !setting || isSaving || isDeleting,
                        destructive: true,
                        outline: true,
                        onAction: () =>
                        submit({ action: "delete" }, { method: "post" }),
                    },
                    ]}
                    primaryAction={{
                    content: "Save",
                    loading: isSaving,
                    disabled: !isDirty || isSaving || isDeleting,
                    onAction: handleSave,
                    }}
                />
                </Layout.Section>
                {/* [END actions] */}
            </Layout>
        </Page>
    );
}
