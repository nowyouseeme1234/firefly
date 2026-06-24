import type { MissionNode, MissionObjectiveCheck, CommandSpec, CommandArgSpec } from "@/types/game";

const indent = (level: number) => "  ".repeat(level);

const tsString = (value: string): string => JSON.stringify(value);

const tsStringArray = (values: string[]): string =>
  `[${values.map(tsString).join(", ")}]`;

const generateObjectiveCode = (obj: MissionObjectiveCheck): string => {
  const lines: string[] = [];
  lines.push(`${indent(3)}{`);
  lines.push(`${indent(4)}id: ${tsString(obj.id)},`);
  lines.push(`${indent(4)}description: ${tsString(obj.description)},`);
  lines.push(`${indent(4)}command: ${tsString(obj.command)},`);
  if (obj.requiredArg) {
    lines.push(`${indent(4)}requiredArg: ${tsString(obj.requiredArg)},`);
  }
  if (obj.requiredArg2) {
    lines.push(`${indent(4)}requiredArg2: ${tsString(obj.requiredArg2)},`);
  }
  lines.push(`${indent(4)}exampleCommand: ${tsString(obj.exampleCommand)},`);
  lines.push(`${indent(4)}isComplete: false,`);
  lines.push(`${indent(3)}},`);
  return lines.join("\n");
};

/**
 * Produces the exact TypeScript object literal a person would paste into a
 * chapter file's mission array — matching the formatting conventions used
 * across chapter1-recon.ts, chapter2-deeper-access.ts, etc. so a generated
 * mission is visually indistinguishable from a hand-written one.
 */
export const generateMissionCode = (mission: MissionNode): string => {
  const lines: string[] = [];
  lines.push(`${indent(1)}{`);
  lines.push(`${indent(2)}id: ${tsString(mission.id)},`);
  lines.push(`${indent(2)}title: ${tsString(mission.title)},`);
  lines.push(`${indent(2)}codename: ${tsString(mission.codename)},`);
  lines.push(`${indent(2)}tier: ${mission.tier},`);
  lines.push(
    `${indent(2)}prerequisites: ${tsStringArray(mission.prerequisites)},`
  );
  lines.push(`${indent(2)}briefing:`);
  lines.push(`${indent(3)}${tsString(mission.briefing)},`);
  lines.push(
    `${indent(2)}commandsTaught: ${tsStringArray(mission.commandsTaught)},`
  );
  lines.push(`${indent(2)}objectives: [`);
  mission.objectives.forEach((obj) => {
    lines.push(generateObjectiveCode(obj));
  });
  lines.push(`${indent(2)}],`);
  lines.push(`${indent(2)}xpReward: ${mission.xpReward},`);
  lines.push(`${indent(2)}treeX: ${mission.treeX},`);
  lines.push(`${indent(2)}treeY: ${mission.treeY},`);
  lines.push(`${indent(1)}},`);
  return lines.join("\n");
};

/**
 * Wraps the mission object in a full minimal chapter-file template, for
 * people creating a brand new chapter rather than adding to an existing one.
 */
export const generateChapterFileCode = (
  mission: MissionNode,
  chapterExportName: string
): string => {
  return [
    `import type { MissionNode } from "@/types/game";`,
    ``,
    `export const ${chapterExportName}: MissionNode[] = [`,
    generateMissionCode(mission),
    `];`,
    ``,
  ].join("\n");
};

const generateArgSpecCode = (arg: CommandArgSpec): string => {
  const lines: string[] = [];
  lines.push(`${indent(3)}{`);
  lines.push(`${indent(4)}id: ${tsString(arg.id)},`);
  lines.push(`${indent(4)}label: ${tsString(arg.label)},`);
  lines.push(`${indent(4)}placeholder: ${tsString(arg.placeholder)},`);
  if (arg.options) {
    lines.push(`${indent(4)}options: ${tsStringArray(arg.options)},`);
  }
  lines.push(`${indent(4)}required: ${arg.required},`);
  lines.push(`${indent(3)}},`);
  return lines.join("\n");
};

/**
 * Produces the TypeScript object literal for a CommandSpec, matching the
 * formatting used in commands.ts. This only generates the DATA half of a
 * new command — the actual behavior still needs a `case` added by hand to
 * the big switch inside executeCommand in src/store/useGameStore.ts, since
 * behavior is logic, not data, and can't be meaningfully generated from a
 * form. The editor's "Preview in farm" for a draft command intentionally
 * shows a "not implemented yet" message when run, as a reminder of this.
 */
export const generateCommandSpecCode = (spec: CommandSpec): string => {
  const lines: string[] = [];
  lines.push(`${indent(1)}${spec.id}: {`);
  lines.push(`${indent(2)}id: ${tsString(spec.id)},`);
  lines.push(`${indent(2)}verb: ${tsString(spec.verb)},`);
  lines.push(`${indent(2)}description: ${tsString(spec.description)},`);
  lines.push(`${indent(2)}icon: ${tsString(spec.icon)},`);
  lines.push(`${indent(2)}syntax: ${tsString(spec.syntax)},`);
  if (spec.args.length === 0) {
    lines.push(`${indent(2)}args: [],`);
  } else {
    lines.push(`${indent(2)}args: [`);
    spec.args.forEach((arg) => lines.push(generateArgSpecCode(arg)));
    lines.push(`${indent(2)}],`);
  }
  lines.push(`${indent(2)}flavor: ${tsString(spec.flavor)},`);
  lines.push(`${indent(1)}},`);
  return lines.join("\n");
};

/**
 * Produces a starter `case` block for executeCommand — just a skeleton with
 * a TODO, since real behavior can't be generated. Saves the trip to look up
 * the exact switch syntax used elsewhere in the file.
 */
export const generateCommandCaseSkeleton = (spec: CommandSpec): string => {
  return [
    `      case ${tsString(spec.id)}: {`,
    `        // TODO: implement ${spec.id}'s actual behavior here.`,
    `        // See the "find" or "wc" case in this same switch for examples`,
    `        // of reading args, resolving paths, and returning output lines.`,
    `        output = [${tsString(`${spec.id}: not implemented yet`)}];`,
    `        break;`,
    `      }`,
  ].join("\n");
};
