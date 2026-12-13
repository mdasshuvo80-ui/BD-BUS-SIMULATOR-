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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.AlertDialog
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.example.core.localization.LocalizedStrings
import com.example.core.model.AppLanguage
import com.example.core.model.BusCatalog
import com.example.core.model.BusCategory
import com.example.core.model.BusModel
import com.example.core.model.CurrencyType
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
import com.example.ui.theme.DiamondCyan
import com.example.ui.theme.ElevatedSteel
import com.example.ui.theme.ErrorCoral
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.SuccessMint
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.viewmodel.TransactionBanner
import java.text.NumberFormat
import java.util.Locale

@Composable
fun ShopScreen(
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    strings: LocalizedStrings,
    transactionBanner: TransactionBanner?,
    onBack: () -> Unit,
    onToggleMute: () -> Unit,
    onOpenWalletOrProfile: () -> Unit,
    onPurchaseBus: (String) -> Unit,
    onOpenGarage: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    var selectedCategory by remember { mutableStateOf(BusCategory.ALL) }
    val filteredBuses = remember(selectedCategory) {
        BusCatalog.filterShopBuses(selectedCategory)
    }

    var selectedBusId by remember { mutableStateOf(BusCatalog.shopBuses.first().id) }
    val selectedBus = remember(selectedBusId, filteredBuses) {
        filteredBuses.firstOrNull { it.id == selectedBusId }
            ?: filteredBuses.firstOrNull()
            ?: BusCatalog.shopBuses.first()
    }

    var rotationDegrees by remember(selectedBus.id) {
        mutableFloatStateOf(ShowroomAngle.THREE_QUARTER.degrees)
    }
    var showDetailsDialog by remember { mutableStateOf(false) }
    var busPendingConfirmation by remember { mutableStateOf<BusModel?>(null) }

    val isBangla = settings.language == AppLanguage.BANGLA
    val numberFmt = remember { NumberFormat.getNumberInstance(Locale.US) }

    GameBackdrop(modifier = modifier, dimAlpha = 0.84f) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            TopHudBar(
                currentScreen = GameScreen.SHOP,
                profile = profile,
                wallet = wallet,
                isMuted = settings.isMuted,
                strings = strings,
                onBackClick = onBack,
                onSettingsClick = {},
                onToggleMute = onToggleMute,
                onOpenWalletOrProfile = onOpenWalletOrProfile
            )

            // Category Filter Strip
            LazyRow(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 2.dp)
                    .testTag("shop_filter_row"),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                items(BusCategory.entries) { category ->
                    val selected = category == selectedCategory
                    val label = if (isBangla) category.labelBn else category.labelEn
                    Surface(
                        onClick = { selectedCategory = category },
                        shape = RoundedCornerShape(10.dp),
                        color = if (selected) AzurePrimary else PanelNavy.copy(alpha = 0.92f),
                        border = BorderStroke(1.dp, if (selected) SkyGlow else BorderBlue),
                        modifier = Modifier
                            .height(36.dp)
                            .testTag("shop_filter_${category.name.lowercase()}")
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier.padding(horizontal = 10.dp)
                        ) {
                            Text(
                                text = label,
                                style = MaterialTheme.typography.labelLarge,
                                color = TextPrimary,
                                maxLines = 1
                            )
                        }
                    }
                }
            }

            // Two-pane showroom layout
            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 10.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Left Pane: Operator & Bus Cards
                LazyColumn(
                    modifier = Modifier
                        .weight(0.36f)
                        .fillMaxHeight()
                        .testTag("shop_bus_list"),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 4.dp)
                ) {
                    items(filteredBuses, key = { it.id }) { bus ->
                        val isOwned = bus.id in profile.unlockedBuses
                        val isSelected = bus.id == selectedBus.id
                        ShopBusListCard(
                            bus = bus,
                            isOwned = isOwned,
                            isSelected = isSelected,
                            isBangla = isBangla,
                            strings = strings,
                            formattedPrice = numberFmt.format(bus.price),
                            onClick = { selectedBusId = bus.id }
                        )
                    }
                }

                // Right Pane: Large 3D Showroom + Specs & Purchase Action Bar
                val isSelectedOwned = selectedBus.id in profile.unlockedBuses
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = PanelNavy.copy(alpha = 0.94f),
                    border = BorderStroke(1.5.dp, BorderBlue),
                    modifier = Modifier
                        .weight(0.64f)
                        .fillMaxHeight()
                ) {
                    Column(
                        modifier = Modifier.fillMaxSize()
                    ) {
                        if (transactionBanner != null) {
                            val bannerColor = if (transactionBanner.isError) ErrorCoral else SuccessMint
                            Surface(
                                color = bannerColor.copy(alpha = 0.16f),
                                border = BorderStroke(1.dp, bannerColor),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp)
                                    .testTag("shop_feedback_banner"),
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text(
                                    text = transactionBanner.message,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = bannerColor,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }

                        // Showroom Stage
                        BusShowroomStage(
                            bus = selectedBus,
                            targetAngleDegrees = rotationDegrees,
                            onDragAngle = { delta -> rotationDegrees += delta },
                            onSelectAngle = { angle -> rotationDegrees = angle.degrees },
                            strings = strings,
                            sceneMode = "showroom",
                            enableAiTraffic = false,
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp))
                        )

                        // Bottom Summary & Action Strip
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(DeepNavy.copy(alpha = 0.72f))
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Text(
                                        text = selectedBus.operatorName,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        color = TextPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Surface(
                                        shape = RoundedCornerShape(6.dp),
                                        color = ElevatedSteel
                                    ) {
                                        Text(
                                            text = if (isBangla) selectedBus.specs.acTypeBn else selectedBus.specs.acTypeEn,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = SkyGlow,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "${selectedBus.specs.passengerCapacity} ${strings.seatsUnit} • ${selectedBus.specs.enginePowerHp} HP • ${selectedBus.specs.maxSpeedKmh} km/h",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }

                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                OutlinedButton(
                                    onClick = { showDetailsDialog = true },
                                    modifier = Modifier
                                        .height(44.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("shop_details_button")
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.Info,
                                        contentDescription = strings.busDetails,
                                        tint = SkyGlow,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(strings.busDetails, color = TextPrimary, maxLines = 1)
                                }

                                if (isSelectedOwned) {
                                    Button(
                                        onClick = onOpenGarage,
                                        colors = ButtonDefaults.buttonColors(containerColor = BangladeshEmerald),
                                        modifier = Modifier
                                            .height(44.dp)
                                            .minimumInteractiveComponentSize()
                                            .testTag("shop_owned_button")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.CheckCircle,
                                            contentDescription = strings.ownedLabel,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(strings.ownedLabel, maxLines = 1)
                                    }
                                } else {
                                    val isDiamond = selectedBus.currency == CurrencyType.DIAMONDS
                                    val unitLabel = if (isDiamond) strings.diamondsLabel else strings.coinsLabel
                                    Button(
                                        onClick = { busPendingConfirmation = selectedBus },
                                        colors = ButtonDefaults.buttonColors(
                                            containerColor = if (isDiamond) AzurePrimary else GoldCoin,
                                            contentColor = if (isDiamond) TextPrimary else DeepNavy
                                        ),
                                        modifier = Modifier
                                            .height(44.dp)
                                            .minimumInteractiveComponentSize()
                                            .testTag("shop_buy_button")
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.ShoppingCart,
                                            contentDescription = strings.buyNow,
                                            modifier = Modifier.size(18.dp)
                                        )
                                        Spacer(modifier = Modifier.width(5.dp))
                                        Text(
                                            text = "${strings.buyNow} • ${numberFmt.format(selectedBus.price)} $unitLabel",
                                            fontWeight = FontWeight.Bold,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    // Bus Details Modal (compact landscape dialog)
    if (showDetailsDialog) {
        val bus = selectedBus
        val isOwned = bus.id in profile.unlockedBuses
        val unitLabel = if (bus.currency == CurrencyType.DIAMONDS) strings.diamondsLabel else strings.coinsLabel
        Dialog(
            onDismissRequest = { showDetailsDialog = false },
            properties = DialogProperties(usePlatformDefaultWidth = false)
        ) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = PanelNavy,
                border = BorderStroke(1.5.dp, BorderBlue),
                modifier = Modifier
                    .padding(horizontal = 24.dp, vertical = 12.dp)
                    .widthIn(max = 560.dp)
                    .fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .padding(16.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = bus.operatorName,
                                style = MaterialTheme.typography.titleLarge,
                                color = TextPrimary
                            )
                            Text(
                                text = bus.modelName,
                                style = MaterialTheme.typography.bodySmall,
                                color = SkyGlow
                            )
                        }
                        Surface(
                            shape = RoundedCornerShape(8.dp),
                            color = ElevatedSteel,
                            border = BorderStroke(1.dp, BorderBlue)
                        ) {
                            Text(
                                text = "${numberFmt.format(bus.price)} $unitLabel",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = if (bus.currency == CurrencyType.DIAMONDS) DiamondCyan else GoldCoin,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
                            )
                        }
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CompactSpecCell(
                            label = strings.acTypeLabel,
                            value = if (isBangla) bus.specs.acTypeBn else bus.specs.acTypeEn,
                            modifier = Modifier.weight(1f)
                        )
                        CompactSpecCell(
                            label = strings.capacityLabel,
                            value = "${bus.specs.passengerCapacity} ${strings.seatsUnit}",
                            modifier = Modifier.weight(1f)
                        )
                        CompactSpecCell(
                            label = strings.enginePowerLabel,
                            value = "${bus.specs.enginePowerHp} HP",
                            modifier = Modifier.weight(1f)
                        )
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        CompactSpecCell(
                            label = strings.maxSpeedLabel,
                            value = "${bus.specs.maxSpeedKmh} km/h",
                            modifier = Modifier.weight(1f)
                        )
                        CompactSpecCell(
                            label = strings.fuelCapacityLabel,
                            value = "${bus.specs.fuelCapacityLiters} L",
                            modifier = Modifier.weight(1f)
                        )
                        CompactSpecCell(
                            label = strings.handlingLabel,
                            value = "${bus.specs.handlingScoreOutOf10}/10",
                            modifier = Modifier.weight(1f)
                        )
                    }

                    Text(
                        text = "${strings.handlingLabel}: ${if (isBangla) bus.specs.handlingNoteBn else bus.specs.handlingNoteEn}",
                        style = MaterialTheme.typography.bodySmall,
                        color = TextSecondary
                    )
                    Text(
                        text = strings.estimatedStatsNote,
                        style = MaterialTheme.typography.labelSmall,
                        color = GoldCoin
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedButton(
                            onClick = { showDetailsDialog = false },
                            modifier = Modifier.testTag("details_close_button")
                        ) {
                            Text(strings.back, color = TextPrimary)
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        if (!isOwned) {
                            Button(
                                onClick = {
                                    showDetailsDialog = false
                                    busPendingConfirmation = bus
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                modifier = Modifier.testTag("details_buy_button")
                            ) {
                                Text("${strings.buyNow} (${numberFmt.format(bus.price)})")
                            }
                        } else {
                            Button(
                                onClick = { showDetailsDialog = false },
                                colors = ButtonDefaults.buttonColors(containerColor = BangladeshEmerald)
                            ) {
                                Text(strings.ownedLabel)
                            }
                        }
                    }
                }
            }
        }
    }

    // Purchase Confirmation Dialog
    val pendingBus = busPendingConfirmation
    if (pendingBus != null) {
        val isDiamond = pendingBus.currency == CurrencyType.DIAMONDS
        val unitLabel = if (isDiamond) strings.diamondsLabel else strings.coinsLabel
        val availableBalance = if (isDiamond) wallet.diamonds else wallet.coins
        val hasEnough = availableBalance >= pendingBus.price

        AlertDialog(
            onDismissRequest = { busPendingConfirmation = null },
            containerColor = PanelNavy,
            title = {
                Text(strings.confirmPurchaseTitle, color = TextPrimary)
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${pendingBus.operatorName} — ${pendingBus.modelName}",
                        style = MaterialTheme.typography.titleMedium,
                        color = SkyGlow
                    )
                    SpecRow(strings.priceLabel, "${numberFmt.format(pendingBus.price)} $unitLabel")
                    SpecRow(strings.balanceLabel, "${numberFmt.format(availableBalance)} $unitLabel")

                    if (!hasEnough) {
                        Text(
                            text = "${strings.insufficientFundsMsg} (${numberFmt.format(availableBalance)} < ${numberFmt.format(pendingBus.price)})",
                            style = MaterialTheme.typography.bodyMedium,
                            color = ErrorCoral
                        )
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        busPendingConfirmation = null
                        onPurchaseBus(pendingBus.id)
                    },
                    colors = ButtonDefaults.buttonColors(
                        containerColor = if (hasEnough) BangladeshEmerald else ErrorCoral
                    ),
                    modifier = Modifier.testTag("confirm_buy_button")
                ) {
                    Text(strings.confirmBuy, color = Color.White)
                }
            },
            dismissButton = {
                OutlinedButton(
                    onClick = { busPendingConfirmation = null },
                    modifier = Modifier.testTag("cancel_buy_button")
                ) {
                    Text(strings.cancel, color = TextPrimary)
                }
            }
        )
    }
}

@Composable
private fun ShopBusListCard(
    bus: BusModel,
    isOwned: Boolean,
    isSelected: Boolean,
    isBangla: Boolean,
    strings: LocalizedStrings,
    formattedPrice: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = if (isSelected) ElevatedSteel else PanelNavy.copy(alpha = 0.90f),
        border = BorderStroke(
            width = if (isSelected) 1.8.dp else 1.dp,
            color = if (isSelected) SkyGlow else BorderBlue
        ),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("shop_bus_card_${bus.id}")
    ) {
        Row(
            modifier = Modifier.padding(10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            // Livery color swatch badge
            Column(
                modifier = Modifier
                    .width(10.dp)
                    .height(44.dp)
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
                    text = "${if (isBangla) bus.specs.acTypeBn else bus.specs.acTypeEn} • ${bus.specs.passengerCapacity} ${strings.seatsUnit}",
                    style = MaterialTheme.typography.labelSmall,
                    color = TextSecondary,
                    maxLines = 1
                )

                Spacer(modifier = Modifier.height(4.dp))

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    val isDiamond = bus.currency == CurrencyType.DIAMONDS
                    Icon(
                        imageVector = if (isDiamond) Icons.Filled.Diamond else Icons.Filled.MonetizationOn,
                        contentDescription = null,
                        tint = if (isDiamond) DiamondCyan else GoldCoin,
                        modifier = Modifier.size(15.dp)
                    )
                    Text(
                        text = "$formattedPrice ${if (isDiamond) strings.diamondsLabel else strings.coinsLabel}",
                        style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.sp),
                        color = if (isDiamond) DiamondCyan else GoldCoin,
                        maxLines = 1
                    )
                }
            }

            Surface(
                shape = RoundedCornerShape(8.dp),
                color = if (isOwned) BangladeshEmerald.copy(alpha = 0.22f) else DeepNavy.copy(alpha = 0.72f),
                border = BorderStroke(
                    1.dp,
                    if (isOwned) BangladeshEmerald else BorderBlue.copy(alpha = 0.6f)
                )
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 7.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Icon(
                        imageVector = if (isOwned) Icons.Filled.CheckCircle else Icons.Filled.Lock,
                        contentDescription = null,
                        tint = if (isOwned) SuccessMint else TextSecondary,
                        modifier = Modifier.size(13.dp)
                    )
                    Text(
                        text = if (isOwned) strings.ownedLabel else strings.lockedLabel,
                        style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                        color = if (isOwned) SuccessMint else TextSecondary,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
private fun CompactSpecCell(
    label: String,
    value: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = DeepNavy.copy(alpha = 0.72f),
        border = BorderStroke(1.dp, BorderBlue.copy(alpha = 0.55f)),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                color = TextSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
            Text(
                text = value,
                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                color = TextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun SpecRow(label: String, value: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = TextSecondary
        )
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
            color = TextPrimary
        )
    }
}
