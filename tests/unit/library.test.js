import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  filterItems,
  evaluateCondition,
  serializeDbmrQuery,
  buildDbmrFilterAst,
  serializeDbmrQueryBody,
} from "../../src/lib/utils/filter.js";
import {
  normalizeDiscovery,
  mapOptionsToCrudProps,
  createDbmrClient,
} from "../../src/lib/utils/dbmr.js";
import { generateThemeCss, resolveLight, resolveDark } from "../../src/lib/themes/generator.js";
import { themes } from "../../src/lib/themes/presets.js";
import { sanitizeURL, isAllowedEmbedURL } from "../../src/lib/components/text-editor-core/sanitizer.js";
import { buildData, buildOptions, countSeries } from "../../src/lib/components/charts/chart-config.js";
import { registry } from "../../cli/registry.js";
import { validate } from "../../cli/schema.js";
import { emitPage } from "../../cli/emit.js";

const ROOT = path.resolve(import.meta.dirname, "..", "..");

describe("filter.js", () => {
  it("skips empty/null non-unary rules in filterItems", () => {
    const rows = [{ name: "Ada" }, { name: "Lin" }];
    assert.equal(
      filterItems(rows, { filters: [{ field: "name", operator: "contains", value: "" }] }).length,
      2
    );
    assert.equal(
      filterItems(rows, { filters: [{ field: "name", operator: "is", value: null }] }).length,
      2
    );
  });

  it("supports OR conjunction in filterItems", () => {
    const rows = [{ a: 1, b: 2 }, { a: 3, b: 4 }, { a: 5, b: 6 }];
    const out = filterItems(rows, {
      conjunction: "or",
      filters: [
        { field: "a", operator: "equals", value: 1 },
        { field: "b", operator: "equals", value: 4 },
      ],
    });
    assert.equal(out.length, 2);
  });

  it("serializes dbmr v0.0.3 query params (0-based page, -sort, select_columns, size)", () => {
    const qs = serializeDbmrQuery({
      page: 2,
      limit: 25,
      sortKey: "age",
      sortDirection: "desc",
      search: "ann",
      select: ["id", "name"],
      filters: [{ field: "status", operator: "is_not", value: "old" }],
    });
    assert.equal(qs, "page=1&size=25&sort=-age&select_columns=id%2Cname&search=ann&status=!old");
  });

  it("escapes LIKE wildcards in buildDbmrFilterAst and handles AND/OR", () => {
    const ast = buildDbmrFilterAst([{ field: "name", operator: "contains", value: "100%_a" }], "and");
    assert.deepEqual(ast, [[["name", "like", "%100\\%\\_a%"]]]);
    const body = serializeDbmrQueryBody({
      page: 1,
      limit: 10,
      conjunction: "or",
      filters: [
        { field: "a", operator: "is", value: 1 },
        { field: "b", operator: "not_set" },
      ],
    });
    assert.deepEqual(body, { page: 0, size: 10, filter: [[["a", "=", 1]], [["b", "=", null]]] });
  });

  it("evaluateCondition rejects null targetVal for binary operators", () => {
    assert.equal(evaluateCondition(0, "equals", null), false);
  });
});

describe("dbmr.js", () => {
  it("normalizes both dbmr DISCOVER and custom non-dbmr discovery", () => {
    const dbmr = normalizeDiscovery({
      columns: [
        { name: "status", type: "string", filterable: true, mode: "fixed", values: ["open", "closed"] },
        { name: "email", type: "string", filterable: true, mode: "searchable" },
        { name: "secret", type: "string", filterable: false },
      ],
    });
    assert.equal(dbmr.length, 2);
    assert.equal(dbmr[0].type, "select");
    assert.equal(dbmr[1].minSearchChars, 3);

    const custom = normalizeDiscovery([{ key: "score", type: "number", searchable: true, minSearchChars: 2 }]);
    assert.equal(custom[0].mode, "searchable");
    assert.equal(custom[0].minSearchChars, 2);
  });

  it("maps OPTIONS to CrudView capability props", () => {
    assert.deepEqual(mapOptionsToCrudProps({ methods: ["GET", "POST"] }), {
      allowCreate: true,
      allowAdd: true,
      allowView: true,
      allowEdit: false,
      allowDelete: false,
      allowExport: true,
    });
  });

  it("createDbmrClient uses GET and QUERY appropriately", async () => {
    const calls = [];
    const client = createDbmrClient("/api/items", {
      fetch: async (url, init) => {
        calls.push({ url, method: init.method });
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          text: async () => JSON.stringify({ data: [], count: 0 }),
        };
      },
    });
    await client.list({ page: 1, perPage: 10 });
    assert.equal(calls[0].method, "GET");
    await client.list({ page: 1, perPage: 10, conjunction: "or", filters: [{ field: "a", operator: "is", value: 1 }] });
    assert.equal(calls[1].method, "QUERY");
  });
});

describe("themes/generator.js", () => {
  it("emits both `html.dark .theme-x` and `html.dark.theme-x` selectors", () => {
    const { light, dark } = generateThemeCss("ocean", themes.ocean);
    assert.ok(light.includes(".theme-ocean {"));
    assert.ok(dark.includes("html.dark .theme-ocean,"));
    assert.ok(dark.includes("html.dark.theme-ocean {"));
    assert.ok(resolveLight(themes.ocean)["--t-primary"]);
    assert.ok(resolveDark(themes.ocean)["--t-surface"]);
  });
});

describe("sanitizer & chart-config", () => {
  it("blocks dangerous URLs, //host, and non-allowlisted embeds", () => {
    assert.equal(sanitizeURL("javascript:alert(1)"), "");
    assert.equal(sanitizeURL("//evil.com/x"), "");
    assert.equal(isAllowedEmbedURL("https://evil.com/embed"), false);
    assert.equal(isAllowedEmbedURL("https://www.youtube.com/embed/abc"), true);
  });

  it("passes native Chart.js { labels, datasets } through buildData", () => {
    const out = buildData("bar", { data: { labels: ["A"], datasets: [{ label: "S", data: [1] }] } }, {});
    assert.deepEqual(out.labels, ["A"]);
    assert.equal(out.datasets.length, 1);
  });
});

describe("CLI registry & schema/emit", () => {
  it("registry matches root + charts exports", () => {
    const rootSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "index.js"), "utf8");
    const chartSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "components", "charts", "index.js"), "utf8");
    const exported = new Set([
      ...[...rootSrc.matchAll(/export \{ default as ([A-Za-z_]\w*) \}/g)].map((m) => m[1]),
      ...[...chartSrc.matchAll(/export \{ default as ([A-Za-z_]\w*) \}/g)].map((m) => m[1]),
    ]);
    assert.deepEqual(new Set(Object.keys(registry)), exported);
  });

  it("rejects invalid prop keys and escapes quotes/braces in emitPage", () => {
    const bad = validate({ body: [{ component: "Button", props: { "x={1}": "y" } }] });
    assert.ok(bad.errors.length > 0);
    const out = emitPage({ body: [{ component: "Button", props: { label: 'Hi "x" {y}' } }] }, { style: "material", theme: "default", mode: "light" });
    assert.ok(out.includes('label={"Hi \\"x\\" {y}"}'));
  });

  it("imports each component from an entry point that exports it", () => {
    const out = emitPage(
      { body: [{ component: "Button" }, { component: "BarChart" }, { component: "MermaidChart" }] },
      { style: "material", theme: "default", mode: "light" }
    );
    assert.ok(out.includes('import { Button } from "svelte-multistyle-ui";'));
    assert.ok(out.includes('import { BarChart } from "svelte-multistyle-ui/charts";'));
    assert.ok(out.includes('import MermaidChart from "svelte-multistyle-ui/charts/MermaidChart.svelte";'));
  });
});

describe("review regressions", () => {
  it("counts native datasets so the auto legend shows", () => {
    assert.equal(countSeries({ data: { labels: ["A"], datasets: [{ data: [1] }, { data: [2] }] } }), 2);
    assert.equal(countSeries({ data: [1, 2] }), 1);
    assert.equal(countSeries({ series: [{}, {}, {}] }), 3);
    const opts = buildOptions("bar", "material", {}, { legend: "auto", seriesCount: 2 });
    assert.equal(opts.plugins.legend.display, true);
  });

  it("gives darkened presets a readable dark-mode foreground", () => {
    const dark = resolveDark(themes.ocean);
    assert.equal(dark["--t-primary"], "#0ea5e9");
    assert.equal(dark["--t-text-primary"], "#0ea5e9");
    assert.equal(resolveLight(themes.ocean)["--t-primary"], "#0369a1");
    assert.equal(resolveDark(themes.default)["--t-primary"], undefined);
  });

  it("exports Badge as an alias of Chip", () => {
    const rootSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "index.js"), "utf8");
    assert.ok(rootSrc.includes('export { default as Badge } from "./components/Chip.svelte";'));
  });
});
