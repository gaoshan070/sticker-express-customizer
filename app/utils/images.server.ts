import  prisma from '../db.server';
import type { CustomImage } from './types.server';

export const createCustomImage = async (image: CustomImage) => {    
    const newCustomImage = await prisma.customImage.create({
        data: {
            shop: image.shop,
            productId: image.productId,
            cookieId: image.cookieId,
            images: image.images
        },
    })
    return { id: newCustomImage.id, images: image.images}
}

export const getCustomImageByCookieIdAndShop =async (cookieId:string, shop: string) => {
    return prisma.customImage.findMany({
        where: {
            shop: shop,
            cookieId: cookieId
        }
    })
}