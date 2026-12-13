import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { isKidsPath, leaveKidsPath } from "./kidsEntry.js";

const pub = new URL("../public/", import.meta.url);
const root = new URL("../", import.meta.url);
const json = (f) => JSON.parse(readFileSync(new URL(f, pub), "utf8"));

test("isKidsPath: only the /kids entry starts kids mode", () => {
  for (const p of ["/kids", "/kids/", "/kids/index.html"]) assert.equal(isKidsPath(p), true, p);
  for (const p of ["/", "/kidsroom", "/a/kids/", ""]) assert.equal(isKidsPath(p), false, p);
});

test("leaveKidsPath: moves a /kids URL back to / and leaves other URLs alone", () => {
  const calls = [];
  const win = (pathname) => ({ location: { pathname }, history: { replaceState: (...a) => calls.push(a) } });
  leaveKidsPath(win("/kids/"));
  assert.deepEqual(calls, [[null, "", "/"]]);
  leaveKidsPath(win("/"));
  assert.equal(calls.length, 1);
  assert.doesNotThrow(() => leaveKidsPath(undefined));
});

test("adult and kids install as two different apps with different icons", () => {
  const adult = json("manifest.webmanifest");
  const kids = json("manifest-kids.webmanifest");
  assert.equal(adult.start_url, "/");
  assert.equal(kids.start_url, "/kids/");
  assert.equal(kids.scope, "/kids/");
  assert.notEqual(adult.id, kids.id);
  assert.notEqual(adult.short_name, kids.short_name);
  for (const icon of adult.icons) assert.ok(icon.src.startsWith("/brand/app-adult/"), icon.src);
  for (const icon of kids.icons) assert.ok(icon.src.startsWith("/brand/app/"), icon.src);
  for (const icon of [...adult.icons, ...kids.icons]) assert.ok(existsSync(new URL(icon.src.slice(1), pub)), icon.src);
  assert.ok(kids.start_url.startsWith(kids.scope));
});

test("each HTML entry links its own manifest, icons and title", () => {
  const adultHtml = readFileSync(new URL("index.html", root), "utf8");
  const kidsHtml = readFileSync(new URL("kids/index.html", root), "utf8");
  assert.match(adultHtml, /href="\/manifest\.webmanifest"/);
  assert.match(adultHtml, /apple-touch-icon" href="\/brand\/app-adult\//);
  assert.match(kidsHtml, /href="\/manifest-kids\.webmanifest"/);
  assert.match(kidsHtml, /apple-touch-icon" href="\/brand\/app\//);
  assert.match(kidsHtml, /<title>ECHO 兒童版<\/title>/);
  assert.ok(!kidsHtml.includes("app-adult"));
  assert.ok(!adultHtml.includes('"/brand/app/'));
});
