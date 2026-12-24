package com.claudeoffice.remote

import com.claudeoffice.remote.data.APPROVAL_NET_RETRIES
import com.claudeoffice.remote.data.APPROVAL_WAIT_CAP_MS
import com.claudeoffice.remote.data.ApprovalStep
import com.claudeoffice.remote.data.approvalStep
import com.claudeoffice.remote.net.ApiError
import org.junit.Assert.assertEquals
import org.junit.Test

/** 새 휴대폰 첫 연결: PC 앞 승인을 기다리며 다시 묻는 규칙 (dev-reference §9 ⑨) */
class ApprovalStepTest {
    private val t0 = 1_790_000_000_000L
    private val pending = ApiError.ApprovalPending(2, null)

    @Test fun pendingRetriesAfterGivenInterval() {
        assertEquals(ApprovalStep.Retry(2_000, true), approvalStep(pending, null, t0))
        assertEquals(ApprovalStep.Retry(5_000, true), approvalStep(ApiError.ApprovalPending(5, null), t0, t0 + 10_000))
    }

    @Test fun pcAnswersEndTheWait() {
        for (e in listOf(ApiError.ApprovalDenied, ApiError.ApprovalTimeout, ApiError.QrExpired, ApiError.Unauthorized)) {
            assertEquals(ApprovalStep.Stop(e), approvalStep(e, t0, t0 + 4_000))
            assertEquals(ApprovalStep.Stop(e), approvalStep(e, null, t0))
        }
    }

    @Test fun phoneSideCapBecomesTimeout() {
        assertEquals(ApprovalStep.Stop(ApiError.ApprovalTimeout), approvalStep(pending, t0, t0 + APPROVAL_WAIT_CAP_MS))
        assertEquals(ApprovalStep.Retry(2_000, true), approvalStep(pending, t0, t0 + APPROVAL_WAIT_CAP_MS - 1))
    }

    @Test fun networkBlipsWhileWaitingAreRetriedAFewTimes() {
        assertEquals(ApprovalStep.Retry(2_000, true), approvalStep(ApiError.Unreachable, t0, t0 + 2_000, 0))
        assertEquals(ApprovalStep.Stop(ApiError.Unreachable), approvalStep(ApiError.Unreachable, t0, t0 + 8_000, APPROVAL_NET_RETRIES))
        // 대기 전(첫 요청)에 닿지 않으면 바로 실패 화면
        assertEquals(ApprovalStep.Stop(ApiError.Unreachable), approvalStep(ApiError.Unreachable, null, t0))
        assertEquals(ApprovalStep.Retry(3_000, true), approvalStep(ApiError.RateLimited(3), t0, t0 + 2_000))
    }
}
