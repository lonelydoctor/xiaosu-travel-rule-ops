"use client";

import type { AssessmentResult } from "@/lib/types";

const STORAGE_KEY = "travel-rule-ops-current-service-case";

export type StoredServiceCaseStatus = "needs_recheck" | "complete";

export interface StoredServiceCaseDraft {
  fareClass: string;
  hotelPriceRmb: number;
  question: string;
  uploadedDocuments: string[];
}

export interface StoredServiceCase {
  version: 1;
  status: StoredServiceCaseStatus;
  draft: StoredServiceCaseDraft;
  result?: AssessmentResult;
  updatedAt: string;
  completedAt?: string;
  reason?: string;
}

function safeNow() {
  return new Date().toISOString();
}

function canUseStorage() {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

export function buildDraftFromResult(
  result: AssessmentResult,
  uploadedDocuments: string[],
  question: string
): StoredServiceCaseDraft {
  return {
    fareClass: result.employeeTrip.fareClass,
    hotelPriceRmb: result.employeeTrip.hotelPriceRmb,
    question,
    uploadedDocuments
  };
}

export function saveDraftServiceCase(params: {
  result: AssessmentResult;
  fareClass: string;
  hotelPriceRmb: number;
  question: string;
  uploadedDocuments: string[];
  reason: string;
}) {
  if (!canUseStorage()) return;
  const state: StoredServiceCase = {
    version: 1,
    status: "needs_recheck",
    draft: {
      fareClass: params.fareClass,
      hotelPriceRmb: params.hotelPriceRmb,
      question: params.question,
      uploadedDocuments: params.uploadedDocuments
    },
    result: params.result,
    updatedAt: safeNow(),
    reason: params.reason
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function saveCompletedServiceCase(params: {
  result: AssessmentResult;
  question: string;
  uploadedDocuments: string[];
}) {
  if (!canUseStorage()) return;
  const state: StoredServiceCase = {
    version: 1,
    status: "complete",
    draft: buildDraftFromResult(params.result, params.uploadedDocuments, params.question),
    result: params.result,
    updatedAt: safeNow(),
    completedAt: safeNow()
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function loadStoredServiceCase(): StoredServiceCase | null {
  if (!canUseStorage()) return null;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredServiceCase;
    if (parsed?.version !== 1 || !parsed.status || !parsed.draft) return null;
    return parsed;
  } catch {
    return null;
  }
}
