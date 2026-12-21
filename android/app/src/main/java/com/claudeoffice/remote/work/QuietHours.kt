// 알림 받지 않는 시간 (시안 12개 6번 폰). 기본 꺼짐 — 켜지 않으면 알림은 예전과 같다.
// 쉬는 시간에 온 결정은 알리지 않고 '알린 것'으로도 적지 않는다 → 끝난 뒤 첫 확인(15분마다)에서 한 번에 알린다.
// 서버·외부 푸시 없이 폰 앱 안에서만 끝난다

package com.claudeoffice.remote.work

import java.util.Calendar

data class QuietHours(val isOn: Boolean = false, val startMin: Int = DEFAULT_START, val endMin: Int = DEFAULT_END) {
    /** 하루 중 분(0~1439)이 쉬는 시간 안인가. 시작이 끝보다 늦으면 밤을 넘기는 구간(22:00~다음 날 08:00) */
    fun isQuietAt(minuteOfDay: Int): Boolean {
        if (!isOn || startMin == endMin) return false
        return if (startMin < endMin) minuteOfDay in startMin until endMin else minuteOfDay >= startMin || minuteOfDay < endMin
    }

    fun isQuietNow(now: Calendar = Calendar.getInstance()): Boolean =
        isQuietAt(now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE))

    /** 밤을 넘기는 구간인가 (끝 시각 앞에 '다음 날'을 붙인다) */
    val isOvernight get() = startMin > endMin

    companion object {
        const val DEFAULT_START = 22 * 60
        const val DEFAULT_END = 8 * 60

        /** "22:00" */
        fun hhmm(minuteOfDay: Int): String = "%02d:%02d".format(minuteOfDay.coerceIn(0, 1439) / 60, minuteOfDay.coerceIn(0, 1439) % 60)
    }
}

/** 이번 확인에서 알릴지: 쉬는 시간이면 알리지도, 알린 목록을 바꾸지도 않는다 */
fun shouldNotifyNow(quiet: QuietHours, now: Calendar = Calendar.getInstance()) = !quiet.isQuietNow(now)
