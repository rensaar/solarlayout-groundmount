package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.UnreadableLandFile
import java.io.InputStream
import javax.xml.stream.XMLInputFactory
import javax.xml.stream.XMLStreamConstants
import javax.xml.stream.XMLStreamException
import javax.xml.stream.XMLStreamReader

/**
 * The elements of an XML file, read 1 after the other. An element is named
 * without its prefix, because real files use prefixes that they never
 * declare. A document type declaration is refused, so that no entity can
 * point outside the file.
 */
internal class XmlElements(
    xml: InputStream,
) {
    private val reader: XMLStreamReader = factory.createXMLStreamReader(xml)

    /** Goes to the file's outermost element, and returns its name. */
    fun root(): String {
        while (next() != XMLStreamConstants.START_ELEMENT) {
            if (!reader.hasNext()) throw XMLStreamException("No element")
        }
        return name()
    }

    /** Calls [read] on each child of the current element, by its name. What [read] leaves unread is skipped. */
    fun children(read: (String) -> Unit) {
        var depth = 1
        while (depth > 0) {
            when (next()) {
                XMLStreamConstants.START_ELEMENT -> {
                    if (depth == 1) read(name())
                    if (reader.eventType == XMLStreamConstants.START_ELEMENT) depth++
                }

                XMLStreamConstants.END_ELEMENT -> {
                    depth--
                }
            }
        }
    }

    /** The text of the current element, trimmed, or null when it is empty. */
    fun text(): String? {
        val text = StringBuilder()
        while (next() != XMLStreamConstants.END_ELEMENT) {
            when {
                reader.isStartElement -> children {}
                reader.hasText() && !isComment() -> text.append(reader.text)
            }
        }
        return text.trim().toString().ifEmpty { null }
    }

    fun attribute(name: String): String? = reader.getAttributeValue(null, name)

    private fun isComment() = reader.eventType == XMLStreamConstants.COMMENT

    private fun name() = reader.localName.substringAfter(':')

    private fun next(): Int =
        reader.next().also { if (it == XMLStreamConstants.DTD) throw UnreadableLandFile.HasEntities() }

    private companion object {
        val factory: XMLInputFactory =
            XMLInputFactory.newDefaultFactory().apply {
                setProperty(XMLInputFactory.IS_NAMESPACE_AWARE, false)
                setProperty(XMLInputFactory.SUPPORT_DTD, false)
                setProperty(XMLInputFactory.IS_SUPPORTING_EXTERNAL_ENTITIES, false)
            }
    }
}
