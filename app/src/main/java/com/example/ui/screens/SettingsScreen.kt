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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.core.localization.LocalizedStrings
import com.example.core.manager.AudioState
import com.example.core.model.AppLanguage
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.GraphicsQuality
import com.example.core.model.PlayerProfile
import com.example.core.model.SteeringControlMode
import com.example.core.model.WalletBalance
import com.example.ui.components.GameBackdrop
import com.example.ui.components.TopHudBar
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.ElevatedSteel
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import kotlin.math.roundToInt

@Composable
fun SettingsScreen(
    profile: PlayerProfile,
    wallet: WalletBalance,
    settings: GameSettings,
    audioState: AudioState,
    strings: LocalizedStrings,
    onBack: () -> Unit,
    onOpenWalletOrProfile: () -> Unit,
    onGraphicsQualityChange: (GraphicsQuality) -> Unit,
    onSoundVolumeChange: (Float) -> Unit,
    onMusicVolumeChange: (Float) -> Unit,
    onMuteChange: (Boolean) -> Unit,
    onLanguageChange: (AppLanguage) -> Unit,
    onSensitivityChange: (Float) -> Unit,
    onSteeringModeChange: (SteeringControlMode) -> Unit,
    onControlScaleChange: (Float) -> Unit,
    onControlOffsetYChange: (Float) -> Unit,
    onControlOpacityChange: (Float) -> Unit,
    onTestSfx: () -> Unit,
    onToggleMusicPreview: () -> Unit,
    onResetSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    BackHandler(onBack = onBack)

    GameBackdrop(modifier = modifier, dimAlpha = 0.80f) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
        ) {
            TopHudBar(
                currentScreen = GameScreen.SETTINGS,
                profile = profile,
                wallet = wallet,
                isMuted = settings.isMuted,
                strings = strings,
                onBackClick = onBack,
                onSettingsClick = {},
                onToggleMute = { onMuteChange(!settings.isMuted) },
                onOpenWalletOrProfile = onOpenWalletOrProfile
            )

            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // Left Panel: Graphics, Language, Sensitivity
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
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        // Graphics Quality
                        Text(
                            text = strings.graphicsQuality,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            GraphicsQuality.entries.forEach { quality ->
                                val selected = settings.graphicsQuality == quality
                                val label = if (settings.language == AppLanguage.BANGLA) {
                                    quality.labelBn
                                } else {
                                    quality.labelEn
                                }
                                Surface(
                                    onClick = { onGraphicsQualityChange(quality) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (selected) AzurePrimary else ElevatedSteel,
                                    border = BorderStroke(
                                        1.dp,
                                        if (selected) SkyGlow else BorderBlue
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(48.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("settings_graphics_${quality.name.lowercase()}")
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelLarge,
                                            color = TextPrimary
                                        )
                                    }
                                }
                            }
                        }

                        // Language Switch
                        Text(
                            text = strings.language,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            AppLanguage.entries.forEach { lang ->
                                val selected = settings.language == lang
                                Surface(
                                    onClick = { onLanguageChange(lang) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (selected) BangladeshEmerald else ElevatedSteel,
                                    border = BorderStroke(
                                        1.dp,
                                        if (selected) BangladeshEmerald else BorderBlue
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(48.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("settings_lang_${lang.code}")
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(
                                            text = lang.displayName,
                                            style = MaterialTheme.typography.labelLarge,
                                            color = TextPrimary
                                        )
                                    }
                                }
                            }
                        }

                        // Control Sensitivity
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.controlSensitivity,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = String.format(java.util.Locale.US, "%.2fx", settings.controlSensitivity),
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = SkyGlow
                            )
                        }
                        Slider(
                            value = settings.controlSensitivity,
                            onValueChange = onSensitivityChange,
                            valueRange = GameSettings.MIN_SENSITIVITY..GameSettings.MAX_SENSITIVITY,
                            colors = SliderDefaults.colors(
                                thumbColor = SkyGlow,
                                activeTrackColor = AzurePrimary
                            ),
                            modifier = Modifier.testTag("settings_sensitivity_slider")
                        )

                        // Steering Mode (Buttons vs Rotary Wheel)
                        Text(
                            text = strings.steeringModeLabel,
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            SteeringControlMode.entries.forEach { mode ->
                                val selected = settings.steeringMode == mode
                                val modeLabel = if (settings.language == AppLanguage.BANGLA) mode.labelBn else mode.labelEn
                                Surface(
                                    onClick = { onSteeringModeChange(mode) },
                                    shape = RoundedCornerShape(10.dp),
                                    color = if (selected) AzurePrimary else ElevatedSteel,
                                    border = BorderStroke(
                                        1.dp,
                                        if (selected) SkyGlow else BorderBlue
                                    ),
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(48.dp)
                                        .minimumInteractiveComponentSize()
                                        .testTag("settings_steer_mode_${mode.name.lowercase()}")
                                ) {
                                    Column(
                                        modifier = Modifier.fillMaxSize(),
                                        verticalArrangement = Arrangement.Center,
                                        horizontalAlignment = Alignment.CenterHorizontally
                                    ) {
                                        Text(
                                            text = modeLabel,
                                            style = MaterialTheme.typography.labelLarge,
                                            color = TextPrimary
                                        )
                                    }
                                }
                            }
                        }

                        // Control Size
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.controlSizeLabel,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${(settings.controlScale * 100).roundToInt()}%",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = SkyGlow
                            )
                        }
                        Slider(
                            value = settings.controlScale,
                            onValueChange = onControlScaleChange,
                            valueRange = GameSettings.MIN_CONTROL_SCALE..GameSettings.MAX_CONTROL_SCALE,
                            colors = SliderDefaults.colors(
                                thumbColor = SkyGlow,
                                activeTrackColor = AzurePrimary
                            ),
                            modifier = Modifier.testTag("settings_control_size_slider")
                        )

                        // Control Vertical Offset
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.controlPositionLabel,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${settings.controlOffsetY.roundToInt()} dp",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = SkyGlow
                            )
                        }
                        Slider(
                            value = settings.controlOffsetY,
                            onValueChange = onControlOffsetYChange,
                            valueRange = GameSettings.MIN_CONTROL_OFFSET_Y..GameSettings.MAX_CONTROL_OFFSET_Y,
                            colors = SliderDefaults.colors(
                                thumbColor = SkyGlow,
                                activeTrackColor = AzurePrimary
                            ),
                            modifier = Modifier.testTag("settings_control_offset_slider")
                        )

                        // Control Opacity
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.controlOpacityLabel,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${(settings.controlOpacity * 100).roundToInt()}%",
                                style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Bold),
                                color = SkyGlow
                            )
                        }
                        Slider(
                            value = settings.controlOpacity,
                            onValueChange = onControlOpacityChange,
                            valueRange = GameSettings.MIN_CONTROL_OPACITY..GameSettings.MAX_CONTROL_OPACITY,
                            colors = SliderDefaults.colors(
                                thumbColor = SkyGlow,
                                activeTrackColor = AzurePrimary
                            ),
                            modifier = Modifier.testTag("settings_control_opacity_slider")
                        )
                    }
                }

                // Right Panel: Audio Controls & Persistence Actions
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
                        // Mute toggle
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.muteAllAudio,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Switch(
                                checked = settings.isMuted,
                                onCheckedChange = onMuteChange,
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = TextPrimary,
                                    checkedTrackColor = MaterialTheme.colorScheme.error
                                ),
                                modifier = Modifier.testTag("settings_mute_switch")
                            )
                        }

                        // Sound Volume
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = strings.soundVolume,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${(settings.soundVolume * 100).roundToInt()}%",
                                style = MaterialTheme.typography.labelLarge,
                                color = SkyGlow
                            )
                        }
                        Slider(
                            value = settings.soundVolume,
                            onValueChange = onSoundVolumeChange,
                            valueRange = 0f..1f,
                            enabled = !settings.isMuted,
                            colors = SliderDefaults.colors(
                                thumbColor = SkyGlow,
                                activeTrackColor = AzurePrimary
                            ),
                            modifier = Modifier.testTag("settings_sound_slider")
                        )

                        // Music Volume
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = strings.musicVolume,
                                style = MaterialTheme.typography.titleMedium,
                                color = TextPrimary
                            )
                            Text(
                                text = "${(settings.musicVolume * 100).roundToInt()}%",
                                style = MaterialTheme.typography.labelLarge,
                                color = BangladeshEmerald
                            )
                        }
                        Slider(
                            value = settings.musicVolume,
                            onValueChange = onMusicVolumeChange,
                            valueRange = 0f..1f,
                            enabled = !settings.isMuted,
                            colors = SliderDefaults.colors(
                                thumbColor = BangladeshEmerald,
                                activeTrackColor = BangladeshEmerald
                            ),
                            modifier = Modifier.testTag("settings_music_slider")
                        )

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Button(
                                onClick = onTestSfx,
                                colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("settings_test_sfx_button")
                            ) {
                                Icon(Icons.Filled.GraphicEq, contentDescription = null)
                                Spacer(modifier = Modifier.padding(horizontal = 3.dp))
                                Text(strings.testSfx, maxLines = 1)
                            }

                            Button(
                                onClick = onToggleMusicPreview,
                                colors = ButtonDefaults.buttonColors(containerColor = BangladeshEmerald),
                                modifier = Modifier
                                    .weight(1f)
                                    .height(48.dp)
                                    .testTag("settings_preview_music_button")
                            ) {
                                Icon(
                                    imageVector = if (audioState.isMusicPlaying) Icons.Filled.Stop else Icons.Filled.MusicNote,
                                    contentDescription = null
                                )
                                Spacer(modifier = Modifier.padding(horizontal = 3.dp))
                                Text(
                                    text = if (audioState.isMusicPlaying) strings.stopMusic else strings.previewMusic,
                                    maxLines = 1
                                )
                            }
                        }

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = strings.settingsSavedNote,
                                style = MaterialTheme.typography.labelSmall,
                                color = TextSecondary
                            )
                            OutlinedButton(
                                onClick = onResetSettings,
                                modifier = Modifier
                                    .height(48.dp)
                                    .testTag("settings_reset_button")
                            ) {
                                Icon(Icons.Filled.RestartAlt, contentDescription = null, tint = TextPrimary)
                                Spacer(modifier = Modifier.padding(horizontal = 3.dp))
                                Text(strings.resetSettings, color = TextPrimary)
                            }
                        }
                    }
                }
            }
        }
    }
}
