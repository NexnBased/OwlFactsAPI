import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const API = "The Owl's Own Facts";
const FACTS_PATH = new URL("../data/facts.json", import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

function loadRawFacts() {
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(FACTS_PATH, "utf8"));
  } catch (err) {
    throw new Error(
      `Cannot read facts file at ${FACTS_PATH.pathname}: ${err.message}`,
    );
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`Facts file must be a JSON array. Got ${typeof parsed}.`);
  }
  if (parsed.length === 0) {
    throw new Error("Facts file is empty. The owl has nothing to hoot.");
  }
  return parsed;
}

function normalizeFacts(raw) {
  const seen = new Set();
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const item = raw[i];
    const autoId = `owl-${String(i + 1).padStart(3, "0")}`;

    let entry;
    if (typeof item === "string") {
      entry = { id: autoId, fact: item.trim() };
    } else if (
      item &&
      typeof item === "object" &&
      typeof item.fact === "string"
    ) {
      entry = {
        id: item.id ? String(item.id) : autoId,
        fact: item.fact.trim(),
      };
      if (item.category !== undefined) entry.category = String(item.category);
      if (Array.isArray(item.sources)) entry.sources = item.sources.map(String);
    } else {
      throw new Error(`Fact at index ${i} is not a string or { fact } object.`);
    }

    if (!entry.fact) throw new Error(`Fact at index ${i} is empty.`);
    if (seen.has(entry.fact)) {
      console.warn(`Duplicate fact at index ${i} (${entry.id}) — skipped.`);
      continue;
    }
    seen.add(entry.fact);
    out.push(entry);
  }
  return out;
}

const facts = normalizeFacts(loadRawFacts());
const factById = new Map(facts.map((f) => [f.id, f]));

function canonicalId(raw) {
  const s = String(raw).trim();
  const m = /^(?:owl-)?0*(\d+)$/i.exec(s);
  if (m) return `owl-${String(Number(m[1])).padStart(3, "0")}`;
  return s;
}

function pickRandom(arr, n) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

export const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({ origin: "*", methods: ["GET"], allowedHeaders: ["Content-Type"] }),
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

const cache = (res, seconds = 300) =>
  res.set(
    "Cache-Control",
    `public, max-age=${seconds}, stale-while-revalidate=86400`,
  );

function badRequest(res, code, message, hint) {
  return res.status(400).json({ error: { code, message, hint } });
}

function intParam(value, fallback, min, max) {
  if (value === undefined) return { ok: true, value: fallback };
  if (!/^\d+$/.test(String(value))) return { ok: false };
  const n = Number(value);
  if (n < min || n > max) return { ok: false };
  return { ok: true, value: n };
}

app.use((req, res, next) => {
  if (req.path.includes("//")) {
    const clean = req.path.replace(/\/{2,}/g, "/");
    const qs = req.originalUrl.includes("?")
      ? req.originalUrl.slice(req.originalUrl.indexOf("?"))
      : "";
    return res.redirect(301, clean + qs);
  }

  next();
});

app.use("/playground", express.static(join(__dirname, "..", "public", "playground")));

app.get("/", (req, res) => {
  cache(res);
  res.json({
    api: API,
    message:
      "Hoo. I am the owl. These are my facts. Read them, quote them, and do not ask me to fetch anything.",
    endpoints: {
      playground: "/playground",
      facts: "/api/facts",
      random: "/api/facts/random",
      fact: "/api/facts/:id",
      health: "/health",
    },
    total_facts: facts.length,
  });
});

app.get("/health", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    status: "awake",
    message: "My eyes are open and my facts are loaded.",
    facts_loaded: facts.length,
  });
});

app.get("/api/facts", (req, res) => {
  const limit = intParam(req.query.limit, 25, 1, 50);
  if (!limit.ok)
    return badRequest(
      res,
      "BAD_LIMIT",
      "That is not a number I can count mice with. Limit must be a whole number from 1 to 50.",
      "Try ?limit=10.",
    );

  const offset = intParam(req.query.offset, 0, 0, Number.MAX_SAFE_INTEGER);
  if (!offset.ok)
    return badRequest(
      res,
      "BAD_OFFSET",
      "That offset smells like a trick. It must be zero or a positive whole number.",
      "Try ?offset=0.",
    );

  const page = facts.slice(offset.value, offset.value + limit.value);
  cache(res);
  res.json({
    api: API,
    total: facts.length,
    returned: page.length,
    limit: limit.value,
    offset: offset.value,
    facts: page,
  });
});

app.get("/api/facts/random", (req, res) => {
  const count = intParam(req.query.count, 1, 1, 5);
  if (!count.ok)
    return badRequest(
      res,
      "BAD_COUNT",
      "I can only pull one to five facts from my nest at a time.",
      "Try ?count=1.",
    );

  const picked = pickRandom(facts, count.value);
  res.set("Cache-Control", "no-store");
  res.json({ api: API, count: picked.length, facts: picked });
});

app.get("/api/facts/:id", (req, res) => {
  const fact = factById.get(canonicalId(req.params.id));
  if (!fact) {
    return res.status(404).json({
      error: {
        code: "FACT_NOT_FOUND",
        message: `Hoo? I have no fact with the id "${req.params.id}". I only hoot what I know.`,
        hint: "Try GET /api/facts/random for one I do know.",
      },
    });
  }
  cache(res, 3600);
  res.json({ api: API, fact });
});

app.use((req, res) => {
  res.status(404).json({
    error: {
      code: "ROUTE_NOT_FOUND",
      message: "Hoo? That trail is cold. I do not know that path.",
      hint: "Start at GET / to see where I roost.",
    },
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
