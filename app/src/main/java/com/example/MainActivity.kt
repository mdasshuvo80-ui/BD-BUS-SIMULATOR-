package com.example

import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ScreenRotation
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.core.model.BootState
import com.example.core.model.GameScreen
import com.example.ui.screens.BootScreen
import com.example.ui.screens.DrivingGameplayScreen
import com.example.ui.screens.GarageScreen
import com.example.ui.screens.MainMenuScreen
import com.example.ui.screens.PlaceholderScreen
import com.example.ui.screens.ProfileWalletScreen
import com.example.ui.screens.RouteSelectScreen
import com.example.ui.screens.SettingsScreen
import com.example.ui.screens.ShopScreen
import com.example.ui.theme.BDBusSimulatorTheme
import com.example.ui.theme.BangladeshRed
import com.example.ui.theme.PanelNavy
import com.example.ui.theme.TextPrimary
import com.example.ui.theme.TextSecondary
import com.example.viewmodel.GameUiState
import com.example.viewmodel.GameViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)
        configureImmersiveWindowOnce()
        hideSystemBars()
        setContent {
            val viewModel: GameViewModel = viewModel(
                factory = GameViewModel.Factory(application)
            )
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()

            BDBusSimulatorApp(
                uiState = uiState,
                viewModel = viewModel,
                onExitConfirmed = { finish() }
            )
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            hideSystemBars()
        }
    }

    private fun configureImmersiveWindowOnce() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val targetCutoutMode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
            } else {
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
            val lp = window.attributes
            if (lp.layoutInDisplayCutoutMode != targetCutoutMode) {
                lp.layoutInDisplayCutoutMode = targetCutoutMode
                window.attributes = lp
            }
        }
        WindowCompat.getInsetsController(window, window.decorView).systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    private fun hideSystemBars() {
        WindowCompat.getInsetsController(window, window.decorView)
            .hide(WindowInsetsCompat.Type.systemBars())
    }
}

@Composable
fun BDBusSimulatorApp(
    uiState: GameUiState,
    viewModel: GameViewModel,
    onExitConfirmed: () -> Unit
) {
    BDBusSimulatorTheme(language = uiState.settings.language) {
        val activeScreen = if (uiState.bootState is BootState.Ready) {
            uiState.currentScreen
        } else {
            GameScreen.BOOT
        }

        BoxWithConstraints(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFF040B16))
        ) {
            val isPortrait = maxHeight > maxWidth

            AnimatedContent(
                targetState = activeScreen,
                transitionSpec = {
                    if (initialState.uses3dWebView() || targetState.uses3dWebView()) {
                        EnterTransition.None togetherWith ExitTransition.None
                    } else {
                        fadeIn(animationSpec = tween(220)) togetherWith fadeOut(animationSpec = tween(180))
                    }
                },
                label = "screen_transition"
            ) { screen ->
            when (screen) {
                GameScreen.BOOT -> {
                    BootScreen(
                        bootState = uiState.bootState,
                        strings = uiState.strings,
                        onRetryBoot = viewModel::retryBoot,
                        onResetSaveAndBoot = viewModel::resetSaveAndBoot
                    )
                }

                GameScreen.MAIN_MENU -> {
                    MainMenuScreen(
                        bootState = uiState.bootState,
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        onNavigate = viewModel::navigateTo,
                        onToggleMute = viewModel::toggleMute,
                        onExitRequest = viewModel::requestExit
                    )
                }

                GameScreen.SETTINGS -> {
                    SettingsScreen(
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        audioState = uiState.audioState,
                        strings = uiState.strings,
                        onBack = { viewModel.navigateBack() },
                        onOpenWalletOrProfile = { viewModel.navigateTo(GameScreen.PROFILE_WALLET) },
                        onGraphicsQualityChange = viewModel::setGraphicsQuality,
                        onSoundVolumeChange = viewModel::setSoundVolume,
                        onMusicVolumeChange = viewModel::setMusicVolume,
                        onMuteChange = viewModel::setMuted,
                        onLanguageChange = viewModel::setLanguage,
                        onSensitivityChange = viewModel::setControlSensitivity,
                        onSteeringModeChange = viewModel::setSteeringMode,
                        onControlScaleChange = viewModel::setControlScale,
                        onControlOffsetYChange = viewModel::setControlOffsetY,
                        onControlOpacityChange = viewModel::setControlOpacity,
                        onTestSfx = viewModel::testSfx,
                        onToggleMusicPreview = viewModel::toggleMusicPreview,
                        onResetSettings = viewModel::resetSettings
                    )
                }

                GameScreen.PROFILE_WALLET -> {
                    ProfileWalletScreen(
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        transactionBanner = uiState.transactionBanner,
                        onBack = { viewModel.navigateBack() },
                        onToggleMute = viewModel::toggleMute,
                        onUpdateName = { viewModel.updatePlayerName(it) },
                        onSelectAvatar = viewModel::selectAvatar,
                        onAddXp = viewModel::addExperience,
                        onAddCoins = { viewModel.addCoins(it) },
                        onSpendCoins = { viewModel.spendCoins(it) },
                        onAddDiamonds = { viewModel.addDiamonds(it) },
                        onSpendDiamonds = { viewModel.spendDiamonds(it) }
                    )
                }

                GameScreen.GARAGE -> {
                    GarageScreen(
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        transactionBanner = uiState.transactionBanner,
                        onBack = { viewModel.navigateBack() },
                        onToggleMute = viewModel::toggleMute,
                        onOpenWalletOrProfile = { viewModel.navigateTo(GameScreen.PROFILE_WALLET) },
                        onSelectActiveBus = { viewModel.selectActiveBus(it) },
                        onOpenShop = { viewModel.navigateTo(GameScreen.SHOP) }
                    )
                }

                GameScreen.SHOP -> {
                    ShopScreen(
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        transactionBanner = uiState.transactionBanner,
                        onBack = { viewModel.navigateBack() },
                        onToggleMute = viewModel::toggleMute,
                        onOpenWalletOrProfile = { viewModel.navigateTo(GameScreen.PROFILE_WALLET) },
                        onPurchaseBus = { viewModel.purchaseBus(it) },
                        onOpenGarage = { viewModel.navigateTo(GameScreen.GARAGE) }
                    )
                }

                GameScreen.ROUTE_SELECT -> {
                    RouteSelectScreen(
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        trafficDensity = uiState.trafficDensity,
                        onTrafficDensityChange = viewModel::setTrafficDensity,
                        onStartDrive = { viewModel.navigateTo(GameScreen.DRIVING) },
                        onBack = { viewModel.navigateBack() },
                        onToggleMute = viewModel::toggleMute,
                        onOpenWalletOrProfile = { viewModel.navigateTo(GameScreen.PROFILE_WALLET) }
                    )
                }

                GameScreen.DRIVING -> {
                    DrivingGameplayScreen(
                        profile = uiState.profile,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        trafficDensity = uiState.trafficDensity,
                        onTrafficDensityChange = viewModel::setTrafficDensity,
                        onSteeringModeChange = viewModel::setSteeringMode,
                        onExitDriving = { viewModel.navigateBack() }
                    )
                }

                GameScreen.ACHIEVEMENTS,
                GameScreen.STATISTICS,
                GameScreen.DAILY_REWARD -> {
                    PlaceholderScreen(
                        screen = screen,
                        profile = uiState.profile,
                        wallet = uiState.wallet,
                        settings = uiState.settings,
                        strings = uiState.strings,
                        onBack = { viewModel.navigateBack() },
                        onToggleMute = viewModel::toggleMute,
                        onOpenWalletOrProfile = { viewModel.navigateTo(GameScreen.PROFILE_WALLET) }
                    )
                }
            }
        }

            if (isPortrait) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xF0040B16))
                        .padding(24.dp)
                        .testTag("rotate_phone_overlay"),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(
                        imageVector = Icons.Filled.ScreenRotation,
                        contentDescription = uiState.strings.rotatePhoneTitle,
                        tint = Color(0xFFFFD829),
                        modifier = Modifier.size(64.dp)
                    )
                    Spacer(modifier = Modifier.height(16.dp))
                    Text(
                        text = uiState.strings.rotatePhoneTitle,
                        style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold),
                        color = TextPrimary,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = uiState.strings.rotatePhoneSubtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary,
                        textAlign = TextAlign.Center
                    )
                }
            }
        }

        if (uiState.showExitDialog) {
            AlertDialog(
                onDismissRequest = viewModel::dismissExitDialog,
                containerColor = PanelNavy,
                title = { Text(uiState.strings.exitTitle, color = TextPrimary) },
                text = { Text(uiState.strings.exitBody, color = TextSecondary) },
                confirmButton = {
                    Button(
                        onClick = {
                            viewModel.dismissExitDialog()
                            onExitConfirmed()
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = BangladeshRed),
                        modifier = Modifier.testTag("exit_confirm_button")
                    ) {
                        Text(uiState.strings.confirmExit)
                    }
                },
                dismissButton = {
                    OutlinedButton(
                        onClick = viewModel::dismissExitDialog,
                        modifier = Modifier.testTag("exit_cancel_button")
                    ) {
                        Text(uiState.strings.cancel, color = TextPrimary)
                    }
                }
            )
        }
    }
}

private fun GameScreen.uses3dWebView(): Boolean {
    return this == GameScreen.SHOP || this == GameScreen.GARAGE || this == GameScreen.DRIVING
}
