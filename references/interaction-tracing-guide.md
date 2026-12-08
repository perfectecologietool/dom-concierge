# Causal User-Interaction Tracing & Concierge Integration Reference

## 1. The Core Principle: Root-to-Outcome Feature Trails (All $M$ Steps from Page Refresh)

Every distinct feature or desired outcome in a web application must be represented as its own **complete, linear trail of $M$ steps** starting from the initial state of a freshly refreshed page (`steps[0]`) and ending at that feature's observable outcome (`steps[M-1]`).

### Why We Never Start Mid-Journey or Build "Zork" Branching Trees
- **Not a "Choose Your Path" Game (No Zork Branching)**: Users should never have to guess which branch button to click in the middle of a tutorial to find a feature. Instead, every feature is listed clearly by name in the Trail Selector.
- **Not a Mid-Journey Fragment**: Often, a specific feature's trigger lives deep in the user experience—say at `steps[M-3]` (e.g., exporting a generated chart, archiving a saved note, applying a secondary filter, or opening an advanced inspector that only appears after an item is created).
- If a trail started at `steps[M-3]`, a user on a freshly loaded page could not follow it because prerequisites `steps[0 .. M-4]` haven't happened yet.
- **Therefore, always backtrack from the feature's trigger (`steps[M-3]`) all the way back to the freshly refreshed page (`steps[0]`)** so every trail contains all $M$ steps from page load to outcome:

```text
[steps[0]: Page Root / Initial Setup]
       │
       ▼
[steps[1 .. M-4]: Prerequisite Inputs & State Creation]
       │
       ▼
[steps[M-3]: Feature-Specific Trigger / Action]
       │
       ▼
[steps[M-2]: Feature Parameters / Confirmation]
       │
       ▼
[steps[M-1]: Observable Feature Outcome (next: [])]
```

> **Note on Shared Prefix Steps**: If Feature A ("Create a Note") and Feature B ("Filter & Export Notes") both require creating a note first on a fresh page, **Feature B's trail must include the note-creation steps (`steps[0..k]`) before the filter/export steps (`steps[k+1..M-1]`)**. Duplicating shared prerequisite steps across feature trails is intentional and required so every trail works independently from a freshly refreshed page.

---

## 2. How to Trace Implied User Interactions by Causal Backtracking

When analyzing an application's source code (`.html`, `.js`, `.jsx`, `.tsx`, `.vue`, `.svelte`), follow this 4-step reverse-to-forward trace for **each feature**:

### Step 1: Enumerate All Feature Outcomes (`steps[M-1]`)
Scan the DOM and JS render functions for every distinct value outcome the user can achieve:
- Primary creation/calculation outcome (e.g., saving an item, running a simulation, rendering a canvas).
- Secondary transformation outcomes (e.g., filtering/searching items, toggling view modes, editing an item, exporting/downloading data, importing/loading presets).

### Step 2: Locate Each Feature's Trigger (`steps[M-k]`)
Find the event listener (`onclick`, `onsubmit`, `onchange`, `addEventListener`) that initiates that specific feature outcome.

### Step 3: Backtrack Prerequisites to the Refreshed Page State (`steps[0 .. M-k-1]`)
Ask: *"On a freshly refreshed page (with empty or default state), what must the user interact with before `steps[M-k]` is visible, enabled, and meaningful?"*
- If `steps[M-k]` acts on an item in a collection (e.g., edit, delete, filter, export), prepend the steps required to create or load that item from the initial page load (`steps[0]`, `steps[1]`, ...).
- If `steps[M-k]` is inside a closed tab, accordion, drawer, or modal, prepend the step that clicks the tab/opener from the initial page view.

### Step 4: Emit the Complete Linear Chain (`steps[0] -> ... -> steps[M-1]`)
Connect each step linearly (`steps[i].next = [steps[i+1].id]`) with `entry: steps[0].id` and `steps[M-1].next = []`.

---

## 3. Example: Two Features Sharing Prerequisite Setup Steps

Notice how Trail 2 (`export-collection`) includes all prerequisite steps from the start of the refreshed page (`new-entry -> entry-title -> entry-body -> save-entry`) before reaching its late-stage export trigger (`export-notes -> export-status`):

```json
{
  "version": 1,
  "trails": [
    {
      "id": "keep-first-note",
      "name": "Keep your first note",
      "page": "/notebook",
      "entry": "welcome",
      "steps": [
        { "id": "welcome", "elementId": "new-entry", "speech": "Start a fresh note here to give your idea a home.", "next": ["title"] },
        { "id": "title", "elementId": "entry-title", "speech": "Give your idea a short title that you will recognise later.", "next": ["detail"] },
        { "id": "detail", "elementId": "entry-body", "speech": "Add enough detail for your future self to pick up the thread.", "next": ["save"] },
        { "id": "save", "elementId": "save-entry", "speech": "Keep this note when you are ready to add it to your collection.", "next": ["collection"] },
        { "id": "collection", "elementId": "note-collection", "speech": "Your saved notes appear here, ready to revisit.", "next": [] }
      ]
    },
    {
      "id": "export-collection",
      "name": "Create and export your notes",
      "page": "/notebook",
      "entry": "prep-new",
      "steps": [
        { "id": "prep-new", "elementId": "new-entry", "speech": "Begin by starting a fresh note so your collection has an entry to export.", "next": ["prep-title"] },
        { "id": "prep-title", "elementId": "entry-title", "speech": "Enter a title for the note you want to include in your export.", "next": ["prep-body"] },
        { "id": "prep-body", "elementId": "entry-body", "speech": "Write the body text for this note.", "next": ["prep-save"] },
        { "id": "prep-save", "elementId": "save-entry", "speech": "Save the note into your collection before exporting.", "next": ["trigger-export"] },
        { "id": "trigger-export", "elementId": "export-notes-btn", "speech": "Click here to export your saved collection as a portable file.", "next": ["verify-export"] },
        { "id": "verify-export", "elementId": "export-status", "speech": "Check this status message to confirm your export succeeded.", "next": [] }
      ]
    }
  ]
}
```

---

## 4. Writing Speech Bubbles ("The Concierge Voice")

Every step's `speech` field must follow these rules:
1. **Strictly One Sentence**: Keep it between 8 and 22 words so the HUD bubble stays compact and readable.
2. **Contextualize Prerequisite Steps by the Trail's Goal**: When a trail's early steps (`steps[0..M-4]`) are setting up state for a later feature trigger (`steps[M-3]`), phrase their speech bubbles so the user understands *why* they are doing that setup step for this feature.
3. **Calm, Welcoming Tone**: Write like a helpful, observant butler ushering a guest through a studio.

---

## 5. Per-Trail Custom Images & Animated GIF Avatars (`trail.gif` & `trail.avatar`)

Each trail in `concierge-trails.json` can optionally be allocated its own visual avatar instead of the default `butler.jpg`:

| Field | Purpose | Accepted Values | Reduced-Motion Behavior |
| :--- | :--- | :--- | :--- |
| `trail.gif` | Animated GIF (or custom visual) for a specific trail | Relative path (`./export.gif`), `http(s)` URL, or embedded `data:image/gif;base64,...` (≤ 2 MB) | Automatically falls back to `trail.avatar` (if provided) or the default `avatarUrl` (`butler.jpg`) |
| `trail.avatar` | Static per-trail image (or custom reduced-motion still for `trail.gif`) | Relative path (`./chart-guide.png`), `http(s)` URL, or embedded PNG/JPEG/WebP/GIF data URI (≤ 2 MB) | Displayed in both normal and reduced-motion modes |

- Custom trail avatars automatically receive `data-custom="true"` (`112×72`, `object-fit: contain`) so landscape GIFs and illustrations are never awkwardly cropped.
- If a custom `gif` fails to load (`onerror`), the engine falls back gracefully: `trail.gif` → `trail.avatar` → default `butler.jpg` → hidden `<img>` (speech bubble remains usable).
- Switching steps within the same trail never restarts a playing GIF; switching trails via `concierge.start()` or the dock's step selector immediately updates the avatar.

```json
{
  "id": "export-collection",
  "name": "Create and export your notes",
  "page": "/notebook",
  "gif": "./avatars/export-demo.gif",
  "avatar": "./avatars/export-still.png",
  "entry": "prep-new",
  "steps": [ ... ]
}
```

---

## 6. Turnkey Integration Snippet (Works on both `file://` and `http(s)://`)

Many HTML apps are opened directly from disk (`file://`), where `fetch('./concierge-trails.json')` is blocked by browser CORS policies. Always use the **Hybrid Loader Pattern** below:

```html
<script src="concierge.js"></script>
<script src="concierge-dock.js"></script>
<script>
(async function initConcierge() {
  const fallbackGuide = /* PASTE concierge-trails.json OBJECT HERE */;
  const concierge = new Concierge({ avatarUrl: './butler.jpg', dim: true });

  let guide = fallbackGuide;
  try {
    const res = await fetch('./concierge-trails.json');
    if (res.ok) guide = await res.json();
  } catch (_) {
    // Running on file:// protocol; using inline fallbackGuide
  }

  concierge.load(guide);
  Concierge.mountDock(concierge, { autoAdvance: true, position: 'bottom-right' });
  window.appConcierge = concierge;
})();
</script>
```
