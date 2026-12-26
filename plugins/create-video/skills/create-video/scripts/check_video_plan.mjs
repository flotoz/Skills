import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const VALID_DESTINATIONS = new Set([
  "youtube",
  "web",
  "shorts",
  "reels",
  "tiktok",
  "linkedin",
  "web-article",
  "pr",
  "github",
  "custom",
]);

const VALID_ASPECT_RATIOS = new Set([
  "16:9",
  "9:16",
  "1:1",
  "4:5",
  "21:9",
  "2.39:1",
  "4:3",
  "16:3",
]);

const VALID_ENGINES = new Set([
  "html-playwright",
  "hyperframes",
  "remotion",
  "manim",
  "ffmpeg",
  "auto-editor",
  "melt",
  "blender",
  "threejs",
  "hunyuan3d",
  "genai-t2v",
  "genai-i2v",
  "hybrid",
]);

const GENERATIVE_ENGINES = new Set(["genai-t2v", "genai-i2v", "hybrid"]);
const DIRECT_GENAI_ENGINES = new Set(["genai-t2v", "genai-i2v"]);

const DESTINATION_RATIOS = new Map([
  ["youtube", new Set(["16:9", "21:9", "2.39:1", "4:3", "16:3"])],
  ["web", new Set(["16:9", "21:9", "2.39:1", "4:3", "16:3"])],
  ["shorts", new Set(["9:16"])],
  ["reels", new Set(["9:16"])],
  ["tiktok", new Set(["9:16"])],
  ["linkedin", new Set(["1:1", "4:5"])],
  ["web-article", new Set(["16:9"])],
  ["pr", new Set(["16:9"])],
  ["github", new Set(["16:9"])],
  ["custom", VALID_ASPECT_RATIOS],
]);

const STANDARD_DELIVERY_DESTINATIONS = new Set([
  "youtube",
  "web",
  "shorts",
  "reels",
  "tiktok",
  "linkedin",
  "web-article",
]);
const REQUIRED_DECISIONS = [
  "duration",
  "story",
  "characters",
  "style",
  "audio",
];
const DECISION_MAKERS = new Set(["user", "brief", "assumed"]);
const REQUIRED_VIRAL_ROLES = ["hook", "problem", "solution", "cta"];

const VALID_FORMATS = new Set(["mp4", "webm"]);
const MIN_FPS = 12;
const MAX_DELIVERY_FPS = 60;
const MAX_FPS = 240;
const MIN_SCENE_SEC = 0.5;
const MAX_SCENE_SEC = 600;
const MAX_GENAI_SHOT_SEC = 8;
const MAX_TOTAL_DURATION_SEC = 7200;
const MAX_HOOK_SEC = 3;
const DURATION_TOLERANCE_SEC = 0.5;
const WORDS_PER_SECOND_MAX = 3.2;
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const PAD_TWO = 2;
const PAD_THREE = 3;
const ZERO = 0;
const STEP_ONE = 1;
const SINGLE_SCENE = 1;
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const CLI_ARGS_START = 2;
const ARGV_SCRIPT_INDEX = 1;
const NEXT_OFFSET = 1;
const DURATION_DECIMALS = 1;
const UTF8_BOM_PATTERN = /^\uFEFF/;

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > ZERO;
}

function isFinitePositive(value) {
  return typeof value === "number" && Number.isFinite(value) && value > ZERO;
}

function isFiniteNonNegative(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= ZERO;
}

function requireSetValue(value, allowed, fieldName, errors) {
  if (!allowed.has(value)) {
    errors.push(`${fieldName} must be one of: ${[...allowed].join(", ")}`);
  }
}

function validateMetadata(plan, errors) {
  if (!isNonEmptyString(plan.title)) {
    errors.push("title must be a non-empty string");
  }
  requireSetValue(plan.destination, VALID_DESTINATIONS, "destination", errors);
  requireSetValue(plan.aspectRatio, VALID_ASPECT_RATIOS, "aspectRatio", errors);
  requireSetValue(plan.engine, VALID_ENGINES, "engine", errors);
  requireSetValue(plan.format, VALID_FORMATS, "format", errors);
  if (!isFinitePositive(plan.fps) || plan.fps < MIN_FPS || plan.fps > MAX_FPS) {
    errors.push(`fps must be between ${MIN_FPS} and ${MAX_FPS}`);
  }
  if (
    !isFinitePositive(plan.targetDurationSec) ||
    plan.targetDurationSec > MAX_TOTAL_DURATION_SEC
  ) {
    errors.push(
      `targetDurationSec must be between ${ZERO} and ${MAX_TOTAL_DURATION_SEC}`,
    );
  }
}

function validateDestinationConstraints(plan, errors, warnings) {
  const allowedRatios = DESTINATION_RATIOS.get(plan.destination);
  if (
    allowedRatios &&
    VALID_ASPECT_RATIOS.has(plan.aspectRatio) &&
    !allowedRatios.has(plan.aspectRatio)
  ) {
    errors.push(
      `destination "${plan.destination}" requires aspectRatio in: ${[...allowedRatios].join(", ")}`,
    );
  }
  if (plan.destination === "web-article" && plan.format !== "webm") {
    errors.push('destination "web-article" requires format "webm"');
  }
  if (
    plan.aspectRatio === "16:3" &&
    (plan.destination === "youtube" || plan.destination === "web")
  ) {
    warnings.push(
      `aspectRatio "16:3" is an ultra-panoramic format and will heavily letterbox on "${plan.destination}" (prefer 16:9 or 2.39:1 for standard players)`,
    );
  }
  if (
    isFinitePositive(plan.fps) &&
    plan.fps > MAX_DELIVERY_FPS &&
    STANDARD_DELIVERY_DESTINATIONS.has(plan.destination)
  ) {
    warnings.push(
      `fps ${plan.fps} exceeds the standard ${MAX_DELIVERY_FPS} fps delivery cap on "${plan.destination}"; use >60 fps only for slow-motion capture/mastering`,
    );
  }
  if (plan.factChecked === false) {
    warnings.push(
      "factChecked is false; verify factual claims, charts, and illustrations against sources before rendering",
    );
  }
}

function usesGenerativeEngine(plan) {
  if (GENERATIVE_ENGINES.has(plan.engine)) {
    return true;
  }
  return (
    Array.isArray(plan.scenes) &&
    plan.scenes.some((scene) => scene && GENERATIVE_ENGINES.has(scene.engine))
  );
}

// The plan flag covers scenes on the plan's engine; a scene that names its own
// generative engine may be external, so it must carry its own flag.
function isFullyAgentNative(plan) {
  if (GENERATIVE_ENGINES.has(plan.engine) && plan.agentNative !== true) {
    return false;
  }
  const scenes = Array.isArray(plan.scenes) ? plan.scenes : [];
  return scenes.every(
    (scene) =>
      !GENERATIVE_ENGINES.has(scene?.engine) || scene.agentNative === true,
  );
}

function validateBudgetAndApproval(plan, errors, warnings) {
  const isGenerative = usesGenerativeEngine(plan);
  if (isGenerative && plan.estimatedCostUsd === undefined) {
    errors.push(
      "generative engine requires estimatedCostUsd (use 0 for local GPU or an unmetered agent-native tool)",
    );
  }
  if (
    plan.estimatedCostUsd !== undefined &&
    !isFiniteNonNegative(plan.estimatedCostUsd)
  ) {
    errors.push("estimatedCostUsd must be a non-negative number");
    return;
  }
  const cost = plan.estimatedCostUsd ?? ZERO;
  const usesExternalApi =
    isGenerative && plan.localOnly !== true && !isFullyAgentNative(plan);
  if ((cost > ZERO || usesExternalApi) && plan.apiApproved !== true) {
    errors.push(
      "paid or external API plans require explicit apiApproved: true (or localOnly: true for local GPU, agentNative: true for the host agent's built-in tool, repeated on each scene that sets its own generative engine; both at zero cost)",
    );
  }
  if (isGenerative && !isNonEmptyString(plan.styleAnchor)) {
    warnings.push(
      "generative engine should define styleAnchor for visual consistency",
    );
  }
}

function countWords(text) {
  if (!isNonEmptyString(text)) {
    return ZERO;
  }
  return text.trim().split(/\s+/).length;
}

function validateSceneIdentity(scene, label, context) {
  if (!isNonEmptyString(scene.id)) {
    context.errors.push(`${label}.id must be a non-empty string`);
    return;
  }
  if (context.seenIds.has(scene.id)) {
    context.errors.push(`${label}.id "${scene.id}" is duplicated`);
    return;
  }
  context.seenIds.add(scene.id);
}

function validateSceneEngineAndPacing(scene, label, context) {
  if (scene.engine !== undefined && !VALID_ENGINES.has(scene.engine)) {
    context.errors.push(
      `${label}.engine "${scene.engine}" must be one of: ${[...VALID_ENGINES].join(", ")}`,
    );
    return;
  }
  const effectiveEngine = scene.engine ?? context.engine;
  if (
    DIRECT_GENAI_ENGINES.has(effectiveEngine) &&
    scene.durationSec > MAX_GENAI_SHOT_SEC
  ) {
    context.warnings.push(
      `${label} (${scene.id}) is ${scene.durationSec}s; split generative shots to <= ${MAX_GENAI_SHOT_SEC}s`,
    );
  }
  const words = countWords(scene.narration);
  if (words > ZERO && words / scene.durationSec > WORDS_PER_SECOND_MAX) {
    context.warnings.push(
      `${label} (${scene.id}) narration (${words} words in ${scene.durationSec}s) exceeds ${WORDS_PER_SECOND_MAX} words/s`,
    );
  }
}

function validateScene(scene, index, context) {
  const label = `scenes[${index}]`;
  if (!scene || typeof scene !== "object") {
    context.errors.push(`${label} must be an object`);
    return ZERO;
  }
  validateSceneIdentity(scene, label, context);
  if (!isNonEmptyString(scene.visual)) {
    context.errors.push(`${label}.visual must be a non-empty string`);
  }
  if (
    !isFinitePositive(scene.durationSec) ||
    scene.durationSec < MIN_SCENE_SEC ||
    scene.durationSec > MAX_SCENE_SEC
  ) {
    context.errors.push(
      `${label}.durationSec must be between ${MIN_SCENE_SEC} and ${MAX_SCENE_SEC}`,
    );
    return ZERO;
  }
  validateSceneEngineAndPacing(scene, label, context);
  return scene.durationSec;
}

function validateSceneCollectionSummary(plan, totalDuration, errors, warnings) {
  if (
    isFinitePositive(plan.targetDurationSec) &&
    Math.abs(totalDuration - plan.targetDurationSec) > DURATION_TOLERANCE_SEC
  ) {
    errors.push(
      `sum of scene durations (${totalDuration.toFixed(DURATION_DECIMALS)}s) differs from targetDurationSec (${plan.targetDurationSec}s) by more than ${DURATION_TOLERANCE_SEC}s`,
    );
  }
  const firstScene = plan.scenes[ZERO];
  if (
    firstScene &&
    isFinitePositive(firstScene.durationSec) &&
    firstScene.durationSec > MAX_HOOK_SEC &&
    plan.scenes.length > SINGLE_SCENE
  ) {
    warnings.push(
      `opening scene "${firstScene.id}" is ${firstScene.durationSec}s; aim for a crisp hook within ${MAX_HOOK_SEC}s`,
    );
  }
  const hasNarration = plan.scenes.some(
    (scene) => scene && isNonEmptyString(scene.narration),
  );
  if (hasNarration && plan.subtitles !== true) {
    warnings.push(
      "plan has narration; set subtitles: true to keep output accessible for muted playback",
    );
  }
  if (plan.structure === "viral") {
    const roles = new Set(
      plan.scenes
        .map((scene) =>
          isNonEmptyString(scene?.role) ? scene.role.trim().toLowerCase() : "",
        )
        .filter(Boolean),
    );
    const missing = REQUIRED_VIRAL_ROLES.filter((role) => !roles.has(role));
    if (missing.length > ZERO) {
      warnings.push(
        `viral structure is missing scene role(s): ${missing.join(", ")} (expected hook, problem, solution, optional surprise, cta)`,
      );
    }
  }
}

function validateScenes(plan, errors, warnings) {
  if (!Array.isArray(plan.scenes) || plan.scenes.length === ZERO) {
    errors.push("scenes must be a non-empty array");
    return;
  }
  const context = { engine: plan.engine, seenIds: new Set(), errors, warnings };
  let totalDuration = ZERO;
  for (let index = ZERO; index < plan.scenes.length; index += STEP_ONE) {
    totalDuration += validateScene(plan.scenes[index], index, context);
  }
  validateSceneCollectionSummary(plan, totalDuration, errors, warnings);
}

function validateDecisions(plan, errors, warnings) {
  if (plan.decisions === undefined) {
    return;
  }
  if (
    !plan.decisions ||
    typeof plan.decisions !== "object" ||
    Array.isArray(plan.decisions)
  ) {
    errors.push("decisions must be an object");
    return;
  }
  // Plans written before the style catalogue say imageStyle.
  const { imageStyle, ...decisions } = plan.decisions;
  decisions.style ??= imageStyle;
  for (const key of REQUIRED_DECISIONS) {
    if (!isNonEmptyString(decisions[key]?.value)) {
      errors.push(`decisions.${key}.value must be a non-empty string`);
    }
    requireSetValue(
      decisions[key]?.by,
      DECISION_MAKERS,
      `decisions.${key}.by`,
      errors,
    );
  }
  const assumed = Object.keys(decisions).filter(
    (key) => decisions[key]?.by === "assumed",
  );
  if (assumed.length > ZERO) {
    warnings.push(
      `the user did not choose: ${assumed.join(", ")}; ask before the full render, or list these choices in the final answer if the user delegated them`,
    );
  }
}

export function validateVideoPlan(plan) {
  const errors = [];
  const warnings = [];
  if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
    return { valid: false, errors: ["plan must be a JSON object"], warnings };
  }
  validateMetadata(plan, errors);
  validateDestinationConstraints(plan, errors, warnings);
  validateBudgetAndApproval(plan, errors, warnings);
  validateScenes(plan, errors, warnings);
  validateDecisions(plan, errors, warnings);
  return { valid: errors.length === ZERO, errors, warnings };
}

function padDigits(value, width) {
  return String(value).padStart(width, "0");
}

function formatSrtTimestamp(totalSeconds) {
  const clampedMs = Math.max(ZERO, Math.round(totalSeconds * MS_PER_SECOND));
  const msPerHour = SECONDS_PER_HOUR * MS_PER_SECOND;
  const msPerMinute = SECONDS_PER_MINUTE * MS_PER_SECOND;
  const hours = Math.floor(clampedMs / msPerHour);
  const minutes = Math.floor((clampedMs % msPerHour) / msPerMinute);
  const seconds = Math.floor((clampedMs % msPerMinute) / MS_PER_SECOND);
  const millis = clampedMs % MS_PER_SECOND;
  return `${padDigits(hours, PAD_TWO)}:${padDigits(minutes, PAD_TWO)}:${padDigits(seconds, PAD_TWO)},${padDigits(millis, PAD_THREE)}`;
}

function sanitizeCueText(value) {
  return value
    .trim()
    .replace(/\r\n?/g, "\n")
    .replace(/\n{2,}/g, "\n");
}

function resolveCueText(scene) {
  if (isNonEmptyString(scene?.caption)) {
    return sanitizeCueText(scene.caption);
  }
  if (isNonEmptyString(scene?.narration)) {
    return sanitizeCueText(scene.narration);
  }
  return "";
}

export function generateSrt(plan) {
  if (!plan || !Array.isArray(plan.scenes)) {
    return "";
  }
  const blocks = [];
  let cursor = ZERO;
  let cueIndex = STEP_ONE;
  for (const scene of plan.scenes) {
    const start = cursor;
    cursor += isFinitePositive(scene?.durationSec) ? scene.durationSec : ZERO;
    const text = resolveCueText(scene);
    if (!text) {
      continue;
    }
    blocks.push(
      `${cueIndex}\n${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(cursor)}\n${text}`,
    );
    cueIndex += STEP_ONE;
  }
  return blocks.length > ZERO ? `${blocks.join("\n\n")}\n` : "";
}

export function parseCliArgs(argv) {
  let planPath;
  let srtPath;
  for (let index = ZERO; index < argv.length; index += STEP_ONE) {
    const token = argv[index];
    if (token === "--srt") {
      const next = argv[index + NEXT_OFFSET];
      if (!isNonEmptyString(next) || next.startsWith("--")) {
        return { error: "--srt requires an output file path" };
      }
      srtPath = next;
      index += STEP_ONE;
      continue;
    }
    if (token.startsWith("--")) {
      return { error: `Unknown flag: ${token}` };
    }
    if (!planPath) {
      planPath = token;
      continue;
    }
    return { error: `Unexpected argument: ${token}` };
  }
  if (!planPath) {
    return {
      error:
        "Usage: node check_video_plan.mjs <video-plan.json> [--srt output.srt]",
    };
  }
  return { planPath, srtPath };
}

function readPlanJson(planPath) {
  const raw = readFileSync(planPath, "utf8").replace(UTF8_BOM_PATTERN, "");
  return JSON.parse(raw);
}

function reportValidation(result) {
  for (const warning of result.warnings) {
    console.warn(`WARN  ${warning}`);
  }
  for (const err of result.errors) {
    console.error(`ERROR ${err}`);
  }
}

export function runCli(argv) {
  const parsed = parseCliArgs(argv);
  if (parsed.error) {
    console.error(parsed.error);
    return EXIT_FAILURE;
  }
  let plan;
  try {
    plan = readPlanJson(parsed.planPath);
  } catch (error) {
    console.error(
      `Failed to read JSON from ${parsed.planPath}: ${error.message}`,
    );
    return EXIT_FAILURE;
  }
  const result = validateVideoPlan(plan);
  reportValidation(result);
  if (!result.valid) {
    return EXIT_FAILURE;
  }
  if (parsed.srtPath) {
    writeFileSync(parsed.srtPath, generateSrt(plan), "utf8");
    console.log(`SRT   wrote ${parsed.srtPath}`);
  }
  console.log(
    `OK    ${parsed.planPath} (${plan.scenes.length} scene(s), ${plan.targetDurationSec}s, ${plan.engine})`,
  );
  return EXIT_SUCCESS;
}

if (
  process.argv[ARGV_SCRIPT_INDEX] &&
  import.meta.url ===
    pathToFileURL(realpathSync(process.argv[ARGV_SCRIPT_INDEX])).href
) {
  process.exit(runCli(process.argv.slice(CLI_ARGS_START)));
}
