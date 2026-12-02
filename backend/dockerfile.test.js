import { readFileSync, readdirSync } from "fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const root = new URL("./", import.meta.url);

function localJsImports(file) {
  const text = readFileSync(new URL(file, root), "utf8");
  const names = [];
  for (const match of text.matchAll(/import\s+(?:[^'"\n]+\s+from\s+)?["']\.\/([^"']+)["']/g)) {
    const name = match[1].endsWith(".js") ? match[1] : `${match[1]}.js`;
    if (!name.startsWith("routes/")) names.push(name);
  }
  return names;
}

// Root modules imported from routes/*.js as "../name.js".
function routeRootImports() {
  const names = [];
  for (const file of readdirSync(new URL("./routes/", root)).filter((f) => f.endsWith(".js"))) {
    const text = readFileSync(new URL(`./routes/${file}`, root), "utf8");
    for (const match of text.matchAll(/from\s+["']\.\.\/([^"'/]+\.js)["']/g)) names.push(match[1]);
  }
  return names;
}

// Every root module reachable at boot: server.js → its imports → routes →
// their "../" imports, followed until nothing new turns up.
function bootModules() {
  const seen = new Set();
  const queue = ["server.js", ...routeRootImports()];
  while (queue.length) {
    const name = queue.shift();
    if (seen.has(name)) continue;
    seen.add(name);
    queue.push(...localJsImports(name));
  }
  return seen;
}

describe("Dockerfile", () => {
  it("copies every local root module imported at boot", () => {
    const dockerfile = readFileSync(new URL("./Dockerfile", root), "utf8");
    const needed = new Set([
      ...localJsImports("server.js"),
      ...localJsImports("store.js"),
    ]);
    assert.ok(needed.has("loadEnv.js"));
    for (const name of needed) {
      assert.match(dockerfile, new RegExp(name.replaceAll(".", "\\.")));
    }
  });

  it("copies every root module the routes import (costGuard.js, ttsGuard.js …)", () => {
    const dockerfile = readFileSync(new URL("./Dockerfile", root), "utf8");
    const copied = new Set(
      dockerfile.split("\n").filter((l) => l.startsWith("COPY ")).flatMap((l) => l.slice(5).trim().split(/\s+/).slice(0, -1)),
    );
    const needed = bootModules();
    assert.ok(needed.has("costGuard.js") && needed.has("ttsGuard.js"));
    for (const name of needed) assert.ok(copied.has(name), `Dockerfile must COPY ${name}`);
  });
});
