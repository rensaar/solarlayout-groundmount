package com.rensaar.solarlayout.site.adapter.kml

/**
 * The area that a file states in an item's extra data, in a field named
 * "area", or named for its unit as "area_ha" is. It is shown as written, and
 * never used.
 */
internal class StatedArea(
    private val xml: XmlElements,
) {
    private var area: String? = null

    /** Reads the current ExtendedData element. Null when it states no area. */
    fun read(): String? {
        readFields()
        return area
    }

    private fun readFields() {
        xml.children { element ->
            val unit =
                xml
                    .attribute("name")
                    ?.let(FIELD::matchEntire)
                    ?.groupValues
                    ?.get(1)
            when {
                element == "SchemaData" -> readFields()
                element == "SimpleData" && unit != null -> found(xml.text(), unit)
                element == "Data" && unit != null -> xml.children { if (it == "value") found(xml.text(), unit) }
            }
        }
    }

    private fun found(
        value: String?,
        unit: String,
    ) {
        if (area == null && value != null) area = "$value $unit".trim()
    }

    private companion object {
        val FIELD = Regex("area(?:[_ ](\\w+))?", RegexOption.IGNORE_CASE)
    }
}
