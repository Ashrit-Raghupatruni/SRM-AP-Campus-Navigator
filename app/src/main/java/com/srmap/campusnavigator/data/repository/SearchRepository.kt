package com.srmap.campusnavigator.data.repository

import com.srmap.campusnavigator.data.datasource.VerifiedAmenitiesDataSource
import com.srmap.campusnavigator.data.datasource.VerifiedFacultyDataSource
import com.srmap.campusnavigator.data.local.dao.CampusDao
import com.srmap.campusnavigator.data.local.entities.RecentSearchEntity
import com.srmap.campusnavigator.domain.models.AmenityCategory
import com.srmap.campusnavigator.domain.models.CampusAmenity
import com.srmap.campusnavigator.domain.models.GeoPoint
import com.srmap.campusnavigator.domain.models.UnifiedSearchResult
import com.srmap.campusnavigator.presentation.components.SearchCategoryFilter

interface SearchRepository {
    suspend fun searchCampus(query: String, filter: SearchCategoryFilter): List<UnifiedSearchResult>
    suspend fun getAllAmenities(): List<CampusAmenity>
    suspend fun getRecentSearches(): List<String>
    suspend fun addRecentSearch(query: String)
    suspend fun clearRecentSearches()
}

class SearchRepositoryImpl(
    private val campusRepository: CampusRepository,
    private val dao: CampusDao
) : SearchRepository {

    // Cached pre-built index components for instant zero-lag queries
    @Volatile
    private var isIndexWarm = false
    private val cachedBuildings = mutableListOf<UnifiedSearchResult.CampusBuildingResult>()
    private val cachedFaculty = mutableListOf<UnifiedSearchResult.FacultyResult>()
    private val cachedLabs = mutableListOf<UnifiedSearchResult.LabResult>()
    private val cachedEquipment = mutableListOf<UnifiedSearchResult.EquipmentResult>()
    private val cachedAmenities = mutableListOf<UnifiedSearchResult.AmenityResult>()

    private suspend fun ensureIndexWarmed() {
        if (isIndexWarm) return
        synchronized(this) {
            if (isIndexWarm) return
        }

        var buildingsList: List<com.srmap.campusnavigator.domain.models.CampusBuilding> = emptyList()
        campusRepository.getBuildings().collect { buildingsList = it }

        val bldgResults = buildingsList.map {
            UnifiedSearchResult.CampusBuildingResult(it)
        }

        // Query destinations table from DAO (Faculty, Labs, Equipment)
        val allDestinations = dao.getAllDestinations()
        val defaultPoint = GeoPoint(16.46250, 80.50560) // SRM AP Campus Default

        val facultyResults = mutableListOf<UnifiedSearchResult.FacultyResult>()
        val labResults = mutableListOf<UnifiedSearchResult.LabResult>()
        val equipmentResults = mutableListOf<UnifiedSearchResult.EquipmentResult>()

        if (allDestinations.isNotEmpty()) {
            allDestinations.forEach { d ->
                val p = if (d.latitude != null && d.longitude != null) GeoPoint(d.latitude, d.longitude) else defaultPoint
                when (d.type) {
                    "FACULTY" -> {
                        facultyResults.add(
                            UnifiedSearchResult.FacultyResult(
                                facultyName = d.name,
                                designation = d.designation ?: "Faculty",
                                department = d.department ?: "SRM University-AP",
                                blockId = d.buildingId ?: "SR",
                                floor = d.floor ?: 1,
                                roomNo = d.cabinOrRoom ?: "",
                                point = p,
                                email = d.email,
                                education = d.education,
                                profileUrl = d.profileUrl,
                                status = d.status,
                                destinationId = d.id
                            )
                        )
                    }
                    "LAB" -> {
                        labResults.add(
                            UnifiedSearchResult.LabResult(
                                labName = d.name,
                                department = d.department,
                                blockId = d.buildingId ?: "CV",
                                floor = d.floor ?: 1,
                                roomNo = d.cabinOrRoom ?: "",
                                point = p,
                                status = d.status,
                                destinationId = d.id
                            )
                        )
                    }
                    "EQUIPMENT" -> {
                        equipmentResults.add(
                            UnifiedSearchResult.EquipmentResult(
                                equipmentName = d.name,
                                roomNo = d.cabinOrRoom ?: "",
                                blockId = d.buildingId ?: "CV",
                                floor = d.floor ?: 1,
                                labInCharge = d.department,
                                point = p,
                                status = d.status,
                                parentLabName = d.department,
                                destinationId = d.id
                            )
                        )
                    }
                }
            }
        } else {
            // Fallback to verified faculty static list
            VerifiedFacultyDataSource.verifiedFaculty.forEach { fac ->
                facultyResults.add(fac)
            }
        }

        val amenityResults = VerifiedAmenitiesDataSource.verifiedAmenities.map { a ->
            UnifiedSearchResult.AmenityResult(
                amenityId = a.id,
                name = a.name,
                category = a.category,
                blockId = a.blockId,
                floor = a.floor,
                locationDescription = a.locationDescription,
                point = GeoPoint(a.latitude, a.longitude),
                isVerified = a.isVerified,
                openingHours = a.openingHours
            )
        }

        synchronized(this) {
            cachedBuildings.clear()
            cachedBuildings.addAll(bldgResults)

            cachedFaculty.clear()
            cachedFaculty.addAll(facultyResults)

            cachedLabs.clear()
            cachedLabs.addAll(labResults)

            cachedEquipment.clear()
            cachedEquipment.addAll(equipmentResults)

            cachedAmenities.clear()
            cachedAmenities.addAll(amenityResults)

            isIndexWarm = true
        }
    }

    override suspend fun getAllAmenities(): List<CampusAmenity> {
        return VerifiedAmenitiesDataSource.verifiedAmenities
    }

    override suspend fun searchCampus(query: String, filter: SearchCategoryFilter): List<UnifiedSearchResult> {
        ensureIndexWarmed()

        val q = query.trim()
        val normQ = q.replace("-", "").replace(" ", "").uppercase()

        // 1. Filter candidates by category filter (STRICTLY NO CLASSROOMS)
        val candidates: List<UnifiedSearchResult> = when (filter) {
            SearchCategoryFilter.ALL -> cachedBuildings + cachedAmenities + cachedFaculty + cachedLabs + cachedEquipment
            SearchCategoryFilter.BUILDINGS -> cachedBuildings
            SearchCategoryFilter.FACULTY -> cachedFaculty
            SearchCategoryFilter.LABS -> cachedLabs
            SearchCategoryFilter.EQUIPMENT -> cachedEquipment
            SearchCategoryFilter.AMENITIES -> cachedAmenities
            SearchCategoryFilter.WATER -> cachedAmenities.filter { it.category == AmenityCategory.WATER_COOLER }
            SearchCategoryFilter.FOOD -> cachedAmenities.filter { it.category == AmenityCategory.FOOD_CAFE }
            SearchCategoryFilter.ATM -> cachedAmenities.filter { it.category == AmenityCategory.ATM }
            SearchCategoryFilter.PRINTING -> cachedAmenities.filter { it.category == AmenityCategory.PRINTING || it.category == AmenityCategory.STATIONERY }
            SearchCategoryFilter.HEALTH -> cachedAmenities.filter { it.category == AmenityCategory.HEALTHCARE }
        }

        if (q.isBlank()) return candidates

        // 2. High-Performance Multi-Stage Match & Rank Pipeline:
        //    Tier 1: Exact matches (Score: 100)
        //    Tier 2: Prefix matches (Score: 80)
        //    Tier 3: Word-boundary substring matches (Score: 60)
        //    Tier 4: Substring / Normalized token matches (Score: 40)
        return candidates.mapNotNull { res ->
            val score = computeMatchScore(res, q, normQ)
            if (score > 0) Pair(res, score) else null
        }
            .sortedByDescending { it.second }
            .map { it.first }
            .distinctBy { it.title + it.subtitle }
    }

    private fun computeMatchScore(res: UnifiedSearchResult, q: String, normQ: String): Int {
        return when (res) {
            is UnifiedSearchResult.LabResult -> {
                when {
                    res.labName.equals(q, ignoreCase = true) -> 100
                    res.labName.startsWith(q, ignoreCase = true) -> 90
                    res.labName.contains(q, ignoreCase = true) -> 75
                    res.department != null && res.department.contains(q, ignoreCase = true) -> 55
                    res.roomNo.contains(q, ignoreCase = true) -> 45
                    else -> 0
                }
            }
            is UnifiedSearchResult.EquipmentResult -> {
                when {
                    res.equipmentName.equals(q, ignoreCase = true) -> 100
                    res.equipmentName.startsWith(q, ignoreCase = true) -> 85
                    res.equipmentName.contains(q, ignoreCase = true) -> 65
                    res.parentLabName != null && res.parentLabName.contains(q, ignoreCase = true) -> 50
                    res.roomNo.contains(q, ignoreCase = true) -> 40
                    else -> 0
                }
            }
            is UnifiedSearchResult.FacultyResult -> {
                when {
                    res.facultyName.equals(q, ignoreCase = true) -> 100
                    res.facultyName.startsWith(q, ignoreCase = true) -> 90
                    res.facultyName.contains(q, ignoreCase = true) -> 70
                    res.department != null && res.department.contains(q, ignoreCase = true) -> 50
                    res.roomNo.contains(q, ignoreCase = true) -> 40
                    else -> 0
                }
            }
            is UnifiedSearchResult.CampusBuildingResult -> {
                when {
                    res.building.name.equals(q, ignoreCase = true) -> 100
                    res.building.name.startsWith(q, ignoreCase = true) -> 85
                    res.building.name.contains(q, ignoreCase = true) -> 65
                    else -> 0
                }
            }
            is UnifiedSearchResult.AmenityResult -> {
                when {
                    res.name.equals(q, ignoreCase = true) -> 100
                    res.name.startsWith(q, ignoreCase = true) -> 90
                    res.name.contains(q, ignoreCase = true) -> 75
                    res.category.displayName.contains(q, ignoreCase = true) -> 60
                    res.locationDescription.contains(q, ignoreCase = true) -> 50
                    else -> 0
                }
            }
            is UnifiedSearchResult.RoomResult -> {
                val cleanRoom = res.roomNo.replace("-", "").uppercase()
                when {
                    res.roomNo.equals(q, ignoreCase = true) || cleanRoom == normQ -> 100
                    res.roomNo.startsWith(q, ignoreCase = true) || cleanRoom.startsWith(normQ) -> 85
                    res.roomNo.contains(q, ignoreCase = true) || cleanRoom.contains(normQ) -> 65
                    res.blockId.contains(q, ignoreCase = true) -> 45
                    res.roomType.contains(q, ignoreCase = true) -> 40
                    res.facultyName != null && res.facultyName.contains(q, ignoreCase = true) -> 55
                    res.equipmentList != null && res.equipmentList.contains(q, ignoreCase = true) -> 35
                    else -> 0
                }
            }
            else -> 0
        }
    }

    override suspend fun getRecentSearches(): List<String> {
        return dao.getRecentSearches()
    }

    override suspend fun addRecentSearch(query: String) {
        if (query.isNotBlank()) {
            dao.insertRecentSearch(RecentSearchEntity(query = query.trim()))
        }
    }

    override suspend fun clearRecentSearches() {
        dao.clearRecentSearches()
    }
}
