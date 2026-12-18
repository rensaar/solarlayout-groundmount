package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.application.LandFileLimit
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test

class LandFileLimitWordsTest {
    @Test
    fun `a limit is in whole megabytes, or to 1 decimal when it is not whole`() {
        LandFileLimit(25L * 1024 * 1024).inWords() shouldBe "25 MB"
        LandFileLimit(512L * 1024).inWords() shouldBe "0.5 MB"
    }
}
