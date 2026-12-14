// The shared kernel: IDs, SI quantities and time, used by the domain of every
// context. Plain Kotlin: no Spring, JPA or Jackson (architecture, "Module and
// code structure"). A type enters it only when 3 or more contexts need it.
plugins {
    id("solarlayout.kotlin")
}

dependencies {
    testImplementation(libs.kotest.property)
}
