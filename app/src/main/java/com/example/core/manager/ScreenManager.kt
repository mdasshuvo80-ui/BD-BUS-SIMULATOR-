package com.example.core.manager

import com.example.core.model.GameScreen
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class ScreenManager(
    initialScreen: GameScreen = GameScreen.BOOT
) {
    private val backStack = ArrayDeque<GameScreen>()

    private val _currentScreen = MutableStateFlow(initialScreen)
    val currentScreen: StateFlow<GameScreen> = _currentScreen.asStateFlow()

    private val _canGoBack = MutableStateFlow(false)
    val canGoBack: StateFlow<Boolean> = _canGoBack.asStateFlow()

    fun navigateTo(destination: GameScreen) {
        val current = _currentScreen.value
        if (current == destination) return

        if (destination == GameScreen.MAIN_MENU) {
            backStack.clear()
            _currentScreen.value = GameScreen.MAIN_MENU
            _canGoBack.value = false
            return
        }

        if (current != GameScreen.BOOT) {
            backStack.addLast(current)
        }
        _currentScreen.value = destination
        _canGoBack.value = backStack.isNotEmpty()
    }

    fun navigateBack(): Boolean {
        if (backStack.isEmpty()) {
            if (_currentScreen.value != GameScreen.MAIN_MENU && _currentScreen.value != GameScreen.BOOT) {
                _currentScreen.value = GameScreen.MAIN_MENU
                _canGoBack.value = false
                return true
            }
            return false
        }
        val previous = backStack.removeLast()
        _currentScreen.value = previous
        _canGoBack.value = backStack.isNotEmpty()
        return true
    }

    fun resetToMainMenu() {
        backStack.clear()
        _currentScreen.value = GameScreen.MAIN_MENU
        _canGoBack.value = false
    }
}
