export type RiskLevel = "low" | "medium" | "high" | "critical" | "unknown";
export type RuleDomain =
  | "airline"
  | "airport"
  | "fee"
  | "hotel"
  | "disruption"
  | "invoice"
  | "reimbursement"
  | "ground_transport"
  | "international"
  | "knowledge_base";

export type CoverageStatus = "complete" | "partial" | "monitor_only" | "missing" | "needs_live_api";

export type DecisionImpact =
  | "approval"
  | "reimbursement"
  | "customer_service"
  | "knowledge_base"
  | "regression_test";

export type SourceType =
  | "official"
  | "government"
  | "airport"
  | "airline"
  | "hotel_group"
  | "travel_platform"
  | "industry_reference"
  | "policy_template"
  | "announcement"
  | "policy"
  | "community"
  | "mock";

export interface WatchTopic {
  id: string;
  title: string;
  domain: RuleDomain;
  description: string;
  monitoredEntities: string[];
  updateFrequency: string;
  businessImpact: string;
  riskLevel: RiskLevel;
  humanOwner: string;
  scenarioCase?: "A" | "B" | "C";
  coverageStatus?: CoverageStatus;
  ruleFiles?: string[];
}

export interface ExternalSource {
  id: string;
  title: string;
  url: string;
  publisher: string;
  sourceType: SourceType;
  publishedAt?: string | null;
  effectiveDate?: string | null;
  retrievedAt: string;
  reliability: number;
  notes?: string;
}

export interface SourceRegistryItem extends ExternalSource {
  effectiveDate?: string | null;
}

export interface EvidenceCard {
  id: string;
  sourceId: string;
  title: string;
  claim: string;
  excerpt: string;
  url: string;
  retrievedAt: string;
  confidence: number;
  riskLevel: RiskLevel;
  linkedRuleAtomIds: string[];
}

export interface RuleAtom {
  id: string;
  domain: RuleDomain;
  title?: string;
  sourceIds: string[];
  ruleText: string;
  effectiveDate: string | null;
  expiryDate?: string | null;
  applicableCarrier?: string;
  applicableCity?: string;
  applicableHotelBrand?: string;
  applicableFareClass?: string;
  conditions: string[];
  exceptions: string[];
  requiredDocuments?: string[];
  decisionImpact?: DecisionImpact;
  confidence: number;
  riskLevel: RiskLevel;
  humanReviewRequired: boolean;
  coverageStatus?: CoverageStatus;
  lastReviewedAt?: string;
  needsLiveApi?: boolean;
}

export interface KnowledgeRule extends RuleAtom {
  title: string;
  requiredDocuments: string[];
  decisionImpact: DecisionImpact;
  effectiveDate: string | null;
  expiryDate: string | null;
  lastReviewedAt: string;
  needsLiveApi?: boolean;
  configurable?: boolean;
}

export interface AirlineFeeRule extends KnowledgeRule {
  feeType?: string;
  applicableRoute?: string;
  amountAdult?: string | number | null;
  amountChild?: string | number | null;
  amountInfant?: string | number | null;
  currency?: string;
}

export type AirportOperationRule = KnowledgeRule;
export type DisruptionLiabilityRule = KnowledgeRule;
export type HotelExceptionRule = KnowledgeRule;
export type ContractedHotelRule = KnowledgeRule;
export type OffPlatformBookingRule = KnowledgeRule;
export type InternationalExpenseRule = KnowledgeRule;
export type ReimbursementDocumentRule = KnowledgeRule;

export interface KnowledgeCoverageItem {
  id: string;
  knowledgeDomain: string;
  coverageStatus: CoverageStatus;
  dataFiles: string[];
  decisionLogic: string[];
  ui: string[];
  tests: string[];
  primarySourceIds: string[];
  remainingRisk: string;
}

export interface EmployeeTravelHandbookSection {
  id: string;
  title: string;
  policyText: string;
  employeeResponsibilities: string[];
  managerResponsibilities: string[];
  requiredDocuments: string[];
  exceptions: string[];
  sourceIds: string[];
  linkedRuleAtomIds: string[];
}

export interface EmployeeTravelHandbook {
  id: string;
  title: string;
  companyName: string;
  version: string;
  effectiveDate: string;
  ownerRole: string;
  approvalRoles: string[];
  benchmarkNotes: string[];
  sourceIds: string[];
  gradePolicy: Array<{
    employeeLevel: string;
    domesticFlightCabin: string;
    hotelTierMax: string;
    approvalRequiredForUpgrade: string;
  }>;
  cityHotelCaps: Record<string, number>;
  sections: EmployeeTravelHandbookSection[];
}

export interface SourceQualityFinding {
  id: string;
  type: "missing_source" | "missing_official_source" | "expired_rule" | "needs_live_api" | "low_confidence" | "policy_template";
  severity: RiskLevel;
  target: string;
  message: string;
  sourceIds: string[];
}

export interface CabinMapping {
  airline: string;
  fareClass: string;
  physicalCabin: "economy" | "premium_economy" | "business" | "first" | "unknown";
  fareFamily: string;
  changeRule: string;
  upgradeRisk: RiskLevel;
  evidenceCardIds: string[];
}

export interface HotelBrandMapping {
  group: string;
  brand: string;
  normalizedBrand: string;
  tier: "economy" | "midscale" | "upper_midscale" | "upscale" | "luxury" | "unknown";
  city: string;
  dailyRateRmb: number;
  cityCapRmb: number;
  allowedByPolicy: boolean;
  evidenceCardIds: string[];
}

export interface TravelPolicy {
  id: string;
  companyName: string;
  cabinPolicy: string;
  hotelPolicy: string;
  disruptionPolicy: string;
  cityHotelCaps: Record<string, number>;
  employeeLevels: Record<string, { cabinAllowed: string[]; hotelTierMax: string }>;
}

export interface EmployeeTrip {
  id: string;
  employeeName: string;
  employeeLevel: string;
  department: string;
  fromCity: string;
  toCity: string;
  departureAirport?: string;
  arrivalAirport?: string;
  departureTerminal?: string;
  arrivalTerminal?: string;
  plannedAirportArrivalTime?: string;
  bookingChannel?: "oa_tmc" | "tmc" | "approved_platform" | "off_platform" | "airline_direct" | "other";
  isInternational?: boolean;
  purpose: string;
  travelDate: string;
  returnDate: string;
  airline: string;
  flightNo: string;
  fareClass: string;
  ticketDate: string;
  ticketPriceRmb: number;
  hotelName: string;
  hotelGroup: string;
  checkInDate: string;
  hotelPriceRmb: number;
  disruptionReason?: string;
}

export interface PolicyDecision {
  id: string;
  title: string;
  status: "approved" | "conditional" | "rejected" | "needs_review";
  riskLevel: RiskLevel;
  explanation: string;
  matchedRuleAtomIds: string[];
  evidenceCardIds: string[];
  sourceIds?: string[];
  requiredDocuments?: string[];
  requiredActions: string[];
  humanReviewRequired: boolean;
  reviewerRole: string;
}

export interface ExpenseEvidencePack {
  id: string;
  required_documents: string[];
  source_evidence: EvidenceCard[];
  employee_statement: string;
  finance_explanation: string;
  customer_service_script: string;
  vendor_email_draft: string;
  escalation_conditions: string[];
}

export interface DisruptionCase {
  id: string;
  reason: string;
  originalTicket: string;
  rebookingRecord: string;
  hotelNoShow: string;
  extendedStay: string;
  taxiCostRmb: number;
  decision: string;
}

export interface ImpactFinding {
  id: string;
  sourceRuleAtomId: string;
  impactedAsset: "approval_policy" | "expense_rule" | "customer_service" | "knowledge_base" | "ai_regression";
  impactText: string;
  severity: RiskLevel;
  owner: string;
}

export interface KnowledgePatch {
  id: string;
  targetSystem: "Feishu" | "Confluence" | "Zendesk" | "WeCom" | "ExpenseSystem";
  title: string;
  before: string;
  after: string;
  linkedRuleAtomIds: string[];
  releaseBlocked: boolean;
}

export interface RegressionTest {
  id: string;
  question: string;
  old_answer: string;
  expected_answer: string;
  linkedRuleAtomIds: string[];
  blockRelease: boolean;
  status: "new" | "passing" | "failing";
  failureMode?: "misanswer" | "missing_evidence" | "hallucination" | "stale_answer";
}

export interface ReleasePack {
  id: string;
  version: string;
  summary: string;
  knowledgePatchIds: string[];
  regressionTestIds: string[];
  approvalsNeeded: string[];
  canRelease: boolean;
}

export interface KnowledgeRefreshJob {
  jobId: string;
  topicId: string;
  domain: RuleDomain;
  title: string;
  coverageStatus: CoverageStatus;
  queries: string[];
  freshness: "day" | "week" | "month" | "none";
  officialSites: string[];
  riskLevel: RiskLevel;
  humanOwner: string;
}

export interface KnowledgeRefreshRun {
  id: string;
  mode: "live" | "mock";
  fallbackActive: boolean;
  fallbackReason?: string;
  status: "completed" | "needs_review" | "failed";
  startedAt: string;
  completedAt: string;
  jobs: KnowledgeRefreshJob[];
  evidenceCards: EvidenceCard[];
  sourceCandidates: SourceRegistryItem[];
  candidateRuleAtoms: RuleAtom[];
  regressionTests: RegressionTest[];
  outputDir?: string;
}

export interface KnowledgeRuleDiff {
  id: string;
  ruleId: string;
  diffType: "new_rule" | "rule_changed" | "source_changed" | "expired" | "conflict" | "low_confidence" | "unchanged";
  severity: RiskLevel;
  title: string;
  before?: string;
  after?: string;
  sourceIds: string[];
  humanReviewRequired: boolean;
}

export interface KnowledgeReleaseGate {
  status: "pass" | "needs_review" | "blocked";
  canRelease: boolean;
  blockers: string[];
  approvalsNeeded: string[];
  summary: string;
}

export interface KnowledgeValidationResult {
  id: string;
  refreshRunId?: string;
  validatedAt: string;
  candidateRuleCount: number;
  sourceCandidateCount: number;
  qualityFindings: SourceQualityFinding[];
  diffs: KnowledgeRuleDiff[];
  regressionTests: RegressionTest[];
  releaseGate: KnowledgeReleaseGate;
}

export interface AgentRegressionEvaluationItem {
  testId: string;
  question: string;
  answer: string;
  passed: boolean;
  failureMode?: RegressionTest["failureMode"];
  reason: string;
  linkedRuleAtomIds: string[];
  blockRelease: boolean;
}

export interface AgentRegressionEvaluationResult {
  id: string;
  evaluatedAt: string;
  total: number;
  passed: number;
  failed: number;
  passRate: number;
  usedProvidedAnswers: boolean;
  results: AgentRegressionEvaluationItem[];
  releaseGate: KnowledgeReleaseGate;
}

export interface KnowledgePublishResult {
  id: string;
  publishedAt: string;
  approvedBy: string;
  dryRun: boolean;
  status: "published" | "dry_run" | "blocked";
  affectedFiles: string[];
  ruleAtomIds: string[];
  sourceIds: string[];
  releaseGate: KnowledgeReleaseGate;
  auditSummary: string;
  outputDir?: string;
}

export interface ROIModel {
  monthly_travel_policy_questions: number;
  assisted_contact_ratio: number;
  reduced_assisted_contacts_ratio: number;
  avg_assisted_contact_cost_rmb: number;
  monthly_expense_claims: number;
  exception_claim_ratio: number;
  reduced_rework_ratio: number;
  avg_rework_cost_rmb: number;
  knowledge_ops_hours_per_month: number;
  avg_hourly_cost_rmb: number;
  saved_support_cost_annual: number;
  saved_expense_rework_annual: number;
  saved_knowledge_ops_annual: number;
  total_annual_savings: number;
  assumptions_explanation: string[];
}

export interface TimelineStep {
  id: string;
  label: string;
  status: "pending" | "running" | "success" | "fallback";
  detail: string;
}

export interface UploadedDocument {
  id: string;
  name: string;
  category:
    | "ticket"
    | "flight_disruption_notice"
    | "flight_delay_proof"
    | "airline_special_handling"
    | "rebooking_record"
    | "hotel_order"
    | "taxi_invoice"
    | "invoice"
    | "payment_proof"
    | "approval_record"
    | "price_comparison"
    | "platform_unavailable_proof"
    | "credit_card_statement"
    | "overseas_receipt"
    | "voucher_verification_result"
    | "other";
  parsed: boolean;
}

export interface TravelReminder {
  id: string;
  title: string;
  category: "pre_trip" | "airport" | "hotel" | "materials" | "exception" | "international";
  status: "ready" | "attention" | "blocked";
  riskLevel: RiskLevel;
  reason: string;
  nextAction: string;
  ownerRole: string;
  linkedDecisionIds: string[];
  linkedRuleAtomIds: string[];
}

export interface AirportRiskAssessment {
  id: string;
  airport: string;
  terminal: string;
  riskLevel: RiskLevel;
  status: "normal" | "watch" | "needs_confirmation";
  reminders: string[];
  requiredEvidence: string[];
  sourceRuleIds: string[];
  ownerRole: string;
}

export interface DisruptionEmergencyPlan {
  id: string;
  status: "not_triggered" | "materials_missing" | "ready_for_review";
  reason: string;
  immediateActions: Array<{
    id: string;
    title: string;
    detail: string;
    ownerRole: string;
    completed: boolean;
  }>;
  requiredDocuments: Array<{
    name: string;
    status: "ready" | "missing";
    whyNeeded: string;
  }>;
  escalationTriggers: string[];
  customerServiceScript: string;
}

export interface HotelAlternative {
  id: string;
  hotelName: string;
  brandTier: HotelBrandMapping["tier"];
  city: string;
  district: string;
  nightlyRateRmb: number;
  cityCapRmb: number;
  distanceKm: number;
  cancellationPolicy: string;
  status: "recommended" | "needs_review" | "not_recommended";
  reason: string;
  requiredEvidence: string[];
}

export interface OffPlatformRemediationChecklist {
  id: string;
  status: "not_needed" | "missing_evidence" | "ready_for_review";
  exceptionReason: string;
  items: Array<{
    name: string;
    status: "ready" | "missing";
    required: boolean;
  }>;
  nextAction: string;
  ownerRole: string;
}

export interface FxConversionResult {
  id: string;
  currency: string;
  originalAmount: number;
  rateDate: string;
  rateSource: string;
  rate: number;
  convertedRmb: number;
  status: "configured" | "needs_policy";
  explanation: string;
  requiredDocuments: string[];
}

export interface VoucherVerificationResult {
  id: string;
  voucherNo: string;
  documentName: string;
  status: "verified" | "duplicate_risk" | "needs_check";
  amountMatched: boolean;
  dateMatched: boolean;
  originalFilePreserved: boolean;
  reason: string;
  nextAction: string;
}

export interface OAEmployee {
  id: string;
  name: string;
  level: string;
  department: string;
  costCenter: string;
  manager: string;
}

export interface OAExpenseClaim {
  id: string;
  status: "draft" | "submitted" | "returned" | "approved" | "paid";
  applicantId: string;
  tripId: string;
  amountRmb: number;
  currentApprover: string;
  submittedAt: string;
  lineItems: Array<{
    id: string;
    category: "flight" | "hotel" | "taxi" | "meal" | "other";
    description: string;
    amountRmb: number;
    invoiceNo?: string;
  }>;
}

export interface OAIntegrationContext {
  tenantName: string;
  moduleName: string;
  embeddedUrl: string;
  employee: OAEmployee;
  expenseClaim: OAExpenseClaim;
  connectors: Array<{
    system: "OA" | "HR" | "Expense" | "KnowledgeBase";
    status: "connected" | "mock" | "error";
    lastSyncedAt: string;
    message: string;
  }>;
}

export type EnterpriseIMChannel = "wecom" | "feishu" | "dingtalk";

export interface EnterpriseIMChannelConfig {
  id: EnterpriseIMChannel;
  name: string;
  provider: "企业微信" | "飞书" | "钉钉";
  status: "sandbox_ready" | "planned" | "needs_admin";
  entryPoint: string;
  supportedActions: string[];
  messageTemplate: string;
  callbackPath: string;
  ownerRole: string;
  securityNotes: string[];
}

export interface EnterpriseIMWebhookPayload {
  channel: EnterpriseIMChannel;
  sender: {
    id: string;
    name: string;
    role: "employee" | "finance" | "admin" | "hr" | "customer_service";
    department?: string;
  };
  conversationType: "direct" | "group";
  text: string;
  attachments?: string[];
  result?: AssessmentResult;
}

export interface EnterpriseIMReply {
  channel: EnterpriseIMChannel;
  channelName: string;
  conversationType: "direct" | "group";
  replyText: string;
  cards: Array<{
    title: string;
    content: string;
    status: "info" | "attention" | "blocked" | "ready";
  }>;
  nextActions: string[];
  references: {
    ruleIds: string[];
    evidenceIds: string[];
    reviewerRole: string;
    confidence: number;
  };
  writebackPreview: {
    target: "IM" | "OA" | "KnowledgeBase";
    status: "ready" | "waiting_confirmation";
    summary: string;
  };
}

export interface InvoiceDocument {
  id: string;
  fileName: string;
  documentType: "flight_itinerary" | "hotel_invoice" | "taxi_invoice" | "delay_certificate" | "special_handling_notice" | "other";
  issuer: string;
  invoiceNo?: string;
  amountRmb: number;
  serviceDate: string;
  parsedFields: Record<string, string | number | boolean>;
}

export interface InvoiceComplianceFinding {
  id: string;
  title: string;
  status: "pass" | "needs_review" | "failed";
  reason: string;
  linkedDecisionIds: string[];
  requiredAction: string;
  reviewerRole: string;
}

export interface InvoiceComplianceResult {
  id: string;
  claimId: string;
  overallStatus: "pass" | "needs_review" | "failed";
  parsedDocuments: InvoiceDocument[];
  findings: InvoiceComplianceFinding[];
  missingDocuments: string[];
  nextActions: string[];
  voucherVerification?: VoucherVerificationResult[];
  fxConversions?: FxConversionResult[];
  offPlatformRemediation?: OffPlatformRemediationChecklist;
  oaWriteback: {
    targetSystem: "OA" | "Expense";
    status: "ready" | "waiting_confirmation";
    payloadPreview: Record<string, string | number | boolean>;
  };
}

export interface KnowledgeIngestionDocument {
  id: string;
  fileName: string;
  sourceType: "company_policy_pdf" | "airline_notice_pdf" | "hotel_brand_pdf" | "expense_policy_pdf";
  uploadedBy: string;
  ownerRole: string;
  uploadedAt: string;
}

export interface KnowledgeIngestionResult {
  id: string;
  document: KnowledgeIngestionDocument;
  parseStatus: "parsed" | "needs_review";
  extractedRules: Array<{
    id: string;
    title: string;
    domain: RuleDomain;
    ruleText: string;
    effectiveDate: string | null;
    confidence: number;
    reviewRequired: boolean;
  }>;
  affectedKnowledgeAreas: string[];
  confirmationRole: string;
  ingestionStatus: "ready_to_confirm" | "ingested" | "needs_more_context";
  summary: string;
}

export interface ResearchRunInput {
  employeeTrip?: Partial<EmployeeTrip>;
  question?: string;
  uploadedDocuments?: Array<string | UploadedDocument>;
  runMode?: "live" | "mock";
  scenarioToggles?: Record<string, boolean | string | number>;
}

export interface AgentRunTrace {
  mode: "live" | "mock";
  fallbackActive: boolean;
  fallbackReason?: string;
  searchQueries: string[];
  agentPreset: "deep_research";
  sessionId: string;
  memory: Record<string, unknown>;
  inputQuestion?: string;
  uploadedDocuments: string[];
  evidenceCardCount: number;
  ruleAtomCount: number;
  decisionEngineStatus: "success" | "needs_review" | "fallback";
  releaseGateStatus: "pass" | "blocked";
  startedAt: string;
  completedAt: string;
}

export interface AssessmentResult {
  mode: "live" | "mock";
  fallbackActive: boolean;
  fallbackReason?: string;
  watchTopic?: WatchTopic;
  employeeTrip: EmployeeTrip;
  externalSources: ExternalSource[];
  evidenceCards: EvidenceCard[];
  ruleAtoms: RuleAtom[];
  cabinMapping: CabinMapping;
  hotelBrandMapping: HotelBrandMapping;
  policyDecisions: PolicyDecision[];
  expenseEvidencePack: ExpenseEvidencePack;
  disruptionCase: DisruptionCase;
  impactFindings: ImpactFinding[];
  knowledgePatches: KnowledgePatch[];
  regressionTests: RegressionTest[];
  roi: ROIModel;
  releasePack: ReleasePack;
  timeline: TimelineStep[];
  humanReviewQueue: string[];
  agentRun?: AgentRunTrace;
  travelReminders?: TravelReminder[];
  airportRisk?: AirportRiskAssessment;
  disruptionEmergencyPlan?: DisruptionEmergencyPlan;
  hotelAlternatives?: HotelAlternative[];
  offPlatformRemediation?: OffPlatformRemediationChecklist;
  fxConversions?: FxConversionResult[];
  voucherVerification?: VoucherVerificationResult[];
}
