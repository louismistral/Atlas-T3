// @effect-diagnostics nodeBuiltinImport:off - lit les fichiers source de T3.
// [Atlas] A34 : protège les modes (projets cachés, raccordements dans T3).
import * as NodeFS from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { atlasModeFilter, atlasProjectShown, atlasVisibleThreads } from "./modes";

const group = (projectKey: string, ...projectIds: string[]) => ({
  projectKey,
  memberProjectRefs: projectIds.map((projectId) => ({ environmentId: "e", projectId })),
});

describe("modes", () => {
  it("affiche tout en normal et rien en Batman par défaut", () => {
    expect(atlasProjectShown({}, "p", "normal")).toBe(true);
    expect(atlasProjectShown({}, "p", "batman")).toBe(false);
    expect(atlasProjectShown({ p: { normal: false, batman: true } }, "p", "batman")).toBe(true);
    expect(atlasProjectShown({ p: { normal: false } }, "p", "normal")).toBe(false);
  });

  it("cache les projets et leurs sessions", () => {
    const groups = [group("a", "a1", "a2"), group("b", "b1")];
    const normal = atlasModeFilter(groups, "normal", {});
    expect(normal.groups).toBe(groups);
    const threads = [
      { environmentId: "e", projectId: "a2" },
      { environmentId: "e", projectId: "b1" },
    ];
    expect(atlasVisibleThreads(threads, normal.hiddenRefs)).toBe(threads);

    const batman = atlasModeFilter(groups, "batman", { b: { batman: true } });
    expect(batman.groups.map((g) => g.projectKey)).toEqual(["b"]);
    expect(atlasVisibleThreads(threads, batman.hiddenRefs)).toEqual([threads[1]]);
  });
});

it("raccordé dans T3", () => {
  const read = (p: string) => NodeFS.readFileSync(new URL(p, import.meta.url), "utf8");
  const sidebar = read("../../components/Sidebar.tsx");
  expect(sidebar).toContain("useAtlasModeFilter(useSidebarProjectGroups())");
  expect(sidebar).toContain("atlasVisibleThreads(useQuietThreadShells()");
  expect(read("../../components/sidebar/SidebarChrome.tsx")).toContain("<AtlasModeButtons />");
  expect(read("../../components/settings/SettingsScopeNotice.tsx")).toContain(
    "withAtlasProjectModes(rows, choices)",
  );
  expect(read("../apiUsage/AtlasApiUsage.tsx")).toContain('|| batman) && "invisible"');
});
