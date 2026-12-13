package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DirectionsBus
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Traffic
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.core.localization.LocalizedStrings
import com.example.core.model.BusCatalog
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.PlayerProfile
import com.example.core.model.WalletBalance
import com.example.ui.components.GameBackdrop
import com.example.ui.components.TopHudBar
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.ElevatedSteel
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

private data class BangladeshRouteOption(
    val id: String,
    val title: String,
    val highwayCode: String,
    val distanceLabel: String,
    val rewardCoins: String
)

private val BD_ROUTES = listOf(
    BangladeshRouteOption(
        id = "dhaka_khulna",
        title = "Dhaka → Khulna",
        highwayCode = "N8 Padma Bridge Expressway",
        distanceLabel = "215 km",
        rewardCoins = "2,500"
    ),
    BangladeshRouteOption(
        id = "dhaka_chattogram",
        title = "Dhaka → Chattogram",
        highwayCode = "N1 Meghna-Cumilla Highway",
        distanceLabel = "248 km",
        rewardCoins = "3,100"
    ),
    BangladeshRouteOption(
        id = "dhaka_sylhet",
        title = "Dhaka → Sylhet",
        highwayCode = "N2 Bhairab-Habiganj Corridor",
        distanceLabel = "236 km",
        rewardCoins = "2,850"
    )
)

@Composable
fun RouteSelectScreen(
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    strings: LocalizedStrings,
    trafficDensity: String,
    onTrafficDensityChange: (String) -> Unit,
    onStartDrive: () -> Unit,
    onBack: () -> Unit,
    onToggleMute: () -> Unit,
    onOpenWalletOrProfile: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    var selectedRouteId by remember { mutableStateOf(BD_ROUTES.first().id) }
    val activeBus = remember(profile.activeBusId) {
        BusCatalog.findById(profile.activeBusId) ?: BusCatalog.allBuses.first()
    }

    GameBackdrop(modifier = modifier, dimAlpha = 0.82f) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            TopHudBar(
                currentScreen = GameScreen.ROUTE_SELECT,
                profile = profile,
                wallet = wallet,
                isMuted = settings.isMuted,
                strings = strings,
                onBackClick = onBack,
                onSettingsClick = {},
                onToggleMute = onToggleMute,
                onOpenWalletOrProfile = onOpenWalletOrProfile
            )

            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = PanelNavy.copy(alpha = 0.94f),
                    border = BorderStroke(1.2.dp, BorderBlue),
                    modifier = Modifier
                        .widthIn(max = 760.dp)
                        .fillMaxWidth()
                        .testTag("placeholder_card_route_select")
                ) {
                    Column(
                        modifier = Modifier
                            .verticalScroll(rememberScrollState())
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Map,
                                    contentDescription = strings.selectRouteTitle,
                                    tint = SkyGlow,
                                    modifier = Modifier.size(22.dp)
                                )
                                Column {
                                    Text(
                                        text = strings.selectRouteTitle,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                        color = TextPrimary
                                    )
                                    Text(
                                        text = strings.routeTrafficLabel,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = TextSecondary
                                    )
                                }
                            }

                            Surface(
                                shape = RoundedCornerShape(8.dp),
                                color = ElevatedSteel,
                                border = BorderStroke(1.dp, BorderBlue)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.DirectionsBus,
                                        contentDescription = activeBus.operatorName,
                                        tint = GoldCoin,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Text(
                                        text = activeBus.operatorName,
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                                        color = TextPrimary,
                                        maxLines = 1
                                    )
                                }
                            }
                        }

                        // 3 Bangladesh Highway Routes
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            BD_ROUTES.forEach { route ->
                                val selected = route.id == selectedRouteId
                                Surface(
                                    onClick = { selectedRouteId = route.id },
                                    shape = RoundedCornerShape(12.dp),
                                    color = if (selected) ElevatedSteel else DeepNavy.copy(alpha = 0.78f),
                                    border = BorderStroke(
                                        width = if (selected) 1.8.dp else 1.dp,
                                        color = if (selected) SkyGlow else BorderBlue.copy(alpha = 0.7f)
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .testTag("route_card_${route.id}")
                                ) {
                                    Column(
                                        modifier = Modifier.padding(10.dp),
                                        verticalArrangement = Arrangement.spacedBy(3.dp)
                                    ) {
                                        Text(
                                            text = route.title,
                                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                                            color = TextPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = route.highwayCode,
                                            style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                                            color = SkyGlow,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            text = "${route.distanceLabel} • +${route.rewardCoins} ${strings.coinsLabel}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = GoldCoin,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }

                        // AI Traffic Density Selector + Launch Actions
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.Traffic,
                                    contentDescription = strings.trafficDensityLabel,
                                    tint = GoldCoin,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = "${strings.trafficDensityLabel}:",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = TextSecondary
                                )
                                listOf(
                                    "low" to strings.densityLow,
                                    "medium" to strings.densityMedium,
                                    "high" to strings.densityHigh
                                ).forEach { (key, label) ->
                                    val selected = trafficDensity == key
                                    Surface(
                                        onClick = { onTrafficDensityChange(key) },
                                        shape = RoundedCornerShape(8.dp),
                                        color = if (selected) AzurePrimary else DeepNavy,
                                        border = BorderStroke(1.dp, if (selected) SkyGlow else BorderBlue),
                                        modifier = Modifier.testTag("route_density_$key")
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
                                            color = TextPrimary,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                        )
                                    }
                                }
                            }

                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                OutlinedButton(
                                    onClick = onBack,
                                    modifier = Modifier
                                        .height(46.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("placeholder_back_button")
                                ) {
                                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null)
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text(strings.back, color = TextPrimary)
                                }

                                Button(
                                    onClick = onStartDrive,
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = BangladeshEmerald,
                                        contentColor = Color.White
                                    ),
                                    modifier = Modifier
                                        .height(46.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("start_driving_button")
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.PlayArrow,
                                        contentDescription = strings.startDriving,
                                        modifier = Modifier.size(20.dp)
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Text(
                                        text = strings.startDriving,
                                        style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.ExtraBold)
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
