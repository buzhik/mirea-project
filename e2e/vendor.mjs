// Для локальных проверок: на сервере Docker сам скачивает KaTeX в public/vendor (см. Dockerfile).
// Здесь — берём локальную копию пакета katex, если она есть, и убираем после прогона.
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module";
export function vendorUp(ROOT) {
  const dst = path.join(ROOT, "public", "vendor", "katex"); if (fs.existsSync(dst)) return () => {};
  let src = null; try { src = path.dirname(createRequire(import.meta.url).resolve("katex/dist/katex.min.js")); } catch (e) {}
  if (!src) for (const p of ["/opt/npm-tools/node_modules/katex/dist"]) if (fs.existsSync(p)) src = p;
  if (!src) return () => {};
  fs.mkdirSync(path.join(dst, "contrib"), { recursive: true });
  fs.copyFileSync(path.join(src, "katex.min.js"), path.join(dst, "katex.min.js"));
  fs.copyFileSync(path.join(src, "contrib", "auto-render.min.js"), path.join(dst, "contrib", "auto-render.min.js"));
  return () => fs.rmSync(path.join(ROOT, "public", "vendor"), { recursive: true, force: true });
}
