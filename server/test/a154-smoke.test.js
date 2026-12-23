// v154: проверка, что тесты аудита подхватываются маской test/a154-*.test.js
import test from "node:test";
import assert from "node:assert/strict";
test("маска a154 работает", () => { assert.equal(1, 1); });
