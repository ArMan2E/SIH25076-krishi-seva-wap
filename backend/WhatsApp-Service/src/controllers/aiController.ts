import type { Request, Response } from "express";
const ATLAS_SECRET = process.env.MONGO_ATLAS_TRIGGER_SECRET;
export const handleMongoTriggerAI = async (req: Request, res: Response) => {
  try {
    const signature = req.headers["x-atlas-signature"];

    if (!signature || signature !== ATLAS_SECRET) {
      console.error("No signature found. unauth access....");
      return res.status(403).json({ error: "Unauthorized req" });
    }
    const document = req.body; // the document sent by mongo trigger
    console.log(`Mondodb Triggered insert response\n${document}`);

    // send to userQueryResponseService.ts no need for a return type
    

  } catch (error) {
    console.error("Error in atlas trigger", error);
    res.status(500).json({ error: "Internal server error.." });
  }
};
