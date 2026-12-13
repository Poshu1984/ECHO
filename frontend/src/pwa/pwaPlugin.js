// Vite plugin: writes dist/sw.js at build time with the exact list of files
// that make up this build's app shell, and a version derived from them, so
// every deploy installs a fresh shell and drops the previous one.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));

// Small static files the app needs on first paint, plus mascots used by story
// and kids screens. Fonts are deliberately not precached (CJK fonts are split
// into ~100 slices; the runtime cache keeps the ones a learner actually uses).
const PUBLIC_DIRS = ["brand/app", "brand/app-adult", "brand/logo", "brand/icons", "brand/icons-extra", "brand/mascots", "brand/mascots/sized", "brand/adult/logo", "brand/adult/mascots", "brand/adult/mascots/sized"];
// Mascot PNGs are only the fallback for browsers without WebP; the app shows
// the sized WebP copies (brandImages.js), so those are what work offline.
const MASCOT_PNG = /^brand\/(adult\/)?mascots\/[^/]+\.png$/;
const PUBLIC_FILES = ["manifest.webmanifest", "manifest-kids.webmanifest"];
const SHELL_EXT = /\.(js|css)$/;
const PUBLIC_EXT = /\.(png|svg|ico|webp|webmanifest)$/;
// Kept in the repo for reference only (CI working name / print size).
const PUBLIC_SKIP = /^(lockup-|lingostep-1024)/;

export function listPublic(publicDir) {
  const out = [...PUBLIC_FILES.map((f) => `/${f}`)];
  for (const dir of PUBLIC_DIRS) {
    const abs = join(publicDir, dir);
    let names = [];
    try {
      names = readdirSync(abs);
    } catch {
      continue;
    }
    for (const name of names.sort()) {
      const file = join(abs, name);
      const rel = relative(publicDir, file).split(sep).join("/");
      if (statSync(file).isFile() && PUBLIC_EXT.test(name) && !PUBLIC_SKIP.test(name) && !MASCOT_PNG.test(rel)) {
        out.push(`/${rel}`);
      }
    }
  }
  return out;
}

export function buildPrecache(bundleFiles, publicFiles) {
  const shell = bundleFiles.filter((f) => SHELL_EXT.test(f) && f !== "sw.js").map((f) => `/${f}`).sort();
  return ["/", ...shell, ...publicFiles.filter((f) => f !== "/")];
}

// `contents` are the bytes of the public files: replacing an image or the
// manifest under the same name must still roll out a new shell.
export function versionFor(precache, indexHtml = "", contents = []) {
  const hash = createHash("sha256").update(precache.join("\n")).update(indexHtml);
  for (const c of contents) hash.update(c);
  return hash.digest("hex").slice(0, 12);
}

// SIL OFL 1.1 asks that redistributed fonts travel with their licence text.
export function fontLicenses(nodeModules, families) {
  return families.map((name) => {
    const text = readFileSync(join(nodeModules, "@fontsource", name, "LICENSE"), "utf8");
    return `==== @fontsource/${name} ====\n${text.trim()}\n`;
  }).join("\n");
}
export const FONT_FAMILIES = ["archivo-black", "lilita-one", "manrope", "noto-sans-tc", "noto-sans-jp", "noto-sans-kr"];

export function coreSource(src) {
  return src.replace(/^export\s+/gm, "");
}

export function renderSw({ template, core, precache, version }) {
  return template
    .replace("__VERSION__", version)
    .replace("__PRECACHE__", JSON.stringify(precache, null, 2))
    .replace("/*__CORE__*/", coreSource(core));
}

// @fontsource stylesheets list a .woff fallback after every .woff2 file. Every
// browser that can install this PWA supports woff2, so the fallbacks only make
// the stylesheet and the deploy bigger.
export function stripWoffFallback(css) {
  return css.replace(/,\s*url\([^)]*\.woff\)\s*format\((['"])woff\1\)/g, "");
}

export function woff2Only() {
  return {
    name: "echo-woff2-only",
    enforce: "pre",
    transform(code, id) {
      if (!/[\\/]@fontsource[\\/].*\.css$/.test(id.split("?")[0])) return null;
      return { code: stripWoffFallback(code), map: null };
    },
  };
}

export default function pwaPlugin() {
  let publicDir = "";
  let root = "";
  return {
    name: "echo-pwa-sw",
    apply: "build",
    enforce: "post",
    configResolved(config) {
      publicDir = config.publicDir;
      root = config.root;
    },
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle);
      const html = ["index.html", "kids/index.html"]
        .map((name) => (bundle[name] && bundle[name].type === "asset" ? String(bundle[name].source) : ""))
        .join("\n");
      const publicFiles = listPublic(publicDir);
      const precache = buildPrecache(files, publicFiles);
      const contents = publicFiles.map((f) => readFileSync(join(publicDir, f.slice(1))));
      const source = renderSw({
        template: readFileSync(join(here, "sw-template.js"), "utf8"),
        core: readFileSync(join(here, "swCore.js"), "utf8"),
        precache,
        version: versionFor(precache, html, contents),
      });
      this.emitFile({
        type: "asset",
        fileName: "licenses/fonts.txt",
        source: fontLicenses(join(root, "node_modules"), FONT_FAMILIES),
      });
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
