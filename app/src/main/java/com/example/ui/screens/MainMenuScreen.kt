package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ExitToApp
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.CardGiftcard
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.DirectionsBus
import androidx.compose.material.icons.filled.DirectionsCar
import androidx.compose.material.icons.filled.DoubleArrow
import androidx.compose.material.icons.filled.EmojiEvents
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.example.R
import com.example.core.localization.LocalizedStrings
import com.example.core.model.BootState
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.PlayerProfile
import com.example.core.model.WalletBalance
import com.example.ui.components.avatarIconFor
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BangladeshRed
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.DiamondCyan
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.TextPrimary
import java.text.NumberFormat
import java.util.Locale

private data class LobbyMenuItem(
    val label: String,
    val icon: ImageVector,
    val testTag: String,
    val showNotificationDot: Boolean = false,
    val onClick: () -> Unit
)

private val LobbyNavyTop = Color(0xFF10325E)
private val LobbyNavyBottom = Color(0xFF071B36)
private val LobbyBorderBlue = Color(0xFF4CA3FF)
private val LobbyYellowTop = Color(0xFFFFEA3A)
private val LobbyYellowBottom = Color(0xFFFFAA00)
private val LobbyStartBorder = Color(0xFFE65100)

@Composable
fun MainMenuScreen(
    bootState: BootState,
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    strings: LocalizedStrings,
    onNavigate: (GameScreen) -> Unit,
    onToggleMute: () -> Unit,
    onExitRequest: () -> Unit,
    modifier: Modifier = Modifier
) {
    val leftMenuItems = listOf(
        LobbyMenuItem(strings.garage, Icons.Filled.DirectionsBus, "menu_garage") {
            onNavigate(GameScreen.GARAGE)
        },
        LobbyMenuItem(strings.routeSelect, Icons.Filled.Map, "menu_route_select") {
            onNavigate(GameScreen.ROUTE_SELECT)
        },
        LobbyMenuItem(strings.shop, Icons.Filled.ShoppingCart, "menu_shop") {
            onNavigate(GameScreen.SHOP)
        },
        LobbyMenuItem(strings.achievements, Icons.Filled.EmojiEvents, "menu_achievements") {
            onNavigate(GameScreen.ACHIEVEMENTS)
        },
        LobbyMenuItem(strings.statistics, Icons.Filled.BarChart, "menu_statistics") {
            onNavigate(GameScreen.STATISTICS)
        },
        LobbyMenuItem(strings.dailyReward, Icons.Filled.CardGiftcard, "menu_daily_reward", showNotificationDot = true) {
            onNavigate(GameScreen.DAILY_REWARD)
        },
        LobbyMenuItem(strings.exit, Icons.AutoMirrored.Filled.ExitToApp, "menu_exit") {
            onExitRequest()
        }
    )

    Box(modifier = modifier.fillMaxSize().background(DeepNavy)) {
        // Full-screen vivid Dhaka Bus Terminal 3D scene without dark overlay covering the bus
        Image(
            painter = painterResource(id = R.drawable.img_dhaka_terminal_lobby),
            contentDescription = strings.gameTitle,
            contentScale = ContentScale.Crop,
            modifier = Modifier
                .fillMaxSize()
                .zIndex(0f)
        )

        // Very subtle top & bottom edge gradient only for HUD legibility; center bus stays 100% vivid
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(84.dp)
                .align(Alignment.TopCenter)
                .zIndex(0f)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Black.copy(alpha = 0.42f),
                            Color.Transparent
                        )
                    )
                )
        )
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp)
                .align(Alignment.BottomCenter)
                .zIndex(0f)
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            Color.Transparent,
                            Color.Black.copy(alpha = 0.48f)
                        )
                    )
                )
        )

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .zIndex(1f)
                .safeDrawingPadding()
                .padding(horizontal = 12.dp, vertical = 6.dp)
        ) {
            val isCompactLandscape = maxHeight < 440.dp
            val leftRailWidth = if (maxWidth < 860.dp) 176.dp else 198.dp
            val rightRailWidth = if (maxWidth < 860.dp) 174.dp else 194.dp

            // TOP-RIGHT HUD: Coins + Diamonds + Profile/Level + Settings Button
            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .zIndex(3f)
                    .padding(top = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                LobbyCurrencyPill(
                    icon = Icons.Filled.MonetizationOn,
                    iconTint = GoldCoin,
                    amountText = NumberFormat.getNumberInstance(Locale.US).format(wallet.coins),
                    contentDescription = "${strings.coinsLabel}: ${wallet.coins}",
                    testTag = "hud_coins_pill",
                    onClick = { onNavigate(GameScreen.PROFILE_WALLET) }
                )

                LobbyCurrencyPill(
                    icon = Icons.Filled.Diamond,
                    iconTint = DiamondCyan,
                    amountText = NumberFormat.getNumberInstance(Locale.US).format(wallet.diamonds),
                    contentDescription = "${strings.diamondsLabel}: ${wallet.diamonds}",
                    testTag = "hud_diamonds_pill",
                    onClick = { onNavigate(GameScreen.PROFILE_WALLET) }
                )

                LobbyProfileCard(
                    profile = profile,
                    strings = strings,
                    onClick = { onNavigate(GameScreen.PROFILE_WALLET) }
                )

                Surface(
                    onClick = { onNavigate(GameScreen.SETTINGS) },
                    shape = RoundedCornerShape(10.dp),
                    color = LobbyNavyBottom.copy(alpha = 0.88f),
                    border = BorderStroke(1.5.dp, LobbyBorderBlue.copy(alpha = 0.85f)),
                    modifier = Modifier
                        .size(44.dp)
                        .minimumInteractiveComponentSize()
                        .testTag("hud_settings_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Filled.Settings,
                            contentDescription = strings.settings,
                            tint = Color.White,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
            }

            // LEFT COLUMN: Upper-Left Game Logo + 7 Left Side Menu Buttons
            Column(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .zIndex(2f)
                    .fillMaxHeight()
                    .padding(bottom = if (isCompactLandscape) 32.dp else 38.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                LobbyBrandLogo(
                    strings = strings,
                    compact = isCompactLandscape
                )

                Spacer(modifier = Modifier.height(if (isCompactLandscape) 2.dp else 12.dp))

                val menuScrollState = rememberScrollState()
                Column(
                    modifier = Modifier
                        .width(leftRailWidth)
                        .weight(1f, fill = false)
                        .verticalScroll(menuScrollState),
                    verticalArrangement = Arrangement.spacedBy(if (isCompactLandscape) 2.dp else 6.dp)
                ) {
                    leftMenuItems.forEach { item ->
                        LobbyMenuButton(
                            item = item,
                            compact = isCompactLandscape
                        )
                    }
                }
            }

            // RIGHT SIDE: Next Trip Panel
            Column(
                modifier = Modifier
                    .align(Alignment.CenterEnd)
                    .zIndex(2f)
                    .width(rightRailWidth)
                    .padding(top = if (isCompactLandscape) 48.dp else 56.dp, bottom = if (isCompactLandscape) 52.dp else 66.dp),
                horizontalAlignment = Alignment.End
            ) {
                if (bootState is BootState.Ready && bootState.recoveredFromCorruption) {
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = LobbyNavyBottom.copy(alpha = 0.92f),
                        border = BorderStroke(1.dp, GoldCoin),
                        modifier = Modifier.padding(bottom = 6.dp)
                    ) {
                        Text(
                            text = strings.recoveredSaveNotice,
                            style = MaterialTheme.typography.labelSmall,
                            color = GoldCoin,
                            maxLines = 2,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                }

                NextTripPanel(
                    strings = strings,
                    compact = isCompactLandscape,
                    onClick = { onNavigate(GameScreen.ROUTE_SELECT) }
                )
            }

            // BOTTOM-LEFT: Safety Ticker Banner
            SafetyTickerBanner(
                message = strings.tickerMessage,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .zIndex(1f)
            )

            // BOTTOM-CENTER: Exact Developer Branding ("Powered by: Safiyan's Creation")
            Surface(
                shape = RoundedCornerShape(8.dp),
                color = Color(0xFF07162B).copy(alpha = 0.86f),
                border = BorderStroke(1.dp, BangladeshEmerald.copy(alpha = 0.75f)),
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .zIndex(1f)
                    .padding(bottom = 2.dp)
            ) {
                Text(
                    text = strings.developerBranding,
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 0.3.sp
                    ),
                    color = GoldCoin,
                    maxLines = 1,
                    modifier = Modifier
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                        .testTag("developer_branding_text")
                )
            }

            // BOTTOM-RIGHT: Large Yellow START Button
            YellowStartButton(
                label = strings.startButton,
                compact = isCompactLandscape,
                onClick = { onNavigate(GameScreen.ROUTE_SELECT) },
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .zIndex(3f)
            )
        }
    }
}

@Composable
private fun LobbyBrandLogo(
    strings: LocalizedStrings,
    compact: Boolean
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.testTag("lobby_brand_logo")
    ) {
        Surface(
            shape = CircleShape,
            color = LobbyNavyBottom.copy(alpha = 0.88f),
            border = BorderStroke(2.dp, BangladeshEmerald),
            modifier = Modifier
                .size(if (compact) 46.dp else 58.dp)
                .shadow(6.dp, CircleShape)
        ) {
            Image(
                painter = painterResource(id = R.drawable.ic_launcher_art),
                contentDescription = strings.gameTitle,
                modifier = Modifier
                    .fillMaxSize()
                    .clip(CircleShape)
            )
        }

        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = "BD ",
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontSize = if (compact) 21.sp else 27.sp,
                        fontWeight = FontWeight.ExtraBold,
                        shadow = Shadow(
                            color = Color.Black.copy(alpha = 0.90f),
                            offset = Offset(2f, 2f),
                            blurRadius = 6f
                        )
                    ),
                    color = Color(0xFF15F06C),
                    maxLines = 1
                )
                Text(
                    text = "BUS SIMULATOR",
                    style = MaterialTheme.typography.headlineMedium.copy(
                        fontSize = if (compact) 20.sp else 26.sp,
                        fontWeight = FontWeight.ExtraBold,
                        shadow = Shadow(
                            color = Color.Black.copy(alpha = 0.92f),
                            offset = Offset(2f, 2f),
                            blurRadius = 6f
                        )
                    ),
                    color = Color(0xFFFFD829),
                    maxLines = 1
                )
            }

            Surface(
                shape = RoundedCornerShape(6.dp),
                color = BangladeshRed,
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.45f)),
                modifier = Modifier.shadow(4.dp, RoundedCornerShape(6.dp))
            ) {
                Text(
                    text = strings.gameSubtitle,
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontSize = if (compact) 11.sp else 13.sp,
                        fontWeight = FontWeight.Bold,
                        fontStyle = FontStyle.Italic
                    ),
                    color = Color.White,
                    maxLines = 1,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 2.dp)
                )
            }
        }
    }
}

@Composable
private fun LobbyMenuButton(
    item: LobbyMenuItem,
    compact: Boolean
) {
    Box(modifier = Modifier.fillMaxWidth()) {
        Surface(
            onClick = item.onClick,
            shape = RoundedCornerShape(8.dp),
            color = Color.Transparent,
            border = BorderStroke(1.3.dp, LobbyBorderBlue.copy(alpha = 0.85f)),
            modifier = Modifier
                .fillMaxWidth()
                .height(if (compact) 32.dp else 48.dp)
                .shadow(4.dp, RoundedCornerShape(8.dp))
                .testTag(item.testTag)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                LobbyNavyTop.copy(alpha = 0.94f),
                                LobbyNavyBottom.copy(alpha = 0.95f)
                            )
                        )
                    )
                    .padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Icon(
                    imageVector = item.icon,
                    contentDescription = item.label,
                    tint = Color.White,
                    modifier = Modifier.size(if (compact) 18.dp else 20.dp)
                )
                Text(
                    text = item.label,
                    style = MaterialTheme.typography.titleMedium.copy(
                        fontSize = if (compact) 13.sp else 15.sp,
                        fontWeight = FontWeight.SemiBold
                    ),
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (item.showNotificationDot) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .offset(x = 3.dp, y = (-3).dp)
                    .size(16.dp)
                    .clip(CircleShape)
                    .background(BangladeshRed),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = "!",
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontSize = 10.sp,
                        fontWeight = FontWeight.ExtraBold
                    ),
                    color = Color.White
                )
            }
        }
    }
}

@Composable
private fun LobbyCurrencyPill(
    icon: ImageVector,
    iconTint: Color,
    amountText: String,
    contentDescription: String,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(9.dp),
        color = Color.Transparent,
        border = BorderStroke(1.3.dp, LobbyBorderBlue.copy(alpha = 0.85f)),
        modifier = Modifier
            .height(42.dp)
            .minimumInteractiveComponentSize()
            .shadow(4.dp, RoundedCornerShape(9.dp))
            .testTag(testTag)
    ) {
        Row(
            modifier = Modifier
                .background(
                    Brush.verticalGradient(
                        listOf(LobbyNavyTop.copy(alpha = 0.94f), LobbyNavyBottom.copy(alpha = 0.96f))
                    )
                )
                .padding(start = 8.dp, end = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = iconTint,
                modifier = Modifier.size(18.dp)
            )
            Text(
                text = amountText,
                style = MaterialTheme.typography.titleMedium.copy(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                ),
                color = Color.White,
                maxLines = 1
            )
            Box(
                modifier = Modifier
                    .size(22.dp)
                    .clip(RoundedCornerShape(5.dp))
                    .background(BangladeshEmerald),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(15.dp)
                )
            }
        }
    }
}

@Composable
private fun LobbyProfileCard(
    profile: PlayerProfile,
    strings: LocalizedStrings,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(9.dp),
        color = Color.Transparent,
        border = BorderStroke(1.3.dp, LobbyBorderBlue.copy(alpha = 0.85f)),
        modifier = Modifier
            .height(44.dp)
            .minimumInteractiveComponentSize()
            .shadow(4.dp, RoundedCornerShape(9.dp))
            .testTag("hud_profile_card")
    ) {
        Row(
            modifier = Modifier
                .background(
                    Brush.verticalGradient(
                        listOf(LobbyNavyTop.copy(alpha = 0.94f), LobbyNavyBottom.copy(alpha = 0.96f))
                    )
                )
                .padding(horizontal = 8.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(30.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.linearGradient(listOf(AzurePrimary, LobbyNavyBottom))
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = avatarIconFor(profile.avatarId),
                    contentDescription = profile.playerName,
                    tint = Color.White,
                    modifier = Modifier.size(18.dp)
                )
            }

            Column(verticalArrangement = Arrangement.Center) {
                Text(
                    text = profile.playerName,
                    style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.sp),
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = "${strings.levelLabel}: ${profile.level}",
                    style = MaterialTheme.typography.labelSmall.copy(fontSize = 10.sp),
                    color = GoldCoin,
                    maxLines = 1
                )
                Spacer(modifier = Modifier.height(2.dp))
                Box(
                    modifier = Modifier
                        .width(74.dp)
                        .height(4.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(DeepNavy)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(profile.levelProgressFraction.coerceAtLeast(0.08f))
                            .clip(RoundedCornerShape(2.dp))
                            .background(GoldCoin)
                    )
                }
            }
        }
    }
}

@Composable
private fun NextTripPanel(
    strings: LocalizedStrings,
    compact: Boolean,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = Color.Transparent,
        border = BorderStroke(1.5.dp, LobbyBorderBlue),
        modifier = Modifier
            .fillMaxWidth()
            .shadow(6.dp, RoundedCornerShape(12.dp))
            .testTag("lobby_next_trip_card")
    ) {
        Column(
            modifier = Modifier
                .background(
                    Brush.verticalGradient(
                        listOf(LobbyNavyTop.copy(alpha = 0.93f), LobbyNavyBottom.copy(alpha = 0.96f))
                    )
                )
                .padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.DirectionsBus,
                    contentDescription = strings.nextTrip,
                    tint = Color.White,
                    modifier = Modifier.size(16.dp)
                )
                Text(
                    text = strings.nextTrip,
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                    color = Color.White,
                    maxLines = 1
                )
            }

            Image(
                painter = painterResource(id = R.drawable.img_route_dhaka_khulna),
                contentDescription = strings.nextTripRoute,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(if (compact) 56.dp else 72.dp)
                    .clip(RoundedCornerShape(8.dp))
            )

            Text(
                text = strings.nextTripRoute,
                style = MaterialTheme.typography.labelLarge.copy(
                    fontWeight = FontWeight.Bold,
                    fontSize = if (compact) 12.sp else 13.sp
                ),
                color = Color.White,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Filled.MonetizationOn,
                        contentDescription = strings.coinsLabel,
                        tint = GoldCoin,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = strings.nextTripReward,
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                        color = Color.White,
                        maxLines = 1
                    )
                }

                Icon(
                    imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                    contentDescription = strings.routeSelect,
                    tint = Color(0xFF22E568),
                    modifier = Modifier.size(22.dp)
                )
            }
        }
    }
}

@Composable
private fun YellowStartButton(
    label: String,
    compact: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = Color.Transparent,
        border = BorderStroke(2.dp, LobbyStartBorder),
        modifier = modifier
            .height(if (compact) 48.dp else 56.dp)
            .minimumInteractiveComponentSize()
            .shadow(8.dp, RoundedCornerShape(12.dp))
            .testTag("lobby_start_button")
    ) {
        Row(
            modifier = Modifier
                .background(
                    Brush.verticalGradient(listOf(LobbyYellowTop, LobbyYellowBottom))
                )
                .padding(horizontal = if (compact) 18.dp else 24.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(if (compact) 28.dp else 32.dp)
                    .clip(CircleShape)
                    .background(Color(0xFF141414)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.DirectionsCar,
                    contentDescription = null,
                    tint = LobbyYellowTop,
                    modifier = Modifier.size(18.dp)
                )
            }
            Text(
                text = label,
                style = MaterialTheme.typography.headlineMedium.copy(
                    fontSize = if (compact) 20.sp else 24.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 0.8.sp
                ),
                color = Color(0xFF111111),
                maxLines = 1
            )
            Icon(
                imageVector = Icons.Filled.DoubleArrow,
                contentDescription = null,
                tint = Color(0xFF111111),
                modifier = Modifier.size(22.dp)
            )
        }
    }
}

@Composable
private fun SafetyTickerBanner(
    message: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = Color(0xFF0A1424).copy(alpha = 0.90f),
        border = BorderStroke(1.dp, GoldCoin.copy(alpha = 0.55f)),
        modifier = modifier
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                modifier = Modifier.padding(start = 10.dp, end = 8.dp, top = 5.dp, bottom = 5.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Icon(
                    imageVector = Icons.Filled.Campaign,
                    contentDescription = null,
                    tint = GoldCoin,
                    modifier = Modifier.size(16.dp)
                )
                Text(
                    text = message,
                    style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.sp),
                    color = TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }

            // Yellow hazard stripe accent matching reference ticker bar
            Canvas(
                modifier = Modifier
                    .width(24.dp)
                    .height(26.dp)
            ) {
                val stripeW = 6.dp.toPx()
                drawLine(
                    color = GoldCoin,
                    start = Offset(stripeW * 0.5f, size.height),
                    end = Offset(stripeW * 1.8f, 0f),
                    strokeWidth = stripeW
                )
                drawLine(
                    color = GoldCoin,
                    start = Offset(stripeW * 2.2f, size.height),
                    end = Offset(stripeW * 3.5f, 0f),
                    strokeWidth = stripeW
                )
            }
        }
    }
}
