package com.rensaar.solarlayout.sharedkernel

import java.util.UUID

/**
 * TypeID encoding, specification 0.3.0: a lowercase type prefix, an underscore
 * and the UUID in 26 characters of Crockford base32, for example
 * `prj_01jf8x5k2m3n4p5q6r7s8t9v0w`. An ID carries its type, and IDs built on
 * UUIDv7 sort by creation time as text (ADR 011, ADR 022).
 */
object TypeId {
    private const val ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz"
    private const val SUFFIX_LENGTH = 26
    private const val BITS_PER_CHAR = 5
    private const val LONG_BITS = 64
    private const val UUID_BITS = 128
    private const val LARGEST_FIRST_CHAR = '7'
    private const val SEPARATOR = '_'

    // At most 63 characters of [a-z_], starting and ending with a letter.
    private val PREFIX = Regex("[a-z]([a-z_]{0,61}[a-z])?")

    /** Encodes [uuid] with a non-empty [prefix]. */
    fun encode(
        prefix: String,
        uuid: UUID,
    ): String {
        requireValidPrefix(prefix)
        return prefix + SEPARATOR + encodeSuffix(uuid)
    }

    /** Decodes [text], which must carry exactly [prefix]. */
    fun decode(
        prefix: String,
        text: String,
    ): UUID {
        val (actual, uuid) = parse(text)
        if (actual != prefix) invalid(InvalidTypeIdException.Reason.WRONG_PREFIX)
        return uuid
    }

    /** Splits [text] into its prefix, empty if it has none, and its UUID. */
    fun parse(text: String): Pair<String, UUID> {
        val separator = text.lastIndexOf(SEPARATOR)
        val prefix = if (separator < 0) "" else text.substring(0, separator)
        if (separator >= 0 && !PREFIX.matches(prefix)) {
            invalid(InvalidTypeIdException.Reason.INVALID_PREFIX)
        }
        return prefix to decodeSuffix(text.substring(separator + 1))
    }

    /** Fails unless [prefix] is a non-empty, valid TypeID prefix. */
    fun requireValidPrefix(prefix: String) {
        require(PREFIX.matches(prefix)) { "Invalid TypeID prefix: '$prefix'" }
    }

    // The suffix is the UUID as a 130-bit number, the top 2 bits zero, in 26
    // groups of 5 bits from the most significant. Bit 0 is the lowest bit.
    private fun encodeSuffix(uuid: UUID): String =
        CharArray(SUFFIX_LENGTH) { position ->
            var group = 0
            for (offset in 0 until BITS_PER_CHAR) {
                val bit = lowestBitOf(position) + offset
                if (uuid.bit(bit)) group = group or (1 shl offset)
            }
            ALPHABET[group]
        }.concatToString()

    private fun decodeSuffix(suffix: String): UUID {
        if (suffix.length != SUFFIX_LENGTH) invalid(InvalidTypeIdException.Reason.INVALID_SUFFIX)
        if (suffix[0] > LARGEST_FIRST_CHAR) invalid(InvalidTypeIdException.Reason.OVERFLOW)
        var high = 0L
        var low = 0L
        suffix.forEachIndexed { position, char ->
            val group = ALPHABET.indexOf(char)
            if (group < 0) invalid(InvalidTypeIdException.Reason.INVALID_SUFFIX)
            for (offset in 0 until BITS_PER_CHAR) {
                val bit = lowestBitOf(position) + offset
                if (group and (1 shl offset) != 0 && bit < UUID_BITS) {
                    if (bit < LONG_BITS) low = low or (1L shl bit) else high = high or (1L shl (bit - LONG_BITS))
                }
            }
        }
        return UUID(high, low)
    }

    private fun invalid(reason: InvalidTypeIdException.Reason): Nothing = throw InvalidTypeIdException(reason)

    private fun lowestBitOf(position: Int) = BITS_PER_CHAR * (SUFFIX_LENGTH - 1 - position)

    private fun UUID.bit(bit: Int): Boolean =
        when {
            bit < LONG_BITS -> (leastSignificantBits ushr bit) and 1L == 1L
            bit < UUID_BITS -> (mostSignificantBits ushr (bit - LONG_BITS)) and 1L == 1L
            else -> false
        }
}

/** Text that is not a TypeID, or not one of the expected type. */
class InvalidTypeIdException(
    val reason: Reason,
) : IllegalArgumentException("Invalid TypeID: $reason") {
    enum class Reason { INVALID_PREFIX, WRONG_PREFIX, INVALID_SUFFIX, OVERFLOW }
}
