import voucherVerificationResults from "@/data/mock/voucher_verification_results.json";
import type { UploadedDocument, VoucherVerificationResult } from "@/lib/types";

function normalizeText(value = "") {
  return value.trim().toLowerCase().replace(/\s+/g, "");
}

function documentName(input: string | UploadedDocument) {
  return typeof input === "string" ? input : input.name;
}

function documentCategory(input: string | UploadedDocument) {
  return typeof input === "string" ? "" : input.category;
}

function matchesVoucher(voucher: VoucherVerificationResult, uploaded: string | UploadedDocument) {
  const uploadedName = normalizeText(documentName(uploaded));
  const voucherName = normalizeText(voucher.documentName);
  const category = documentCategory(uploaded);
  return (
    uploadedName.includes(voucherName) ||
    voucherName.includes(uploadedName) ||
    (category === "ticket" && voucherName.includes("电子客票")) ||
    (category === "taxi_invoice" && voucherName.includes("打车")) ||
    (category === "invoice" && voucherName.includes("发票"))
  );
}

export function buildVoucherVerification({
  uploadedDocuments
}: {
  uploadedDocuments: Array<string | UploadedDocument>;
}): VoucherVerificationResult[] {
  const results = voucherVerificationResults as VoucherVerificationResult[];
  return results
    .filter((voucher) => uploadedDocuments.some((document) => matchesVoucher(voucher, document)))
    .map((voucher) => ({ ...voucher }));
}
