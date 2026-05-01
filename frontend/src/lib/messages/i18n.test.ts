import { describe, it, expect } from "vitest";
import pt from "@/lib/messages/pt.json";
import en from "@/lib/messages/en.json";
import fr from "@/lib/messages/fr.json";

function getPaths(obj: unknown, prefix = ""): string[] {
  if (Array.isArray(obj)) {
    return [prefix];
  }

  if (obj && typeof obj === "object") {
    const record = obj as Record<string, unknown>;
    return Object.keys(record).flatMap((key) => {
      const next = prefix ? `${prefix}.${key}` : key;
      return getPaths(record[key], next);
    });
  }

  return [prefix];
}

describe("i18n message parity", () => {
  it("keeps locale keys aligned", () => {
    const ptPaths = getPaths(pt).sort();
    const enPaths = getPaths(en).sort();
    const frPaths = getPaths(fr).sort();

    expect(enPaths).toEqual(ptPaths);
    expect(frPaths).toEqual(ptPaths);
  });
});
