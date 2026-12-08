#!/usr/bin/env node
/**
 * DOM Concierge Skill CLI Helper
 * Commands:
 *   node concierge_tool.mjs audit <html_or_js_files...>
 *   node concierge_tool.mjs validate [--structural] [--dev-tool] <concierge-trails.json> [html_or_js_files...]
 *   node concierge_tool.mjs prose-audit [--dev-tool] <concierge-trails.json>
 *   node concierge_tool.mjs install-assets <target_directory>
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RESOURCES_DIR = path.resolve(__dirname, '..', 'resources');

const maxGifBytes = 2_000_000;
const gifDataPrefix = 'data:image/gif;base64,';
const avatarDataRe = /^data:image\/(?:png|jpeg|webp|gif);base64,([A-Za-z0-9+/]*={0,2})$/;

function isGifSource(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (value.startsWith(gifDataPrefix)) {
    const data = value.slice(gifDataPrefix.length);
    return data.length <= 4 * Math.ceil(maxGifBytes / 3) && /^(?:R0lGODdh|R0lGODlh)[A-Za-z0-9+/]*={0,2}$/.test(data) && data.length % 4 === 0;
  }
  try {
    const url = new URL(value, 'https://concierge.invalid/');
    return /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isAvatarSource(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  if (value.startsWith('data:')) {
    if (value.startsWith(gifDataPrefix)) return isGifSource(value);
    const m = value.match(avatarDataRe);
    return Boolean(m && m[1].length > 0 && m[1].length % 4 === 0 && m[1].length <= 4 * Math.ceil(maxGifBytes / 3));
  }
  try {
    const url = new URL(value, 'https://concierge.invalid/');
    return /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

/**
 * Exact replica of Concierge.validate(config) from concierge.js v1
 * plus graph reachability and sentence checks.
 */
function validateConfig(config) {
  const errors = [];
  const warnings = [];

  if (!config || config.version !== 1 || !Array.isArray(config.trails)) {
    errors.push('Expected version 1 and a trails array.');
    return { valid: false, errors, warnings };
  }

  const trailIds = new Set();
  for (const t of config.trails) {
    if (!t.id || typeof t.id !== 'string' || trailIds.has(t.id)) {
      errors.push(`Trail IDs must be unique, nonempty strings (found: ${JSON.stringify(t?.id)}).`);
    }
    trailIds.add(t.id);

    if (typeof t.name !== 'string' || !t.name.trim() || !Array.isArray(t.steps)) {
      errors.push(`Trail "${t.id}" needs a nonempty name and steps array.`);
      continue;
    }

    if (t.gif !== undefined && !isGifSource(t.gif)) {
      errors.push(`Trail "${t.id}": Trail GIF must be an HTTP(S) URL, a relative path, or an embedded GIF up to 2 MB.`);
    }
    if (t.avatar !== undefined && !isAvatarSource(t.avatar)) {
      errors.push(`Trail "${t.id}": Trail avatar must be an HTTP(S) URL, a relative path, or an embedded image up to 2 MB.`);
    }

    const ids = new Set();
    for (const s of t.steps) {
      if (!s.id || typeof s.id !== 'string' || ids.has(s.id)) {
        errors.push(`Trail "${t.id}": Step IDs must be unique within a trail (found: ${JSON.stringify(s?.id)}).`);
      }
      ids.add(s.id);

      const hasEl = typeof s.elementId === 'string' && s.elementId.trim().length > 0;
      const hasSel = typeof s.selector === 'string' && s.selector.trim().length > 0;
      if ((!hasEl && !hasSel) || (s.elementId !== undefined && !hasEl) || (s.selector !== undefined && !hasSel) || typeof s.speech !== 'string' || !s.speech.trim()) {
        errors.push(`Trail "${t.id}", step "${s.id}": Each step needs a nonempty elementId or selector, and a speech sentence.`);
      } else if (hasEl && s.elementId.startsWith('#')) {
        errors.push(`Trail "${t.id}", step "${s.id}": elementId "${s.elementId}" must not include leading '#'.`);
      }

      if (!Array.isArray(s.next) || s.next.some(id => typeof id !== 'string') || new Set(s.next).size !== s.next.length) {
        errors.push(`Trail "${t.id}", step "${s.id}": next must be an array of distinct step IDs.`);
      }
    }

    if (t.steps.length && !ids.has(t.entry)) {
      errors.push(`Trail "${t.id}": Trail entry "${t.entry}" must refer to an existing step.`);
    } else if (t.steps.length && t.entry !== t.steps[0].id) {
      warnings.push(
        `Trail "${t.id}": entry is "${t.entry}" instead of steps[0] ("${t.steps[0].id}"). Every feature trail should start at steps[0] from the freshly refreshed page.`
      );
    }
    if (!t.steps.length && t.entry !== null) {
      errors.push(`Trail "${t.id}": An empty trail must have a null entry.`);
    }

    for (const s of t.steps) {
      if (Array.isArray(s.next) && s.next.length > 1) {
        warnings.push(
          `Trail "${t.id}", step "${s.id}": Branching edge (${s.next.join(', ')}) detected. Prefer giving each feature its own full linear walkthrough (all M steps from page refresh) instead of a Zork-style branching tree.`
        );
      }
      for (const id of s.next || []) {
        if (!ids.has(id)) {
          errors.push(`Trail "${t.id}", step "${s.id}": next edge refers to a missing step "${id}".`);
        }
      }
    }

    // Check reachability from t.entry
    if (t.steps.length && ids.has(t.entry)) {
      const reachable = new Set();
      const queue = [t.entry];
      const stepMap = new Map(t.steps.map(s => [s.id, s]));
      while (queue.length) {
        const curr = queue.shift();
        if (reachable.has(curr)) continue;
        reachable.add(curr);
        const stepObj = stepMap.get(curr);
        for (const nxt of stepObj?.next || []) {
          if (!reachable.has(nxt) && stepMap.has(nxt)) queue.push(nxt);
        }
      }
      for (const s of t.steps) {
        if (!reachable.has(s.id)) {
          warnings.push(`Trail "${t.id}": Step "${s.id}" (#${s.elementId}) is unreachable from entry "${t.entry}".`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, warnings };
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

function extractDomMetadata(files) {
  const existingIds = new Map(); // id -> { file, line, tag, snippet }
  const missingIdInteractive = [];
  const eventTraces = [];

  for (const filePath of files) {
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/);

    // 1. Scan HTML tags with id="..."
    const idAttrRegex = /<([a-zA-Z0-9-]+)\b[^>]*?\bid\s*=\s*["']([^"']+)["'][^>]*>/g;
    let match;
    while ((match = idAttrRegex.exec(content)) !== null) {
      const lineNum = content.slice(0, match.index).split(/\r?\n/).length;
      const tag = match[1].toLowerCase();
      const id = match[2];
      existingIds.set(id, { file: path.basename(filePath), line: lineNum, tag, snippet: match[0].slice(0, 100) });
    }

    // Also scan JS dynamic ID assignments: .id = 'foo' or setAttribute('id', 'foo')
    const jsIdRegex = /(?:\.id\s*=\s*["']([a-zA-Z0-9_-]+)["']|setAttribute\(\s*["']id["']\s*,\s*["']([a-zA-Z0-9_-]+)["']\s*\))/g;
    while ((match = jsIdRegex.exec(content)) !== null) {
      const id = match[1] || match[2];
      const lineNum = content.slice(0, match.index).split(/\r?\n/).length;
      if (!existingIds.has(id)) {
        existingIds.set(id, { file: path.basename(filePath), line: lineNum, tag: 'js-dynamic', snippet: match[0] });
      }
    }

    // 2. Scan interactive HTML opening tags missing an id attribute (does not consume nested tags)
    const interactiveRegex = /<(button|input|select|textarea|form|details|summary|a)\b([^>]*?)>/gi;
    while ((match = interactiveRegex.exec(content)) !== null) {
      const tag = match[1].toLowerCase();
      const attrs = match[2] || '';
      if (/\bid\s*=\s*["'][^"']+["']/i.test(attrs)) continue;
      if (tag === 'input' && /\btype\s*=\s*["']hidden["']/i.test(attrs)) continue;

      const afterTag = content.slice(match.index + match[0].length, match.index + match[0].length + 120);
      const inner = (afterTag.split('<')[0] || '').trim();
      const lineNum = content.slice(0, match.index).split(/\r?\n/).length;
      const nameAttr = (attrs.match(/\b(?:name|placeholder|aria-label|title)\s*=\s*["']([^"']+)["']/i) || [])[1];
      const hint = slugify(nameAttr || inner || tag) || `${tag}-line-${lineNum}`;
      missingIdInteractive.push({
        file: path.basename(filePath),
        line: lineNum,
        tag,
        suggestedId: `${tag}-${hint}`.replace(/^(button|input|select|textarea|form)-\1-/, '$1-'),
        snippet: (match[0] + (inner ? inner : '')).replace(/\s+/g, ' ').slice(0, 110)
      });
    }

    // 3. Scan JS event listeners and DOM lookups
    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (
        /(?:getElementById|querySelector|\$)\s*\(\s*["'][^"']+["']\s*\)/.test(trimmed) ||
        /\.(?:addEventListener|onclick|onsubmit|onchange|oninput)\b/.test(trimmed)
      ) {
        eventTraces.push({
          file: path.basename(filePath),
          line: idx + 1,
          code: trimmed.slice(0, 140)
        });
      }
    });
  }

  return { existingIds, missingIdInteractive, eventTraces };
}

const JARGON_RE = /\b(?:localStorage|sessionStorage|DOM(?:\s+node)?|payload|boolean|re-?render(?:s|ed|ing)?|mutat(?:e|es|ing|ion)|regex|RegExp|CRUD|endpoint(?:s)?|onclick|onsubmit|onchange|JSON|null|undefined|array|schema|serializ(?:e|es|ed|ation)|callback|async|await|HTML\s+element)\b/gi;
const ROBOTIC_RE = /\b(?:click this button to|click here to click|this input allows you to|this field is used to|this button allows you to|submit the form|enter a value in this input|use this element to)\b/i;

function countSentences(text) {
  const cleaned = String(text || '')
    .replace(/https?:\/\/\S+/g, 'URL')
    .replace(/\b(?:e\.g|i\.e|etc|vs|Mr|Ms|Mrs|Dr|St)\./gi, 'ABBR')
    .replace(/\d+\.\d+/g, 'NUM')
    .trim();
  if (!cleaned) return 0;
  const parts = cleaned.split(/[.!?]+(?:\s+|$)/).map(p => p.trim()).filter(Boolean);
  return parts.length;
}

function lintConciergeProse(config, { devTool = false } = {}) {
  const warnings = [];
  let totalSteps = 0;
  let exclamSteps = 0;

  for (const trail of config?.trails || []) {
    if (!devTool && typeof trail.name === 'string') {
      const jargon = [...new Set([...trail.name.matchAll(JARGON_RE)].map(m => m[0]))];
      if (jargon.length) {
        warnings.push(`Prose [Trail "${trail.id}" name]: developer jargon (${jargon.join(', ')}) found in "${trail.name}". Translate into plain everyday English (or pass --dev-tool if this is a developer tool).`);
      }
    }

    for (const step of trail.steps || []) {
      if (typeof step.speech !== 'string' || !step.speech.trim()) continue;
      totalSteps++;
      const speech = step.speech.trim();
      const words = speech.split(/\s+/).filter(Boolean);

      if (words.length < 5) {
        warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: speech is very short (${words.length} words) — clearly state what this step is for and why it exists.`);
      } else if (words.length > 30) {
        warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: speech is long (${words.length} words) for a HUD bubble — aim for one crisp sentence (~10–24 words).`);
      }

      const sentences = countSentences(speech);
      if (sentences > 1) {
        warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: speech has ${sentences} sentences — keep each Concierge bubble to one clear sentence.`);
      }

      if (!devTool) {
        const jargon = [...new Set([...speech.matchAll(JARGON_RE)].map(m => m[0]))];
        if (jargon.length) {
          warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: developer jargon (${jargon.join(', ')}) leaked into user copy. Translate to plain everyday language (or pass --dev-tool).`);
        }
      }

      const robotic = speech.match(ROBOTIC_RE);
      if (robotic) {
        warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: robotic/tautological phrasing ("${robotic[0]}") — explain what the control achieves and why it matters.`);
      }

      if (/[!?]{2,}/.test(speech)) {
        warnings.push(`Prose [Trail "${trail.id}", step "${step.id}"]: repeated punctuation ("!!" / "!?") — keep tone calm and purposeful.`);
      }
      if (speech.includes('!')) exclamSteps++;
    }
  }

  if (totalSteps >= 3 && exclamSteps / totalSteps > 0.25) {
    warnings.push(`Prose [overall]: ${exclamSteps}/${totalSteps} steps use exclamation marks — dial back hype to keep the tone calm, lucid, and grounded.`);
  }

  return warnings;
}

function parseFlags(rawArgs) {
  const flags = new Set();
  const positional = [];
  for (const arg of rawArgs) {
    if (arg.startsWith('--')) flags.add(arg);
    else positional.push(arg);
  }
  return { flags, positional };
}

const [, , command, ...args] = process.argv;

if (command === 'audit') {
  if (!args.length) {
    console.error('Usage: node concierge_tool.mjs audit <html_or_js_files...>');
    process.exit(1);
  }
  const { existingIds, missingIdInteractive, eventTraces } = extractDomMetadata(args);
  console.log('=== 1. EXISTING DOM IDs ===');
  for (const [id, info] of existingIds.entries()) {
    console.log(`  #${id} (${info.tag}) — ${info.file}:${info.line}`);
  }
  console.log(`\nTotal existing IDs: ${existingIds.size}\n`);

  console.log('=== 2. INTERACTIVE ELEMENTS MISSING AN ID ===');
  if (!missingIdInteractive.length) {
    console.log('  None! All interactive elements have IDs.');
  } else {
    for (const item of missingIdInteractive) {
      console.log(`  [${item.file}:${item.line}] <${item.tag}> -> Suggested id="${item.suggestedId}"`);
      console.log(`    Snippet: ${item.snippet}`);
    }
  }

  console.log('\n=== 3. TRACED DOM / EVENT BINDINGS ===');
  for (const trace of eventTraces.slice(0, 60)) {
    console.log(`  [${trace.file}:${trace.line}] ${trace.code}`);
  }
} else if (command === 'validate') {
  const { flags, positional } = parseFlags(args);
  const structuralOnly = flags.has('--structural');
  const devTool = flags.has('--dev-tool');
  const [jsonPath, ...sourceFiles] = positional;
  if (!jsonPath || !fs.existsSync(jsonPath)) {
    console.error('Usage: node concierge_tool.mjs validate [--structural] [--dev-tool] <concierge-trails.json> [source_files...]');
    process.exit(1);
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (err) {
    console.error(`Failed to parse JSON at ${jsonPath}: ${err.message}`);
    process.exit(1);
  }

  const result = validateConfig(config);
  const jsonDir = path.dirname(path.resolve(jsonPath));
  for (const trail of config.trails || []) {
    for (const field of ['gif', 'avatar']) {
      const src = trail?.[field];
      if (typeof src === 'string' && src.trim() && !/^(?:https?:|data:|\/\/)/i.test(src)) {
        const cleanRel = src.split(/[?#]/)[0];
        const candidate = path.resolve(jsonDir, cleanRel);
        if (!fs.existsSync(candidate)) {
          result.warnings.push(`Trail "${trail.id}": Local ${field} path "${src}" not found relative to ${path.basename(jsonPath)} (runtime will fall back to default avatar).`);
        }
      }
    }
  }
  if (sourceFiles.length) {
    const { existingIds } = extractDomMetadata(sourceFiles);
    const combinedSource = sourceFiles.filter(f => fs.existsSync(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n');
    for (const trail of config.trails || []) {
      for (const step of trail.steps || []) {
        if (step.elementId && !existingIds.has(step.elementId)) {
          result.errors.push(
            `Trail "${trail.id}", step "${step.id}": DOM target #${step.elementId} was not found in provided source files (${sourceFiles.map(f => path.basename(f)).join(', ')}).`
          );
          result.valid = false;
        } else if (!step.elementId && step.selector) {
          const tokens = [...step.selector.matchAll(/(?:#([a-zA-Z0-9_-]+)|\[([a-zA-Z0-9_-]+)|\.([a-zA-Z0-9_-]+))/g)]
            .map(m => m[1] || m[2] || m[3])
            .filter(Boolean);
          const missingToken = tokens.find(tok => !combinedSource.includes(tok));
          if (missingToken) {
            result.errors.push(
              `Trail "${trail.id}", step "${step.id}": Selector "${step.selector}" token "${missingToken}" was not found in provided source files.`
            );
            result.valid = false;
          }
        }
      }
    }
  }

  if (!structuralOnly) {
    result.warnings.push(...lintConciergeProse(config, { devTool }));
  }

  if (result.warnings.length) {
    console.log('WARNINGS:');
    for (const w of result.warnings) console.log(`  ⚠ ${w}`);
  }
  if (!result.valid) {
    console.error('VALIDATION FAILED:');
    for (const e of result.errors) console.error(`  ✖ ${e}`);
    process.exit(1);
  }

  console.log(`✔ VALIDATION PASSED: ${config.trails.length} trail(s), ${config.trails.reduce((acc, t) => acc + t.steps.length, 0)} total step(s).`);
} else if (command === 'prose-audit') {
  const { flags, positional } = parseFlags(args);
  const devTool = flags.has('--dev-tool');
  const [jsonPath] = positional;
  if (!jsonPath || !fs.existsSync(jsonPath)) {
    console.error('Usage: node concierge_tool.mjs prose-audit [--dev-tool] <concierge-trails.json>');
    process.exit(1);
  }
  let config;
  try {
    config = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  } catch (err) {
    console.error(`Failed to parse JSON at ${jsonPath}: ${err.message}`);
    process.exit(1);
  }
  const proseWarnings = lintConciergeProse(config, { devTool });
  if (!proseWarnings.length) {
    console.log(`✔ PROSE AUDIT CLEAN: ${config.trails?.length || 0} trail(s) checked with zero prose warnings.`);
  } else {
    console.log(`PROSE AUDIT WARNINGS (${proseWarnings.length}):`);
    for (const w of proseWarnings) console.log(`  ⚠ ${w}`);
  }
} else if (command === 'install-assets') {
  const [targetDir] = args;
  if (!targetDir) {
    console.error('Usage: node concierge_tool.mjs install-assets <target_directory>');
    process.exit(1);
  }
  fs.mkdirSync(targetDir, { recursive: true });
  for (const asset of ['concierge.js', 'concierge-dock.js', 'butler.jpg']) {
    const src = path.join(RESOURCES_DIR, asset);
    const dest = path.join(targetDir, asset);
    fs.copyFileSync(src, dest);
    console.log(`Copied ${asset} -> ${dest}`);
  }
} else {
  console.log('Commands: audit | validate | prose-audit | install-assets');
}
