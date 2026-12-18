package com.rensaar.solarlayout.site.application

import com.rensaar.solarlayout.site.domain.NotShown
import com.rensaar.solarlayout.site.domain.UploadedShape

/**
 * Reads a land file into the shapes it draws: an anti-corruption layer
 * between the file format and the site's model.
 */
fun interface LandFileReader {
    /** What the file in [bytes] holds. Fails with [UnreadableLandFile]. */
    fun read(bytes: ByteArray): LandFileContents
}

/** The types of land file that the product reads. */
enum class LandFileType { KML, KMZ }

/** What a land file holds, in the file's order. */
data class LandFileContents(
    val type: LandFileType,
    val coordinateSystem: String,
    val shapes: List<UploadedShape>,
    val notShown: List<NotShown>,
)

/** Why a file gave no draft. The API answers 422 with the problem's [code]. */
sealed class UnreadableLandFile(
    val code: String,
    message: String,
    cause: Throwable? = null,
) : RuntimeException(message, cause) {
    /** No upload of the caller's is at the key the import names. */
    class NotFound(
        key: String,
    ) : UnreadableLandFile("land-file-not-found", "No upload at $key")

    /** The file is not a KML or KMZ file, or it is damaged. */
    class NotKml(
        message: String,
        cause: Throwable? = null,
    ) : UnreadableLandFile("land-file-unreadable", message, cause)

    /** The file declares its own document type or entities, which can point outside it. */
    class HasEntities : UnreadableLandFile("land-file-has-entities", "The file has a document type declaration")

    /** The upload is over [limit], the largest land file accepted. */
    class TooLarge(
        val limit: LandFileLimit,
    ) : UnreadableLandFile("land-file-too-large", "Over the limit: ${limit.bytes} bytes")

    /**
     * A KMZ file within the size limit breaks [limit] once unpacked: too many
     * entries, too much data, or too much for its size. These limits keep 1
     * file from using up the server.
     */
    class TooLargeUnpacked(
        limit: String,
    ) : UnreadableLandFile("land-file-too-large-unpacked", "Over the limit: $limit")

    /** A position in the file is not a longitude and a latitude in degrees. */
    class WrongPositions(
        position: String,
    ) : UnreadableLandFile("land-file-wrong-positions", "Not a longitude and a latitude: $position")
}
