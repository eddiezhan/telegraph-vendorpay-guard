import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const sourceDirectory = path.dirname(new URL(import.meta.url).pathname);
const scenePlan = JSON.parse(
  await readFile(path.join(sourceDirectory, "scene-plan.json"), "utf8"),
);
const renderedDirectory = path.resolve(sourceDirectory, "../rendered");
const audioDirectory = path.resolve(sourceDirectory, "../audio");
const outputDirectory = path.resolve(sourceDirectory, "..");
const outputPath = path.join(outputDirectory, "vendorpay-guard-demo.mp4");
const edgeTts = process.env.EDGE_TTS ?? "/data/edge-tts-venv/bin/edge-tts";
const voice = process.env.TTS_VOICE ?? "en-US-AndrewNeural";

await mkdir(audioDirectory, { recursive: true });

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: options.capture ? ["ignore", "pipe", "pipe"] : "inherit",
    });
    let stdout = "";
    let stderr = "";

    if (options.capture) {
      child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });
    }

    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }
      reject(
        new Error(
          `${command} exited ${code}\n${stdout}\n${stderr}`.trim(),
        ),
      );
    });
  });
}

async function mediaDuration(filePath) {
  const { stdout } = await run(
    "ffprobe",
    [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=nw=1:nk=1",
      filePath,
    ],
    { capture: true },
  );
  return Number(stdout.trim());
}

const timeline = [];
for (const [index, scene] of scenePlan.entries()) {
  const audioPath = path.join(
    audioDirectory,
    `${String(index).padStart(2, "0")}-${scene.id}.mp3`,
  );
  await run(edgeTts, [
    "--voice",
    voice,
    "--rate=-6%",
    "--pitch=-2Hz",
    "--text",
    scene.narration,
    "--write-media",
    audioPath,
  ]);
  const audioDuration = await mediaDuration(audioPath);
  const leadIn = index === 0 ? 0.45 : 0.55;
  const tail = index === scenePlan.length - 1 ? 1.0 : 0.55;
  const duration = Math.max(scene.minDuration, audioDuration + leadIn + tail);
  timeline.push({
    ...scene,
    index,
    audioPath,
    audioDuration,
    leadIn,
    tail,
    duration,
  });
  process.stdout.write(
    `${scene.id}: audio=${audioDuration.toFixed(3)}s scene=${duration.toFixed(3)}s\n`,
  );
}

const totalDuration = timeline.reduce((sum, scene) => sum + scene.duration, 0);
if (totalDuration < 120 || totalDuration > 300) {
  throw new Error(`Unsafe total duration: ${totalDuration.toFixed(3)} seconds`);
}

const args = [];
for (const scene of timeline) {
  args.push(
    "-loop",
    "1",
    "-framerate",
    "30",
    "-t",
    scene.duration.toFixed(3),
    "-i",
    path.join(
      renderedDirectory,
      `${String(scene.index).padStart(2, "0")}-${scene.id}.png`,
    ),
  );
}
for (const scene of timeline) {
  args.push("-i", scene.audioPath);
}

const filters = [];
const concatInputs = [];
for (const scene of timeline) {
  const fadeOut = Math.max(0, scene.duration - 0.25);
  filters.push(
    `[${scene.index}:v]` +
      "scale=1920:1080:flags=lanczos,format=yuv420p,setsar=1,fps=30," +
      `fade=t=in:st=0:d=0.24,fade=t=out:st=${fadeOut.toFixed(3)}:d=0.25,` +
      `trim=duration=${scene.duration.toFixed(3)},setpts=PTS-STARTPTS[v${scene.index}]`,
  );
  const audioInput = scenePlan.length + scene.index;
  filters.push(
    `[${audioInput}:a]` +
      "aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo," +
      `adelay=${Math.round(scene.leadIn * 1000)}|${Math.round(scene.leadIn * 1000)},` +
      `apad=pad_dur=${scene.duration.toFixed(3)},` +
      `atrim=duration=${scene.duration.toFixed(3)},asetpts=PTS-STARTPTS[a${scene.index}]`,
  );
  concatInputs.push(`[v${scene.index}][a${scene.index}]`);
}
filters.push(
  `${concatInputs.join("")}concat=n=${scenePlan.length}:v=1:a=1[outv][outa]`,
);

args.push(
  "-filter_complex",
  filters.join(";"),
  "-map",
  "[outv]",
  "-map",
  "[outa]",
  "-c:v",
  "libx264",
  "-preset",
  "medium",
  "-crf",
  "20",
  "-profile:v",
  "high",
  "-level",
  "4.2",
  "-pix_fmt",
  "yuv420p",
  "-r",
  "30",
  "-g",
  "60",
  "-c:a",
  "aac",
  "-b:a",
  "160k",
  "-ar",
  "48000",
  "-ac",
  "2",
  "-color_primaries",
  "bt709",
  "-color_trc",
  "bt709",
  "-colorspace",
  "bt709",
  "-movflags",
  "+faststart",
  "-shortest",
  "-y",
  outputPath,
);

const planOutput = {
  voice,
  totalDuration,
  scenes: timeline.map((scene) => ({
    id: scene.id,
    audioDuration: scene.audioDuration,
    duration: scene.duration,
    narration: scene.narration,
    caption: scene.caption,
  })),
};
await writeFile(
  path.join(outputDirectory, "scene-timeline.json"),
  `${JSON.stringify(planOutput, null, 2)}\n`,
);

process.stdout.write(`total planned duration=${totalDuration.toFixed(3)}s\n`);
await run("ffmpeg", args);
process.stdout.write(`wrote ${outputPath}\n`);
