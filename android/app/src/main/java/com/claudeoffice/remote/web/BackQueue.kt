// 뒤로 가기를 화면에 한 번에 하나씩 묻는 차례표 (안드로이드에 기대지 않아 단위 시험이 가능)
package com.claudeoffice.remote.web

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withTimeoutOrNull

/**
 * 화면의 답(backResult)에는 번호가 없고 보낸 순서대로 온다. 그래서 답은 늘 가장 오래 기다린 물음의 것이다.
 * 늦게 온 답이 다음 누름의 답으로 읽히지 않게, 시간이 지난 물음도 [staleMs] 동안은 자리를 남겨 둔다.
 * 그보다 오래 답이 없으면 잃어버린 것으로 보고 버린다.
 */
class BackQueue(
    private val timeoutMs: Long = 400,
    private val staleMs: Long = 5_000,
    private val now: () -> Long = { System.nanoTime() / 1_000_000 },
) {
    private class Pending(val askedAt: Long) {
        val answer = CompletableDeferred<Boolean>()
    }

    private val turn = Mutex()
    private val waiting = ArrayDeque<Pending>()

    /** 화면이 처리했으면 true. 답이 늦어도 true — 화면이 뒤늦게 한 단계를 닫으므로 앱을 내리면 안 된다 */
    suspend fun ask(send: () -> Unit): Boolean = turn.withLock {
        val p = Pending(now())
        synchronized(waiting) {
            while (waiting.firstOrNull()?.let { p.askedAt - it.askedAt >= staleMs } == true) waiting.removeFirst()
            waiting.addLast(p)
        }
        send()
        withTimeoutOrNull(timeoutMs) { p.answer.await() } ?: true
    }

    fun answer(handled: Boolean) {
        synchronized(waiting) { waiting.removeFirstOrNull() }?.answer?.complete(handled)
    }

    /** 화면을 새로 열 때: 옛 화면의 답은 오지 않는다 */
    fun reset() {
        synchronized(waiting) {
            waiting.forEach { it.answer.complete(true) }
            waiting.clear()
        }
    }
}
