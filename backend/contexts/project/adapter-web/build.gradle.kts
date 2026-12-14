// The project endpoints of contracts/project.yaml.
plugins {
    id("solarlayout.adapter-web")
}

openApiContract {
    name = "project"
    packageName = "com.rensaar.solarlayout.project.adapter.web.api"
}

dependencies {
    implementation(project(":project-application"))
    implementation(project(":web-support"))
    testImplementation(testFixtures(project(":project-application")))
}
