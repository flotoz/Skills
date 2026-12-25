// Only used with --online: sends the names and versions of locked packages and
// actions to OSV (advisories, malicious packages) and deps.dev (publication
// dates), and downloads the CISA list of exploited CVEs. Nothing else leaves.
import { basename } from "node:path";

const OSV = "https://api.osv.dev/v1";
const DEPS_DEV = "https://api.deps.dev/v3/systems";
const KEV =
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";
const SYSTEMS = {
  npm: "npm",
  PyPI: "pypi",
  "crates.io": "cargo",
  Go: "go",
  RubyGems: "rubygems",
  Maven: "maven",
  NuGet: "nuget",
};
const MAX_DATES = 2000;
const MAX_ADVISORIES = 400;

const list = (ecosystem, pairs) =>
  pairs
    .filter(([name, version]) => name && /^\d/.test(version ?? ""))
    .map(([name, version]) => ({ ecosystem, name, version }));
const publicNpm = (url) =>
  !url || /^https:\/\/registry\.(npmjs\.org|yarnpkg\.com)\//.test(url);

function npmLock(content) {
  const { packages, dependencies } = JSON.parse(content);
  if (packages)
    return Object.entries(packages)
      .filter(
        ([path, item]) =>
          path.includes("node_modules/") &&
          !item.link &&
          publicNpm(item.resolved),
      )
      .map(([path, item]) => [
        item.name ?? path.split("node_modules/").at(-1),
        item.version,
      ]);
  const walk = (tree) =>
    Object.entries(tree ?? {}).flatMap(([name, item]) => [
      ...(publicNpm(item.resolved) ? [[name, item.version]] : []),
      ...walk(item.dependencies),
    ]);
  return walk(dependencies);
}
function yarnLock(content) {
  return content
    .split(/\n(?=\S)/)
    .filter(
      (block) =>
        !/@(workspace|file|link|portal|patch):/.test(block.split("\n")[0]),
    )
    .filter((block) => publicNpm(/^\s+resolved "([^"]+)"/m.exec(block)?.[1]))
    .map((block) => [
      /^"?((?:@[^/"]+\/)?[^@"\s]+)@/.exec(block)?.[1],
      /^\s+version:? "?([^"\s]+)"?/m.exec(block)?.[1],
    ]);
}
const tomlLock = (content, isPublic) =>
  content
    .split(/^\[\[package\]\]\s*$/m)
    .slice(1)
    .filter(isPublic)
    .map((block) => [
      /^name = "([^"]+)"/m.exec(block)?.[1],
      /^version = "([^"]+)"/m.exec(block)?.[1],
    ]);
const all = (content, pattern) =>
  [...content.matchAll(pattern)].map(([, name, version]) => [name, version]);

const READERS = [
  [/^(package-lock|npm-shrinkwrap)\.json$/, "npm", npmLock],
  [
    /^pnpm-lock\.yaml$/,
    "npm",
    (content) =>
      all(
        content.slice(Math.max(0, content.search(/^packages:/m))),
        /^ {2}['"]?\/?((?:@[^/@\s]+\/)?[^/@\s'"]+)[@/](\d[^('":\s]*)/gm,
      ),
  ],
  [/^yarn\.lock$/, "npm", yarnLock],
  [
    /^bun\.lock$/,
    "npm",
    (content) => all(content, /\["((?:@[^/"]+\/)?[^@"]+)@(\d[^"]*)"/g),
  ],
  [
    /^uv\.lock$/,
    "PyPI",
    (content) =>
      tomlLock(content, (block) =>
        /^source = \{ registry = "https:\/\/pypi\.org/m.test(block),
      ),
  ],
  [
    /^poetry\.lock$/,
    "PyPI",
    (content) =>
      tomlLock(content, (block) => !/^\[package\.source\]/m.test(block)),
  ],
  [
    /^Cargo\.lock$/,
    "crates.io",
    (content) =>
      tomlLock(content, (block) =>
        /^source = "(registry\+https:\/\/github\.com\/rust-lang|sparse\+https:\/\/index\.crates\.io)/m.test(
          block,
        ),
      ),
  ],
  [
    /^requirements.*\.txt$/,
    "PyPI",
    (content) =>
      /^\s*(-i|--index-url|--extra-index-url)\b/m.test(content)
        ? []
        : all(
            content,
            /^([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*==\s*([\w.!+-]+)/gm,
          ),
  ],
  [
    /^Pipfile\.lock$/,
    "PyPI",
    (content) => {
      const { default: main, develop } = JSON.parse(content);
      return Object.entries({ ...develop, ...main }).map(([name, item]) => [
        name,
        item.version?.replace(/^==/, ""),
      ]);
    },
  ],
  [
    /^go\.mod$/,
    "Go",
    (content) =>
      all(content, /^(?:require\s+|\t)([\w.-]+\.[\w./~-]+) v(\d\S*)/gm),
  ],
  [
    /^Gemfile\.lock$/,
    "RubyGems",
    (content) =>
      content
        .split(/\n(?=[A-Z])/)
        .filter(
          (block) =>
            block.startsWith("GEM") &&
            !/remote: (?!https:\/\/rubygems\.org)/.test(block),
        )
        .flatMap((block) =>
          all(block, /^ {4}([\w.-]+) \((\d[^)-]*)[^)]*\)$/gm),
        ),
  ],
  [
    /^composer\.lock$/,
    "Packagist",
    (content) => {
      const lock = JSON.parse(content);
      return [...(lock.packages ?? []), ...(lock["packages-dev"] ?? [])]
        .filter((item) =>
          (item["notification-url"] ?? "").startsWith("https://packagist.org"),
        )
        .map((item) => [item.name, item.version?.replace(/^v/, "")]);
    },
  ],
  [
    /^packages\.lock\.json$/,
    "NuGet",
    (content) =>
      Object.values(JSON.parse(content).dependencies ?? {}).flatMap((group) =>
        Object.entries(group).map(([name, item]) => [name, item.resolved]),
      ),
  ],
  [
    /\.lockfile$/,
    "Maven",
    (content) => all(content, /^([\w.-]+:[\w.-]+):([\w.-]+)=/gm),
  ],
];

/** Exact public versions of one lock file; packages of a private registry are left out where the file shows it. */
export function packagesFrom(path, content) {
  const reader = READERS.find(([pattern]) => pattern.test(basename(path)));
  if (!reader) return [];
  try {
    return list(reader[1], reader[2](content));
  } catch {
    return [];
  }
}

/** Actions with an exact version, in the reference or in the comment after a SHA. */
export function actionsFrom(content) {
  return content.split(/\r?\n/).flatMap((line, index) => {
    const match =
      /^\s*(?:-\s+)?uses\s*:\s*["']?([\w.-]+\/[\w.-]+)[^@\s]*@([^\s"']+)["']?(?:\s*#\s*(\S+))?/.exec(
        line,
      );
    const version = /^v?(\d+\.\d+\.\d+)$/.exec(
      /^[0-9a-f]{40,}$/.test(match?.[2] ?? "") ? (match[3] ?? "") : match?.[2],
    )?.[1];
    return version ? [{ name: match[1], version, line: index + 1 }] : [];
  });
}

export function isBefore(a, b) {
  const [left, right] = [a, b].map((version) =>
    version.replace(/^v/, "").split(/[.+-]/).map(Number),
  );
  for (let index = 0; index < 3; index++) {
    const difference = (left[index] || 0) - (right[index] || 0);
    if (difference) return difference < 0;
  }
  return false;
}
const inRange = (version, { events = [] }) => {
  let affected = false;
  for (const event of events) {
    if (event.introduced !== undefined)
      affected ||=
        event.introduced === "0" || !isBefore(version, event.introduced);
    if (event.fixed && !isBefore(version, event.fixed)) affected = false;
    if (event.last_affected && isBefore(event.last_affected, version))
      affected = false;
  }
  return affected;
};

async function call(url, body) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    body,
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}
async function pool(items, size, work) {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]);
    }
  };
  await Promise.all(Array.from({ length: size }, worker));
  return results;
}
// PyPI treats Jinja2, jinja2 and jinja_2 alike; OSV writes one form.
const sameName = (a, b) =>
  a === b ||
  a?.toLowerCase().replace(/[-_.]+/g, "-") ===
    b.toLowerCase().replace(/[-_.]+/g, "-");
const SEVERITIES = ["CRITICAL", "HIGH", "MODERATE", "MEDIUM", "LOW"];
// Text from the network goes to the summary: identifiers and versions only.
const plain = (value) =>
  String(value)
    .replace(/[^\w.@/:+-]/g, "")
    .slice(0, 80);

export async function queryOnline({
  packages,
  actions,
  minDays,
  now = Date.now(),
  request = call,
}) {
  const notes = [];
  const items = [];
  const attempt = async (area, work) => {
    try {
      notes.push({ area, state: "ran", detail: await work() });
    } catch (error) {
      notes.push({ area, state: "FAILED", detail: plain(error.message) });
    }
  };
  const unique = [
    ...new Map(
      packages.map((item) => [
        `${item.ecosystem} ${item.name} ${item.version}`,
        item,
      ]),
    ).values(),
  ];
  const at = ({ file, name, version }) =>
    `${file} ${plain(name)}@${plain(version)}`;

  if (unique.length || actions.length)
    await attempt("advisories and malicious packages (OSV)", async () => {
      const hits = [];
      for (let start = 0; start < unique.length; start += 1000) {
        const part = unique.slice(start, start + 1000);
        const { results } = await request(
          `${OSV}/querybatch`,
          JSON.stringify({
            queries: part.map(({ ecosystem, name, version }) => ({
              package: { ecosystem, name },
              version,
            })),
          }),
        );
        results.forEach(({ vulns = [] }, index) =>
          vulns.forEach(({ id }) => hits.push([id, part[index]])),
        );
      }
      const ids = [...new Set(hits.map(([id]) => id))];
      // Malicious packages first: they must not fall past the limit.
      ids.sort((a, b) => b.startsWith("MAL-") - a.startsWith("MAL-"));
      const details = new Map(
        await pool(ids.slice(0, MAX_ADVISORIES), 15, async (id) => [
          id,
          await request(`${OSV}/vulns/${encodeURIComponent(id)}`),
        ]),
      );
      const actionNames = [...new Set(actions.map(({ name }) => name))];
      const actionFlaws = new Map(
        await pool(actionNames, 10, async (name) => [
          name,
          (
            await request(
              `${OSV}/query`,
              JSON.stringify({
                package: { ecosystem: "GitHub Actions", name },
              }),
            )
          )?.vulns ?? [],
        ]),
      );
      let exploited = new Set();
      let kev = "";
      if (ids.length || [...actionFlaws.values()].some((flaws) => flaws.length))
        try {
          exploited = new Set(
            (await request(KEV)).vulnerabilities.map(({ cveID }) => cveID),
          );
        } catch {
          kev = "; list of exploited CVEs not reachable";
        }
      const known = new Map();
      const report = (flaw, id, place, fixed) => {
        const cve = (flaw?.aliases ?? []).find((alias) =>
          alias.startsWith("CVE-"),
        );
        const malicious = id.startsWith("MAL-");
        const severity = plain(flaw?.database_specific?.severity ?? "UNRATED");
        const level = SEVERITIES.indexOf(severity);
        // Two databases often hold the same CVE: keep the one with a severity.
        const key = `${cve ?? id} ${place}`;
        if (known.has(key) && (level === -1 || known.get(key).level !== -1))
          return;
        known.set(key, {
          level,
          rule: malicious
            ? `${plain(id)} MALICIOUS PACKAGE`
            : `${plain(cve ?? id)} ${severity}${exploited.has(cve) ? ", KNOWN EXPLOITED" : ""}`,
          where: `${place}${malicious ? "" : fixed ? `, fixed in ${plain(fixed)}` : ", no fix listed"}`,
          rank: malicious
            ? 0
            : exploited.has(cve)
              ? 1
              : 2 + (level === -1 ? SEVERITIES.length : level),
        });
      };
      for (const [id, item] of hits) {
        const flaw = details.get(id);
        if (flaw?.withdrawn) continue;
        const fixed = (flaw?.affected ?? [])
          .filter((entry) => sameName(entry.package?.name, item.name))
          .flatMap((entry) => entry.ranges ?? [])
          .filter(
            (range) => range.type !== "GIT" && inRange(item.version, range),
          )
          .flatMap((range) => range.events)
          .map((event) => event.fixed)
          .find((version) => version && isBefore(item.version, version));
        report(flaw, id, at(item), fixed);
      }
      for (const action of actions)
        for (const flaw of actionFlaws.get(action.name) ?? []) {
          const range = (flaw.affected ?? [])
            .filter((entry) => sameName(entry.package?.name, action.name))
            .flatMap((entry) => entry.ranges ?? [])
            .find((entry) => inRange(action.version, entry));
          if (range && !flaw.withdrawn)
            report(
              flaw,
              flaw.id,
              at(action),
              range.events.map((event) => event.fixed).find(Boolean),
            );
        }
      items.push(...[...known.values()].sort((a, b) => a.rank - b.rank));
      const beyond = Math.max(0, ids.length - MAX_ADVISORIES);
      return `${unique.length} package(s), ${actions.length} action(s) sent; ${items.length} candidate(s)${beyond ? `; ${beyond} advisories without details` : ""}${kev}`;
    });

  const dated = unique.filter(({ ecosystem }) => SYSTEMS[ecosystem]);
  if (dated.length)
    await attempt("publication dates (deps.dev)", async () => {
      const asked = dated.slice(0, MAX_DATES);
      let unknown = 0;
      let young = 0;
      await pool(asked, 25, async (item) => {
        const system = SYSTEMS[item.ecosystem];
        const version = system === "go" ? `v${item.version}` : item.version;
        const answer = await request(
          `${DEPS_DEV}/${system}/packages/${encodeURIComponent(item.name)}/versions/${encodeURIComponent(version)}`,
        );
        const published = Date.parse(answer?.publishedAt ?? "");
        if (Number.isNaN(published)) unknown++;
        else if (now - published < minDays * 86_400_000) {
          young++;
          items.push({
            rule: `locked version younger than ${minDays} days`,
            where: `${at(item)}, published ${new Date(published).toISOString().slice(0, 10)}`,
          });
        }
      });
      return `${asked.length} version(s) dated, ${young} too young, ${unknown} unknown${dated.length > asked.length ? `, ${dated.length - asked.length} not asked` : ""}`;
    });
  return { notes, items };
}
