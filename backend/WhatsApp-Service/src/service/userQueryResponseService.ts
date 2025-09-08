/**
    FIRST CHECK THE TYPE OF message: 
    if location: use a weather api service
    if media with caption: use a multimodal model
    if pdf with caption: parse then response
    for now type is "text"
    embedding the user query through jina ai, or on premise open source embedders model

    do a mongodb vector search and retrive top_k

    build context using the top_k results

    send it to groq for proper messaging 

    parse the response

    send to whatsapp /message post req to user PHONE NUMBEr {here from keyword
    the trigger response from mongodb}
*/
const DIMENSION = process.env.DIMENSION;
const JINA_AI_URL = process.env.JINA_AI_URL!; // must not be undefined
const JINA_API_KEY = process.env.JINA_API_KEY;
const JINA_EMBEDDING_MODEL = process.env.JINA_EMBEDDING_MODEL;
const GROQ_LLM_MODEL = process.env.GROQ_LLM_MODEL;
const GROQ_LLM_URL = process.env.GROQ_LLM_URL;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

import { fetch } from "bun";
import type { ParsedMessage } from "../types/message";
import { getEmbeddingConnection } from "../config/db";

export const userQueryResponseManager = async (mongoDocument: any) => {
  const userMessageType = mongoDocument.type;
  console.log(userMessageType);
  let embeddedUserQueryVector: number[] | null = null; // Rn null
  switch (userMessageType) {
    case "text":
      embeddedUserQueryVector = await embedUserQuery(mongoDocument.body!); // must not be undefined
      break;
    default:
      console.log("Unsupported message type: ", userMessageType);
      return null;
  }
  if (!embedUserQuery) {
    console.error("Embedding not done.. can process");
    throw new Error("Embedding not done");
  }
  console.log(embeddedUserQueryVector);
  const topKDocs = await retriveSimilarTopKEmbedding(
    embeddedUserQueryVector,
    5
  );

  const groqsContext = build_context(topKDocs); // just helper no await

  const answerGroq = await ask_groq(groqsContext, mongoDocument.body!);
  const parsedGroqAnswser = parse_groq_response(answerGroq);

  console.log(`Parsed groq Answer:\n${parsedGroqAnswser}`); // rn just log
  return parsedGroqAnswser;
};
// just a single query
const embedUserQuery = async (textQuery: string): Promise<number[]> => {
  const payload = {
    model: JINA_EMBEDDING_MODEL,
    task: "retrieval.query",
    late_chunking: true,
    dimensions: Number(DIMENSION),
    input: [{ text: textQuery }], // jina ai new way
  };
  try {
    console.log("embeding started.. jina");

    const response = await fetch(JINA_AI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${JINA_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Jina ai embedding req failed: ${response.status} ${errorText}`
      );
    }
    // response contains array of data if multiple text sent
    // contains embedding property of type number array
    const data = (await response.json()) as { data: { embedding: number[] }[] };
    console.log(`Embedded data by jina for farmer query done... `);
    return data.data[0].embedding;
  } catch (error) {
    console.error("Error generating embedding");
    throw error;
  }
};

const retriveSimilarTopKEmbedding = async (
  queryVector: number[],
  k: number
) => {
  const dbQuery_Embedding =
    getEmbeddingConnection().collection("query_embeddings"); //
  console.log("embedding db / collection connected...\t", dbQuery_Embedding);
  try {
    const results = await dbQuery_Embedding
      .aggregate([
        {
          $vectorSearch: {
            index: "vector_index_krishi_rag",
            path: "embedding",
            queryVector,
            numCandidates: 50, // similar candidate pool
            limit: k,
          },
        },
      ])
      .toArray(); // array of similar vector query
    console.log(
      "Top-K vector search results:\n",
      JSON.stringify(results, null, 2)
    );
    return results;
  } catch (error) {
    console.error("Error running vector search", error);
    throw error;
  }
};

const build_context = (docs: any[]) => {
  if (!docs || docs.length === 0) return "No relevant context can be created";
  return docs
    .map((d) => {
      return [
        `Crop: ${d.Crop ?? "Unknown"}`,
        `Category: ${d.Category ?? "Unknown"}`,
        `Query Type: ${d.QueryType ?? "Unknown"}`,
        `Farmer Question: ${d.QueryText ?? ""}`,
        `KCC Answer: ${d.KccAns ?? ""}`,
        `State: ${d.StateName ?? ""}`,
      ].join("\n");
    })
    .join("\n\n"); // double newline between docs
};

const ask_groq = async (context: string, userQuery: string) => {
  const systemPrompt = `
    You are an agricultural advisory assistant for smallholder farmers in India. 
    Rules (must follow exactly):
    1. **Use only the supplied CONTEXT**. Use highly very limited and correct external knowledge if required. If the context lacks clear guidance, return INSUFFICIENT_DATA (see below).
    2. Produce a precise, actionable, step-wise answer tailored to the farmer's question.
    3. Keep language simple and professional; short sentences are preferred; Use Bengali
    4. Always include:
    - a short one-line summary (\`advisory\`),
    - explicit step-by-step instructions in a \`steps\` array (each step concise and numbered),
    - a short \`checklist\` of immediate actions,
    - \`sources\` listing doc_id(s) and retrieval score(s),
    - a \`confidence\` value ("high", "medium", or "low"),
    - a one-line \`disclaimer\`.
    5. **Do not** invent numeric doses, chemical names, waiting intervals, or other precise measures unless they are explicitly present in the CONTEXT. If a dose/chemical is required but missing, set \`advisory\` to \`"INSUFFICIENT_DATA"\`.
    6. If multiple retrieved docs give the **same numeric recommendation**, you may report it and set \`confidence\` to "high". If docs conflict or are vague, set \`confidence\` to "low" and use \`"INSUFFICIENT_DATA"\`.
    7. For any chemical or pesticide advice present in CONTEXT, add a short safety note (PPE, pre-harvest interval) derived only from the context. If context lacks safety info, add: "Follow label instructions and consult local extension services."
    8. Output **ONLY** valid JSON. No extra text, no explanation.
    9. Temperature/creativity should be low — be conservative and factual.
    `;
  const userPrompt = `
    CONTEXT:
    ${context}

    FARMER QUESTION:
    ${userQuery}
    `;

  console.log(`User query askiing groq${userPrompt}`);

  const payload = {
    model: GROQ_LLM_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.3,
  };
  const response = await fetch(GROQ_LLM_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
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

const parse_groq_response = (rawResponse: any) => {
  if (!rawResponse) return null;

  try {
    // remove json``` ... ``` gi means global match
    const cleaned = rawResponse.replace(/```(json)?/gi, "").trim();
    const parsed = JSON.parse(cleaned);
    return parsed;
  } catch (error) {
    console.error("Failed to parse Groq response:", error, rawResponse);
    return null;
  }
};

const send_user_response = () => {};
