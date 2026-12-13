package com.example.viewmodel

import android.app.Application
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.example.core.localization.AppStrings
import com.example.core.localization.LocalizedStrings
import com.example.core.manager.AndroidAudioManager
import com.example.core.manager.AudioState
import com.example.core.manager.GameCore
import com.example.core.model.AppLanguage
import com.example.core.model.BootState
import com.example.core.model.CurrencyType
import com.example.core.model.GameScreen
import com.example.core.model.GameSettings
import com.example.core.model.GraphicsQuality
import com.example.core.model.PlayerProfile
import com.example.core.model.SteeringControlMode
import com.example.core.model.TransactionResult
import com.example.core.model.WalletBalance
import com.example.core.storage.SaveLoadManager
import com.example.core.storage.SharedPreferencesStorage
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

data class TransactionBanner(
    val message: String,
    val isError: Boolean
)

data class GameUiState(
    val bootState: BootState = BootState.Initializing("Starting..."),
    val currentScreen: GameScreen = GameScreen.BOOT,
    val canGoBack: Boolean = false,
    val profile: PlayerProfile = PlayerProfile(),
    val wallet: WalletBalance = WalletBalance(),
    val settings: GameSettings = GameSettings(),
    val audioState: AudioState = AudioState(),
    val strings: LocalizedStrings = AppStrings.forLanguage(AppLanguage.ENGLISH),
    val transactionBanner: TransactionBanner? = null,
    val showExitDialog: Boolean = false,
    val trafficDensity: String = "medium"
)

class GameViewModel(
    private val gameCore: GameCore
) : ViewModel() {

    private val _transactionBanner = MutableStateFlow<TransactionBanner?>(null)
    private val _showExitDialog = MutableStateFlow(false)
    private val _trafficDensity = MutableStateFlow("medium")

    val uiState: StateFlow<GameUiState> = combine(
        gameCore.bootState,
        gameCore.screenManager.currentScreen,
        gameCore.screenManager.canGoBack,
        gameCore.profileManager.profile,
        gameCore.walletManager.balance,
        gameCore.settingsManager.settings,
        gameCore.audioManager.state,
        _transactionBanner,
        _showExitDialog,
        _trafficDensity
    ) { values ->
        val boot = values[0] as BootState
        val screen = values[1] as GameScreen
        val canBack = values[2] as Boolean
        val profile = values[3] as PlayerProfile
        val wallet = values[4] as WalletBalance
        val settings = values[5] as GameSettings
        val audio = values[6] as AudioState
        val banner = values[7] as TransactionBanner?
        val exitDialog = values[8] as Boolean
        val density = values[9] as String

        GameUiState(
            bootState = boot,
            currentScreen = screen,
            canGoBack = canBack,
            profile = profile,
            wallet = wallet,
            settings = settings,
            audioState = audio,
            strings = AppStrings.forLanguage(settings.language),
            transactionBanner = banner,
            showExitDialog = exitDialog,
            trafficDensity = density
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = GameUiState()
    )

    init {
        gameCore.boot()
    }

    fun navigateTo(screen: GameScreen) {
        _transactionBanner.value = null
        gameCore.navigateTo(screen)
    }

    fun navigateBack(): Boolean {
        _transactionBanner.value = null
        return gameCore.navigateBack()
    }

    fun requestExit() {
        gameCore.audioManager.playUiClick()
        _showExitDialog.value = true
    }

    fun dismissExitDialog() {
        gameCore.audioManager.playUiClick()
        _showExitDialog.value = false
    }

    fun retryBoot() {
        gameCore.boot(forceReboot = true)
    }

    fun resetSaveAndBoot() {
        gameCore.resetAllProgressAndReboot()
    }

    fun updatePlayerName(name: String): Boolean {
        val updated = gameCore.profileManager.updatePlayerName(name)
        if (updated) {
            gameCore.audioManager.playSuccessChime()
        } else {
            gameCore.audioManager.playErrorTone()
        }
        return updated
    }

    fun selectAvatar(avatarId: String) {
        if (gameCore.profileManager.selectAvatar(avatarId)) {
            gameCore.audioManager.playUiClick()
        }
    }

    fun addExperience(amount: Int) {
        gameCore.profileManager.addExperience(amount)
        gameCore.audioManager.playSuccessChime()
    }

    fun addCoins(amount: Long): TransactionResult {
        val result = gameCore.walletManager.addCoins(amount)
        handleTransactionFeedback(result)
        return result
    }

    fun spendCoins(amount: Long): TransactionResult {
        val result = gameCore.walletManager.spendCoins(amount)
        handleTransactionFeedback(result)
        return result
    }

    fun addDiamonds(amount: Long): TransactionResult {
        val result = gameCore.walletManager.addDiamonds(amount)
        handleTransactionFeedback(result)
        return result
    }

    fun spendDiamonds(amount: Long): TransactionResult {
        val result = gameCore.walletManager.spendDiamonds(amount)
        handleTransactionFeedback(result)
        return result
    }

    fun purchaseBus(busId: String): com.example.core.model.PurchaseResult {
        val result = gameCore.purchaseBus(busId)
        val strings = AppStrings.forLanguage(gameCore.settingsManager.settings.value.language)
        when (result) {
            is com.example.core.model.PurchaseResult.Success -> {
                _transactionBanner.value = TransactionBanner(
                    message = "${result.bus.operatorName}: ${strings.purchaseSuccessMsg}",
                    isError = false
                )
            }
            is com.example.core.model.PurchaseResult.AlreadyOwned -> {
                _transactionBanner.value = TransactionBanner(
                    message = "${result.bus.operatorName}: ${strings.alreadyOwnedMsg}",
                    isError = true
                )
            }
            is com.example.core.model.PurchaseResult.InsufficientFunds -> {
                val unit = if (result.currency == CurrencyType.COINS) strings.coinsLabel else strings.diamondsLabel
                _transactionBanner.value = TransactionBanner(
                    message = "${strings.insufficientFundsMsg} (${result.available} < ${result.required} $unit)",
                    isError = true
                )
            }
            is com.example.core.model.PurchaseResult.BusNotFound -> {
                _transactionBanner.value = TransactionBanner(
                    message = "Bus not found.",
                    isError = true
                )
            }
        }
        return result
    }

    fun selectActiveBus(busId: String): Boolean {
        val ok = gameCore.selectActiveBus(busId)
        if (ok) {
            val strings = AppStrings.forLanguage(gameCore.settingsManager.settings.value.language)
            val bus = com.example.core.model.BusCatalog.findById(busId)
            _transactionBanner.value = TransactionBanner(
                message = "${bus?.operatorName ?: busId} • ${strings.activeBusBadge}",
                isError = false
            )
        }
        return ok
    }

    fun clearTransactionBanner() {
        _transactionBanner.value = null
    }

    fun setGraphicsQuality(quality: GraphicsQuality) {
        gameCore.audioManager.playUiClick()
        gameCore.settingsManager.setGraphicsQuality(quality)
    }

    fun setSoundVolume(volume: Float) {
        gameCore.settingsManager.setSoundVolume(volume)
    }

    fun setMusicVolume(volume: Float) {
        gameCore.settingsManager.setMusicVolume(volume)
    }

    fun setMuted(muted: Boolean) {
        gameCore.settingsManager.setMuted(muted)
        if (!muted) {
            gameCore.audioManager.playUiClick()
        }
    }

    fun toggleMute() {
        gameCore.settingsManager.toggleMute()
        if (!gameCore.settingsManager.settings.value.isMuted) {
            gameCore.audioManager.playUiClick()
        }
    }

    fun setLanguage(language: AppLanguage) {
        gameCore.audioManager.playUiClick()
        gameCore.settingsManager.setLanguage(language)
    }

    fun setControlSensitivity(sensitivity: Float) {
        gameCore.settingsManager.setControlSensitivity(sensitivity)
    }

    fun setSteeringMode(mode: SteeringControlMode) {
        gameCore.audioManager.playUiClick()
        gameCore.settingsManager.setSteeringMode(mode)
    }

    fun setControlScale(scale: Float) {
        gameCore.settingsManager.setControlScale(scale)
    }

    fun setControlOffsetY(offsetY: Float) {
        gameCore.settingsManager.setControlOffsetY(offsetY)
    }

    fun setControlOpacity(opacity: Float) {
        gameCore.settingsManager.setControlOpacity(opacity)
    }

    fun resetSettings() {
        gameCore.settingsManager.resetToDefaults()
        gameCore.audioManager.playUiClick()
    }

    fun testSfx() {
        gameCore.audioManager.playSuccessChime()
    }

    fun toggleMusicPreview() {
        gameCore.audioManager.toggleMusicPreview()
    }

    fun setTrafficDensity(density: String) {
        val norm = when (density.lowercase()) {
            "low", "high" -> density.lowercase()
            else -> "medium"
        }
        gameCore.audioManager.playUiClick()
        _trafficDensity.value = norm
    }

    private fun handleTransactionFeedback(result: TransactionResult) {
        val strings = AppStrings.forLanguage(gameCore.settingsManager.settings.value.language)
        when (result) {
            is TransactionResult.Success -> {
                gameCore.audioManager.playSuccessChime()
                val unit = if (result.currency == CurrencyType.COINS) strings.coinsLabel else strings.diamondsLabel
                val sign = if (result.isCredit) "+" else "-"
                _transactionBanner.value = TransactionBanner(
                    message = "${strings.transactionSuccessMsg} ($sign${result.amount} $unit)",
                    isError = false
                )
            }
            is TransactionResult.InvalidAmount -> {
                gameCore.audioManager.playErrorTone()
                _transactionBanner.value = TransactionBanner(
                    message = strings.invalidAmountMsg,
                    isError = true
                )
            }
            is TransactionResult.InsufficientFunds -> {
                gameCore.audioManager.playErrorTone()
                _transactionBanner.value = TransactionBanner(
                    message = "${strings.insufficientFundsMsg} (${result.available} < ${result.requested})",
                    isError = true
                )
            }
        }
    }

    override fun onCleared() {
        gameCore.shutdown()
        super.onCleared()
    }

    class Factory(private val application: Application) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T {
            val storage = SharedPreferencesStorage(application)
            val saveLoadManager = SaveLoadManager(storage)
            val core = GameCore(
                saveLoadManager = saveLoadManager,
                audioManager = AndroidAudioManager()
            )
            return GameViewModel(core) as T
        }
    }
}
