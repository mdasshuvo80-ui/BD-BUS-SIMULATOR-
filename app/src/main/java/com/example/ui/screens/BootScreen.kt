package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.core.localization.LocalizedStrings
import com.example.core.model.BootState
import com.example.ui.components.GameBackdrop
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BangladeshRed
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.ErrorCoral
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary

@Composable
fun BootScreen(
    bootState: BootState,
    strings: LocalizedStrings,
    onRetryBoot: () -> Unit,
    onResetSaveAndBoot: () -> Unit,
    modifier: Modifier = Modifier
) {
    GameBackdrop(modifier = modifier, dimAlpha = 0.78f) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(24.dp)
        ) {
            Column(
                modifier = Modifier.align(Alignment.Center),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    border = BorderStroke(2.dp, BangladeshEmerald),
                    color = PanelNavy
                ) {
                    Image(
                        painter = painterResource(id = R.drawable.ic_launcher_art),
                        contentDescription = strings.gameTitle,
                        modifier = Modifier
                            .size(96.dp)
                            .clip(CircleShape)
                    )
                }

                Text(
                    text = strings.gameTitle,
                    style = MaterialTheme.typography.headlineLarge,
                    color = TextPrimary
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(width = 18.dp, height = 4.dp)
                            .background(BangladeshEmerald, RoundedCornerShape(2.dp))
                    )
                    Text(
                        text = strings.gameSubtitle,
                        style = MaterialTheme.typography.titleMedium,
                        color = GoldCoin
                    )
                    Box(
                        modifier = Modifier
                            .size(width = 18.dp, height = 4.dp)
                            .background(BangladeshRed, RoundedCornerShape(2.dp))
                    )
                }

                Spacer(modifier = Modifier.height(6.dp))

                when (bootState) {
                    is BootState.Initializing -> {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = PanelNavy.copy(alpha = 0.90f),
                            border = BorderStroke(1.dp, BorderBlue)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 20.dp, vertical = 14.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(20.dp),
                                    color = AzurePrimary,
                                    strokeWidth = 2.5.dp
                                )
                                Text(
                                    text = bootState.statusMessage,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextPrimary
                                )
                            }
                        }
                    }

                    is BootState.Error -> {
                        Surface(
                            shape = RoundedCornerShape(16.dp),
                            color = PanelNavy.copy(alpha = 0.95f),
                            border = BorderStroke(1.dp, ErrorCoral)
                        ) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.ErrorOutline,
                                    contentDescription = strings.bootErrorTitle,
                                    tint = ErrorCoral,
                                    modifier = Modifier.size(28.dp)
                                )
                                Text(
                                    text = strings.bootErrorTitle,
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = ErrorCoral
                                )
                                Text(
                                    text = bootState.message,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = TextSecondary
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                    Button(
                                        onClick = onRetryBoot,
                                        colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                        modifier = Modifier.testTag("boot_retry_button")
                                    ) {
                                        Text(strings.retryBoot)
                                    }
                                    OutlinedButton(
                                        onClick = onResetSaveAndBoot,
                                        modifier = Modifier.testTag("boot_reset_button")
                                    ) {
                                        Text(strings.resetDataBoot, color = TextPrimary)
                                    }
                                }
                            }
                        }
                    }

                    is BootState.Ready -> Unit
                }
            }

            Text(
                text = strings.developerBranding,
                style = MaterialTheme.typography.labelLarge,
                color = TextSecondary,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .testTag("boot_developer_branding")
            )
        }
    }
}
