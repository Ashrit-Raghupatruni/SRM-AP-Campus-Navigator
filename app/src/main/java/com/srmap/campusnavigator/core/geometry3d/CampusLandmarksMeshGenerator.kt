package com.srmap.campusnavigator.core.geometry3d

import androidx.compose.ui.graphics.Color

/**
 * Generates 3D mesh geometry for Campus Landmarks:
 * - Vedavathi Oval Water Fountain at (59.0, -42.0)
 * - Annapurna Mess Lawn
 * - Outdoor Basketball Court
 */
object CampusLandmarksMeshGenerator {

    fun generateLandmarksMesh(): MeshData? {
        val positions = mutableListOf<Float>()
        val normals = mutableListOf<Float>()
        val colors = mutableListOf<Float>()
        val indices = mutableListOf<Short>()

        fun addQuad(cx: Float, cy: Float, cz: Float, w: Float, d: Float, color: Color) {
            val base = (positions.size / 3).toShort()
            val hw = w / 2f
            val hd = d / 2f
            positions.addAll(
                listOf(
                    cx - hw, cy, cz - hd,
                    cx + hw, cy, cz - hd,
                    cx + hw, cy, cz + hd,
                    cx - hw, cy, cz + hd
                )
            )
            for (i in 0 until 4) {
                normals.addAll(listOf(0f, 1f, 0f))
                colors.addAll(listOf(color.red, color.green, color.blue, color.alpha))
            }
            indices.addAll(listOf(base, (base + 1).toShort(), (base + 2).toShort(), base, (base + 2).toShort(), (base + 3).toShort()))
        }

        // Vedavathi Oval Water Fountain at (59.0, -42.0)
        addQuad(59.0f, 0.14f, -42.0f, 7.6f, 10.6f, Color(0xFF94A3B8))
        addQuad(59.0f, 0.22f, -42.0f, 6.8f, 9.6f, Color(0xFF0EA5E9))
        addQuad(59.0f, 0.90f, -42.0f, 1.8f, 1.8f, Color(0xFF57534E))

        // Annapurna Mess Lawn
        addQuad(-14.0f, 0.08f, 92.0f, 28.0f, 22.0f, Color(0xFF2F7D44))

        // Outdoor Basketball Court
        addQuad(74.0f, 0.09f, -12.0f, 15.0f, 28.0f, Color(0xFF0284C7))

        if (indices.isEmpty()) return null
        return MeshData(
            positions = positions.toFloatArray(),
            normals = normals.toFloatArray(),
            colors = colors.toFloatArray(),
            indices = indices.toShortArray()
        )
    }
}
