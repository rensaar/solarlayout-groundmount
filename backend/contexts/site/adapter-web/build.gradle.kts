// The site endpoints of contracts/site.yaml.
plugins {
    id("solarlayout.adapter-web")
}

openApiContract {
    name = "site"
    packageName = "com.rensaar.solarlayout.site.adapter.web.api"
}

dependencies {
    implementation(project(":site-application"))
    implementation(project(":web-support"))
    testImplementation(testFixtures(project(":site-application")))
}
