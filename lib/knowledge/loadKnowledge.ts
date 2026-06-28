import sourceRegistry from "@/data/knowledge/source_registry.json";
import airlineCabinKnowledge from "@/data/knowledge/airline_cabin_knowledge.json";
import airlineFareRules from "@/data/knowledge/airline_fare_rules.json";
import airlineFeeRules from "@/data/knowledge/airline_fee_rules.json";
import airportOperationRules from "@/data/knowledge/airport_operations_rules.json";
import disruptionSpecialHandlingRules from "@/data/knowledge/disruption_special_handling_rules.json";
import disruptionLiabilityRules from "@/data/knowledge/disruption_liability_rules.json";
import hotelBrandKnowledge from "@/data/knowledge/hotel_brand_knowledge.json";
import hotelExceptionRules from "@/data/knowledge/hotel_exception_rules.json";
import contractedHotelRules from "@/data/knowledge/contracted_hotel_rules.json";
import offPlatformBookingRules from "@/data/knowledge/off_platform_booking_rules.json";
import internationalExpenseRules from "@/data/knowledge/international_expense_rules.json";
import reimbursementDocumentRules from "@/data/knowledge/reimbursement_document_rules.json";
import ruleAtoms from "@/data/knowledge/rule_atoms.json";
import evidenceCards from "@/data/knowledge/evidence_cards.json";
import watchTopics from "@/data/knowledge/watch_topics.json";
import coverageMatrix from "@/data/knowledge/coverage_matrix.json";
import regressionTests from "@/data/knowledge/regression_tests.json";
import agentQualityChecks from "@/data/knowledge/agent_quality_checks.json";
import employeeTravelHandbook from "@/data/knowledge/employee_travel_handbook.json";
import employeeTravelPolicyRules from "@/data/knowledge/employee_travel_policy_rules.json";
import type {
  AirlineFeeRule,
  AirportOperationRule,
  ContractedHotelRule,
  DisruptionLiabilityRule,
  EvidenceCard,
  EmployeeTravelHandbook,
  HotelExceptionRule,
  InternationalExpenseRule,
  KnowledgeCoverageItem,
  KnowledgeRule,
  OffPlatformBookingRule,
  RegressionTest,
  ReimbursementDocumentRule,
  RuleAtom,
  SourceRegistryItem,
  WatchTopic
} from "@/lib/types";

export function loadKnowledgeBase() {
  return {
    sourceRegistry: sourceRegistry as SourceRegistryItem[],
    airlineCabinKnowledge,
    airlineFareRules: airlineFareRules as KnowledgeRule[],
    airlineFeeRules: airlineFeeRules as AirlineFeeRule[],
    airportOperationRules: airportOperationRules as AirportOperationRule[],
    disruptionSpecialHandlingRules: disruptionSpecialHandlingRules as KnowledgeRule[],
    disruptionLiabilityRules: disruptionLiabilityRules as DisruptionLiabilityRule[],
    hotelBrandKnowledge,
    hotelExceptionRules: hotelExceptionRules as HotelExceptionRule[],
    contractedHotelRules: contractedHotelRules as ContractedHotelRule[],
    offPlatformBookingRules: offPlatformBookingRules as OffPlatformBookingRule[],
    internationalExpenseRules: internationalExpenseRules as InternationalExpenseRule[],
    reimbursementDocumentRules: reimbursementDocumentRules as ReimbursementDocumentRule[],
    ruleAtoms: ruleAtoms as RuleAtom[],
    evidenceCards: evidenceCards as EvidenceCard[],
    watchTopics: watchTopics as WatchTopic[],
    coverageMatrix: coverageMatrix as KnowledgeCoverageItem[],
    regressionTests: regressionTests as RegressionTest[],
    agentQualityChecks,
    employeeTravelHandbook: employeeTravelHandbook as EmployeeTravelHandbook,
    employeeTravelPolicyRules: employeeTravelPolicyRules as KnowledgeRule[]
  };
}

export function getSourceMap() {
  return new Map((sourceRegistry as SourceRegistryItem[]).map((source) => [source.id, source]));
}

export function getAllKnowledgeRules(): KnowledgeRule[] {
  const knowledge = loadKnowledgeBase();
  return [
    ...knowledge.airlineFareRules,
    ...knowledge.airlineFeeRules,
    ...knowledge.airportOperationRules,
    ...knowledge.disruptionSpecialHandlingRules,
    ...knowledge.disruptionLiabilityRules,
    ...knowledge.hotelExceptionRules,
    ...knowledge.contractedHotelRules,
    ...knowledge.offPlatformBookingRules,
    ...knowledge.internationalExpenseRules,
    ...knowledge.reimbursementDocumentRules,
    ...knowledge.employeeTravelPolicyRules
  ];
}
