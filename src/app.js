import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

export const app = express();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: {
      policy: "cross-origin",
    },
  }),
);

app.use(
  cors({
    origin: "*",
    methods: ["GET"],
    allowedHeaders: ["Content-Type"],
  }),
);

app.use(express.json({ limit: "10kb" }));
app.use(
  rateLimit({
    windowMs: 60_000,
    limit: 60,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message:
          "Whoa there, fledgling. Too many hoots in one minute. Rest your wings and try again soon.",
      },
    },
  }),
);

app.get("/health", (req, res) => {
  res.get("Cache-Control", "no-store");
  res.json({
    status: "awake",
    message: "My eyes are open. My facts are not loaded yet.",
    hint: "Start at GET /health for now.",
  });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({
    error: {
      code: "OWL_DROPPED_THE_MOUSE",
      message: "My talons slipped. The owl is fine; the request is not.",
      hint: "Try again in a moment.",
    },
  });
});
