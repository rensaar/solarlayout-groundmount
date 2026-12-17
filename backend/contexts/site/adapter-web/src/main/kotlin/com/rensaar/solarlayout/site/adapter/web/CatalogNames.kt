package com.rensaar.solarlayout.site.adapter.web

import com.rensaar.solarlayout.site.domain.DefaultNames
import com.rensaar.solarlayout.site.domain.Mark
import org.springframework.context.support.ResourceBundleMessageSource
import org.springframework.stereotype.Component
import java.util.Locale

/** The default names of plots and obstacles, from the message catalog. */
@Component
class CatalogNames : DefaultNames {
    private val messages =
        ResourceBundleMessageSource().apply {
            setBasename("messages/site-names")
            setDefaultEncoding(Charsets.UTF_8.name())
            setFallbackToSystemLocale(false)
        }

    override fun nameOf(
        mark: Mark,
        number: Int,
    ): String = messages.getMessage("name.${mark.name.lowercase()}", arrayOf("$number"), Locale.ROOT)
}
