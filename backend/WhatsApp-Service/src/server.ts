import express from "express";
import { connectDB } from "./config/db";

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 8080;
const startServer = async () => {
  await connectDB(); 
  // only import routes/models DB connection
  const waRouter = (await import("./routes/webhook")).default;
  const aiProcessRouter = (await import("./routes/aiProcessRouter")).default;

  const app = express();
  app.use(express.json());

  app.use("/webhook", waRouter);
  app.use("/ai-processing", aiProcessRouter);

  app.listen(PORT, "0.0.0.0", () =>
    console.log(`Server running on 0.0.0.0:${PORT}`)
  );
};

startServer();
