package com.example.core.manager

import com.example.core.model.AppLanguage
import com.example.core.model.GameSettings
import com.example.core.model.GraphicsQuality
import com.example.core.model.SteeringControlMode
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class SettingsManager(
    initialSettings: GameSettings = GameSettings(),
    private val onSettingsChanged: (GameSettings) -> Unit = {}
) {
    private val _settings = MutableStateFlow(initialSettings.sanitized())
    val settings: StateFlow<GameSettings> = _settings.asStateFlow()

    fun loadSettings(savedSettings: GameSettings) {
        _settings.value = savedSettings.sanitized()
    }

    fun setGraphicsQuality(quality: GraphicsQuality) {
        update { it.copy(graphicsQuality = quality) }
    }

    fun setSoundVolume(volume: Float) {
        update { it.copy(soundVolume = volume.coerceIn(0f, 1f)) }
    }

    fun setMusicVolume(volume: Float) {
        update { it.copy(musicVolume = volume.coerceIn(0f, 1f)) }
    }

    fun setMuted(muted: Boolean) {
        update { it.copy(isMuted = muted) }
    }

    fun toggleMute() {
        update { it.copy(isMuted = !it.isMuted) }
    }

    fun setLanguage(language: AppLanguage) {
        update { it.copy(language = language) }
    }

    fun setControlSensitivity(sensitivity: Float) {
        update {
            it.copy(
                controlSensitivity = sensitivity.coerceIn(
                    GameSettings.MIN_SENSITIVITY,
                    GameSettings.MAX_SENSITIVITY
                )
            )
        }
    }

    fun setSteeringMode(mode: SteeringControlMode) {
        update { it.copy(steeringMode = mode) }
    }

    fun setControlScale(scale: Float) {
        update {
            it.copy(
                controlScale = scale.coerceIn(
                    GameSettings.MIN_CONTROL_SCALE,
                    GameSettings.MAX_CONTROL_SCALE
                )
            )
        }
    }

    fun setControlOffsetY(offsetY: Float) {
        update {
            it.copy(
                controlOffsetY = offsetY.coerceIn(
                    GameSettings.MIN_CONTROL_OFFSET_Y,
                    GameSettings.MAX_CONTROL_OFFSET_Y
                )
            )
        }
    }

    fun setControlOpacity(opacity: Float) {
        update {
            it.copy(
                controlOpacity = opacity.coerceIn(
                    GameSettings.MIN_CONTROL_OPACITY,
                    GameSettings.MAX_CONTROL_OPACITY
                )
            )
        }
    }

    fun resetToDefaults() {
        val defaults = GameSettings()
        _settings.value = defaults
        onSettingsChanged(defaults)
    }

    private fun update(transform: (GameSettings) -> GameSettings) {
        val updated = transform(_settings.value).sanitized()
        _settings.value = updated
        onSettingsChanged(updated)
    }
}
