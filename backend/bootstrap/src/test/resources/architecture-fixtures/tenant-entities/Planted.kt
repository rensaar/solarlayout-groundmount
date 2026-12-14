package com.rensaar.solarlayout.planted.adapter.persistence

import jakarta.persistence.Entity
import jakarta.persistence.Id
import java.util.UUID

@Entity
class PlantedEntity(
    @Id val id: UUID,
)
