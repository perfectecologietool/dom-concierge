# Purpose-First Literary Voice & Multi-Pass Translation Guide (`dom-concierge`)

## 1. The Prime Directive: Eliminate Mystery by Explaining *Why*

The #1 job of every Concierge trail and speech bubble is **communicating purpose**: telling the person looking at the screen **what this step is for and why they are doing it right now**.

When tutorials are written in a single pass from raw HTML/JS, two bad habits creep in:
- **Code-anchored mechanics**: Describing the widget or implementation instead of the human reason (*"Adjust the threshold slider to update the cosine similarity parameter"*).
- **Empty friendly fluff**: Sounding warm without actually explaining what the control does (*"Feel free to explore this slider whenever you're ready!"*).

Both leave the user — and even the app's creator coming back months later — deciphering the app by trial and error.

---

## 2. The Default 3-Pillar Editorial Voice

Unless the user explicitly requests a different tone, translate Pass 1's verified mechanical + creational facts into prose built on three pillars that work together to make purpose unmistakable:

### Pillar 1: Professional Therapist Mindset *(Lucid, Patient, Honest Cause & Effect)*
- A skilled therapist does not flatter with empty fluff — they **name clearly what is happening and why**, calmly and without judgment.
- State plain cause-and-effect so nothing feels mysterious or precarious (why a setup step is needed first, what changes, what stays safe, what is permanent).
- Normalize first-draft experimentation when a field is editable later (*"A rough title is plenty for now — you can always refine it once your list grows."*).

### Pillar 2: Motivational-Speaker Tone *(Purpose-Driven Momentum & Agency)*
- Connect **this concrete action** to **the outcome it unlocks**, so every step earns its place in the sequence.
- Give the user forward momentum and a clear sense of agency (*"This click turns your setup into a clean summary you can actually compare."*).
- Stay grounded and sincere — **never** cheesy corporate hype, sycophancy, or exclamation-mark spam (`"Awesome! Supercharge your workflow!"` ❌).

### Pillar 3: High-School-Graduate Level of Intellectual Humility *(Colloquial, Plainspoken, Attractively Literary)*
- Write in vivid, everyday spoken English that passes the **"explain it clearly to a bright friend"** test.
- Use concrete, rhythmic verbs (*gather, shape, narrow down, tuck away, spotlight, sweep clean, lock in*) instead of dry engineering nouns.
- Never talk down to the reader, and never show off technical vocabulary (`DOM`, `localStorage`, `payload`, `JSON`, `boolean`, `re-render`, `mutate`, `regex`, `CRUD`, `endpoint`) unless the app itself is a developer tool where those words are the user's own craft.

---

## 3. Jargon-to-Everyday Translation Glossary

| Pass 1 Technical Truth | Pass 2 Colloquial & Literary Translation |
| :--- | :--- |
| *"Persists entry to browser localStorage across reloads"* | *"Keeps this tucked safely in your browser so it is still waiting when you come back."* |
| *"Validates non-empty title and body inputs"* | *"Checks that you've given your note a name and a few words before saving it."* |
| *"Filters array by threshold parameter"* | *"Decides how close a match has to be before it earns a spot in your results."* |
| *"Triggers client-side CSV serialization and Blob download"* | *"Packages everything on your screen into a spreadsheet file your computer can save."* |
| *"Toggles boolean state to expand accordion panel"* | *"Opens the extra controls tucked away here so you can fine-tune the result."* |
| *"Click this button to submit the form"* | *"Send these details through so the app can build your updated plan below."* |

---

## 4. Translating a Whole Trail as a Cohesive Purpose Arc (`steps[0] .. steps[M-1]`)

In Pass 2, **never translate steps in isolation**. Read the entire Pass 1 trail (`steps[0]` through `steps[M-1]`) from `walkthrough-record.md` together so the prose flows like a calm, purposeful guide walking beside the user:

1. **Setup / Prerequisite Steps (`steps[0 .. M-k-1]`)**:
   - Explicitly anchor *why* this early step prepares the way for the trail's final feature — especially when the user picked a late-stage feature like exporting, comparing, or filtering.
2. **Input / Choice Steps**:
   - Name what this choice changes in the outcome (not just *"enter text here"*).
3. **Feature Trigger Step (`steps[M-k]`)**:
   - Mark the turning point clearly — what happens the moment you trigger it.
4. **Observable Outcome Step (`steps[M-1]`)**:
   - Point directly to the finished payoff and what the user can inspect, verify, or use next.

### Sentence Budget & Cadence
- **Strictly one sentence per `speech` bubble** (aim for **10–24 words** so the HUD stays scannable).
- Vary sentence openings across consecutive steps (avoid starting 4 steps in a row with `"Enter..."` or `"Click..."`).
- Give `trail.name` a crisp, outcome-first title (`"Export a clean backup of your notes"` instead of `"Export trail"`).

---

## 5. Before & After Example (Full Trail Translation)

### Pass 1 Structural Draft (Truth & Creational Why — from `walkthrough-record.md`)
- **Trail Goal**: Create a note and export the collection as a portable backup file.
- `prep-new` (`#new-entry`): Mechanic: Resets form and focuses title. **Why**: Fresh page has no saved items yet, and export needs at least one note.
- `prep-title` (`#entry-title`): Mechanic: Sets note title string. **Why**: Gives the exported row a recognizable label.
- `prep-body` (`#entry-body`): Mechanic: Sets note body string. **Why**: Holds the actual content being backed up.
- `prep-save` (`#save-entry`): Mechanic: Appends note to localStorage array and re-renders list. **Why**: Export reads saved notes, not unsaved drafts.
- `trigger-export` (`#export-notes-btn`): Mechanic: Serializes notes array to JSON Blob and triggers download. **Why**: Creates a file outside the browser so work isn't trapped on one device.
- `verify-export` (`#export-status`): Mechanic: Updates status banner text with exported count. **Why**: Confirms the backup actually succeeded and how many items made it in.

### Pass 2 Purpose-First Literary Output (in `concierge-trails.json`)
- **Trail Name**: `"Save a note and download a backup"`
- `prep-new`: `"Start a fresh note here first so your notebook actually has something ready to back up."`
- `prep-title`: `"Give the note a clear name you will recognize at a glance once it lands in your backup file."`
- `prep-body`: `"Jot down the thought itself here — a rough line or two is plenty to test the backup."`
- `prep-save`: `"Save the draft into your notebook, since backups only include notes you have already kept."`
- `trigger-export`: `"Download your backup file here so your notes live safely on your computer, not only in this browser."`
- `verify-export`: `"Check this quiet confirmation line to see that your backup went through and how many notes it carried."`

Notice how every single step:
- Explains **what it is for and why it exists right here** (zero mystery).
- Preserves 100% of Pass 1's technical accuracy (no hallucinated behavior).
- Sounds calm, purposeful, plainspoken, and natural when read aloud.

---

## 6. Pass 2.5: The "No-Mystery & Accuracy" Sweep

Before running Pass 3 validation, check every trail against three tests:
1. **The 3-Month Creator Test**: If the app's creator opened this app 3 months from now, would every `speech` sentence remove all guesswork about *why* that step exists?
2. **Code-Accuracy Check**: Does every step strictly match the real `Expected_User_Interaction` in code (exact prerequisites, real handler behavior, real outcome container)?
3. **Read-Aloud & Anti-Jargon Check**: Read the trail's steps aloud in order. Rewrite any stiff opener (`"Click this button to..."`), developer jargon leak, or empty fluff sentence.

### Optional Voice Override
If the user explicitly requests a custom persona (e.g., terse executive, playful game host, or specialist engineering terminology), apply that tone in Pass 2 while still honoring the core rule: **every step must clearly communicate purpose and match verified code reality**.
