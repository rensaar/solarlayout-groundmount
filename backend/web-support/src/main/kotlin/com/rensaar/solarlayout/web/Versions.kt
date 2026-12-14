package com.rensaar.solarlayout.web

import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import java.nio.ByteBuffer
import java.util.Base64
import java.util.UUID

/** An aggregate's version as a strong ETag, and back (ADR 031). */
object ETags {
    /** The ETag of [version], such as `"3"`. */
    fun of(version: Long): String = "\"$version\""

    /**
     * The version an If-Match header names. The contract's pattern has
     * checked its form; a number too large to be a version names none that
     * is current.
     */
    fun versionIn(ifMatch: String): Long =
        ifMatch.removeSurrounding("\"").toLongOrNull() ?: throw StaleVersion("If-Match $ifMatch")
}

/** A page's cursor: the ID of the last row of the page before, opaque to clients (ADR 031). */
object Cursors {
    private val encoder = Base64.getUrlEncoder().withoutPadding()
    private val decoder = Base64.getUrlDecoder()

    fun of(id: UUID): String =
        encoder.encodeToString(
            ByteBuffer
                .allocate(UUID_BYTES)
                .putLong(id.mostSignificantBits)
                .putLong(id.leastSignificantBits)
                .array(),
        )

    /** The ID in [cursor]. Fails as invalid input on the field `cursor` for a cursor the API did not issue. */
    fun idIn(cursor: String): UUID {
        val bytes = runCatching { decoder.decode(cursor) }.getOrNull()
        if (bytes == null || bytes.size != UUID_BYTES) {
            throw InvalidInput(listOf(Violation("cursor", ViolationCode.INVALID)))
        }
        val buffer = ByteBuffer.wrap(bytes)
        return UUID(buffer.long, buffer.long)
    }

    private const val UUID_BYTES = 16
}
