package com.example.ui.components

import android.annotation.SuppressLint
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.annotation.RequiresApi
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.automirrored.filled.RotateLeft
import androidx.compose.material.icons.automirrored.filled.RotateRight
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CenterFocusStrong
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.NightsStay
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.filled.SensorDoor
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.core.localization.LocalizedStrings
import com.example.core.model.BusCategory
import com.example.core.model.BusModel
import com.example.core.model.GameSettings
import com.example.core.model.SteeringControlMode
import com.example.ui.theme.AzurePrimary
import com.example.ui.theme.BangladeshEmerald
import com.example.ui.theme.BorderBlue
import com.example.ui.theme.DeepNavy
import com.example.ui.theme.GoldCoin
import com.example.ui.theme.SkyGlow
import com.example.ui.theme.TextPrimary
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sin

enum class ShowroomAngle(val degrees: Float, val jsPreset: String) {
    FRONT(0f, "front"),
    THREE_QUARTER(38f, "three_quarter"),
    SIDE(90f, "left"),
    RIGHT_SIDE(-90f, "right"),
    REAR(180f, "rear"),
    INTERIOR(24f, "driver"),
    CHASE(180f, "chase")
}

data class DrivingTelemetry(
    val speedKmh: Int = 0,
    val gear: String = "N",
    val roadZone: String = "highway",
    val trafficDensity: String = "medium",
    val collisionCount: Int = 0,
    val lastCollisionType: String = "",
    val activeTrafficCount: Int = 0
)

private class DrivingHudBridge(
    private val onUpdate: (DrivingTelemetry) -> Unit
) {
    private val mainHandler = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun onTelemetry(jsonText: String) {
        runCatching {
            val obj = JSONObject(jsonText)
            val data = DrivingTelemetry(
                speedKmh = obj.optInt("speedKmh", 0),
                gear = obj.optString("gear", "N"),
                roadZone = obj.optString("roadZone", "highway"),
                trafficDensity = obj.optString("trafficDensity", "medium"),
                collisionCount = obj.optInt("collisionCount", 0),
                lastCollisionType = obj.optString("lastCollisionType", ""),
                activeTrafficCount = obj.optInt("activeTrafficCount", 0)
            )
            mainHandler.post { onUpdate(data) }
        }
    }
}

@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
@Composable
fun BusShowroomStage(
    bus: BusModel,
    targetAngleDegrees: Float,
    onDragAngle: (Float) -> Unit,
    onSelectAngle: (ShowroomAngle) -> Unit,
    strings: LocalizedStrings,
    modifier: Modifier = Modifier,
    settings: GameSettings = GameSettings(),
    onSteeringModeChange: (SteeringControlMode) -> Unit = {},
    sceneMode: String = "showroom",
    enableAiTraffic: Boolean = false,
    trafficDensity: String = "medium",
    initialAngle: ShowroomAngle = ShowroomAngle.THREE_QUARTER,
    showShowroomAngleStrip: Boolean = true,
    onDrivingTelemetry: ((DrivingTelemetry) -> Unit)? = null
) {
    val isGameplayScene = sceneMode == "gameplay"
    val safeInitialAngle = if (isGameplayScene) initialAngle else ShowroomAngle.THREE_QUARTER

    var activeAngle by remember(bus.id, safeInitialAngle, sceneMode) { mutableStateOf(safeInitialAngle) }
    var doorOpen by remember(bus.id) { mutableStateOf(false) }
    var leftIndOn by remember(bus.id) { mutableStateOf(false) }
    var rightIndOn by remember(bus.id) { mutableStateOf(false) }
    var hazardOn by remember(bus.id) { mutableStateOf(false) }
    var headlightMode by remember(bus.id) { mutableStateOf("low") } // "off", "low", "high"
    var nightDashOn by remember(bus.id) { mutableStateOf(true) }
    var selectedGear by remember(bus.id) { mutableStateOf("D") } // "R", "N", "D"
    var steerTarget by remember(bus.id) { mutableFloatStateOf(0f) }
    var throttleActive by remember(bus.id) { mutableStateOf(false) }
    var brakeActive by remember(bus.id) { mutableStateOf(false) }

    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var pageReady by remember { mutableStateOf(false) }
    var rendererGeneration by remember { mutableIntStateOf(0) }
    var crashRetries by remember { mutableIntStateOf(0) }
    var rendererFailed by remember { mutableStateOf(false) }

    val lifecycleOwner = LocalLifecycleOwner.current

    val hudScale = settings.controlScale.coerceIn(GameSettings.MIN_CONTROL_SCALE, GameSettings.MAX_CONTROL_SCALE)
    val hudOffsetY = (-settings.controlOffsetY.coerceIn(GameSettings.MIN_CONTROL_OFFSET_Y, GameSettings.MAX_CONTROL_OFFSET_Y)).dp
    val hudAlpha = settings.controlOpacity.coerceIn(GameSettings.MIN_CONTROL_OPACITY, GameSettings.MAX_CONTROL_OPACITY)

    val coachConfigJson = remember(bus) {
        buildCoachConfigJson(bus)
    }

    LaunchedEffect(coachConfigJson, pageReady, sceneMode, enableAiTraffic, trafficDensity) {
        if (pageReady) {
            val effectiveTraffic = isGameplayScene && enableAiTraffic
            webViewRef?.runShowroomJs(
                "window.BDShowroom && (" +
                    "window.BDShowroom.setSceneMode('$sceneMode'), " +
                    "window.BDShowroom.setCoachConfig($coachConfigJson), " +
                    "window.BDShowroom.setTrafficDensity('$trafficDensity'), " +
                    "window.BDShowroom.setGameplayTrafficActive($effectiveTraffic), " +
                    "window.BDShowroom.setDoorOpen($doorOpen), " +
                    "window.BDShowroom.setHeadlightMode && window.BDShowroom.setHeadlightMode('$headlightMode'), " +
                    "window.BDShowroom.setGear && window.BDShowroom.setGear('$selectedGear'), " +
                    "window.BDShowroom.toggleParkingLights($nightDashOn), " +
                    "window.BDShowroom.toggleLeftIndicator($leftIndOn), " +
                    "window.BDShowroom.toggleRightIndicator($rightIndOn), " +
                    "window.BDShowroom.toggleHazard($hazardOn)" +
                    ");"
            )
        }
    }

    LaunchedEffect(targetAngleDegrees, sceneMode, initialAngle) {
        if (showShowroomAngleStrip || !isGameplayScene) {
            activeAngle = matchPresetFromDegrees(targetAngleDegrees, activeAngle)
            if (activeAngle == ShowroomAngle.INTERIOR || activeAngle == ShowroomAngle.CHASE) {
                activeAngle = ShowroomAngle.THREE_QUARTER
            }
        } else {
            activeAngle = initialAngle
            if (pageReady) {
                webViewRef?.runShowroomJs(
                    "window.BDShowroom && window.BDShowroom.setCameraAngle('${initialAngle.jsPreset}');"
                )
            }
        }
    }

    DisposableEffect(lifecycleOwner, webViewRef) {
        val observer = LifecycleEventObserver { _, event ->
            when (event) {
                Lifecycle.Event.ON_PAUSE -> {
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setPaused(true);")
                    webViewRef?.onPause()
                }
                Lifecycle.Event.ON_RESUME -> {
                    webViewRef?.onResume()
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setPaused(false);")
                }
                else -> Unit
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose {
            lifecycleOwner.lifecycle.removeObserver(observer)
        }
    }

    Box(
        modifier = modifier.background(
            Brush.verticalGradient(
                colors = listOf(
                    Color(0xFF0B1C34),
                    Color(0xFF071326),
                    Color(0xFF040B16)
                )
            )
        )
    ) {
        if (rendererFailed) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .testTag("showroom_3d_fallback"),
                contentAlignment = Alignment.Center
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = DeepNavy.copy(alpha = 0.92f),
                    border = BorderStroke(1.dp, BorderBlue)
                ) {
                    Column(
                        modifier = Modifier.padding(16.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = bus.operatorName,
                            style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold),
                            color = TextPrimary
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Button(
                            onClick = {
                                crashRetries = 0
                                rendererFailed = false
                                pageReady = false
                                rendererGeneration += 1
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = AzurePrimary),
                            modifier = Modifier.testTag("showroom_retry_button")
                        ) {
                            Text("Reload 3D View", color = TextPrimary)
                        }
                    }
                }
            }
        } else {
            key(rendererGeneration) {
                AndroidView(
                    modifier = Modifier
                        .fillMaxSize()
                        .testTag("showroom_3d_webview"),
                    factory = { context ->
                        WebView(context).apply {
                            layoutParams = ViewGroup.LayoutParams(
                                ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT
                            )
                            setBackgroundColor(0xFF071324.toInt())
                            isHorizontalScrollBarEnabled = false
                            isVerticalScrollBarEnabled = false
                            overScrollMode = View.OVER_SCROLL_NEVER

                            this@apply.getSettings().apply {
                                javaScriptEnabled = true
                                domStorageEnabled = true
                                allowFileAccess = true
                                allowContentAccess = true
                                setSupportZoom(false)
                                builtInZoomControls = false
                                displayZoomControls = false
                                useWideViewPort = true
                                loadWithOverviewMode = true
                                cacheMode = WebSettings.LOAD_DEFAULT
                            }

                            setOnTouchListener { v, _ ->
                                v.parent?.requestDisallowInterceptTouchEvent(true)
                                false
                            }

                            if (onDrivingTelemetry != null) {
                                addJavascriptInterface(DrivingHudBridge(onDrivingTelemetry), "BDAndroidHud")
                            }

                            val appContext = context.applicationContext
                            webViewClient = object : WebViewClient() {
                                override fun shouldInterceptRequest(
                                    view: WebView?,
                                    request: android.webkit.WebResourceRequest?
                                ): android.webkit.WebResourceResponse? {
                                    val reqUri = request?.url ?: return null
                                    if (reqUri.scheme == "https" &&
                                        reqUri.host == "appassets.androidplatform.net" &&
                                        reqUri.path?.startsWith("/assets/") == true
                                    ) {
                                        val assetPath = reqUri.path!!.removePrefix("/assets/")
                                        return runCatching {
                                            val stream = appContext.assets.open(assetPath)
                                            val lowerPath = assetPath.lowercase()
                                            val mime = when {
                                                lowerPath.endsWith(".html") -> "text/html"
                                                lowerPath.endsWith(".js") -> "application/javascript"
                                                lowerPath.endsWith(".css") -> "text/css"
                                                lowerPath.endsWith(".glb") -> "model/gltf-binary"
                                                lowerPath.endsWith(".jpg") || lowerPath.endsWith(".jpeg") -> "image/jpeg"
                                                lowerPath.endsWith(".png") -> "image/png"
                                                else -> "application/octet-stream"
                                            }
                                            android.webkit.WebResourceResponse(mime, if (mime.startsWith("image/")) null else "UTF-8", stream)
                                        }.getOrNull()
                                    }
                                    return super.shouldInterceptRequest(view, request)
                                }

                                override fun onPageFinished(view: WebView?, url: String?) {
                                    super.onPageFinished(view, url)
                                    pageReady = true
                                    val effectiveTraffic = isGameplayScene && enableAiTraffic
                                    view?.runShowroomJs(
                                        "window.BDShowroom && (" +
                                            "window.BDShowroom.setSceneMode('$sceneMode'), " +
                                            "window.BDShowroom.setCoachConfig($coachConfigJson), " +
                                            "window.BDShowroom.setTrafficDensity('$trafficDensity'), " +
                                            "window.BDShowroom.setGameplayTrafficActive($effectiveTraffic), " +
                                            "window.BDShowroom.setHeadlightMode && window.BDShowroom.setHeadlightMode('$headlightMode'), " +
                                            "window.BDShowroom.setGear && window.BDShowroom.setGear('$selectedGear'), " +
                                            "window.BDShowroom.setCameraAngle('${activeAngle.jsPreset}')" +
                                            ");"
                                    )
                                }

                                @RequiresApi(Build.VERSION_CODES.O)
                                override fun onRenderProcessGone(
                                    view: WebView?,
                                    detail: RenderProcessGoneDetail?
                                ): Boolean {
                                    pageReady = false
                                    val crashedView = view ?: webViewRef
                                    if (webViewRef === crashedView) {
                                        webViewRef = null
                                    }
                                    detachAndDestroyCrashedWebView(crashedView)
                                    if (crashRetries < 2) {
                                        crashRetries += 1
                                        rendererGeneration += 1
                                    } else {
                                        rendererFailed = true
                                    }
                                    return true
                                }
                            }

                            loadUrl("https://appassets.androidplatform.net/assets/showroom/coach_showroom.html")
                            webViewRef = this
                        }
                    },
                    update = { view ->
                        webViewRef = view
                    },
                    onRelease = { view ->
                        if (webViewRef === view) {
                            pageReady = false
                            webViewRef = null
                        }
                        teardownWebView(view)
                    }
                )
            }
        }

        // Gameplay Signal, Headlight Dipper (OFF/LOW/HIGH) & Steering Mode Quick Switcher (strictly ONLY in Gameplay!)
        val isDrivingHudAngle = isGameplayScene && (activeAngle == ShowroomAngle.INTERIOR || activeAngle == ShowroomAngle.CHASE)
        if (isDrivingHudAngle) {
            Row(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(
                        start = if (showShowroomAngleStrip) 8.dp else 10.dp,
                        top = if (showShowroomAngleStrip) 8.dp else 62.dp
                    )
                    .alpha(hudAlpha),
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                DriverToggleIconButton(
                    icon = Icons.AutoMirrored.Filled.ArrowBack,
                    contentDescription = strings.driverLeftIndDesc,
                    active = leftIndOn,
                    activeColor = Color(0xFF16A34A),
                    testTag = "driver_ind_left",
                    onClick = {
                        leftIndOn = !leftIndOn
                        if (leftIndOn) {
                            rightIndOn = false
                            hazardOn = false
                        }
                        webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.toggleLeftIndicator($leftIndOn);")
                    }
                )
                DriverToggleIconButton(
                    icon = Icons.Filled.Warning,
                    contentDescription = strings.driverHazardDesc,
                    active = hazardOn,
                    activeColor = Color(0xFFDC2626),
                    testTag = "driver_hazard",
                    onClick = {
                        hazardOn = !hazardOn
                        if (hazardOn) {
                            leftIndOn = false
                            rightIndOn = false
                        }
                        webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.toggleHazard($hazardOn);")
                    }
                )
                DriverToggleIconButton(
                    icon = Icons.AutoMirrored.Filled.ArrowForward,
                    contentDescription = strings.driverRightIndDesc,
                    active = rightIndOn,
                    activeColor = Color(0xFF16A34A),
                    testTag = "driver_ind_right",
                    onClick = {
                        rightIndOn = !rightIndOn
                        if (rightIndOn) {
                            leftIndOn = false
                            hazardOn = false
                        }
                        webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.toggleRightIndicator($rightIndOn);")
                    }
                )

                // Headlight Dipper: cycles LOW -> HIGH -> OFF
                val beamLabel = when (headlightMode) {
                    "high" -> strings.headlightHighLabel
                    "low" -> strings.headlightLowLabel
                    else -> strings.headlightOffLabel
                }
                val beamActive = headlightMode != "off"
                val beamColor = if (headlightMode == "high") Color(0xFF38BDF8) else AzurePrimary
                Surface(
                    onClick = {
                        headlightMode = when (headlightMode) {
                            "off" -> "low"
                            "low" -> "high"
                            else -> "off"
                        }
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && (window.BDShowroom.setHeadlightMode ? window.BDShowroom.setHeadlightMode('$headlightMode') : window.BDShowroom.toggleHeadlights(${headlightMode != "off"}));"
                        )
                    },
                    shape = RoundedCornerShape(16.dp),
                    color = if (beamActive) beamColor.copy(alpha = 0.92f) else DeepNavy.copy(alpha = 0.80f),
                    border = BorderStroke(1.dp, if (beamActive) Color.White.copy(alpha = 0.85f) else BorderBlue.copy(alpha = 0.75f)),
                    modifier = Modifier
                        .height(32.dp)
                        .testTag("driver_headlights")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.LightMode,
                            contentDescription = strings.driverHeadlightDesc,
                            tint = if (beamActive) Color.White else SkyGlow,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = beamLabel,
                            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.ExtraBold, fontSize = 9.sp),
                            color = Color.White,
                            maxLines = 1
                        )
                    }
                }

                DriverToggleIconButton(
                    icon = Icons.Filled.NightsStay,
                    contentDescription = strings.driverNightDashDesc,
                    active = nightDashOn,
                    activeColor = Color(0xFFD97706),
                    testTag = "driver_night_dash",
                    onClick = {
                        nightDashOn = !nightDashOn
                        webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.toggleParkingLights($nightDashOn);")
                    }
                )

                // Quick Steering Mode Toggle (Buttons vs Rotary Wheel)
                DriverToggleIconButton(
                    icon = Icons.Filled.SportsEsports,
                    contentDescription = strings.steeringModeLabel,
                    active = settings.steeringMode == SteeringControlMode.WHEEL,
                    activeColor = BangladeshEmerald,
                    testTag = "driver_steer_mode_toggle",
                    onClick = {
                        val next = if (settings.steeringMode == SteeringControlMode.BUTTONS) {
                            SteeringControlMode.WHEEL
                        } else {
                            SteeringControlMode.BUTTONS
                        }
                        steerTarget = 0f
                        webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering(0);")
                        onSteeringModeChange(next)
                    }
                )
            }
        }

        // Compact 3D Zoom & Reset controls top-right (shifted cleanly in Gameplay so Gear/Pedals stay unobstructed)
        Column(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(8.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            ZoomIconButton(
                icon = Icons.Filled.Add,
                contentDescription = strings.zoomInDesc,
                testTag = "preview_zoom_in",
                onClick = {
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.zoomIn();")
                }
            )
            ZoomIconButton(
                icon = Icons.Filled.Remove,
                contentDescription = strings.zoomOutDesc,
                testTag = "preview_zoom_out",
                onClick = {
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.zoomOut();")
                }
            )
            ZoomIconButton(
                icon = Icons.Filled.CenterFocusStrong,
                contentDescription = strings.resetCameraDesc,
                testTag = "preview_reset_camera",
                onClick = {
                    if (!isGameplayScene) {
                        activeAngle = ShowroomAngle.THREE_QUARTER
                        throttleActive = false
                        brakeActive = false
                        steerTarget = 0f
                        onSelectAngle(ShowroomAngle.THREE_QUARTER)
                    }
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.resetCamera();")
                }
            )
            Surface(
                onClick = {
                    doorOpen = !doorOpen
                    webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setDoorOpen($doorOpen);")
                },
                shape = CircleShape,
                color = if (doorOpen) AzurePrimary else DeepNavy.copy(alpha = 0.84f),
                border = BorderStroke(1.dp, if (doorOpen) Color(0xFF93C5FD) else BorderBlue.copy(alpha = 0.8f)),
                modifier = Modifier
                    .size(34.dp)
                    .testTag("preview_door_toggle")
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Filled.SensorDoor,
                        contentDescription = strings.doorToggleDesc,
                        tint = if (doorOpen) TextPrimary else SkyGlow,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }
        }

        // BUSSID-Style Customizable Multi-Touch Driving Controls (Bottom-Left Steering + Bottom-Right R/N/D Gear & Pedals)
        if (isDrivingHudAngle) {
            val sensitivity = settings.controlSensitivity.coerceIn(GameSettings.MIN_SENSITIVITY, GameSettings.MAX_SENSITIVITY)
            val bottomPad = if (showShowroomAngleStrip) 38.dp else 14.dp

            // LEFT STEERING CONTROL (Buttons OR Interactive Rotary Steering Wheel)
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(start = 14.dp, bottom = bottomPad)
                    .offset(y = hudOffsetY)
                    .alpha(hudAlpha)
            ) {
                if (settings.steeringMode == SteeringControlMode.WHEEL) {
                    BussidRotarySteeringWheel(
                        steerNormalized = steerTarget,
                        wheelSize = (122f * hudScale).dp,
                        sensitivity = sensitivity,
                        contentDescription = strings.steeringModeLabel,
                        onSteerChanged = { newSteer ->
                            steerTarget = newSteer
                            webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering($newSteer);")
                        }
                    )
                } else {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy((10f * hudScale).dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        BussidHoldSteeringButton(
                            icon = Icons.AutoMirrored.Filled.RotateLeft,
                            contentDescription = strings.driverSteerLeftDesc,
                            active = steerTarget > 0.2f,
                            buttonSize = (54f * hudScale).dp,
                            testTag = "driver_steer_left",
                            onPressedChange = { pressed ->
                                val next = if (pressed) (0.90f * sensitivity).coerceIn(-1f, 1f) else 0f
                                steerTarget = next
                                webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering($next);")
                            },
                            onClickToggle = {
                                val next = if (steerTarget > 0.2f) 0f else (0.85f * sensitivity).coerceIn(-1f, 1f)
                                steerTarget = next
                                webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering($next);")
                            }
                        )
                        BussidHoldSteeringButton(
                            icon = Icons.AutoMirrored.Filled.RotateRight,
                            contentDescription = strings.driverSteerRightDesc,
                            active = steerTarget < -0.2f,
                            buttonSize = (54f * hudScale).dp,
                            testTag = "driver_steer_right",
                            onPressedChange = { pressed ->
                                val next = if (pressed) (-0.90f * sensitivity).coerceIn(-1f, 1f) else 0f
                                steerTarget = next
                                webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering($next);")
                            },
                            onClickToggle = {
                                val next = if (steerTarget < -0.2f) 0f else (-0.85f * sensitivity).coerceIn(-1f, 1f)
                                steerTarget = next
                                webViewRef?.runShowroomJs("window.BDShowroom && window.BDShowroom.setSteering($next);")
                            }
                        )
                    }
                }
            }

            // RIGHT GEAR SELECTOR (R / N / D) + LARGE BUSSID GAS & BRAKE PEDALS
            Row(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(end = 14.dp, bottom = bottomPad)
                    .offset(y = hudOffsetY)
                    .alpha(hudAlpha),
                horizontalArrangement = Arrangement.spacedBy((10f * hudScale).dp),
                verticalAlignment = Alignment.Bottom
            ) {
                BussidGearSelector(
                    selectedGear = selectedGear,
                    strings = strings,
                    scale = hudScale,
                    onSelectGear = { gear ->
                        selectedGear = gear
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && window.BDShowroom.setGear && window.BDShowroom.setGear('$gear');"
                        )
                    }
                )

                BussidFootPedal(
                    label = strings.driverBrakeLabel,
                    active = brakeActive,
                    isGas = false,
                    scale = hudScale,
                    testTag = "driver_pedal_brake",
                    onPressedChange = { pressed ->
                        brakeActive = pressed
                        if (pressed) throttleActive = false
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && (window.BDShowroom.setBrake($pressed), window.BDShowroom.setThrottle(false));"
                        )
                    },
                    onClickToggle = {
                        val next = !brakeActive
                        brakeActive = next
                        if (next) throttleActive = false
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && (window.BDShowroom.setBrake($next), window.BDShowroom.setThrottle(false));"
                        )
                    }
                )

                BussidFootPedal(
                    label = strings.driverGasLabel,
                    active = throttleActive,
                    isGas = true,
                    scale = hudScale,
                    testTag = "driver_pedal_gas",
                    onPressedChange = { pressed ->
                        throttleActive = pressed
                        if (pressed) brakeActive = false
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && (window.BDShowroom.setThrottle($pressed), window.BDShowroom.setBrake(false));"
                        )
                    },
                    onClickToggle = {
                        val next = !throttleActive
                        throttleActive = next
                        if (next) brakeActive = false
                        webViewRef?.runShowroomJs(
                            "window.BDShowroom && (window.BDShowroom.setThrottle($next), window.BDShowroom.setBrake(false));"
                        )
                    }
                )
            }
        }

        // Angle selector buttons bottom-center (shown in Shop/Garage showroom; hidden in full Driving HUD)
        if (showShowroomAngleStrip) {
            Row(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(bottom = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                val selectCamera: (ShowroomAngle) -> Unit = { preset ->
                    activeAngle = preset
                    if (preset != ShowroomAngle.INTERIOR) {
                        throttleActive = false
                        brakeActive = false
                        steerTarget = 0f
                    }
                    onSelectAngle(preset)
                    webViewRef?.runShowroomJs(
                        "window.BDShowroom && window.BDShowroom.setCameraAngle('${preset.jsPreset}');"
                    )
                }

                AngleChip(
                    label = strings.viewFront,
                    selected = activeAngle == ShowroomAngle.FRONT,
                    testTag = "preview_angle_front",
                    onClick = { selectCamera(ShowroomAngle.FRONT) }
                )
                AngleChip(
                    label = strings.view34,
                    selected = activeAngle == ShowroomAngle.THREE_QUARTER,
                    testTag = "preview_angle_34",
                    onClick = { selectCamera(ShowroomAngle.THREE_QUARTER) }
                )
                AngleChip(
                    label = strings.viewSide,
                    selected = activeAngle == ShowroomAngle.SIDE,
                    testTag = "preview_angle_side",
                    onClick = { selectCamera(ShowroomAngle.SIDE) }
                )
                AngleChip(
                    label = strings.viewRight,
                    selected = activeAngle == ShowroomAngle.RIGHT_SIDE,
                    testTag = "preview_angle_right",
                    onClick = { selectCamera(ShowroomAngle.RIGHT_SIDE) }
                )
                AngleChip(
                    label = strings.viewRear,
                    selected = activeAngle == ShowroomAngle.REAR,
                    testTag = "preview_angle_rear",
                    onClick = { selectCamera(ShowroomAngle.REAR) }
                )
            }
        }
    }
}

@Composable
private fun BussidRotarySteeringWheel(
    steerNormalized: Float,
    wheelSize: Dp,
    sensitivity: Float,
    contentDescription: String,
    onSteerChanged: (Float) -> Unit
) {
    val scope = rememberCoroutineScope()
    var wheelAngleDeg by remember { mutableFloatStateOf(-steerNormalized * 320f) }

    Box(
        modifier = Modifier
            .size(wheelSize)
            .semantics { this.contentDescription = contentDescription }
            .testTag("driver_steer_wheel")
            .pointerInput(sensitivity) {
                awaitEachGesture {
                    val down = awaitFirstDown(requireUnconsumed = false)
                    val cx = size.width / 2f
                    val cy = size.height / 2f
                    var prevAngle = Math.toDegrees(atan2((down.position.y - cy).toDouble(), (down.position.x - cx).toDouble())).toFloat()
                    var totalAngle = wheelAngleDeg
                    var active = true
                    while (active) {
                        val event = awaitPointerEvent(PointerEventPass.Main)
                        val change = event.changes.firstOrNull { it.id == down.id }
                        if (change == null || !change.pressed) {
                            active = false
                        } else {
                            change.consume()
                            val curAngle = Math.toDegrees(atan2((change.position.y - cy).toDouble(), (change.position.x - cx).toDouble())).toFloat()
                            var delta = curAngle - prevAngle
                            if (delta > 180f) delta -= 360f
                            if (delta < -180f) delta += 360f
                            prevAngle = curAngle
                            totalAngle = (totalAngle + delta * (1.25f * sensitivity)).coerceIn(-400f, 400f)
                            wheelAngleDeg = totalAngle
                            // Turning wheel clockwise (positive deg) steers Right (-1), counter-clockwise steers Left (+1)
                            val steer = (-totalAngle / 400f).coerceIn(-1f, 1f)
                            onSteerChanged(steer)
                        }
                    }
                    // Smooth spring return to center when released
                    scope.launch {
                        while (abs(wheelAngleDeg) > 4f) {
                            wheelAngleDeg *= 0.72f
                            onSteerChanged((-wheelAngleDeg / 400f).coerceIn(-1f, 1f))
                            delay(16L)
                        }
                        wheelAngleDeg = 0f
                        onSteerChanged(0f)
                    }
                }
            },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val r = size.minDimension * 0.44f
            val center = Offset(size.width / 2f, size.height / 2f)
            val rimStroke = size.minDimension * 0.115f

            // Subtle dark outer halo for legibility over sunlit asphalt
            drawCircle(
                color = Color(0x66040B16),
                radius = r + rimStroke * 0.55f,
                center = center
            )

            rotate(degrees = wheelAngleDeg, pivot = center) {
                // Rubber outer steering wheel rim
                drawCircle(
                    color = Color(0xFF1E293B),
                    radius = r,
                    center = center,
                    style = Stroke(width = rimStroke)
                )
                drawCircle(
                    color = Color(0xFF475569),
                    radius = r + rimStroke * 0.36f,
                    center = center,
                    style = Stroke(width = 2.dp.toPx())
                )

                // Top-center red orientation marker on wheel rim
                drawArc(
                    color = Color(0xFFEF4444),
                    startAngle = -99f,
                    sweepAngle = 18f,
                    useCenter = false,
                    topLeft = Offset(center.x - r, center.y - r),
                    size = androidx.compose.ui.geometry.Size(r * 2f, r * 2f),
                    style = Stroke(width = rimStroke * 0.92f, cap = StrokeCap.Butt)
                )

                // 3-spoke coach steering arms
                val spokeColor = Color(0xFF334155)
                val spokeW = size.minDimension * 0.085f
                drawLine(spokeColor, Offset(center.x - r * 0.9f, center.y + r * 0.10f), center, strokeWidth = spokeW, cap = StrokeCap.Round)
                drawLine(spokeColor, Offset(center.x + r * 0.9f, center.y + r * 0.10f), center, strokeWidth = spokeW, cap = StrokeCap.Round)
                drawLine(spokeColor, Offset(center.x, center.y + r * 0.9f), center, strokeWidth = spokeW * 1.1f, cap = StrokeCap.Round)

                // Center horn hub + Hino/coach chrome ring
                drawCircle(color = Color(0xFF0F172A), radius = r * 0.30f, center = center)
                drawCircle(color = Color(0xFF94A3B8), radius = r * 0.30f, center = center, style = Stroke(width = 2.dp.toPx()))
                drawCircle(color = Color(0xFF38BDF8), radius = r * 0.09f, center = center)
            }
        }
        // Screen-reader semantics description
        Spacer(modifier = Modifier.size(1.dp))
    }
}

@Composable
private fun BussidHoldSteeringButton(
    icon: ImageVector,
    contentDescription: String,
    active: Boolean,
    buttonSize: Dp,
    testTag: String,
    onPressedChange: (Boolean) -> Unit,
    onClickToggle: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    Surface(
        shape = RoundedCornerShape(14.dp),
        color = if (active) AzurePrimary.copy(alpha = 0.94f) else DeepNavy.copy(alpha = 0.84f),
        border = BorderStroke(1.5.dp, if (active) Color.White else BorderBlue),
        modifier = Modifier
            .size(buttonSize)
            .scale(if (active) 0.95f else 1f)
            .testTag(testTag)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClickToggle
            )
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    val downMs = System.currentTimeMillis()
                    onPressedChange(true)
                    waitForUpOrCancellation()
                    if (System.currentTimeMillis() - downMs > 120L) {
                        onPressedChange(false)
                    } else {
                        onPressedChange(false)
                    }
                }
            }
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = if (active) Color.White else SkyGlow,
                modifier = Modifier.size(buttonSize * 0.56f)
            )
        }
    }
}

@Composable
private fun BussidGearSelector(
    selectedGear: String,
    strings: LocalizedStrings,
    scale: Float,
    onSelectGear: (String) -> Unit
) {
    Surface(
        shape = RoundedCornerShape(12.dp),
        color = DeepNavy.copy(alpha = 0.86f),
        border = BorderStroke(1.2.dp, BorderBlue),
        modifier = Modifier.padding(bottom = 2.dp)
    ) {
        Column(
            modifier = Modifier.padding(4.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            listOf(
                Triple("D", strings.gearDrive, BangladeshEmerald) to "driver_gear_d",
                Triple("N", strings.gearNeutral, GoldCoin) to "driver_gear_n",
                Triple("R", strings.gearReverse, Color(0xFFDC2626)) to "driver_gear_r"
            ).forEach { (item, tag) ->
                val (code, label, accent) = item
                val isSelected = selectedGear == code
                Surface(
                    onClick = { onSelectGear(code) },
                    shape = RoundedCornerShape(8.dp),
                    color = if (isSelected) accent else Color(0xFF0F172A),
                    border = BorderStroke(1.dp, if (isSelected) Color.White else BorderBlue.copy(alpha = 0.5f)),
                    modifier = Modifier
                        .size(width = (36f * scale).dp, height = (28f * scale).dp)
                        .testTag(tag)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Text(
                            text = label,
                            style = MaterialTheme.typography.labelMedium.copy(
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = (12f * scale).sp
                            ),
                            color = if (isSelected && code == "N") Color(0xFF0F172A) else Color.White
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun BussidFootPedal(
    label: String,
    active: Boolean,
    isGas: Boolean,
    scale: Float,
    testTag: String,
    onPressedChange: (Boolean) -> Unit,
    onClickToggle: () -> Unit
) {
    val activeBg = if (isGas) Color(0xFF059669) else Color(0xFFDC2626)
    val pedalW = (if (isGas) 54f else 50f) * scale
    val pedalH = (if (isGas) 94f else 74f) * scale
    val interactionSource = remember { MutableInteractionSource() }

    Surface(
        shape = RoundedCornerShape(12.dp),
        color = if (active) activeBg.copy(alpha = 0.94f) else Color(0xFF0F172A).copy(alpha = 0.86f),
        border = BorderStroke(1.5.dp, if (active) Color.White else if (isGas) Color(0xFF34D399) else Color(0xFFF87171)),
        modifier = Modifier
            .size(width = pedalW.dp, height = pedalH.dp)
            .scale(if (active) 0.94f else 1f)
            .testTag(testTag)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClickToggle
            )
            .pointerInput(Unit) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    onPressedChange(true)
                    waitForUpOrCancellation()
                    onPressedChange(false)
                }
            }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 6.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Rubber anti-slip pedal ribs
            repeat(if (isGas) 5 else 4) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.dp)
                        .clip(RoundedCornerShape(2.dp))
                        .background(if (active) Color.White.copy(alpha = 0.72f) else Color(0xFF64748B).copy(alpha = 0.65f))
                )
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall.copy(
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = (10f * scale).sp
                ),
                color = Color.White,
                maxLines = 1
            )
        }
    }
}

@Composable
private fun DriverToggleIconButton(
    icon: ImageVector,
    contentDescription: String,
    active: Boolean,
    activeColor: Color,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = if (active) activeColor.copy(alpha = 0.92f) else DeepNavy.copy(alpha = 0.80f),
        border = BorderStroke(1.dp, if (active) Color.White.copy(alpha = 0.75f) else BorderBlue.copy(alpha = 0.75f)),
        modifier = Modifier
            .size(32.dp)
            .testTag(testTag)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = if (active) Color.White else SkyGlow,
                modifier = Modifier.size(17.dp)
            )
        }
    }
}

@Composable
private fun ZoomIconButton(
    icon: ImageVector,
    contentDescription: String,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = CircleShape,
        color = DeepNavy.copy(alpha = 0.84f),
        border = BorderStroke(1.dp, BorderBlue.copy(alpha = 0.8f)),
        modifier = Modifier
            .size(34.dp)
            .testTag(testTag)
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = SkyGlow,
                modifier = Modifier.size(18.dp)
            )
        }
    }
}

@Composable
private fun AngleChip(
    label: String,
    selected: Boolean,
    testTag: String,
    onClick: () -> Unit
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = if (selected) AzurePrimary else DeepNavy.copy(alpha = 0.85f),
        border = BorderStroke(1.dp, if (selected) Color(0xFF93C5FD) else BorderBlue),
        modifier = Modifier.testTag(testTag)
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall.copy(fontWeight = FontWeight.Bold),
            color = TextPrimary,
            modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp)
        )
    }
}

private fun WebView.runShowroomJs(script: String) {
    runCatching {
        evaluateJavascript(script, null)
    }
}

private const val WEBVIEW_DISPOSED_TAG = "bd_webview_disposed"

private fun teardownWebView(view: WebView?) {
    if (view == null || view.tag == WEBVIEW_DISPOSED_TAG) return
    view.tag = WEBVIEW_DISPOSED_TAG
    runCatching {
        view.runShowroomJs(
            "window.BDShowroom && (window.BDShowroom.setGameplayTrafficActive(false), window.BDShowroom.dispose && window.BDShowroom.dispose());"
        )
        view.stopLoading()
        view.onPause()
        (view.parent as? ViewGroup)?.removeView(view)
        view.removeAllViews()
        view.clearHistory()
        view.destroy()
    }
}

private fun detachAndDestroyCrashedWebView(view: WebView?) {
    if (view == null || view.tag == WEBVIEW_DISPOSED_TAG) return
    view.tag = WEBVIEW_DISPOSED_TAG
    runCatching {
        (view.parent as? ViewGroup)?.removeView(view)
        view.removeAllViews()
        view.destroy()
    }
}

private fun buildCoachConfigJson(bus: BusModel): String {
    return JSONObject().apply {
        put("id", bus.id)
        put("operatorName", bus.operatorName)
        put("bannerText", bus.livery.bannerText)
        put("bodyPrimary", bus.livery.bodyPrimary.toHexString())
        put("roofAccent", bus.livery.roofAccent.toHexString())
        put("lowerWave", bus.livery.lowerWave.toHexString())
        put("stripeAccent", bus.livery.stripeAccent.toHexString())
        put("hasRoofAcPod", bus.hasRoofAcPod)
        put("isSleeper", BusCategory.SLEEPER_COACH in bus.categories)
    }.toString()
}

private fun Color.toHexString(): String {
    val rgb = toArgb() and 0x00FFFFFF
    return String.format("#%06X", rgb)
}

private fun normalizeDegrees(deg: Float): Float {
    var d = deg % 360f
    if (d < 0f) d += 360f
    return d
}

private fun matchPresetFromDegrees(degrees: Float, fallback: ShowroomAngle): ShowroomAngle {
    val norm = normalizeDegrees(degrees)
    return when {
        abs(norm - 0f) < 6f || abs(norm - 360f) < 6f -> ShowroomAngle.FRONT
        abs(norm - 38f) < 6f -> ShowroomAngle.THREE_QUARTER
        abs(norm - 90f) < 6f -> ShowroomAngle.SIDE
        abs(norm - 270f) < 6f -> ShowroomAngle.RIGHT_SIDE
        abs(norm - 180f) < 6f -> ShowroomAngle.REAR
        else -> fallback
    }
}
