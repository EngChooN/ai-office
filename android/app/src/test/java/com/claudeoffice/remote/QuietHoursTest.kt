package com.claudeoffice.remote

import com.claudeoffice.remote.work.QuietHours
import com.claudeoffice.remote.work.shouldNotifyNow
import java.util.Calendar
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** 시안 12개 6번 폰: 알림 받지 않는 시간 */
class QuietHoursTest {
    private fun at(h: Int, m: Int) = h * 60 + m
    private fun cal(h: Int, m: Int) = Calendar.getInstance().apply { set(Calendar.HOUR_OF_DAY, h); set(Calendar.MINUTE, m) }

    @Test fun offByDefault() {
        val q = QuietHours()
        assertFalse(q.isOn)
        assertFalse(q.isQuietAt(at(23, 0)))
        assertTrue(shouldNotifyNow(q, cal(23, 0)))
    }

    @Test fun overnightWindow() {
        val q = QuietHours(isOn = true, startMin = at(22, 0), endMin = at(8, 0))
        assertTrue(q.isOvernight)
        assertTrue(q.isQuietAt(at(22, 0)))
        assertTrue(q.isQuietAt(at(2, 30)))
        assertTrue(q.isQuietAt(at(7, 59)))
        assertFalse(q.isQuietAt(at(8, 0)))
        assertFalse(q.isQuietAt(at(21, 59)))
        assertFalse(shouldNotifyNow(q, cal(23, 10)))
        assertTrue(shouldNotifyNow(q, cal(9, 0)))
    }

    @Test fun sameDayWindow() {
        val q = QuietHours(isOn = true, startMin = at(12, 0), endMin = at(13, 0))
        assertFalse(q.isOvernight)
        assertTrue(q.isQuietAt(at(12, 30)))
        assertFalse(q.isQuietAt(at(13, 0)))
        assertFalse(q.isQuietAt(at(11, 59)))
    }

    @Test fun emptyWindowNeverQuiet() {
        assertFalse(QuietHours(isOn = true, startMin = at(9, 0), endMin = at(9, 0)).isQuietAt(at(9, 0)))
    }

    @Test fun formatsTime() {
        assertEquals("22:00", QuietHours.hhmm(at(22, 0)))
        assertEquals("08:05", QuietHours.hhmm(at(8, 5)))
    }
}
