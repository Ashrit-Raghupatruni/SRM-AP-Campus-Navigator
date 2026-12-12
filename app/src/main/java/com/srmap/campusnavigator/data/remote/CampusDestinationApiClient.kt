package com.srmap.campusnavigator.data.remote

import com.google.gson.Gson
import com.google.gson.annotations.SerializedName
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

data class DestinationDto(
    val id: String,
    val type: String,
    val name: String,
    val department: String?,
    val designation: String?,
    @SerializedName("parent_lab_id") val parentLabId: String?,
    @SerializedName("equipment_type") val equipmentType: String?,
    @SerializedName("block_id") val blockId: String?,
    @SerializedName("block_name") val blockName: String?,
    val floor: Int?,
    @SerializedName("cabin_number") val cabinNumber: String?,
    val lat: Double?,
    val lng: Double?,
    @SerializedName("directions_note") val directionsNote: String?,
    @SerializedName("photo_key") val photoKey: String?,
    val status: String,
    @SerializedName("verified_by") val verifiedBy: String?,
    @SerializedName("updated_at") val updatedAt: String?
)

data class DestinationsResponse(
    val destinations: List<DestinationDto>
)

data class ProposedLocationDto(
    val blockId: String?,
    val blockName: String,
    val floor: Int?,
    val cabinNumber: String?,
    val landmark: String?,
    val graphNodeId: String?,
    val position: PositionDto?,
    val directionsNote: String?,
    val parentLabId: String? = null
)

data class PositionDto(
    val lat: Double?,
    val lng: Double?
)

data class ContributionRequest(
    val destinationId: String,
    val destinationType: String,
    val destinationName: String,
    val department: String?,
    val designation: String?,
    val submittedBy: String = "student_contributor",
    val proposedLocation: ProposedLocationDto,
    val source: String = "personally_visited"
)

data class ContributionResponse(
    val contribution: Any?,
    val txid: String?
)

class CampusDestinationApiClient(
    private val baseUrl: String = "http://10.0.2.2:4000/api/" // Default local emulator / server host
) {
    private val client = OkHttpClient.Builder()
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(8, TimeUnit.SECONDS)
        .writeTimeout(8, TimeUnit.SECONDS)
        .build()

    private val gson = Gson()
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    suspend fun fetchDestinations(): Result<List<DestinationDto>> = withContext(Dispatchers.IO) {
        try {
            val request = Request.Builder()
                .url("${baseUrl}destinations")
                .get()
                .build()

            client.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    return@withContext Result.failure(Exception("HTTP ${response.code}: ${response.message}"))
                }
                val body = response.body?.string() ?: return@withContext Result.failure(Exception("Empty body"))
                val parsed = gson.fromJson(body, DestinationsResponse::class.java)
                Result.success(parsed.destinations)
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    suspend fun submitContribution(requestDto: ContributionRequest): Result<Boolean> = withContext(Dispatchers.IO) {
        try {
            val jsonPayload = gson.toJson(requestDto)
            val requestBody = jsonPayload.toRequestBody(jsonMediaType)
            val request = Request.Builder()
                .url("${baseUrl}contributions")
                .post(requestBody)
                .build()

            client.newCall(request).execute().use { response ->
                if (response.isSuccessful) {
                    Result.success(true)
                } else {
                    Result.failure(Exception("HTTP ${response.code}: ${response.message}"))
                }
            }
        } catch (e: Exception) {
            Result.failure(e)
        }
    }
}
