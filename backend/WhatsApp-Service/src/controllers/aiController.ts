import type { Request, Response } from "express";
import { userQueryResponseManager } from "../service/userQueryResponseService";
const ATLAS_SECRET = process.env.MONGO_ATLAS_TRIGGER_SECRET;
export const handleMongoTriggerAI = async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-atlas-signature"];

    if (!signature || signature !== ATLAS_SECRET) {
      console.error("No signature found. unauth access....");
      return res.status(403).json({ error: "Unauthorized req" });
    }
    const document = req.body; // the document sent by mongo trigger
    console.log(`Mondodb Triggered insert response`);

    // send to userQueryResponseService.ts no need for a return type
    const ragLLMReply = await userQueryResponseManager(document);
    res.status(200); // testing
  } catch (error) {
    console.error("Error in atlas trigger", error);
    res.status(500).json({ error: "Internal server error.." });
  }
};

// test trigger
export const testMongoTrigger = async (req: Request, res: Response) => {
  try {
    const document = req.body; // the document sent by mongo trigger
    console.log(
      `Mondodb Triggered insert response\n${JSON.stringify(document)}`
    );

    // send to userQueryResponseService.ts no need for a return type
    const ragLLMReply = await userQueryResponseManager(document);
    res.status(200).json(ragLLMReply);
  } catch (error) {
    console.error("Error in atlas trigger", error);
    res.status(500).json({ error: "Internal server error.." });
  }
};
