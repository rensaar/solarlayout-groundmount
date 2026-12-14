package com.rensaar.solarlayout.planted.adapter.persistence

import org.springframework.data.jpa.repository.Query

interface Planted {
    @Query("select * from project", nativeQuery = true)
    fun everything(): List<Any>
}
