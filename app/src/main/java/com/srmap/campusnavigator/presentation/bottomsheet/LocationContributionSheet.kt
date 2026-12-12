package com.srmap.campusnavigator.presentation.bottomsheet

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Send
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.srmap.campusnavigator.core.designsystem.*
import com.srmap.campusnavigator.data.local.entities.DestinationEntity
import com.srmap.campusnavigator.presentation.components.CampusPrimaryButton
import com.srmap.campusnavigator.presentation.components.CampusSecondaryButton

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LocationContributionSheet(
    destination: DestinationEntity?,
    isCorrection: Boolean = false,
    onDismiss: () -> Unit,
    onSubmit: (
        destinationId: String,
        buildingId: String,
        buildingName: String,
        floor: Int,
        cabinOrRoom: String,
        nearbyLandmark: String?,
        description: String?
    ) -> Unit
) {
    if (destination == null) return

    val blocks = listOf(
        Pair("SR", "SR Block (Dr. APJ Abdul Kalam)"),
        Pair("CV", "CV Raman Block"),
        Pair("ADMIN", "Admin Block"),
        Pair("HOMI", "Homi Bhabha Block"),
        Pair("MECH", "Mechanical Workshop")
    )

    var selectedBlock by remember {
        mutableStateOf(blocks.find { it.first.equals(destination.buildingId, ignoreCase = true) } ?: blocks[0])
    }
    var blockExpanded by remember { mutableStateOf(false) }

    var floorText by remember { mutableStateOf(destination.floor?.toString() ?: "1") }
    var cabinOrRoom by remember { mutableStateOf(destination.cabinOrRoom ?: "") }
    var nearbyLandmark by remember { mutableStateOf(destination.nearbyLandmark ?: "") }
    var description by remember { mutableStateOf("") }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var isSubmitted by remember { mutableStateOf(false) }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        Surface(
            modifier = Modifier
                .fillMaxWidth(0.94f)
                .wrapContentHeight()
                .padding(vertical = 24.dp),
            shape = RoundedCornerShape(24.dp),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 8.dp
        ) {
            Column(
                modifier = Modifier
                    .padding(20.dp)
                    .verticalScroll(rememberScrollState())
            ) {
                // Drag handle / Pill
                Box(
                    modifier = Modifier
                        .align(Alignment.CenterHorizontally)
                        .width(40.dp)
                        .height(4.dp)
                        .clip(CircleShape)
                        .background(MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))
                )
                Spacer(modifier = Modifier.height(14.dp))

                // Title Row
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isCorrection) "Suggest Location Correction" else "Add Location Details",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        Text(
                            text = destination.name,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium,
                            color = SlateGrey
                        )
                    }
                    IconButton(onClick = onDismiss) {
                        Icon(Icons.Default.Close, contentDescription = "Close")
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                if (isSubmitted) {
                    // Success View
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(
                                text = "Contribution Submitted!",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Your submission is now pending verification. Once approved by an administrator, it will be visible to all campus users.",
                                fontSize = 13.sp,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Spacer(modifier = Modifier.height(14.dp))
                            CampusPrimaryButton(
                                text = "Done",
                                onClick = onDismiss,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }
                } else {
                    // Form Content

                    // Building / Block Dropdown
                    Text("Building / Block", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = SlateGrey)
                    Spacer(modifier = Modifier.height(4.dp))
                    ExposedDropdownMenuBox(
                        expanded = blockExpanded,
                        onExpandedChange = { blockExpanded = !blockExpanded },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        OutlinedTextField(
                            value = selectedBlock.second,
                            onValueChange = {},
                            readOnly = true,
                            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = blockExpanded) },
                            modifier = Modifier
                                .menuAnchor()
                                .fillMaxWidth(),
                            shape = RoundedCornerShape(12.dp)
                        )
                        ExposedDropdownMenu(
                            expanded = blockExpanded,
                            onDismissRequest = { blockExpanded = false }
                        ) {
                            blocks.forEach { block ->
                                DropdownMenuItem(
                                    text = { Text(block.second) },
                                    onClick = {
                                        selectedBlock = block
                                        blockExpanded = false
                                    }
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Floor and Cabin Row
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("Floor Number *", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = SlateGrey)
                            Spacer(modifier = Modifier.height(4.dp))
                            OutlinedTextField(
                                value = floorText,
                                onValueChange = { floorText = it },
                                placeholder = { Text("e.g. 2") },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }

                        Column(modifier = Modifier.weight(1.5f)) {
                            Text("Cabin / Room Identifier *", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = SlateGrey)
                            Spacer(modifier = Modifier.height(4.dp))
                            OutlinedTextField(
                                value = cabinOrRoom,
                                onValueChange = { cabinOrRoom = it },
                                placeholder = { Text("e.g. 204 or C-12") },
                                singleLine = true,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(12.dp))

                    // Nearby Landmark
                    Text("Nearby Landmark (Optional)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = SlateGrey)
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = nearbyLandmark,
                        onValueChange = { nearbyLandmark = it },
                        placeholder = { Text("e.g. Near CSE Dept Office, Opposite lift") },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    // Note / Description
                    Text("Description / Note (Optional)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = SlateGrey)
                    Spacer(modifier = Modifier.height(4.dp))
                    OutlinedTextField(
                        value = description,
                        onValueChange = { description = it },
                        placeholder = { Text("Any instructions to help locate...") },
                        maxLines = 3,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth()
                    )

                    if (errorMessage != null) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = errorMessage ?: "",
                            color = MaterialTheme.colorScheme.error,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium
                        )
                    }

                    Spacer(modifier = Modifier.height(18.dp))

                    // Submit & Cancel
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        CampusSecondaryButton(
                            text = "Cancel",
                            onClick = onDismiss,
                            modifier = Modifier.weight(1f)
                        )
                        CampusPrimaryButton(
                            text = "Submit Details",
                            icon = Icons.Default.Send,
                            onClick = {
                                val parsedFloor = floorText.toIntOrNull()
                                if (parsedFloor == null) {
                                    errorMessage = "Please enter a valid numeric floor."
                                    return@CampusPrimaryButton
                                }
                                if (cabinOrRoom.trim().isEmpty()) {
                                    errorMessage = "Please enter a cabin or room identifier."
                                    return@CampusPrimaryButton
                                }
                                errorMessage = null
                                onSubmit(
                                    destination.id,
                                    selectedBlock.first,
                                    selectedBlock.second,
                                    parsedFloor,
                                    cabinOrRoom.trim(),
                                    nearbyLandmark.trim().takeIf { it.isNotEmpty() },
                                    description.trim().takeIf { it.isNotEmpty() }
                                )
                                isSubmitted = true
                            },
                            containerColor = SrmCrimson,
                            modifier = Modifier.weight(1.5f)
                        )
                    }
                }
            }
        }
    }
}
