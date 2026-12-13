package com.example

import com.example.core.manager.GameCore
import com.example.core.manager.NoOpAudioManager
import com.example.core.model.AppLanguage
import com.example.core.model.BootState
import com.example.core.model.BusCatalog
import com.example.core.model.BusCategory
import com.example.core.model.CurrencyType
import com.example.core.model.GameScreen
import com.example.core.model.GraphicsQuality
import com.example.core.model.PlayerProfile
import com.example.core.model.PurchaseResult
import com.example.core.model.TransactionResult
import com.example.core.model.WalletBalance
import com.example.core.storage.InMemoryStorage
import com.example.core.storage.LoadResult
import com.example.core.storage.SaveLoadManager
import com.example.core.storage.StorageBackend
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GameCoreUnitTest {

    @Test
    fun `initial defaults match specification`() {
        val storage = InMemoryStorage()
        val core = GameCore(SaveLoadManager(storage), audioManager = NoOpAudioManager())

        val boot = core.boot()
        assertTrue(boot is BootState.Ready)
        assertEquals(GameScreen.MAIN_MENU, core.screenManager.currentScreen.value)
        assertEquals(1, core.profileManager.profile.value.level)
        assertEquals(12_500L, core.walletManager.balance.value.coins)
        assertEquals(50L, core.walletManager.balance.value.diamonds)
        assertEquals(setOf(BusCatalog.STARTER_BUS_ID), core.profileManager.profile.value.unlockedBuses)
        assertEquals(BusCatalog.STARTER_BUS_ID, core.profileManager.profile.value.activeBusId)
    }

    @Test
    fun `wallet validates transactions and rejects invalid or negative spending`() {
        val storage = InMemoryStorage()
        val core = GameCore(SaveLoadManager(storage), audioManager = NoOpAudioManager())
        core.boot()

        // Valid add and spend
        val addCoins = core.walletManager.addCoins(500L)
        assertTrue(addCoins is TransactionResult.Success)
        assertEquals(13_000L, core.walletManager.balance.value.coins)

        val spendCoins = core.walletManager.spendCoins(3_000L)
        assertTrue(spendCoins is TransactionResult.Success)
        assertEquals(10_000L, core.walletManager.balance.value.coins)

        val addDiamonds = core.walletManager.addDiamonds(25L)
        assertTrue(addDiamonds is TransactionResult.Success)
        assertEquals(75L, core.walletManager.balance.value.diamonds)

        val spendDiamonds = core.walletManager.spendDiamonds(15L)
        assertTrue(spendDiamonds is TransactionResult.Success)
        assertEquals(60L, core.walletManager.balance.value.diamonds)

        // Invalid zero / negative amounts
        assertTrue(core.walletManager.addCoins(0L) is TransactionResult.InvalidAmount)
        assertTrue(core.walletManager.spendCoins(-100L) is TransactionResult.InvalidAmount)
        assertTrue(core.walletManager.addDiamonds(-5L) is TransactionResult.InvalidAmount)
        assertTrue(core.walletManager.spendDiamonds(0L) is TransactionResult.InvalidAmount)

        // Insufficient funds rejected without negative balance
        val overCoins = core.walletManager.spendCoins(50_000L)
        assertTrue(overCoins is TransactionResult.InsufficientFunds)
        assertEquals(10_000L, core.walletManager.balance.value.coins)

        val overDiamonds = core.walletManager.spendDiamonds(500L)
        assertTrue(overDiamonds is TransactionResult.InsufficientFunds)
        assertEquals(60L, core.walletManager.balance.value.diamonds)
    }

    @Test
    fun `profile level and experience progress cleanly`() {
        val core = GameCore(SaveLoadManager(InMemoryStorage()), audioManager = NoOpAudioManager())
        core.boot()

        assertTrue(core.profileManager.updatePlayerName("Safiyan"))
        assertFalse(core.profileManager.updatePlayerName("   "))
        assertTrue(core.profileManager.selectAvatar("driver_express"))

        // Level 1 requires 500 XP -> adding 650 XP reaches Level 2 with 150 XP remaining
        val updated = core.profileManager.addExperience(650)
        assertEquals(2, updated.level)
        assertEquals(150, updated.experiencePoints)
    }

    @Test
    fun `save data and settings survive reinitialization`() {
        val sharedStorage = InMemoryStorage()
        val firstCore = GameCore(SaveLoadManager(sharedStorage), audioManager = NoOpAudioManager())
        firstCore.boot()

        firstCore.profileManager.updatePlayerName("Dhaka Captain")
        firstCore.profileManager.addExperience(550)
        firstCore.walletManager.spendCoins(2_500L)
        firstCore.walletManager.addDiamonds(10L)
        firstCore.settingsManager.setGraphicsQuality(GraphicsQuality.ULTRA)
        firstCore.settingsManager.setLanguage(AppLanguage.BANGLA)
        firstCore.settingsManager.setMuted(true)
        firstCore.settingsManager.setControlSensitivity(1.45f)

        // Simulate app reopen with a brand-new GameCore reading same storage
        val secondCore = GameCore(SaveLoadManager(sharedStorage), audioManager = NoOpAudioManager())
        val boot = secondCore.boot()
        assertTrue(boot is BootState.Ready)

        assertEquals("Dhaka Captain", secondCore.profileManager.profile.value.playerName)
        assertEquals(2, secondCore.profileManager.profile.value.level)
        assertEquals(10_000L, secondCore.walletManager.balance.value.coins)
        assertEquals(60L, secondCore.walletManager.balance.value.diamonds)
        assertEquals(GraphicsQuality.ULTRA, secondCore.settingsManager.settings.value.graphicsQuality)
        assertEquals(AppLanguage.BANGLA, secondCore.settingsManager.settings.value.language)
        assertTrue(secondCore.settingsManager.settings.value.isMuted)
        assertEquals(1.45f, secondCore.settingsManager.settings.value.controlSensitivity, 0.01f)
        assertEquals(0f, secondCore.audioManager.state.value.effectiveMusicVolume, 0.001f)
    }

    @Test
    fun `corrupted save data recovers safely to default values`() {
        val storage = InMemoryStorage()
        storage.write(SaveLoadManager.KEY_SAVE_DATA, "{not-valid-json!!!")

        val saveManager = SaveLoadManager(storage)
        val loadResult = saveManager.load()

        assertTrue(loadResult is LoadResult.RecoveredFromCorruption)
        assertEquals(WalletBalance.INITIAL_COINS, loadResult.data.wallet.coins)
        assertEquals(WalletBalance.INITIAL_DIAMONDS, loadResult.data.wallet.diamonds)
        assertEquals(PlayerProfile.DEFAULT_LEVEL, loadResult.data.profile.level)
    }

    @Test
    fun `startup error is handled cleanly when storage throws`() {
        val brokenStorage = object : StorageBackend {
            override fun read(key: String): String? = throw IllegalStateException("Storage offline")
            override fun write(key: String, value: String): Boolean = false
            override fun remove(key: String): Boolean = false
        }
        val core = GameCore(SaveLoadManager(brokenStorage), audioManager = NoOpAudioManager())
        val boot = core.boot()
        assertTrue(boot is BootState.Error)
        assertEquals(GameScreen.BOOT, core.screenManager.currentScreen.value)
    }

    @Test
    fun `screen navigation and backstack work across all menu screens`() {
        val core = GameCore(SaveLoadManager(InMemoryStorage()), audioManager = NoOpAudioManager())
        core.boot()

        val targets = listOf(
            GameScreen.GARAGE,
            GameScreen.ROUTE_SELECT,
            GameScreen.SHOP,
            GameScreen.ACHIEVEMENTS,
            GameScreen.STATISTICS,
            GameScreen.DAILY_REWARD,
            GameScreen.SETTINGS,
            GameScreen.PROFILE_WALLET
        )

        targets.forEach { target ->
            core.navigateTo(target)
            assertEquals(target, core.screenManager.currentScreen.value)
            assertTrue(core.navigateBack())
            assertEquals(GameScreen.MAIN_MENU, core.screenManager.currentScreen.value)
        }
    }

    @Test
    fun `bus catalog filters and pricing match specification`() {
        assertEquals(4, BusCatalog.shopBuses.size)
        assertEquals(4, BusCatalog.filterShopBuses(BusCategory.ALL).size)
        assertEquals(4, BusCatalog.filterShopBuses(BusCategory.SOUTH_BENGAL).size)
        assertEquals(3, BusCatalog.filterShopBuses(BusCategory.AC_COACH).size)
        assertEquals(1, BusCatalog.filterShopBuses(BusCategory.NON_AC_COACH).size)
        assertEquals(3, BusCatalog.filterShopBuses(BusCategory.LUXURY_COACH).size)
        assertEquals(1, BusCatalog.filterShopBuses(BusCategory.SLEEPER_COACH).size)

        val dhola = BusCatalog.findById("dhola_paribahan")!!
        assertEquals(15_000L, dhola.price)
        assertEquals(CurrencyType.COINS, dhola.currency)

        val emad = BusCatalog.findById("emad_paribahan")!!
        assertEquals(20_000L, emad.price)
        assertEquals(CurrencyType.COINS, emad.currency)

        val sakura = BusCatalog.findById("sakura_paribahan")!!
        assertEquals(30_000L, sakura.price)
        assertEquals(CurrencyType.COINS, sakura.currency)

        val eagle = BusCatalog.findById("eagle_paribahan")!!
        assertEquals(40L, eagle.price)
        assertEquals(CurrencyType.DIAMONDS, eagle.currency)
    }

    @Test
    fun `bus shop validates balances, prevents duplicates, updates garage, and persists purchases`() {
        val sharedStorage = InMemoryStorage()
        val core = GameCore(SaveLoadManager(sharedStorage), audioManager = NoOpAudioManager())
        core.boot()

        // Initial 12,500 coins cannot buy 15,000-coin Dhola Paribahan
        val insufficientCoinBuy = core.purchaseBus("dhola_paribahan")
        assertTrue(insufficientCoinBuy is PurchaseResult.InsufficientFunds)
        assertEquals(12_500L, core.walletManager.balance.value.coins)
        assertFalse("dhola_paribahan" in core.profileManager.profile.value.unlockedBuses)
        assertFalse(core.selectActiveBus("dhola_paribahan"))

        // Initial 50 diamonds CAN buy 40-diamond Eagle Paribahan
        val diamondBuy = core.purchaseBus("eagle_paribahan")
        assertTrue(diamondBuy is PurchaseResult.Success)
        assertEquals(10L, core.walletManager.balance.value.diamonds)
        assertTrue("eagle_paribahan" in core.profileManager.profile.value.unlockedBuses)

        // Duplicate purchase of Eagle Paribahan is blocked without deducting diamonds
        val duplicateDiamondBuy = core.purchaseBus("eagle_paribahan")
        assertTrue(duplicateDiamondBuy is PurchaseResult.AlreadyOwned)
        assertEquals(10L, core.walletManager.balance.value.diamonds)

        // Insufficient diamonds on a hypothetical repeat or balance check still keeps >= 0
        // Add coins and purchase Dhola Paribahan
        core.walletManager.addCoins(5_000L) // 17,500 coins
        val coinBuy = core.purchaseBus("dhola_paribahan")
        assertTrue(coinBuy is PurchaseResult.Success)
        assertEquals(2_500L, core.walletManager.balance.value.coins)
        assertTrue("dhola_paribahan" in core.profileManager.profile.value.unlockedBuses)

        // Duplicate coin purchase blocked without deducting coins
        val duplicateCoinBuy = core.purchaseBus("dhola_paribahan")
        assertTrue(duplicateCoinBuy is PurchaseResult.AlreadyOwned)
        assertEquals(2_500L, core.walletManager.balance.value.coins)

        // Select purchased bus in Garage
        assertTrue(core.selectActiveBus("dhola_paribahan"))
        assertEquals("dhola_paribahan", core.profileManager.profile.value.activeBusId)

        // Reboot new GameCore from same storage -> owned buses, active bus, and balances persist
        val reloaded = GameCore(SaveLoadManager(sharedStorage), audioManager = NoOpAudioManager())
        assertTrue(reloaded.boot() is BootState.Ready)
        assertEquals(2_500L, reloaded.walletManager.balance.value.coins)
        assertEquals(10L, reloaded.walletManager.balance.value.diamonds)
        assertTrue("eagle_paribahan" in reloaded.profileManager.profile.value.unlockedBuses)
        assertTrue("dhola_paribahan" in reloaded.profileManager.profile.value.unlockedBuses)
        assertEquals("dhola_paribahan", reloaded.profileManager.profile.value.activeBusId)
    }
}
