plugins {
    id("solarlayout.adapter-web")
}

openApiContract {
    name = "system"
    packageName = "com.rensaar.solarlayout.system.adapter.web.api"
}

dependencies {
    implementation(project(":system-application"))
    testImplementation(project(":web-support"))
}
