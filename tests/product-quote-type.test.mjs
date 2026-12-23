import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import ts from "typescript"

const source = readFileSync(new URL("../src/modules/admin/utils/productQuoteType.ts", import.meta.url), "utf8")
const exports = {}
runInNewContext(ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, { exports })

test("quote type helpers keep known codes and read product detail", () => {
  assert.equal(exports.normalizeQuoteType(2), 2)
  assert.equal(exports.normalizeQuoteType(null), 1)
  assert.equal(exports.normalizeQuoteType(9), 1)
  assert.deepEqual(exports.parseQuoteTypes({
    data: [
      { code: 2, nameI18n: { en: "API add-ons only" } },
      { code: 2, nameI18n: { en: "duplicate" } },
      { code: 0 },
    ],
  }).map((item) => item.code).join(","), "2")
  assert.equal(exports.mergeQuoteTypeOptions([
    { code: 2, nameI18n: { en: "API add-ons only", zh: "接口只报附加项" } },
  ]).map((item) => item.code).join(","), "1,2,3")
  assert.equal(exports.fallbackQuoteTypeLabel(3, "en"), "Quote SKU only")
  assert.equal(exports.fallbackQuoteTypeLabel(3, "zh-CN"), "只对SKU报价")
  const parsed = exports.quoteTypeFromProductDetail({
    data: { spu: { quoteType: 2 }, quoteTypeI18n: { en: "Quote add-ons only" } },
  })
  assert.equal(parsed.quoteType, 2)
  assert.equal(parsed.quoteTypeI18n.en, "Quote add-ons only")
})
