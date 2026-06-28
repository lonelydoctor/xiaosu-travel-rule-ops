import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import sample from "@/data/mock/sample_assessment_result.json";
import topics from "@/data/knowledge/watch_topics.json";
import coverage from "@/data/knowledge/coverage_matrix.json";
import sources from "@/data/knowledge/source_registry.json";
import rules from "@/data/knowledge/rule_atoms.json";
import evidence from "@/data/knowledge/evidence_cards.json";
import airlineFeeRules from "@/data/knowledge/airline_fee_rules.json";
import airportRules from "@/data/knowledge/airport_operations_rules.json";
import disruptionRules from "@/data/knowledge/disruption_liability_rules.json";
import hotelExceptionRules from "@/data/knowledge/hotel_exception_rules.json";
import contractedHotelRules from "@/data/knowledge/contracted_hotel_rules.json";
import offPlatformRules from "@/data/knowledge/off_platform_booking_rules.json";
import internationalRules from "@/data/knowledge/international_expense_rules.json";
import reimbursementRules from "@/data/knowledge/reimbursement_document_rules.json";
import employeeTravelRules from "@/data/knowledge/employee_travel_policy_rules.json";
import employeeTravelHandbook from "@/data/knowledge/employee_travel_handbook.json";
import type { AssessmentResult, EmployeeTravelHandbook, KnowledgeCoverageItem, RuleAtom, SourceRegistryItem, WatchTopic } from "@/lib/types";

describe("fixture integrity", () => {
  const result = sample as AssessmentResult;

  it("covers the 12 required knowledge domains", () => {
    expect((coverage as KnowledgeCoverageItem[])).toHaveLength(12);
    expect((topics as WatchTopic[]).length).toBeGreaterThanOrEqual(12);
    const domains = (coverage as KnowledgeCoverageItem[]).map((item) => item.knowledgeDomain).join(" ");
    for (const required of ["燃油附加费", "航站楼", "航司原因", "酒店集团子品牌", "平台外散订", "国际差旅"]) {
      expect(domains).toContain(required);
    }
  });

  it("links decisions to evidence and rules", () => {
    const evidenceIds = new Set(result.evidenceCards.map((item) => item.id));
    const ruleIds = new Set(result.ruleAtoms.map((item) => item.id));
    for (const decision of result.policyDecisions) {
      expect(decision.evidenceCardIds.every((id) => evidenceIds.has(id))).toBe(true);
      expect(decision.matchedRuleAtomIds.every((id) => ruleIds.has(id))).toBe(true);
    }
  });

  it("contains the three core scenario anchors", () => {
    expect(JSON.stringify(result)).toContain("M 舱");
    expect(JSON.stringify(result)).toContain("万豪万枫");
    expect(JSON.stringify(result)).toContain("台风");
  });

  it("resolves all knowledge sourceIds through source_registry", () => {
    const sourceIds = new Set((sources as SourceRegistryItem[]).map((source) => source.id));
    const knowledgeRules = [
      ...(rules as RuleAtom[]),
      ...(airlineFeeRules as RuleAtom[]),
      ...(airportRules as RuleAtom[]),
      ...(disruptionRules as RuleAtom[]),
      ...(hotelExceptionRules as RuleAtom[]),
      ...(contractedHotelRules as RuleAtom[]),
      ...(offPlatformRules as RuleAtom[]),
      ...(internationalRules as RuleAtom[]),
      ...(reimbursementRules as RuleAtom[]),
      ...(employeeTravelRules as RuleAtom[])
    ];
    const missing = knowledgeRules.flatMap((rule) => rule.sourceIds.filter((id) => !sourceIds.has(id)));
    const missingEvidence = (evidence as typeof result.evidenceCards).map((item) => item.sourceId).filter((id) => !sourceIds.has(id));
    expect([...missing, ...missingEvidence]).toEqual([]);
  });

  it("includes a realistic employee travel handbook in the knowledge base", () => {
    const handbook = employeeTravelHandbook as EmployeeTravelHandbook;
    expect(handbook.title).toContain("员工商旅出行手册");
    expect(handbook.benchmarkNotes.join(" ")).toContain("字节跳动");
    expect(handbook.benchmarkNotes.join(" ")).toContain("阿里巴巴");
    expect(handbook.sections.map((section) => section.id)).toEqual(
      expect.arrayContaining(["handbook-platform-booking", "handbook-flight", "handbook-hotel", "handbook-agent-quality"])
    );
    expect((employeeTravelRules as RuleAtom[]).some((rule) => rule.id === "ra-handbook-agent-quality-001")).toBe(true);
  });

  it("does not contain forbidden demo domains in project knowledge or docs", () => {
    const roots = ["data", "lib", "components", "app", "tests", "docs", "README.md"];
    const files: string[] = [];
    function collect(target: string) {
      const full = path.join(process.cwd(), target);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        for (const entry of fs.readdirSync(full)) collect(path.join(target, entry));
        return;
      }
      if (/\.(json|ts|tsx|md)$/.test(target)) files.push(full);
    }
    roots.forEach(collect);
    const forbiddenDomain = ["example", "com"].join(".");
    const offenders = files.filter((file) => fs.readFileSync(file, "utf8").includes(forbiddenDomain));
    expect(offenders).toEqual([]);
  });
});
