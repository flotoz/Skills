import { writeFileSync } from "node:fs";
import { importTool } from "./mise-tool.mjs";

const INSTALL =
  "mise exec -C <skill-dir> -- playwright install chromium-headless-shell";

const DARK_BLOCK =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*?)\n\s*\}/;
const WEBP_QUALITY = 0.9;

export const themed = (svg, theme) =>
  svg.replace(DARK_BLOCK, theme === "dark" ? "$1" : "");

export const launchBrowser = async () => {
  const { chromium } = await importTool("playwright");
  try {
    return await chromium.launch();
  } catch (error) {
    throw new Error(`no browser to draw the WebP: run ${INSTALL}`, {
      cause: error,
    });
  }
};

export const writeWebp = async (
  svg,
  base,
  browser,
  { scale = 2, themes = ["light", "dark"] } = {},
) => {
  const page = await browser.newPage();
  const viewBox = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(" ")
    .map(Number);
  const written = [];
  try {
    for (const theme of themes) {
      const encoded = await page.evaluate(
        async ({ source, width, height, quality }) => {
          const image = new Image();
          image.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(source)))}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(image, 0, 0, width, height);
          return canvas.toDataURL("image/webp", quality).split(",")[1];
        },
        {
          source: theme ? themed(svg, theme) : svg,
          width: viewBox[2] * scale,
          height: viewBox[3] * scale,
          quality: WEBP_QUALITY,
        },
      );
      const path = theme ? `${base}-${theme}.webp` : `${base}.webp`;
      writeFileSync(path, Buffer.from(encoded, "base64"));
      written.push(path);
    }
  } finally {
    await page.close();
  }
  return written;
};
