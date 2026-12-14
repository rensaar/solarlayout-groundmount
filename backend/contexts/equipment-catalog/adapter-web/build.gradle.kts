// The equipment catalog endpoints of contracts/equipment-catalog.yaml.
plugins {
    id("solarlayout.adapter-web")
}

openApiContract {
    name = "equipment-catalog"
    packageName = "com.rensaar.solarlayout.equipmentcatalog.adapter.web.api"
}

dependencies {
    implementation(project(":equipment-catalog-application"))
    implementation(project(":web-support"))
    testImplementation(testFixtures(project(":equipment-catalog-application")))
}
