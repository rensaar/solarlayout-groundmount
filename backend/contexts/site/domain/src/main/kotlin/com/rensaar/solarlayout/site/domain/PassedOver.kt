package com.rensaar.solarlayout.site.domain

/** Shapes that a change of mark passed over: how many, and why they cannot take the mark (A27). */
data class PassedOver(
    val cause: NotCandidateCause,
    val count: Int,
)

/** The selected shapes that marking as [mark] passes over, counted by cause (A27). */
fun SiteImport.passedOver(
    selection: Selection,
    mark: Mark,
): List<PassedOver> =
    selected(selection)
        .mapNotNull { it.cannotBe(mark) }
        .groupingBy { it }
        .eachCount()
        .toSortedMap()
        .map { (cause, count) -> PassedOver(cause, count) }
