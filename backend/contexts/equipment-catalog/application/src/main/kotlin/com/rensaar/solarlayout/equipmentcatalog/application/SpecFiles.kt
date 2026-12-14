package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.equipmentcatalog.domain.InverterSpec
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModuleSpec

/**
 * Reads equipment files into specs: an anti-corruption layer between
 * PVsyst's file formats and the catalog's model (ADR 032).
 */
interface SpecFileReader {
    /** The spec in a PVsyst module (PAN) file. Fails with [UnreadableSpecFile]. */
    fun pvModule(bytes: ByteArray): PvModuleSpec

    /** The spec in a PVsyst inverter (OND) file. Fails with [UnreadableSpecFile]. */
    fun inverter(bytes: ByteArray): InverterSpec
}

/** Why a file gave no spec. The API answers 422 with the problem's [code]. */
sealed class UnreadableSpecFile(
    val code: String,
    message: String,
    cause: Throwable? = null,
) : RuntimeException(message, cause) {
    /** No upload of the caller's is at the key the import names. */
    class NotFound(
        key: String,
    ) : UnreadableSpecFile("equipment-file-not-found", "No upload at $key")

    /** The file is not a PVsyst file of the kind the import expects. */
    class WrongKind(
        expected: String,
    ) : UnreadableSpecFile("equipment-file-wrong-kind", "Not a PVsyst $expected file")

    /** The file lacks values a spec needs, named by their PVsyst keys. */
    class Incomplete(
        val missing: List<String>,
    ) : UnreadableSpecFile("equipment-file-incomplete", "Missing $missing")

    /**
     * The file's values break a spec rule, named as the API names the spec's
     * fields, or a value is not a number, named by its PVsyst key.
     */
    class Invalid(
        val fields: List<String>,
        cause: Throwable? = null,
    ) : UnreadableSpecFile("equipment-file-invalid", "Invalid $fields", cause)
}
