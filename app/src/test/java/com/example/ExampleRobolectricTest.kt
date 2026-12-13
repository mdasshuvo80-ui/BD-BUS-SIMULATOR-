package com.example

import android.content.Context
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.test.core.app.ApplicationProvider
import com.example.core.manager.GameCore
import com.example.core.manager.NoOpAudioManager
import com.example.core.model.AppLanguage
import com.example.core.model.GraphicsQuality
import com.example.core.model.SteeringControlMode
import com.example.core.storage.SaveLoadManager
import com.example.core.storage.SharedPreferencesStorage
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36], qualifiers = "w800dp-h360dp-land")
class ExampleRobolectricTest {

    @get:Rule
    val composeTestRule = createAndroidComposeRule<MainActivity>()

    @Test
    fun `app name matches BD Bus Simulator`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val appName = context.getString(R.string.app_name)
        assertEquals("BD Bus Simulator", appName)
    }

    @Test
    fun `main lobby opens with branding, HUD, Next Trip, START, and navigates all screens`() {
        composeTestRule.waitForIdle()

        // Logo, subtitle, branding, and initial balances
        composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()
        composeTestRule.onNodeWithText("Bangladesh Road Journey").assertIsDisplayed()
        composeTestRule.onNodeWithText("Powered by: Safiyan's Creation").assertIsDisplayed()
        composeTestRule.onNodeWithText("12,500").assertIsDisplayed()
        composeTestRule.onNodeWithText("50").assertIsDisplayed()
        composeTestRule.onNodeWithText("Level: 1").assertIsDisplayed()

        // Next Trip panel & START button visible
        composeTestRule.onNodeWithTag("lobby_next_trip_card").assertIsDisplayed()
        composeTestRule.onNodeWithText("Dhaka → Khulna").assertIsDisplayed()
        composeTestRule.onNodeWithTag("lobby_start_button").assertIsDisplayed()

        // Navigate to Garage and Shop real screens, plus remaining placeholder screens
        composeTestRule.onNodeWithTag("menu_garage").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_bus_card_bd_coach_starter").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("menu_shop").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_bus_card_dhola_paribahan").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        val menuToPlaceholder = listOf(
            "menu_route_select" to "placeholder_card_route_select",
            "menu_achievements" to "placeholder_card_achievements",
            "menu_statistics" to "placeholder_card_statistics",
            "menu_daily_reward" to "placeholder_card_daily_reward"
        )

        menuToPlaceholder.forEach { (menuTag, cardTag) ->
            composeTestRule.onNodeWithTag(menuTag).performClick()
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag(cardTag).assertIsDisplayed()
            composeTestRule.onNodeWithTag("nav_back_button").performClick()
            composeTestRule.waitForIdle()
        }

        // Next Trip card and START button both navigate to Route Select preparation screen
        composeTestRule.onNodeWithTag("lobby_next_trip_card").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("placeholder_card_route_select").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("lobby_start_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("placeholder_card_route_select").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // Navigate to top-right Settings button, change Graphics & Language, and return
        composeTestRule.onNodeWithTag("hud_settings_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("settings_graphics_ultra").performClick()
        composeTestRule.onNodeWithTag("settings_lang_bn").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // Verify Bangla localization applied on lobby
        composeTestRule.onNodeWithText("গ্যারেজ").assertIsDisplayed()

        // Switch back to English for Wallet test
        composeTestRule.onNodeWithTag("hud_settings_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("settings_lang_en").performClick()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // Open Profile & Wallet screen, test valid & invalid spending
        composeTestRule.onNodeWithTag("hud_profile_card").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("wallet_add_coins_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onAllNodesWithText("13,500").assertCountEquals(2)

        composeTestRule.onNodeWithTag("wallet_add_diamonds_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onAllNodesWithText("60").assertCountEquals(2)

        composeTestRule.onNodeWithTag("wallet_test_invalid_spend_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("wallet_feedback_banner").assertIsDisplayed()
        // Balance must remain unchanged after invalid spend
        composeTestRule.onAllNodesWithText("13,500").assertCountEquals(2)

        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // Exit dialog opens and cancels cleanly
        composeTestRule.onNodeWithTag("menu_exit").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("exit_cancel_button").performClick()
        composeTestRule.waitForIdle()
    }

    @Test
    fun `bus shop filters, details, purchases, insufficient funds, and garage integration work end to end`() {
        composeTestRule.waitForIdle()

        // 1. Check initial Garage only shows starter bus (never unpurchased buses)
        composeTestRule.onNodeWithTag("menu_garage").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_bus_card_bd_coach_starter").assertIsDisplayed()
        composeTestRule.onNodeWithTag("garage_active_badge").assertIsDisplayed()
        composeTestRule.onAllNodesWithText("Dhola Paribahan").assertCountEquals(0)
        composeTestRule.onAllNodesWithText("Eagle Paribahan").assertCountEquals(0)

        // 2. Open Shop directly from Garage
        composeTestRule.onNodeWithTag("garage_open_shop_button").performClick()
        composeTestRule.waitForIdle()

        // Verify 3D Three.js showroom WebView, exterior angles, door toggle, and zoom controls (NO driving controls in Shop)
        composeTestRule.onNodeWithTag("showroom_3d_webview").assertIsDisplayed()
        composeTestRule.onNodeWithTag("preview_angle_front").performClick()
        composeTestRule.onNodeWithTag("preview_angle_side").performClick()
        composeTestRule.onNodeWithTag("preview_angle_right").performClick()
        composeTestRule.onNodeWithTag("preview_angle_rear").performClick()
        composeTestRule.onNodeWithTag("preview_door_toggle").performClick()
        composeTestRule.onNodeWithTag("preview_angle_34").performClick()
        composeTestRule.onNodeWithTag("preview_zoom_in").performClick()
        composeTestRule.onNodeWithTag("preview_zoom_out").performClick()
        composeTestRule.onNodeWithTag("preview_reset_camera").performClick()
        composeTestRule.onAllNodes(hasTestTag("preview_angle_interior")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_ind_left")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_steer_left")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_gas")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_brake")).assertCountEquals(0)
        composeTestRule.onAllNodesWithText("3D Three.js Coach").assertCountEquals(0)
        composeTestRule.waitForIdle()

        // 3. Test category filters
        composeTestRule.onNodeWithTag("shop_filter_row")
            .performScrollToNode(hasTestTag("shop_filter_sleeper_coach"))
        composeTestRule.onNodeWithTag("shop_filter_sleeper_coach").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_bus_card_eagle_paribahan").assertIsDisplayed()
        composeTestRule.onAllNodesWithText("Dhola Paribahan").assertCountEquals(0)

        composeTestRule.onNodeWithTag("shop_filter_row")
            .performScrollToNode(hasTestTag("shop_filter_all"))
        composeTestRule.onNodeWithTag("shop_filter_all").performClick()
        composeTestRule.waitForIdle()

        // 4. Open Bus Details dialog for Dhola Paribahan & verify estimated stats note
        composeTestRule.onNodeWithTag("shop_bus_list")
            .performScrollToNode(hasTestTag("shop_bus_card_dhola_paribahan"))
        composeTestRule.onNodeWithTag("shop_bus_card_dhola_paribahan").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_details_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("* Estimated game statistics for simulation balance").assertIsDisplayed()
        composeTestRule.onNodeWithTag("details_close_button").performClick()
        composeTestRule.waitForIdle()

        // 5. Try purchasing Dhola Paribahan (15,000 coins) with initial 12,500 coins -> insufficient funds
        composeTestRule.onNodeWithTag("shop_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("confirm_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_feedback_banner").assertIsDisplayed()
        composeTestRule.onNodeWithText("12,500").assertIsDisplayed()
        composeTestRule.onNodeWithTag("shop_buy_button").assertIsDisplayed()

        // 6. Purchase Eagle Paribahan (40 Diamonds) with initial 50 Diamonds -> succeeds, 10 left, OWNED
        composeTestRule.onNodeWithTag("shop_bus_list")
            .performScrollToNode(hasTestTag("shop_bus_card_eagle_paribahan"))
        composeTestRule.onNodeWithTag("shop_bus_card_eagle_paribahan").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("confirm_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("10").assertIsDisplayed()
        composeTestRule.onNodeWithTag("shop_owned_button").assertIsDisplayed()

        // 7. Add coins in Profile/Wallet so we can buy Dhola Paribahan (15,000 coins)
        composeTestRule.onNodeWithTag("hud_profile_card").performClick()
        composeTestRule.waitForIdle()
        repeat(3) {
            composeTestRule.onNodeWithTag("wallet_add_coins_button").performClick()
            composeTestRule.waitForIdle()
        }
        composeTestRule.onAllNodesWithText("15,500").assertCountEquals(2)
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // Buy Dhola Paribahan now
        composeTestRule.onNodeWithTag("shop_bus_list")
            .performScrollToNode(hasTestTag("shop_bus_card_dhola_paribahan"))
        composeTestRule.onNodeWithTag("shop_bus_card_dhola_paribahan").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("confirm_buy_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithText("500").assertIsDisplayed()
        composeTestRule.onNodeWithTag("shop_owned_button").assertIsDisplayed()

        // 8. Tap OWNED button -> opens Garage with newly purchased buses and lets player equip one
        composeTestRule.onNodeWithTag("shop_owned_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_bus_list")
            .performScrollToNode(hasTestTag("garage_bus_card_eagle_paribahan"))
        composeTestRule.onNodeWithTag("garage_bus_card_eagle_paribahan").assertIsDisplayed()
        composeTestRule.onNodeWithTag("garage_bus_list")
            .performScrollToNode(hasTestTag("garage_bus_card_dhola_paribahan"))
        composeTestRule.onNodeWithTag("garage_bus_card_dhola_paribahan").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_select_bus_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_active_badge").assertIsDisplayed()
        composeTestRule.onNodeWithTag("showroom_3d_webview").assertIsDisplayed()
        composeTestRule.onNodeWithTag("preview_angle_front").performClick()
        composeTestRule.onNodeWithTag("preview_door_toggle").performClick()
        composeTestRule.onNodeWithTag("preview_zoom_in").performClick()
        composeTestRule.onAllNodes(hasTestTag("preview_angle_interior")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_steer_left")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_gas")).assertCountEquals(0)
        composeTestRule.waitForIdle()
    }

    @Test
    fun `shared preferences persistence survives fresh GameCore boot`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val storage = SharedPreferencesStorage(context, "test_persistence_prefs")
        val firstCore = GameCore(SaveLoadManager(storage), audioManager = NoOpAudioManager())
        firstCore.boot()
        firstCore.walletManager.spendCoins(500L)
        firstCore.purchaseBus("eagle_paribahan")
        firstCore.selectActiveBus("eagle_paribahan")
        firstCore.settingsManager.setGraphicsQuality(GraphicsQuality.LOW)
        firstCore.settingsManager.setLanguage(AppLanguage.BANGLA)
        firstCore.settingsManager.setSteeringMode(SteeringControlMode.WHEEL)
        firstCore.settingsManager.setControlScale(1.25f)
        firstCore.settingsManager.setControlOffsetY(18f)
        firstCore.settingsManager.setControlOpacity(0.70f)

        val reloadedCore = GameCore(SaveLoadManager(storage), audioManager = NoOpAudioManager())
        reloadedCore.boot()
        assertEquals(12_000L, reloadedCore.walletManager.balance.value.coins)
        assertEquals(10L, reloadedCore.walletManager.balance.value.diamonds)
        assertTrue("eagle_paribahan" in reloadedCore.profileManager.profile.value.unlockedBuses)
        assertEquals("eagle_paribahan", reloadedCore.profileManager.profile.value.activeBusId)
        assertEquals(GraphicsQuality.LOW, reloadedCore.settingsManager.settings.value.graphicsQuality)
        assertEquals(AppLanguage.BANGLA, reloadedCore.settingsManager.settings.value.language)
        assertEquals(SteeringControlMode.WHEEL, reloadedCore.settingsManager.settings.value.steeringMode)
        assertEquals(1.25f, reloadedCore.settingsManager.settings.value.controlScale, 0.01f)
        assertEquals(18f, reloadedCore.settingsManager.settings.value.controlOffsetY, 0.01f)
        assertEquals(0.70f, reloadedCore.settingsManager.settings.value.controlOpacity, 0.01f)
    }

    @Test
    fun `every lobby button, HUD shortcut, START, and back navigation works repeatedly`() {
        composeTestRule.waitForIdle()

        // 1. Verify Coins and Diamonds pills open Profile/Wallet and system Back returns to Main Lobby
        listOf("hud_coins_pill", "hud_diamonds_pill", "hud_profile_card").forEach { tag ->
            composeTestRule.onNodeWithTag(tag).performClick()
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag("profile_save_name_button").assertIsDisplayed()
            composeTestRule.runOnUiThread {
                composeTestRule.activity.onBackPressedDispatcher.onBackPressed()
            }
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()
        }

        // 2. Verify Settings button opens Settings and nav_back_button returns to Main Lobby
        composeTestRule.onNodeWithTag("hud_settings_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("settings_graphics_ultra").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()

        // 3. Verify Garage & Shop open and return to Main Lobby via system Back and Back button
        composeTestRule.onNodeWithTag("menu_garage").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("garage_bus_card_bd_coach_starter").assertIsDisplayed()
        composeTestRule.runOnUiThread {
            composeTestRule.activity.onBackPressedDispatcher.onBackPressed()
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()

        composeTestRule.onNodeWithTag("menu_shop").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("shop_bus_card_dhola_paribahan").assertIsDisplayed()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()

        // 4. Verify Route Select, Achievements, Statistics, Daily Reward, and START via placeholder_back_button
        val destinations = listOf(
            "menu_route_select" to "placeholder_card_route_select",
            "menu_achievements" to "placeholder_card_achievements",
            "menu_statistics" to "placeholder_card_statistics",
            "menu_daily_reward" to "placeholder_card_daily_reward",
            "lobby_next_trip_card" to "placeholder_card_route_select",
            "lobby_start_button" to "placeholder_card_route_select"
        )
        destinations.forEach { (triggerTag, expectedCardTag) ->
            composeTestRule.onNodeWithTag(triggerTag).performClick()
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag(expectedCardTag).assertIsDisplayed()
            composeTestRule.onNodeWithTag("placeholder_back_button").performClick()
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()
        }

        // 5. Verify Main Lobby remains fully interactive after full cycle (Exit opens and cancels)
        composeTestRule.onNodeWithTag("menu_exit").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("exit_cancel_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("lobby_start_button").assertIsDisplayed()
    }

    @Test
    fun `ai road traffic driving gameplay launches from route select and stays disabled in shop and garage`() {
        composeTestRule.waitForIdle()

        // 1. Shop & Garage must NOT show Driving Gameplay traffic HUD or Driver controls
        composeTestRule.onNodeWithTag("menu_shop").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onAllNodesWithText("HIGHWAY").assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_gas")).assertCountEquals(0)
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("menu_garage").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onAllNodesWithText("HIGHWAY").assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_gas")).assertCountEquals(0)
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        // 2. Main Menu START -> Route Select -> Select route & High Traffic -> Launch Driving Mode
        composeTestRule.onNodeWithTag("lobby_start_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("route_card_dhaka_chattogram").performClick()
        composeTestRule.onNodeWithTag("route_density_high").performClick()
        composeTestRule.onNodeWithTag("start_driving_button").performClick()
        composeTestRule.waitForIdle()

        // 3. Verify Active Driving HUD, density toggle, driver signals, camera switch, steering & pedals
        composeTestRule.onNodeWithTag("driving_gameplay_screen").assertIsDisplayed()
        composeTestRule.onNodeWithTag("driving_speed_hud").assertIsDisplayed()
        composeTestRule.onNodeWithTag("driving_zone_badge").assertIsDisplayed()
        composeTestRule.onNodeWithTag("driving_density_chip").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_ind_left").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_hazard").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_ind_right").assertIsDisplayed().performClick()
        // Headlight dipper cycles LOW -> HIGH -> OFF -> LOW
        composeTestRule.onNodeWithTag("driver_headlights").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_headlights").performClick()
        composeTestRule.onNodeWithTag("driver_headlights").performClick()
        composeTestRule.onNodeWithTag("driver_night_dash").assertIsDisplayed().performClick()
        // Gear selector R / N / D
        composeTestRule.onNodeWithTag("driver_gear_r").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_gear_n").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_gear_d").assertIsDisplayed().performClick()
        // Buttons steering -> Quick toggle to Rotary Wheel -> Toggle back
        composeTestRule.onNodeWithTag("driver_steer_left").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_steer_right").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_steer_mode_toggle").assertIsDisplayed().performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("driver_steer_wheel").assertIsDisplayed()
        composeTestRule.onNodeWithTag("driver_steer_mode_toggle").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("driver_steer_left").assertIsDisplayed()
        composeTestRule.onNodeWithTag("driver_pedal_gas").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driver_pedal_brake").assertIsDisplayed().performClick()
        composeTestRule.onNodeWithTag("driving_camera_toggle").assertIsDisplayed().performClick()
        composeTestRule.waitForIdle()

        // 4. Exit Driving Mode cleanly back to Route Select -> Main Menu (Traffic & Controls turned off)
        composeTestRule.onNodeWithTag("driving_exit_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onAllNodes(hasTestTag("driving_gameplay_screen")).assertCountEquals(0)
        composeTestRule.onAllNodes(hasTestTag("driver_pedal_gas")).assertCountEquals(0)
        composeTestRule.onNodeWithTag("placeholder_card_route_select").assertIsDisplayed()
        composeTestRule.onNodeWithTag("placeholder_back_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("lobby_brand_logo").assertIsDisplayed()
    }

    @Test
    fun `showroom webview recovers from renderer process crashes and displays reload fallback`() {
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("menu_shop").performClick()
        composeTestRule.waitForIdle()

        fun findWebView(root: android.view.View): android.webkit.WebView? {
            if (root is android.webkit.WebView) return root
            if (root is android.view.ViewGroup) {
                for (i in 0 until root.childCount) {
                    val found = findWebView(root.getChildAt(i))
                    if (found != null) return found
                }
            }
            return null
        }

        composeTestRule.onNodeWithTag("showroom_3d_webview").assertIsDisplayed()

        // 1st and 2nd renderer crashes auto-recover without killing the activity
        repeat(2) { attempt ->
            composeTestRule.runOnUiThread {
                val wv = findWebView(composeTestRule.activity.window.decorView)
                    ?: error("Expected WebView in decorView on recovery attempt $attempt")
                val client = wv.webViewClient
                val handled = client.onRenderProcessGone(wv, null)
                assertTrue(handled)
            }
            composeTestRule.waitForIdle()
            composeTestRule.onNodeWithTag("showroom_3d_webview").assertIsDisplayed()
        }

        // 3rd renderer crash falls back to reload card, which can reload the 3D stage
        composeTestRule.runOnUiThread {
            val wv = findWebView(composeTestRule.activity.window.decorView)
                ?: error("Expected WebView in decorView before fallback crash")
            assertTrue(wv.webViewClient.onRenderProcessGone(wv, null))
        }
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("showroom_3d_fallback").assertIsDisplayed()
        composeTestRule.onNodeWithTag("showroom_retry_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("showroom_3d_webview").assertIsDisplayed()
    }

    @Test
    fun `settings steering wheel mode switches gameplay to rotary wheel`() {
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("hud_settings_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("settings_steer_mode_wheel").performScrollTo().performClick()
        composeTestRule.onNodeWithTag("nav_back_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("lobby_start_button").performClick()
        composeTestRule.waitForIdle()
        composeTestRule.onNodeWithTag("start_driving_button").performClick()
        composeTestRule.waitForIdle()

        composeTestRule.onNodeWithTag("driver_steer_wheel").assertIsDisplayed()
        composeTestRule.onAllNodes(hasTestTag("driver_steer_left")).assertCountEquals(0)
    }
}
