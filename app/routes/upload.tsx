// import type { ActionFunctionArgs } from "@remix-run/node";
// import {
//   json,
//   unstable_composeUploadHandlers as composeUploadHandlers,
//   unstable_createFileUploadHandler as createFileUploadHandler,
//   unstable_createMemoryUploadHandler as createMemoryUploadHandler,
//   unstable_parseMultipartFormData as parseMultipartFormData,
// } from "@remix-run/node";

// export const action = async ({ request }: ActionFunctionArgs) => {
//   const uploadHandler = composeUploadHandlers(
//     createFileUploadHandler({
//       directory: "public/uploads"      
//     }),
//     createMemoryUploadHandler(),
//   );
//   const formData = await parseMultipartFormData(request, uploadHandler);
//   const images = formData.getAll("imgs");
//   const shop = formData.get("shop");
//   // const imagePath = "/apps/api/uploads/";
//   console.log("get "+ images.length + " images ");
//   console.log("starting uploading ..... in upload method");
//   for(let i=0;i<images.length;i++) {
//     console.log(i + " pic is :" + images[i]);
//   }
  
//   if (!images || typeof images === "string") {
//     return json({ error: "something wrong", imgNames: null }, {status: 500});
//   }
//   const imageNames = images.map((image, index) => {
//     const imageName = image.name; 
//     return imageName;
//   })
  
//   //Save image urls to database.
//   return json({ error: null, imgNames: imageNames, code: 200 }, {status: 200});  
// };
import type { ActionFunctionArgs } from "@remix-run/node";
import {
  json,
  unstable_composeUploadHandlers as composeUploadHandlers,
  unstable_createMemoryUploadHandler as createMemoryUploadHandler,
  unstable_parseMultipartFormData as parseMultipartFormData,
  writeAsyncIterableToWritable
} from "@remix-run/node";
import { promises as fs,
  createWriteStream
 } from "fs";
import path from "path";

// 自定义文件上传处理器
const customUploadHandler = async ({ name, data, filename }) => {
  // 只处理文件字段
  if (!filename) {
    return undefined;
  }

  // 创建上传目录
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  try {
    await fs.access(uploadsDir);
  } catch {
    await fs.mkdir(uploadsDir, { recursive: true });
  }

  // 根据字段名决定存储目录
  let targetDir = uploadsDir;


  // 生成唯一文件名
  const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1E9);
  const ext = path.extname(filename);
  const newFilename = `${name}-${uniqueSuffix}${ext}`;
  const filePath = path.join(targetDir, newFilename);

  // 修复：使用 createWriteStream 创建正确的可写流
  return new Promise((resolve, reject) => {
    const writeStream = createWriteStream(filePath);
    
    writeStream.on("finish", async () => {
      try {
        // 获取文件信息
        const stats = await fs.stat(filePath);
        
        resolve(JSON.stringify({
          fieldname: name,
          originalname: filename,
          filename: newFilename,
          path: filePath,
          size: stats.size,
          uploadTime: new Date().toISOString()
        }));
      } catch (error) {
        reject(error);
      }
    });
    
    writeStream.on("error", (error) => {
      reject(error);
    });
    
    // 使用 writeAsyncIterableToWritable 写入数据
    writeAsyncIterableToWritable(data, writeStream).catch(reject);
  });
};

// 组合上传处理器
const uploadHandler = composeUploadHandlers(
  customUploadHandler,
  createMemoryUploadHandler(),
);

export const action = async ({ request }: ActionFunctionArgs) => {
  try {
    // 解析 multipart form data
    const formData = await parseMultipartFormData(request, uploadHandler);

    // 收集处理结果
    const results = {
      success: true,
      message: "Files uploaded successfully",
      data: {
        files: [],
        metadata: {},
        totalImages: 0,
        customerMessage: "",
        uploadTime: new Date().toISOString()
      }
    };

    // 处理上传的文件和元数据
    for (const [key, value] of formData.entries()) {
      if (key.startsWith("metadata_")) {
        // 处理元数据
        const index = key.split("_")[1];
        try {
          results.data.metadata[index] = JSON.parse(value as string);
        } catch (error) {
          console.error(`Failed to parse metadata ${key}:`, error);
          results.data.metadata[index] = value;
        }
      } else if (key.startsWith("original_") || key.startsWith("cropped_")) {
        // 处理文件
        try {
          const fileInfo = JSON.parse(value as string);
          results.data.files.push(fileInfo);
        } catch (error) {
          console.error(`Failed to parse file info for ${key}:`, error);
        }
      } else if (key === "totalImages") {
        results.data.totalImages = parseInt(value as string) || 0;
      } else if (key === "uploadTime") {
        results.data.uploadTime = value as string;
      } else if (key === "customerMessage") {
        results.data.customerMessage = value as string;
      }else if (key === "shop") {
        // 处理店铺信息
        results.data.shop = value as string;
      }
    }

    console.log("Upload completed:", {
      totalFiles: results.data.files.length,
      totalMetadata: Object.keys(results.data.metadata).length,
      customerMessage: results.data.customerMessage,
      shop: results.data.shop
    });

    // 提取图片名称用于返回
    const imageNames = results.data.files.map(file => file.filename);
    console.log("image names "+ imageNames);
    // 返回成功响应
    return json({ 
      error: null, 
      imgNames: imageNames,       
      code: 200,
      data: results.data 
    }, { status: 200 });
    
  } catch (error) {
    console.error("Upload error:", error);
    
    return json({ 
      error: "上传失败: " + (error instanceof Error ? error.message : "未知错误"), 
      imgNames: null 
    }, { status: 500 });
  }
};