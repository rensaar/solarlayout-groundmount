package com.rensaar.solarlayout.site.domain

import com.rensaar.solarlayout.sharedkernel.Length
import com.rensaar.solarlayout.sharedkernel.UserId
import java.time.Instant
import java.time.LocalDate

/** The uploaded file, kept as it arrived. */
data class OriginalFile(
    val name: String,
    val checksum: String,
    val sizeInBytes: Long,
    val type: String,
)

/**
 * Where a site revision came from. It is information only: no rule depends
 * on it. A revision edited without a file has no [file] of its own, and
 * names the revision it was [editedFrom].
 */
data class Source(
    val date: Instant,
    val addedBy: UserId,
    val file: OriginalFile? = null,
    val editedFrom: Int? = null,
    val coordinateSystem: String? = null,
    val accuracy: Length? = null,
    val surveyDate: LocalDate? = null,
)
