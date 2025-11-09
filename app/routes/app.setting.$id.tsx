import { json, redirect } from "@remix-run/node";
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
    Page,
    Text,
    TextField,
    Thumbnail,
    BlockStack,
    PageActions,
    Select,
  } from "@shopify/polaris";
import { ImageIcon } from "@shopify/polaris-icons";
import { getSettingById, createSetting, updateSetting, getAll } from "../utils/settings.server";
import { truncateSync } from "node:fs";

export const loader = async ({request, params}) => {
    const { admin, session } = await authenticate.admin(request); 
    // const allSettings = await getAll(session.shop, admin.graphql);    
    
    if (params.id === "new") {
        console.log("creating a new setting form....");
        return json({            
            imageNum: Number(1),
            designType: Number(1),
        })
    }
    const setting = await getSettingById(params.id, admin.graphql);
    return json(setting);
}

export const action = async ({ request, params }) => {
    const { session } = await authenticate.admin(request);
    const { shop } = session;

    console.log("run setting action...");

    const data = {
        ...Object.fromEntries(await request.formData()),
        shop,
    }

    if (data.action === "delete") {
        //delete the record in settings table
        await prisma.settings.delete({ where : {id: params.id}});
        return redirect("/app");
    }              
    const setting = 
        params.id === "new"
            ? await createSetting(data.shop, data.productId, '0', Number(data.imageNum), data.template, Number(data.designType))
            : await updateSetting(params.id, data.shop, data.productId, '0', Number(data.imageNum), data.template, Number(data.designType));

    return redirect(`/app/settings`);
}

export default function Setting() {    
    const errors = useActionData()?.errors || {};
    const setting = useLoaderData();           

    const [formState, setFormState] = useState(setting);
    const [value, setValue] = useState(setting.productVariantId);
    const [variantOptions, setVariantOptions] = useState([]);
    const [cleanFormState, setCleanFormState] = useState(setting);
    // if( setting.id) {
    //     let existingVariant = { value: setting.productVariantId, label: setting.productVariantName};
    //     variantOptions.push(existingVariant);
    // }
    console.log("initial value", value);
    console.log("initial variant options", variantOptions);
    const isDirty = JSON.stringify(formState) != JSON.stringify(cleanFormState);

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
                    
        if (products) {
          const { images, id, variants, title, handle } = products[0];
        //   setValue(variants[0].id);
        //   variants.forEach((variant) => {

        //     let variantOption = {
        //         value: variant.id,
        //         label: variant.displayName
        //     }
        //     variantOptions.push(variantOption);
        //   });             
          setFormState({
            ...formState,
            productId: id,
            // productVariantId: value,
            // productVariantTitle: variants[0].title,
            // productVariants: variants,
            productTitle: title,
            productHandle: handle,
            productAlt: images[0]?.altText,
            productImage: images[0]?.originalSrc,
          });
        }
    }

    const submit = useSubmit();
    function handleSave() {
        const data = {
            productId: formState.productId || "",
            productVariantId: value || "",                       
            imageNum: Number(formState.imageNum) || Number(1), 
            template: formState.template,   
            designType: Number(formState.designType) || Number(1),        
        };
        setCleanFormState({ ...formState });
        submit(data, { method: "post" });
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
                                    <Button variant="plain" onClick={selectProduct}>
                                    Change product
                                    </Button>
                                ) : null}
                            </InlineStack>
                            {formState.productId ? (
                            <InlineStack blockAlign="center" gap="500">
                                <Thumbnail
                                source={formState.productImage || ImageIcon}
                                alt={formState.productAlt}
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
                                {errors.productId ? (
                                <InlineError
                                    message={errors.productId}
                                    fieldID="myFieldID"
                                />
                                ) : null}
                            </BlockStack>
                            )}
                            {/* [END product] */}  
                            {formState.productId ? (                          
                            <Bleed marginInlineStart="200" marginInlineEnd="200">
                                <Divider />
                            </Bleed>
                            ): null}                            
                            <InlineStack gap="500" align="space-between" blockAlign="start">
                                <TextField
                                    label="No. of Custom Images"
                                    type="number"                                    
                                    value={formState.imageNum}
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
                                    { label: "Rectangle",value: "rect"},
                                    ]}
                                    selected={[formState.template]}
                                    onChange={(template) =>
                                    setFormState({
                                        ...formState,
                                        template: template[0],
                                    })
                                    }
                                    error={errors.template}
                                />                               
                            </InlineStack>

                             <InlineStack gap="500" align="space-between" blockAlign="start">
                                <ChoiceList
                                    title="Custom design type"
                                    choices={[
                                    { label: "All", value: "1" },
                                    { label: "Custom Design", value: "2" },
                                    { label: "Upload Design",value: "3"},
                                    ]}
                                    selected={[formState.designType ? String(formState.designType) : "1"]}
                                    onChange={(designType) =>
                                    setFormState({
                                        ...formState,
                                        designType: designType[0],
                                    })
                                    }
                                    error={errors.designType}
                                />                               
                            </InlineStack>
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
