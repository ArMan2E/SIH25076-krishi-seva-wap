import { getEmbeddingConnection } from "../config/db";

const DIMENSION = process.env.DIMENSION;
const JINA_AI_URL = process.env.JINA_AI_URL!; // must not be undefined
const JINA_API_KEY = process.env.JINA_API_KEY;
const JINA_EMBEDDING_MODEL = process.env.JINA_EMBEDDING_MODEL;
const GROQ_LLM_MODEL = process.env.GROQ_LLM_MODEL;
const GROQ_LLM_URL = process.env.GROQ_LLM_URL;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const PHONE_NO_ID = process.env.PHONE_NO_ID;
const WA_TOKEN = process.env.WA_TOKEN;
const WA_BASE_URL = process.env.WA_BASE_URL || "https://graph.facebook.com";
const WA_GRAPH_VERSION = process.env.WA_GRAPH_VERSION || "v23.0";
const WA_RESPONSE_URL = `${WA_BASE_URL}/${WA_GRAPH_VERSION}`;
// just a single query
export const embedUserQuery = async (textQuery: string): Promise<number[]> => {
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

export const retriveSimilarTopKEmbedding = async (
  queryVector: number[],
  k: number
) => {
  const dbQuery_Embedding =
    getEmbeddingConnection().collection("query_embeddings"); //
  //console.log("embedding db / collection connected...\t", dbQuery_Embedding);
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
    console.log("Top-K vector search results: received....");
    return results;
  } catch (error) {
    console.error("Error running vector search", error);
    throw error;
  }
};

export const build_context = (docs: any[]) => {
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

export const ask_groq = async (context: string, userQuery: string) => {
  const systemPrompt = `
    You are an agricultural advisory assistant for smallholder farmers in India. 
    Rules (must follow exactly):
    1. **Use only the supplied CONTEXT**. Use highly very limited and correct external knowledge if required. If the context lacks clear guidance, return INSUFFICIENT_DATA (see below).
    2. Produce a precise, actionable, step-wise answer tailored to the farmer's question.
    3. Keep language simple and professional; short sentences are preferred; Respond in the main language of the user query. If most of the query is in another language, reply in that language, even if some English words appear. Always use English for JSON keys.
    4. Always include:
    - a short one-line summary (\`advisory\`),
    - explicit step-by-step instructions in a \`steps\` array (each step concise and numbered),
    - a short \`checklist\` of immediate actions,
    - \`sources\` listing doc_id(s) and retrieval score(s),
    - a \`confidence\` value ("high", "medium", or "low"),
    - a one-line \`disclaimer\`.
    5. Use this JSON structure // {
    "advisory": 
    "steps": [
      {
        "number": 1,
        "description": 
      },
      {
        "number": 2,
        "description": 
      },
      {
        "number": 
        "description": 
      }
    ],
    "checklist": [  ],
    "sources": [
      {
        "doc_id": 
        "retrieval_score":
      }
    ],
    "confidence": "",
    "disclaimer": 
  }
    6. **Do not** invent numeric doses, chemical names, waiting intervals, or other precise measures unless they are explicitly present in the CONTEXT. If a dose/chemical is required but missing, set \`advisory\` to \`"INSUFFICIENT_DATA"\`.
    7. If multiple retrieved docs give the **same numeric recommendation**, you may report it and set \`confidence\` to "high". If docs conflict or are vague, set \`confidence\` to "low" and use \`"INSUFFICIENT_DATA"\`.
    8. For any chemical or pesticide advice present in CONTEXT, add a short safety note (PPE, pre-harvest interval) derived only from the context. If context lacks safety info, add: "Follow label instructions and consult local extension services."
    9. Output **ONLY** valid JSON. No extra text, no explanation.
    10. Temperature/creativity should be low — be conservative and factual.
    11. NEVER EXCEED 3500 characters.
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

export const parse_groq_response = (rawResponse: any) => {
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

export const send_user_response = async (
  userResponse: any,
  userPhoneNumber: string,
  // userMessageType: string
) => {
  //https://developers.facebook.com/docs/whatsapp/cloud-api/messages/text-messages
  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: userPhoneNumber,
    type: "text",
    text: {
      body: userResponse,
    },
  };
  // various types but rn limit it to text only
  // /messages endpoint
  //console.log(`the url:\n${WA_RESPONSE_URL}/${PHONE_NO_ID}/messages`);
  try {
    const response = await fetch(`${WA_RESPONSE_URL}/${PHONE_NO_ID}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${WA_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    console.log("WA API response:", data);
  } catch (error) {
    console.error("WA API error:", error);
    throw error;
  }
};
