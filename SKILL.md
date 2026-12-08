---
name: dom-concierge
description: >-
  Traces implied user-interaction workflows in any web application (HTML/JS/CSS or SPA)
  using creational conversation context and source code, ports them into accurate, full
  root-to-outcome linear tutorials (concierge-trails.json and walkthrough-record.md) via a
  multi-pass creation pipeline (Pass 1 structural + creational "why" grounding, Pass 2
  purpose-first colloquial literary translation, Pass 3 validation), patches missing DOM
  element IDs, and integrates the DOM Concierge engine (concierge.js, concierge-dock.js,
  butler.jpg, optional per-trail gif/avatar, and auto-advance/visibility hooks). Use this
  skill inside an application's creational conversation (or on any web app) whenever the
  user wants to add a Concierge tutorial, trace user interaction trails, or generate a
  guided walkthrough.
---

# DOM Concierge — Multi-Pass Interaction Tracer & Turnkey Integrator

This skill turns any web application into a clear, self-guided experience powered by **DOM Concierge v1**. It captures **what each feature is for, why each step exists, and the exact `Expected_User_Interaction`**, then compiles every distinct feature into a **complete, root-to-outcome linear walkthrough** (`steps[0] ... steps[M-1]`) starting from the freshly refreshed page.

## Core Design Principles

1. **Execute Inside the Creational Conversation Whenever Possible**:
   - Static HTML/JS only shows *mechanics* (`#alpha-slider`, `onclick`), not *purpose*. Running `dom-concierge` inside the conversation that built the app captures **why each feature and step was designed** and the real **`Expected_User_Interaction`** — eliminating inaccurate trails and "mystery steps" that force the user to guess by trial and error.
   - If invoked outside a creational conversation (on a legacy/existing app), verify every transition strictly against real event handlers and state transitions in source code, and flag any ambiguous or mysterious controls in `walkthrough-record.md` rather than guessing.
2. **One Feature = One Complete Linear Walkthrough (Not "Zork")**:
   - Each trail in `concierge-trails.json` represents one specific feature or desired outcome.
   - **Never build Zork-style branching trees** where the user guesses branches mid-trail (`next` has `0` or `1` step ID). The user picks which feature trail they want from the Trail Selector.
   - **Always backtrack to the freshly refreshed page (`steps[0]`)**: Even when a feature's defining trigger occurs late at `Trail.steps[M-3]` (e.g., exporting, filtering, or inspecting created state), backtrack all prerequisites back to `steps[0]` so every trail contains all `M` steps from page refresh to outcome. Duplicate shared setup steps across feature trails intentionally.
3. **Decouple Truth from Prose (Multi-Pass Creation)**:
   - **Pass 1** focuses 100% on code-verified mechanics, DOM hooks, and capturing creational *"why"*.
   - **Pass 2** focuses 100% on translating that verified *"what + why"* into colloquial, understandable, attractively literary prose (never touching structural JSON keys).
   - **Pass 3** validates both structural integrity and prose clarity *before* embedding the JSON into HTML.

---

## Bundled Skill Assets

- **CLI Auditor, Structural Validator & Prose Linter**: [concierge_tool.mjs](./scripts/concierge_tool.mjs)
- **Core Engine (v1, with `selector` + `trail.gif`/`trail.avatar`)**: [concierge.js](./resources/concierge.js)
- **Floating Control Dock & Auto-Advance Hooks**: [concierge-dock.js](./resources/concierge-dock.js)
- **Butler Avatar**: [butler.jpg](./resources/butler.jpg)
- **Walkthrough Worksheet Template**: [walkthrough-record.template.md](./resources/walkthrough-record.template.md)
- **Causal Tracing & Engine Reference**: [interaction-tracing-guide.md](./references/interaction-tracing-guide.md)
- **Purpose-First Literary Voice Guide**: [voice-and-prose-guide.md](./references/voice-and-prose-guide.md)

---

## Multi-Pass Execution Workflow

### Pass 1: Creational-Context Harvest, DOM Audit, Hook Patching & Structural Draft

*Zero literary pressure in Pass 1 — optimize strictly for code accuracy and capturing the real creational "why".*

1. **Harvest Creational Intent & Audit the DOM**:
   - Review the current conversation's feature decisions to list every distinct **Feature / Desired User Outcome** and its real `Expected_User_Interaction`.
   - Run the CLI auditor on the target application's HTML and JS files to list existing DOM `id`s, interactive elements missing an `id`, and event handler bindings:

```powershell
node "c:\Users\user\.gemini\config\skills\dom-concierge\scripts\concierge_tool.mjs" audit <path/to/index.html> [path/to/app.js...]
```

   - Read the target HTML/JS files alongside [interaction-tracing-guide.md](./references/interaction-tracing-guide.md). For each feature outcome (`steps[M-1]`):
     1. Locate the real feature trigger (`steps[M-k]`) and verify its event handler and state dependencies in code.
     2. **Backtrack to Page Load (`steps[0]`)**: Trace every prerequisite interaction required from a freshly refreshed page so no step is hallucinated, skipped, or out of order.
     3. Record **why each step exists** (what state it creates or what choice it governs for the outcome).

2. **Patch Missing DOM `id` Attributes**:
   - `Concierge` resolves targets via `document.getElementById(step.elementId)` (with CSS `step.selector` fallback when a static `id` cannot be added).
   - For every interactive element or outcome container needed by `steps[0 .. M-1]` that lacks an `id`, add a unique, semantic kebab-case `id` without altering existing `id`s used by app JS/CSS.

3. **Draft Pass 1 `walkthrough-record.md` and Structural `concierge-trails.json`**:
   - Create `walkthrough-record.md` (using [walkthrough-record.template.md](./resources/walkthrough-record.template.md)), filling out all **Pass 1** columns (`Code-Verified Action`, `Observed Result`, `Creational Intent / Why This Step Exists`).
   - Create the structural draft of `concierge-trails.json` following the v1 JSON contract:

```json
{
  "version": 1,
  "trails": [
    {
      "id": "feature-create-and-export",
      "name": "Save a note and download a backup",
      "page": "/index.html",
      "gif": "./avatars/export-walkthrough.gif",
      "entry": "step-1-open",
      "steps": [
        {
          "id": "step-1-open",
          "elementId": "new-report-btn",
          "speech": "Start a fresh report here first so you have a completed draft ready to export.",
          "next": ["step-2-title"]
        },
        {
          "id": "step-2-title",
          "elementId": "export-status-banner",
          "speech": "Check this confirmation bar to verify your export finished and see what was saved.",
          "next": []
        }
      ]
    }
  ]
}
```

   - **Contract Invariants**:
     - Every feature gets its own trail starting at the refreshed page (`entry === steps[0].id`), with linear edges (`0` or `1` item in `next`).
     - Optional per-trail visuals: `gif` (relative path, `http(s)` URL, or embedded `data:image/gif;base64,...` ≤ 2 MB; auto-falls back under `prefers-reduced-motion` to `avatar` or `butler.jpg`) and `avatar` (static per-trail image, relative path, `http(s)` URL, or embedded PNG/JPEG/WebP/GIF ≤ 2 MB).
     - `elementId` must not include a leading `#` (or provide a CSS `selector`).

4. **Structural Checkpoint**:
   Verify every DOM target, edge, and schema rule before moving to prose translation:

```powershell
node "c:\Users\user\.gemini\config\skills\dom-concierge\scripts\concierge_tool.mjs" validate --structural <path/to/concierge-trails.json> <path/to/index.html> [path/to/app.js...]
```

---

### Pass 2: Purpose-First Literary Translation & Pass 2.5 No-Mystery Sweep

Read [voice-and-prose-guide.md](./references/voice-and-prose-guide.md), then re-read your verified Pass 1 `walkthrough-record.md` (especially the **`Creational Intent / Why This Step Exists`** column) and `concierge-trails.json` as a **pure editorial translation pass**.

1. **Freeze All Structural Keys**:
   - Do **not** alter `id`, `elementId`, `selector`, `entry`, `next`, `gif`, `avatar`, or `page`.
   - Rewrite **only** user-facing prose fields (`trail.name`, `step.speech`, optional `step.label`) and mirror the final `speech` into the Pass 2 column of `walkthrough-record.md`.
2. **Communicate Purpose Clearly (Default 3-Pillar Voice)**:
   - Translate each trail as a **single cohesive purpose arc (`steps[0] .. steps[M-1]`)** using:
     - **Professional therapist mindset**: calm, lucid, honest cause-and-effect (zero judgment, zero empty fluff).
     - **Motivational-speaker tone**: connect every action to the real outcome it unlocks, without cheesy hype.
     - **High-school-graduate intellectual humility**: colloquial, plainspoken, attractively literary English — free of insider developer jargon unless the app itself is a developer tool.
   - Keep each `step.speech` to **one crisp sentence (~10–24 words)** that makes *what this step is for and why it exists* unmistakable.
3. **Pass 2.5 — No-Mystery & Accuracy Sweep**:
   - **3-Month Creator Test**: Would the app's own creator understand *why* every step exists 3 months from now without trial-and-error?
   - **Code-Accuracy Check**: Does every translated sentence remain 100% faithful to what the code actually does?
   - **Read-Aloud Check**: Remove tautologies (`"Click this button to..."`), jargon leaks, and repetitive sentence openers.
   - *(Tip for large apps with > 15 steps: you may delegate Pass 2 / Pass 2.5 to a fresh `self` subagent given only `walkthrough-record.md` [with its Creational Intent column], `concierge-trails.json`, and `voice-and-prose-guide.md` — keeping raw source code out of its context to prevent code-token anchoring.)*

---

### Pass 3: Structural + Prose-Quality Verification (Mandatory)

Run the full validator (structural + DOM targets + prose-quality lint warnings). Add `--dev-tool` only if the target app itself is a developer tool where terms like `JSON` or `DOM` belong in user-facing copy:

```powershell
node "c:\Users\user\.gemini\config\skills\dom-concierge\scripts\concierge_tool.mjs" validate <path/to/concierge-trails.json> <path/to/index.html> [path/to/app.js...]
```

You can also run `prose-audit <path/to/concierge-trails.json>` during Pass 2 for rapid copy checks. Resolve any jargon leaks, robotic phrasing, or cadence warnings before wiring into HTML.

---

### Step 4: Install Assets & Wire Turnkey Integration into the App (After Pass 3)

Only inject the Hybrid Loader **after Pass 3 passes** so the inline `fallbackGuide` inside HTML always matches your polished, verified `concierge-trails.json`.

1. Copy `concierge.js`, `concierge-dock.js`, and `butler.jpg` into the target application's folder:

```powershell
node "c:\Users\user\.gemini\config\skills\dom-concierge\scripts\concierge_tool.mjs" install-assets <target_app_directory>
```

2. Inject the Concierge scripts and Hybrid Loader right before `</body>` in the target HTML file:

```html
<script src="concierge.js"></script>
<script src="concierge-dock.js"></script>
<script>
(async function initConcierge() {
  const fallbackGuide = /* INLINE COPY OF FINAL VERIFIED concierge-trails.json */;
  const concierge = new Concierge({ avatarUrl: './butler.jpg', dim: true });
  let guide = fallbackGuide;
  try {
    const res = await fetch('./concierge-trails.json');
    if (res.ok) guide = await res.json();
  } catch (_) {}
  concierge.load(guide);
  Concierge.mountDock(concierge, { autoAdvance: true, position: 'bottom-right' });
  window.appConcierge = concierge;
})();
</script>
```

Do not consider the integration complete until `validate` outputs `✔ VALIDATION PASSED`, all prose warnings have been intentionally addressed, and the inline `fallbackGuide` in HTML matches the final `concierge-trails.json`.
