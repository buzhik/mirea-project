// v154.1: состав шаблонов ЕГЭ не зависит от запуска. В v154 отбор шаблонов в dropTypes (bank/fipi2027.js)
// брал 20 случайных образцов, и шаблон №3 про цилиндр иногда удалялся: шаблонов было то 635, то 634.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SERVER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CODE = 'await import("./src/bank/index.js"); const { EGE } = await import("./src/bank/ege.js"); console.log(JSON.stringify(Object.fromEntries(Object.entries(EGE).map(([n, g]) => [n, g.length])))); process.exit(0);';
const load = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tutor-a154-1-"));
  const r = spawnSync(process.execPath, ["--disable-warning=ExperimentalWarning", "--input-type=module", "-e", CODE], { cwd: SERVER, encoding: "utf8", env: { ...process.env, DATA_DIR: dir } });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split("\n").pop());
};

test("шаблоны ЕГЭ: пять загрузок каталога в отдельных процессах дают один и тот же состав", () => {
  const runs = [load(), load(), load(), load(), load()];
  for (const r of runs) assert.deepEqual(r, runs[0]);
  assert.equal(runs[0][3], 62, "шаблон №3 про цилиндр остаётся: запрещённый вид даёт меньше половины его образцов");
  assert.equal(Object.values(runs[0]).reduce((s, x) => s + x, 0), 635);
});
