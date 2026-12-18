package com.rensaar.solarlayout.site.adapter.kml

import com.rensaar.solarlayout.site.application.LandFileContents
import com.rensaar.solarlayout.site.application.LandFileLimit
import com.rensaar.solarlayout.site.application.LandFileType
import com.rensaar.solarlayout.site.application.UnreadableLandFile
import com.rensaar.solarlayout.site.domain.AreaShape
import com.rensaar.solarlayout.site.domain.LineShape
import com.rensaar.solarlayout.site.domain.NotShown
import com.rensaar.solarlayout.site.domain.NotShownKind
import com.rensaar.solarlayout.site.domain.PointShape
import com.rensaar.solarlayout.site.domain.Position
import io.kotest.assertions.assertSoftly
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldContain
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.MethodSource
import org.junit.jupiter.params.provider.ValueSource
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.zip.Deflater
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.random.Random

/**
 * The sample files in fixtures/public/kml, 1 for each way land files vary,
 * read against the counts in fixtures/public/expected.json
 * (fixtures/README.md), and crafted files that the reader must refuse.
 */
class KmlLandFileReaderTest {
    private val reader = KmlLandFileReader(LandFileLimit(25L * 1024 * 1024))

    @ParameterizedTest(name = "{0}")
    @MethodSource("samples")
    fun `a sample file gives each of its shapes, with its folders and what is not shown`(sample: Sample) {
        val contents = reader.read(sample.bytes)
        val expected = sample.expected
        val areas = contents.shapes.map { it.shape }.filterIsInstance<AreaShape>()

        assertSoftly {
            contents.type shouldBe if (sample.file.endsWith(".kmz")) LandFileType.KMZ else LandFileType.KML
            contents.shapes.count { it.shape is PointShape } shouldBe expected["points"].intValue()
            contents.shapes.count { it.shape is LineShape } shouldBe expected["lines"].intValue()
            areas.size shouldBe expected["areas"].intValue()
            areas.sumOf { it.holes.size } shouldBe expected["holes"].intValue()
            contents.shapes
                .map { it.folder }
                .filter { it.isNotEmpty() }
                .toSet()
                .size shouldBe expected["folders"].intValue()
            contents.notShown.size shouldBe (expected["notShown"]?.values()?.sumOf { it.intValue() } ?: 0)
        }
    }

    @Test
    fun `positions keep every digit, and heights are dropped`() {
        val road = read("synthetic-drawn-lines.kml").shapes.single { it.name == "Road" }

        road.shape shouldBe
            LineShape(listOf(Position(75.00099099, 25.00002034), Position(75.00099101, 25.00363278)))
    }

    @Test
    fun `a shape has the folders it lies in, from the outermost, and a document inside a folder counts as 1`() {
        val parcel = read("Salgar.kmz").shapes.first { it.shape is AreaShape }

        parcel.folder.first() shouldBe "Temporary Places"
        parcel.folder shouldContain "Maharashtra_Solapur_Akkalkot_Sadalapur_Village_Boundary"
    }

    @Test
    fun `an area written in the extra data is kept as the file states it`() {
        val inHectares = kml("""$DATA<Data name="area_ha"><value>4482.1</value></Data></ExtendedData>$AREA""")
        val withoutUnit =
            kml("""$DATA<SchemaData><SimpleData name="AREA">2.5</SimpleData></SchemaData></ExtendedData>$AREA""")

        reader.read(inHectares).shapes.map { it.areaInFile } shouldContainExactly listOf("4482.1 ha")
        reader.read(withoutUnit).shapes.map { it.areaInFile } shouldContainExactly listOf("2.5")
    }

    @Test
    fun `an overlay, a model and a link are listed by name, and nothing is fetched`() {
        read("synthetic-not-shown.kmz").notShown shouldContainExactly
            listOf(
                NotShown(NotShownKind.IMAGE_OVERLAY, "Scanned map"),
                NotShown(NotShownKind.MODEL, "Building model"),
                NotShown(NotShownKind.LINK, "Linked file"),
            )
    }

    @Test
    fun `a recorded GPS track is listed, and 1 in several pieces is listed once`() {
        val track = "<gx:Track><when>2026-11-30T04:00:00Z</when><gx:coord>75 25 400</gx:coord></gx:Track>"

        val single = reader.read(kml("<name>Walk</name>$track"))
        val pieces = reader.read(kml("<name>Walk</name><gx:MultiTrack>$track$track</gx:MultiTrack>"))

        single.notShown shouldContainExactly listOf(NotShown(NotShownKind.TRACK, "Walk"))
        pieces.notShown shouldContainExactly listOf(NotShown(NotShownKind.TRACK, "Walk"))
    }

    @Test
    fun `a boundary that does not close stays open, for the review to show its gap`() {
        val open = reader.read(kml("<Polygon>${outer("75,25 75.1,25 75.1,25.1")}</Polygon>")).shapes.single()

        open.shape shouldBe AreaShape(listOf(Position(75.0, 25.0), Position(75.1, 25.0), Position(75.1, 25.1)))
    }

    @Test
    fun `a file with a document type declaration is refused`() {
        shouldThrow<UnreadableLandFile.HasEntities> { read("synthetic-external-entity.kml") }
    }

    @ParameterizedTest
    @ValueSource(strings = ["", "not XML", "<html></html>", "<kml><Document><Placemark></kml>"])
    fun `a file that is not KML is refused`(text: String) {
        shouldThrow<UnreadableLandFile.NotKml> { reader.read(text.toByteArray()) }
    }

    @Test
    fun `a KMZ file without a KML file, or cut short, is refused`() {
        shouldThrow<UnreadableLandFile.NotKml> { reader.read(kmz("readme.txt" to "text".toByteArray())) }
        shouldThrow<UnreadableLandFile.NotKml> {
            sampleBytes("Salgar.kmz").let { reader.read(it.copyOf(it.size / 2)) }
        }
    }

    @ParameterizedTest
    @ValueSource(strings = ["523000,2765000", "75", "75,north", "NaN,25"])
    fun `a position that is not in degrees is refused`(position: String) {
        shouldThrow<UnreadableLandFile.WrongPositions> {
            reader.read(kml("<Point><coordinates>$position</coordinates></Point>"))
        }
    }

    @Test
    fun `a KMZ file of more than 1,000 entries is refused`() {
        val entries = (1..1_000).map { "files/$it.txt" to ByteArray(0) } + ("doc.kml" to kml(POINT))

        shouldThrow<UnreadableLandFile.TooLargeUnpacked> { reader.read(kmz(*entries.toTypedArray())) }
        reader.read(kmz(*entries.drop(1).toTypedArray())).shapes.size shouldBe 1
    }

    @Test
    fun `a KMZ file that unpacks to more than 100 times its size is refused`() {
        val padded = kml(POINT + " ".repeat(1_000_000))

        shouldThrow<UnreadableLandFile.TooLargeUnpacked> { reader.read(kmz("doc.kml" to padded)) }
    }

    @Test
    fun `a KMZ file that unpacks to more than 200 MB is refused, also when it holds no bomb`() {
        // Random bytes at the start of each entry keep the ratio under 100.
        val block = Random(1).nextBytes(20_000) + ByteArray(980_000)
        val large = (1..211).map { "files/$it.bin" to block }

        shouldThrow<UnreadableLandFile.TooLargeUnpacked> {
            reader.read(kmz(*large.toTypedArray(), "doc.kml" to kml(POINT)))
        }.message shouldBe "Over the limit: 200 MB unpacked"
    }

    @Test
    fun `an upload over the land file limit is refused before it is read, with the limit`() {
        val small = KmlLandFileReader(LandFileLimit(1_000))

        shouldThrow<UnreadableLandFile.TooLarge> { small.read(ByteArray(1_001)) }.limit shouldBe LandFileLimit(1_000)
        small.read(kml(POINT)).shapes.size shouldBe 1
    }

    private fun read(file: String): LandFileContents = reader.read(sampleBytes(file))

    private fun outer(coordinates: String) =
        "<outerBoundaryIs><LinearRing><coordinates>$coordinates</coordinates></LinearRing></outerBoundaryIs>"

    private fun kml(inPlacemark: String) =
        """<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark>$inPlacemark</Placemark></kml>""".toByteArray()

    private fun kmz(vararg entries: Pair<String, ByteArray>): ByteArray {
        val bytes = ByteArrayOutputStream()
        ZipOutputStream(bytes).use { zip ->
            zip.setLevel(Deflater.BEST_COMPRESSION)
            entries.forEach { (name, content) ->
                zip.putNextEntry(ZipEntry(name))
                zip.write(content)
                zip.closeEntry()
            }
        }
        return bytes.toByteArray()
    }

    class Sample(
        val file: String,
        val expected: JsonNode,
    ) {
        val bytes get() = sampleBytes(file)

        override fun toString() = file
    }

    private companion object {
        const val POINT = "<Point><coordinates>75,25</coordinates></Point>"
        const val DATA = "<ExtendedData>"
        const val AREA =
            "<Polygon><outerBoundaryIs><LinearRing><coordinates>75,25 75.1,25 75.1,25.1 75,25" +
                "</coordinates></LinearRing></outerBoundaryIs></Polygon>"

        private val folder = File(System.getProperty("fixtures.dir"))

        fun sampleBytes(file: String) = folder.resolve("kml/$file").readBytes()

        @JvmStatic
        fun samples() =
            JsonMapper
                .shared()
                .readTree(folder.resolve("expected.json"))["kml"]
                .filter { it["refused"] == null }
                .map { Sample(it["file"].stringValue(), it) }
    }
}
