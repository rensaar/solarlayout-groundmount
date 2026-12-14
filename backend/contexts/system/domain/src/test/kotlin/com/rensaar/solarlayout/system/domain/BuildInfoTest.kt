package com.rensaar.solarlayout.system.domain

import io.kotest.assertions.throwables.shouldThrow
import org.junit.jupiter.api.Test

class BuildInfoTest {
    @Test
    fun `a version must follow semantic versioning`() {
        Version("1.2.0-rc.1")
        shouldThrow<IllegalArgumentException> { Version("1.2") }
        shouldThrow<IllegalArgumentException> { Version("v1.2.0") }
    }

    @Test
    fun `a commit must be a full lowercase hash, not a short or symbolic one`() {
        Commit("732d89f0c1e5b6a4d3f2e1d0c9b8a7f6e5d4c3b2")
        shouldThrow<IllegalArgumentException> { Commit("732d89f") }
        shouldThrow<IllegalArgumentException> { Commit("732D89F0C1E5B6A4D3F2E1D0C9B8A7F6E5D4C3B2") }
        shouldThrow<IllegalArgumentException> { Commit("unknown") }
    }
}
