import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const swSource = await readFile(new URL("../sw.js", import.meta.url), "utf8");
const root = "https://preview.test/";
function harness() {
  const handlers = {}, stores = new Map(), missing = new Set();
  let connected = true;
  function normalize(value) { return new URL(typeof value === "string" ? value : value.url, root).href; }
  class Response {
    constructor(body, options = {}) {
      this.body = body; this.status = options.status ?? 200;
      this.ok = this.status >= 200 && this.status < 300;
    }
    clone() { return new Response(this.body, { status: this.status }); }
    async text() { return this.body; }
    async arrayBuffer() { return new TextEncoder().encode(this.body).buffer; }
    async json() { return JSON.parse(this.body); }
  }
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const map = stores.get(name);
      return {
        async put(url, response) { map.set(normalize(url), response.clone()); },
        async match(url) { return map.get(normalize(url)); }
      };
    },
    async match(url) {
      const key = normalize(url);
      for (const map of stores.values()) if (map.has(key)) return map.get(key);
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  class Request {
    constructor(url) { this.url = normalize(url); this.method = "GET"; this.mode = "cors"; }
  }
  async function fetch(url) {
    const key = normalize(url);
    if (!connected || missing.has(key)) throw Error("offline: " + key);
    const path = new URL(key).pathname;
    const body = path.endsWith("zona_riska.xlsx") ? "PK_FAKE_XLSX" :
      path.endsWith("examples.json") ? JSON.stringify({items:{}}) :
      path.endsWith(".json") ? JSON.stringify([]) : "OTHER_ASSET";
    return new Response(body);
  }
  const self = {
    location: { origin: new URL(root).origin, href: root },
    addEventListener(name, fn) { handlers[name] = fn; },
    skipWaiting() {},
    clients: { claim: async () => {}, matchAll: async () => [] }
  };
  vm.runInNewContext(swSource, { self, caches, fetch, Request, Response, URL, Date, Set,
    Promise, Error, JSON, String, Number, Headers, setTimeout }, { filename: "sw.js" });
  return {
    caches, missing, setConnected(value) { connected = value; },
    async install() {
      let pending;
      handlers.install({ waitUntil(task) { pending = task; } });
      await pending;
    },
    async offlineFetch(path) {
      let pending;
      handlers.fetch({
        request: new Request(path), waitUntil() {},
        respondWith(task) { pending = task; }
      });
      return pending && await pending;
    }
  };
}
test("risk workbook and index files are mandatory in the initial offline install", async () => {
  const app = harness();
  await app.install();
  const report = await (await app.caches.match("./__offline-cache-report.json")).json();
  assert.equal(report.riskOfflineReady, true);
  assert.ok(report.requiredCached.includes("./zona_riska.xlsx"));
  assert.ok(report.requiredCached.includes("./oborudovanie.json"));
  assert.ok(report.requiredCached.includes("./examples.json"));
  const exceljs = await app.caches.match("https://preview.test/prototype/vendor/exceljs-4.4.0.min.js");
  assert.ok(exceljs);
  app.setConnected(false);
  assert.equal((await app.offlineFetch(root + "zona_riska.xlsx?v=999")).body, "PK_FAKE_XLSX");
  assert.equal((await app.offlineFetch(root + "oborudovanie.json")).ok, true);
  assert.equal((await app.offlineFetch(root + "examples.json")).ok, true);
});
test("new offline cache cannot install without a first-time risk workbook", async () => {
  const app = harness();
  app.missing.add(root + "zona_riska.xlsx");
  await assert.rejects(app.install(), /zona_riska\.xlsx/);
});
test("new offline cache cannot install without ExcelJS", async () => {
  const app = harness();
  app.missing.add("https://preview.test/prototype/vendor/exceljs-4.4.0.min.js");
  await assert.rejects(app.install(), /exceljs-4/);
});

test("first installation is independent of the cloud SDK; a visited module is available offline", async () => {
  const app = harness();
  const url = "https://esm.sh/@supabase/supabase-js@2.118.0";
  app.missing.add(url);
  await app.install();
  assert.equal(await app.caches.match(url), undefined);
  app.missing.delete(url);
  assert.ok((await app.offlineFetch(url)).ok);
  app.setConnected(false);
  assert.ok((await app.offlineFetch(url)).ok);
});
