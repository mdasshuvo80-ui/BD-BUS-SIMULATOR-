package com.example.core.model

import androidx.compose.ui.graphics.Color

enum class BusCategory(val labelEn: String, val labelBn: String) {
    ALL("All", "সব"),
    SOUTH_BENGAL("South Bengal", "দক্ষিণবঙ্গ"),
    AC_COACH("AC Coach", "এসি কোচ"),
    NON_AC_COACH("Non-AC Coach", "নন-এসি কোচ"),
    LUXURY_COACH("Luxury Coach", "লাক্সারি কোচ"),
    SLEEPER_COACH("Sleeper Coach", "স্লিপার কোচ")
}

data class BusLivery(
    val bodyPrimary: Color,
    val roofAccent: Color,
    val lowerWave: Color,
    val stripeAccent: Color,
    val bannerText: String
)

data class BusSpecs(
    val acTypeEn: String,
    val acTypeBn: String,
    val passengerCapacity: Int,
    val enginePowerHp: Int,
    val maxSpeedKmh: Int,
    val fuelCapacityLiters: Int,
    val handlingScoreOutOf10: Float,
    val handlingNoteEn: String,
    val handlingNoteBn: String
)

data class BusModel(
    val id: String,
    val operatorName: String,
    val modelName: String,
    val categories: Set<BusCategory>,
    val price: Long,
    val currency: CurrencyType,
    val isStarterDefault: Boolean = false,
    val specs: BusSpecs,
    val livery: BusLivery,
    val hasRoofAcPod: Boolean
)

object BusCatalog {
    const val STARTER_BUS_ID = "bd_coach_starter"

    val starterBus = BusModel(
        id = STARTER_BUS_ID,
        operatorName = "BD Bus Simulator Fleet",
        modelName = "Standard Highway Coach (Starter)",
        categories = setOf(BusCategory.SOUTH_BENGAL, BusCategory.NON_AC_COACH),
        price = 0L,
        currency = CurrencyType.COINS,
        isStarterDefault = true,
        specs = BusSpecs(
            acTypeEn = "Non-AC",
            acTypeBn = "নন-এসি",
            passengerCapacity = 42,
            enginePowerHp = 230,
            maxSpeedKmh = 95,
            fuelCapacityLiters = 300,
            handlingScoreOutOf10 = 7.2f,
            handlingNoteEn = "Steady starter suspension (Game Stat)",
            handlingNoteBn = "সহজলভ্য স্টার্টার সাসপেনশন (গেম স্ট্যাট)"
        ),
        livery = BusLivery(
            bodyPrimary = Color(0xFFF8FAFC),
            roofAccent = Color(0xFF43464B),
            lowerWave = Color(0xFFDC141C),
            stripeAccent = Color(0xFF93B4DC),
            bannerText = "DOLA"
        ),
        hasRoofAcPod = false
    )

    val shopBuses: List<BusModel> = listOf(
        BusModel(
            id = "dhola_paribahan",
            operatorName = "Dhola Paribahan",
            modelName = "South Bengal Express Coach",
            categories = setOf(BusCategory.SOUTH_BENGAL, BusCategory.NON_AC_COACH),
            price = 15_000L,
            currency = CurrencyType.COINS,
            specs = BusSpecs(
                acTypeEn = "Non-AC",
                acTypeBn = "নন-এসি",
                passengerCapacity = 44,
                enginePowerHp = 260,
                maxSpeedKmh = 105,
                fuelCapacityLiters = 320,
                handlingScoreOutOf10 = 7.8f,
                handlingNoteEn = "Balanced regional highway grip (Game Stat)",
                handlingNoteBn = "সুষম আঞ্চলিক মহাসড়ক নিয়ন্ত্রণ (গেম স্ট্যাট)"
            ),
            livery = BusLivery(
                bodyPrimary = Color(0xFFF8FAFC),
                roofAccent = Color(0xFF43464B),
                lowerWave = Color(0xFFDC141C),
                stripeAccent = Color(0xFF93B4DC),
                bannerText = "DOLA"
            ),
            hasRoofAcPod = false
        ),
        BusModel(
            id = "emad_paribahan",
            operatorName = "Emad Paribahan",
            modelName = "Elite Class Highway Cruiser",
            categories = setOf(
                BusCategory.SOUTH_BENGAL,
                BusCategory.AC_COACH,
                BusCategory.LUXURY_COACH
            ),
            price = 20_000L,
            currency = CurrencyType.COINS,
            specs = BusSpecs(
                acTypeEn = "AC",
                acTypeBn = "এসি",
                passengerCapacity = 40,
                enginePowerHp = 320,
                maxSpeedKmh = 115,
                fuelCapacityLiters = 380,
                handlingScoreOutOf10 = 8.5f,
                handlingNoteEn = "Responsive expressway steering (Game Stat)",
                handlingNoteBn = "দ্রুতগতির এক্সপ্রেসওয়ে স্টিয়ারিং (গেম স্ট্যাট)"
            ),
            livery = BusLivery(
                bodyPrimary = Color(0xFFF8FAFC),
                roofAccent = Color(0xFF131820),
                lowerWave = Color(0xFF0A7C45),
                stripeAccent = Color(0xFF16A34A),
                bannerText = "EMAD"
            ),
            hasRoofAcPod = true
        ),
        BusModel(
            id = "sakura_paribahan",
            operatorName = "Sakura Paribahan",
            modelName = "Executive AC Tourer",
            categories = setOf(
                BusCategory.SOUTH_BENGAL,
                BusCategory.AC_COACH,
                BusCategory.LUXURY_COACH
            ),
            price = 30_000L,
            currency = CurrencyType.COINS,
            specs = BusSpecs(
                acTypeEn = "AC",
                acTypeBn = "এসি",
                passengerCapacity = 42,
                enginePowerHp = 360,
                maxSpeedKmh = 122,
                fuelCapacityLiters = 420,
                handlingScoreOutOf10 = 9.0f,
                handlingNoteEn = "High-speed corner stability (Game Stat)",
                handlingNoteBn = "উচ্চ-গতির কর্নার স্থিতিশীলতা (গেম স্ট্যাট)"
            ),
            livery = BusLivery(
                bodyPrimary = Color(0xFFF8FAFC),
                roofAccent = Color(0xFF1D2B3A),
                lowerWave = Color(0xFF13984B),
                stripeAccent = Color(0xFF22C55E),
                bannerText = "SAKURA"
            ),
            hasRoofAcPod = true
        ),
        BusModel(
            id = "eagle_paribahan",
            operatorName = "Eagle Paribahan",
            modelName = "Royal Bengal Sleeper Luxury",
            categories = setOf(
                BusCategory.SOUTH_BENGAL,
                BusCategory.AC_COACH,
                BusCategory.LUXURY_COACH,
                BusCategory.SLEEPER_COACH
            ),
            price = 40L,
            currency = CurrencyType.DIAMONDS,
            specs = BusSpecs(
                acTypeEn = "AC Sleeper",
                acTypeBn = "এসি স্লিপার",
                passengerCapacity = 32,
                enginePowerHp = 410,
                maxSpeedKmh = 128,
                fuelCapacityLiters = 480,
                handlingScoreOutOf10 = 9.5f,
                handlingNoteEn = "Precision air-suspension control (Game Stat)",
                handlingNoteBn = "প্রিসিশন এয়ার-সাসপেনশন কন্ট্রোল (গেম স্ট্যাট)"
            ),
            livery = BusLivery(
                bodyPrimary = Color(0xFFF8FAFC),
                roofAccent = Color(0xFF0F294A),
                lowerWave = Color(0xFF144E96),
                stripeAccent = Color(0xFFF59E0B),
                bannerText = "EAGLE"
            ),
            hasRoofAcPod = true
        )
    )

    val allBuses: List<BusModel> = listOf(starterBus) + shopBuses

    fun findById(id: String): BusModel? = allBuses.firstOrNull { it.id == id }

    fun filterShopBuses(category: BusCategory): List<BusModel> =
        if (category == BusCategory.ALL) shopBuses else shopBuses.filter { category in it.categories }
}

sealed interface PurchaseResult {
    data class Success(
        val bus: BusModel,
        val updatedBalance: WalletBalance
    ) : PurchaseResult

    data class AlreadyOwned(val bus: BusModel) : PurchaseResult

    data class InsufficientFunds(
        val bus: BusModel,
        val currency: CurrencyType,
        val required: Long,
        val available: Long
    ) : PurchaseResult

    data class BusNotFound(val busId: String) : PurchaseResult
}
