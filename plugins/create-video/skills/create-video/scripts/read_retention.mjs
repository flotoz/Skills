import { existsSync, readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { loadFilm, timeFilm } from "./explainer_film.mjs";

const INTRO_SEC = 30; // YouTube measures the intro after 30 seconds
const USAGE =
  "Usage: node read_retention.mjs <retention.csv> [film.json] [--duration 600]";

// "12,5 %", "0:45" or "45"
function toNumber(cell) {
  const text = cell
    .trim()
    .replace(/[%\s"]/g, "")
    .replace(",", ".");
  if (/^\d+(:\d{1,2}){1,2}$/.test(text)) {
    return text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  }
  return text === "" ? NaN : Number(text);
}

function cells(line) {
  if (line.includes("\t")) return line.split("\t");
  if (line.includes(";")) return line.split(";");
  return line.match(/("[^"]*"|[^,]*)(,|$)/g).map((c) => c.replace(/,$/, ""));
}

// Two first numeric columns: position (percent, seconds or mm:ss), then audience.
export function parseCurve(csv, duration) {
  const rows = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => cells(line).map(toNumber).filter(Number.isFinite))
    .filter((numbers) => numbers.length >= 2);
  if (rows.length < 10) {
    throw new Error(
      "fewer than 10 points: is it the audience retention export?",
    );
  }
  const lastX = Math.max(...rows.map((row) => row[0]));
  // 0 to 1 or 0 to 100: a position in the video, whatever its length.
  const scale =
    lastX <= 1 ? duration : lastX <= 100 && duration > 110 ? duration / 100 : 1;
  const whole = Math.max(...rows.map((row) => row[1])) <= 3 ? 100 : 1;
  return rows
    .map(([x, y]) => ({ at: x * scale, audience: y * whole }))
    .sort((a, b) => a.at - b.at);
}

export function readCurve(points) {
  const end = points.at(-1).at;
  const level = (t) => {
    const i = points.findIndex((p) => p.at >= t);
    if (i <= 0) {
      return points.at(i).audience;
    }
    const [a, b] = [points[i - 1], points[i]];
    const k = b.at === a.at ? 1 : (t - a.at) / (b.at - a.at);
    return a.audience + (b.audience - a.audience) * k;
  };
  const step = Math.max(3, end * 0.02);
  const intro = Math.min(INTRO_SEC, end / 4);
  const windows = [];
  for (let t = intro; t + step <= end * 0.95; t += step / 2) {
    windows.push({ at: t, change: level(t + step) - level(t) });
  }
  // The usual loss is the median: one big drop must not hide itself in a mean.
  const sorted = windows.map((w) => w.change).sort((a, b) => a - b);
  const usual = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const moments = windows.map((w) => ({ ...w, change: w.change - usual }));
  // The steepest point of a window, which is wider than the event itself.
  const pin = (moment, sign) => {
    const inside = points.filter(
      (p) => p.at >= moment.at && p.at <= moment.at + step + 1e-6,
    );
    const slope = (k) => sign * (inside[k].audience - inside[k - 1].audience);
    const steps = inside.slice(1).map((_, k) => k + 1);
    const best = steps.sort((a, b) => slope(b) - slope(a))[0];
    return best === undefined
      ? { ...moment, until: moment.at + step }
      : { ...moment, at: inside[best - 1].at, until: inside[best].at };
  };
  const worst = [...moments].sort((a, b) => a.change - b.change)[0];
  const best = [...moments].sort((a, b) => b.change - a.change)[0];
  return {
    end,
    step,
    intro: { at: intro, kept: level(intro) / Math.max(1, points[0].audience) },
    usualPerMinute: (-usual / step) * 60,
    drop: worst?.change < -1 ? pin(worst, -1) : null,
    spike: best?.change > 1 ? pin(best, 1) : null,
  };
}

export function runCli(argv) {
  try {
    const at = argv.indexOf("--duration");
    const asked = at < 0 ? undefined : Number(argv.splice(at, 2)[1]);
    const [csv, script] = argv;
    if (!csv || (at >= 0 && !(asked > 0))) {
      throw new Error(USAGE);
    }
    if (!existsSync(csv)) {
      throw new Error(`file not found: ${csv}`);
    }
    const timed = script && timeFilm(loadFilm(script));
    const duration = asked ?? timed?.duration;
    if (!duration) {
      throw new Error(
        "give --duration in seconds, or the film.json of the video",
      );
    }
    const curve = readCurve(parseCurve(readFileSync(csv, "utf8"), duration));
    const clock = (t) =>
      `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
    const said = ({ at, until }) => {
      if (!timed) {
        return "";
      }
      const words = timed.words.filter(
        (word) => word.end > at - 2 && word.start < until,
      );
      return `  "${words.map((word) => word.word).join(" ")}"`;
    };
    console.log(
      `INTRO ${Math.round(curve.intro.kept * 100)} % still there after ${Math.round(curve.intro.at)} s`,
    );
    console.log(
      `SLIDE ${curve.usualPerMinute.toFixed(1)} points lost in a usual minute after it`,
    );
    if (curve.drop) {
      console.log(
        `DROP  ${clock(curve.drop.at)}-${clock(curve.drop.until)}  ${curve.drop.change.toFixed(1)} points beyond the usual loss${said(curve.drop)}`,
      );
    }
    if (curve.spike) {
      console.log(
        `SPIKE ${clock(curve.spike.at)}-${clock(curve.spike.until)}  +${curve.spike.change.toFixed(1)} points: watched again, liked or not understood${said(curve.spike)}`,
      );
    }
    if (timed?.match === null) {
      console.log(
        "NOTE  the script has no recorded voice: the sentence is found with estimated times, check it in the video",
      );
    }
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
