package com.claudeoffice.remote

import com.claudeoffice.remote.net.PairPlace
import com.claudeoffice.remote.net.pairPlaceOf
import org.junit.Assert.assertEquals
import org.junit.Test

/** 시안 5번 폰: 연결 실패 안내를 넣은 주소의 장소에 맞춰 고른다 */
class PairPlaceTest {
    @Test fun tailscaleAddresses() {
        assertEquals(PairPlace.TAILSCALE, pairPlaceOf("100.64.0.9"))
        assertEquals(PairPlace.TAILSCALE, pairPlaceOf(" 100.100.1.2:47900 "))
        assertEquals(PairPlace.TAILSCALE, pairPlaceOf("my-pc.tail1234.ts.net"))
    }

    @Test fun wifiAddresses() {
        assertEquals(PairPlace.WIFI, pairPlaceOf("192.168.0.12"))
        assertEquals(PairPlace.WIFI, pairPlaceOf("10.0.0.5:47900"))
        assertEquals(PairPlace.WIFI, pairPlaceOf("172.20.1.1"))
    }

    @Test fun unknownAddresses() {
        assertEquals(PairPlace.UNKNOWN, pairPlaceOf(""))
        assertEquals(PairPlace.UNKNOWN, pairPlaceOf("8.8.8.8"))
        assertEquals(PairPlace.UNKNOWN, pairPlaceOf("example.com"))
    }
}
