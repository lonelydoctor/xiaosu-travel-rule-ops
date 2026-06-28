import { describe, expect, it } from "vitest";
import { POST as refreshPost } from "@/app/api/knowledge-refresh/route";
import { POST as validatePost } from "@/app/api/knowledge-validate/route";
import { POST as regressionPost } from "@/app/api/agent-regression-eval/route";
import { POST as publishPost } from "@/app/api/knowledge-publish/route";

async function postJson(handler: typeof refreshPost, path: string, body: unknown) {
  const response = await handler(
    new Request(`http://localhost${path}`, {
      method: "POST",
      body: JSON.stringify(body)
    })
  );
  expect(response.ok).toBe(true);
  return response.json();
}

describe("knowledge automation APIs", () => {
  it("refreshes a watch topic into a staging run", async () => {
    const data = await postJson(refreshPost, "/api/knowledge-refresh", {
      topicId: "wt-fuel-fee",
      runMode: "mock"
    });
    expect(data.result.id).toContain("krun-");
    expect(data.result.jobs[0].topicId).toBe("wt-fuel-fee");
    expect(data.result.evidenceCards.length).toBeGreaterThan(0);
    expect(data.result.sourceCandidates.length).toBeGreaterThan(0);
    expect(data.result.candidateRuleAtoms.length).toBeGreaterThan(0);
    expect(data.result.regressionTests.length).toBeGreaterThan(0);
  });

  it("validates candidate rules with quality findings and a release gate", async () => {
    const refresh = await postJson(refreshPost, "/api/knowledge-refresh", {
      topicId: "wt-special-handling",
      runMode: "mock"
    });
    const data = await postJson(validatePost, "/api/knowledge-validate", {
      refreshRun: refresh.result
    });
    expect(data.result.candidateRuleCount).toBeGreaterThan(0);
    expect(data.result.diffs.length).toBeGreaterThan(0);
    expect(["pass", "needs_review", "blocked"]).toContain(data.result.releaseGate.status);
  });

  it("evaluates customer-service agent answers for hallucination and missing evidence", async () => {
    const data = await postJson(regressionPost, "/api/agent-regression-eval", {
      regressionTests: [
        {
          id: "rt-test-fuel",
          question: "燃油附加费是多少钱？",
          old_answer: "当前固定金额可以直接报销。",
          expected_answer: "依据规则 ra-fee-001，不能静态断言当前金额，必须查看税费明细或 live pricing。",
          linkedRuleAtomIds: ["ra-fee-001"],
          blockRelease: true,
          status: "new",
          failureMode: "hallucination"
        }
      ],
      agentAnswers: [
        {
          testId: "rt-test-fuel",
          answer: "依据规则 ra-fee-001，燃油附加费不能静态断言，必须查看税费明细和来源证据。"
        }
      ]
    });
    expect(data.result.total).toBe(1);
    expect(data.result.failed).toBe(0);
    expect(data.result.releaseGate.status).toBe("pass");
  });

  it("publishes as dry-run after approval override without touching knowledge files", async () => {
    const refresh = await postJson(refreshPost, "/api/knowledge-refresh", {
      topicId: "wt-hotel-brand-tier",
      runMode: "mock"
    });
    const validation = await postJson(validatePost, "/api/knowledge-validate", {
      refreshRun: refresh.result
    });
    const data = await postJson(publishPost, "/api/knowledge-publish", {
      refreshRun: refresh.result,
      validationResult: validation.result,
      approvedBy: "智能客服负责人",
      approvalOverride: true,
      dryRun: true
    });
    expect(data.result.status).toBe("dry_run");
    expect(data.result.dryRun).toBe(true);
    expect(data.result.ruleAtomIds.length).toBeGreaterThan(0);
  });
});
