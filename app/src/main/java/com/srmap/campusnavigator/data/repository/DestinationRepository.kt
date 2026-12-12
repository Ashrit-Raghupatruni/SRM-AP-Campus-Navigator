package com.srmap.campusnavigator.data.repository

import com.srmap.campusnavigator.data.datasource.VerifiedFacultyDataSource
import com.srmap.campusnavigator.data.local.dao.CampusDao
import com.srmap.campusnavigator.data.local.entities.DestinationEntity
import com.srmap.campusnavigator.data.local.entities.LocationStatus
import com.srmap.campusnavigator.data.local.entities.OfflineContributionEntity
import com.srmap.campusnavigator.data.remote.CampusDestinationApiClient
import com.srmap.campusnavigator.data.remote.ContributionRequest
import com.srmap.campusnavigator.data.remote.PositionDto
import com.srmap.campusnavigator.data.remote.ProposedLocationDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

interface DestinationRepository {
    suspend fun getDestination(id: String): DestinationEntity?
    suspend fun searchDestinations(query: String, typeFilter: String? = null): List<DestinationEntity>
    suspend fun submitContribution(
        destinationId: String,
        buildingId: String,
        buildingName: String,
        floor: Int,
        cabinOrRoom: String,
        nearbyLandmark: String?,
        graphNodeId: String?,
        latitude: Double?,
        longitude: Double?,
        description: String?,
        isCorrection: Boolean = false
    ): Result<Unit>
    suspend fun syncPendingContributions(): Int
    suspend fun refreshDestinationsFromBackend(): Result<Int>
    suspend fun seedInitialDestinationsIfEmpty()
}

class DestinationRepositoryImpl(
    private val dao: CampusDao,
    private val apiClient: CampusDestinationApiClient = CampusDestinationApiClient()
) : DestinationRepository {

    override suspend fun getDestination(id: String): DestinationEntity? = withContext(Dispatchers.IO) {
        dao.getDestinationById(id)
    }

    override suspend fun searchDestinations(query: String, typeFilter: String?): List<DestinationEntity> = withContext(Dispatchers.IO) {
        seedInitialDestinationsIfEmpty()
        dao.searchDestinations(query, typeFilter)
    }

    override suspend fun seedInitialDestinationsIfEmpty() = withContext(Dispatchers.IO) {
        val count = dao.getDestinationCount()
        if (count > 0) return@withContext

        val initialList = mutableListOf<DestinationEntity>()

        // 1. Seed Faculty members from VerifiedFacultyDataSource
        VerifiedFacultyDataSource.verifiedFaculty.forEachIndexed { idx, fac ->
            val hasCabin = fac.roomNo.isNotBlank()
            val status = if (hasCabin) LocationStatus.VERIFIED.name else LocationStatus.MISSING.name
            initialList.add(
                DestinationEntity(
                    id = "fac_${fac.facultyName.replace(" ", "_").lowercase()}",
                    type = "FACULTY",
                    name = fac.facultyName,
                    department = fac.department,
                    designation = fac.designation,
                    buildingId = fac.blockId,
                    buildingName = "${fac.blockId} Block",
                    floor = if (hasCabin) fac.floor else null,
                    cabinOrRoom = if (hasCabin) fac.roomNo else null,
                    latitude = if (hasCabin) fac.point.latitude else null,
                    longitude = if (hasCabin) fac.point.longitude else null,
                    status = status,
                    email = fac.email,
                    education = fac.education,
                    profileUrl = fac.profileUrl
                )
            )
        }

        // 2. Seed default Academic Labs
        val defaultLabs = listOf(
            Triple("Advanced Computing Lab", "Computer Science", "SR"),
            Triple("Data Analytics Lab", "Computer Science", "SR"),
            Triple("AI & Robotics Lab", "Computer Science", "CV"),
            Triple("VLSI Design Lab", "ECE", "CV"),
            Triple("Microfluidics & Bio-MEMS Lab", "Mechanical", "CV"),
            Triple("Materials Science & Nanotech Lab", "Physics", "CV")
        )

        defaultLabs.forEachIndexed { i, lab ->
            initialList.add(
                DestinationEntity(
                    id = "lab_${i + 1}",
                    type = "LAB",
                    name = lab.first,
                    department = lab.second,
                    buildingId = lab.third,
                    buildingName = "${lab.third} Block",
                    status = LocationStatus.MISSING.name,
                    description = "Department research and student laboratory"
                )
            )
        }

        // 3. Seed Specialized Equipment
        val defaultEquipment = listOf(
            Triple("Scanning Electron Microscope (SEM)", "lab_6", "Materials Science & Nanotech Lab"),
            Triple("X-Ray Diffractometer (XRD)", "lab_6", "Materials Science & Nanotech Lab"),
            Triple("NVIDIA DGX A100 AI Compute Cluster", "lab_3", "AI & Robotics Lab"),
            Triple("Atomic Force Microscope (AFM)", "lab_6", "Materials Science & Nanotech Lab")
        )

        defaultEquipment.forEachIndexed { i, eq ->
            initialList.add(
                DestinationEntity(
                    id = "equip_${i + 1}",
                    type = "EQUIPMENT",
                    name = eq.first,
                    parentLabId = eq.second,
                    department = eq.third,
                    status = LocationStatus.MISSING.name,
                    description = "Precision instrumentation located in ${eq.third}"
                )
            )
        }

        dao.insertDestinations(initialList)
    }

    override suspend fun submitContribution(
        destinationId: String,
        buildingId: String,
        buildingName: String,
        floor: Int,
        cabinOrRoom: String,
        nearbyLandmark: String?,
        graphNodeId: String?,
        latitude: Double?,
        longitude: Double?,
        description: String?,
        isCorrection: Boolean
    ): Result<Unit> = withContext(Dispatchers.IO) {
        val dest = dao.getDestinationById(destinationId)
            ?: return@withContext Result.failure(Exception("Destination not found"))

        // 1. Queue locally in Room for offline resilience
        val offlineEntity = OfflineContributionEntity(
            destinationId = destinationId,
            destinationType = dest.type,
            destinationName = dest.name,
            department = dest.department,
            designation = dest.designation,
            buildingId = buildingId,
            buildingName = buildingName,
            floor = floor,
            cabinOrRoom = cabinOrRoom,
            nearbyLandmark = nearbyLandmark,
            graphNodeId = graphNodeId,
            latitude = latitude,
            longitude = longitude,
            description = description,
            isCorrection = isCorrection,
            syncStatus = "QUEUED"
        )
        val localId = dao.insertOfflineContribution(offlineEntity)

        // 2. Update local state to PENDING if not already verified (or leave verified if submitting a correction)
        if (!isCorrection && dest.status != LocationStatus.VERIFIED.name) {
            dao.updateDestinationLocation(
                id = destinationId,
                status = LocationStatus.PENDING.name,
                buildingId = buildingId,
                buildingName = buildingName,
                floor = floor,
                cabinOrRoom = cabinOrRoom,
                nearbyLandmark = nearbyLandmark,
                graphNodeId = graphNodeId,
                latitude = latitude,
                longitude = longitude
            )
        }

        // 3. Attempt immediate sync with backend
        val requestDto = ContributionRequest(
            destinationId = destinationId,
            destinationType = dest.type.lowercase(),
            destinationName = dest.name,
            department = dest.department,
            designation = dest.designation,
            submittedBy = "student_contributor",
            proposedLocation = ProposedLocationDto(
                blockId = buildingId,
                blockName = buildingName,
                floor = floor,
                cabinNumber = cabinOrRoom,
                landmark = nearbyLandmark,
                graphNodeId = graphNodeId,
                position = if (latitude != null && longitude != null) PositionDto(latitude, longitude) else null,
                directionsNote = description,
                parentLabId = dest.parentLabId
            ),
            source = if (isCorrection) "correction_report" else "personally_visited"
        )

        val netResult = apiClient.submitContribution(requestDto)
        if (netResult.isSuccess) {
            dao.updateContributionSyncStatus(localId, "SYNCED")
        }

        Result.success(Unit)
    }

    override suspend fun syncPendingContributions(): Int = withContext(Dispatchers.IO) {
        val queued = dao.getQueuedContributions()
        var syncedCount = 0

        for (item in queued) {
            val requestDto = ContributionRequest(
                destinationId = item.destinationId,
                destinationType = item.destinationType.lowercase(),
                destinationName = item.destinationName,
                department = item.department,
                designation = item.designation,
                proposedLocation = ProposedLocationDto(
                    blockId = item.buildingId,
                    blockName = item.buildingName,
                    floor = item.floor,
                    cabinNumber = item.cabinOrRoom,
                    landmark = item.nearbyLandmark,
                    graphNodeId = item.graphNodeId,
                    position = if (item.latitude != null && item.longitude != null) PositionDto(item.latitude, item.longitude) else null,
                    directionsNote = item.description
                ),
                source = if (item.isCorrection) "correction_report" else "personally_visited"
            )

            val res = apiClient.submitContribution(requestDto)
            if (res.isSuccess) {
                dao.updateContributionSyncStatus(item.localId, "SYNCED")
                syncedCount++
            }
        }
        syncedCount
    }

    override suspend fun refreshDestinationsFromBackend(): Result<Int> = withContext(Dispatchers.IO) {
        val netResult = apiClient.fetchDestinations()
        if (netResult.isFailure) {
            return@withContext Result.failure(netResult.exceptionOrNull() ?: Exception("Network error"))
        }

        val remoteDestinations = netResult.getOrNull() ?: emptyList()
        val entities = remoteDestinations.map { d ->
            val statusEnum = when (d.status.lowercase()) {
                "verified" -> LocationStatus.VERIFIED.name
                "pending" -> LocationStatus.PENDING.name
                else -> LocationStatus.MISSING.name
            }
            DestinationEntity(
                id = d.id,
                type = d.type.uppercase(),
                name = d.name,
                department = d.department,
                designation = d.designation,
                buildingId = d.blockId,
                buildingName = d.blockName,
                floor = d.floor,
                cabinOrRoom = d.cabinNumber,
                latitude = d.lat,
                longitude = d.lng,
                status = statusEnum,
                description = d.directionsNote,
                parentLabId = d.parentLabId
            )
        }

        if (entities.isNotEmpty()) {
            dao.insertDestinations(entities)
        }
        Result.success(entities.size)
    }
}
