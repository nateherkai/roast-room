import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { json, requiredApiKeys, stream } from "../app/lib/anthropic.mjs";

const keys = ["ANTHROPIC_API_KEY", "MINIMAX_API_KEY", "MINIMAX_REGION"];
let previous;
beforeEach(() => {
  previous = keys.map(key => process.env[key]);
  process.env.ANTHROPIC_API_KEY = "chair-fixture";
  process.env.MINIMAX_API_KEY = "seat-fixture";
  delete process.env.MINIMAX_REGION;
});
afterEach(() => keys.forEach((key, i) => {
  if (previous[i] === undefined) delete process.env[key];
  else process.env[key] = previous[i];
}));

const message = { system: "system", messages: [{ role: "user", content: "question" }], maxTokens: 1400 };

for (const [region, host] of [["global", "api.minimax.io"], ["cn", "api.minimax.cn"]]) {
  test(`M4 seats stream only visible text via the ${region} MiniMax account`, async t => {
    process.env.MINIMAX_REGION = region;
    const events = [
      { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "internal" } },
      { type: "content_block_delta", delta: { type: "text_delta", text: "seat card" } },
      { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 5 } },
    ];
    const fetch = t.mock.method(globalThis, "fetch", async (url, init) => {
      assert.equal(url, `https://${host}/anthropic/v1/messages`);
      assert.equal(init.headers["x-api-key"], "seat-fixture");
      const body = JSON.parse(init.body);
      assert.equal(body.model, "MiniMax-M4");
      assert.deepEqual(body.messages, message.messages);
      assert.deepEqual(body.output_config, { effort: "low" });
      assert.equal(body.stream, true);
      return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(""));
    });
    const seen = [];
    assert.equal(await stream({ ...message, model: "MiniMax-M4", onText: text => seen.push(text) }), "seat card");
    assert.deepEqual(seen, ["seat card"]);
    assert.equal(fetch.mock.callCount(), 1);
  });
}

test("missing MiniMax credentials or unknown regions fail before any request", async t => {
  const fetch = t.mock.method(globalThis, "fetch", () => assert.fail("unexpected request"));
  delete process.env.MINIMAX_API_KEY;
  await assert.rejects(stream({ ...message, model: "MiniMax-M4" }), /MINIMAX_API_KEY/);
  process.env.MINIMAX_API_KEY = "seat-fixture";
  process.env.MINIMAX_REGION = "other";
  await assert.rejects(stream({ ...message, model: "MiniMax-M4" }), /MINIMAX_REGION/);
  assert.equal(fetch.mock.callCount(), 0);
});

test("M4 advisors leave the Chair on its own key and structured schema", async t => {
  const schema = { type: "object", properties: { decision: { type: "string" } } };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(init.headers["x-api-key"], "chair-fixture");
    assert.deepEqual(JSON.parse(init.body).output_config.format, { type: "json_schema", schema });
    return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: '{"decision":"yes"}' }] });
  });
  assert.deepEqual(requiredApiKeys("MiniMax-M4"), ["ANTHROPIC_API_KEY", "MINIMAX_API_KEY"]);
  assert.deepEqual(requiredApiKeys("claude-sonnet-5-5"), ["ANTHROPIC_API_KEY"]);
  assert.deepEqual(await json({ model: "claude-opus-5-5", system: "chair", prompt: "decide", schema }), { decision: "yes" });
});

test("advisors using Anthropic keep their original request shape", async t => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    assert.equal(init.headers["x-api-key"], "chair-fixture");
    const body = JSON.parse(init.body);
    assert.equal(body.output_config, undefined);
    return new Response('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"card"}}\n\n');
  });
  assert.equal(await stream({ ...message, model: "claude-sonnet-5-5" }), "card");
});

test("M4 reports a token-limited reasoning-only response", async t => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response('data: {"type":"message_delta","delta":{"stop_reason":"max_tokens"},"usage":{"output_tokens":1400}}\n\n'));
  await assert.rejects(stream({ ...message, model: "MiniMax-M4" }), /token budget/);
});
