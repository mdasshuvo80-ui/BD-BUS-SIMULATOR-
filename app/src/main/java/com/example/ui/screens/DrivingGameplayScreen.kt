package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Traffic
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.core.localization.LocalizedStrings
import com.example.core.model.BusCatalog
import com.example.core.model.GameSettings
import com.example.core.model.PlayerProfile
import com.example.core.model.SteeringControlMode
import com.example.ui.components.BusShowroomStage
import com.example.ui.components.DrivingTelemetry
import com.example.ui.components.ShowroomAngle
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BangladeshRed
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.TextPrimary

@Composable
fun DrivingGameplayScreen(
    profile: PlayerProfile,
    settings: GameSettings = GameSettings(),
    strings: LocalizedStrings,
    trafficDensity: String,
    onTrafficDensityChange: (String) -> Unit,
    onSteeringModeChange: (SteeringControlMode) -> Unit = {},
    onExitDriving: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onExitDriving)

    val activeBus = remember(profile.activeBusId) {
        BusCatalog.findById(profile.activeBusId) ?: BusCatalog.allBuses.first()
    }
    var useChaseCamera by remember { mutableStateOf(false) }
    var telemetry by remember { mutableStateOf(DrivingTelemetry(trafficDensity = trafficDensity)) }
    var dummyRotation by remember { mutableFloatStateOf(ShowroomAngle.INTERIOR.degrees) }

    val activeCameraAngle = if (useChaseCamera) ShowroomAngle.CHASE else ShowroomAngle.INTERIOR

    Box(
        modifier = modifier
            .fillMaxSize()
            .testTag("driving_gameplay_screen")
    ) {
        // Active Driving 3D Scene — strictly enables Driving Mode & Bangladesh AI Road Traffic ONLY here!
        BusShowroomStage(
            bus = activeBus,
            targetAngleDegrees = dummyRotation,
            onDragAngle = { delta -> dummyRotation += delta },
            onSelectAngle = { },
            strings = strings,
            settings = settings,
            onSteeringModeChange = onSteeringModeChange,
            sceneMode = "gameplay",
            enableAiTraffic = true,
            trafficDensity = trafficDensity,
            initialAngle = activeCameraAngle,
            showShowroomAngleStrip = false,
            onDrivingTelemetry = { telemetry = it },
            modifier = Modifier.fillMaxSize()
        )

        // Top HUD Strip inside safe drawing area
        Box(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(horizontal = 10.dp, vertical = 8.dp)
        ) {
            // Top-Left: Exit Drive button
            Surface(
                onClick = onExitDriving,
                shape = RoundedCornerShape(10.dp),
                color = DeepNavy.copy(alpha = 0.88f),
                border = BorderStroke(1.2.dp, BorderBlue),
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .minimumInteractiveComponentSize()
                    .testTag("driving_exit_button")
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                        contentDescription = strings.exitDrive,
                        tint = Color.White,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = strings.exitDrive,
                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                        color = TextPrimary,
                        maxLines = 1
                    )
                }
            }

            // Top-Center: Live Speedometer, Road Zone (Highway / Bazar), Traffic Density & Camera Toggle
            Row(
                modifier = Modifier.align(Alignment.TopCenter),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = DeepNavy.copy(alpha = 0.88f),
                    border = BorderStroke(1.2.dp, BorderBlue),
                    modifier = Modifier.testTag("driving_speed_hud")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Speed,
                            contentDescription = null,
                            tint = GoldCoin,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "${telemetry.speedKmh} km/h • ${telemetry.gear}",
                            style = MaterialTheme.typography.labelLarge.copy(
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 12.sp
                            ),
                            color = TextPrimary
                        )
                    }
                }

                val isBazar = telemetry.roadZone == "bazar"
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = if (isBazar) Color(0xFF78350F).copy(alpha = 0.92f) else BangladeshEmerald.copy(alpha = 0.85f),
                    border = BorderStroke(1.dp, if (isBazar) GoldCoin else Color(0xFF6EE7B7)),
                    modifier = Modifier.testTag("driving_zone_badge")
                ) {
                    Text(
                        text = if (isBazar) strings.zoneBazar else strings.zoneHighway,
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.ExtraBold),
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp)
                    )
                }

                Surface(
                    onClick = {
                        val next = when (trafficDensity) {
                            "low" -> "medium"
                            "medium" -> "high"
                            else -> "low"
                        }
                        onTrafficDensityChange(next)
                    },
                    shape = RoundedCornerShape(10.dp),
                    color = DeepNavy.copy(alpha = 0.88f),
                    border = BorderStroke(1.dp, SkyGlow.copy(alpha = 0.7f)),
                    modifier = Modifier.testTag("driving_density_chip")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Traffic,
                            contentDescription = strings.trafficDensityLabel,
                            tint = GoldCoin,
                            modifier = Modifier.size(14.dp)
                        )
                        val dLabel = when (trafficDensity) {
                            "low" -> strings.densityLow
                            "high" -> strings.densityHigh
                            else -> strings.densityMedium
                        }
                        Text(
                            text = "${strings.aiTrafficBadge}: $dLabel (${telemetry.activeTrafficCount})",
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = TextPrimary
                        )
                    }
                }

                Surface(
                    onClick = {
                        useChaseCamera = !useChaseCamera
                        dummyRotation = if (useChaseCamera) ShowroomAngle.CHASE.degrees else ShowroomAngle.INTERIOR.degrees
                    },
                    shape = RoundedCornerShape(10.dp),
                    color = if (useChaseCamera) AzurePrimary else DeepNavy.copy(alpha = 0.88f),
                    border = BorderStroke(1.dp, SkyGlow),
                    modifier = Modifier.testTag("driving_camera_toggle")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 9.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Videocam,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(14.dp)
                        )
                        Text(
                            text = if (useChaseCamera) strings.cameraChase else strings.cameraDriver,
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                            color = Color.White
                        )
                    }
                }
            }

            // Collision Counter / Alert Badge near Bottom-Center
            if (telemetry.collisionCount > 0) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = BangladeshRed.copy(alpha = 0.90f),
                    border = BorderStroke(1.dp, Color(0xFFFCA5A5)),
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(bottom = 12.dp)
                        .testTag("driving_collision_badge")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Warning,
                            contentDescription = strings.collisionWarningPrefix,
                            tint = GoldCoin,
                            modifier = Modifier.size(16.dp)
                        )
                        Icon(
                            imageVector = Icons.Filled.DirectionsCar,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(2.dp))
                        Text(
                            text = "${strings.collisionWarningPrefix}: ${telemetry.lastCollisionType.uppercase()} (${telemetry.collisionCount})",
                            style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                            color = Color.White
                        )
                    }
                }
            }
        }
    }
}
