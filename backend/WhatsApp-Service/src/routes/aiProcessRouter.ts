import express from "express";
import {
  handleMongoTriggerAI,
  testMongoTrigger,
} from "../controllers/aiController";
const aiProcessRouter = express.Router();

aiProcessRouter.post("/", handleMongoTriggerAI);
// aiProcessRouter.post("/test", testMongoTrigger); test route

export default aiProcessRouter;
