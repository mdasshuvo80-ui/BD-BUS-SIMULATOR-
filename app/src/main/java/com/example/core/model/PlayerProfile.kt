package com.example.core.model

data class PlayerAvatar(
    val id: String,
    val labelEn: String,
    val labelBn: String
)

data class PlayerProfile(
    val playerName: String = DEFAULT_PLAYER_NAME,
    val level: Int = DEFAULT_LEVEL,
    val experiencePoints: Int = 0,
    val avatarId: String = DEFAULT_AVATAR_ID,
    val completedTrips: Int = 0,
    val totalDistanceKm: Double = 0.0,
    val unlockedBuses: Set<String> = setOf(BusCatalog.STARTER_BUS_ID),
    val activeBusId: String = BusCatalog.STARTER_BUS_ID,
    val unlockedRoutes: Set<String> = setOf("dhaka_khulna_core"),
    val unlockedAchievements: Set<String> = emptySet()
) {
    val xpForNextLevel: Int
        get() = xpRequiredForLevel(level)

    val levelProgressFraction: Float
        get() {
            val required = xpForNextLevel.coerceAtLeast(1)
            return (experiencePoints.toFloat() / required.toFloat()).coerceIn(0f, 1f)
        }

    fun sanitized(): PlayerProfile {
        val safeName = playerName.trim().ifEmpty { DEFAULT_PLAYER_NAME }.take(24)
        val safeLevel = level.coerceAtLeast(DEFAULT_LEVEL)
        val safeXp = experiencePoints.coerceAtLeast(0)
        val safeAvatar = if (AVAILABLE_AVATARS.any { it.id == avatarId }) avatarId else DEFAULT_AVATAR_ID
        val safeUnlockedBuses = unlockedBuses.ifEmpty { setOf(BusCatalog.STARTER_BUS_ID) }
        val safeActiveBus = if (activeBusId in safeUnlockedBuses) {
            activeBusId
        } else {
            safeUnlockedBuses.first()
        }
        return copy(
            playerName = safeName,
            level = safeLevel,
            experiencePoints = safeXp,
            avatarId = safeAvatar,
            completedTrips = completedTrips.coerceAtLeast(0),
            totalDistanceKm = totalDistanceKm.coerceAtLeast(0.0),
            unlockedBuses = safeUnlockedBuses,
            activeBusId = safeActiveBus,
            unlockedRoutes = unlockedRoutes.ifEmpty { setOf("dhaka_khulna_core") }
        )
    }

    companion object {
        const val DEFAULT_PLAYER_NAME = "Player"
        const val DEFAULT_LEVEL = 1
        const val DEFAULT_AVATAR_ID = "driver_classic"

        val AVAILABLE_AVATARS = listOf(
            PlayerAvatar("driver_classic", "Highway Captain", "হাইওয়ে ক্যাপ্টেন"),
            PlayerAvatar("driver_express", "Dhaka Express", "ঢাকা এক্সপ্রেস"),
            PlayerAvatar("driver_royal", "Bengal Coach", "বেঙ্গল কোচ"),
            PlayerAvatar("driver_night", "Night Master", "নাইট মাস্টার")
        )

        fun xpRequiredForLevel(level: Int): Int = level.coerceAtLeast(1) * 500
    }
}
