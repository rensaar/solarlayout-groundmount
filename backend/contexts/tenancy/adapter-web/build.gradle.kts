plugins {
    id("solarlayout.adapter-web")
}

openApiContract {
    name = "tenancy"
    packageName = "com.rensaar.solarlayout.tenancy.adapter.web.api"
}

dependencies {
    implementation(project(":tenancy-application"))
    implementation(project(":web-support"))
}
