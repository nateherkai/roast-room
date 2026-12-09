import { env } from "./env.mjs";

const ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const RETRY = new Set([429, 500, 502, 503, 529]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const M4 = "MiniMax-M4";

export function requiredApiKeys(seatModel) {
  return seatModel === M4 ? ["ANTHROPIC_API_KEY", "MINIMAX_API_KEY"] : ["ANTHROPIC_API_KEY"];
}

function headers(key = "ANTHROPIC_API_KEY") {
  return {
    "x-api-key": env(key),
    "anthropic-version": "2023-06-01",
    "content-type": "application/json",
  };
}

// Running token tally for the whole app, shown in the UI.
export const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, calls: 0 };
function addUsage(u = {}) {
  usage.input += u.input_tokens || 0;
  usage.output += u.output_tokens || 0;
  usage.cacheRead += u.cache_read_input_tokens || 0;
  usage.cacheWrite += u.cache_creation_input_tokens || 0;
  usage.calls += 1;
}

/** Stream a message; calls onText(delta) as text arrives. Returns the full text. */
export async function stream({ model, system, messages, maxTokens = 2000, onText = () => {} }) {
  const minimax = model === M4;
  const name = minimax ? "MiniMax" : "Anthropic";
  let url = ANTHROPIC_MESSAGES_URL;
  if (minimax) {
    if (!env("MINIMAX_API_KEY")) throw new Error("MiniMax advisor seats require MINIMAX_API_KEY");
    const region = env("MINIMAX_REGION").toLowerCase() || "global";
    if (region !== "global" && region !== "cn") throw new Error("MINIMAX_REGION must be global or cn");
    url = region === "cn" ? "https://api.minimax.cn/anthropic/v1/messages" : "https://api.minimax.io/anthropic/v1/messages";
  }
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: headers(minimax ? "MINIMAX_API_KEY" : "ANTHROPIC_API_KEY"),
      body: JSON.stringify({
        model, system, messages, max_tokens: maxTokens, stream: true,
        ...(minimax && { output_config: { effort: "low" } }),
      }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`${name} ${res.status}: ${(await res.text()).slice(0, 300)}`);
    let text = "";
    let stopReason;
    let buf = "";
    const dec = new TextDecoder();
    const finalUsage = {};
    for await (const chunk of res.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line.startsWith("data:")) continue;
        let ev;
        try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
          text += ev.delta.text;
          onText(ev.delta.text);
        } else if (ev.type === "message_start") {
          Object.assign(finalUsage, ev.message?.usage || {});
        } else if (ev.type === "message_delta") {
          Object.assign(finalUsage, ev.usage || {});
          stopReason = ev.delta?.stop_reason;
        } else if (ev.type === "error") {
          throw new Error(`${name} stream error: ${JSON.stringify(ev.error).slice(0, 300)}`);
        }
      }
    }
    addUsage(finalUsage);
    if (minimax && !text && stopReason === "max_tokens") throw new Error("MiniMax advisor exhausted its token budget before producing a card");
    return text;
  }
  throw new Error(`${name} API kept refusing after retries`);
}

/** One call with structured JSON output matching `schema`. */
export async function json({ model, system, prompt, schema, maxTokens = 4000 }) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(ANTHROPIC_MESSAGES_URL, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        model, system, max_tokens: maxTokens,
        output_config: { format: { type: "json_schema", schema } },
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (RETRY.has(res.status)) { await sleep(Math.min(30000, 2000 * 2 ** attempt)); continue; }
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const j = await res.json();
    addUsage(j.usage);
    if (j.stop_reason === "max_tokens") throw new Error("Chair output hit max_tokens");
    return JSON.parse(j.content.map((b) => b.text || "").join(""));
  }
  throw new Error("Anthropic API kept refusing after retries");
}

// JSON schema helpers
export const S = {
  str: { type: "string" },
  num: { type: "number" },
  int: { type: "integer" },
  bool: { type: "boolean" },
  arr: (items) => ({ type: "array", items }),
  obj: (props) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false }),
  enum: (...v) => ({ type: "string", enum: v }),
};
