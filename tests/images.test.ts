import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.join(__dirname, "..");
const IMAGE_DIR = path.join(ROOT, "src", "assets", "images");

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(full) : /\.(tsx?|css)$/.test(entry.name) ? [full] : [];
  });
}

const registry = fs.readFileSync(path.join(IMAGE_DIR, "index.ts"), "utf8");
const imported = new Map([...registry.matchAll(/^import (\w+) from "\.\/([\w.-]+)";$/gm)].map((m) => [m[2], m[1]]));
const onDisk = fs.readdirSync(IMAGE_DIR).filter((name) => name !== "index.ts");
const sources = sourceFiles(path.join(ROOT, "src"))
  .filter((file) => !file.startsWith(IMAGE_DIR))
  .map((file) => ({ file: path.relative(ROOT, file), text: fs.readFileSync(file, "utf8") }));

describe("images", () => {
  it("every picture file is compiled into the application through the registry", () => {
    expect(onDisk.filter((name) => !imported.has(name))).toEqual([]);
    expect([...imported.keys()].filter((name) => !onDisk.includes(name))).toEqual([]);
    expect(onDisk.length).toBeGreaterThanOrEqual(14);
    for (const key of imported.values()) expect(registry).toMatch(new RegExp(`^  ${key},$`, "m"));
  });

  it("every picture in the registry is shown on a page (nothing left over)", () => {
    const unused = [...imported.values()].filter((key) => !sources.some(({ text }) => text.includes(`IMG.${key}`)));
    expect(unused).toEqual([]);
  });

  it("pages only use compiled pictures: no loose /images/ addresses, and nothing from another website", () => {
    expect(sources.filter(({ text }) => /["'`(]\/images\//.test(text)).map(({ file }) => file)).toEqual([]);
    expect(sources.filter(({ text }) => /src=\{?["'`]https?:\/\/[^"'`]+\.(?:png|jpe?g|webp|svg|gif)/.test(text)).map(({ file }) => file)).toEqual([]);
    expect(fs.existsSync(path.join(ROOT, "public", "images"))).toBe(false);
  });

  it("no picture is switched on or off by demo mode", () => {
    // The registry knows nothing about demo mode, and no page chooses a picture based on it.
    expect(registry).not.toMatch(/isDemoMode|SEED_DEMO|demo\.config|process\.env/);
    const conditional = sources.filter(({ text }) => /isDemoMode\(\)[^;{}]{0,200}IMG\.|IMG\.\w+[^;{}]{0,200}isDemoMode\(\)/.test(text)).map(({ file }) => file);
    expect(conditional).toEqual([]);
  });

  it("no file is empty or suspiciously small", () => {
    expect(onDisk.filter((name) => fs.statSync(path.join(IMAGE_DIR, name)).size < 2000)).toEqual([]);
  });

  it("the unrelated Cherito logo and the old theme's stock pictures are not in the project", () => {
    expect(onDisk.filter((name) => /footer-logo|cherito|logo-4-light|testimonial|gallery-|event-|join-volunteer/i.test(name))).toEqual([]);
  });

  it("the volunteering page shows its three pictures", () => {
    const page = sources.find(({ file }) => file === path.join("src", "app", "volunteer", "page.tsx"))?.text ?? "";
    for (const key of ["volunteerCommunity", "volunteerTraining", "volunteerLearning"]) expect(page).toContain(`IMG.${key}`);
  });
});
