import { mongo } from "mongoose";
import type { ParsedMessage } from "../types/message";
import { s3 } from "../config/s3";
/*

json mongo db structure for image/ video and document files 

{
  "_id": {
    "$oid": "68bdd33d796b0dfd87b226a6"
  },
  "waMessageId": "wamid.HBgMOTE4MDEzNDc4Njk2FQIAEhggODkyMTJENjgxRjdCNEY3MkQ5RjAyRjRCNTk3QzI0RUQA",
  "from": "91xxxxxxx",
  "type": "image",
  "caption": "Query about aws vpc",---------NEED THIS ONE too
  "mimeType": "image/jpeg",
  "mediaId": "779784554963021",
  "s3Key": "media/779784554963021.jpeg",------------ NEED THIS ONE
  "sha256": "hXJEslISkb+18q24RQ3htWmEVx6Yh5m6Rl3f0fgDfyU=",
  "timestamp": {
    "$date": "2025-09-07T18:47:21.000Z"
  },
  "raw": {
    "from": "91xxxxxx",
    "id": "wamid.HBgMOTE4MDEzNDc4Njk2FQIAEhggODkyMTJENjgxRjdCNEY3MkQ5RjAyRjRCNTk3QzI0RUQA",
    "timestamp": "1757270841",
    "type": "image",
    "image": {
      "caption": "Query about aws vpc",
      "mime_type": "image/jpeg",
      "sha256": "hXJEslISkb+18q24RQ3htWmEVx6Yh5m6Rl3f0fgDfyU=",
      "id": "779784554963021"
    }
  },
  "createdAt": {
    "$date": "2025-09-07T18:47:25.604Z"
  },
  "updatedAt": {
    "$date": "2025-09-07T18:47:25.604Z"
  },
  "__v": 0
}



*/
export const userImageQueryManager = async (mongoDocument: any) => {
  const imageCaption = mongoDocument.caption;
  let imageS3Key: string;
  if (mongoDocument?.s3Key) imageS3Key = mongoDocument.s3Key; // present check Message Model
  const imageDownloadUrl = s3.presign(imageS3Key, {
    expiresIn: 1800, // 30mins
  });
  console.log(imageDownloadUrl);
  console.log(imageCaption);
};
