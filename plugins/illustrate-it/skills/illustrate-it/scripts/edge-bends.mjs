#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const MAX_BENDS = 2;
const VISIBLE_JOG_PX = 4;

const step = (delta) =>
  Math.abs(delta) < VISIBLE_JOG_PX ? 0 : Math.sign(delta);
const direction = (from, to) =>
  [step(to.x - from.x), step(to.y - from.y)].join();

export const bendCount = (points) => {
  const headings = points
    .slice(1)
    .map((to, i) => direction(points[i], to))
    .filter((heading) => heading !== "0,0");
  return headings.filter((heading, i) => i > 0 && heading !== headings[i - 1])
    .length;
};

const edgeName = (id) => {
  const ends = id.replace(/^L_/, "").replace(/_\d+$/, "").split("_");
  return ends.length === 2 ? `${ends[0]} → ${ends[1]}` : id;
};

export const bendProblems = (svg) =>
  [...svg.matchAll(/<path\b[^>]*\bflowchart-link\b[^>]*>/g)].flatMap(
    ([path]) => {
      const id = path.match(/\bdata-id="([^"]+)"/)?.[1] ?? "an edge";
      const encoded = path.match(/\bdata-points="([^"]+)"/)?.[1];
      if (!encoded) return [];
      const bends = bendCount(
        JSON.parse(Buffer.from(encoded, "base64").toString("utf8")),
      );
      return bends > MAX_BENDS
        ? [
            `${edgeName(id)} bends ${bends} times, keep at most ${MAX_BENDS}: reorder the declarations, move a node across a subgraph, or flip LR/TD`,
          ]
        : [];
    },
  );

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = process.argv
    .slice(2)
    .flatMap((file) =>
      bendProblems(readFileSync(file, "utf8")).map(
        (problem) => `${file}: ${problem}`,
      ),
    );
  problems.forEach((problem) => console.error(`BENDS ${problem}`));
  process.exit(problems.length > 0 ? 1 : 0);
}
