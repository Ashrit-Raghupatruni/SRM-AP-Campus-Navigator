package com.srmap.campusnavigator.core.geometry3d

import androidx.compose.ui.graphics.Color
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Generates 3D mesh geometry for Flag Park:
 * - Octagonal Flag Plaza at (-66.0, 376.0)
 * - Central Spine Promenade with 4 diamond islands
 * - 32m Flagpole
 */
object FlagAndParkingMeshGenerator {

    fun generateFlagParkMesh(): MeshData? {
        val positions = mutableListOf<Float>()
        val normals = mutableListOf<Float>()
        val colors = mutableListOf<Float>()
        val indices = mutableListOf<Short>()

        fun addBox(cx: Float, cy: Float, cz: Float, w: Float, h: Float, d: Float, color: Color) {
            val base = (positions.size / 3).toShort()
            val hw = w / 2f
            val hh = h / 2f
            val hd = d / 2f
            val verts = floatArrayOf(
                cx - hw, cy + hh, cz - hd,
                cx + hw, cy + hh, cz - hd,
                cx + hw, cy + hh, cz + hd,
                cx - hw, cy + hh, cz + hd
            )
            for (v in verts) positions.add(v)
            for (i in 0 until 4) {
                normals.addAll(listOf(0f, 1f, 0f))
                colors.addAll(listOf(color.red, color.green, color.blue, color.alpha))
            }
            indices.addAll(listOf(base, (base + 1).toShort(), (base + 2).toShort(), base, (base + 2).toShort(), (base + 3).toShort()))
        }

        // Octagonal Flag Plaza base at (-66, 376)
        val flagX = -66.0f
        val flagZ = 376.0f
        addBox(flagX, 0.25f, flagZ, 38.0f, 0.4f, 38.0f, Color(0xFF334155))
        addBox(flagX, 0.45f, flagZ, 34.0f, 0.1f, 34.0f, Color(0xFF2F7D44))
        // Central stepped pedestal & flagpole
        addBox(flagX, 0.8f, flagZ, 10.0f, 0.5f, 10.0f, Color(0xFFCBD5E1))
        addBox(flagX, 16.0f, flagZ, 0.4f, 32.0f, 0.4f, Color(0xFFE2E8F0))

        // 4 Diamond spine nodes along (-66, 376) -> (5, 435)
        for (t in listOf(0.28f, 0.47f, 0.66f, 0.85f)) {
            val ix = flagX + (5.0f - flagX) * t
            val iz = flagZ + (435.0f - flagZ) * t
            addBox(ix, 0.15f, iz, 5.0f, 0.1f, 5.0f, Color(0xFFE2E8F0))
            addBox(ix, 0.25f, iz, 1.8f, 0.2f, 1.8f, Color(0xFF3F2E21))
        }

        if (indices.isEmpty()) return null
        return MeshData(
            positions = positions.toFloatArray(),
            normals = normals.toFloatArray(),
            colors = colors.toFloatArray(),
            indices = indices.toShortArray()
        )
    }
}
