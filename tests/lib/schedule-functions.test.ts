import { describe, expect, it } from "vitest";

import {
  computeNextRunAt,
  findAllowedCommand,
  parseAllowedCommands,
  parseSchedulePollMs,
} from "../../worker/schedule-functions.mjs";

describe("schedule helper functions", () => {
  it("uses a safe default for invalid poll intervals", () => {
    expect(parseSchedulePollMs(undefined)).toBe(30000);
    expect(parseSchedulePollMs("1000")).toBe(30000);
    expect(parseSchedulePollMs("abc")).toBe(30000);
    expect(parseSchedulePollMs("60000")).toBe(60000);
  });

  it("parses only well-formed allowlist entries", () => {
    const commands = parseAllowedCommands(JSON.stringify([
      { label: "smoke", command: "node --version", workingDirectory: "." },
      { label: "", command: "node --version" },
      { label: "missing command", command: "" },
      "bad",
    ]));
    expect(commands).toHaveLength(1);
    expect(commands[0]).toMatchObject({ label: "smoke", command: "node --version", workingDirectory: "." });
    expect(parseAllowedCommands("not json")).toEqual([]);
    expect(parseAllowedCommands("")).toEqual([]);
  });

  it("only accepts commands still present in the allowlist", () => {
    const commands = parseAllowedCommands(JSON.stringify([
      { label: "smoke", command: "node --version", workingDirectory: "." },
    ]));
    expect(findAllowedCommand(commands, "node --version", ".")).not.toBeNull();
    expect(findAllowedCommand(commands, "node --version", "..")).toBeNull();
    expect(findAllowedCommand(commands, "rm -rf .", ".")).toBeNull();
  });

  it("computes the next local run time from the interval", () => {
    const from = new Date("2026-12-19T10:00:00.000Z");
    expect(computeNextRunAt(from, 60).toISOString()).toBe("2026-12-19T11:00:00.000Z");
    expect(computeNextRunAt(from, 15).toISOString()).toBe("2026-12-19T10:15:00.000Z");
  });
});
