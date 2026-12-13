package com.example.core.manager

import com.example.core.model.BootState
import com.example.core.model.GameScreen
import com.example.core.model.SaveData
import com.example.core.storage.LoadResult
import com.example.core.storage.SaveLoadManager
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class GameCore(
    private val saveLoadManager: SaveLoadManager,
    val screenManager: ScreenManager = ScreenManager(),
    val audioManager: AudioController = AndroidAudioManager()
) {
    private val _bootState = MutableStateFlow<BootState>(BootState.Initializing("Preparing Game Core..."))
    val bootState: StateFlow<BootState> = _bootState.asStateFlow()

    val profileManager: ProfileManager = ProfileManager(
        onProfileChanged = { persistCurrentState() }
    )

    val walletManager: WalletManager = WalletManager(
        onBalanceChanged = { persistCurrentState() }
    )

    val settingsManager: SettingsManager = SettingsManager(
        onSettingsChanged = { updatedSettings ->
            audioManager.applySettings(updatedSettings)
            persistCurrentState()
        }
    )

    private var bootCompleted = false

    fun boot(forceReboot: Boolean = false): BootState {
        if (bootCompleted && !forceReboot) {
            return _bootState.value
        }

        return try {
            _bootState.value = BootState.Initializing("Loading saved player profile & wallet...")
            val loadResult = saveLoadManager.load()
            val data = loadResult.data

            _bootState.value = BootState.Initializing("Restoring settings & audio engine...")
            profileManager.loadProfile(data.profile)
            walletManager.loadBalance(data.wallet)
            settingsManager.loadSettings(data.settings)
            audioManager.initialize(data.settings)

            val recovered = loadResult is LoadResult.RecoveredFromCorruption
            val ready = BootState.Ready(recoveredFromCorruption = recovered)
            _bootState.value = ready
            bootCompleted = true
            screenManager.resetToMainMenu()
            ready
        } catch (e: Exception) {
            val error = BootState.Error(e.message ?: "Failed to initialize Game Core")
            _bootState.value = error
            bootCompleted = false
            error
        }
    }

    fun resetAllProgressAndReboot(): BootState {
        return try {
            saveLoadManager.resetToDefaults()
            boot(forceReboot = true)
        } catch (e: Exception) {
            val error = BootState.Error(e.message ?: "Unable to reset save data")
            _bootState.value = error
            error
        }
    }

    fun persistCurrentState(): Boolean {
        return saveLoadManager.save(
            SaveData(
                profile = profileManager.profile.value,
                wallet = walletManager.balance.value,
                settings = settingsManager.settings.value
            )
        )
    }

    fun purchaseBus(busId: String): com.example.core.model.PurchaseResult {
        val bus = com.example.core.model.BusCatalog.findById(busId)
            ?: return com.example.core.model.PurchaseResult.BusNotFound(busId)

        if (bus.id in profileManager.profile.value.unlockedBuses) {
            audioManager.playErrorTone()
            return com.example.core.model.PurchaseResult.AlreadyOwned(bus)
        }

        val spendResult = when (bus.currency) {
            com.example.core.model.CurrencyType.COINS -> walletManager.spendCoins(bus.price)
            com.example.core.model.CurrencyType.DIAMONDS -> walletManager.spendDiamonds(bus.price)
        }

        return when (spendResult) {
            is com.example.core.model.TransactionResult.Success -> {
                profileManager.unlockBus(bus.id)
                audioManager.playSuccessChime()
                com.example.core.model.PurchaseResult.Success(bus, spendResult.updatedBalance)
            }
            is com.example.core.model.TransactionResult.InsufficientFunds -> {
                audioManager.playErrorTone()
                com.example.core.model.PurchaseResult.InsufficientFunds(
                    bus = bus,
                    currency = spendResult.currency,
                    required = spendResult.requested,
                    available = spendResult.available
                )
            }
            is com.example.core.model.TransactionResult.InvalidAmount -> {
                audioManager.playErrorTone()
                com.example.core.model.PurchaseResult.InsufficientFunds(
                    bus = bus,
                    currency = bus.currency,
                    required = bus.price,
                    available = if (bus.currency == com.example.core.model.CurrencyType.COINS) {
                        walletManager.balance.value.coins
                    } else {
                        walletManager.balance.value.diamonds
                    }
                )
            }
        }
    }

    fun selectActiveBus(busId: String): Boolean {
        val selected = profileManager.selectActiveBus(busId)
        if (selected) {
            audioManager.playUiClick()
        } else {
            audioManager.playErrorTone()
        }
        return selected
    }

    fun navigateTo(screen: GameScreen) {
        audioManager.playUiClick()
        screenManager.navigateTo(screen)
    }

    fun navigateBack(): Boolean {
        audioManager.playUiClick()
        return screenManager.navigateBack()
    }

    fun shutdown() {
        persistCurrentState()
        audioManager.release()
    }
}
