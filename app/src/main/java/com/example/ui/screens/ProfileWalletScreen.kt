package com.example.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Diamond
import androidx.compose.material.icons.filled.MonetizationOn
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.core.localization.LocalizedStrings
import com.example.core.model.AppLanguage
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.PlayerProfile
import com.example.core.model.WalletBalance
import com.example.ui.components.GameBackdrop
import com.example.ui.components.TopHudBar
import com.example.ui.components.avatarIconFor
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
fun ProfileWalletScreen(
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    strings: LocalizedStrings,
    transactionBanner: TransactionBanner?,
    onBack: () -> Unit,
    onToggleMute: () -> Unit,
    onUpdateName: (String) -> Unit,
    onSelectAvatar: (String) -> Unit,
    onAddXp: (Int) -> Unit,
    onAddCoins: (Long) -> Unit,
    onSpendCoins: (Long) -> Unit,
    onAddDiamonds: (Long) -> Unit,
    onSpendDiamonds: (Long) -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    var nameInput by remember(profile.playerName) { mutableStateOf(profile.playerName) }

    GameBackdrop(modifier = modifier, dimAlpha = 0.80f) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            TopHudBar(
                currentScreen = GameScreen.PROFILE_WALLET,
                profile = profile,
                wallet = wallet,
                isMuted = settings.isMuted,
                strings = strings,
                onBackClick = onBack,
                onSettingsClick = {},
                onToggleMute = onToggleMute,
                onOpenWalletOrProfile = {}
            )

            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Left: Player Profile Management
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = PanelNavy.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, BorderBlue),
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(16.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            text = strings.profileAndWallet,
                            style = MaterialTheme.typography.titleLarge,
                            color = TextPrimary
                        )

                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = nameInput,
                                onValueChange = { nameInput = it },
                                label = { Text(strings.playerNameLabel) },
                                singleLine = true,
                                modifier = Modifier
                                    .weight(1f)
                                    .testTag("profile_name_input")
                            )
                            Button(
                                onClick = { onUpdateName(nameInput) },
                                colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("profile_save_name_button")
                            ) {
                                Text(strings.saveName)
                            }
                        }

                        Text(
                            text = strings.selectAvatar,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            PlayerProfile.AVAILABLE_AVATARS.forEach { avatar ->
                                val selected = profile.avatarId == avatar.id
                                val avatarLabel = if (settings.language == AppLanguage.BANGLA) {
                                    avatar.labelBn
                                } else {
                                    avatar.labelEn
                                }
                                Surface(
                                    onClick = { onSelectAvatar(avatar.id) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (selected) AzurePrimary else ElevatedSteel,
                                    border = BorderStroke(1.dp, if (selected) SkyGlow else BorderBlue),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(54.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("avatar_${avatar.id}")
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxSize().padding(4.dp),
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        verticalArrangement = Arrangement.Center
                                    ) {
                                        Icon(
                                            imageVector = avatarIconFor(avatar.id),
                                            contentDescription = avatarLabel,
                                            tint = TextPrimary,
                                            modifier = Modifier.size(20.dp)
                                        )
                                        Text(
                                            text = avatarLabel,
                                            style = MaterialTheme.typography.labelSmall,
                                            color = TextPrimary,
                                            maxLines = 1
                                        )
                                    }
                                }
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column {
                                Text(
                                    text = "${strings.levelLabel} ${profile.level}",
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = GoldCoin
                                )
                                Text(
                                    text = "${strings.xpLabel}: ${profile.experiencePoints} / ${profile.xpForNextLevel}",
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextSecondary
                                )
                            }
                            Button(
                                onClick = { onAddXp(250) },
                                colors = ButtonDefaults.buttonColors(containerColor = BangladeshEmerald),
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("profile_add_xp_button")
                            ) {
                                Text(strings.gainTestXp)
                            }
                        }

                        LinearProgressIndicator(
                            progress = { profile.levelProgressFraction },
                            color = BangladeshEmerald,
                            trackColor = DeepNavy,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(8.dp)
                        )
                    }
                }

                // Right: Wallet Management & Validation Console
                Surface(
                    shape = RoundedCornerShape(16.dp),
                    color = PanelNavy.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, BorderBlue),
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxSize()
                            .verticalScroll(rememberScrollState())
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = strings.walletCoreConsole,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            BalanceTile(
                                icon = Icons.Filled.MonetizationOn,
                                tint = GoldCoin,
                                label = strings.coinsLabel,
                                value = NumberFormat.getNumberInstance(Locale.US).format(wallet.coins),
                                modifier = Modifier.weight(1f)
                            )
                            BalanceTile(
                                icon = Icons.Filled.Diamond,
                                tint = DiamondCyan,
                                label = strings.diamondsLabel,
                                value = NumberFormat.getNumberInstance(Locale.US).format(wallet.diamonds),
                                modifier = Modifier.weight(1f)
                            )
                        }

                        if (transactionBanner != null) {
                            val bannerColor = if (transactionBanner.isError) ErrorCoral else SuccessMint
                            Surface(
                                shape = RoundedCornerShape(10.dp),
                                color = bannerColor.copy(alpha = 0.14f),
                                border = BorderStroke(1.dp, bannerColor),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .testTag("wallet_feedback_banner")
                            ) {
                                Text(
                                    text = transactionBanner.message,
                                    style = MaterialTheme.typography.labelLarge,
                                    color = bannerColor,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                )
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = { onAddCoins(1000L) },
                                colors = ButtonDefaults.buttonColors(containerColor = BangladeshEmerald),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("wallet_add_coins_button")
                            ) {
                                Text(strings.addCoins, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { onSpendCoins(1000L) },
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("wallet_spend_coins_button")
                            ) {
                                Text(strings.spendCoins, color = TextPrimary, maxLines = 1)
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = { onAddDiamonds(10L) },
                                colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("wallet_add_diamonds_button")
                            ) {
                                Text(strings.addDiamonds, maxLines = 1)
                            }
                            OutlinedButton(
                                onClick = { onSpendDiamonds(10L) },
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("wallet_spend_diamonds_button")
                            ) {
                                Text(strings.spendDiamonds, color = TextPrimary, maxLines = 1)
                            }
                        }

                        OutlinedButton(
                            onClick = { onSpendCoins(999_999_999L) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(48.dp)
                                .testTag("wallet_test_invalid_spend_button")
                        ) {
                            Text(
                                text = "Test Over-Budget Spend (-999,999,999)",
                                color = ErrorCoral,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun BalanceTile(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    tint: androidx.compose.ui.graphics.Color,
    label: String,
    value: String,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = ElevatedSteel,
        border = BorderStroke(1.dp, BorderBlue),
        modifier = modifier
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(imageVector = icon, contentDescription = label, tint = tint, modifier = Modifier.size(24.dp))
            Column {
                Text(text = label, style = MaterialTheme.typography.labelSmall, color = TextSecondary)
                Text(
                    text = value,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = TextPrimary
                )
            }
        }
    }
}
