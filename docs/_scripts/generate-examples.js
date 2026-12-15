#!/usr/bin/env node

/**
 * Generate Example Docs from Test Files
 * 
 * Reads example test files and the examples manifest to generate
 * MDX documentation pages with embedded test run iframes.
 * 
 * Usage:
 *   node generate-examples.js
 *   node generate-examples.js --dry-run
 *   node generate-examples.js --skip-ai
 */

const fs = require("fs");
const path = require("path");

// Paths
const EXAMPLES_DIR = path.join(__dirname, "../../examples");
const MANIFEST_PATH = path.join(__dirname, "../_data/examples-manifest.json");
const OUTPUT_DIR = path.join(__dirname, "../examples");
const DOCS_JSON_PATH = path.join(__dirname, "../docs.json");

// Examples to exclude from docs generation (filenames without path)
const EXCLUDE_FROM_DOCS = [
  "exec-output.test.mjs",
  "exec-pwsh.test.mjs",
  "focus-window.test.mjs",
  "prompt.test.mjs",
  "scroll-until-image.test.mjs",
  "windows-installer.test.mjs",
];

// Icon mapping based on test type/content
const ICON_MAP = {
  ai: "wand-magic-sparkles",
  assert: "check-circle",
  captcha: "shield-check",
  chrome: "chrome",
  drag: "arrows-up-down-left-right",
  exec: "terminal",
  focus: "window-maximize",
  hover: "hand-pointer",
  installer: "download",
  match: "image",
  press: "keyboard",
  scroll: "scroll",
  type: "keyboard",
  prompt: "message",
  element: "crosshairs",
  window: "window-maximize",
  default: "play",
};

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  return {
    dryRun: args.includes("--dry-run"),
    help: args.includes("--help") || args.includes("-h"),
    verbose: args.includes("--verbose") || args.includes("-v"),
  };
}

// Load manifest
function loadManifest() {
  try {
    const content = fs.readFileSync(MANIFEST_PATH, "utf-8");
    return JSON.parse(content);
  } catch (error) {
    console.warn("⚠️  No manifest found, generating docs without URLs");
    return { examples: {} };
  }
}

// Load docs.json
function loadDocsJson() {
  const content = fs.readFileSync(DOCS_JSON_PATH, "utf-8");
  return JSON.parse(content);
}

// Save docs.json
function saveDocsJson(docsJson) {
  fs.writeFileSync(DOCS_JSON_PATH, JSON.stringify(docsJson, null, 2) + "\n", "utf-8");
}

// Get all example files (excluding ones in EXCLUDE_FROM_DOCS)
function getExampleFiles() {
  return fs
    .readdirSync(EXAMPLES_DIR)
    .filter((f) => f.endsWith(".test.mjs") && !EXCLUDE_FROM_DOCS.includes(f))
    .sort();
}

// Rewrite internal imports and helpers to their public equivalents
function transformContentForDocs(content) {
  let transformed = content;

  // Rewrite internal relative import to the public package path
  transformed = transformed.replace(
    /from\s+["']\.\.\/lib\/vitest\/hooks\.mjs["']/g,
    'from "testdriverai/vitest/hooks"'
  );

  // Remove internal config helper import
  transformed = transformed.replace(
    /import\s+\{[^}]*getDefaults[^}]*\}\s+from\s+["']\.\/config\.mjs["'];\n?/g,
    ''
  );

  // Drop CI-only TestDriver options so readers see the minimal setup:
  // `...getDefaults(context)` (sandbox IP, preview and cache settings for CI)
  // and `headless: true` (deprecated, and only there to keep CI runs headless).
  transformed = transformed.replace(/\.\.\.getDefaults\(context\),?\s*/g, '');
  transformed = transformed.replace(/headless:\s*true,?\s*/g, '');
  // `TestDriver(context, { })` left empty by the removals above
  transformed = transformed.replace(/TestDriver\(context,\s*\{\s*\}\s*\)/g, 'TestDriver(context)');
  // Tidy `{ ` / ` }` padding left behind on single-line option objects
  transformed = transformed.replace(/TestDriver\(context,\s*\{\s*([^{}\n]*?)\s*\}\)/g, 'TestDriver(context, { $1 })');

  // Drop the file's leading JSDoc header; the page's intro already says what the test does
  transformed = transformed.replace(/^\/\*\*\n[\s\S]*?\n\s*\*\/\n+/, '');

  return transformed;
}

// Parse test file to extract metadata
function parseTestFile(filePath) {
  const raw = fs.readFileSync(filePath, "utf-8");
  const content = transformContentForDocs(raw);
  const filename = path.basename(filePath);

  // Extract JSDoc comment at top of file (from the raw source; the docs copy strips it)
  const jsdocMatch = raw.match(/^\/\*\*\n([\s\S]*?)\n\s*\*\//);
  const jsdoc = jsdocMatch
    ? jsdocMatch[1]
        .split("\n")
        .map((line) => line.replace(/^\s*\*\s?/, "").trim())
        .filter((line) => line && !line.startsWith("@"))
        .join(" ")
    : null;

  // Extract describe() name
  const describeMatch = content.match(/describe\s*\(\s*["'`]([^"'`]+)["'`]/);
  const describeName = describeMatch ? describeMatch[1] : null;

  // Extract it() name
  const itMatch = content.match(/it\s*\(\s*["'`]([^"'`]+)["'`]/);
  const itName = itMatch ? itMatch[1] : null;

  // Get icon based on filename
  const icon = Object.entries(ICON_MAP).find(([key]) =>
    filename.toLowerCase().includes(key)
  )?.[1] || ICON_MAP.default;

  return {
    filename,
    content,
    jsdoc,
    describeName,
    itName,
    icon,
  };
}

// Generate slug from filename
function generateSlug(filename) {
  return filename
    .replace(".test.mjs", "")
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase();
}

// Generate human-readable title from filename
function generateTitle(filename, describeName) {
  if (describeName) {
    return describeName;
  }
  return filename
    .replace(".test.mjs", "")
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Generate short sidebar title
function generateSidebarTitle(filename) {
  return filename
    .replace(".test.mjs", "")
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Call OpenAI API to generate description
async function generateAIDescription(testMeta, options) {
  if (options.skipAi) {
    return generateFallbackDescription(testMeta);
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("⚠️  OPENAI_API_KEY not set, using fallback descriptions");
    return generateFallbackDescription(testMeta);
  }

  const prompt = `You are a technical writer for TestDriver.ai documentation. Write the one- or two-sentence introduction for this test example's docs page.

Test file: ${testMeta.filename}
Test suite name: ${testMeta.describeName || "N/A"}
Test name: ${testMeta.itName || "N/A"}
JSDoc: ${testMeta.jsdoc || "N/A"}

Test code:
\`\`\`javascript
${testMeta.content}
\`\`\`

Say what the test does and which TestDriver methods it demonstrates, in second person and present tense (for example: "This test opens the login page and uses \`assert()\` to check that it loaded."). No marketing words, no headings, no code blocks.`;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 150,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content.trim();
  } catch (error) {
    console.warn(`⚠️  AI generation failed for ${testMeta.filename}: ${error.message}`);
    return generateFallbackDescription(testMeta);
  }
}

// Generate fallback description when AI is not available
function generateFallbackDescription(testMeta) {
  const parts = [];

  if (testMeta.jsdoc) {
    parts.push(testMeta.jsdoc);
  } else if (testMeta.describeName && testMeta.itName) {
    parts.push(
      `This example demonstrates the "${testMeta.describeName}" test suite. Specifically, it shows how to ${testMeta.itName.toLowerCase()}.`
    );
  } else {
    const title = generateTitle(testMeta.filename, testMeta.describeName);
    parts.push(
      `This example demonstrates ${title.toLowerCase()} functionality using TestDriver.ai.`
    );
  }

  return parts.join("\n");
}

// Generate short description for frontmatter
function generateShortDescription(testMeta) {
  if (testMeta.jsdoc) {
    // Take first sentence
    const firstSentence = testMeta.jsdoc.split(/\.\s/)[0];
    return firstSentence.endsWith(".") ? firstSentence : firstSentence + ".";
  }
  if (testMeta.itName) {
    return `Example: ${testMeta.itName}`;
  }
  return `TestDriver example for ${generateTitle(testMeta.filename, testMeta.describeName).toLowerCase()}`;
}

// Extract testcase ID from manifest URL
// URL format: http://localhost:3001/runs/{runId}/{testcaseId}
function extractTestcaseId(url) {
  if (!url) return null;
  const pathParts = new URL(url).pathname.split('/').filter(Boolean);
  // The testcase ID is the last segment (e.g., /runs/runId/testcaseId)
  return pathParts.length >= 2 ? pathParts[pathParts.length - 1] : null;
}

// Derive API root from a console URL (e.g. console-test.testdriver.ai → api-test.testdriver.ai)
function apiRootFromConsoleUrl(sourceUrl) {
  if (!sourceUrl) return null;
  try {
    const url = new URL(sourceUrl);
    // Map console* hostname to api* hostname
    const apiHostname = url.hostname.replace(/^console/, 'api');
    return `${url.protocol}//${apiHostname}`;
  } catch {
    return null;
  }
}

function normalizeEmbedUrl(rawUrl) {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    if (!url.pathname.includes('/replay/')) return null;
    if (!url.searchParams.get('share')) return null;
    url.searchParams.set('embed', 'true');
    return url.toString();
  } catch {
    return null;
  }
}

// Resolve the best embed URL for docs:
// 1) explicit embedUrl from manifest (preferred)
// 2) replayUrl in manifest (converted to embed=true)
// 3) legacy run URL via testcase replay redirect endpoint
function resolveReplayEmbedUrl(manifestEntry) {
  const directEmbed = normalizeEmbedUrl(manifestEntry?.embedUrl);
  if (directEmbed) return directEmbed;

  const replayEmbed = normalizeEmbedUrl(manifestEntry?.replayUrl);
  if (replayEmbed) return replayEmbed;

  const testcaseId = manifestEntry?.url ? extractTestcaseId(manifestEntry.url) : null;
  if (!testcaseId) return null;

  const apiRoot = apiRootFromConsoleUrl(manifestEntry?.url) || process.env.TD_API_ROOT || 'https://api.testdriver.ai';
  return `${apiRoot}/api/v1/testdriver/testcase/${testcaseId}/replay`;
}

// Update existing MDX file by finding the marker comment and replacing the iframe
function updateExistingMDX(existingContent, filename, replayEmbedUrl) {
  const marker = `{/* ${filename} output */}`;
  
  if (!existingContent.includes(marker)) {
    return null; // Marker not found, can't update
  }
  
  if (!replayEmbedUrl) {
    return null;
  }
  
  // Pattern to match the marker followed by the iframe tag
  const escapedFilename = filename.replace(/\./g, '\\.');
  const pattern = new RegExp(
    `(\\{/\\* ${escapedFilename} output \\*/\\}\\s*)<iframe[^>]*src="[^"]*"([^]*?)/>`,
    's'
  );
  
  const replacement = `$1<iframe \n  src="${replayEmbedUrl}"$2/>`;
  const updated = existingContent.replace(pattern, replacement);
  
  if (updated === existingContent) {
    return null; // No change made
  }
  
  return updated;
}

// Update the source code block in an existing MDX file with fresh content from the test file
function updateSourceCodeBlock(existingContent, testMeta) {
  const escapedFilename = testMeta.filename.replace(/\./g, '\\.');
  const codeBlockPattern = new RegExp(
    '(```javascript\\s+title="' + escapedFilename + '"[^\\n]*\\n)[\\s\\S]*?(\\n```)',
    ''
  );

  const match = existingContent.match(codeBlockPattern);
  if (!match) {
    return null;
  }

  return existingContent.replace(
    codeBlockPattern,
    `$1${testMeta.content.trim()}$2`
  );
}

// Generate MDX content
function generateMDX(testMeta, manifest, description) {
  const slug = generateSlug(testMeta.filename);
  const title = generateTitle(testMeta.filename, testMeta.describeName);
  const sidebarTitle = generateSidebarTitle(testMeta.filename);
  const shortDescription = generateShortDescription(testMeta);
  const manifestEntry = manifest.examples[testMeta.filename];
  const replayEmbedUrl = resolveReplayEmbedUrl(manifestEntry);

  let mdx = `---
title: "${title}"
sidebarTitle: "${sidebarTitle}"
description: "${shortDescription.replace(/"/g, '\\"')}"
icon: "${testMeta.icon}"
---

${description}

`;

  // Recording of the latest CI run, if the manifest has one
  if (replayEmbedUrl) {
    mdx += `## Watch it run

{/* ${testMeta.filename} output */}
<iframe
  src="${replayEmbedUrl}"
  width="100%"
  height="600"
  style={{ border: "1px solid #333", borderRadius: "8px" }}
  allow="fullscreen"
/>

`;
  } else {
    mdx += `## Watch it run

<Note>
  A recording appears here after the next CI run.
</Note>

`;
  }

  mdx += `## The test

\`\`\`javascript title="${testMeta.filename}"
${testMeta.content.trim()}
\`\`\`

## Run it

The test is in the [TestDriver SDK repository](https://github.com/testdriverai/testdriverai/tree/main/examples). Clone it, install dependencies, and run the file:

\`\`\`bash
git clone https://github.com/testdriverai/testdriverai
cd testdriverai
npm install
npx vitest run examples/${testMeta.filename}
\`\`\`

The test reads your API key from \`TD_API_KEY\`. Create a key at [console.testdriver.ai/team/api-keys](https://console.testdriver.ai/team/api-keys). Then set it in your environment or a \`.env\` file.
`;

  return mdx;
}

// Update docs.json navigation
function updateDocsNavigation(docsJson, examplePages, options) {
  const groups = docsJson.navigation.groups;
  if (!groups) {
    console.error("❌ Could not find navigation.groups in docs.json");
    return false;
  }

  // Find Examples group - it may be nested inside Overview's pages
  const examplesPages = examplePages.map((slug) => `/examples/${slug}`);
  let examplesGroup = null;

  // Search top-level groups first
  examplesGroup = groups.find((g) =>
    typeof g === "object" && g.group === "Examples"
  );

  // If not found at top level, search inside each group's pages (nested groups)
  if (!examplesGroup) {
    for (const group of groups) {
      if (group.pages) {
        const nested = group.pages.find((p) =>
          typeof p === "object" && p.group === "Examples"
        );
        if (nested) {
          examplesGroup = nested;
          break;
        }
      }
    }
  }

  if (examplesGroup) {
    // Keep the hand-picked order of pages already in the sidebar, drop pages
    // whose test file is gone, and append new examples at the end.
    const kept = examplesGroup.pages.filter(
      (p) => typeof p === "string" && examplesPages.includes(p)
    );
    const added = examplesPages.filter((p) => !kept.includes(p));
    examplesGroup.pages = [...kept, ...added];
    if (options.verbose) {
      console.log("🔄 Updated existing Examples group in navigation");
    }
  } else {
    // Create new group nested inside Overview
    const overviewGroup = groups.find((g) => g.group === "Overview");
    const newGroup = {
      group: "Examples",
      icon: "code",
      pages: examplesPages,
    };

    if (overviewGroup && overviewGroup.pages) {
      // Insert after the second page in Overview (after what-is-testdriver)
      const insertIdx = Math.min(2, overviewGroup.pages.length);
      overviewGroup.pages.splice(insertIdx, 0, newGroup);
    } else {
      groups.push(newGroup);
    }

    if (options.verbose) {
      console.log("➕ Added new Examples group to navigation");
    }
  }

  return true;
}

// Show help
function showHelp() {
  console.log(`
Update Example Docs from Test Files

Usage:
  node generate-examples.js [options]

Options:
  --dry-run     Preview changes without writing files
  --verbose     Show detailed output
  --help, -h    Show this help message

Environment Variables:
  TD_API_ROOT       API root URL (default: https://api.testdriver.ai)

Description:
  Reads example test files and updates/generates MDX documentation pages.
  
  For existing MDX files:
    - Updates the source code block from the test file
    - Updates the iframe src URL from examples-manifest.json
  
  For new test files without an MDX page:
    - Generates a new MDX documentation page
  
  Also updates the docs.json navigation with the current example pages.
`);
}

// Main function
async function main() {
  const options = parseArgs();

  if (options.help) {
    showHelp();
    process.exit(0);
  }

  console.log("🚀 Updating example documentation...\n");

  if (options.dryRun) {
    console.log("📋 DRY RUN - no files will be written\n");
  }

  // Load manifest
  const manifest = loadManifest();

  // Get all test files
  const testFiles = getExampleFiles();
  console.log(`📂 Found ${testFiles.length} example test files\n`);

  // Ensure output dir exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  let updated = 0;
  let created = 0;
  let skipped = 0;
  let errors = 0;
  const exampleSlugs = [];

  for (const file of testFiles) {
    const filePath = path.join(EXAMPLES_DIR, file);
    const testMeta = parseTestFile(filePath);
    const slug = generateSlug(testMeta.filename);
    exampleSlugs.push(slug);

    const outputPath = path.join(OUTPUT_DIR, `${slug}.mdx`);

    try {
      if (fs.existsSync(outputPath)) {
        // Update existing MDX file
        let content = fs.readFileSync(outputPath, 'utf-8');
        let changed = false;

        // Update source code block from the test file
        const sourceUpdated = updateSourceCodeBlock(content, testMeta);
        if (sourceUpdated && sourceUpdated !== content) {
          content = sourceUpdated;
          changed = true;
        }

        // Update iframe URL if manifest entry exists
        const manifestEntry = manifest.examples[testMeta.filename];
        const replayEmbedUrl = resolveReplayEmbedUrl(manifestEntry);
        if (replayEmbedUrl) {
          const iframeUpdated = updateExistingMDX(content, testMeta.filename, replayEmbedUrl);
          if (iframeUpdated && iframeUpdated !== content) {
            content = iframeUpdated;
            changed = true;
          }
        }

        if (changed) {
          if (!options.dryRun) {
            fs.writeFileSync(outputPath, content, 'utf-8');
          }
          updated++;
          console.log(`🔄 ${slug}.mdx (updated)`);
        } else {
          skipped++;
          if (options.verbose) {
            console.log(`⏭️  ${slug}.mdx (unchanged)`);
          }
        }
      } else {
        // Generate new MDX file
        const description = generateFallbackDescription(testMeta);
        const mdx = generateMDX(testMeta, manifest, description);
        if (!options.dryRun) {
          fs.writeFileSync(outputPath, mdx, 'utf-8');
        }
        created++;
        console.log(`✨ ${slug}.mdx (created)`);
      }
    } catch (error) {
      console.error(`❌ ${file}: ${error.message}`);
      errors++;
    }
  }

  // Update docs.json navigation
  if (!options.dryRun) {
    const docsJson = loadDocsJson();
    if (updateDocsNavigation(docsJson, exampleSlugs, options)) {
      saveDocsJson(docsJson);
      console.log("\n📝 Updated docs.json navigation");
    }
  }

  console.log(`\n✨ Complete!`);
  console.log(`   Created: ${created} new docs`);
  console.log(`   Updated: ${updated} docs`);
  console.log(`   Skipped: ${skipped} unchanged`);
  if (errors > 0) {
    console.log(`   Errors: ${errors}`);
  }
  console.log(`\n📂 Output: ${OUTPUT_DIR}`);

  if (options.dryRun) {
    console.log("\n⚠️  This was a dry run - no files were written");
  }
}

// Run
main().catch((error) => {
  console.error("❌ Fatal error:", error.message);
  process.exit(1);
});
