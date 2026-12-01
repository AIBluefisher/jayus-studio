# 3D Coding LLM: Project Proposal

**Goal.** Train an open model (Qwen 4 27B or MiniMax 3.1 Pro) into a 3D coding agent: one that writes programs which build, render and *behave* like the target, and that fixes them by looking at the result. The target runtimes are Web3D (Three.js / R3F), Blender, CAD and Unity. Web3D is one of them, not the main stack. How data types are split across runtimes is still to be agreed with collaborators.

**Why code.** Executable 3D code is a rare kind of data: every sample can be run, rendered, measured and changed on purpose. The same program can therefore supervise mid-training (code ↔ pixels), SFT (agent trajectories), preference learning (repaired ≻ broken) and RL (verifiable rewards), and it can also serve as a benchmark reference.

**Where the field is.** Frontier agents in Codex or Claude Code with a Blender MCP now do the strongest 3D work. Harnesses lift executability to about 97% without improving shape quality, and function, physics and interactive state are still mostly unsolved. Public training data is CAD and Blender, single-turn and object-level. Web3D code is scarce and Unity code absent, and multi-turn data is scarce in every runtime. Only five agent systems train weights, and none trains on free-form Three.js or bpy.

> **Scope note (2026-12-01).** The post-training design this proposal summarises (`3d_capability_post_training.md`: Web3D + Simulation, browser only) is out of date. The newest version, still to be shared, also covers Blender, CAD and Unity. §2, §4 and §5 are written for the wider scope; numbers from the old browser batch are labelled as such. **The data types and their mix across runtimes are open and need discussion with collaborators**; no shares are fixed here.

This proposal condenses the six project materials into one plan. Each part has five subsections: existing work, coverage and overlaps, a general pipeline, what is missing, and our plan. §6 connects the parts into one training system.

| Part | Source material | One-line conclusion |
|---|---|---|
| §1 Benchmarks | Benchmark survey notes (17 benchmarks) | Executability is solved; behaviour, physics and state are not, and leakage is not checked |
| §2 Datasets | Dataset survey notes (~17 datasets, ~3.06M items) | Public CAD and Blender data can seed two of our four runtimes; Web3D and Unity have almost nothing, and multi-turn data is scarce everywhere |
| §3 Pre-training | Encoded Vision capability map + explainer | Turn executable projects into verified code ↔ pixel ↔ state pairs, with interventions |
| §4 Post-training | 3D post-training data system (newest version pending) + Dataset notes §5 | Multi-turn data across Web3D, Blender, CAD and Unity; the old browser batch's reward is too flat to train on |
| §5 Agentic | Agent survey notes (28 papers) | State-first verification, rollback and a separate judge; our loop has none of these yet |
| §6 System | All of the above | One infrastructure, one family registry and one scorer library feed every stage |

---

## 1. Benchmarks

### 1.1 Existing work

17 benchmarks, 2024-12 to 2026-11, grouped by scope:

| Scope | Benchmarks | Runtime | Typical score |
|---|---|---|---|
| Objects and CAD parts | CADBench, VoxelCodeBench, 3DCodeBench, BenchCAD, P3D-Bench, 3DHarnessBench | bpy, CadQuery, OpenSCAD, voxel API | geometry vs GT (CD, IoU), SigLIP-2, judge |
| Scenes and editing | BlenderGym, BlenderBench, BlenderWorld, Frontier3DBench (L1–L2) | Blender | rubric + VLM, photometric loss |
| Functional assemblies and mechanisms | LMBuild, ExeWorldBench | CSG + MuJoCo, Blender | operability tests, VLM 0–10 |
| Dynamics / 4D | 4DCodeBench, PhysCodeGym | Blender + Taichi/Warp, Blender sim | motion metrics + physics rubric |
| Interactive worlds | WorldCoder-Bench, WorldBench, Frontier3DBench (L3) | Three.js, Unreal | state contracts, rubric |
| Multi-runtime | 3DCodeVerse | 6 runtimes | judge score + human preference |

### 1.2 Coverage and overlaps

![Coverage radar of six benchmarks](assets/pagefig-radar.png)

*From the Benchmark survey notes §0.2: each axis is normalised to the largest of the original twelve. No benchmark is strong on every axis.*

- **Blender is the default runtime** (most of the 17). Text → object is the shared core task, and nearly every 2026 benchmark is agentic.
- **Scope ladder:** objects → scenes and edits → production requests → interactive worlds → 4D dynamics. Only Frontier3DBench spans objects to worlds.
- **Executability is not correctness.** In 3DCodeBench a harness lifts execution from 0.70 to 0.97 while shape quality barely moves. In ExeWorldBench, repair takes runs from 8% to 86% executable, but motion stays at 0.80/10.
- **Where models still separate:** reference-conditioned reconstruction, fine parametric geometry (P3D J-Geo ≈ 0.35), function (LMBuild operability ≤ 22.1), physics (PhysCodeGym motion ≤ 0.324) and interactive state (WorldCoder V-Cov < 30%).
- **Shared sources:** Infinigen, DeepCAD and Text2CAD seed several benchmarks *and* several training sets (§2), so leakage is real.

### 1.3 General pipeline

![Benchmark construction pipeline](assets/pagefig-pipe-flow.svg)

*Distilled from the surveyed benchmarks (Benchmark survey notes §3): scope and runtime → seeds → task authoring → references → filter and verify → a hidden scoring spec → a sandboxed harness → a validated report. The agent sees prompts and errors, never scores.*

### 1.4 What is missing

| # | Gap | What we do |
|---|---|---|
| G1 | No training-data leakage check; seeds are public | Fresh seeds, provenance per task, leakage probes |
| G2 | Looks right ≠ works right | Score function and physics by execution in a simulator |
| G3 | No counterfactual test of the cause | A hidden reference program + the same interventions on both |
| G4 | Articulated output not tested in a robotics simulator | Export URDF/MJCF and test in MuJoCo |
| G5 | Judge validity (no human check, same family as tested models) | Cross-family judges, one human study, fixed statistics |
| G6 | Access level confounds results | Access tiers A0–A3, reported separately |
| G7 | No shared model panel | An anchor panel and anchor tasks from existing benchmarks |
| G8 | Editability ignored | Follow-up edit turns |
| G9 | Cost rarely reported | Tokens, tool calls, wall-clock and $ per task |
| G10 | Scene composition with physical constraints is thin | A scene-graph checker (contacts, support, penetration) |

### 1.5 Our plan

**Design.** About 400 core tasks with a public dev split, a hidden test split and a fresh split refreshed every release.

| Track | Task | Scored by |
|---|---|---|
| T0 Calibration | Text / image → object | geometry + image metrics |
| T1 Precise parts | Rebuild a parametric part (hard tier included) | IoU, Chamfer, feature recall, topology |
| T2 Scenes | Compose or edit to match a reference | geometry + scene-graph checker |
| T3 Articulated and functional | Build an object that must work | joint checks + MuJoCo operability |
| T4 Physical 4D | Rebuild a clip as a *simulating* program | motion + counterfactual re-simulation |
| T5 Interactive world | Build a small world with rules and state | mutation-tested state contracts |
| E Edit turns | 1–3 follow-up edits on T1–T4 | target change + preservation |

**Scoring layers**, all reported separately:
- L0: gate.
- L1: form.
- L2: structure.
- L3: behaviour, including counterfactual agreement.
- L4: judged, at minority weight and validated against humans.

Every scorer ships with mutation tests.

**TODO**
- [ ] Phase 0: track specs, container, A0–A3 tools, scorer skeleton, 20 pilot tasks.
- [ ] Phase 1: T0–T2 at full size; scene-graph checker.
- [ ] Phase 2: T3 (MuJoCo export + operability) and T4 (own captures + counterfactual protocol).
- [ ] Phase 3: T5 with state contracts; edit turns.
- [ ] Phase 4: anchor panel at A1 and A3, judge validation, leakage report, hidden test server.

---

## 2. Datasets

### 2.1 Existing work

About 17 public datasets, ~3.06M items:

| Group | Datasets | Size |
|---|---|---|
| CAD sequences (human-made) | DeepCAD, Fusion 360 Gallery, Text2CAD | 8.6K–178K models |
| CadQuery programs | CAD-Recode, CAD-Coder, GenCAD-Code | 110K–1M |
| Blender Python | BlendNet, MeshCoder, Bioinspired123D, 3DCodeData | 4.5K–1M |
| Unified, multi-runtime | 3DCodeVerse-2M (6 runtimes), Sand3D (one custom library) | 270K programs, 106K objects |
| Articulated / sim-ready | Articraft-10K, USDCraft-10k | ~10K each |
| Agent trajectories | 3DCodeFactory (Blender MCP + Three.js) | 5,045 trajectories (~1M tokens each) |
| Scenes (assets, not code) | ARTUS-2K, Physicl Scenes, SpatialDex | – |

### 2.2 Coverage and overlaps

![Public items by runtime vs. the old browser-only target](assets/pagefig-ds-runtime-gap.png)

*Drawn against the old browser-only engine mix. About 92% of public items are CadQuery, Blender or CAD sequences, which are now in scope for post-training too. Three.js has 2,430 items (about 0.08%); R3F, WebGPU, Babylon and PlayCanvas have none; Unity (not in the chart) has none either. The comparison needs redrawing once the runtime mix is agreed.*

![Public data coverage of our Web3D categories and Simulation purposes](assets/pagefig-ds-category-gap.png)

*Coverage of the Web3D categories and Simulation purposes of the old design. Nothing public covers games, data and professional visualisation, learning, or creator tools. Together these are about 48% of the Web3D target and 36% of the Simulation target. The equivalent check for Blender, CAD and Unity tasks is still to do.*

- **Shared lineage:**
  - DeepCAD feeds Text2CAD, CAD-Coder and 3DCodeVerse's CadQuery split.
  - Infinigen feeds MeshCoder, 3DCodeData and 3DCodeBench.
  - Articraft feeds 3DCodeVerse, Sand3D and USDCraft-bench.

  Each of these is a train/test leakage path.
- **Four generations:** human sequences (2021) → LLM-written pairs (2024–25) → procedural → code (2025–26) → agent-built and agent-verified (2026).
- **Verification:**
  - Execution is now standard.
  - Geometric thresholds are strict: MeshCoder keeps 63.7% and 3DCodeVerse 71.9%.
  - Rubric filters without a reference keep more than 90% (Articraft 91.8%, 3DCodeFactory 95.5%).
- **Licences:** several are non-commercial (CAD-Recode, Text2CAD), and some have no licence at all.

### 2.3 General pipeline

![How public 3D code datasets are built](assets/pp-ds-general.svg)

*How the surveyed datasets were built: sources → programs (converted, LLM-written or agent-built) → execution → verification against a reference or a rubric → release. The dashed boxes list what is usually missing or rare.*

### 2.4 What is missing

1. **Web3D and Unity code at volume.** Three.js has 2,430 items; R3F, WebGPU and Unity have none.
2. **Whole projects, not objects.** No public dataset ships a complete project: a web app with build and state, a production `.blend` scene, a CAD assembly with constraints, or a Unity scene with scripts.
3. **Interaction and state.** No dataset has interactive apps.
4. **Physics in the program.** Only USDCraft writes physical parameters into the program, and it targets Isaac Sim.
5. **Scene-level programs and multi-turn editing.** Multi-turn editing exists only in 3DCodeFactory (Blender MCP + Three.js), and nowhere for CAD or Unity.
6. **A record of which benchmarks share each dataset's sources.**

### 2.5 Our plan

How public data is used depends on the runtime:
- **CAD and Blender corpora** (CAD-Recode, MeshCoder, Text2CAD, BlendNet, 3DCodeVerse): seeds and single-turn data for the Blender and CAD runtimes, and mid-training data (§3). Licences must be cleared first: several are non-commercial.
- **3DCodeFactory trajectories** (Blender MCP + Three.js): a multi-turn baseline for two runtimes, if the licence allows.
- **Web3D:** Shadertoy GLSL for shader tasks; Three.js examples and repositories.
- **Assets for any runtime:** articulated objects (Articraft, USDCraft, Sand3D) and scenes (ARTUS-2K, Physicl Scenes).
- **Unity:** nothing public; built from scratch.

Which of these become training data, and in what share, follows the data-type discussion (§4.5).

**TODO**
- [ ] Licence audit and family ids for every public source at intake.
- [ ] Record benchmark overlap per source (decontamination list for §1 and the public suites).
- [ ] Redo the runtime and category gap analysis against the new four-runtime design.
- [ ] Convert articulated assets for each runtime (glTF + joint map for Web3D; USD / prefab for Blender and Unity).
- [ ] "3D code scratch" (open task in the Dataset survey part).
- [ ] Standardise the public sets for training (part "Prepare our own dataset and benchmark").

---

## 3. Pre-training (Encoded Vision)

### 3.1 Existing work

The pre-training paper list (Project plan §1.2) is still empty; collecting it is an open task. The usable resources so far are:
- **Code ↔ shape corpora:** CAD-Recode, MeshCoder, 3DCodeVerse-2M, DeepCAD, Text2CAD and Shadertoy (§2).
- **Image ↔ code pair sets:** WebSight, WebCode2M and SketchGraphs, which the Encoded Vision doc lists as collection channels.
- **Procedural generators:** Kubric, BlenderProc, Infinigen and ProcTHOR, which are production tools, not stacks to sample.

**Principle (training primer).** Knowledge belongs early and behaviour late. Mid-training up-weights image ↔ code data with next-token CE at about 10¹⁰–10¹¹ tokens. Process data (write → run → look → fix) belongs in post-training.

### 3.2 Coverage and overlaps

**Encoded Vision**: Code + Runtime + Render + Intervention = VerifiedPair.
- **11 target capabilities:**
  - Strong supply: perception, OCR, charts and documents, spatial, counting, video, GUI, calibration.
  - Medium supply: physics and causality, visual reasoning.
  - Weak supply: world knowledge.
- **23 supervision signals in 5 groups:** A perception, B structure, C semantics, D temporal, E active interventions.
- **12 production lines**, split by harness rather than by content.

![Encoded Vision production lines by signal group](assets/pp-ev-lines.png)

*● = the line's core signals (Encoded Vision doc §3.3). ○ = interventions (counterfactual, fault-repair, edit) can be built on that line too, because every line is executable. Tier is start-up cost (T1 cheap → T3 costly), not value.*

**Overlap with public data (our assessment).** The public 3D corpora cover only the `cad` and `blender_3d` lines. They give code ↔ shape at roughly V1–V2 (executes; geometry matches) and ship no interventions. Group E, the main advantage of Encoded Vision over collected data, has to be produced by us.

### 3.3 General pipeline

![Encoded Vision pipeline](assets/pp-ev-pipeline.svg)

*Sources run in pinned harnesses. Signals are extracted from buffers, DOM and scene state, and interventions are re-run and compared. Pairs are verified V0 (parses) → V4 (intervention-verified), and a task generator turns them into text-answer tasks for the mid-training mix. The family registry and licence audit are shared with every other part (§6).*

### 3.4 What is missing

- **Literature.** No pre-training papers collected yet (Project plan §1.2).
- **Data.** No line runs yet; the plan exists only on paper.
- **Evidence.** It is not yet shown that mid-training on VerifiedPairs improves downstream 3D coding. This needs a controlled ablation (§6.4).
- **Physics transfer.** Simulated physics may not transfer to real footage. Sim + real pairs and domain randomisation are needed.
- **World knowledge** is weakly supplied by code and still needs caption, VQA and knowledge data.
- **Cost of the 3D lines.** `blender_3d` and `interactive_game` are T2–T3, the costliest to run.

### 3.5 Our plan

**TODO**
- [ ] Collect pre-training papers and tech blogs (Project plan §1.2).
- [ ] Month 1: `dataviz` + `web3d` end to end: collection + licence, pinned harness, signal extraction, V0–V3, family split, six task types, a small training run with downstream evaluation.
- [ ] Phase 2: `doc_typeset`, `vector_2d`, `web_ui`, `diagram_symbolic`.
- [ ] Phase 3: `blender_3d`, `cad`, `mobile_ui`, `interactive_game`, `map` (`media_timeline` deferred).
- [ ] Group E first: counterfactual and fault-repair pairs on `web3d`, reusing the §6.2 generators.
- [ ] Report per line: throughput, V-level mix, signal coverage, cost per V3/V4 pair, downstream gain.

---

## 4. Post-training

### 4.1 Existing work

- **Trained 3D agents** (Agent survey notes §2.5):
  - Scene-Designer: SFT → Scene-GRPO with a learned critic.
  - VibeWorlding: SFT → GRPO on rules + rubric; beats GPT-5.5.
  - CADENA: step-branching GRPO on IoU.
  - StepCAD: a step policy with IoU beam search.
- **SFT corpora:** 3DCodeVerse (270K programs; SFT only) and 3DCodeFactory (5K trajectories).
- **Post-training papers to read** (Project plan §1.3): BlenderFORGE, CodingDINO, PartPO, TOOLCAD, multimodal-CoT RL for CAD, and B-Rep primitive grounding.
- **Our current batch** (old design doc §7, browser only): 1,997 tasks → 4,323 rollout units → 3,993 clean trajectories (median 59 messages).

### 4.2 Coverage and overlaps

- **Our target (newest design, pending):** multi-turn post-training data across four runtimes: Web3D, Blender, CAD and Unity. The data types and their mix are **open, to be agreed with collaborators**.
- **What the old design fixed, for Web3D only:**
  - Web3D: 6 product categories, C1 showcase (28%) through C6 art (12%).
  - Simulation: 6 purposes (physics, mini-game and art/shader at 22% each; scene 20%; knowledge 8%; tool 6%).
  - Both delivered as running front-end projects, trained as multi-turn browser trajectories.
- **The old browser batch misses its target:**
  - 49.9% of tasks have no classifiable type.
  - Web 3D games and data visualisation have 1 task each.
  - 50.5% name no tech stack; Three.js is 42.4%.
- **Overlap with the field:** every trained system starts from a teacher (a frontier model or procedural), cleans the trajectories, runs SFT, then GRPO with as deterministic a reward as the domain allows. None trains on multi-turn users or a skills condition, and none spans several runtimes. Our data has the first two and is designed for the third.

### 4.3 General pipeline

![General post-training recipe](assets/pp-post-recipe.svg)

*The recipe shared by the trained systems and the training primer: teachers → verifier filter (RFT) → SFT with masked CE → DPO pairs → GRPO on tasks with a 0.2–0.8 pass rate. Rewards are ordered from most to least trusted.*

### 4.4 What is missing

- **A usable reward.**
  - Mean 0.857 and sd 0.069; 90.8% of rollouts fall in [0.8, 0.9) and none reaches 1.0.
  - 3 of the 4 stages are model-judged.
  - Headless runs mark animation down, and flat or toon styles are penalised.
  - It works as a filter but cannot drive GRPO.
- **Distribution.** Tasks were not fully run, and the keyword classifier misses implicit categories.
- **Realism.** Model-written users, mostly greenfield tasks, and few existing projects.
- **Scaling evidence.** The 1k/2k/4k runs have not been done.
- **The data-type design across runtimes.** Which task types (single-turn, multi-turn, edit, repair, reference-conditioned) each runtime gets, and in what share, is not decided.
- **Harnesses beyond the browser.** Execution and scoring for Blender, CAD and Unity are not built (§5.4).
- **Public data for Web3D and Unity** (§2.4).

### 4.5 Our plan

![Post-training data construction pipeline](assets/pagefig-ds-pipe-flow.svg)

*Our data pipeline (Dataset survey notes §5), drawn for the browser. The structure carries over to Blender, CAD and Unity with a sandbox per runtime. A shared front end turns targets and seeds into checked tasks. Line A makes single-turn data (A1–A7: spec → project, reference → code, code → prediction, bug → fix, diff, shader, API from docs). Line B makes multi-turn agent episodes. Both share the browser sandbox and the scorer, then are filtered and packaged into SFT pairs, SFT trajectories, DPO pairs and an RL task pool.*

**TODO**
- [ ] Agree the data types and their mix across Web3D, Blender, CAD and Unity with collaborators; update §2, §4 and §6 to the newest post-training design.
- [ ] P0: fix the distribution and its accounting. Run every sampled task; use a semantic classifier with a human spot-check set; shuffle globally; give each stage its own denominator.
- [ ] P0: rebuild the visual score. Per-category rubrics; split performance, animation and aesthetics; separate standards for flat, toon, voxel and data-viz styles; judge from several frames.
- [ ] Rubric + probes + a human study on 150 pairs (Dataset notes §5.9, milestone 1).
- [ ] Line A and line B pilots per runtime. Sizes and shares follow the data-type decision; the old Web3D proposal was 10K single-turn and 4K trajectories.
- [ ] P1: scarce skills (Web3D: games, data viz, WebGPU, XR; all runtimes: physics, fluids, soft bodies) and realism (real follow-ups, existing projects).
- [ ] P2: 1k / 2k / 4k scaling runs, reported per category.
- [ ] Read the six post-training papers in Project plan §1.3.

---

## 5. Agentic

### 5.1 Existing work

28 agent papers in six families:
- Blender objects and scenes (7).
- Indoor and embodied scenes (5).
- Reconstruction (4).
- World models (3).
- 4D physics and articulated assets (6).
- CAD (3).

Most appeared between 2026-08 and 2026-11. Generic coding agents (Codex / Claude Code + Blender MCP) are now the base of the strongest systems. Only five train weights.

### 5.2 Coverage and overlaps

![Design choices of the agents, and of our pipeline](assets/pagefig-ag-matrix.png)

*Agent survey notes §0.3. The VLM judge (15 papers) and free code (15) are the defaults; simulator physics (11) is the most common deterministic check. Rollback, separate judges, behaviour tests and training are each rare. Our pipeline today uses only the two defaults.*

Three findings recur across independent papers:
1. **State beats pixels.** Code2Worlds-2 state-only feedback scores 81 vs 62 fused; LEGO-Anything's VLM self-judges agree with the geometry metric only 45.8% of the time, below chance.
2. **Agents game weak verifiers.** Artisan's coder shortened a door's travel; BlenderWorld agents built photo cards instead of geometry.
3. **The judge should not be the actor.** Reviewers in the strongest systems cannot edit, start with fresh context, or have hidden rubrics.

Also, constrain the action space for small models: ShapeCraft 100% compile with a wrapper vs 60–80% without; GOPR-CAD 82.7 vs 0.9.

### 5.3 General pipeline

![General 3D coding agent pipeline](assets/pagefig-ag-recipe.svg)

*Agent survey notes §3. Normalise the brief, pick the action space, ground the start. Then run a build loop per checkpoint: edit, execute, verify state first and VLM last, and accept or roll back. A separate judge, memory outside the weights and an enforced budget sit around the loop.*

### 5.4 What is missing

![Our agentic pipeline: in place today vs missing](assets/pagefig-ag-ours.svg)

| Gap | In short |
|---|---|
| G1 | The agent sees screenshots and the console, never scene state |
| G2 | Flat, judge-heavy reward; no probes |
| G3 | Text-only, mostly greenfield inputs; uncalibrated user simulator |
| G4 | No checklist or stages, full-file rewrites, no versions or rollback |
| G5 | Judge not separated or validated; no hidden anti-hacking checks |
| G6 | No caps; tokens, calls and time not logged |
| G7 | No consolidation, preference data or RL yet |

We already have things the field lacks: a real browser loop with interaction, multi-turn users, and the on / off / noisy skills condition. The loop is browser-only, though: with Blender, CAD and Unity in scope, the same loop (state observation, layered reward, rollback, budgets) has to run in each runtime.

### 5.5 Our plan

Tracked as tasks in the project part "Our agentic pipeline":
- [ ] Phase 0, instrument the harness (G1, G4, G6): `__APP_API__` contract, spatial tools, a git commit per turn with automatic rollback, caps, cost logging, 50 pilot tasks.
- [ ] Phase 1, rebuild the reward (G2, G5): probe specs, state-first layers, per-category multi-frame rubrics, a judge from another family, hidden checks, mutation tests, a human study. Target sd ≥ 0.15.
- [ ] Phase 2, realistic inputs (G3): the conditioning mix, ≥ 30% brownfield, a calibrated user simulator.
- [ ] Phase 3, teacher trajectories (G7 data): consolidation and verifier filtering; the 4K pilot.
- [ ] Phase 4, train (G7 model): SFT, then DPO from rollbacks, then GRPO with turn-level branching.
- [ ] Phase 5, other runtimes (now required): the same harness for Blender (MCP), CAD (OCCT kernel) and Unity, reusing LEGO-Bench, BlenderWorld, Artisan checks and CAD benchmarks for evaluation.

---

## 6. How the parts fit: the full training system

### 6.1 One system, four parts

![The full training system](assets/pp-system.svg)

*Shared infrastructure is built once. Each part turns it into one kind of data or evaluation:*
- *Encoded Vision → mid-training data.*
- *Post-training → SFT data.*
- *The agentic harness → teacher trajectories for line B, DPO pairs from rollbacks, and the RL environment.*
- *The benchmark → evaluation on held-out families.*

*These feed the training stages in order. Benchmark failures and judge disagreements feed back into task synthesis and the scorers.*

The parts are not separate projects; they are views of the same machinery:
- **The harness is shared.** One sandbox per runtime (Chromium, Blender, OCCT, Unity, plus MuJoCo for physics) is at once the post-training execution loop, the agentic environment, an Encoded Vision harness (`web3d`, `blender_3d`, `cad`, `interactive_game`) and a benchmark runtime (T1–T5).
- **The scorer is shared.** The benchmark's L0–L3 layers are the RL verifiers, the post-training filter and the agent's per-turn reward. They are built and mutation-tested once (§1.5, §5.5 Phase 1).
- **The family registry is shared.** Encoded Vision requires family-level splits, the benchmark requires fresh seeds and leakage probes, and public datasets share sources with public benchmarks (§2.2). One registry, filled at intake, serves all three.
- **Agent rollouts are data.** Accepted turns become SFT steps; rollbacks and repairs become DPO pairs; tasks with mixed outcomes become the RL pool.

### 6.2 One generator, four uses

![One reference program, four uses](assets/pp-reuse.svg)

A procedural generator with named parameters and interventions supports all four parts:
- Encoded Vision counterfactual and fault-repair pairs (`counterfactual_pairs`, `dynamics_params`).
- Post-training tasks with probe specs, plus mutated copies as bug-fix tasks.
- The RL environment's reward.
- Benchmark T3/T4 references with the counterfactual protocol.

Each generator family goes **either** to training **or** to the benchmark, never both.

### 6.3 Data, stage and loss

| Stage | Data | Built by | Loss | Size (typical) |
|---|---|---|---|---|
| Mid-training | VerifiedPair tasks (read, align, reconstruct, predict, edit) + public CAD / Blender code | §3 Encoded Vision, §2 public | next-token CE | 10¹⁰–10¹¹ tokens |
| SFT | Line A pairs (A1–A7) + line B trajectories + consolidated teacher trajectories | §4, §5 | masked CE on assistant turns | 10⁴–10⁶ samples |
| Preference | Repaired ≻ broken; best ≻ worst of K; accepted ≻ rolled-back turns | §4 routing, §5 rollback | DPO / IPO | 10⁴–10⁵ pairs |
| RL | Tasks + environment + probes, pass rate 0.2–0.8 | §4 RL pool, §5 harness | GRPO, turn-level groups | 10³–10⁵ prompts |
| Evaluation | Our benchmark (held-out families) + public suites per runtime: Web3D (WorldCoder-Bench, WorldBench), Blender (BlenderWorld, 3DCodeBench, LEGO-Bench), CAD (BenchCAD, P3D), multi-runtime (3DCodeVerse); Unity has no public suite | §1 | – | ~400 core tasks |

### 6.4 Experiments that link the parts

1. **Does mid-training help?** Compare SFT and RL sample efficiency on the same tasks, from the base model vs the Encoded Vision mid-trained model.
2. **Data-type and runtime mix.** Once collaborators agree the data types, ablate single- vs multi-turn and per-runtime shares at 1k / 2k / 4k, and check transfer between runtimes (does Blender data help Unity?).
3. **Does the reward rank?** Before any GRPO run, check that judge–human agreement is at least human–human agreement and that the mutation tests drop scores.
4. **State vs pixels in our domain.** Compare probe-only, render-only and combined feedback in the agent loop, replicating Code2Worlds-2 in our runtimes.
5. **Harness vs model.** Score each checkpoint at access tiers A1 and A3; the gap shows what is learned and what the tools provide.

### 6.5 Roadmap

![Proposed roadmap](assets/pp-roadmap.png)

*Months from the start, as a proposal. The shared scorer library and family registry come first, because every part depends on them. The post-training rubric and the agentic reward rebuild are one piece of work. Training runs start once Encoded Vision v1 and the line A/B pilots exist.*

### 6.6 Risks

| Risk | Mitigation |
|---|---|
| Train/test leakage through shared sources (DeepCAD, Infinigen, Articraft) | Family registry at intake; benchmark families never used for training; leakage probes |
| Flat reward, reward hacking | State-first layers, hidden checks, mutation tests, a separate validated judge |
| Simulated physics does not transfer to real footage | Sim + real captures, domain randomisation, counterfactual tests on real clips (T4) |
| Licences (NC or none) | Audit at intake, not at cleaning |
| Cost of agent trajectories (80–240K output tokens per task in BlenderWorld) | Budgets per tier; cost logged per turn; single-turn line A for breadth |
| Over-fitting to our own harness | A3 − A1 gap reported; cross-runtime transfer tests |
| Spreading thin over four runtimes | Shared harness and scorer interfaces; data-type mix agreed before scaling any runtime |

### 6.7 Milestones

- [x] Benchmark, dataset and agent surveys; Encoded Vision and post-training data designs.
- [ ] M1: data types and their mix across Web3D, Blender, CAD and Unity agreed with collaborators.
- [ ] M2: shared scorer library + family registry; agentic Phase 0; Encoded Vision `dataviz` + `web3d`; benchmark Phase 0.
- [ ] M3: rebuilt reward validated against humans; first per-runtime line A pilots; benchmark form tracks.
- [ ] M5: line B pilots and teacher trajectories in every runtime; first mid-training run; benchmark behaviour tracks.
- [ ] M7: SFT → DPO → GRPO model; benchmark release.
- [ ] M8: final evaluation and report across the four runtimes.
