package com.claudeoffice.remote

import com.claudeoffice.remote.web.BackQueue
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.async
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BackQueueTest {
    @Test
    fun quickDoublePressAsksOneAtATime() = runBlocking {
        val q = BackQueue(timeoutMs = 5_000)
        var sent = 0
        val first = async(start = CoroutineStart.UNDISPATCHED) { q.ask { sent++ } }
        val second = async(start = CoroutineStart.UNDISPATCHED) { q.ask { sent++ } }
        assertEquals(1, sent)
        q.answer(true)
        assertTrue(first.await())
        while (sent < 2) yield()
        q.answer(false)
        assertFalse(second.await())
    }

    @Test
    fun lateAnswerKeepsAppAndIsNotTakenAsNextAnswer() = runBlocking {
        val q = BackQueue(timeoutMs = 20)
        assertTrue(q.ask {})
        val next = async(start = CoroutineStart.UNDISPATCHED) { q.ask {} }
        q.answer(true) // 늦게 온 첫 번째 답
        q.answer(false)
        assertFalse(next.await())
    }

    @Test
    fun lostAnswerIsDroppedAfterStaleTime() = runBlocking {
        var clock = 0L
        val q = BackQueue(timeoutMs = 20, staleMs = 100, now = { clock })
        assertTrue(q.ask {}) // 답이 끝내 오지 않음
        clock = 200
        val next = async(start = CoroutineStart.UNDISPATCHED) { q.ask {} }
        q.answer(false)
        assertFalse(next.await())
    }
}
