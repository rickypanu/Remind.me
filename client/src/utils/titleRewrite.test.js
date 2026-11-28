import { describe, expect, it } from "vitest";
import { acronymsIn, noteFor, rewriteTitle } from "./titleRewrite";

const cases = [
  ["Dbms ka assignment jama karna", "Submit DBMS assignment"],
  ["Accenture interview ki tayari karni", "Prepare for Accenture interview"],
  ["Mom ko call karna", "Call mom"],
  ["Rahul ko call karna", "Call Rahul"],
  ["Cn ka practical file complete karna", "Finish CN practical file"],
  ["Resume update karna", "Update resume"],
  ["Amazon oa dena", "Take Amazon OA"],
  ["Doodh lena", "Buy doodh"],
  ["Gym", "Gym"],
  ["Check syllabus of gate and see lecture", "Check syllabus of GATE and see lecture"],
  ["असाइनमेंट जमा करना", "असाइनमेंट जमा करना"],
];

describe("rewriteTitle", () => {
  it.each(cases)("%s -> %s", (input, out) => expect(rewriteTitle(input)).toBe(out));
  it("keeps short forms the person typed in capitals", () => {
    expect(rewriteTitle("Esd lab record likhna", { acronyms: ["esd"] })).toBe("Write ESD lab record");
  });
});

describe("acronymsIn / noteFor", () => {
  it("reads capitals", () => expect(acronymsIn("DBMS lab at 5 PM")).toEqual(["dbms"]));
  it("writes a note for a submission", () => expect(noteFor("Submit DBMS assignment", "Assignment")).toMatch(/submit/i));
  it("writes nothing for a plain call", () => expect(noteFor("Call mom", "Personal")).toBe(""));
});
