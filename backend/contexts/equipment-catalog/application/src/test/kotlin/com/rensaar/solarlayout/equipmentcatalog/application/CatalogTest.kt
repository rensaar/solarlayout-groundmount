package com.rensaar.solarlayout.equipmentcatalog.application

import com.rensaar.solarlayout.application.AccessDenied
import com.rensaar.solarlayout.application.NotFound
import com.rensaar.solarlayout.application.PageRequest
import com.rensaar.solarlayout.application.StaleVersion
import com.rensaar.solarlayout.application.fakes.FakePorts
import com.rensaar.solarlayout.application.fakes.FakeStorage
import com.rensaar.solarlayout.application.fakes.actor
import com.rensaar.solarlayout.application.fakes.tickingClock
import com.rensaar.solarlayout.equipmentcatalog.domain.ItemArchived
import com.rensaar.solarlayout.equipmentcatalog.domain.Owner
import com.rensaar.solarlayout.equipmentcatalog.domain.PvModule
import com.rensaar.solarlayout.sharedkernel.InvalidInput
import com.rensaar.solarlayout.sharedkernel.Permission
import com.rensaar.solarlayout.sharedkernel.Violation
import com.rensaar.solarlayout.sharedkernel.ViolationCode
import io.kotest.assertions.throwables.shouldThrow
import io.kotest.matchers.collections.shouldBeEmpty
import io.kotest.matchers.collections.shouldContainExactly
import io.kotest.matchers.shouldBe
import io.kotest.matchers.string.shouldStartWith
import org.junit.jupiter.api.Test
import java.security.MessageDigest

class CatalogTest {
    private val modules = FakePvModules()
    private val storage = FakeStorage()
    private val ports = FakePorts(clock = tickingClock())
    private val events = ports.events.recorded
    private val files = EquipmentFiles(storage, FakeSpecReader())
    private val kind = EquipmentKind.PV_MODULE

    private val member =
        actor(permissions = setOf(Permission.EQUIPMENT_READ, Permission.EQUIPMENT_MANAGE))
    private val reader = actor(permissions = setOf(Permission.EQUIPMENT_READ), tenantId = member.tenantId)
    private val staff = actor(permissions = setOf(Permission.EQUIPMENT_READ), staff = true)

    private val upload = StartUpload(Catalog.TENANT, storage, ports.common)
    private val globalUpload = StartUpload(Catalog.GLOBAL, storage, ports.common)
    private val import = ImportItem(kind, Catalog.TENANT, modules, files, ports.common)
    private val globalImport = ImportItem(kind, Catalog.GLOBAL, modules, files, ports.common)
    private val revise = ReviseItem(kind, Catalog.TENANT, modules, files, ports.common)
    private val globalRevise = ReviseItem(kind, Catalog.GLOBAL, modules, files, ports.common)
    private val archive = ArchiveItem(kind, Catalog.TENANT, modules, ports.common)
    private val globalArchive = ArchiveItem(kind, Catalog.GLOBAL, modules, ports.common)
    private val copy = CopyItem(kind, modules, ports.common)
    private val get = GetItem(kind, modules, ports.common)
    private val list = ListItems(modules, ports.common)
    private val getRevision = GetRevision(kind, modules, ports.common)

    init {
        modules.tenant = member.tenantId
    }

    /** Uploads [text] as [catalog]'s file for [who], as the browser's PUT does, and names it for an import. */
    private fun uploaded(
        text: String,
        who: com.rensaar.solarlayout.application.Actor = member,
        catalog: StartUpload = upload,
    ): FileImport {
        val bytes = text.encodeToByteArray()
        val target = catalog(who, StartUpload.Command("module.PAN", bytes.size.toLong()))
        storage.put(target.key.value, bytes)
        return FileImport.of(target.key.value, "module.PAN")
    }

    private fun imported(model: String = "585"): PvModule = import(member, uploaded("pv-module $model"))

    private fun globalFile(text: String) = uploaded(text, staff, globalUpload)

    private fun globalModule(model: String = "585"): PvModule = globalImport(staff, globalFile("pv-module $model"))

    @Test
    fun `an upload is a URL for the tenant's own part of storage, for a file of at most 256 KiB`() {
        val target = upload(member, StartUpload.Command("Heliene 585.PAN", 21_844))

        target.key.value shouldStartWith "tenants/${member.tenantId}/equipment/"
        globalUpload(staff, StartUpload.Command("a.PAN", 10)).key.value shouldStartWith "global/equipment/"
        shouldThrow<InvalidInput> { upload(member, StartUpload.Command(" ", MAX_FILE_BYTES + 1)) }
            .violations shouldContainExactly
            listOf(
                Violation("fileName", ViolationCode.BLANK),
                Violation("sizeBytes", ViolationCode.TOO_LARGE, MAX_FILE_BYTES),
            )
    }

    @Test
    fun `an import makes revision 1 from the file, records the file's digest and is audited`() {
        val file = uploaded("pv-module 585")

        val module = import(member, file)

        module.owner shouldBe Owner.Tenant(member.tenantId)
        module.version shouldBe 0
        module.latest.number shouldBe 1
        module.latest.spec.name.model shouldBe "585"
        module.latest.source.apply {
            key shouldBe file.key
            sizeBytes shouldBe 13
            sha256 shouldBe sha256("pv-module 585")
        }
        events.map { it.action } shouldContainExactly listOf("pv-module.imported")
        events.single().tenantId shouldBe member.tenantId
    }

    @Test
    fun `an import reads only the importing tenant's own uploads`() {
        val other = actor(permissions = member.permissions)
        val theirs = uploaded("pv-module 585", other)

        shouldThrow<UnreadableSpecFile.NotFound> { import(member, theirs) }
        shouldThrow<UnreadableSpecFile.NotFound> {
            import(member, FileImport.of("tenants/${member.tenantId}/equipment/x/never-sent.PAN", "a.PAN"))
        }
        shouldThrow<UnreadableSpecFile.NotFound> { globalImport(staff, uploaded("pv-module 585")) }
        modules.rows.values.shouldBeEmpty()
    }

    @Test
    fun `a file of the other kind is refused and nothing is added`() {
        shouldThrow<UnreadableSpecFile.WrongKind> { import(member, uploaded("inverter")) }

        modules.rows.values.shouldBeEmpty()
        events.shouldBeEmpty()
    }

    @Test
    fun `a revision adds the next number and leaves earlier revisions as they were`() {
        val module = imported("585")

        val revised = revise(member, ReviseItem.Command(module.id, 0, uploaded("pv-module 590")))

        revised.version shouldBe 1
        revised.revisions.map { it.number to it.spec.name.model } shouldContainExactly listOf(1 to "585", 2 to "590")
        getRevision(reader, GetRevision.Command(module.id, 1)) shouldBe module.latest
    }

    @Test
    fun `a change made from an old version is refused`() {
        val module = imported()
        revise(member, ReviseItem.Command(module.id, 0, uploaded("pv-module 590")))

        shouldThrow<StaleVersion> { revise(member, ReviseItem.Command(module.id, 0, uploaded("pv-module 595"))) }
        shouldThrow<StaleVersion> { archive(member, ArchiveItem.Command(module.id, 0)) }
    }

    @Test
    fun `an archived item leaves the list and takes no revision, but its pinned revision stays readable`() {
        val module = imported()

        val archived = archive(member, ArchiveItem.Command(module.id, 0))
        archive(member, ArchiveItem.Command(module.id, 1)) shouldBe archived

        list(reader, ListItems.Command(Catalog.TENANT, PageRequest(null, 50))).items.shouldBeEmpty()
        get(reader, module.id).archived shouldBe true
        getRevision(reader, GetRevision.Command(module.id, 1)).spec shouldBe module.latest.spec
        shouldThrow<ItemArchived> { revise(member, ReviseItem.Command(module.id, 1, uploaded("pv-module 590"))) }
        events.map { it.action } shouldContainExactly listOf("pv-module.imported", "pv-module.archived")
    }

    @Test
    fun `a copy of a global item starts from its latest revision and keeps no link to later revisions`() {
        val global = globalModule("585")
        val latest = globalRevise(staff, ReviseItem.Command(global.id, 0, globalFile("pv-module 590"))).latest

        val copied = copy(member, global.id)
        globalRevise(staff, ReviseItem.Command(global.id, 1, globalFile("pv-module 595")))

        copied.owner shouldBe Owner.Tenant(member.tenantId)
        copied.copiedFrom shouldBe global.id
        copied.revisions.map { it.spec to it.source } shouldContainExactly listOf(latest.spec to latest.source)
        get(reader, copied.id).revisions.size shouldBe 1
        events.single { it.action == "pv-module.copied" }.tenantId shouldBe member.tenantId
    }

    @Test
    fun `only a global item in use can be copied`() {
        val own = imported()
        val global = globalModule()
        globalArchive(staff, ArchiveItem.Command(global.id, 0))

        shouldThrow<NotFound> { copy(member, own.id) }
        shouldThrow<ItemArchived> { copy(member, global.id) }
    }

    @Test
    fun `members read the global catalog but only staff change it`() {
        val global = globalModule()

        list(reader, ListItems.Command(Catalog.GLOBAL, PageRequest(null, 50))).items.map { it.id } shouldContainExactly
            listOf(global.id)
        list(reader, ListItems.Command(Catalog.TENANT, PageRequest(null, 50))).items.shouldBeEmpty()
        shouldThrow<AccessDenied> { revise(member, ReviseItem.Command(global.id, 0, uploaded("pv-module 590"))) }
        shouldThrow<AccessDenied> { archive(member, ArchiveItem.Command(global.id, 0)) }
        shouldThrow<AccessDenied> { globalImport(member, uploaded("pv-module 585")) }
        events.single().tenantId shouldBe null
    }

    @Test
    fun `a tenant's items are not found from another tenant, and staff cannot change them`() {
        val module = imported()

        modules.tenant = actor().tenantId
        shouldThrow<NotFound> { get(reader, module.id) }
        modules.tenant = member.tenantId
        shouldThrow<NotFound> { globalArchive(staff, ArchiveItem.Command(module.id, 0)) }
    }

    @Test
    fun `a reader without equipment manage changes nothing`() {
        val module = imported()
        events.clear()

        shouldThrow<AccessDenied> { upload(reader, StartUpload.Command("a.PAN", 10)) }
        shouldThrow<AccessDenied> { import(reader, uploaded("pv-module 590")) }
        shouldThrow<AccessDenied> { archive(reader, ArchiveItem.Command(module.id, 0)) }
        shouldThrow<AccessDenied> { get(actor(tenantId = member.tenantId), module.id) }
        events.shouldBeEmpty()
    }

    private fun sha256(text: String) =
        MessageDigest.getInstance("SHA-256").digest(text.encodeToByteArray()).joinToString("") { "%02x".format(it) }
}
