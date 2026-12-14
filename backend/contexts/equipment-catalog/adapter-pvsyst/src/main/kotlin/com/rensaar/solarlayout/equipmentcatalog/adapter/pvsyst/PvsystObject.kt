package com.rensaar.solarlayout.equipmentcatalog.adapter.pvsyst

import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.Charset
import java.nio.charset.CodingErrorAction

/**
 * 1 object of a PVsyst file: its type, its `Key=value` lines and the objects
 * nested in it, by the key that opens each. A PAN or OND file is 1 such
 * object (`PVObject_=pvModule`, `PVObject_=pvGInverter`), with nested ones
 * such as `PVObject_Commercial=pvCommercial` or `Converter=TConverter`, each
 * closed by an `End of …` line.
 */
class PvsystObject(
    val type: String,
) {
    private val values = mutableMapOf<String, String>()
    private val children = mutableMapOf<String, PvsystObject>()

    /** The value of [key], trimmed; null when the object has no such line. */
    fun value(key: String): String? = values[key]

    /** The object nested under [key], such as `PVObject_Commercial`. */
    fun child(key: String): PvsystObject? = children[key]

    companion object {
        private val WINDOWS_1252: Charset = Charset.forName("windows-1252")
        private const val BYTE_ORDER_MARK = '\uFEFF'

        // An object opens with a key whose value is a PVsyst type: pvModule,
        // pvCommercial, TConverter, TCubicProfile. A value such as "TUV" or
        // "Tri" is not a type. "Remarks, Count=3" opens a block of free text.
        private val OPENING_TYPE = Regex("^(pv[A-Z][A-Za-z0-9]*|T[A-Z][a-z][A-Za-z0-9]*)$")
        private const val REMARKS = "Remarks"
        private const val ROOT_KEY = "PVObject_"

        /**
         * Reads [bytes] as a PVsyst object, or null when they are not 1.
         * PVsyst writes UTF-8, with or without a byte-order mark, or
         * Windows-1252 in older files, and CRLF or LF line ends.
         */
        fun read(bytes: ByteArray): PvsystObject? {
            val reader = Reader()
            val lines = decode(bytes).trimStart(BYTE_ORDER_MARK).lineSequence().map { it.trim() }
            return if (lines.all(reader::accept)) reader.root else null
        }

        private fun decode(bytes: ByteArray): String =
            try {
                Charsets.UTF_8
                    .newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes))
                    .toString()
            } catch (_: CharacterCodingException) {
                String(bytes, WINDOWS_1252)
            }
    }

    /** Builds the object line by line, keeping the open objects on a stack. */
    private class Reader {
        var root: PvsystObject? = null
        private val open = ArrayDeque<PvsystObject>()

        /** False when [line] shows the text is not a PVsyst object. */
        fun accept(line: String): Boolean {
            val separator = line.indexOf('=')
            return when {
                line.startsWith("End of ") -> open.removeLastOrNull().let { true }
                separator < 0 -> true
                else -> entry(line.substring(0, separator).trim(), line.substring(separator + 1).trim())
            }
        }

        private fun entry(
            key: String,
            value: String,
        ): Boolean =
            if (root == null) {
                start(key, value)
            } else {
                add(key, value)
                true
            }

        private fun add(
            key: String,
            value: String,
        ) {
            // Lines after the root object closes belong to no object.
            val current = open.lastOrNull() ?: return
            if (OPENING_TYPE.matches(value) || key.startsWith(REMARKS)) {
                val child = PvsystObject(value)
                current.children.putIfAbsent(key.substringBefore(','), child)
                open.addLast(child)
            } else {
                current.values.putIfAbsent(key, value)
            }
        }

        /** Opens the root object; false when the first entry is not one. */
        private fun start(
            key: String,
            value: String,
        ): Boolean {
            if (key == ROOT_KEY) root = PvsystObject(value).also(open::addLast)
            return key == ROOT_KEY
        }
    }
}
