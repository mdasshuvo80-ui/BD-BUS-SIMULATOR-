package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.VolumeOff
import androidx.compose.material.icons.automirrored.filled.VolumeUp
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.DirectionsBus
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.core.localization.LocalizedStrings
import com.example.core.model.GameScreen
import com.example.core.model.PlayerProfile
import com.example.core.model.WalletBalance
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.DiamondCyan
import com.example.ui.theme.ElevatedSteel
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import java.text.NumberFormat
import java.util.Locale

@Composable
fun TopHudBar(
    currentScreen: GameScreen,
    profile: PlayerProfile,
    wallet: WalletBalance,
    isMuted: Boolean,
    strings: LocalizedStrings,
    onBackClick: () -> Unit,
    onSettingsClick: () -> Unit,
    onToggleMute: () -> Unit,
    onOpenWalletOrProfile: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        // Left cluster: Back / Settings + Mute + Screen label
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (currentScreen == GameScreen.MAIN_MENU) {
                HudIconButton(
                    icon = Icons.Filled.Settings,
                    contentDescription = strings.settings,
                    testTag = "hud_settings_button",
                    onClick = onSettingsClick
                )
            } else {
                Surface(
                    onClick = onBackClick,
                    shape = RoundedCornerShape(12.dp),
                    color = PanelNavy.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, BorderBlue),
                    modifier = Modifier
                        .height(48.dp)
                        .minimumInteractiveComponentSize()
                        .testTag("nav_back_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = strings.back,
                            tint = TextPrimary,
                            modifier = Modifier.size(20.dp)
                        )
                        Text(
                            text = strings.back,
                            style = MaterialTheme.typography.labelLarge,
                            color = TextPrimary,
                            maxLines = 1
                        )
                    }
                }
            }

            HudIconButton(
                icon = if (isMuted) Icons.AutoMirrored.Filled.VolumeOff else Icons.AutoMirrored.Filled.VolumeUp,
                contentDescription = strings.muteAllAudio,
                testTag = "hud_mute_button",
                tint = if (isMuted) MaterialTheme.colorScheme.error else TextPrimary,
                onClick = onToggleMute
            )

            if (currentScreen != GameScreen.MAIN_MENU) {
                Surface(
                    shape = RoundedCornerShape(10.dp),
                    color = ElevatedSteel.copy(alpha = 0.72f),
                    border = BorderStroke(1.dp, BorderBlue.copy(alpha = 0.6f))
                ) {
                    Text(
                        text = strings.titleForScreen(currentScreen),
                        style = MaterialTheme.typography.titleMedium,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }
        }

        // Right cluster: Coins + Diamonds + Profile Card
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            CurrencyPill(
                icon = Icons.Filled.MonetizationOn,
                iconTint = GoldCoin,
                amountText = NumberFormat.getNumberInstance(Locale.US).format(wallet.coins),
                contentDescription = "${strings.coinsLabel}: ${wallet.coins}",
                testTag = "hud_coins_pill",
                onClick = onOpenWalletOrProfile
            )

            CurrencyPill(
                icon = Icons.Filled.Diamond,
                iconTint = DiamondCyan,
                amountText = NumberFormat.getNumberInstance(Locale.US).format(wallet.diamonds),
                contentDescription = "${strings.diamondsLabel}: ${wallet.diamonds}",
                testTag = "hud_diamonds_pill",
                onClick = onOpenWalletOrProfile
            )

            ProfileHudCard(
                profile = profile,
                strings = strings,
                onClick = onOpenWalletOrProfile
            )
        }
    }
}

@Composable
private fun HudIconButton(
    icon: ImageVector,
    contentDescription: String,
    testTag: String,
    tint: Color = TextPrimary,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = PanelNavy.copy(alpha = 0.92f),
        border = BorderStroke(1.dp, BorderBlue),
        modifier = Modifier
            .size(48.dp)
            .minimumInteractiveComponentSize()
            .testTag(testTag)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = tint,
                modifier = Modifier.size(22.dp)
            )
        }
    }
}

@Composable
private fun CurrencyPill(
    icon: ImageVector,
    iconTint: Color,
    amountText: String,
    contentDescription: String,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = PanelNavy.copy(alpha = 0.92f),
        border = BorderStroke(1.dp, BorderBlue),
        modifier = Modifier
            .height(48.dp)
            .minimumInteractiveComponentSize()
            .testTag(testTag)
    ) {
        Row(
            modifier = Modifier.padding(start = 10.dp, end = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = iconTint,
                modifier = Modifier.size(20.dp)
            )
            Text(
                text = amountText,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                color = TextPrimary,
                maxLines = 1
            )
            Box(
                modifier = Modifier
                    .size(26.dp)
                    .clip(RoundedCornerShape(7.dp))
                    .background(BangladeshEmerald),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Filled.Add,
                    contentDescription = null,
                    tint = Color.White,
                    modifier = Modifier.size(16.dp)
                )
            }
        }
    }
}

@Composable
fun ProfileHudCard(
    profile: PlayerProfile,
    strings: LocalizedStrings,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(12.dp),
        color = PanelNavy.copy(alpha = 0.94f),
        border = BorderStroke(1.dp, BorderBlue),
        modifier = modifier
            .height(48.dp)
            .minimumInteractiveComponentSize()
            .testTag("hud_profile_card")
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.linearGradient(
                            colors = listOf(AzurePrimary, ElevatedSteel)
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = avatarIconFor(profile.avatarId),
                    contentDescription = profile.playerName,
                    tint = Color.White,
                    modifier = Modifier.size(20.dp)
                )
            }

            Column(
                verticalArrangement = Arrangement.Center
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = profile.playerName,
                        style = MaterialTheme.typography.labelLarge,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "${strings.levelLabel}: ${profile.level}",
                        style = MaterialTheme.typography.labelSmall,
                        color = GoldCoin,
                        maxLines = 1
                    )
                }
                Spacer(modifier = Modifier.height(3.dp))
                Box(
                    modifier = Modifier
                        .width(96.dp)
                        .height(5.dp)
                        .clip(RoundedCornerShape(3.dp))
                        .background(DeepNavy)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(profile.levelProgressFraction.coerceAtLeast(0.06f))
                            .clip(RoundedCornerShape(3.dp))
                            .background(BangladeshEmerald)
                    )
                }
            }
        }
    }
}

fun avatarIconFor(avatarId: String): ImageVector = when (avatarId) {
    "driver_express" -> Icons.Filled.DirectionsBus
    "driver_royal" -> Icons.Filled.Star
    "driver_night" -> Icons.Filled.Shield
    else -> Icons.Filled.Person
}
