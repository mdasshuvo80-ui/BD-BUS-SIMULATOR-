package com.example.core.manager

import com.example.core.model.PlayerProfile
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class ProfileManager(
    initialProfile: PlayerProfile = PlayerProfile(),
    private val onProfileChanged: (PlayerProfile) -> Unit = {}
) {
    private val _profile = MutableStateFlow(initialProfile.sanitized())
    val profile: StateFlow<PlayerProfile> = _profile.asStateFlow()

    fun loadProfile(savedProfile: PlayerProfile) {
        _profile.value = savedProfile.sanitized()
    }

    fun updatePlayerName(newName: String): Boolean {
        val trimmed = newName.trim()
        if (trimmed.isEmpty()) return false
        val updated = _profile.value.copy(playerName = trimmed.take(24)).sanitized()
        _profile.value = updated
        onProfileChanged(updated)
        return true
    }

    fun selectAvatar(avatarId: String): Boolean {
        if (PlayerProfile.AVAILABLE_AVATARS.none { it.id == avatarId }) return false
        val updated = _profile.value.copy(avatarId = avatarId).sanitized()
        _profile.value = updated
        onProfileChanged(updated)
        return true
    }

    fun addExperience(amount: Int): PlayerProfile {
        if (amount <= 0) return _profile.value
        var currentLevel = _profile.value.level
        var currentXp = _profile.value.experiencePoints + amount

        while (currentXp >= PlayerProfile.xpRequiredForLevel(currentLevel)) {
            currentXp -= PlayerProfile.xpRequiredForLevel(currentLevel)
            currentLevel += 1
        }

        val updated = _profile.value.copy(
            level = currentLevel,
            experiencePoints = currentXp
        ).sanitized()
        _profile.value = updated
        onProfileChanged(updated)
        return updated
    }

    fun unlockBus(busId: String) {
        if (busId.isBlank()) return
        val updated = _profile.value.copy(
            unlockedBuses = _profile.value.unlockedBuses + busId
        ).sanitized()
        _profile.value = updated
        onProfileChanged(updated)
    }

    fun selectActiveBus(busId: String): Boolean {
        if (busId !in _profile.value.unlockedBuses) return false
        val updated = _profile.value.copy(activeBusId = busId).sanitized()
        _profile.value = updated
        onProfileChanged(updated)
        return true
    }

    fun unlockRoute(routeId: String) {
        if (routeId.isBlank()) return
        val updated = _profile.value.copy(
            unlockedRoutes = _profile.value.unlockedRoutes + routeId
        )
        _profile.value = updated
        onProfileChanged(updated)
    }
}
