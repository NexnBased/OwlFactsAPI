import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";

test("health reports facts loaded", async () => {
  const res = await request(app).get("/health");
  assert.equal(res.status, 200);
  assert.ok(res.body.facts_loaded >= 1);
});

test("list respects limit", async () => {
  const res = await request(app).get("/api/facts?limit=2");
  assert.equal(res.status, 200);
  assert.equal(res.body.returned, 2);
  assert.ok(res.body.facts.every((f) => f.id && f.fact));
});

test("bad limit is a 400 with an owl voice", async () => {
  const res = await request(app).get("/api/facts?limit=abc");
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "BAD_LIMIT");
  assert.match(res.body.error.message, /mice/i);
});

test("unknown id is a 404 FACT_NOT_FOUND", async () => {
  const res = await request(app).get("/api/facts/owl-99999");
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, "FACT_NOT_FOUND");
});

test("random count is clamped to 5", async () => {
  const res = await request(app).get("/api/facts/random?count=9");
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "BAD_COUNT");
});
