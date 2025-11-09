import { log } from 'node:console';
import  prisma from '../db.server';

export async function getProductSettingByFront(shop, productId, productVariantId) {    
  console.log("product id is " + productId + ", variant id is " + productVariantId)
  log("product id is " + productId + ", variant id is " + productVariantId)
  // if (productVariantId === null || productVariantId === '') {    
  //   const setting = await prisma.settings.findFirst({
  //     where: {
  //         shop: shop,
  //         productId: productId            
  //     }
  //   });
  //   return setting; 
  // } else {
  //   const setting = await prisma.settings.findFirst({
  //     where: {
  //         shop: shop,
  //         productId: productId, 
  //         productVariantId: productVariantId            
  //     }
  //   });
  //   return setting;
  // }
  const setting = await prisma.settings.findFirst({
      where: {
          shop: shop,
          productId: productId            
      }
    });
    return setting; 
  
}

export async function getProductSetting(shop, productId, productVariantId, graphql) {    
    // if (productVariantId === null || productVariantId === '') {
    //   const setting = await prisma.settings.findFirst({
    //     where: {
    //         shop: shop,
    //         productId: productId            
    //     }
    //   });
    //   return setting; 
    // } else {
    //   const setting = await prisma.settings.findFirst({
    //     where: {
    //         shop: shop,
    //         productId: productId, 
    //         productVariantId: productVariantId            
    //     }
    //   });
    //   // return supplementVariantSetting(setting, graphql);
    //   return setting;
    // }
    const setting = await prisma.settings.findFirst({
        where: {
            shop: shop,
            productId: productId            
        }
      });
      return setting; 
    
}

export const createSetting = async (shop: string, productId: string, 
                        productVariantId: string,imageNum: number, template: string, designType:number) => {  
  await prisma.settings.create({
    data: {      
      shop,
      productId,
      productVariantId,      
      imageNum,
      template,  
      designType,
    },
  })
}

export const updateSetting = async (id:string, shop: string, productId: string, 
  productVariantId: string, imageNum: number, template: string, designType:number) => {
  console.log("updating setting id:", id);
  console.log("updating type :", designType);
  await prisma.settings.update({
    where: {id: id },
    data: {      
      shop,
      productId,
      productVariantId,
      imageNum,
      template,
      designType,
    }    
  })
}

export async function getAll(shop, graphql,page=0, pageSize=1) {
    const settings = await prisma.settings.findMany({
        where: { shop: shop },
        orderBy: {id: "desc"}, 
        skip: page,
        take: pageSize       
    });
    if (settings.length === 0) return [];

   return Promise.all(
    settings.map( async (setting) => {
      let newSetting = await supplementSetting(setting, graphql);
      // return await supplementVariantSetting(newSetting, graphql);
      return newSetting;
    })
   );
}

export async function count(shop) {
  const count = await prisma.settings.count({
      where: { shop: shop }                  
  });
  return count;
}

export async function getSettingById(id, graphql) {
    const setting = await prisma.settings.findUnique({
        where: {id : id}
    });
    let newSetting = await supplementSetting(setting, graphql);
    return newSetting;
    // return supplementVariantSetting(newSetting, graphql);    
}

async function supplementSetting(setting, graphql) {        
    const response = await graphql(
        `
          query supplementSetting($id: ID!) {
            product(id: $id) {
              title
              images(first: 1) {
                nodes {
                  altText
                  url
                }
              }
            }
          }
        `,
        {
          variables: {
            id: setting.productId,
          },
        }
      );
      const {
        data: { product },
      } = await response.json();

      return {
        ...setting,        
        productTitle: product?.title,
        productImage: product?.images?.nodes[0]?.url,
        productAlt: product?.images?.nodes[0]?.altText,               
      };
}

async function supplementVariantSetting(setting, graphql) {      
  const response = await graphql(
      `
        query supplementVariantSetting($id: ID!) {
          productVariant(id: $id) {
            id
            title
            displayName    
          }
        }
      `,
      {
        variables: {
          id: setting.productVariantId,
        },
      }
    );
    const {
      data: { productVariant },
    } = await response.json();

    return {
      ...setting,              
      productVariantName: productVariant?.displayName            
    };
}