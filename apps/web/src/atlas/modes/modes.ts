// [Atlas] A34 : modes d'affichage. Chaque projet est affiché ou non selon le mode actif.
export const ATLAS_MODES = ["normal", "batman"] as const;
export type AtlasMode = (typeof ATLAS_MODES)[number];
export type AtlasProjectModes = {
  readonly [projectKey: string]: Partial<Record<AtlasMode, boolean | undefined>>;
};

// Par défaut un projet est caché en mode normal (devant d'autres gens) et affiché en Batman : un projet nouveau ne fuit jamais en normal.
export const atlasProjectShown = (
  modes: AtlasProjectModes,
  projectKey: string,
  mode: AtlasMode,
): boolean => modes[projectKey]?.[mode] ?? mode === "batman";

const NO_HIDDEN: ReadonlySet<string> = new Set();
const refKey = (ref: { environmentId: string; projectId: string }) =>
  `${ref.environmentId}:${ref.projectId}`;

export function atlasModeFilter<
  G extends {
    projectKey: string;
    memberProjectRefs: readonly { environmentId: string; projectId: string }[];
  },
>(groups: readonly G[], mode: AtlasMode, modes: AtlasProjectModes) {
  const hidden = groups.filter((group) => !atlasProjectShown(modes, group.projectKey, mode));
  if (hidden.length === 0) return { groups, hiddenRefs: NO_HIDDEN };
  const hiddenRefs: ReadonlySet<string> = new Set(
    hidden.flatMap((group) => group.memberProjectRefs.map(refKey)),
  );
  return { groups: groups.filter((group) => !hidden.includes(group)), hiddenRefs };
}

export const atlasVisibleThreads = <T extends { environmentId: string; projectId: string }>(
  threads: readonly T[],
  hiddenRefs: ReadonlySet<string>,
): readonly T[] =>
  hiddenRefs.size === 0 ? threads : threads.filter((thread) => !hiddenRefs.has(refKey(thread)));
