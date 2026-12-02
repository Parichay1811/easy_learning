#!/usr/bin/env node
// The puppy's story (PUP-002): growth stages, chapter pictures, contest scenes and their
// clips, from story.json. The token comes from REPLICATE_API_TOKEN or the git-ignored
// tools/companion/.env (replicate.mjs). Outputs are copied at once (Replicate deletes
// API outputs after an hour) into .work/story/, each with a sidecar .json (model,
// prompt, seed, prediction id, cost). Nothing about a child is ever sent.
//
//   node story.mjs stages  --only s2 [--takes 3]      stage portraits on green, from the previous stage
//   node story.mjs use                                 copy picks in story-selection.json to .work/story/<id>.png
//   node story.mjs scenes  [--only english-read-1,...] [--takes 2] [--weights default]
//   node story.mjs contests [--takes 2]
//   node story.mjs clips   --kind chapters|contests|growth|companion [--only ...] [--draft]
//   node story.mjs walkposes [--only s2] [--takes 2]  side-on walk pose per grown stage; pick in "walk", then "use"
//   node story.mjs clips   --kind moves [--only s2]   walk + sit-down per grown stage (stand-up = sit-down reversed)
//   add --plan to any of them to print what would run and the cost, without calling the API;
//   --budget <dollars> stops before a run whose estimate is above it; --parallel N (default 4).
import { mkdir, writeFile, copyFile, access, readFile } from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import { upload, run, download, firstUrl } from "./replicate.mjs";

const args = process.argv.slice(2);
const cmd = args[0];
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const only = (opt("--only", "") || "").split(",").filter(Boolean);
const pick = (id) => !only.length || only.includes(id);
const takes = Number(opt("--takes", 2));
const parallel = Number(opt("--parallel", 4));
const plan = flag("--plan");
const budget = opt("--budget") ? Number(opt("--budget")) : Infinity;
const draft = flag("--draft");
const seed0 = Number(opt("--seed", 101));
const t0 = Number(opt("--t0", 1)); // number of the first take, so a redo can sit next to earlier takes
const shots = (opt("--shots", "") || "").split(",").filter(Boolean).map(Number);

const S = JSON.parse(readFileSync(new URL("./story.json", import.meta.url), "utf8"));
const C = JSON.parse(readFileSync(new URL("./clips.json", import.meta.url), "utf8"));
const W = ".work/story";
const SEL = new URL("./story-selection.json", import.meta.url);
const selection = existsSync(SEL) ? JSON.parse(readFileSync(SEL, "utf8")) : { stages: {}, scenes: {}, contests: {} };

// Prices from the model pages (2 December 2026).
const PRICE = { edit: 0.01, image: 0.005, videoSecond: draft ? 0.005 : 0.02 };

const stageById = Object.fromEntries(S.stages.map((s) => [s.id, s]));
const stageRef = (id) => (id === "s1" ? ".work/home.png" : `${W}/${id}.png`);

// ── job runner ────────────────────────────────────────────────────────────────
const jobs = [];
const add = (j) => jobs.push(j);
async function go() {
  const cost = jobs.reduce((s, j) => s + j.cost, 0);
  console.log(`${cmd}: ${jobs.length} job(s), about $${cost.toFixed(2)}${draft ? " (draft)" : ""}`);
  if (plan) { for (const j of jobs) console.log(`  ${j.out}  $${j.cost.toFixed(3)}`); return; }
  if (cost > budget) { console.error(`Estimate $${cost.toFixed(2)} is above --budget ${budget}. Nothing was run.`); process.exit(2); }
  const urls = new Map();
  const up = async (f) => { if (!urls.has(f)) urls.set(f, upload(f)); return urls.get(f); };
  let next = 0, done = 0, failed = 0;
  async function worker() {
    while (next < jobs.length) {
      const j = jobs[next++];
      if (!flag("--force") && existsSync(j.out)) { console.log(`skip ${j.out} (exists)`); continue; }
      try {
        const input = await j.input(up);
        const p = await run(j.model, input, { log: () => {} });
        await download(firstUrl(p.output), j.out);
        const shown = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, typeof v === "string" && v.startsWith("http") ? "(uploaded file)" : Array.isArray(v) ? v.map((x) => (String(x).startsWith("http") ? "(uploaded file)" : x)) : v]));
        await writeFile(j.out.replace(/\.\w+$/, ".json"), JSON.stringify({ model: j.model, prediction: p.id, input: shown, refs: j.refs, predict_time: p.metrics?.predict_time, cost_estimate: j.cost }, null, 1));
        done++;
        console.log(`saved ${j.out} (${p.metrics?.predict_time?.toFixed?.(1) ?? "?"}s)`);
      } catch (e) {
        failed++;
        console.error(`FAILED ${j.out}: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, worker));
  console.log(`${done} made, ${failed} failed`);
}

const editJob = ({ out, prompt, refs, seed, aspect = "match_input_image", weights = "default", turbo = false }) => add({
  out, model: S.models.edit, cost: PRICE.edit, refs,
  input: async (up) => ({ prompt, images: await Promise.all(refs.map(up)), aspect_ratio: aspect, seed, turbo, replicate_weights: weights, disable_safety_checker: false }),
});
const videoJob = ({ out, prompt, image, last, seconds, seed, resolution = "720p" }) => add({
  out, model: S.models.video, cost: seconds * PRICE.videoSecond, refs: [image, last].filter(Boolean),
  input: async (up) => ({ prompt, image: await up(image), ...(last ? { last_frame_image: await up(last) } : {}), duration: seconds, resolution, fps: 24, draft, save_audio: false, prompt_upsampling: false, seed }),
});

// ── commands ─────────────────────────────────────────────────────────────────
if (cmd === "stages") {
  await mkdir(`${W}/stages`, { recursive: true });
  for (const st of S.stages.filter((s) => !s.keep && pick(s.id))) {
    const from = stageRef(st.from);
    if (!plan && !existsSync(from)) { console.error(`${st.id} needs ${from}: pick and "use" ${st.from} first`); continue; }
    for (let t = 1; t <= takes; t++) editJob({ out: `${W}/stages/${st.id}-${t}.png`, prompt: st.edit, refs: [from], seed: seed0 + t });
  }
  await go();
} else if (cmd === "walkposes") {
  // The side-on walk pose for each grown stage (as poses.mjs made it for s1), edited from
  // the stage's seated portrait: the clips that stand up, walk and sit down start or end on it.
  await mkdir(`${W}/moves/poses`, { recursive: true });
  for (const st of S.stages.filter((s) => !s.keep && pick(s.id))) {
    const from = stageRef(st.id);
    if (!plan && !existsSync(from)) { console.error(`${st.id} needs ${from}`); continue; }
    const common = C.poseCommon.replace("blue bandana with the yellow star", `clothes and accessories (${st.look.replace(/^an? /, "")})`);
    const prompt = `${common} ${C.poses.walk.prompt.replace(/[Pp]uppy/g, "dog")}`;
    for (let t = 1; t <= takes; t++) editJob({ out: `${W}/moves/poses/${st.id}-walk-${t}.png`, prompt, refs: [from], seed: seed0 + t });
  }
  await go();
} else if (cmd === "use") {
  for (const [id, take] of Object.entries(selection.stages || {})) {
    await copyFile(`${W}/stages/${take}.png`, `${W}/${id}.png`);
    console.log(`${take} -> ${W}/${id}.png`);
  }
  // story-selection.json "walk": { "s2": "s2-walk-1" } -> .work/story/s2-walk.png
  for (const [id, take] of Object.entries(selection.walk || {})) {
    await copyFile(`${W}/moves/poses/${take}.png`, `${W}/${id}-walk.png`);
    console.log(`${take} -> ${W}/${id}-walk.png`);
  }
} else if (cmd === "scenes") {
  const weights = opt("--weights", "subject_consistency");
  for (const ch of S.chapters.filter((c) => pick(c.id))) {
    const stage = S.chapterStages[ch.id.split("-").pop()];
    const world = S.worlds[ch.world];
    await mkdir(`${W}/chapters/${ch.id}`, { recursive: true });
    ch.shots.forEach((shot, i) => {
      if (shots.length && !shots.includes(i + 1)) return;
      const prompt = `${S.style} Show ${S.identity}, drawn as ${stageById[stage].look}, now in a full scene: ${world.place}. ${shot} ${i === 1 ? `While learning, ${S.powers[ch.skill]}.` : ""} Keep the puppy exactly the same character and the same age as in image 1. Landscape composition with the puppy clearly visible and not too small.`;
      for (let t = t0; t < t0 + takes; t++) editJob({ out: `${W}/chapters/${ch.id}/shot${i + 1}-${t}.png`, prompt, refs: [stageRef(stage)], seed: seed0 + 10 * i + t, aspect: "4:3", weights });
    });
  }
  await go();
} else if (cmd === "contests") {
  await mkdir(`${W}/contests`, { recursive: true });
  for (const c of S.contests.filter((x) => pick(x.id))) {
    const prompt = `${S.style} Show ${S.identity}, drawn as ${stageById[c.stage].look}. ${c.shot} Keep the puppy from image 1 exactly the same character. Landscape composition.`;
    for (let t = 1; t <= takes; t++) editJob({ out: `${W}/contests/${c.id}-${t}.png`, prompt, refs: [stageRef(c.stage)], seed: seed0 + t, aspect: "4:3", weights: "add_characters" });
  }
  await go();
} else if (cmd === "clips") {
  const kind = opt("--kind");
  const tag = opt("--tag", draft ? "draft" : "final"); // a retake can go in its own folder
  if (kind === "chapters") {
    for (const ch of S.chapters.filter((c) => pick(c.id))) {
      const shot = selection.scenes?.[ch.id]?.clip || "shot2";
      const take = selection.scenes?.[ch.id]?.[shot] || `${shot}-1`;
      const img = `${W}/chapters/${ch.id}/${take}.png`;
      await mkdir(`${W}/clips/${tag}/chapters`, { recursive: true });
      videoJob({ out: `${W}/clips/${tag}/chapters/${ch.id}.mp4`, prompt: `${ch.move} Keep every character looking exactly the same, storybook 3D cartoon style, no text.`, image: img, seconds: 5, seed: seed0 });
    }
  } else if (kind === "contests") {
    for (const c of S.contests.filter((x) => pick(x.id))) {
      const img = `${W}/contests/${selection.contests?.[c.id] || `${c.id}-1`}.png`;
      await mkdir(`${W}/clips/${tag}/contests`, { recursive: true });
      videoJob({ out: `${W}/clips/${tag}/contests/${c.id}.mp4`, prompt: `${c.move} Keep every character looking exactly the same, 3D cartoon style, no text.`, image: img, seconds: 5, seed: seed0 });
    }
  } else if (kind === "growth") {
    // Stage n grows into stage n+1: first frame one, last frame the next, on green.
    for (let i = 0; i < S.stages.length - 1; i++) {
      const a = S.stages[i], b = S.stages[i + 1];
      if (!pick(b.id)) continue;
      await mkdir(`${W}/clips/${tag}/growth`, { recursive: true });
      videoJob({ out: `${W}/clips/${tag}/growth/${a.id}-${b.id}.mp4`, prompt: `Locked-off static camera on a flat pure green chroma-key background, no shadow, no other objects, no text. The puppy sits happily, then a gentle swirl of soft golden sparkles wraps around it and it grows smoothly bigger and older into the dog in the last frame, staying the same character, sitting in the same spot, smiling at the viewer.`, image: stageRef(a.id), last: stageRef(b.id), seconds: 4, seed: seed0 });
    }
  } else if (kind === "companion") {
    // The seated companion set (clips.json) for each grown stage, first and last frame on its home pose.
    // --clips talk: only those (a retake). "grownPrompt" replaces "prompt" for a grown dog
    // (the talk's "small head nods" became deep ducks of the head on s2 to s4).
    const only2 = (opt("--clips", "") || "").split(",").filter(Boolean);
    const seated = C.clips.filter((c) => !c.from && !c.to && !c.move && (!only2.length || only2.includes(c.id)));
    for (const st of S.stages.filter((s) => !s.keep && pick(s.id))) {
      await mkdir(`${W}/clips/${tag}/companion/${st.id}`, { recursive: true });
      const common = C.common.replace("A cute 3D cartoon puppy with golden fur and a blue bandana with a yellow star", `The 3D cartoon character in the image, ${st.look},`).replace("The puppy", "The dog");
      for (const c of seated) {
        videoJob({ out: `${W}/clips/${tag}/companion/${st.id}/${c.id}.mp4`, prompt: `${common} ${(c.grownPrompt || c.prompt).replace(/[Pp]uppy/g, "dog")}`, image: stageRef(st.id), last: stageRef(st.id), seconds: c.seconds, seed: c.seed ?? seed0 });
      }
    }
  } else if (kind === "moves") {
    // The grown stages' walk and sit-down (clips.json "move" clips, "from"/"to" on the
    // stage's walk pose or seated portrait). The stand-up is the sit-down played
    // backwards, as for s1 (docs/companion/PIPELINE.md).
    const which = (opt("--moves", "walk,sitDown") || "").split(",");
    const moves = C.clips.filter((c) => c.move && which.includes(c.id));
    for (const st of S.stages.filter((s) => !s.keep && pick(s.id))) {
      const walkPose = `${W}/${st.id}-walk.png`;
      if (!plan && !existsSync(walkPose)) { console.error(`${st.id} needs ${walkPose}: pick it in story-selection.json "walk", then "use"`); continue; }
      await mkdir(`${W}/clips/${tag}/moves/${st.id}`, { recursive: true });
      const common = C.commonMove.replace("A cute 3D cartoon puppy with golden fur and a blue bandana with a yellow star", `The 3D cartoon character in the image, ${st.look},`).replace("The puppy", "The dog");
      const ref = (p) => (p === "walk" ? walkPose : stageRef(st.id));
      for (const c of moves) {
        videoJob({ out: `${W}/clips/${tag}/moves/${st.id}/${c.id}.mp4`, prompt: `${common} ${c.prompt.replace(/[Pp]uppy/g, "dog")}`, image: ref(c.from), last: ref(c.to), seconds: c.seconds, seed: c.seed ?? seed0 });
      }
    }
  } else {
    console.error("--kind chapters|contests|growth|companion|moves");
    process.exit(1);
  }
  await go();
} else {
  console.error("usage: node story.mjs stages|use|scenes|contests|clips ... (see the top of this file)");
  process.exit(1);
}
