import express from "express";
import cors from "cors";

import { config } from "./config";
import documentsRouter from "./controllers/documents/documents";
import foldersRouter from "./controllers/folders/folders";
import setupRouter from "./controllers/setup/setup";

const app = express();

app.use(
  cors({
    origin: [
      "http://localhost:5174",
      "http://127.0.0.1:5174",
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ],
    credentials: true,
  }),
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api", documentsRouter);
app.use("/api", foldersRouter);
app.use("/api", setupRouter);

app.listen(config.port, () => {
  console.log(`ReBAC docs API http://localhost:${config.port}`);
});
