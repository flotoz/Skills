import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SKILL_DIRECTORY = join(dirname(fileURLToPath(import.meta.url)), "..");
export const INSTALL = "mise install -C <skill-dir>";

const packageDirectory = (name) => {
  try {
    const installed = execFileSync("mise", ["where", `npm:${name}`], {
      cwd: SKILL_DIRECTORY,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return join(installed, "node_modules", name);
  } catch (error) {
    throw new Error(`${name} is missing: run ${INSTALL}`, { cause: error });
  }
};

const esmEntry = (manifest) => {
  let entry = manifest.exports?.["."] ?? manifest.exports;
  while (entry && typeof entry === "object")
    entry = entry.import ?? entry.default;
  return entry ?? manifest.module ?? manifest.main;
};

export const importTool = async (name, subpath) => {
  const directory = packageDirectory(name);
  const file =
    subpath ??
    esmEntry(JSON.parse(readFileSync(join(directory, "package.json"), "utf8")));
  return import(pathToFileURL(join(directory, file)).href);
};
