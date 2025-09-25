import { Model, mongo } from "mongoose";
import type { ParsedMessage } from "../types/message";
import { s3 } from "../config/s3";
import {
  ask_groq,
  build_context,
  embedUserQuery,
  parse_groq_response,
  retriveSimilarTopKEmbedding,
  send_user_response,
} from "../util/userDocumentProcessorLLMWhatsAppReply";
import { formatAdvisoryReplyMessage } from "../util/llmToUserResponseFormatter";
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
const GROQ_LLM_IMAGE_MODEL = process.env.GROQ_LLM_IMAGE_MODEL;
const GROQ_LLM_URL = process.env.GROQ_LLM_URL;
const GROQ_API_KEY_IMAGE = process.env.GROQ_API_KEY_IMAGE;
export const userImageQueryManager = async (mongoDocument: any) => {
  const imageCaption = mongoDocument.caption;
  const userPhoneNumber = mongoDocument.from;
  let imageS3Key: string;
  let imageDownloadUrl: string;
  if (mongoDocument?.s3Key) imageS3Key = mongoDocument.s3Key; // present check Message Model
  console.log(imageCaption);
  console.log(imageS3Key);
  try {
    imageDownloadUrl = s3.presign(imageS3Key, {
      expiresIn: 1800, // 30mins
    });
  } catch (error) {
    console.error("Image url cannot generate...", error);
  }
  let askGroqImage: string;
  if (imageDownloadUrl)
    askGroqImage = await askGroqImageDescription(
      imageDownloadUrl,
      imageCaption
    );
  console.log(imageDownloadUrl);
  console.log(askGroqImage);
  // gorq response for image concatenated with the image caption
  const userCaptionGroqResponseContext = `${imageCaption} ${askGroqImage}`;
  // send to jina for embedding
  const userCaptionQueryGroqResponseEmbedded = await embedUserQuery(
    userCaptionGroqResponseContext
  );
  // retrive from mongodb similar document
  const retriveSimilarUserCaptionQuery = await retriveSimilarTopKEmbedding(
    userCaptionQueryGroqResponseEmbedded,
    5
  );
  // built context based on returned datat from the mongodb query
  const buildContext = build_context(retriveSimilarUserCaptionQuery);
  //again groq api call for final answer
  const askGroqFinalResponse = await ask_groq(
    buildContext,
    userCaptionGroqResponseContext
  );
  // parse the response
  const parseGroqResponse = parse_groq_response(askGroqFinalResponse);
  //console.log(parseGroqResponse);
  // send to whatsapp user
  const formatAdvisoryReply = formatAdvisoryReplyMessage(parseGroqResponse);
  console.log(formatAdvisoryReply);
  await send_user_response(
    formatAdvisoryReply,
    userPhoneNumber
  );
};
/*

curl "https://api.groq.com/openai/v1/chat/completions" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${GROQ_API_KEY}" \
  -d '{
         "messages": [
           {
             "role": "system",
             "content": "You are a Agriculture advisory system. User will provide an Image with caption. Detect the disease or condition in the plant or crop. Return the disease or condition name only with plant name. Do NOT **hallucinate**."
           },
           {
             "role": "user",
             "content": [
               {
                 "type": "text",
                 "text": "My tomato plant looks like this what is the problem ? "
               },
               {
                 "type": "image_url",
                 "image_url": {
                   "url": "'"${IMAGE_DATA_URL}"'"
                 }
               }
             ]
           }
         ],
         "model": "meta-llama/llama-4-maverick-17b-128e-instruct",
         "temperature": 1,
         "max_completion_tokens": 1024,
         "top_p": 1,
         "stream": true,
         "stop": null
       }'
  

*/
const askGroqImageDescription = async (
  imageUrl: string,
  userCaptionText: string
): Promise<string> => {
  const systemPrompt = `You are an Agriculture Advisory System. 
    A farmer will provide:
    - An image of a plant or crop (accessible via AWS S3 presigned URL).
    - A short caption with their query.

    Your task:
    1. Detect the **plant name** (e.g., "Tomato").
    2. Detect the **disease or condition** visible in the plant from the image.
    3. Return the result in the following format:

    <Plant Name> - <Disease/Condition Name>

    Strict rules:
    - If you are not sure, output only: "Unable to determine".
    - Do NOT generate explanations, treatments, or any additional text.
    - Do NOT hallucinate plant names or diseases.
    - Only use information that can be inferred from the image and caption.
`;
  const payload = {
    model: GROQ_LLM_IMAGE_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: [
          { type: "text", text: userCaptionText },
          { type: "image_url", image_url: { url: `${imageUrl}` } },
        ],
      },
    ],
    temperature: 0.8,
    max_completion_tokens: 1024,
    top_p: 1,
    stream: false,
    stop: null,
  };
  const response = await fetch(GROQ_LLM_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY_IMAGE}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Groq API error ${response.statusText}`);
  }
  type GroqResponse = {
    choices: { message: { content: string } }[]; // choice -> array , message obj, content string
  };
  const data = (await response.json()) as GroqResponse;
  return data.choices[0].message.content;
};
