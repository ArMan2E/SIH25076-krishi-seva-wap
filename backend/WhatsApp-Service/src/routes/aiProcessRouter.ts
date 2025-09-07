import express from "express";
import { handleMongoTriggerAI } from "../controllers/aiController";
const aiProcessRouter = express.Router();

aiProcessRouter.post("/",handleMongoTriggerAI);

export default aiProcessRouter;