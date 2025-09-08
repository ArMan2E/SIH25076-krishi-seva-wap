import mongoose from "mongoose";

const KRISHI_WA_DB = process.env.MONGO_URI_DB_KRISHI || "krishi";
const MONGO_DB_EMBEDDING = process.env.MONGO_URI_DB_EMBEDDING || "krishi_rag_embeddings";

// kind of cache
let waConnection: mongoose.Connection;
let embeddingConnection: mongoose.Connection;

export async function connectDB() {
  if (!KRISHI_WA_DB || !MONGO_DB_EMBEDDING) {
    throw new Error("MONGO_URI is not in env...");
  }

  if (!waConnection) {
    waConnection = await mongoose
      .createConnection(`${KRISHI_WA_DB}`, {
        maxPoolSize: 10,
      })
      .asPromise();
    console.log("Connected to krishi db...");
  }

  if (!embeddingConnection) {
    embeddingConnection = await mongoose
      .createConnection(`${MONGO_DB_EMBEDDING}`, {
        maxPoolSize: 10,
      })
      .asPromise();
    console.log("COnnected to embeddings db");
  }
}

// getter to get the connection , highly coupled
export function getWAConnection() {
  if (!waConnection) throw new Error("WA DB not connected yet");
  return waConnection;
}

export function getEmbeddingConnection() {
  if (!embeddingConnection) throw new Error("Embedding DB not connected yet");
  return embeddingConnection;
}
