// A context's web adapter: Spring MVC controllers that implement the Kotlin
// interfaces generated from the context's OpenAPI contract, contracts/<name>.yaml
// (contract first, ADR 018). The module's build file sets `openApiContract`.
import org.gradle.accessors.dm.LibrariesForLibs
import org.openapitools.generator.gradle.plugin.tasks.GenerateTask

plugins {
    id("solarlayout.adapter")
    id("org.openapi.generator")
}

val libs = the<LibrariesForLibs>()

val openApiContract =
    extensions.create<OpenApiContractExtension>("openApiContract").apply {
        directory.convention(layout.settingsDirectory.dir("../contracts"))
    }

val generatedSources = layout.buildDirectory.dir("generated/openapi")

val generateApi =
    tasks.register<GenerateTask>("generateApi") {
        description = "Generates the Spring interfaces and models of the context's OpenAPI contract."
        generatorName = "kotlin-spring"
        inputSpec = openApiContract.file
        // The other contract files that this one references, such as shared.yaml.
        inputs.dir(openApiContract.directory)
        outputDir = generatedSources
        packageName = openApiContract.packageName
        apiPackage = openApiContract.packageName
        modelPackage = openApiContract.packageName
        // Interfaces and models only: no application, build file or docs.
        globalProperties = mapOf("apis" to "", "models" to "", "supportingFiles" to "")
        configOptions =
            mapOf(
                "useSpringBoot4" to "true",
                "interfaceOnly" to "true",
                "skipDefaultInterface" to "true",
                "useTags" to "true",
                "useBeanValidation" to "true",
                "annotationLibrary" to "none",
                "documentationProvider" to "none",
                "exceptionHandler" to "false",
                "gradleBuildFile" to "false",
                "enumPropertyNaming" to "UPPERCASE",
            )
    }

kotlin.sourceSets.named("main") {
    kotlin.srcDir(generateApi.map { generatedSources.get().dir("src/main/kotlin") })
}

// The generated code follows the contract, not this repository's style rules.
ktlint {
    filter { exclude { it.file.path.contains("/build/generated/") } }
}

dependencies {
    implementation(libs.spring.boot.starter.webmvc)
    implementation(libs.spring.boot.starter.validation)
    testImplementation(project(":test-support"))
    testImplementation(libs.spring.boot.starter.test)
    testImplementation(libs.spring.boot.starter.webmvc.test)
}

tasks.withType<Test>().configureEach {
    systemProperty("contracts.dir", openApiContract.directory.get().asFile.path)
}

/** The OpenAPI contract a web adapter implements. */
abstract class OpenApiContractExtension {
    /** The folder of contract files. */
    abstract val directory: DirectoryProperty

    /** The contract's file name in that folder, without `.yaml`. */
    abstract val name: Property<String>

    /** The package of the generated interfaces and models. */
    abstract val packageName: Property<String>

    val file: Provider<RegularFile> get() = directory.zip(name) { dir, n -> dir.file("$n.yaml") }
}
