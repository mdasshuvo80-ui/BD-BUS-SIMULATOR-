package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.DirectionsBus
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.core.localization.LocalizedStrings
import com.example.core.model.AppLanguage
import com.example.core.model.BusCatalog
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.PlayerProfile
import com.example.core.model.WalletBalance
import com.example.ui.components.BusShowroomStage
import com.example.ui.components.GameBackdrop
import com.example.ui.components.ShowroomAngle
import com.example.ui.components.TopHudBar
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.ElevatedSteel
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.SuccessMint
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.viewmodel.TransactionBanner

@Composable
fun GarageScreen(
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    strings: LocalizedStrings,
    transactionBanner: TransactionBanner?,
    onBack: () -> Unit,
    onToggleMute: () -> Unit,
    onOpenWalletOrProfile: () -> Unit,
    onSelectActiveBus: (String) -> Unit,
    onOpenShop: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    // Strictly include ONLY owned buses (never unpurchased buses)
    val ownedBuses = remember(profile.unlockedBuses) {
        BusCatalog.allBuses.filter { it.id in profile.unlockedBuses }
    }

    var selectedBusId by remember(profile.activeBusId) { mutableStateOf(profile.activeBusId) }
    val selectedBus = remember(selectedBusId, ownedBuses) {
        ownedBuses.firstOrNull { it.id == selectedBusId }
            ?: ownedBuses.firstOrNull { it.id == profile.activeBusId }
            ?: ownedBuses.first()
    }

    var rotationDegrees by remember(selectedBus.id) {
        mutableFloatStateOf(ShowroomAngle.THREE_QUARTER.degrees)
    }

    val isBangla = settings.language == AppLanguage.BANGLA

    GameBackdrop(modifier = modifier, dimAlpha = 0.84f) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            TopHudBar(
                currentScreen = GameScreen.GARAGE,
                profile = profile,
                wallet = wallet,
                isMuted = settings.isMuted,
                strings = strings,
                onBackClick = onBack,
                onSettingsClick = {},
                onToggleMute = onToggleMute,
                onOpenWalletOrProfile = onOpenWalletOrProfile
            )

            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Left Pane: Owned Fleet List
                Column(
                    modifier = Modifier
                        .weight(0.36f)
                        .fillMaxHeight(),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    LazyColumn(
                        modifier = Modifier
                            .weight(1f)
                            .testTag("garage_bus_list"),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                        contentPadding = PaddingValues(bottom = 4.dp)
                    ) {
                        items(ownedBuses, key = { it.id }) { bus ->
                            val isActive = bus.id == profile.activeBusId
                            val isSelected = bus.id == selectedBus.id
                            Surface(
                                onClick = { selectedBusId = bus.id },
                                shape = RoundedCornerShape(12.dp),
                                color = if (isSelected) ElevatedSteel else PanelNavy.copy(alpha = 0.90f),
                                border = BorderStroke(
                                    width = if (isSelected) 1.8.dp else 1.dp,
                                    color = if (isSelected) SkyGlow else BorderBlue
                                ),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("garage_bus_card_${bus.id}")
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Column(
                                        modifier = Modifier
                                            .width(10.dp)
                                            .height(40.dp)
                                            .clip(RoundedCornerShape(5.dp))
                                    ) {
                                        Box(modifier = Modifier.weight(1f).fillMaxWidth().background(bus.livery.roofAccent))
                                        Box(modifier = Modifier.weight(1f).fillMaxWidth().background(bus.livery.bodyPrimary))
                                        Box(modifier = Modifier.weight(1f).fillMaxWidth().background(bus.livery.lowerWave))
                                    }

                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = bus.operatorName,
                                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                            color = TextPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = bus.modelName,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextSecondary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }

                                    if (isActive) {
                                        Surface(
                                            shape = RoundedCornerShape(8.dp),
                                            color = BangladeshEmerald.copy(alpha = 0.24f),
                                            border = BorderStroke(1.dp, BangladeshEmerald)
                                        ) {
                                            Text(
                                                text = strings.activeBusBadge,
                                                style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                                color = SuccessMint,
                                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    OutlinedButton(
                        onClick = onOpenShop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(44.dp)
                            .minimumInteractiveComponentSize()
                            .testTag("garage_open_shop_button")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.ShoppingCart,
                            contentDescription = strings.visitShop,
                            tint = GoldCoin,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(strings.visitShop, color = TextPrimary, maxLines = 1)
                    }
                }

                // Right Pane: Owned Coach Preview & Active Selection
                val isSelectedActive = selectedBus.id == profile.activeBusId
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = PanelNavy.copy(alpha = 0.94f),
                    border = BorderStroke(1.5.dp, BorderBlue),
                    modifier = Modifier
                        .weight(0.64f)
                        .fillMaxHeight()
                ) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        if (transactionBanner != null && !transactionBanner.isError) {
                            Surface(
                                color = SuccessMint.copy(alpha = 0.15f),
                                border = BorderStroke(1.dp, SuccessMint),
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = transactionBanner.message,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = SuccessMint,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                )
                            }
                        }

                        BusShowroomStage(
                            bus = selectedBus,
                            targetAngleDegrees = rotationDegrees,
                            onDragAngle = { delta -> rotationDegrees += delta },
                            onSelectAngle = { angle -> rotationDegrees = angle.degrees },
                            strings = strings,
                            sceneMode = "garage",
                            enableAiTraffic = false,
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp))
                        )

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(DeepNavy.copy(alpha = 0.72f))
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${selectedBus.operatorName} • ${selectedBus.modelName}",
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = TextPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${if (isBangla) selectedBus.specs.acTypeBn else selectedBus.specs.acTypeEn} • ${selectedBus.specs.passengerCapacity} ${strings.seatsUnit} • ${selectedBus.specs.enginePowerHp} HP • ${selectedBus.specs.maxSpeedKmh} km/h",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            Spacer(modifier = Modifier.width(10.dp))

                            if (isSelectedActive) {
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = BangladeshEmerald.copy(alpha = 0.24f),
                                    border = BorderStroke(1.5.dp, BangladeshEmerald),
                                    modifier = Modifier
                                        .height(44.dp)
                                        .testTag("garage_active_badge")
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 14.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.CheckCircle,
                                            contentDescription = strings.activeBusBadge,
                                            tint = SuccessMint,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Text(
                                            text = strings.activeBusBadge,
                                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                            color = SuccessMint,
                                            maxLines = 1
                                        )
                                    }
                                }
                            } else {
                                Button(
                                    onClick = { onSelectActiveBus(selectedBus.id) },
                                    colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                    modifier = Modifier
                                        .height(44.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("garage_select_bus_button")
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.DirectionsBus,
                                        contentDescription = strings.selectActiveBus,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(strings.selectActiveBus, maxLines = 1)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
