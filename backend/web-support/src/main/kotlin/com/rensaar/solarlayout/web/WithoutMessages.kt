package com.rensaar.solarlayout.web

/**
 * The [original] for the log: the type and the lines of code of it and of its
 * causes, without their messages. A message can hold what a customer sent,
 * such as a name from a land file.
 */
internal class WithoutMessages(
    original: Throwable,
) : RuntimeException(
        original.javaClass.name,
        original.cause?.takeIf { it !== original }?.let(::WithoutMessages),
        false,
        true,
    ) {
    init {
        stackTrace = original.stackTrace
    }

    override fun fillInStackTrace(): Throwable = this
}
