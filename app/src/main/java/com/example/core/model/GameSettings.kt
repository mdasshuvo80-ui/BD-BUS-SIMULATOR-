package com.example.core.model

enum class GraphicsQuality(val labelEn: String, val labelBn: String) {
    LOW("Low", "নিম্ন"),
    MEDIUM("Medium", "মাঝারি"),
    HIGH("High", "উচ্চ"),
    ULTRA("Ultra", "আল্ট্রা")
}

enum class AppLanguage(val code: String, val displayName: String) {
    ENGLISH("en", "English"),
    BANGLA("bn", "বাংলা")
}

enum class SteeringControlMode(val labelEn: String, val labelBn: String) {
    BUTTONS("Buttons", "বাটন"),
    WHEEL("Wheel", "হুইল")
}

data class GameSettings(
    val graphicsQuality: GraphicsQuality = GraphicsQuality.HIGH,
    val soundVolume: Float = 0.80f,
    val musicVolume: Float = 0.65f,
    val isMuted: Boolean = false,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val controlSensitivity: Float = 1.00f,
    val steeringMode: SteeringControlMode = SteeringControlMode.BUTTONS,
    val controlScale: Float = 1.00f,
    val controlOffsetY: Float = 0.00f,
    val controlOpacity: Float = 0.90f
) {
    fun sanitized(): GameSettings = copy(
        soundVolume = soundVolume.coerceIn(0f, 1f),
        musicVolume = musicVolume.coerceIn(0f, 1f),
        controlSensitivity = controlSensitivity.coerceIn(MIN_SENSITIVITY, MAX_SENSITIVITY),
        controlScale = controlScale.coerceIn(MIN_CONTROL_SCALE, MAX_CONTROL_SCALE),
        controlOffsetY = controlOffsetY.coerceIn(MIN_CONTROL_OFFSET_Y, MAX_CONTROL_OFFSET_Y),
        controlOpacity = controlOpacity.coerceIn(MIN_CONTROL_OPACITY, MAX_CONTROL_OPACITY)
    )

    companion object {
        const val MIN_SENSITIVITY = 0.25f
        const val MAX_SENSITIVITY = 2.00f
        const val MIN_CONTROL_SCALE = 0.75f
        const val MAX_CONTROL_SCALE = 1.40f
        const val MIN_CONTROL_OFFSET_Y = -36f
        const val MAX_CONTROL_OFFSET_Y = 36f
        const val MIN_CONTROL_OPACITY = 0.40f
        const val MAX_CONTROL_OPACITY = 1.00f
    }
}
