package com.rensaar.solarlayout.system.domain

/** The build of the running platform: its version and the commit it was built from. */
data class BuildInfo(
    val version: Version,
    val commit: Commit,
)

/** A platform version in semantic versioning, such as `0.1.0` or `1.2.0-rc.1`. */
@JvmInline
value class Version(
    val text: String,
) {
    init {
        require(SEMANTIC_VERSION.matches(text)) { "Not a semantic version: '$text'" }
    }

    private companion object {
        val SEMANTIC_VERSION = Regex("""\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?""")
    }
}

/** A full git commit hash: 40 lowercase hexadecimal characters. */
@JvmInline
value class Commit(
    val hash: String,
) {
    init {
        require(FULL_HASH.matches(hash)) { "Not a full git commit hash: '$hash'" }
    }

    private companion object {
        val FULL_HASH = Regex("[0-9a-f]{40}")
    }
}
