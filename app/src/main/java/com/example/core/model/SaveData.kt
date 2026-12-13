package com.example.core.model

data class SaveData(
    val schemaVersion: Int = CURRENT_SCHEMA_VERSION,
    val profile: PlayerProfile = PlayerProfile(),
    val wallet: WalletBalance = WalletBalance(),
    val settings: GameSettings = GameSettings(),
    val lastSavedEpochMs: Long = 0L
) {
    companion object {
        const val CURRENT_SCHEMA_VERSION = 1
    }
}

sealed interface BootState {
    data class Initializing(val statusMessage: String) : BootState
    data class Ready(val recoveredFromCorruption: Boolean = false) : BootState
    data class Error(val message: String) : BootState
}
