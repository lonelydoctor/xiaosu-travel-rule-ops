import fxRates from "@/data/mock/fx_rates.json";
import internationalReceipts from "@/data/mock/international_receipts.json";
import type { EmployeeTrip, FxConversionResult, UploadedDocument } from "@/lib/types";

type FxRate = {
  currency: string;
  rateDate: string;
  rateSource: string;
  rate: number;
};

type InternationalReceipt = {
  id: string;
  documentName: string;
  merchant: string;
  country: string;
  currency: string;
  amount: number;
  taxAmount: number;
  serviceDate: string;
  paymentMethod: string;
};

function normalizeText(value = "") {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function documentName(input: string | UploadedDocument) {
  return typeof input === "string" ? input : input.name;
}

function matchesDocument(receipt: InternationalReceipt, uploadedName: string) {
  const receiptName = normalizeText(receipt.documentName);
  const name = normalizeText(uploadedName);
  return receiptName.includes(name) || name.includes(receiptName) || name.includes(normalizeText(receipt.currency));
}

function roundCurrency(value: number) {
  return Math.round(value * 100) / 100;
}

export function buildFxConversions({
  trip,
  uploadedDocuments,
  question
}: {
  trip?: EmployeeTrip;
  uploadedDocuments: Array<string | UploadedDocument>;
  question?: string;
}): FxConversionResult[] {
  const uploadedNames = uploadedDocuments.map(documentName);
  const sourceText = normalizeText(`${question ?? ""} ${uploadedNames.join(" ")} ${trip?.isInternational ? "international" : ""}`);
  const mentionsInternational = ["海外", "国际", "外币", "汇率", "receipt", "invoice", "creditcard", "sgd", "usd"].some((keyword) =>
    sourceText.includes(normalizeText(keyword))
  );

  if (!mentionsInternational) return [];

  return (internationalReceipts as InternationalReceipt[])
    .filter((receipt) => uploadedNames.some((name) => matchesDocument(receipt, name)))
    .map((receipt) => {
      const rate = (fxRates as FxRate[]).find((item) => item.currency === receipt.currency);
      const configured = Boolean(rate);
      const appliedRate = rate?.rate ?? 0;
      return {
        id: `fx-${receipt.id}`,
        currency: receipt.currency,
        originalAmount: receipt.amount,
        rateDate: rate?.rateDate ?? receipt.serviceDate,
        rateSource: rate?.rateSource ?? "缺少企业配置汇率",
        rate: appliedRate,
        convertedRmb: configured ? roundCurrency(receipt.amount * appliedRate) : 0,
        status: configured ? "configured" : "needs_policy",
        explanation: configured
          ? `${receipt.documentName} 原币 ${receipt.currency} ${receipt.amount}，按 ${rate?.rateDate} 汇率 ${appliedRate} 折算人民币。`
          : `${receipt.documentName} 缺少 ${receipt.currency} 的企业配置汇率，需人工补充。`,
        requiredDocuments: ["海外 receipt/invoice 原件", "信用卡账单或付款证明", "企业汇率口径记录", "业务目的说明"]
      };
    });
}
