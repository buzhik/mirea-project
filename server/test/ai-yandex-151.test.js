// v152: Яндекс снял gpt-oss (30.10.2026) — замена снятых моделей, запасные модели, вырезание рассуждения
import test from "node:test"; import assert from "node:assert/strict";
process.env.AI_PROVIDER = "yandexgpt"; process.env.YANDEX_API_KEY = "test"; process.env.YANDEX_FOLDER_ID = "b1folder";
process.env.YANDEX_MODEL_COMPLEX = "gpt-oss-120b/latest"; process.env.YANDEX_MODEL_DEFAULT = "gpt-oss-120b/latest"; process.env.YANDEX_MODEL_LIGHT = "gpt-oss-20b/latest";
const { providers, yaModel, AIError } = await import("../src/ai.js");
const calls = []; let mode = "ok";
globalThis.fetch = async (url, o) => {
  const b = JSON.parse(o.body); const model = b.model || b.modelUri; calls.push(model);
  const res = (st, j) => ({ status: st, ok: st < 300, text: async () => JSON.stringify(j) });
  if (mode === "pay") return res(402, { error: { message: "billing" } });
  if (/gpt-oss/.test(model) || (mode === "dsGone" && /deepseek/.test(model))) return res(400, { error: { message: `model ${model} not found` } });
  return res(200, { choices: [{ message: { content: "<think>считаю {x}</think>{\"ok\":1}" } }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
};
test("снятые модели заменяются без запроса к ним, адрес без /latest", async () => {
  assert.equal(yaModel("gpt-oss-120b/latest"), "deepseek-v4.1-flash"); assert.equal(yaModel("gpt-oss-20b"), "qwen3.6-35b-a3b");
  assert.equal(yaModel("qwen3.6-35b-a3b/latest"), "qwen3.6-35b-a3b"); assert.equal(yaModel("yandexgpt/latest"), "yandexgpt/latest");
  calls.length = 0; const out = await providers.yandexgpt("Q", "complex");
  assert.equal(out, '{"ok":1}', "рассуждение <think> вырезано"); assert.deepEqual(calls, ["gpt://b1folder/deepseek-v4.1-flash"]);
  calls.length = 0; await providers.yandexgpt("Q", "light"); assert.deepEqual(calls, ["gpt://b1folder/qwen3.6-35b-a3b"]);
});
test("если основная модель снята — следующая запасная (Alice AI)", async () => {
  mode = "dsGone"; calls.length = 0;
  const out = await providers.yandexgpt("Q", "default"); assert.equal(out, '{"ok":1}');
  assert.deepEqual(calls, ["gpt://b1folder/deepseek-v4.1-flash", "gpt://b1folder/aliceai-llm"]); mode = "ok";
});
test("ошибка оплаты/доступа не перебирает модели и понятна пользователю", async () => {
  mode = "pay"; calls.length = 0;
  await assert.rejects(providers.yandexgpt("Q", "complex"), (e) => e instanceof AIError && e.code === "unavailable");
  assert.equal(calls.length, 1); mode = "ok";
});
