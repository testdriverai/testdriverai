#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

/**
 * Script to generate MCP skills from the docs/*.mdx and ai/agents/*.md files
 *
 * This script reads the frontmatter from each source file and generates
 * SKILL.md files in the skills/ output directory. Generated skills whose
 * source file no longer exists are pruned; hand-written skills (without
 * the generated marker) are left alone.
 */

const DOCS_DIR = path.join(__dirname, "..");
const AGENTS_DIR = path.join(__dirname, "../../ai/agents");
const OUTPUT_DIR = path.join(__dirname, "../../ai/skills");

const GENERATED_MARKER = /^<!-- Generated from .* DO NOT EDIT\. -->$/m;

// Parse YAML frontmatter from mdx content
function parseFrontmatter(content) {
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
  if (!frontmatterMatch) {
    return { frontmatter: {}, body: content };
  }

  const frontmatterText = frontmatterMatch[1];
  const body = content.slice(frontmatterMatch[0].length).trim();

  // Simple YAML parser for our use case
  const frontmatter = {};
  const lines = frontmatterText.split("\n");
  for (const line of lines) {
    const match = line.match(/^(\w+):\s*"?([^"]*)"?\s*$/);
    if (match) {
      frontmatter[match[1]] = match[2];
    }
  }

  return { frontmatter, body };
}

// Get skill name from filename (used in SKILL.md frontmatter)
function getSkillName(filename) {
  return `testdriver:${path.basename(filename, path.extname(filename))}`;
}

// Get directory name from filename (Windows-compatible, uses hyphen instead of colon)
function getDirName(filename) {
  return `testdriver-${path.basename(filename, path.extname(filename))}`;
}

// Generate SKILL.md content
function generateSkillContent(filename, frontmatter, body) {
  const skillName = getSkillName(filename);
  const description = frontmatter.description || frontmatter.sidebarTitle || filename.replace(".mdx", "");
  
  return `---
name: ${skillName}
description: ${description}
---
<!-- Generated from ${filename}. DO NOT EDIT. -->

${body}
`;
}

// Process all source files
function processFiles() {
  // Ensure output directory exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const sources = [];

  // docs/*.mdx
  for (const file of fs.readdirSync(DOCS_DIR)) {
    if (file.endsWith(".mdx") && !file.startsWith("_")) {
      sources.push({ dir: DOCS_DIR, file });
    }
  }

  // ai/agents/*.md
  if (fs.existsSync(AGENTS_DIR)) {
    for (const file of fs.readdirSync(AGENTS_DIR)) {
      if (file.endsWith(".md") && !file.startsWith("_")) {
        sources.push({ dir: AGENTS_DIR, file });
      }
    }
  }

  console.log(`Found ${sources.length} source files to process\n`);

  let generated = 0;
  let errors = 0;
  const generatedDirs = new Set();

  for (const { dir, file } of sources) {
    const filePath = path.join(dir, file);
    const skillName = getSkillName(file);
    const dirName = getDirName(file);
    const outputDir = path.join(OUTPUT_DIR, dirName);
    const outputPath = path.join(outputDir, "SKILL.md");

    try {
      const content = fs.readFileSync(filePath, "utf-8");
      const { frontmatter, body } = parseFrontmatter(content);
      const skillContent = generateSkillContent(file, frontmatter, body);

      // Create skill directory
      if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
      }

      fs.writeFileSync(outputPath, skillContent, "utf-8");
      generatedDirs.add(dirName);
      console.log(`✅ ${skillName}`);
      generated++;
    } catch (error) {
      console.error(`❌ ${file}: ${error.message}`);
      errors++;
    }
  }

  const pruned = pruneStaleSkills(generatedDirs);

  return { generated, errors, pruned };
}

// Remove generated skills whose source file no longer exists.
// Hand-written skills (without the generated marker) are left alone.
function pruneStaleSkills(generatedDirs) {
  let pruned = 0;

  for (const entry of fs.readdirSync(OUTPUT_DIR)) {
    const skillDir = path.join(OUTPUT_DIR, entry);
    if (!fs.lstatSync(skillDir).isDirectory()) continue;
    if (generatedDirs.has(entry)) continue;

    const skillFile = path.join(skillDir, "SKILL.md");
    if (!fs.existsSync(skillFile)) continue;

    const content = fs.readFileSync(skillFile, "utf-8");
    if (!GENERATED_MARKER.test(content)) continue;

    fs.rmSync(skillDir, { recursive: true, force: true });
    console.log(`🗑️  Pruned stale skill: ${entry}`);
    pruned++;
  }

  return pruned;
}

// Main function
function main() {
  console.log("🚀 Generating MCP skills from docs/*.mdx and ai/agents/*.md files...\n");
  console.log(`📂 Sources: ${DOCS_DIR}, ${AGENTS_DIR}`);
  console.log(`📂 Output: ${OUTPUT_DIR}\n`);

  const { generated, errors, pruned } = processFiles();

  console.log(`\n✨ Complete!`);
  console.log(`   Generated: ${generated} skills`);
  if (pruned > 0) {
    console.log(`   Pruned: ${pruned} stale skills`);
  }
  if (errors > 0) {
    console.log(`   Errors: ${errors}`);
  }
  console.log(`\nSkills written to: ${OUTPUT_DIR}`);
}

// Handle command line arguments
if (process.argv.includes("--help") || process.argv.includes("-h")) {
  console.log(`
MCP Skills Generator

Usage: node generate-skills.js [options]

Options:
  --help, -h    Show this help message

Description:
  This script generates MCP skill files from the docs/*.mdx documentation
  and the ai/agents/*.md agent definitions.

  Each source file is converted to a SKILL.md file with:
  - name: testdriver:<filename>
  - description: from frontmatter
  - Content: the source body

  Output is written to the ai/skills/ directory. Generated skills whose
  source file was removed are pruned; hand-written skills are kept.
`);
  process.exit(0);
}

// Run the script
try {
  main();
} catch (error) {
  console.error("❌ Error:", error.message);
  process.exit(1);
}
